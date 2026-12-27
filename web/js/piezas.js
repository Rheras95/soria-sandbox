// Piezas con las que se construye todo: mallas, muros, prismas y herrajes. x = este, y = norte, z = arriba.
import * as THREE from 'three';

export const ESCALA = { revoco: 2.6, sillar: 3, mamposteria: 2.4, ladrillo: 1.4, teja: 2.5 }; // metros por repetición
const FILAS = 5; // del dibujo de huecos
const color = new THREE.Color();

export class Malla {
  constructor() { this.s = []; this.sombra = 1; this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  vertice(x, y, z, n, c, u = 0, v = 0) {
    this.p.push(x, z, -y); this.n.push(n[0], n[2], -n[1]); const k = this.sombra; this.c.push(c.r * k, c.g * k, c.b * k); this.u.push(u, v); this.s.push(k);
  }
  // esquinas en orden antihorario vistas desde fuera: [x, y, z, u, v]
  cara(e, n, c) {
    const b = this.p.length / 3;
    for (const [x, y, z, u, v] of e) this.vertice(x, y, z, n, c, u, v);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('sombra', new THREE.Float32BufferAttribute(this.s, 1));
    g.setIndex(this.i);
    return g;
  }
}

function barandilla() {
  const m = new Malla(), c = color.set(0xffffff).clone();
  const caja = (x0, x1, y0, y1, z0, z1) => {
    m.cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], c);
    m.cara([[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0], c);
    m.cara([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], c);
    m.cara([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], c);
    m.cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c);
    m.cara([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], [0, 0, -1], c);
  };
  // x a lo largo del muro, y = 0 en el muro y negativa hacia la calle
  caja(-.8, .8, -.5, 0, -.1, 0);
  caja(-.8, .8, -.5, -.46, .96, 1); caja(-.8, -.76, -.5, 0, .96, 1); caja(.76, .8, -.5, 0, .96, 1);
  for (let k = 0; k <= 10; k++) caja(-.8 + k * .158, -.78 + k * .158, -.49, -.47, 0, .97);
  for (const x of [-.79, .77]) for (const y of [-.33, -.17]) caja(x, x + .02, y, y + .02, 0, .97);
  return m.geometria();
}
export const BALCON = barandilla();

const HSL = {};
export const tono = (h, sat = .78) => { // las fotos están hechas a pleno sol: se rebaja la saturación
  const c = new THREE.Color('#' + h); c.getHSL(HSL, THREE.SRGBColorSpace);
  return c.setHSL(HSL.h, HSL.s * sat, HSL.l, THREE.SRGBColorSpace);
};
export const FAROL = (() => {
  const m = new Malla(), c = new THREE.Color(1, 1, 1);
  prisma(m, 0, -.35, 0, .025, .35, -.02, .02, c); prisma(m, 0, -.6, 0, .13, .13, -.02, .03, c); prisma(m, 0, -.6, 0, .17, .17, .5, .56, c); prisma(m, 0, -.6, 0, .07, .07, .56, .72, c);
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) prisma(m, a * .13, -.6 + b * .13, 0, .012, .012, 0, .5, c);
  return m.geometria();
})();
export const LUZ = new THREE.BoxGeometry(.2, .44, .2).translate(0, .27, .6);

