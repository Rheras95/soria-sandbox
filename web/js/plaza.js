// Monumentos de la Plaza Mayor, modelados a partir de fotografías. Medidas estimadas sobre las fotos y ajustadas al plano del Catastro.
import { Muro, lamas, prisma, tono } from './piezas.js';




// Tronco de pirámide: obeliscos, remates y basas.
function tronco(m, x, y, giro, a0, a1, z0, z1, c) {
  const E = a => [[-a, -a], [a, -a], [a, a], [-a, a]].map(([s, t]) => [x + Math.cos(giro) * s - Math.sin(giro) * t, y + Math.sin(giro) * s + Math.cos(giro) * t]);
  const p = E(a0), q = E(a1), dz = z1 - z0, l = Math.hypot(dz, a0 - a1) || 1;
  for (let k = 0; k < 4; k++) {
    const j = (k + 1) % 4, L = Math.hypot(p[j][0] - p[k][0], p[j][1] - p[k][1]) || 1, n = [(p[j][1] - p[k][1]) / L * dz / l, -(p[j][0] - p[k][0]) / L * dz / l, (a0 - a1) / l];
    m.cara([[...p[k], z0, 0, z0 / 3], [...p[j], z0, a0 / 1.5, z0 / 3], [...q[j], z1, a1 / 1.5, z1 / 3], [...q[k], z1, 0, z1 / 3]], n, c);
  }
  m.cara([[...q[0], z1, 0, 0], [...q[1], z1, .2, 0], [...q[2], z1, .2, .2], [...q[3], z1, 0, .2]], [0, 0, 1], c);
}

// Elipsoide de pocas caras: leones, piña del obelisco, bolas de los remates.
function bola(m, [x, y, z], [a, b, h], giro, c, lados = 8, anillos = 5) {
  const P = (i, j) => {
    const f = Math.PI * (i / anillos - .5), t = 2 * Math.PI * j / lados, s = Math.cos(f) * Math.cos(t) * a, r = Math.cos(f) * Math.sin(t) * b;
    return [x + Math.cos(giro) * s - Math.sin(giro) * r, y + Math.sin(giro) * s + Math.cos(giro) * r, z + Math.sin(f) * h, j / lados, i / anillos];
  };
  for (let i = 0; i < anillos; i++) for (let j = 0; j < lados; j++) {
    const e = [P(i, j), P(i, j + 1), P(i + 1, j + 1), P(i + 1, j)], g = [0, 1, 2].map(k => e.reduce((q, v) => q + v[k], 0) / 4 - [x, y, z][k]), l = Math.hypot(...g) || 1;
    m.cara(e, g.map(q => q / l), c);
  }
}

// Medio punto entre dos radios, con vuelo o: arquivoltas y roscas de arco.
function rosca(w, mat, m, zc, r0, r1, o, c, caras = 16) {
  for (let i = 0; i < caras; i++) {
    const a = Math.PI * i / caras, b = Math.PI * (i + 1) / caras, P = (t, r, q) => [...w.en(m - Math.cos(t) * r, q), zc + Math.sin(t) * r, (m - Math.cos(t) * r) / 3, (zc + Math.sin(t) * r) / 3];
    w.mallas[mat].cara([P(b, r0, o), P(a, r0, o), P(a, r1, o), P(b, r1, o)].reverse(), w.n, c);
    const h = (a + b) / 2, dir = k => [w.ux * -Math.cos(h) * k, w.uy * -Math.cos(h) * k, Math.sin(h) * k];
    w.mallas[mat].cara([P(a, r1, 0), P(a, r1, o), P(b, r1, o), P(b, r1, 0)], dir(1), c);
    w.mallas[mat].cara([P(b, r0, 0), P(b, r0, o), P(a, r0, o), P(a, r0, 0)], dir(-1), c);
  }
}

// Farola fernandina de fundición, sobre su pedestal.
function farola(m, x, y, z, alto = 3.6) {
  const c = tono('26282b'), L = tono('d8d2bc');
  tronco(m, x, y, 0, .2, .13, z, z + .5, c); tronco(m, x, y, 0, .09, .05, z + .5, z + alto - .3, c); tronco(m, x, y, .78, .11, .11, z + 1.3, z + 1.38, c);
  tronco(m, x, y, 0, .06, .17, z + alto - .3, z + alto, c); tronco(m, x, y, 0, .14, .21, z + alto, z + alto + .48, L);
  tronco(m, x, y, 0, .25, .08, z + alto + .48, z + alto + .68, c); tronco(m, x, y, 0, .05, .01, z + alto + .68, z + alto + .9, c);
}

// Arquería de medio punto. pos: ejes de los pilares; zs: arranque del arco.
function arqueria(w, pos, ap, z, zs, zt, prof, c, basa) {
  const m = w.mallas.sillar, P = 16, k = 3;
  pos.forEach((s, i) => {
    if (i > 0 && i < pos.length - 1) {
      prisma(m, ...w.en(s, -prof / 2), w.giro, ap, prof / 2, z - 1.8, zs, c);
      prisma(m, ...w.en(s, -prof / 2), w.giro, ap + .07, prof / 2 + .07, z - 1.8, z + .42, basa);
      prisma(m, ...w.en(s, -prof / 2), w.giro, ap + .05, prof / 2 + .05, zs - .3, zs - .2, basa); prisma(m, ...w.en(s, -prof / 2), w.giro, ap + .1, prof / 2 + .1, zs - .13, zs, basa);
    }
  });
  const lleno = (a, b) => { // machón de los extremos
    if (b - a < .05) return;
    prisma(m, ...w.en((a + b) / 2, -prof / 2), w.giro, (b - a) / 2, prof / 2, z - 1.8, zt, c);
    prisma(m, ...w.en((a + b) / 2, -prof / 2), w.giro, (b - a) / 2 + .05, prof / 2 + .05, z - 1.8, z + .42, basa);
  };
  lleno(0, pos[0] + ap); lleno(pos.at(-1) - ap, w.L);
  for (let i = 0; i < pos.length - 1; i++) {
    const s0 = pos[i] + ap, s1 = pos[i + 1] - ap, r = (s1 - s0) / 2, mm = (s0 + s1) / 2;
    const h = q => zs + Math.sqrt(Math.max(0, r * r - (q - mm) ** 2)), q = [...Array(P + 1)].map((_, j) => mm - r * Math.cos(Math.PI * j / P));
    const tramo = (a, b, za, zb) => { for (const [o, g] of [[0, 1], [-prof, -1]]) { const p = [[...w.en(a, o), za, a / k, za / k], [...w.en(b, o), zb, b / k, zb / k], [...w.en(b, o), zt, b / k, zt / k], [...w.en(a, o), zt, a / k, zt / k]]; m.cara(g > 0 ? p : [p[1], p[0], p[3], p[2]], w.n.map(v => v * g), c); } };
    if (i) tramo(pos[i], s0, zs, zs);
    if (i < pos.length - 2) tramo(s1, pos[i + 1], zs, zs);
    for (let j = 0; j < P; j++) {
      const a = q[j], b = q[j + 1], za = h(a), zb = h(b), l = Math.hypot(b - a, zb - za);
      tramo(a, b, za, zb);
      m.cara([[...w.en(a, -prof), za, 0, 0], [...w.en(b, -prof), zb, .1, 0], [...w.en(b), zb, .1, .2], [...w.en(a), za, 0, .2]], [w.ux * (zb - za) / l, w.uy * (zb - za) / l, -(b - a) / l], c);
    }
    rosca(w, 'sillar', mm, zs, r, r + .3, .04, basa);
  }
}

// Balcón de losa de piedra con barandilla de hierro y dados en los extremos.
function balconada(w, s0, s1, z, sueltos, basa, dados) {
  w.barra('sillar', s0, s1, z - .16, z + .04, .85, basa); w.barra('sillar', s0 + .05, s1 - .05, z - .3, z - .16, .5, basa);
  const n = Math.round((s1 - s0) / 1.6), d = (s1 - s0) / n;
  for (let i = 0; i < n; i++) sueltos.balcones.push([...w.en(s0 + (i + .5) * d, .33), z + .06, w.giro, d / 1.6]);
  for (const s of dados) { prisma(w.mallas.sillar, ...w.en(s, .72), w.giro, .1, .12, z, z + 1.12, basa); w.barra('sillar', s - .14, s + .14, z - .75, z - .16, .55, basa); }
}

function fronton(w, m, a, z, c, bolas) { // cornisa, tímpano triangular y remates
  w.barra('sillar', m - a, m + a, z - .1, z, .14, c.clone().multiplyScalar(.6)); // sombra bajo la cornisa
  w.barra('sillar', m - a, m + a, z, z + .14, .24, c);
  const M = w.mallas.sillar, h = .52, o = .2;
  M.cara([[...w.en(m - a, o), z + .14, 0, 0], [...w.en(m + a, o), z + .14, 1, 0], [...w.en(m, o), z + .14 + h, .5, .3], [...w.en(m, o), z + .14 + h, .5, .3]], w.n, c.clone().multiplyScalar(.62));
  for (const g of [-1, 1]) {
    const l = Math.hypot(a, h), p = [[...w.en(m + g * a, .3), z + .16, 0, 0], [...w.en(m, .3), z + .2 + h, .5, 0], [...w.en(m), z + .2 + h, .5, .1], [...w.en(m + g * a), z + .16, 0, .1]], n = [w.ux * g * h / l, w.uy * g * h / l, a / l];
    M.cara(g > 0 ? p : [p[1], p[0], p[3], p[2]], n, c);
    const q = [[...w.en(m + g * a, .3), z + .1, 0, 0], [...w.en(m, .3), z + .06 + h, .5, 0], [...w.en(m, .3), z + .2 + h, .5, .05], [...w.en(m + g * a, .3), z + .2, 0, .05]];
    M.cara(g < 0 ? q : [q[1], q[0], q[3], q[2]], w.n, c);
  }
  for (const s of bolas ? [-a * .92, 0, a * .92] : []) { const p = w.en(m + s, .12), b = z + (s ? .22 : .2 + h); tronco(M, ...p, w.giro, .1, .06, b, b + .16, c); bola(M, [...p, b + .28], [.11, .11, .14], 0, c, 6, 4); }
}

