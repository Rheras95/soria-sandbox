import * as THREE from 'three';

function lienzo(ancho, alto, pintar, vertical = THREE.RepeatWrapping) {
  const c = document.createElement('canvas');
  c.width = ancho; c.height = alto;
  pintar(c.getContext('2d'), ancho, alto);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping; t.wrapT = vertical; t.anisotropy = 8;
  return t;
}

function hueco(g, x, y, w, h, cristal, marco) {
  g.fillStyle = marco; g.fillRect(x - 7, y - 7, w + 14, h + 14);
  g.fillStyle = cristal; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(x, y, w, h * .3);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(x, y, w, 7);
  g.fillStyle = '#ded6c6'; g.fillRect(x + w / 2 - 3, y, 6, h);
}

// El color del muro va en los vértices; la textura solo tapa donde es opaca.
function fachada(mapa) {
  const m = new THREE.MeshLambertMaterial({ map: mapa, vertexColors: true });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader
      .replace('#include <map_fragment>', 'vec4 tapa = texture2D(map, vMapUv); diffuseColor.rgb = mix(vColor.rgb, tapa.rgb, tapa.a);')
      .replace('#include <color_fragment>', '');
  };
  return m;
}

export function crearMateriales() {
  const linea = (g, w, h) => { g.fillStyle = 'rgba(60,40,25,.18)'; g.fillRect(0, h - 6, w, 6); };
  const zocalo = (g, w, h) => {
    g.fillStyle = '#8b8172'; g.fillRect(0, h - 34, w, 34);
    g.fillStyle = 'rgba(70,50,35,.45)'; g.fillRect(0, 0, w, 9);
  };
  return {
    balcon: fachada(lienzo(256, 288, (g, w, h) => { linea(g, w, h); hueco(g, 82, 52, 92, 226, '#46535a', '#cfc4ae'); })),
    ventana: fachada(lienzo(256, 288, (g, w, h) => { linea(g, w, h); hueco(g, 74, 74, 108, 130, '#4d5b63', '#d8cfbd'); })),
    comercio: fachada(lienzo(256, 360, (g, w, h) => {
      zocalo(g, w, h);
      g.fillStyle = '#3a322c'; g.fillRect(16, 70, w - 32, h - 70);
      g.fillStyle = '#6f8288'; g.fillRect(28, 116, w - 56, h - 152);
      g.fillStyle = 'rgba(255,240,210,.22)'; g.fillRect(28, 116, w - 56, 90);
      g.fillStyle = '#3a322c'; g.fillRect(w / 2 - 4, 116, 8, h - 152);
    }, THREE.ClampToEdgeWrapping)),
    portal: fachada(lienzo(256, 360, (g, w, h) => {
      zocalo(g, w, h);
      g.fillStyle = '#b5a88f'; g.fillRect(64, 72, 128, h - 72);
      g.fillStyle = '#4a2f20'; g.fillRect(78, 88, 100, h - 88);
      g.fillStyle = '#38231a'; g.fillRect(126, 88, 4, h - 88); g.fillRect(78, 150, 100, 5);
    }, THREE.ClampToEdgeWrapping)),
    liso: new THREE.MeshLambertMaterial({ vertexColors: true }),
    hierro: new THREE.MeshLambertMaterial({ color: 0x2b2a2c }),
    tronco: new THREE.MeshLambertMaterial({ color: 0x5b4632 }),
    copa: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
  };
}

// Suelo: la textura del sector dice qué hay (rojo asfalto, verde hierba, azul adoquín; negro, losa)
// y el dibujo se calcula en metros, así no se emborrona al acercarse.
export function materialSuelo(mapa) {
  const m = new THREE.MeshLambertMaterial({ map: mapa });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSuelo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSuelo = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec2 vSuelo;
      float azar(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float junta(vec2 p, vec2 t, float g) {
        vec2 q = p / t; q.x += .5 * mod(floor(q.y), 2.);
        vec2 b = abs(fract(q) - .5) * t, an = fwidth(p) + .002;
        vec2 l = smoothstep(t * .5 - g - an, t * .5 - g + an, b);
        return max(l.x, l.y) * clamp(1. - max(an.x, an.y) * 3., 0., 1.);
      }
      vec3 piezas(vec2 p, vec2 t, float g, vec3 c) {
        vec2 q = p / t; q.x += .5 * mod(floor(q.y), 2.);
        float lejos = clamp(1. - max(fwidth(p.x), fwidth(p.y)) * 3., 0., 1.);
        return c * (1. + (azar(floor(q)) - .5) * .14 * lejos) * (1. - .28 * junta(p, t, g));
      }`)
      .replace('#include <map_fragment>', `
        vec3 zona = texture2D(map, vMapUv).rgb;
        vec3 c = piezas(vSuelo, vec2(.8, .5), .006, vec3(.47, .43, .37));
        c = mix(c, piezas(vSuelo, vec2(.22, .14), .008, vec3(.33, .31, .29)), smoothstep(.35, .65, zona.b));
        c = mix(c, vec3(.115, .118, .125) * (.94 + .12 * azar(floor(vSuelo * 14.))), smoothstep(.45, .55, zona.r));
        c = mix(c, vec3(.17, .25, .08) * (.88 + .24 * azar(floor(vSuelo * 5.))), smoothstep(.45, .55, zona.g));
        diffuseColor.rgb = c;`);
  };
  return m;
}
