import * as THREE from 'three';
import { materialSuelo } from './materiales.js';

// Edificios sin ficha: tonos sacados de las fotos del centro, repartidos al azar pero siempre igual.
const MUROS = ['e6dcc0', 'ddd2b8', 'e2c99a', 'd8c4a0', 'c9b48c', 'e8e2d4', 'c99a72', 'd3c3a6'];
const MODERNOS = ['b07a5a', 'c9b795', 'a86a4c', 'd9cfb8', 'bfa988'];
const MIRADORES = ['d8d6cc', '5a3a2a', '3a3c3e', 'e4e2da', '7a4a30'];
const TEJAS = ['9a5f45', '8f5842', 'a56a4c', '87523e'];
const ESCALA = { revoco: 2.6, sillar: 3, mamposteria: 2.4, ladrillo: 1.4, teja: 2.5 }; // metros por repetición
const CARPINTERIA = { m: [0, 7, 5, 0], b: [1, 1, 6, 1], p: [2, 0, 2, 7], v: [3, 3, 3, 2], g: [4, 4, 4, 4] };
const VENTANAS = { m: [8, 10, 8], b: [9, 9, 13], p: [10, 8, 10], v: [11, 11, 10], g: [12, 12, 12] };
const TIENDAS = [24, 25, 26, 30, 31, 25, 27];
const color = new THREE.Color();

class Malla {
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
export { FAROL };
export const BALCON = barandilla();
const TRONCO = new THREE.CylinderGeometry(.13, .2, 3, 6).translate(0, 1.5, 0);
const COPA = new THREE.IcosahedronGeometry(1, 1);

const HSL = {};
const tono = (h, sat = .78) => { // las fotos están hechas a pleno sol: se rebaja la saturación
  const c = new THREE.Color('#' + h); c.getHSL(HSL, THREE.SRGBColorSpace);
  return c.setHSL(HSL.h, HSL.s * sat, HSL.l, THREE.SRGBColorSpace);
};
const FAROL = (() => {
  const m = new Malla(), c = new THREE.Color(1, 1, 1);
  prisma(m, 0, -.35, 0, .025, .35, -.02, .02, c); prisma(m, 0, -.6, 0, .13, .13, -.02, .03, c); prisma(m, 0, -.6, 0, .17, .17, .5, .56, c); prisma(m, 0, -.6, 0, .07, .07, .56, .72, c);
  for (const [a, b] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) prisma(m, a * .13, -.6 + b * .13, 0, .012, .012, 0, .5, c);
  return m.geometria();
})();
const LUZ = new THREE.BoxGeometry(.2, .44, .2).translate(0, .27, .6);

// Prisma recto de medio ancho a y medio fondo b, girado con el muro.
function prisma(m, x, y, giro, a, b, z0, z1, c, ux = Math.cos(giro), uy = Math.sin(giro)) {
  const e = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [x + ux * s - uy * t, y + uy * s + ux * t]);
  for (let k = 0; k < 4; k++) {
    const p = e[k], q = e[(k + 1) % 4], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    m.cara([[...p, z0, 0, z0 / 3], [...q, z0, l / 3, z0 / 3], [...q, z1, l / 3, z1 / 3], [...p, z1, 0, z1 / 3]], [(q[1] - p[1]) / l, -(q[0] - p[0]) / l, 0], c);
  }
  m.cara([[...e[0], z1, 0, 0], [...e[1], z1, .1, 0], [...e[2], z1, .1, .1], [...e[3], z1, 0, .1]], [0, 0, 1], c);
  m.cara([[...e[3], z0, 0, 0], [...e[2], z0, .1, 0], [...e[1], z0, .1, .1], [...e[0], z0, 0, .1]], [0, 0, -1], c);
}