const largo = q => Math.hypot(q[2] - q[0], q[3] - q[1]);
const frentes = e => e.v.flatMap(v => v.s ?? []).sort((a, b) => largo(b) - largo(a))[0];
// ¿Está este muro sobre la línea l?
const encima = (w, l) => [[w.x1, w.y1], w.en(w.L)].every(([x, y]) => Math.abs((x - l[0]) * (l[3] - l[1]) - (y - l[1]) * (l[2] - l[0])) / largo(l) < .45);

function ayuntamiento(e, f, mallas, sueltos, relieve) {
  const l = frentes(e), w = new Muro(mallas, ...l), z = e.z, c = tono(f.c), j = tono(f.j), basa = tono('d8cbb0'), gris = tono('9d978b'), M = mallas.sillar;
  const zb = z + f.hb, cima = zb + 2 * f.hp, [m0, m1] = f.margen, d = (w.L - m0 - m1) / f.arcos, eje = i => m0 + (i + .5) * d, pos = [...Array(f.arcos + 1)].map((_, i) => m0 + i * d);
  arqueria(w, pos, f.pilar, z, z + 2.62, zb, .55, c, basa);
  // cuerpo alto
  w.pano('sillar', 0, w.L, zb, cima, c);
  w.barra('sillar', 0, w.L, zb - .12, zb + .06, .16, j);
  w.barra('sillar', 0, w.L, cima - .44, cima - .34, .12, c.clone().multiplyScalar(.6)); w.barra('sillar', 0, w.L, cima - .34, cima - .16, .22, j); w.barra('sillar', 0, w.L, cima - .16, cima, .42, j);
  for (const [a, b] of [[0, 2], [4, 8], [10, 12]]) balconada(w, eje(a) - d * .52, eje(b) + d * .52, zb, sueltos, basa, [...Array(b - a + 2)].map((_, i) => Math.min(Math.max(eje(a) + (i - .5) * d, eje(a) - d * .49), eje(b) + d * .49)));
  for (let i = 0; i < f.arcos; i++) {
    const m = eje(i);
    if (i !== 3 && i !== 9) { // dos vanos ciegos, como en la fachada real
      for (const s of [-.98, .82]) w.barra('sillar', m + s, m + s + .16, zb, zb + 2.75, .07, j);
      w.barra('sillar', m - .98, m + .98, zb + 2.6, zb + 2.85, .09, j);
      w.casilla(32, m - .78, m + .78, zb + .04, zb + 2.6, j);
      if (i !== 6) fronton(w, m, 1.12, zb + 3, j, true);
    }
    if (i !== 6) { w.casilla(33, m - .48, m + .48, zb + 4.3, zb + 5.95, j, .035); w.barra('sillar', m - .58, m + .58, zb + 4.17, zb + 4.29, .08, j); w.barra('sillar', m - .58, m + .58, zb + 5.95, zb + 6.1, .05, j); }
  }
  { // escudo de los Doce Linajes
    const m = eje(6), zc = zb + 4.62, r = 1.08;
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12, b = a + Math.PI / 12, P = (t, q, o) => [...w.en(m + Math.cos(t) * q, o), zc + Math.sin(t) * q, Math.cos(t) * q / 3, Math.sin(t) * q / 3];
      M.cara([P(a, r, .14), P(b, r, .14), P(b, 0, .14), P(a, 0, .14)], w.n, j);
      M.cara([P(a, r, 0), P(b, r, 0), P(b, r, .14), P(a, r, .14)], [w.ux * Math.cos(a), w.uy * Math.cos(a), Math.sin(a)], j);
    }
    w.disco(34, m, zc, r, j, .16);
    w.barra('sillar', m - 1.3, m + 1.3, zb + 3, zb + 3.16, .3, j);
  }
  for (const s of pos) { const p = w.en(Math.min(Math.max(s, .5), w.L - .5), .05); tronco(M, ...p, w.giro, .2, .16, cima, cima + .45, j); bola(M, [...p, cima + .5], [.2, .2, .3], w.giro, j, 8, 4); }
  { // lápida a Cervantes sobre el arco central
    w.barra('liso', eje(6) - .8, eje(6) + .8, zb - .72, zb - .2, .07, tono('e2dccd'));
  }
  // andén, escalinatas y pretiles
  const fondo = -3.6, sale = 2.5, suelo = (s, o) => relieve.altura(...w.en(s, o));
  const losa = (s0, s1, o0, o1, h, col = gris) => M.cara([[...w.en(s0, o1), h, s0 / 3, o1 / 3], [...w.en(s1, o1), h, s1 / 3, o1 / 3], [...w.en(s1, o0), h, s1 / 3, o0 / 3], [...w.en(s0, o0), h, s0 / 3, o0 / 3]], [0, 0, 1], col);
  losa(0, w.L, fondo, .12, z);
  w.pano('sillar', 0, w.L, z - 2.2, z, gris, .12);
  let previo = 0;
  const reja = (a, b) => { for (let i = pos.findIndex(q => q >= a - .1), s = a; s < b - .2; i++) { const t = Math.min(pos[i] ?? b, b); if (t - s > .7) { const p0 = s + f.pilar, p1 = t - f.pilar, n = Math.round((p1 - p0) / .14); prisma(mallas.liso, ...w.en((p0 + p1) / 2, -.05), w.giro, (p1 - p0) / 2, .02, z + .92, z + .97, tono('8d9092')); prisma(mallas.liso, ...w.en((p0 + p1) / 2, -.05), w.giro, (p1 - p0) / 2, .015, z + .08, z + .11, tono('8d9092')); for (let k = 0; k <= n; k++) prisma(mallas.liso, ...w.en(p0 + (p1 - p0) * k / n, -.05), w.giro, .01, .01, z, z + .95, tono('8d9092')); } s = Math.max(t, s + .01); } };
  for (const [a, b] of f.escaleras) {
    const abajo = Math.min(suelo(a, sale), suelo((a + b) / 2, sale), suelo(b, sale)), n = Math.max(3, Math.round((z - abajo) / .17)), h = (z - abajo) / n, p = sale / n;
    for (let i = 0; i < n; i++) { losa(a, b, i * p, (i + 1) * p + .03, z - (i + 1) * h, gris); w.pano('sillar', a, b, z - (i + 1) * h, z - i * h, tono('86817a'), i * p + .02); }
    for (const s of [a - .2, b + .2]) { // pretil inclinado con pedestal y farola
      const q = new Muro(mallas, ...w.en(s, 0), ...w.en(s, sale)), T = [[0, z + .95], [.5, z + .95], [sale, abajo + .8]];
      for (const g of [-.16, .16]) for (let i = 0; i < 2; i++) {
        const [u, zu] = T[i], [v, zv] = T[i + 1], P = [[...q.en(u, g), abajo - .6, u / 3, 0], [...q.en(v, g), abajo - .6, v / 3, 0], [...q.en(v, g), zv, v / 3, .4], [...q.en(u, g), zu, u / 3, .4]];
        M.cara(g > 0 ? P : [P[1], P[0], P[3], P[2]], q.n.map(k => k * Math.sign(g)), gris);
      }
      for (let i = 0; i < 2; i++) { const [u, zu] = T[i], [v, zv] = T[i + 1]; M.cara([[...q.en(u, .22), zu + .06, 0, 0], [...q.en(v, .22), zv + .06, .5, 0], [...q.en(v, -.22), zv + .06, .5, .1], [...q.en(u, -.22), zu + .06, 0, .1]], [0, 0, 1], basa); }
      const x = w.en(s, sale + .1); prisma(M, ...x, w.giro, .34, .34, abajo - .6, abajo + .85, gris); prisma(M, ...x, w.giro, .4, .4, abajo + .85, abajo + .98, basa);
      farola(mallas.liso, ...x, abajo + .98);
    }
    reja(previo, a); previo = b;
  }
  reja(previo, w.L);
  for (const s of [.4, eje(3), eje(9), w.L - .4]) sueltos.faroles.push([...w.en(s), zb + 1.9, w.giro, 1]);
  // fondo del soportal: zócalo, pilastras, ventanales con persiana y puerta central
  const interior = (v, q, clase, z0, z1) => {
    if (clase !== 's') return false;
    q.pano('sillar', 0, q.L, z - 1, z1, tono('cdb487')); q.barra('sillar', 0, q.L, z, z + .95, .05, tono('c2b394'));
    for (let i = 0; i < f.arcos; i++) {
      const [x, y] = w.en(eje(i)), s = (x - q.x1) * q.ux + (y - q.y1) * q.uy;
      if (s < 1 || s > q.L - 1) continue;
      if (i === 6) { q.barra('sillar', s - 1.15, s + 1.15, z + 3, z + 3.25, .12, j); q.casilla(28, s - .95, s + .95, z, z + 3, j, .06); } else { q.casilla(37, s - .72, s + .72, z + 1.05, z + 3.15, j, .06); q.barra('sillar', s - .85, s + .85, z + .93, z + 1.05, .14, j); }
      for (const g of [-1.2, 1.2]) q.barra('sillar', s + g - .14, s + g + .14, z + .95, z1, .09, j);
    }
    return true;
  };
  return (v, q, clase, z0, z1) => encima(q, l) && v.s ? true : clase === 's' && q.n[0] * w.n[0] + q.n[1] * w.n[1] > .9 ? interior(v, q, clase, z0, z1) : false;
}