// Prisma recto de medio ancho a y medio fondo b, girado con el muro.
export function prisma(m, x, y, giro, a, b, z0, z1, c, ux = Math.cos(giro), uy = Math.sin(giro)) {
  const e = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [x + ux * s - uy * t, y + uy * s + ux * t]);
  for (let k = 0; k < 4; k++) {
    const p = e[k], q = e[(k + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    m.cara([[...p, z0, 0, z0 / 3], [...q, z0, l / 3, z0 / 3], [...q, z1, l / 3, z1 / 3], [...p, z1, 0, z1 / 3]], [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0], c);
  }
  m.cara([[...e[0], z1, 0, 0], [...e[1], z1, .1, 0], [...e[2], z1, .1, .1], [...e[3], z1, 0, .1]], [0, 0, 1], c);
  m.cara([[...e[3], z0, 0, 0], [...e[2], z0, .1, 0], [...e[1], z0, .1, .1], [...e[0], z0, 0, .1]], [0, 0, -1], c);
}

// Lamas verticales de hormigón delante de un muro.
export function lamas(w, s0, s1, z0, z1, paso = .8, c = tono('8b8d8f'), sale = .19) {
  const n = Math.max(1, Math.round((s1 - s0) / paso));
  for (let k = 0; k < n; k++) prisma(w.mallas.liso, ...w.en(s0 + (k + .5) * (s1 - s0) / n, sale), w.giro, .05, sale, z0, z1, c);
}

// Muro recto con sistema propio: s a lo largo, z hacia arriba, o hacia la calle.
export class Muro {
  constructor(mallas, x1, y1, x2, y2) {
    this.L = Math.hypot(x2 - x1, y2 - y1); this.ux = (x2 - x1) / this.L; this.uy = (y2 - y1) / this.L;
    this.n = [this.uy, -this.ux, 0]; this.giro = Math.atan2(this.uy, this.ux);
    Object.assign(this, { mallas, x1, y1 });
  }
  en(s, o = 0) { return [this.x1 + this.ux * s + this.uy * o, this.y1 + this.uy * s - this.ux * o]; }
  pano(mat, s0, s1, z0, z1, c, o = 0) {
    if (z1 - z0 < .01 || s1 - s0 < .01) return;
    const k = ESCALA[mat] ?? 1, d = this.x1 * .7 + this.y1 * .3, a = this.en(s0, o), b = this.en(s1, o);
    this.mallas[mat].cara([[...a, z0, (d + s0) / k, z0 / k], [...b, z0, (d + s1) / k, z0 / k], [...b, z1, (d + s1) / k, z1 / k], [...a, z1, (d + s0) / k, z1 / k]], this.n, c);
  }
  casilla(i, s0, s1, z0, z1, c, o = .03, va = 0, vb = 1) { // va y vb: qué parte de la casilla se usa, de abajo arriba
    const u = i % 8 / 8, v = 1 - (Math.floor(i / 8) + 1) / FILAS, e = .0008, a = this.en(s0, o), b = this.en(s1, o);
    this.mallas.hueco.cara([[...a, z0, u + e, v + va / FILAS + e], [...b, z0, u + .125 - e, v + va / FILAS + e], [...b, z1, u + .125 - e, v + vb / FILAS - e], [...a, z1, u + e, v + vb / FILAS - e]], this.n, c);
  }
  disco(i, m, zc, r, c, o) { // casilla recortada en círculo: escudo y reloj
    const u = i % 8 / 8, v = 1 - (Math.floor(i / 8) + 1) / FILAS, P = (t, q) => [...this.en(m + Math.cos(t) * q, o), zc + Math.sin(t) * q, u + (.5 + Math.cos(t) * q / r / 2) / 8, v + (.5 + Math.sin(t) * q / r / 2) / FILAS];
    for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12, b = a + Math.PI / 12; this.mallas.hueco.cara([P(a, r), P(b, r), P(b, 0), P(a, 0)], this.n, c); }
  }
  barra(mat, s0, s1, z0, z1, sale, c) { // moldura, imposta o repisa
    const m = this.mallas[mat], a = this.en(s0), b = this.en(s1), A = this.en(s0, sale), B = this.en(s1, sale), n = this.n, k = 3;
    m.cara([[...A, z0, s0 / k, z0 / k], [...B, z0, s1 / k, z0 / k], [...B, z1, s1 / k, z1 / k], [...A, z1, s0 / k, z1 / k]], n, c);
    m.cara([[...A, z1, s0 / k, 0], [...B, z1, s1 / k, 0], [...b, z1, s1 / k, .1], [...a, z1, s0 / k, .1]], [0, 0, 1], c);
    m.cara([[...a, z0, s0 / k, 0], [...b, z0, s1 / k, 0], [...B, z0, s1 / k, .1], [...A, z0, s0 / k, .1]], [0, 0, -1], c);
    m.cara([[...a, z0, 0, 0], [...A, z0, .1, 0], [...A, z1, .1, .1], [...a, z1, 0, .1]], [-this.ux, -this.uy, 0], c);
    m.cara([[...B, z0, 0, 0], [...b, z0, .1, 0], [...b, z1, .1, .1], [...B, z1, 0, .1]], [this.ux, this.uy, 0], c);
  }
}