// Muro recto con sistema propio: s a lo largo, z hacia arriba, o hacia la calle.
class Muro {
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
  casilla(i, s0, s1, z0, z1, c, o = .03) {
    const u = i % 8 / 8, v = 1 - (Math.floor(i / 8) + 1) / 4, e = .0008, a = this.en(s0, o), b = this.en(s1, o);
    this.mallas.hueco.cara([[...a, z0, u + e, v + e], [...b, z0, u + .125 - e, v + e], [...b, z1, u + .125 - e, v + .25 - e], [...a, z1, u + e, v + .25 - e]], this.n, c);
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

function fichaDe(e) {
  if (e.f) return { ...e.f, propia: true };
  const nuevo = e.anyo >= 1955, s = e.s, c = nuevo ? MODERNOS[s % 5] : MUROS[s % 8];
  return { m: nuevo && s % 5 % 2 === 0 ? 'ladrillo' : 'revoco', c, j: nuevo ? 'cfc6b2' : 'cdb990', bm: s % 3 ? 'sillar' : 'revoco', b: ['c9b48c', 'bfae90', 'a89a84'][s % 3], g: s % 4 ? 'T' : 'S',
    h: nuevo ? ['VB', 'V', 'VVB'][s % 3] : ['CB', 'B', 'BBV', 'BV'][s % 4], mir: MIRADORES[s % 5], carp: 'mbpmgmp'[s % 7], sop: '-' };
}

function edificio(e, mallas, sueltos, { bajo, planta }) {
  const f = fichaDe(e), z = e.z;
  const muro = tono(f.c), jamba = tono(f.j), base = tono(f.b), mir = tono(f.mir, .6), teja = tono(TEJAS[e.s % 4]), alero = tono(f.propia ? '4a3a2e' : '6a5644');
  const medianera = muro.clone().lerp(tono('b5aa98'), .6);
  const forjado = k => z + (k ? bajo + (k - 1) * planta : 0);
  let azar = e.s + 1;
  const elige = v => v[(azar = (azar * 16807) % 2147483647) % v.length];

  const hueco = (w, tipo, s0, s1, k) => { // un hueco de la planta k entre s0 y s1
    const m = (s0 + s1) / 2, zf = forjado(k), carp = f.carp;
    if (tipo === '-') return;
    if (tipo === 'G') return acristalar(w, s0 + .08, s1 - .08, zf, zf + planta, mir, .06);
    if (tipo === 'K') return w.casilla(19, s0, s1, zf, zf + planta, tono('d5d8da'), .05);
    if (tipo === 'V') { w.casilla(elige(VENTANAS[carp]), m - .65, m + .65, zf + .85, zf + 2.45, jamba); if (f.propia) w.barra('sillar', m - .7, m + .7, zf + .76, zf + .87, .1, jamba); return; }
    const arco = tipo === 'A' || tipo === 'D', a = arco ? .8 : .65;
    w.casilla(arco ? 14 : elige(CARPINTERIA[carp]), m - a, m + a, zf + .05, zf + (arco ? 2.75 : 2.62), jamba);
    if (f.propia && !arco) w.barra('sillar', m - .72, m + .72, zf + 2.6, zf + 2.7, .08, jamba);
    if (tipo === 'C' || tipo === 'D') sueltos.balcones.push([...w.en(m), zf + .06, w.giro, (s1 - s0) / 1.6]);
    else sueltos.balcones.push([...w.en(m), zf + .06, w.giro, 1]);
  };
  const acristalar = (w, s0, s1, z0, z1, c, o) => {
    const n = Math.max(1, Math.round((s1 - s0) / .66)), d = (s1 - s0) / n, v = elige([16, 17, 18]);
    for (let i = 0; i < n; i++) w.casilla(i % 3 === 2 ? 16 : v, s0 + i * d, s0 + (i + 1) * d, z0, z1, c, o);
  };

  for (const v of e.v) {
    const nave = v.nave && f.nave;
    for (const [clase, x1, y1, x2, y2, z0, z1, frente] of v.m) {
      const tipo = clase === 's' ? 'c' : clase; // 's': fondo de soportal, en penumbra
      for (const m of Object.values(mallas)) m.sombra = clase === 's' ? .5 : 1;
      const w = new Muro(mallas, x1, y1, x2, y2), L = w.L;
      if (tipo === 'm') { w.pano('revoco', 0, L, z0, z1, medianera); continue; }
      if (nave) {
        w.pano('sillar', 0, L, z0, z1, tono(f.navec));
        if (L > 15 && frente) { // portada de Santa María la Mayor
          const m = L * .22;
          w.barra('sillar', m - 2.4, m + 2.4, z0, z + 5.6, .35, jamba);
          w.casilla(22, m - 1.5, m + 1.5, z - .3, z + 4.7, tono('a8845c'), .38);
          for (const q of [.5, .75]) w.casilla(20, L * q - .5, L * q + .5, z + 6, z + 8, jamba);
        }
        continue;
      }
      if (tipo === 'g') { // mirador: acristalado de suelo a techo, planta a planta
        for (let k = 1; k < 14 && forjado(k) < z1 - .5; k++) {
          const a = Math.max(z0, forjado(k)), b = Math.min(z1, forjado(k + 1));
          if (b - a > planta * .6 && L > .3) acristalar(w, 0, L, a, b, mir, 0); else w.pano('liso', 0, L, a, b, mir);
        }
        if (L > .5) w.barra('liso', 0, L, z1 - .12, z1, .1, mir);
        continue;
      }
      const vanos = L < 1.5 ? 0 : Math.max(1, Math.round(L / (f.propia ? 2.7 : 2.9))), d = L / (vanos || 1);
      const techoBajo = Math.min(forjado(1), z1);
      if (z0 < z + 1) { // planta baja
        w.pano(f.bm, 0, L, z0, techoBajo, tipo === 'p' ? medianera : base);
        if (tipo === 'c' && techoBajo - z > 3) for (let i = 0; i < vanos; i++) {
          const m = (i + .5) * d, a = Math.min(d * .46, 1.35);
          if (f.g === 'R') w.casilla(i % 3 === 1 ? 22 : 23, m - a, m + a, z, z + 3.35, jamba);
          else if (f.g === 'S') { if (i === e.s % vanos) w.casilla(28, m - .8, m + .8, z, z + 2.9, jamba); else w.casilla(20, m - .45, m + .45, z + 1.3, z + 2.3, jamba); }
          else if (vanos > 1 && i === e.s % vanos) w.casilla(elige([28, 28, 29]), m - .8, m + .8, z, z + 3, jamba);
          else w.casilla(elige(TIENDAS), m - a, m + a, z, z + 3.25, base);
        }
      }
      const desde = Math.max(z0, forjado(1));
      if (z1 - desde > .05 && desde > z0 - .01 || z0 >= z + 1) {
        const a = Math.max(z0, forjado(1));
        w.pano(f.m, 0, L, a, z1, tipo === 'p' && !f.propia ? medianera : muro);
        for (let k = 1; k < 14 && forjado(k + 1) <= z1 + .3; k++) {
          if (forjado(k) < a - .2) continue;
          const t = tipo === 'p' ? 'V' : f.h[Math.min(k, f.h.length) - 1];
          for (let i = 0; i < vanos; i++) hueco(w, t, i * d, (i + 1) * d, k);
          if (f.propia && frente && k > 1) w.barra('sillar', 0, L, forjado(k) - .1, forjado(k) + .03, .05, jamba);
        }
        if (f.propia && tipo === 'c' && z0 < forjado(1) + .1) w.barra('sillar', 0, L, forjado(1) - .14, forjado(1) + .04, .1, jamba);
      }
      if (v.p && Math.abs(z1 - v.t) < .1 && L > .3) { // alero de madera y teja
        const o = tipo === 'c' ? .6 : .3, A = w.en(-.02, o), B = w.en(L + .02, o), a = w.en(0), b = w.en(L), y = z1 - o * .36, n = w.n;
        mallas.teja.cara([[...A, y + .1, 0, 0], [...B, y + .1, L / 2.5, 0], [...b, z1 + .06, L / 2.5, o / 2.5], [...a, z1 + .06, 0, o / 2.5]], [n[0] * .34, n[1] * .34, .94], teja);
        mallas.liso.cara([[...A, y], [...B, y], [...B, y + .1], [...A, y + .1]], n, teja);
        mallas.liso.cara([[...a, y], [...b, y], [...B, y], [...A, y]], [0, 0, -1], alero);
      }
    }
    for (const m of Object.values(mallas)) m.sombra = 1;
    if (e.f && !v.g) { // un farol de pared por edificio
      const m = v.m.find(q => q[7] && Math.hypot(q[3] - q[1], q[4] - q[2]) > 3 && q[6] > z + bajo + 1);
      if (m && !sueltos.hechos.has(e.rc)) { sueltos.hechos.add(e.rc); const w = new Muro(mallas, m[1], m[2], m[3], m[4]); sueltos.faroles.push([...w.en(.15), z + bajo + .25, w.giro, 1]); }
    }
    for (const [vert, idx] of v.r) tejado(mallas, vert, idx, v.p, teja, v.g ? mir : tono('a39a8c'));
    if (v.b) { // techo de lo que vuela
      const [vert, idx] = v.b, m = mallas.liso, i0 = m.p.length / 3, c = v.g ? mir : tono('8f8674');
      for (let k = 0; k < vert.length; k += 3) m.vertice(vert[k], vert[k + 1], vert[k + 2], [0, 0, -1], c);
      for (let k = 0; k < idx.length; k += 3) {
        const [a, b, d] = [idx[k], idx[k + 1], idx[k + 2]], P = i => [vert[i * 3], vert[i * 3 + 1]];
        const g = (P(b)[0] - P(a)[0]) * (P(d)[1] - P(a)[1]) - (P(b)[1] - P(a)[1]) * (P(d)[0] - P(a)[0]);
        m.i.push(i0 + a, i0 + (g > 0 ? d : b), i0 + (g > 0 ? b : d));
      }
    }
    for (const [x1, y1, x2, y2] of v.s ?? []) soportal(new Muro(mallas, x1, y1, x2, y2), z, forjado(1), f, base, jamba);
  }
  if (f.reloj) torreReloj(e, mallas, muro, jamba);
}

function soportal(w, z, techo, f, piedra, jamba) {
  const n = Math.max(1, Math.round(w.L / 3.3)), d = w.L / n, c = piedra;
  for (let i = 0; i <= n; i++) {
    const s = Math.min(Math.max(i * d, .28), w.L - .28);
    prisma(w.mallas.sillar, ...w.en(s, -.28), w.giro, .28, .28, z - 2, techo - (f.sop === 'a' ? .9 : .35), c);
    prisma(w.mallas.sillar, ...w.en(s, -.28), w.giro, .34, .34, z - 2, z + .45, c);
    prisma(w.mallas.sillar, ...w.en(s, -.28), w.giro, .35, .35, techo - (f.sop === 'a' ? 1.12 : .5), techo - (f.sop === 'a' ? .9 : .35), jamba);
  }
  if (f.sop !== 'a') { // dintel de viga
    const caja = (a, b) => w.pano('liso', 0, w.L, techo - .35, techo, a, b);
    caja(tono('8a7458'), 0);
    const t = new Muro(w.mallas, ...w.en(w.L, -.56), ...w.en(0, -.56));
    t.pano('liso', 0, w.L, techo - .35, techo, tono('6f5c46'));
    const [a, b, g, h] = [w.en(0, -.56), w.en(w.L, -.56), w.en(w.L), w.en(0)];
    w.mallas.liso.cara([[...a, techo - .35], [...b, techo - .35], [...g, techo - .35], [...h, techo - .35]], [0, 0, -1], tono('6f5c46'));
    return;
  }
  const m = w.mallas.sillar, k = 3, P = 10;
  for (let i = 0; i < n; i++) { // arcos rebajados entre pilares
    const s0 = i * d + (i ? .28 : .56), s1 = (i + 1) * d - (i < n - 1 ? .28 : .56), alto = q => techo - .9 + .68 * Math.sqrt(Math.max(0, 1 - ((q - (s0 + s1) / 2) / ((s1 - s0) / 2)) ** 2));
    const cortes = [i * d, ...Array.from({ length: P + 1 }, (_, j) => s0 + (s1 - s0) * j / P), (i + 1) * d];
    for (let j = 0; j < cortes.length - 1; j++) {
      const a = cortes[j], b = cortes[j + 1], lado = j === 0 || j === cortes.length - 2, za = lado ? techo - .9 : alto(a), zb = lado ? techo - .9 : alto(b);
      for (const [o, signo] of [[0, 1], [-.56, -1]]) {
        const p = [[...w.en(a, o), za, a / k, za / k], [...w.en(b, o), zb, b / k, zb / k], [...w.en(b, o), techo, b / k, techo / k], [...w.en(a, o), techo, a / k, techo / k]];
        m.cara(signo > 0 ? p : [p[1], p[0], p[3], p[2]], w.n.map(q => q * signo), c);
      }
      if (!lado) { const l = Math.hypot(b - a, zb - za), nz = -(b - a) / l, ns = (zb - za) / l; m.cara([[...w.en(a, -.56), za, 0, 0], [...w.en(b, -.56), zb, .1, 0], [...w.en(b), zb, .1, .2], [...w.en(a), za, 0, .2]], [w.ux * ns, w.uy * ns, nz], c); }
    }
  }
}

function torreReloj(e, mallas, muro, jamba) { // Palacio de la Audiencia
  const v = e.v.filter(q => q.s?.length).sort((a, b) => b.s[0][0] - a.s[0][0]).map(q => q.s).flat().sort((a, b) => Math.hypot(b[2] - b[0], b[3] - b[1]) - Math.hypot(a[2] - a[0], a[3] - a[1]))[0];
  if (!v) return;
  const w = new Muro(mallas, ...v), z = Math.max(...e.v.filter(q => q.s?.length).map(q => q.t)), m = w.L / 2, p = w.en(m, -.5);
  prisma(mallas.sillar, ...p, w.giro, 1.5, .4, z - .3, z + 2.3, muro);
  prisma(mallas.sillar, ...p, w.giro, 1.7, .5, z + 2.3, z + 2.5, jamba);
  w.casilla(21, m - .95, m + .95, z + .3, z + 2.2, jamba, -.08);
  for (const s of [-.6, .6]) prisma(mallas.liso, ...w.en(m + s, -.5), w.giro, .04, .04, z + 2.5, z + 4.6, tono('2a2a2c'));
  prisma(mallas.liso, ...p, w.giro, .7, .05, z + 4.6, z + 4.7, tono('2a2a2c'));
  prisma(mallas.liso, ...p, w.giro, .32, .32, z + 3.5, z + 4.3, tono('4d5a4c'));
}

function tejado(mallas, vert, idx, inclinado, teja, plano) {
  const m = inclinado ? mallas.teja : mallas.liso;
  for (let k = 0; k < idx.length; k += 3) {
    const t = [idx[k], idx[k + 1], idx[k + 2]].map(i => [vert[i * 3], vert[i * 3 + 1], vert[i * 3 + 2] + (inclinado ? .06 : 0)]);
    const a = t[1].map((q, i) => q - t[0][i]), b = t[2].map((q, i) => q - t[0][i]);
    let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    if (n[2] < 0) { n = n.map(q => -q); t.reverse(); }
    const l = Math.hypot(...n) || 1, h = Math.hypot(n[0], n[1]), i0 = m.p.length / 3;
    const [dx, dy] = h > .05 * l ? [n[0] / h, n[1] / h] : [.26, -.97]; // las tejas bajan por la pendiente
    for (const q of t) m.vertice(...q, n.map(q => q / l), inclinado ? teja : plano, (-dy * q[0] + dx * q[1]) / 2.5, -(dx * q[0] + dy * q[1]) / 2.5);
    m.i.push(i0, i0 + 1, i0 + 2);
  }
}

// Plátanos podados, como los de las plazas de Soria en invierno.
function platano(m, x, y, z, semilla) {
  let r = semilla * 7919 % 2147483647 || 1;
  const az = () => (r = r * 16807 % 2147483647) / 2147483647, c = tono('8f8674'), nudo = tono('756a58');
  const rama = (a, b, ra, rb, col) => {
    const d = b.map((q, i) => q - a[i]), l = Math.hypot(...d), u = d.map(q => q / l), s = Math.abs(u[2]) > .9 ? [1, 0, 0] : [0, 0, 1];
    let e = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]]; const le = Math.hypot(...e); e = e.map(q => q / le);
    const g = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
    const p = (o, rr, t) => o.map((q, i) => q + rr * (Math.cos(t) * e[i] + Math.sin(t) * g[i]));
    for (let k = 0; k < 6; k++) { const t = k * Math.PI / 3, w = t + Math.PI / 3, h = (t + w) / 2; m.cara([p(a, ra, t), p(a, ra, w), p(b, rb, w), p(b, rb, t)], e.map((q, i) => Math.cos(h) * q + Math.sin(h) * g[i]), col); }
  };
  const cruz = [x, y, z + 2.6];
  rama([x, y, z - .3], cruz, .2, .16, c);
  for (let k = 0, n = 5; k < n; k++) {
    const t = k / n * 6.283 + az(), codo = [x + Math.cos(t) * 1.1, y + Math.sin(t) * 1.1, z + 3.3 + az() * .4];
    rama(cruz, codo, .13, .1, c);
    for (let j = 0; j < 2; j++) {
      const w = t + (j - .5) * 1.1, fin = [codo[0] + Math.cos(w) * (.9 + az() * .4), codo[1] + Math.sin(w) * (.9 + az() * .4), codo[2] + .5 + az() * .7];
      rama(codo, fin, .09, .07, c);
      rama(fin, [fin[0] + Math.cos(w) * .08, fin[1] + Math.sin(w) * .08, fin[2] + .22], .13, .09, nudo);
      for (let i = 0; i < 3; i++) rama(fin, [fin[0] + (az() - .5) * .7, fin[1] + (az() - .5) * .7, fin[2] + .5 + az() * .5], .018, .008, nudo);
    }
  }
}