function audiencia(e, f, mallas, sueltos) {
  const l = frentes(e), w = new Muro(mallas, ...l), z = e.z, c = tono(f.c), j = tono(f.j), M = mallas.sillar, zb = z + f.hb, cima = zb + f.hp;
  const [m0, m1] = f.margen, d = (w.L - m0 - m1) / f.arcos, pos = [...Array(f.arcos + 1)].map((_, i) => m0 + i * d);
  arqueria(w, pos, f.pilar, z, zb - .75 - (d / 2 - f.pilar), zb, .9, c, j);
  w.pano('sillar', 0, w.L, zb, cima, c);
  w.barra('sillar', 0, w.L, cima - .3, cima - .12, .2, j); w.barra('sillar', 0, w.L, cima - .12, cima + .02, .4, j);
  balconada(w, .05, w.L - .05, zb, sueltos, j, []);
  const eje = [.17, .34, .69, .86].map(q => q * w.L); // dos vanos a cada lado del reloj
  for (const m of eje) {
    for (const s of [-.88, .74]) w.barra('sillar', m + s, m + s + .14, zb, zb + 2.6, .06, j);
    w.casilla(1, m - .7, m + .7, zb + .04, zb + 2.5, j); fronton(w, m, 1.05, zb + 2.8, j, false);
  }
  // cuerpo del reloj con volutas y campanario de hierro
  const m = w.L * .515, p = w.en(m, -.25), h = tono('2c2e30');
  prisma(M, ...p, w.giro, 1.35, .32, cima, cima + .35, j); prisma(M, ...p, w.giro, .98, .28, cima + .35, cima + 2.1, c);
  rosca(new Muro(mallas, ...w.en(0, -.02), ...w.en(w.L, -.02)), 'sillar', m, cima + 2.05, 0, .98, .04, c); prisma(M, ...w.en(m, -.25), w.giro, .5, .26, cima + 2.1, cima + 2.92, c);
  for (const s of [-1.2, 1.2]) { bola(M, [...w.en(m + s, -.1), cima + .75], [.34, .16, .4], w.giro, j); bola(M, [...w.en(m + s * .9, -.1), cima + 1.75], [.2, .14, .24], w.giro, j); }
  w.disco(21, m, cima + 1.85, .82, j, .07);
  const t = cima + 2.9, q = w.en(m, -.5);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) prisma(mallas.liso, q[0] + a * .55, q[1] + b * .55, 0, .03, .03, t - .6, t + 1.7, h);
  for (const k of [t, t + 1.7]) { prisma(mallas.liso, q[0], q[1] - .55, 0, .58, .025, k, k + .05, h); prisma(mallas.liso, q[0], q[1] + .55, 0, .58, .025, k, k + .05, h); prisma(mallas.liso, q[0] - .55, q[1], 0, .025, .58, k, k + .05, h); prisma(mallas.liso, q[0] + .55, q[1], 0, .025, .58, k, k + .05, h); }
  tronco(mallas.liso, ...q, 0, .5, .34, t + .35, t + 1, tono('5c665c')); tronco(mallas.liso, ...q, 0, .34, .1, t + 1, t + 1.4, tono('5c665c'));
  tronco(mallas.liso, ...q, 0, .55, .05, t + 1.75, t + 2.5, h); prisma(mallas.liso, ...q, 0, .02, .02, t + 2.5, t + 3.5, h); prisma(mallas.liso, ...q, .5, .4, .015, t + 3, t + 3.04, h); tronco(mallas.liso, ...q, 0, .16, .06, t + 2.05, t + 2.4, tono('5c665c'));
  sueltos.faroles.push([...w.en(.5), zb - 1.6, w.giro, 1]);
  return (v, r, clase, z0, z1) => {
    if (encima(r, l) && v.s) return true;
    if (clase === 's' && r.n[0] * w.n[0] + r.n[1] * w.n[1] > .9) { // muro del fondo: liso, con puertas en arco
      r.pano('sillar', 0, r.L, z - 2, z1, c);
      for (const i of [0, 2, 4]) { const [x, y] = w.en(m0 + (i + .5) * d), s = (x - r.x1) * r.ux + (y - r.y1) * r.uy, a = i === 2 ? 1.3 : .75; if (s > a && s < r.L - a) r.casilla(22, s - a, s + a, z, z + a * 2.3, j, .05); }
      return true;
    }
    if (clase === 'c' && r.n[1] > .8 && r.L > 6 && z0 < z + 1) { // fachada norte: paso en arco, rejas y balcones
      r.pano('sillar', 0, r.L, z0, z1, c); r.barra('sillar', 0, r.L, z1 - .2, z1, .35, j); r.barra('sillar', 0, r.L, zb - .1, zb + .05, .06, j);
      for (const q of [.2, .5, .8]) { const s = r.L * q; r.casilla(1, s - .6, s + .6, zb + .3, zb + 2.6, j); sueltos.balcones.push([...r.en(s), zb + .3, r.giro, 1.1]); }
      for (const q of [.32, .6]) r.casilla(20, r.L * q - .6, r.L * q + .6, z + 2, z + 3, j);
      return true;
    }
    return false;
  };
}

function iglesia(e, f, mallas, sueltos, relieve) {
  const c = tono(f.navec), j = tono('c9ad80'), M = mallas.sillar;
  for (const [x, y] of [[186.1, -31.8], [194.3, -28.1], [198, -24.3], [195.7, -18]]) { // pináculos del ábside
    const z = Math.max(...e.v.map(v => v.t)); prisma(M, x, y, .4, .75, .6, z - .1, z + .35, j); prisma(M, x, y, .4, .95, .8, z + .35, z + .5, j);
    tronco(M, x, y, .4, .24, .2, z + .5, z + 1.2, j); tronco(M, x, y, .4, .3, .12, z + 1.2, z + 1.4, j); bola(M, [x, y, z + 1.65], [.17, .17, .28], 0, j, 6, 4);
  }
  return (v, w, clase, z0, z1) => {
    if (!v.nave) return false;
    if (clase === 'm') return false;
    w.pano('sillar', 0, w.L, z0, z1, c);
    w.barra('sillar', 0, w.L, z1 - .45, z1 - .25, .16, j); w.barra('sillar', 0, w.L, z1 - .25, z1 - .05, .34, j);
    const vent = (m, a, zi, h) => { // ventana de medio punto abocinada
      const alto = Math.min(h, 4 * a); // la casilla es el doble de alta que de ancha: lo que falte se repite por abajo
      w.casilla(36, m - a, m + a, zi + h - alto, zi + h, j, .03, 1 - alto / (4 * a));
      if (h > alto) w.casilla(36, m - a, m + a, zi, zi + h - alto, j, .03, 0, Math.min(.72, (h - alto) / (4 * a)));
      rosca(w, 'sillar', m, zi + h - a, a, a + .24, .1, j, 12);
      for (const s of [-a - .24, a]) w.barra('sillar', m + s, m + s + .24, zi, zi + h - a, .1, j);
      w.barra('sillar', m - a - .4, m + a + .4, zi - .16, zi, .2, j);
    };
    const suelo = relieve.altura(...w.en(w.L / 2, 1)), bajante = s => prisma(mallas.liso, ...w.en(s, .1), w.giro, .06, .06, suelo - .5, z1 - .3, tono('3a3936'));
    if (w.L > 15 && w.n[1] < -.8) { // fachada a la plaza
      const m = 6.1, a = 3.15, z = relieve.altura(...w.en(m, .8)), o = .5, zi = z + 2.75, r = 1.15;
      // cuerpo saliente de la portada, con hueco en arco
      for (const [s0, s1] of [[m - a, m - 2.2], [m + 2.2, m + a]]) w.barra('sillar', s0, s1, z - 1.5, z + 6.1, o, j);
      w.barra('sillar', m - 2.2, m + 2.2, zi + 2.2, z + 6.1, o, j);
      for (let i = 0; i < 16; i++) { // enjutas
        const s = q => m - 2.2 * Math.cos(Math.PI * q / 16), h = q => zi + 2.2 * Math.sin(Math.PI * q / 16);
        M.cara([[...w.en(s(i), o), h(i), s(i) / 3, h(i) / 3], [...w.en(s(i + 1), o), h(i + 1), s(i + 1) / 3, h(i + 1) / 3], [...w.en(s(i + 1), o), zi + 2.2, s(i + 1) / 3, (zi + 2.2) / 3], [...w.en(s(i), o), zi + 2.2, s(i) / 3, (zi + 2.2) / 3]], w.n, j);
      }
      // tres arquivoltas sobre columnas, de fuera adentro
      [[1.95, 2.24, .54], [1.62, 1.95, .4], [1.36, 1.62, .27], [1.15, 1.36, .14]].forEach(([r0, r1, q], i) => rosca(w, 'sillar', m, zi, r0, r1, q, tono(i % 2 ? 'b99a6e' : 'd2b88c')));
      for (const [r0, q] of [[2.02, .44], [1.7, .31], [1.42, .18]]) for (const g of [-1, 1]) {
        const p = w.en(m + g * r0, q); tronco(M, ...p, w.giro, .11, .1, z + .7, zi - .42, tono('c2a478')); tronco(M, ...p, w.giro + .78, .1, .1, z + .7, zi - .42, tono('c2a478'));
        tronco(M, ...p, w.giro, .11, .18, zi - .42, zi - .1, tono('b8986a')); prisma(M, ...p, w.giro, .2, .2, zi - .1, zi + .02, j); prisma(M, ...p, w.giro, .19, .2, z - 1, z + .7, j);
      }
      for (const s of [m - 2.2, m + 1.15]) w.pano('sillar', s, s + 1.05, z - 1, zi, tono('b3936a'), .04);
      w.casilla(35, m - r, m + r, z - .05, zi + r, j, .06);
      w.barra('sillar', m - a - .25, m + a + .25, z + 6.1, z + 6.32, o + .42, j); // tejaroz
      for (let i = 0; i < 9; i++) w.barra('sillar', m - a + .25 + i * (2 * a - .74) / 8, m - a + .49 + i * (2 * a - .74) / 8, z + 5.78, z + 6.1, o + .3, tono('c2a478'));
      vent(6.6, .5, z + 9, 1.7); vent(14.6, .5, z + 6.6, 3.7);
      bajante(.35); bajante(w.L - .1);
      sueltos.faroles.push([...w.en(12.9), z + 4.6, w.giro, 1]);
      // Leonor y su silla, a la derecha de la portada
      const L = w.en(11.6, 1.1), b = tono('4a6460'); tronco(mallas.liso, ...L, w.giro, .34, .15, z, z + 1.05, b); bola(mallas.liso, [...L, z + 1.25], [.2, .15, .28], w.giro, b, 7, 4); bola(mallas.liso, [...L, z + 1.6], [.12, .12, .15], 0, b, 7, 4); bola(mallas.liso, [...L, z + 1.72], [.17, .17, .08], 0, b, 7, 3);
      const S = w.en(10.75, 1.1); for (const [s, t] of [[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2]]) prisma(mallas.liso, S[0] + s, S[1] + t, 0, .025, .025, z, z + (t > 0 ? 1.1 : .48), b); prisma(mallas.liso, ...S, 0, .23, .23, z + .45, z + .5, tono('8a6a42')); prisma(mallas.liso, S[0], S[1] + .2, 0, .22, .02, z + .75, z + 1.1, b);
    } else if (w.L > 5 && w.n[1] < -.8) vent(w.L * .38, .42, suelo + 8, 1.5);
    else if (w.L > 3.5 && w.n[0] > .3) vent(w.L / 2, .45, suelo + 8.4, 2.4);
    return true;
  };
}

