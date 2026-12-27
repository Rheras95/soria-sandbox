import * as THREE from 'three';
import { materialSuelo } from './materiales.js';
import { BALCON, FAROL, LUZ, Malla, Muro, lamas, prisma, tono } from './piezas.js';
import { MUEBLES, monumento, tapia } from './plaza.js';

// Edificios sin ficha: tonos sacados de las fotos del centro, repartidos al azar pero siempre igual.
const MUROS = ['e6dcc0', 'ddd2b8', 'e2c99a', 'd8c4a0', 'c9b48c', 'e8e2d4', 'c99a72', 'd3c3a6'];
const MODERNOS = ['b07a5a', 'c9b795', 'a86a4c', 'd9cfb8', 'bfa988'];
const MIRADORES = ['d8d6cc', '5a3a2a', '3a3c3e', 'e4e2da', '7a4a30'];
const TEJAS = ['9a5f45', '8f5842', 'a56a4c', '87523e'];
const CARPINTERIA = { m: [0, 7, 5, 0], b: [1, 1, 6, 1], p: [2, 0, 2, 7], v: [3, 3, 3, 2], g: [4, 4, 4, 4] };
const VENTANAS = { m: [8, 10, 8], b: [9, 9, 13], p: [10, 8, 10], v: [11, 11, 10], g: [12, 12, 12] };
const TIENDAS = [24, 25, 26, 30, 31, 25, 27];
const TRONCO = new THREE.CylinderGeometry(.13, .2, 3, 6).translate(0, 1.5, 0);
const COPA = new THREE.IcosahedronGeometry(1, 1);
const color = new THREE.Color();

function fichaDe(e) {
  if (e.f) return { ...e.f, propia: true };
  const nuevo = e.anyo >= 1955, s = e.s, c = nuevo ? MODERNOS[s % 5] : MUROS[s % 8];
  return { m: nuevo && s % 5 % 2 === 0 ? 'ladrillo' : 'revoco', c, j: nuevo ? 'cfc6b2' : 'cdb990', bm: s % 3 ? 'sillar' : 'revoco', b: ['c9b48c', 'bfae90', 'a89a84'][s % 3], g: s % 4 ? 'T' : 'S',
    h: nuevo ? ['VB', 'V', 'VVB'][s % 3] : ['CB', 'B', 'BBV', 'BV'][s % 4], mir: MIRADORES[s % 5], carp: 'mbpmgmp'[s % 7], sop: '-' };
}