function fuente(m, x, y, z) { // Fuente de los Leones, simplificada
  const c = tono('b3a88f'), o = tono('9a8f78');
  prisma(m.sillar, x, y, -.25, 3.6, 3.6, z - 1, z + .15, o); prisma(m.sillar, x, y, -.25, 3.1, 3.1, z, z + .3, o);
  for (const [a, b, r, t] of [[0, 2.5, 2.6, .12], [0, -2.5, 2.6, .12], [2.5, 0, .12, 2.6], [-2.5, 0, .12, 2.6]]) { const k = Math.cos(-.25), s = Math.sin(-.25); prisma(m.sillar, x + a * k - b * s, y + a * s + b * k, -.25, r, t, z, z + .95, c); }
  prisma(m.liso, x, y, -.25, 2.4, 2.4, z, z + .7, tono('4c5e62'));
  prisma(m.sillar, x, y, -.25, .75, .75, z, z + 1.7, c); prisma(m.sillar, x, y, -.25, .9, .9, z + 1.7, z + 1.9, c);
  prisma(m.sillar, x, y, -.25, .4, .4, z + 1.9, z + 4, c); prisma(m.sillar, x, y, -.25, .55, .55, z + 4, z + 4.2, c); prisma(m.sillar, x, y, .5, .25, .25, z + 4.2, z + 4.9, c);
  for (const [a, b] of [[1.15, 0], [-1.15, 0], [0, 1.15], [0, -1.15]]) { prisma(m.sillar, x + a, y + b, -.25, .3, .3, z + .7, z + 1.35, o); prisma(m.sillar, x + a * 1.2, y + b * 1.2, -.25, .2, .2, z + 1.3, z + 1.75, o); }
}