function comun(e, f, mallas, sueltos, relieve) { // Casa del Común y Arco del Cuerno
  const j = tono(f.j);
  // la fachada son dos muros seguidos del Catastro: se dibuja entera de una vez
  const tramos = e.v.flatMap(v => v.m).filter(m => m[0] === 'c' && m[7] && m[3] - m[1] > .4 && Math.abs(m[4] - m[2]) < (m[3] - m[1]) * .6).sort((a, b) => a[1] - b[1]);
  const w = new Muro(mallas, tramos[0][1], tramos[0][2], tramos.at(-1)[3], tramos.at(-1)[4]);
  let hecha = false;
  const zp = e.z, [pa, pb] = f.paso, den = (pb[0] - pa[0]) * w.n[0] + (pb[1] - pa[1]) * w.n[1], tt = ((w.x1 - pa[0]) * w.n[0] + (w.y1 - pa[1]) * w.n[1]) / den;
  const sp = (pa[0] + (pb[0] - pa[0]) * tt - w.x1) * w.ux + (pa[1] + (pb[1] - pa[1]) * tt - w.y1) * w.uy; // por dónde cruza la calle
  return (v, q0, clase, z0, z1) => {
    if (clase === 's') { q0.pano('revoco', 0, q0.L, z0, z1, tono('cbb084')); q0.pano('sillar', 0, q0.L, z0, zp + 1.1, tono('b79a6c'), .03); return true; }
    if (clase !== 'c' || q0.n[1] > -.8 || !encima(q0, [w.x1, w.y1, ...w.en(w.L)])) return false;
    if (hecha) return true;
    hecha = true;
    const z = e.z, L = w.L, nivel = k => z + f.hb + (k - 1) * f.hp;
    const ap = 1.5, zg = relieve.altura(...w.en(sp, .5)), zi = zg + 2.1, zk = nivel(1); // Arco del Cuerno, abierto
    w.pano('sillar', 0, sp - ap, z0, zk, j); w.pano('sillar', sp + ap, L, z0, zk, j); w.pano('sillar', 0, L, zk, z1, j);
    for (const [o, s] of [[0, 1], [-.7, -1]]) for (let i = 0; i < 16; i++) {
      const S = k => sp - ap * Math.cos(Math.PI * k / 16), H = k => zi + ap * Math.sin(Math.PI * k / 16), P = [[...w.en(S(i), o), H(i), S(i) / 3, H(i) / 3], [...w.en(S(i + 1), o), H(i + 1), S(i + 1) / 3, H(i + 1) / 3], [...w.en(S(i + 1), o), zk, S(i + 1) / 3, zk / 3], [...w.en(S(i), o), zk, S(i) / 3, zk / 3]];
      mallas.sillar.cara(s > 0 ? P : [P[1], P[0], P[3], P[2]], w.n.map(k => k * s), j);
      if (s > 0) { const l = Math.hypot(S(i + 1) - S(i), H(i + 1) - H(i)); mallas.sillar.cara([[...w.en(S(i), -.7), H(i), 0, 0], [...w.en(S(i + 1), -.7), H(i + 1), .1, 0], [...w.en(S(i + 1)), H(i + 1), .1, .25], [...w.en(S(i)), H(i), 0, .25]], [w.ux * (H(i + 1) - H(i)) / l, w.uy * (H(i + 1) - H(i)) / l, -(S(i + 1) - S(i)) / l], tono('b79a6c')); }
    }
    rosca(w, 'sillar', sp, zi, ap, ap + .45, .1, tono('c4a06c')); for (const g of [-ap - .45, ap]) w.barra('sillar', sp + g, sp + g + .45, z0, zi, .1, tono('c4a06c'));
    for (const k of [1, 2, 3]) w.pano('revoco', .8, L - .8, nivel(k) + .1, nivel(k + 1) - .1, tono('dcc7a0'), .015);
    for (const k of [1, 2, 3, 4]) w.barra('sillar', 0, L, nivel(k) - .16, nivel(k) + .04, k === 4 ? .35 : .1, j);
    for (const q of [0, .185, .49, .8, 1]) for (const k of [1, 2, 3]) { const s = Math.min(Math.max(q * L, .3), L - .3); w.barra('sillar', s - .28, s + .28, nivel(k), nivel(k + 1), .06, j); }
    const arco = (i, m, a, zi, h) => { w.casilla(i, m - a, m + a, zi, zi + h, j, .05); return a; };
    for (const k of [1, 2, 3]) for (const [q, a] of [[.1, .62], [.335, .95], [.645, .95], [.895, .62]]) {
      const h = [0, 2.75, 2.1, 2][k], zi = nivel(k) + (k === 1 ? .08 : .5);
      arco(15, q * L, a, zi, h); rosca(w, 'sillar', q * L, zi + h - a, a, a + .2, .07, j, 12);
    }
    const n = 9; for (let i = 0; i < n; i++) sueltos.balcones.push([...w.en((i + .5) * L / n), nivel(1) + .06, w.giro, L / n / 1.6]);
    const paso = (i, m, a, h) => { w.casilla(i, m - a, m + a, z - .1, z + h, j, .05); rosca(w, 'sillar', m, z + h - a, a, a + .42, .1, tono('c4a06c')); for (const g of [-a - .42, a]) w.barra('sillar', m + g, m + g + .42, z - 1, z + h - a, .1, tono('c4a06c')); };
    paso(38, L * .34, 1.5, 3.4); // portón del archivo
    for (const q of [.1, .895]) { arco(q < .5 ? 36 : 22, q * L, .6, z + (q < .5 ? .7 : 0), q < .5 ? 1.5 : 2.4); arco(36, q * L, .42, z + 3.3, .95); }
    for (const s of [.3, L - .3]) sueltos.faroles.push([...w.en(s), nivel(1) + 1.2, w.giro, 1]);
    return true;
  };
}