function edificio(e, mallas, sueltos, { bajo, planta }, relieve) {
  const f = fichaDe(e), z = e.z;
  const muro = tono(f.c), jamba = tono(f.j), base = tono(f.b), mir = tono(f.mir, .6), teja = tono(TEJAS[e.s % 4]), alero = tono(f.propia ? '4a3a2e' : '6a5644');
  const medianera = muro.clone().lerp(tono('b5aa98'), .6);
  bajo = f.hb ?? bajo; planta = f.hp ?? planta;
  const forjado = k => z + (k ? bajo + (k - 1) * planta : 0);
  const mon = f.mon && monumento(e, f, mallas, sueltos, relieve); // los monumentos se modelan aparte: aquí solo lo que no dibujan
  let azar = e.s + 1;
  const elige = v => v[(azar = (azar * 16807) % 2147483647) % v.length];

  const hueco = (w, tipo, s0, s1, k) => { // un hueco de la planta k entre s0 y s1
    const m = (s0 + s1) / 2, zf = forjado(k), carp = f.carp;
    if (tipo === '-') return;
    if (tipo === 'G') return acristalar(w, s0 + .08, s1 - .08, zf, zf + planta, mir, .06);
    if (tipo === 'L') { w.casilla(19, s0, s1, zf, zf + planta, tono('d5d8da'), .03, .55, .93); return lamas(w, s0, s1, zf, zf + planta, .55); }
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
      if (mon?.(v, w, clase, z0, z1)) continue;
      if (tipo === 'm') { w.pano('revoco', 0, L, z0, z1, medianera); continue; }
      if (nave) { w.pano('sillar', 0, L, z0, z1, tono(f.navec)); w.barra('sillar', 0, L, z1 - .3, z1, .18, jamba); continue; }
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
        if (tipo === 'c' && techoBajo - z > 3 && f.g !== '-') for (let i = 0; i < vanos; i++) {
          const m = (i + .5) * d, a = Math.min(d * .46, 1.35), g = Math.min(z + .9, Math.max(z - 3.2, relieve.altura(...w.en(m, .4)))); // puertas y locales pisan la acera, también en cuesta
          if (f.g === 'L') { w.casilla(19, i * d, (i + 1) * d, z, techoBajo, tono('d5d8da'), .03, .55, .93); lamas(w, i * d, (i + 1) * d, z, techoBajo, .55); }
          else if (f.g === 'R') w.casilla(i % 3 === 1 ? 22 : 23, m - a, m + a, g, Math.min(z + 3.5, g + 3.4), jamba);
          else if (f.g === 'A' || f.g === 'V') { if (vanos > 1 && i === vanos >> 1) w.casilla(f.g === 'A' ? 22 : 28, m - .9, m + .9, g, Math.min(z + 3.4, g + 3.1), jamba); else { w.casilla(f.g === 'A' ? 15 : elige(VENTANAS[f.carp]), m - .65, m + .65, z + 1.1, z + 2.9, jamba); w.barra('sillar', m - .75, m + .75, z + 1, z + 1.1, .1, jamba); } }
          else if (f.g === 'S') { if (i === e.s % vanos) w.casilla(28, m - .8, m + .8, g, Math.min(z + 3.3, g + 2.9), jamba); else w.casilla(20, m - .45, m + .45, z + 1.3, z + 2.3, jamba); }
          else if (vanos > 1 && i === e.s % vanos) w.casilla(elige([28, 28, 29]), m - .8, m + .8, g, Math.min(z + 3.3, g + 3), jamba);
          else w.casilla(elige(TIENDAS), m - a, m + a, g, Math.min(z + 3.3, g + 3.25), base);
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
    if (!mon) for (const [x1, y1, x2, y2] of v.s ?? []) soportal(new Muro(mallas, x1, y1, x2, y2), z, forjado(1), f, base, jamba);
  }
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

function suelo(datos, i, j, lado, relieve, texturas) {
  const px = 1024, c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), esc = px / lado;
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  for (const [capa, tono] of [['hierba', '#0f0'], ['finca', '#ff0'], ['adoquin', '#00f'], ['asfalto', '#f00']]) {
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
  for (const e of datos.edificios) edificio(e, mallas, sueltos, indice, relieve);
  for (const [x, y] of datos.arboles) if (enPlaza(x, y)) platano(mallas.liso, x, y, relieve.altura(x, y), Math.round(Math.abs(x * 31 + y * 17)) + 1);
  for (const [x1, y1, x2, y2] of datos.tapias) tapia(mallas, x1, y1, x2, y2, relieve);
  for (const [tipo, x, y] of indice.muebles) if (clave === `${Math.floor(x / indice.lado)}_${Math.floor(y / indice.lado)}`) MUEBLES[tipo](mallas, x, y, relieve.altura(x, y), indice);
  return { mallas, balcones: sueltos.balcones, faroles: sueltos.faroles, arboles: datos.arboles.filter(([x, y]) => !enPlaza(x, y)) };
}

export function construirSector(datos, clave, indice, relieve, mats) {
  const [i, j] = clave.split('_').map(Number), grupo = new THREE.Group();
  const { mallas, balcones, faroles, arboles } = geometriaSector(datos, indice, relieve, clave);
  for (const [k, m] of Object.entries(mallas)) {
    if (!m.i.length) continue;
    const geo = m.geometria();
    if (k === 'hueco') geo.setAttribute('vela', new THREE.Float32BufferAttribute(Float32Array.from({ length: m.p.length / 3 }, (_, v) => { const a = Math.abs(Math.sin((v >> 2) * 12.9898 + i * 78.2 + j * 37.7) * 43758.5453) % 1; return a > .62 ? .35 + (a - .62) * 1.7 : 0; }), 1)); // qué huecos se encienden de noche
    const malla = new THREE.Mesh(geo, mats[k]);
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
  grupo.userData.faroles = faroles.map(([x, y, z, a]) => [x + Math.sin(a) * .6, y - Math.cos(a) * .6, z + .2]);
  grupo.userData.liberar = () => {
    grupo.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh) o.geometry.dispose();
    });
    s.material.map.dispose(); s.material.dispose();
  };
  return grupo;
}