function suelo(datos, i, j, lado, relieve, texturas) {
  const px = 1024, c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), esc = px / lado;
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  for (const [capa, tono] of [['hierba', '#0f0'], ['adoquin', '#00f'], ['asfalto', '#f00']]) {
    g.fillStyle = tono;
    for (const p of datos.suelo[capa] ?? []) {
      g.beginPath();
      for (const a of p) {
        for (let k = 0; k < a.length; k += 2) g[k ? 'lineTo' : 'moveTo']((a[k] - i * lado) * esc, px - (a[k + 1] - j * lado) * esc);
        g.closePath();
      }
      g.fill('evenodd');
    }
  }
  const mapa = new THREE.CanvasTexture(c);
  mapa.anisotropy = 8;
  const n = 40, geo = new THREE.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2).translate((i + .5) * lado, 0, -(j + .5) * lado);
  const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, relieve.altura(p.getX(k), -p.getZ(k)));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, materialSuelo(mapa, texturas));
  m.receiveShadow = true;
  return m;
}

const enPlaza = (x, y) => y > -80 && y < 60 && x > -235; // los árboles de las plazas van podados

// Geometría sin materiales: la usa el juego y también el render de Blender.
export function geometriaSector(datos, indice, relieve, clave) {
  const mallas = Object.fromEntries(['revoco', 'sillar', 'mamposteria', 'ladrillo', 'teja', 'liso', 'hueco'].map(k => [k, new Malla()]));
  const sueltos = { balcones: [], faroles: [], hechos: new Set() };
  for (const e of datos.edificios) edificio(e, mallas, sueltos, indice);
  for (const [x, y] of datos.arboles) if (enPlaza(x, y)) platano(mallas.liso, x, y, relieve.altura(x, y), Math.round(Math.abs(x * 31 + y * 17)) + 1);
  for (const [tipo, x, y] of indice.muebles) if (tipo === 'fuente' && clave === `${Math.floor(x / indice.lado)}_${Math.floor(y / indice.lado)}`) fuente(mallas, x, y, relieve.altura(x, y));
  return { mallas, balcones: sueltos.balcones, faroles: sueltos.faroles, arboles: datos.arboles.filter(([x, y]) => !enPlaza(x, y)) };
}