function urraca(e, f, mallas, sueltos, relieve) {
  const c = tono(f.c), j = tono(f.j), M = mallas.sillar, z = e.z, nivel = k => z + (k ? f.hb + (k - 1) * f.hp : 0), t = e.v.reduce((a, b) => b.n > a.n ? b : a);
  // muro contiguo con la puerta en arco, pretil hacia la calle Real y escultura de acero de la plaza
  const [x, y] = t.m.reduce((a, m) => { for (const p of [[m[1], m[2]], [m[3], m[4]]]) if (p[0] + p[1] * .6 < a[0] + a[1] * .6) a = p; return a; }, [999, 999]);
  const g = relieve.altura(x - 1, y - 3), w = new Muro(mallas, x + .1, y + .3, x - .5, y - 7.5), m = 3.9, a = 1.45, zi = g + 2.3;
  for (const [o, s] of [[0, 1], [-.8, -1]]) {
    const q = s > 0 ? w : new Muro(mallas, ...w.en(w.L, -.8), ...w.en(0, -.8)), mm = s > 0 ? m : w.L - m;
    q.pano('mamposteria', 0, mm - a, g - 2, g + 5.6, c); q.pano('mamposteria', mm + a, q.L, g - 2, g + 5.6, c);
    for (let i = 0; i < 16; i++) { const S = k => mm - a * Math.cos(Math.PI * k / 16), H = k => zi + a * Math.sin(Math.PI * k / 16); mallas.mamposteria.cara([[...q.en(S(i)), H(i), S(i) / 2.4, H(i) / 2.4], [...q.en(S(i + 1)), H(i + 1), S(i + 1) / 2.4, H(i + 1) / 2.4], [...q.en(S(i + 1)), g + 5.6, S(i + 1) / 2.4, (g + 5.6) / 2.4], [...q.en(S(i)), g + 5.6, S(i) / 2.4, (g + 5.6) / 2.4]], q.n, c); }
    rosca(q, 'sillar', mm, zi, a, a + .45, .06, j); for (const k of [-a - .45, a]) q.barra('sillar', mm + k, mm + k + .45, g - 1, zi, .06, j);
  }
  prisma(M, ...w.en(w.L / 2, -.4), w.giro, w.L / 2, .5, g + 5.6, g + 5.8, j);
  for (const s of [m - a, m + a]) prisma(M, ...w.en(s, -.4), w.giro, .04, .4, g - 1, zi, j);
  for (let i = 0; i <= 14; i++) { const s = m - a + 2 * a * i / 14; prisma(mallas.liso, ...w.en(s, -.4), 0, .015, .015, g - .3, zi + Math.sqrt(Math.max(0, a * a - (s - m) ** 2)), tono('2a2a2c')); }
  for (const k of [.2, 1.2, 2.3]) prisma(mallas.liso, ...w.en(m, -.4), w.giro, a, .02, g + k, g + k + .05, tono('2a2a2c'));
  const pret = [[203, -44.5], [212, -45.6], [221, -47], [229.8, -48.6]];
  for (let i = 0; i < 3; i++) { const [p, q] = [pret[i], pret[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = 3; for (let k = 0; k < n; k++) { const s = (k + .5) / n, X = p[0] + (q[0] - p[0]) * s, Y = p[1] + (q[1] - p[1]) * s, h = relieve.altura(X, Y), r = Math.atan2(q[1] - p[1], q[0] - p[0]); prisma(mallas.mamposteria, X, Y, r, L / n / 2 + .02, .24, h - 1.5, h + .8, c); prisma(M, X, Y, r, L / n / 2 + .02, .3, h + .8, h + .98, j); } }
  const E = [208, -53.5], h = relieve.altura(...E), o = tono('6e4030');
  prisma(M, ...E, .1, 1.3, .9, h - .5, h + .3, tono('a39c8e')); prisma(mallas.liso, ...E, .1, .2, .2, h + .3, h + 4, o); prisma(mallas.liso, E[0] - .7, E[1], .1, 1.2, .3, h + 3.7, h + 4.35, o); prisma(mallas.liso, E[0] - 1.5, E[1], .35, .35, .4, h + 3.3, h + 4.1, o);
  return (v, q, clase, z0, z1) => {
    if (v !== t) return false;
    q.pano('mamposteria', 0, q.L, z0, z1, c); // esquinas y cornisa de sillar
    for (let k = 0, zz = z - .6; zz < z1 - .5; k++, zz += .42) for (const s of [0, 1]) { const b = k % 2 ? .75 : .45; q.pano('sillar', s ? q.L - b : 0, s ? q.L : b, zz, zz + .41, j, .03); }
    q.barra('sillar', 0, q.L, z1 - .3, z1 - .1, .18, j); q.barra('sillar', 0, q.L, z1 - .1, z1 + .05, .36, j);
    const cara = q.n[0] < -.8, ejes = q.L < 12 ? [q.L / 2] : [q.L * .25, q.L * .7];
    if (clase !== 'c' || q.L < 6) return true;
    for (const s of ejes) {
      if (cara) { const b = relieve.altura(...q.en(s, 1)); q.casilla(28, s - .8, s + .8, b, b + 2.6, j); q.barra('sillar', s - 1.05, s + 1.05, b + 2.6, b + 2.95, .08, j); }
      for (const k of [1, 2]) { // vanos con marco plateresco y balcón
        q.casilla(7, s - .6, s + .6, nivel(k) + .15, nivel(k) + 2.25, j); for (const r of [-.86, .62]) q.barra('sillar', s + r, s + r + .24, nivel(k) + .1, nivel(k) + 2.3, .08, j);
        q.barra('sillar', s - .95, s + .95, nivel(k) + 2.25, nivel(k) + 2.55, .14, j); sueltos.balcones.push([...q.en(s), nivel(k) + .14, q.giro, 1.12]);
      }
      if (cara) { q.barra('sillar', s - 1.1, s + 1.1, nivel(3) + .55, nivel(3) + .7, .16, j); q.barra('sillar', s - .9, s + .9, nivel(3) + .7, nivel(3) + 1.5, .08, j); q.barra('sillar', s - 1.1, s + 1.1, nivel(3) + 1.5, nivel(3) + 1.65, .16, j); q.casilla(34, s - .32, s + .32, nivel(3) + .78, nivel(3) + 1.42, j, .1); }
    }
    return true;
  };
}

// Tejado a cuatro aguas sobre un rectángulo de medios lados a >= b.
function cubierta(m, x, y, giro, a, b, z, h, c) {
  const P = (s, t, q) => [x + Math.cos(giro) * s - Math.sin(giro) * t, y + Math.sin(giro) * s + Math.cos(giro) * t, z + q], k = 2.5, r = a - b, l = Math.hypot(b, h);
  const cara = (p, n) => m.cara(p.map(([s, t, q]) => [...P(s, t, q), (n[0] ? t : s) / k, (n[0] ? Math.abs(s) : Math.abs(t)) / k]), [Math.cos(giro) * n[0] - Math.sin(giro) * n[1], Math.sin(giro) * n[0] + Math.cos(giro) * n[1], b / l], c);
  cara([[-a, -b, 0], [a, -b, 0], [r, 0, h], [-r, 0, h]], [0, -h / l]); cara([[a, b, 0], [-a, b, 0], [-r, 0, h], [r, 0, h]], [0, h / l]);
  cara([[a, -b, 0], [a, b, 0], [r, 0, h], [r, 0, h]], [h / l, 0]); cara([[-a, b, 0], [-a, -b, 0], [-r, 0, h], [-r, 0, h]], [-h / l, 0]);
}

const vidrio = (w, s0, s1, z0, z1, o = .03, ancho = 1.5) => { const n = Math.max(1, Math.round((s1 - s0) / ancho)), d = (s1 - s0) / n; for (let k = 0; k < n; k++) w.casilla(19, s0 + k * d, s0 + (k + 1) * d, z0, z1, tono('d5d8da'), o, .55, .93); };
const redondo = (w, m, zc, r, c, o) => { for (let k = 0; k < 12; k++) { const P = t => [...w.en(m + Math.cos(t) * r, o), zc + Math.sin(t) * r], a = k * Math.PI / 6; w.mallas.liso.cara([P(a), P(a + Math.PI / 6), [...w.en(m, o), zc], [...w.en(m, o), zc]], w.n, c); } };

// Mercado Municipal de 2017: dos plantas de lamas de hormigón, caja negra en voladizo, porche rojo y cuerpo de instalaciones.
function mercado(e, f, mallas, sueltos, relieve) {
  const [A, B, C, D] = f.esq, m = mallas.liso, z = e.z, z1 = z + f.hb, z2 = z1 + f.hp, zp = z + 1, P = 12.5, R = 3.1; // P y R: largo y fondo del porche
  const beis = tono('c9ab7c'), gris = tono('8f908d'), horm = tono('aea595'), negro = tono('43464b'), rojo = tono('c4201b', 1);
  const alto = (w, s0, s1) => { w.pano('liso', s0, s1, z1 - .4, z2, beis); lamas(w, s0, s1, z1 + .02, z2 - .1); }, zocalo = (w, s0, s1) => { w.pano('sillar', s0, s1, z - 3, zp, horm, .1); w.barra('liso', s0, s1, zp - .02, zp + .02, .1, horm); };
  const bajo = (w, s0, s1, fondo = beis) => { w.pano('liso', s0, s1, zp, z1, fondo); lamas(w, s0, s1, zp, z1 - .08); };
  const se = new Muro(mallas, ...A, ...B), ne = new Muro(mallas, ...B, ...C), no = new Muro(mallas, ...C, ...D), so = new Muro(mallas, ...D, ...A), Lp = so.L - P;
  for (const w of [ne, no, so]) { w.barra('liso', 0, w.L, z2 - .12, z2 + .14, .36, gris); w.barra('liso', 0, w === so ? Lp : w.L, z1 - .1, z1 + .04, .2, gris); }
  zocalo(se, R, se.L); se.pano('liso', R, 8.5, zp, z1, rojo); se.pano('liso', 8.5, se.L, zp, z1, beis); vidrio(se, 8.7, se.L - .3, zp + .1, z1 - .3); lamas(se, 8.5, se.L, zp, z1, 1.1);
  se.barra('liso', 4.1, 7.1, zp + 1.1, zp + 3.1, .16, tono('15171a')); vidrio(se, 4.2, 7, zp + 1.2, zp + 3, .18, 3); // pantalla
  zocalo(ne, 0, ne.L); bajo(ne, 0, 3, rojo); bajo(ne, 3, ne.L); alto(ne, 0, ne.L);
  { // fachada trasera, con la entrada y su ventana
    const L = no.L, a = L * .44, b = L * .57, g = relieve.altura(...no.en(a, .6));
    no.pano('liso', 0, L, z - 2, z1, beis); alto(no, 0, a); alto(no, a, b); alto(no, b, L); vidrio(no, a, b, z1 + .9, z2 - 1, .03, .9);
    lamas(no, 0, a, g - .5, z1 - .08); no.pano('liso', b, L, g - .5, g + 3.1, rojo, .02); lamas(no, b, L, g - .5, z1 - .08); vidrio(no, a + .1, b - .1, g, g + 2.9, .04, 1.2); no.barra('liso', a, b, g + 2.9, g + 3.05, .3, negro);
    vidrio(no, 1.2, 3.4, z1 + .4, z2 - .9, .03, 1.1);
  }
  zocalo(so, 0, Lp); bajo(so, 0, Lp); alto(so, 0, so.L); m.cara([[...so.en(Lp), z1 - .4], [...so.en(so.L), z1 - .4], [...so.en(so.L, -.25), z1 - .4], [...so.en(Lp, -.25), z1 - .4]], [0, 0, -1], beis);
  for (let s = Lp + 1.6; s < so.L - 1; s += 2.4) prisma(m, ...so.en(s, .1), so.giro, .07, .2, z - 2, z1, tono('a9a8a2'));
  const fondo = new Muro(mallas, ...so.en(Lp, -R), ...so.en(so.L, -R)), lado = new Muro(mallas, ...so.en(Lp), ...so.en(Lp, -R));
  fondo.pano('liso', 0, P, z - 2, z1, rojo); fondo.pano('sillar', 0, P, z - 2, zp, horm, .03); lado.pano('liso', 0, R, z - 2, z1, rojo); vidrio(lado, .3, R - .3, relieve.altura(...lado.en(1.5, .5)), z + 2.6, .04, 1.2);
  // mural: verduras y bichos de dibujo propio
  for (const [s, h, r, c, ojo] of [[2.2, 1.1, .55, 'd98a96', 1], [3.5, 1.5, .8, '8d8a86', 1], [4.6, .8, .5, 'e8e2d6', 1], [5.6, 1.9, .75, 'cf6f84', 1], [6.7, 1, .7, '2a2727', 1], [7.7, 1.8, .55, 'e8e2d6', 1], [8.9, 1.3, .85, '4a4745', 1], [10.2, .8, .4, '8d8a86', 1], [10.6, 1.8, .45, '2a2727', 1]]) {
    redondo(fondo, s, zp + h, r, tono(c), .05 + r * .02); for (const g of [-.35, .35]) { redondo(fondo, s + g * r, zp + h + r * .2, r * .24, tono('f4f0e6'), .09); redondo(fondo, s + g * r, zp + h + r * .2, r * .1, tono('141414'), .1); }
  }
  { // letras «mm!» de chapa roja sobre su peana
    const w = new Muro(mallas, ...f.letras[0], ...f.letras[1]), g = Math.max(relieve.altura(...w.en(0)), relieve.altura(...w.en(w.L))) + .35, c = tono('b01b1e', 1), pz = (s, a, h0, h1) => prisma(m, ...w.en(s), w.giro, a, .28, g + h0, g + h1, c);
    prisma(mallas.sillar, ...w.en(w.L / 2), w.giro, w.L / 2 + .3, .6, g - 1.2, g, horm);
    for (const s of [.1, 1.95]) { for (const k of [.22, .85, 1.48]) pz(s + k, .19, .05, 1.35); pz(s + .85, .82, 1.3, 1.62); }
    pz(4.05, .17, .55, 1.95); pz(4.05, .19, .05, .4);
  }
  return (v, w, clase, z0, zt) => {
    if (v.g) { // caja en voladizo y pasarela
      w.pano('liso', 0, w.L, z0, zt, negro); w.barra('liso', 0, w.L, zt - .1, zt + .15, .05, gris);
      if (w.L > 4) { vidrio(w, .7, w.L - .7, z0 + .8, zt - .6, .03, 1.45); for (let s = .7; s < w.L - .6; s += 1.45) w.barra('liso', s - .05, s + .05, z0 + .8, zt - .6, .14, negro); for (const [a, b] of [[z0, z0 + .8], [zt - .6, zt]]) w.barra('liso', 0, w.L, a, b, .25, tono('85878a')); for (const s of [0, w.L - .7]) w.barra('liso', s, s + .7, z0, zt, .25, tono('85878a')); }
      else for (const h of [1.4, 2.8]) w.barra('liso', 0, w.L, z0 + h, z0 + h + .03, .01, tono('2c2e31'));
    } else if (v.n === 3 && z0 > z2 - .2) { w.pano('liso', 0, w.L, z0, zt, tono('46586a')); lamas(w, 0, w.L, z0, zt - .6, .45, tono('6c8093'), .07); w.barra('liso', 0, w.L, zt - .6, zt + .05, .16, beis); }
    return true;
  };
}

// San Juan de Rabanera: portada de San Nicolás, rosetón, nave alta, cimborrio y espadaña.
function rabanera(e, f, mallas, sueltos, relieve) {
  const c = tono(f.navec), j = tono(f.j), s = mallas.sillar, z = e.z, teja = tono('9a5f45'), [x, y, g] = f.crucero;
  const eje = q => [x + Math.cos(g) * q, y + Math.sin(g) * q];
  prisma(s, ...eje(-9.4), g, 9.4, 3.3, z + f.nave - 1, z + f.nave + 2.2, c); cubierta(mallas.teja, ...eje(-9.4), g, 9.8, 3.7, z + f.nave + 2.2, 1.5, teja);
  prisma(s, x, y, g, 4.4, 4.2, z + f.nave - 1, z + f.nave + 3.4, c); prisma(s, x, y, g, 4.65, 4.45, z + f.nave + 3.15, z + f.nave + 3.4, j); cubierta(mallas.teja, x, y, g, 4.8, 4.7, z + f.nave + 3.4, 2, teja);
  const w = new Muro(mallas, ...eje(-4).map((q, i) => q + 2.2 * [-Math.sin(g), Math.cos(g)][i]), ...eje(-4).map((q, i) => q - 2.2 * [-Math.sin(g), Math.cos(g)][i])), h = z + f.nave + 3.4;
  prisma(s, ...w.en(2.2, -.35), w.giro, 2.2, .35, h - .5, h + 2.6, c); prisma(s, ...w.en(2.2, -.35), w.giro, 2.4, .5, h + 2.6, h + 2.8, j);
  for (const q of [1.35, 3.05]) { w.casilla(39, q - .4, q + .4, h + .5, h + 1.9, j, .02); rosca(w, 'sillar', q, h + 1.5, .4, .58, .05, j, 10); }
  return (v, q, clase, z0, zt) => {
    if (clase === 'm') return false;
    q.pano('sillar', 0, q.L, z0, zt, c); q.barra('sillar', 0, q.L, zt - .28, zt, .22, j);
    if (q.n[0] < -.8 && q.L > 5) { // hastial de poniente
      const m = q.L / 2, b = relieve.altura(...q.en(m, .8)), zi = b + 2.6;
      q.pano('sillar', 0, q.L, zt - .1, z + f.nave + 2.2, c); q.barra('sillar', -.3, q.L + .3, z + f.nave + 1.95, z + f.nave + 2.2, .3, j);
      for (const g2 of [-1, 1]) q.barra('sillar', g2 < 0 ? .1 : m + 2.05, g2 < 0 ? m - 2.05 : q.L - .1, b - 1.5, b + 5.2, .35, j);
      q.barra('sillar', .1, q.L - .1, b + 5, b + 5.25, .5, j);
      [[1.75, 2.05, .4], [1.45, 1.75, .3], [1.18, 1.45, .2], [.92, 1.18, .1]].forEach(([r0, r1, o], i) => { rosca(q, 'sillar', m, zi, r0, r1, o, tono(i % 2 ? 'a87f58' : 'c79c70')); for (const g2 of [-1, 1]) { const a = q.en(m + g2 * (r0 + r1) / 2, o * .6); tronco(s, ...a, q.giro, .11, .11, b + .5, zi, tono(i % 2 ? 'a87f58' : 'c79c70')); prisma(s, ...a, q.giro, .16, .16, zi - .25, zi, j); prisma(s, ...a, q.giro, .16, .16, b - 1, b + .5, j); } });
      q.casilla(35, m - .92, m + .92, b - .05, zi + .92, j, .05);
      const zr = b + 6.4; redondo(q, m, zr, .85, j, .05); redondo(q, m, zr, .62, tono('25282c'), .07); for (let k = 0; k < 8; k++) { const t = k * Math.PI / 4; redondo(q, m + Math.cos(t) * .42, zr + Math.sin(t) * .42, .06, j, .08); }
    } else if (q.L > 6) for (const k of [.3, .7]) { q.casilla(36, q.L * k - .3, q.L * k + .3, z + 4, z + 5.6, j); rosca(q, 'sillar', q.L * k, z + 5.3, .3, .48, .08, j, 10); }
    return true;
  };
}

// Iglesia de San Francisco: hastial de ladrillo con relieve hundido, tres puertas y torre con cruz.
function francisco(e, f, mallas, sueltos, relieve) {
  const c = tono(f.navec), o = tono('3a2a26'), z = e.z, [x, y] = f.torre, m = mallas.ladrillo;
  prisma(m, x, y, 0, 1.9, 1.5, z - 3, z + 15.5, c); prisma(m, x + 1.6, y + .5, 0, 1, 1.5, z - 3, z + 14.6, c.clone().multiplyScalar(.9)); prisma(mallas.liso, x - .4, y, 0, .16, .16, z + 15.5, z + 19.6, tono('b9b4aa')); prisma(mallas.liso, x - .4, y, 0, 1.15, .16, z + 18, z + 18.35, tono('b9b4aa'));
  return (v, w, clase, z0, zt) => {
    if (v.g) return true;
    if (!v.nave || clase === 'm') return false;
    w.pano('ladrillo', 0, w.L, z0, zt, c); w.barra('liso', 0, w.L, zt - .1, zt + .08, .12, o);
    if (w.n[1] < -.9 && w.L > 18) {
      const L = w.L, h = 2.2, b = relieve.altura(...w.en(L / 2, .8)); m.cara([[...w.en(0), zt, 0, 0], [...w.en(L), zt, L / 1.4, 0], [...w.en(L / 2), zt + h, L / 2.8, h / 1.4], [...w.en(L / 2), zt + h, L / 2.8, h / 1.4]], w.n, c);
      m.cara([[...w.en(L), zt, 0, 0], [...w.en(0), zt, 9, 0], [...w.en(L / 2, -4), zt + h, 4, 1], [...w.en(L / 2, -4), zt + h, 4, 1]], [0, .2, .98], c);
      for (const q of [.27, .52, .78]) { w.casilla(29, q * L - 1.1, q * L + 1.1, b, b + 2.9, o); w.barra('ladrillo', q * L - 1.4, q * L + 1.4, b + 2.9, b + 3.2, .3, c); }
      for (const [s, h0, h1, a] of [[.34, 7, 8.4, .12], [.4, 5.2, 7, .3], [.44, 7.2, 8.8, .28], [.5, 7.8, 9.2, .2], [.53, 5, 8.2, .16], [.57, 5.1, 6.6, .22]]) w.barra('liso', s * L - a, s * L + a, b + h0, b + h1, .06, o);
      for (const [s, h0, a] of [[.6, 7.1, 1], [.62, 8.2, 1.1], [.63, 6.1, 1]]) w.barra('liso', s * L - a, s * L + a, b + h0, b + h0 + .28, .06, o);
    }
    return true;
  };
}

// San José: torre de campanas a la izquierda, portada barroca y galería alta de arcos.
function sanjose(e, f, mallas, sueltos, relieve) {
  const c = tono(f.navec), j = tono(f.j), lad = tono('9c5f45'), teja = tono('8f5842'), osc = tono('4a3528'), T = 6.2;
  return (v, w, clase, z0, zt) => {
    if (!v.nave || clase !== 'c') return false;
    w.pano('revoco', 0, w.L, z0, zt, c);
    if (w.L < 20) return true;
    const g = s => relieve.altura(...w.en(s, .8)), S = mallas.sillar, R = mallas.revoco, top = e.z + 16.5, p = w.en(T / 2, -T / 2 + .25), b = g(3), zi = zt - 2.7;
    w.barra('liso', T, w.L, zi - .35, zi, .4, osc); w.barra('liso', T, w.L, zt - .25, zt, .45, osc);
    for (let s = T + 1.6; s < w.L - 1; s += 2.5) { w.casilla(15, s - .55, s + .55, zi + .45, zi + 2, j, .04); rosca(w, 'sillar', s, zi + 1.45, .55, .75, .06, tono('b08a5c'), 10); }
    prisma(R, ...p, w.giro, T / 2, T / 2, zt - 9, top, c); prisma(mallas.liso, ...p, w.giro, T / 2 + .4, T / 2 + .4, top, top + .3, osc);
    for (const r of [0, Math.PI / 4]) { prisma(R, ...p, w.giro + r, 2.55, 2.55, top + .3, top + 4.4, c); prisma(mallas.ladrillo, ...p, w.giro + r, 2.62, 2.62, top + 3.9, top + 4.4, lad); cubierta(mallas.teja, ...p, w.giro + r, 3.01, 3, top + 4.4, 1.5, teja); }
    for (let k = 0; k < 4; k++) { const a = w.giro + k * Math.PI / 2, q = new Muro(mallas, p[0] - Math.cos(a) * 2.55 + Math.sin(a) * 2.85, p[1] - Math.sin(a) * 2.55 - Math.cos(a) * 2.85, p[0] + Math.cos(a) * 2.55 + Math.sin(a) * 2.85, p[1] + Math.sin(a) * 2.55 - Math.cos(a) * 2.85); q.casilla(39, 1.95, 3.15, top + .9, top + 3.4, j, .0); rosca(q, 'ladrillo', 2.55, top + 2.8, .6, .9, .06, lad, 10); }
    // hornacina de la torre
    w.barra('sillar', 2, 4.4, top - 3, top - 2.6, .75, j); w.casilla(39, 2.6, 3.8, top - 2.6, top - .5, j, .3); for (const s of [2.2, 3.85]) w.barra('sillar', s, s + .35, top - 2.6, top - .7, .5, j); w.barra('sillar', 2, 4.4, top - .7, top - .3, .6, j);
    prisma(mallas.liso, ...w.en(3.2, .45), w.giro, .18, .12, top - 2.6, top - 1.2, tono('e6e2d8'));
    w.casilla(22, 2.2, 4.2, b, b + 3, j, .05); rosca(w, 'sillar', 3.2, b + 2, 1, 1.5, .12, j); for (const s of [1.7, 4.2]) w.barra('sillar', s, s + .5, b - 1, b + 2, .12, j);
    const m = 10.2, h = g(m); // portada principal
    w.casilla(35, m - 1, m + 1, h, h + 3.2, j, .06); rosca(w, 'sillar', m, h + 2.2, 1, 1.35, .15, j); for (const s of [-1.9, 1.35]) w.barra('sillar', m + s, m + s + .55, h - 1, h + 4, .35, j);
    w.barra('sillar', m - 2.2, m + 2.2, h + 4, h + 4.4, .5, j); for (const s of [-1.3, .95]) w.barra('sillar', m + s, m + s + .35, h + 4.4, h + 6.6, .3, j); w.casilla(39, m - .6, m + .6, h + 4.7, h + 6.4, j, .06); w.barra('sillar', m - 1.5, m + 1.5, h + 6.6, h + 6.9, .4, j); fronton(w, m, 1.3, h + 6.95, j, false);
    for (const s of [15.6, 17.9]) { w.casilla(39, s - .55, s + .55, h + 2.9, h + 7.6, j, .04); rosca(w, 'liso', s, h + 7, .55, .68, .05, osc, 10); }
    return true;
  };
}

// Palacio de la Diputación: frontón y balcón corrido en el centro de la fachada a la plaza.
function diputacion(e, f, mallas) {
  const j = tono(f.j), negro = tono('26282a'), w = new Muro(mallas, ...f.esq[0], ...f.esq[1]), m = w.L / 2, z = e.z + 4.35, zt = f.alto;
  fronton(w, m, 5.2, zt, j, false); w.barra('sillar', m - 5.4, m + 5.4, zt - .5, zt, .3, j); w.barra('sillar', 0, w.L, z - .5, z - .25, .15, j);
  w.barra('sillar', m - 6, m + 6, z - .2, z, .9, j); w.barra('liso', m - 6, m + 6, z + .98, z + 1.04, .88, negro);
  for (let s = m - 5.95; s <= m + 5.95; s += .17) prisma(mallas.liso, ...w.en(s, .85), w.giro, .012, .012, z, z + 1, negro);
  return () => false;
}

const TODOS = { ayuntamiento, audiencia, iglesia, comun, urraca, mercado, rabanera, francisco, sanjose, diputacion };
export const monumento = (e, f, ...resto) => TODOS[f.mon](e, f, ...resto);

function fuente(m, x, y, z) { // Fuente de los Leones: vaso rectangular, peñasco, dos leones y obelisco con piña
  const g = -.21, u = [Math.cos(g), Math.sin(g)], en = (s, t) => [x + u[0] * s - u[1] * t, y + u[1] * s + u[0] * t], P = m.sillar;
  const c = tono('c2ab84'), o = tono('a8926e'), oscuro = tono('8d7a5c');
  prisma(P, ...en(0, 0), g, 6.4, 5.2, z - 1.5, z + .16, tono('a89c88')); // plataforma
  for (const [s, t, a, b] of [[0, 3.6, 4.6, .16], [0, -3.6, 4.6, .16], [4.6, 0, .16, 3.6], [-4.6, 0, .16, 3.6]]) prisma(P, ...en(s, t), g, a, b, z, z + .5, o);
  for (const [s, t] of [[-4.5, -3.5], [0, -3.6], [4.5, -3.5], [4.6, 0], [4.5, 3.5], [0, 3.6], [-4.5, 3.5], [-4.6, 0]]) { prisma(P, ...en(s, t), g, .72, .36, z, z + 1.02, c); prisma(P, ...en(s, t), g, .78, .42, z + 1.02, z + 1.14, c); }
  m.liso.cara([[...en(-4.5, -3.5), z + .34], [...en(4.5, -3.5), z + .34], [...en(4.5, 3.5), z + .34], [...en(-4.5, 3.5), z + .34]], [0, 0, 1], tono('3f4a40'));
  for (const [s, L] of [[-2.25, 1.5], [2.25, 1.5]]) for (const t of [-3.6, 3.6]) prisma(m.liso, ...en(s, t), g, L, .02, z + .72, z + .76, tono('2a2a2c')); // cadenas
  prisma(P, ...en(0, 0), g, 2.2, 1.9, z, z + 1, o);
  let r = 11; const az = () => (r = r * 16807 % 2147483647) / 2147483647 - .5;
  for (let k = 0; k < 6; k++) { // peñasco a base de bloques desiguales
    const b = 2.05 - k * .12, h = z + 1 + k * .27;
    for (let i = 0; i < 11; i++) { const t = i / 11 * 6.283 + k * .7; bola(P, [...en(Math.cos(t) * b * .8, Math.sin(t) * b * .7), h + .1], [.62 + az() * .25, .46 + az() * .2, .27], g + t + az(), i % 3 ? c : oscuro, 6, 4); }
    prisma(P, ...en(0, 0), g, b * .72, b * .62, h - .1, h + .3, o);
  }
  const zl = z + 2.75;
  prisma(P, ...en(0, 0), g, 1.5, 1.2, zl - .3, zl, c);
  for (const d of [-1, 1]) { // leones sentados a los lados del obelisco, mirando al Ayuntamiento
    const mel = tono('9c8058'), q = (l, t) => en(d * 1.12 + l, -t); // t: hacia delante; l: de lado
    const B = (l, t, h, a, col = c, lados = 9) => bola(P, [...q(l, t), zl + h], a, g, col, lados, 6);
    B(0, -.38, .36, [.36, .46, .36]); // grupa
    for (const l of [-.27, .27]) { B(l, -.18, .24, [.14, .34, .24]); B(l, .18, .07, [.11, .22, .08]); } // patas de atrás
    B(0, -.12, .68, [.31, .36, .46]); B(0, .12, .82, [.3, .27, .42]); // lomo y pecho
    for (const l of [-.17, .17]) { const x = q(l, .34); tronco(P, ...x, g, .1, .12, zl, zl + .85, c); B(l, .45, .07, [.11, .17, .08]); } // manos
    B(0, .08, 1.28, [.4, .34, .46], mel, 10); B(0, .02, 1.02, [.35, .33, .36], mel); // melena
    B(0, .32, 1.38, [.22, .2, .25]); B(0, .52, 1.29, [.13, .15, .11]); B(0, .5, 1.2, [.1, .12, .06], oscuro); // cara, hocico y boca
    for (const l of [-.24, .24]) B(l, .16, 1.64, [.08, .06, .09]);
    for (const l of [-.09, .09]) B(l, .5, 1.44, [.03, .03, .03], tono('3a3024'), 6);
    prisma(m.liso, ...q(0, .98), g, .012, .36, zl + 1.14, zl + 1.17, tono('a9c0c8')); // caño de agua
  }
  prisma(P, ...en(0, 0), g, .62, .62, zl, zl + .2, c); tronco(P, x, y, g, .5, .47, zl + .2, zl + 1.95, c);
  prisma(P, ...en(0, 0), g, .62, .62, zl + 1.95, zl + 2.12, c); tronco(P, x, y, g, .6, .42, zl + 2.12, zl + 2.3, c);
  tronco(P, x, y, g, .4, .37, zl + 2.3, zl + 3.1, c); prisma(P, ...en(0, 0), g, .46, .46, zl + 3.1, zl + 3.2, c);
  tronco(P, x, y, g, .33, .14, zl + 3.2, zl + 6.1, c); prisma(P, ...en(0, 0), g, .19, .19, zl + 6.1, zl + 6.2, c); bola(P, [x, y, zl + 6.5], [.17, .17, .32], 0, c, 7, 5);
}

function cilindro(mat, x, y, r0, r1, z0, z1, c, lados = 40, tapa = null) {
  const P = (k, r) => [x + r * Math.cos(k * 2 * Math.PI / lados), y + r * Math.sin(k * 2 * Math.PI / lados)];
  for (let k = 0; k < lados; k++) {
    const h = (k + .5) * 2 * Math.PI / lados, u = q => q * 2 * Math.PI * r0 / lados / 3;
    mat.cara([[...P(k, r0), z0, u(k), z0 / 3], [...P(k + 1, r0), z0, u(k + 1), z0 / 3], [...P(k + 1, r1), z1, u(k + 1), z1 / 3], [...P(k, r1), z1, u(k), z1 / 3]], [Math.cos(h), Math.sin(h), 0], c);
    const [a, b] = [P(k, r1), P(k + 1, r1)], m = tapa?.[0] ?? mat, t = tapa?.[2] ?? 3;
    m.cara([[x, y, z1, x / t, y / t], [...a, z1, a[0] / t, a[1] / t], [...b, z1, b[0] / t, b[1] / t], [x, y, z1, x / t, y / t]], [0, 0, 1], tapa?.[1] ?? c);
  }
}

// Monumento a los Doce Linajes, en la plaza de San Blas y el Rosel: «la Tarta».
function tarta(m, x, y, z, indice) {
  const rosa = tono('c9a898'), canto = tono('c8bda4'), bronce = tono('5d4b47'), claro = tono('7a6560'), hierro = tono('1f2123'), piedra = tono('c6ab86'), cristal = tono('dcd6c0');
  indice.discos.filter(d => d[0] === x && d[1] === y).forEach(([, , r, h]) => { cilindro(m.sillar, x, y, r, r, z - .8, h, rosa, 48); cilindro(m.liso, x, y, r - .3, r - .3, h - .05, h + .004, canto, 48, [m.mamposteria, canto, 1.1]); });
  const h = z + .5;
  for (let i = 0; i < 12; i++) { // una losa por linaje, con remate curvo hacia fuera
    const g = i * Math.PI / 6 + .13, en = (s, t) => [x + Math.cos(g) * s - Math.sin(g) * t, y + Math.sin(g) * s + Math.cos(g) * t];
    prisma(m.sillar, ...en(3.22, 0), g, .68, .43, h, h + .24, rosa); prisma(m.sillar, ...en(3.95, 0), g, .1, .33, h, h + .24, rosa);
    prisma(m.liso, ...en(3.22, 0), g, .58, .35, h + .24, h + .265, bronce);
    const b = (s, t, a, c) => prisma(m.liso, ...en(s, t), g, a, c, h + .265, h + .295, claro); // un motivo distinto en cada una
    if (i % 4 === 0) { b(3.22, 0, .42, .05); b(3.3, 0, .05, .26); } else if (i % 4 === 1) for (const t of [-.2, 0, .2]) b(3.22, t, .44, .05); else if (i % 4 === 2) for (const s of [2.95, 3.25, 3.5]) for (const t of [-.18, .1]) b(s, t, .09, .09); else { b(3.22, -.2, .4, .04); b(3.22, .2, .4, .04); b(2.86, 0, .04, .2); b(3.58, 0, .04, .2); b(3.22, 0, .1, .1); }
  }
  const p = z + .84; // pedestal, fuste de piedra y farola de cuatro brazos
  cilindro(m.sillar, x, y, 1.05, 1.05, p, p + .5, piedra, 28); cilindro(m.sillar, x, y, .58, .58, p + .5, p + .95, piedra, 24);
  cilindro(m.sillar, x, y, .42, .36, p + .95, p + 1.75, piedra, 20); cilindro(m.sillar, x, y, .42, .42, p + 1.75, p + 1.87, piedra, 20);
  const f = p + 1.87; cilindro(m.liso, x, y, .16, .1, f, f + .7, hierro, 10); cilindro(m.liso, x, y, .09, .07, f + .7, f + 3.3, hierro, 10); cilindro(m.liso, x, y, .15, .15, f + .7, f + .8, hierro, 10); cilindro(m.liso, x, y, .15, .15, f + 2.4, f + 2.5, hierro, 10);
  const farol = (a, b, c) => { tronco(m.liso, a, b, .4, .06, .17, c, c + .12, hierro); tronco(m.liso, a, b, .4, .15, .22, c + .12, c + .62, cristal); tronco(m.liso, a, b, .4, .26, .08, c + .62, c + .82, hierro); tronco(m.liso, a, b, .4, .05, .01, c + .82, c + 1, hierro); };
  for (let i = 0; i < 4; i++) {
    const g = i * Math.PI / 2 + .5, q = s => [x + Math.cos(g) * s, y + Math.sin(g) * s];
    for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, H = t => f + 2.5 - Math.sin(t * Math.PI) * .22 + t * .35; const [ax, ay] = q((a + b) / 2 * 1.05); prisma(m.liso, ax, ay, g, .1, .025, Math.min(H(a), H(b)) - .03, Math.max(H(a), H(b)) + .03, hierro); }
    bola(m.liso, [...q(.45), f + 2.62], [.16, .03, .16], g, hierro, 8, 5); farol(...q(1.05), f + 2.85);
  }
  farol(x, y, f + 3.3);
}

function gerardo(m, x, y, z) { // Gerardo Diego, sentado ante su velador bajo el soportal del Casino
  const b = tono('47544e'), o = tono('8d6a3c'), B = (dx, dy, h, a) => bola(m.liso, [x + dx, y + dy, z + h], a, 0, b, 8, 5);
  prisma(m.liso, x, y, 0, .22, .22, z + .43, z + .48, b); for (const [i, j] of [[-.2, -.2], [.2, -.2], [.2, .2], [-.2, .2]]) prisma(m.liso, x + i, y + j, 0, .02, .02, z, z + .45, b); prisma(m.liso, x, y - .22, 0, .2, .02, z + .48, z + .95, b);
  B(0, 0, .8, [.23, .16, .34]); B(0, .03, 1.33, [.1, .12, .15]); for (const s of [-.11, .11]) { B(s, .24, .54, [.09, .27, .09]); B(s, .46, .28, [.07, .08, .28]); B(s * 2.2, .16, .86, [.07, .2, .07]); }
  prisma(m.liso, x, y + .34, 0, .14, .09, z + .9, z + .93, b); cilindro(m.liso, x, y + .62, .32, .32, z + .74, z + .78, o, 16); cilindro(m.liso, x, y + .62, .03, .03, z, z + .74, b, 8);
}

export const MUEBLES = { fuente, tarta, gerardo };

// Tapia de mampostería con albardilla: cierra patios y huertos.
export function tapia(m, x1, y1, x2, y2, relieve) {
  const L = Math.hypot(x2 - x1, y2 - y1), x = (x1 + x2) / 2, y = (y1 + y2) / 2, g = Math.atan2(y2 - y1, x2 - x1), z = Math.max(relieve.altura(x1, y1), relieve.altura(x2, y2)), c = tono('b8a486');
  prisma(m.mamposteria, x, y, g, L / 2 + .12, .17, z - 2.5, z + 2.35, c); prisma(m.teja, x, y, g, L / 2 + .14, .27, z + 2.35, z + 2.47, tono('96604a'));
}
