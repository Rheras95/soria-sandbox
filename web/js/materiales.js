import * as THREE from 'three';
import { noche } from './ambiente.js';

const cargador = new THREE.TextureLoader();
const textura = async (nombre, color = true) => {
  const t = await cargador.loadAsync('tex/' + nombre);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

// Los huecos: donde la imagen es opaca manda ella; en lo transparente se ve el color de las jambas o del mirador.
function materialHuecos(mapa) {
  const m = new THREE.MeshPhongMaterial({ map: mapa, vertexColors: true, specular: 0x2c3338, shininess: 40 });
  m.onBeforeCompile = s => {
    s.uniforms.noche = noche;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float sombra; varying float vSombra; attribute float vela; varying float vVela;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSombra = sombra; vVela = vela;');
    // de noche se encienden los cristales (lo oscuro y azulado del dibujo): cada hueco tiene su vela, y unos se encienden y otros no
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSombra; varying float vVela; uniform float noche;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (noche > 0.) {
          float cristal = tapa.a * (1. - smoothstep(.05, .16, dot(tapa.rgb, vec3(.33)))) * smoothstep(-.012, .012, tapa.b - tapa.r);
          totalEmissiveRadiance += vec3(1., .66, .3) * noche * cristal * vVela * .6;
        }`)
      .replace('#include <map_fragment>', 'vec4 tapa = texture2D(map, vMapUv); diffuseColor.rgb = mix(vColor.rgb, tapa.rgb * vSombra, tapa.a);')
      .replace('#include <color_fragment>', '');
  };
  return m;
}

export async function crearMateriales() {
  const mats = {
    liso: new THREE.MeshLambertMaterial({ vertexColors: true }),
    hierro: new THREE.MeshLambertMaterial({ color: 0x232325 }),
    tronco: new THREE.MeshLambertMaterial({ color: 0x7d7566, flatShading: true }),
    copa: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
    luz: new THREE.MeshBasicMaterial({ color: 0xd9cfae }),
  };
  await Promise.all([
    ...['revoco', 'sillar', 'mamposteria', 'ladrillo', 'teja'].map(async k => {
      const [map, normalMap] = await Promise.all([textura(k + '.webp'), textura(k + '_n.webp', false)]);
      mats[k] = new THREE.MeshLambertMaterial({ map, normalMap, vertexColors: true });
      mats[k].color.setScalar(1 / .42); // la textura viene con el gris medio en 0,42
    }),
    (async () => { const t = await textura('huecos.png'); mats.hueco = materialHuecos(t); })(),
    (async () => { mats.suelo = await Promise.all(['losa', 'adoquin', 'asfalto'].map(k => textura(k + '.webp'))); })(),
  ]);
  return mats;
}

// Suelo: la textura del sector dice qué hay (rojo asfalto, verde hierba, azul adoquín; negro, losa).
export function materialSuelo(mapa, [losa, adoquin, asfalto]) {
  const m = new THREE.MeshLambertMaterial({ map: mapa });
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { tLosa: { value: losa }, tAdoquin: { value: adoquin }, tAsfalto: { value: asfalto } });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSuelo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuelo = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSuelo;
      uniform sampler2D tLosa, tAdoquin, tAsfalto;
      float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float franja(float x, float cada, float ancho) { float an = fwidth(x) + .004, d = abs(mod(x, cada) - cada * .5); return 1. - smoothstep(ancho * .5 - an, ancho * .5 + an, d); }`)
      .replace('#include <map_fragment>', `
        vec3 zona = texture2D(map, vMapUv).rgb;
        float finca = smoothstep(.45, .55, min(zona.r, zona.g)); zona.rg *= 1. - finca;
        // El Collado baja hacia el este-sureste: el despiece sigue esa dirección
        vec2 p = mat2(.966, .259, -.259, .966) * vSuelo, t = vec2(.9, .6), q = p / t;
        q.x += .5 * mod(floor(q.y), 2.);
        float lejos = clamp(1. - max(fwidth(p.x), fwidth(p.y)) * 2.5, 0., 1.);
        vec2 b = (.5 - abs(fract(q) - .5)) * t;
        float junta = (1. - smoothstep(.004, .012 + fwidth(p.x), min(b.x, b.y))) * lejos;
        // granito gris claro con bandas rojizas, como el pavimento real
        float plaza = smoothstep(106., 108., vSuelo.x) * (1. - smoothstep(228., 230., vSuelo.x)) * smoothstep(27., 29., vSuelo.y + (vSuelo.x - 108.) * .22) * (1. - smoothstep(82., 84., vSuelo.y));
        float banda = (1. - plaza) * max(franja(p.x, 10.8, .9), franja(p.y, 7.2, .6));
        vec3 c = mix(vec3(.37, .345, .31), vec3(.255, .185, .155), banda);
        // en la Plaza Mayor no hay bandas: losas grises, doradas y rosadas mezcladas
        float tipoLosa = azar(floor(q) + 3.7);
        vec3 mezclaLosa = tipoLosa < .45 ? vec3(.33, .315, .29) : tipoLosa < .75 ? vec3(.39, .33, .27) : vec3(.36, .275, .235);
        c = mix(c, mix(vec3(.355, .31, .27), mezclaLosa, .35 + .65 * lejos), plaza);
        c *= (1. + (azar(floor(q)) - .5) * .16 * lejos) * (1. - .4 * junta) * mix(vec3(1.), texture2D(tLosa, p / 3.).rgb / .42, .55);
        c = mix(c, vec3(.17, .16, .15) * texture2D(tAdoquin, p / 1.5).rgb / .42, smoothstep(.35, .65, zona.b));
        c = mix(c, vec3(.085, .087, .092) * texture2D(tAsfalto, p / 2.5).rgb / .42, smoothstep(.45, .55, zona.r));
        c = mix(c, vec3(.10, .135, .05) * (.8 + .4 * azar(floor(vSuelo * 9.))) * texture2D(tAsfalto, p / 1.7).rgb / .42, smoothstep(.45, .55, zona.g));
        c = mix(c, vec3(.27, .215, .15) * (.85 + .3 * azar(floor(vSuelo * 6.))) * texture2D(tAsfalto, p / 2.1).rgb / .42, finca);
        diffuseColor.rgb = c;`);
  };
  return m;
}
