// Cielo, sol y noche. La hora va de 0 a 24.
import * as THREE from 'three';

export const HORAS = { manana: 9.5, tarde: 17, anochecer: 20.3, noche: 23 };
export const noche = { value: 0 }; // la usan también las ventanas
const P = (h, bajo, alto, nube, hemi, suelo, fuerza, sol, luz, dir, n) => ({ h, bajo, alto, nube, hemi, suelo, fuerza, sol, luz, dir, n });
const MOMENTOS = [
  P(0, 0x141a29, 0x070b18, 0x1c2230, 0x7286b8, 0x2b2c3c, 1.05, 0x9db4e8, .5, [.4, .8, -.3], 1),
  P(6, 0x1b2233, 0x0a1020, 0x232a3a, 0x7286b8, 0x2b2c3c, 1.05, 0x9db4e8, .45, [.8, .5, -.2], 1),
  P(8, 0xcdb7a4, 0x7d94ad, 0xb9aca2, 0xdcd6d0, 0x8d8071, 1.7, 0xffd9ac, 1.3, [.8, .42, -.1], 0),
  P(10, 0xb9c3ca, 0x5f82a6, 0xa9adb0, 0xe2e2de, 0x94826c, 2, 0xfff0da, 1.9, [.6, .7, .3], 0),
  P(17, 0xaeb6bb, 0x71869a, 0xa4a6a6, 0xe2ddd2, 0x94826c, 2.05, 0xffe9cc, 1.6, [-.42, .72, .55], 0),
  P(20.3, 0xc48a6a, 0x3f4a6e, 0x8d6466, 0xc0a6ae, 0x5f5048, 1.35, 0xff9d5c, 1.25, [-.82, .34, .2], .75),
  P(22, 0x1c2235, 0x090d1c, 0x22283a, 0x7286b8, 0x2b2c3c, 1.1, 0x9db4e8, .5, [-.3, .8, -.3], 1),
  P(24, 0x141a29, 0x070b18, 0x1c2230, 0x7286b8, 0x2b2c3c, 1.05, 0x9db4e8, .5, [.4, .8, -.3], 1),
];

export function crearAmbiente(escena, tactil) {
  const horizonte = new THREE.Color(), alto = new THREE.Color(), nube = new THREE.Color(), hacia = new THREE.Vector3(), A = new THREE.Color(), B = new THREE.Vector3();
  escena.fog = new THREE.Fog(horizonte, tactil ? 60 : 90, tactil ? 230 : 420);
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { bajo: { value: horizonte }, alto: { value: alto }, nube: { value: nube }, noche },
    vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 bajo, alto, nube; uniform float noche; varying vec3 d;
      float az(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + 1.), f.x), f.y); }
      void main() { // nubes sobre el degradado; de noche, estrellas entre ellas
        float h = clamp(d.y, 0., 1.), n = 0., a = .5; vec2 p = d.xz / (h + .18) * 1.3, q = d.xz / (h + .4) * 95.;
        for (int i = 0; i < 5; i++) { n += a * ruido(p); p = p * 2.1 + 7.; a *= .5; }
        vec3 c = mix(bajo, alto, pow(h, .55)); float tapa = smoothstep(.36, .66, n) * smoothstep(.02, .3, h) * .85, e = az(floor(q));
        c += noche * step(.991, e) * smoothstep(.32, .05, length(fract(q) - .5)) * smoothstep(.05, .3, h) * .8;
        c = mix(c, nube * (1.62 * (.62 + .55 * n)), tapa);
        gl_FragColor = vec4(c, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  const hemi = new THREE.HemisphereLight(), sol = new THREE.DirectionalLight();
  sol.castShadow = true;
  sol.shadow.mapSize.set(tactil ? 1024 : 2048, tactil ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
  sol.shadow.bias = -.0006; sol.shadow.normalBias = .06;
  escena.add(cielo, hemi, sol, sol.target);
  return {
    cielo, sol, hacia, hora: null,
    poner(h) {
      this.hora = h = (h % 24 + 24) % 24; let k = 0; while (MOMENTOS[k + 1].h <= h) k++;
      const a = MOMENTOS[k], b = MOMENTOS[k + 1], t = (h - a.h) / (b.h - a.h), mezcla = (c, x, y) => c.set(x).lerp(A.set(y), t), n = (x, y) => x + (y - x) * t;
      mezcla(horizonte, a.bajo, b.bajo); mezcla(alto, a.alto, b.alto); mezcla(nube, a.nube, b.nube); escena.fog.color.copy(horizonte);
      mezcla(hemi.color, a.hemi, b.hemi); mezcla(hemi.groundColor, a.suelo, b.suelo); hemi.intensity = n(a.fuerza, b.fuerza);
      mezcla(sol.color, a.sol, b.sol); sol.intensity = n(a.luz, b.luz); hacia.fromArray(a.dir).lerp(B.fromArray(b.dir), t).normalize();
      noche.value = n(a.n, b.n);
    },
  };
}