export function construirSector(datos, clave, indice, relieve, mats) {
  const [i, j] = clave.split('_').map(Number), grupo = new THREE.Group();
  const { mallas, balcones, faroles, arboles } = geometriaSector(datos, indice, relieve, clave);
  for (const [k, m] of Object.entries(mallas)) {
    if (!m.i.length) continue;
    const malla = new THREE.Mesh(m.geometria(), mats[k]);
    malla.castShadow = k !== 'hueco'; malla.receiveShadow = true;
    grupo.add(malla);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1);
  for (const [geo, mat, lista] of [[BALCON, mats.hierro, balcones], [FAROL, mats.hierro, faroles], [LUZ, mats.luz, faroles]]) {
    if (!lista.length) continue;
    const inst = new THREE.InstancedMesh(geo, mat, lista.length);
    lista.forEach(([x, y, z, a, sx], k) => inst.setMatrixAt(k, m4.compose(new THREE.Vector3(x, z, -y), q.setFromAxisAngle(eje, a), uno.set(sx, 1, 1))));
    inst.castShadow = mat === mats.hierro;
    grupo.add(inst);
  }
  if (arboles.length) {
    const t = new THREE.InstancedMesh(TRONCO, mats.tronco, arboles.length);
    const h = new THREE.InstancedMesh(COPA, mats.copa, arboles.length * 3);
    arboles.forEach(([x, y], k) => {
      const z = relieve.altura(x, y), s = .85 + (Math.abs(x * 7 + y * 13) % 1) * .4;
      t.setMatrixAt(k, m4.compose(new THREE.Vector3(x, z, -y), q.identity(), new THREE.Vector3(s, s, s)));
      [[0, 4.3, 0, 1.9], [.9, 3.6, .5, 1.3], [-.7, 3.7, -.8, 1.4]].forEach(([dx, dy, dz, r], l) => {
        h.setMatrixAt(k * 3 + l, m4.compose(new THREE.Vector3(x + dx * s, z + dy * s, -y + dz * s), q.setFromAxisAngle(eje, x + l), new THREE.Vector3(r * s, r * s, r * s)));
        h.setColorAt(k * 3 + l, color.setHSL(.25 + (k % 5) * .008, .38, .3 + l * .025));
      });
    });
    for (const m of [t, h]) { m.castShadow = m.receiveShadow = true; grupo.add(m); }
  }
  const s = suelo(datos, i, j, indice.lado, relieve, mats.suelo);
  grupo.add(s);
  grupo.userData.liberar = () => {
    grupo.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh) o.geometry.dispose();
    });
    s.material.map.dispose(); s.material.dispose();
  };
  return grupo;
}
