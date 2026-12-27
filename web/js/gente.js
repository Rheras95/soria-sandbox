// Gente por la calle: figuras sencillas dibujadas por piezas repetidas. Cada una sigue la red de calles.
import * as THREE from 'three';

const APARECE = [28, 78], DESAPARECE = 95, AIRE = .3;
const ROPA = ['5b2e35', '2e4057', '7a6a4f', '3f5a4a', '8a8f94', '26282c', 'a8703c', '6d5a7a', 'b7a88c', '40577a', '8c3b2e'], PIERNAS = ['23262c', '34435c', '4b4238', '1c1d20', '5d5a55'], PELO = ['1d1714', '3a271b', '6b4a2c', '9a9690', 'c9c4ba', '2a2320'], PIEL = ['e0b596', 'd1a07f', 'c08d6c', 'a8765a', 'ecc7ab'];
const ACTOR = { ladron: ['c22a2a', '22252c', '1d1714', 'd1a07f'], forastero: ['1b1b20', '141418', '101012', 'c9977a'] };
export const FRASES = [
  '¿Torreznos? Sin prisa y con la corteza bien subida.', 'Hoy no hace frío. Bueno, no hace frío para ser Soria.', 'Si buscas a Remedios, está siempre por la Tarta.', 'Doce linajes, doce escudos. Dicen que andan repartidos por el centro.',
  'Yo el Collado lo subo y lo bajo tres veces al día. Es mi gimnasio.', '¿La moto es tuya? Pues despacio, que esto es para pasear.', 'Desde la Plaza Mayor se sale por el Arco del Cuerno. Mucha gente ni lo sabe.', 'La mantequilla dulce, en el desayuno. No hay más que hablar.',
  'Dicen que Tino corre más hablando que en moto.', 'Las mejores esquinas para esconderse están detrás de San Clemente.', '¡Buenas! Aquí se saluda, ¿eh?',
];

function fundir(piezas) { // une geometrías sin índice, cada una con su gris
  const p = [], n = [], c = [];
  for (const [g, gris] of piezas) {
    const s = g.index ? g.toNonIndexed() : g;
    p.push(...s.attributes.position.array); n.push(...s.attributes.normal.array);
    for (let k = 0; k < s.attributes.position.count; k++) c.push(gris, gris, gris);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a] of [['position', p], ['normal', n], ['color', c]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, 3));
  return g;
}
const caja = (a, b, c, x, y, z) => new THREE.BoxGeometry(a, b, c).translate(x, y, z), tubo = (r1, r2, l, x, y, z, n = 7) => new THREE.CylinderGeometry(r1, r2, l, n).translate(x, y, z);
const GEO = {
  pierna: fundir([[tubo(.085, .06, .78, 0, -.39, 0), 1], [caja(.25, .09, .1, .05, -.81, 0), .22]]),
  torso: fundir([[tubo(.2, .175, .5, 0, .33, 0, 8).scale(.72, 1, 1), 1], [tubo(.175, .2, .24, 0, .0, 0, 8).scale(.76, 1, 1), .86], [caja(.02, .5, .035, .143, .32, 0), .6]]),
  brazo: fundir([[tubo(.058, .045, .54, 0, -.27, 0, 6), .92]]),
  mano: fundir([[new THREE.SphereGeometry(.045, 6, 5).translate(0, -.58, 0), 1]]),
  cabeza: fundir([[new THREE.SphereGeometry(.108, 10, 8).scale(1, 1.18, .92), 1], [tubo(.05, .06, .14, -.01, -.15, 0, 6), .9], [caja(.035, .035, .025, .112, -.012, 0), .9], [caja(.012, .022, .026, .104, .022, .04), .06], [caja(.012, .022, .026, .104, .022, -.04), .06], [caja(.01, .01, .045, .103, -.058, 0), .45]]),
  pelo: fundir([[new THREE.SphereGeometry(.12, 10, 6, 0, Math.PI * 2, 0, Math.PI * .52).scale(1.02, 1.2, .98).rotateZ(.38), 1]]),
};
const POR = { pierna: 2, torso: 1, brazo: 2, mano: 2, cabeza: 1, pelo: 1 }, TINTE = { pierna: 1, torso: 0, brazo: 0, mano: 3, cabeza: 3, pelo: 2 };

export class Gente {
  constructor({ red, relieve, empujar, escena, cuantos, fijos }) {
    Object.assign(this, { red, relieve, empujar, cuantos, fijos, lista: [] });
    const total = this.total = cuantos + 16, mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.mallas = {}; this.nodos = [...red.principal];
    for (const k in GEO) {
      const m = this.mallas[k] = new THREE.InstancedMesh(GEO[k], mat, total * POR[k]);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.receiveShadow = true;
      m.setColorAt(0, new THREE.Color(1, 1, 1)); escena.add(m);
    }
    this.sombras = new THREE.InstancedMesh(new THREE.CircleGeometry(.3, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .3, depthWrite: false }), total);
    this.sombras.frustumCulled = false; escena.add(this.sombras);
  }
  static vestir(ropa) { return ropa.map(c => new THREE.Color('#' + c)); }
  nueva(j, llenando) {
    const { red } = this;
    for (let n = 0; n < 25; n++) {
      const a = this.nodos[Math.floor(Math.random() * this.nodos.length)], d = Math.hypot(red.x(a) - j.x, red.y(a) - j.y);
      if (d < (llenando ? 6 : APARECE[0]) || d > APARECE[1]) continue;
      const az = l => l[Math.floor(Math.random() * l.length)];
      const p = { x: red.x(a), y: red.y(a), rumbo: Math.random() * 6.28, a, b: az(red.v[a]), ritmo: .95 + Math.random() * .6, v: 1, lado: (Math.random() - .5) * 2.2, fase: Math.random() * 6, alto: .93 + Math.random() * .13, para: 0, susto: 0, caido: 0, atasco: 0, tinte: Gente.vestir([az(ROPA), az(PIERNAS), az(PELO), az(PIEL)]) };
      return p;
    }
    return null;
  }
  // peligro: el vehículo en marcha, o null. Devuelve las personas atropelladas en este cuadro.
  avanzar(dt, j, peligro) {
    const { red, lista } = this, golpes = [], llenando = !lista.length;
    for (let k = lista.length - 1; k >= 0; k--) if (Math.hypot(lista[k].x - j.x, lista[k].y - j.y) > DESAPARECE) lista.splice(k, 1);
    for (let k = llenando ? this.cuantos : 1; k > 0 && lista.length < this.cuantos; k--) { const p = this.nueva(j, llenando); if (p) lista.push(p); }
    for (const p of this.fijos) { // los personajes se giran hacia quien se acerca
      const r = Math.hypot(p.x - j.x, p.y - j.y) < 7 ? Math.atan2(j.y - p.y, j.x - p.x) : p.reposo;
      p.rumbo += Math.atan2(Math.sin(r - p.rumbo), Math.cos(r - p.rumbo)) * Math.min(1, dt * 5);
    }
    for (const p of lista) {
      if (p.caido > 0) { p.caido -= dt; p.v = 0; continue; }
      const dx = p.x - j.x, dy = p.y - j.y, d = Math.hypot(dx, dy) || 1;
      if (peligro && d < 9 && Math.abs(peligro.v) > 3) { // se apartan de la trayectoria
        const s = Math.sign(peligro.v), c = Math.cos(peligro.rumbo) * s, n = Math.sin(peligro.rumbo) * s, frente = dx * c + dy * n, lado = -dx * n + dy * c;
        if (frente > -1 && Math.abs(lado) < 1.7) { p.susto = .5; p.huye = [-n * (lado < 0 ? -1 : 1), c * (lado < 0 ? -1 : 1)]; }
        if (Math.abs(frente) < peligro.morro && Math.abs(lado) < peligro.ancho) { p.caido = 3.2; p.susto = 0; golpes.push(p); continue; }
      }
      let mx, my, v;
      if (p.susto > 0) { p.susto -= dt; [mx, my] = p.huye; v = 4.2; }
      else if (p.para > 0) { p.para -= dt; p.v = 0; p.rumbo += Math.atan2(Math.sin(p.mira - p.rumbo), Math.cos(p.mira - p.rumbo)) * Math.min(1, dt * 6); continue; }
      else {
        const ax = red.x(p.a), ay = red.y(p.a), bx = red.x(p.b), by = red.y(p.b), l = Math.hypot(bx - ax, by - ay) || 1;
        const tx = bx - (by - ay) / l * p.lado, ty = by + (bx - ax) / l * p.lado; mx = tx - p.x; my = ty - p.y;
        const q = Math.hypot(mx, my);
        if (q < .7 || p.atasco > 2) {
          const op = red.v[p.b].filter(i => i !== p.a), sig = p.atasco > 2 ? p.a : op.length ? op[Math.floor(Math.random() * op.length)] : p.a;
          if (p.atasco > 2) p.lado *= -.4; p.a = p.b; p.b = sig; p.atasco = 0;
        }
        mx /= q || 1; my /= q || 1; v = p.ritmo;
        if (d < 1.1 && !peligro) { mx += dx / d * 1.4; my += dy / d * 1.4; const h = Math.hypot(mx, my) || 1; mx /= h; my /= h; }
      }
      const x0 = p.x, y0 = p.y; p.x += mx * v * dt; p.y += my * v * dt; this.empujar(p, AIRE);
      if (Math.hypot(p.x - x0, p.y - y0) < v * dt * .35) p.atasco += dt; else p.atasco = Math.max(0, p.atasco - dt);
      const r = Math.atan2(my, mx); p.rumbo += Math.atan2(Math.sin(r - p.rumbo), Math.cos(r - p.rumbo)) * Math.min(1, dt * 7); p.v = v;
    }
    return golpes;
  }
  // La persona más cercana con la que se puede hablar.
  cercana(j) {
    let m = null, d = 2.4;
    for (const p of this.lista) { const q = Math.hypot(p.x - j.x, p.y - j.y); if (q < d && !p.caido) { d = q; m = p; } }
    return m;
  }
  dibujar(dt, otros) {
    const n = Object.fromEntries(Object.keys(GEO).map(k => [k, 0])), base = Gente.B, l = Gente.L, m = Gente.M; let s = 0;
    const pon = (k, p, x, y, z, rz, rx = 0) => {
      l.makeRotationFromEuler(Gente.E.set(rx, 0, rz, 'XYZ')); l.setPosition(x, y, z); m.multiplyMatrices(base, l);
      const i = n[k]++; this.mallas[k].setMatrixAt(i, m); this.mallas[k].setColorAt(i, p.tinte[TINTE[k]]);
    };
    for (const p of [...this.fijos, ...otros, ...this.lista]) {
      if (s >= this.total) break;
      p.tinte ??= Gente.vestir(ACTOR[p.papel]);
      const z = p.z ?? this.relieve.piso(p.x, p.y), v = p.v ?? 0; p.fase = (p.fase ?? 0) + dt * (v > 2.5 ? 4 + v * 1.15 : v * 4.4);
      const quieto = v < .1, corre = v > 2.5, b = Math.sin(p.fase) * (quieto ? 0 : corre ? .85 : .48), respira = quieto ? Math.sin((p.fase += dt * 1.6)) * .02 : 0, h = p.alto ?? 1;
      const caido = p.caido > 0 ? Math.min(1, (3.2 - p.caido) * 5, p.caido * 1.6) : 0;
      base.makeRotationFromEuler(Gente.E.set(0, p.rumbo, caido * 1.5, 'YXZ')); base.scale(Gente.V.set(h, h, h));
      base.setPosition(p.x, z + (quieto ? 0 : Math.abs(Math.cos(p.fase)) * (corre ? .06 : .025)) + caido * .16, -p.y);
      const incl = corre ? -.2 : 0;
      pon('pierna', p, 0, .86, .09, b); pon('pierna', p, 0, .86, -.09, -b); pon('torso', p, 0, .88, 0, incl);
      const px = -Math.sin(incl) * .5, dobla = corre ? .5 : 0;
      for (const [q, g] of [[1, -b], [-1, b]]) { const r = g * .8 + dobla + respira; pon('brazo', p, px, 1.41, q * .235, r, q * -.09); pon('mano', p, px, 1.41, q * .235, r, q * -.09); }
      pon('cabeza', p, px * 1.3 + .01, 1.63 + respira * .3, 0, 0); pon('pelo', p, px * 1.3 - .005, 1.645 + respira * .3, 0, 0);
      this.sombras.setMatrixAt(s++, m.makeTranslation(p.x, z + .035, -p.y));
    }
    for (const k in GEO) { const q = this.mallas[k]; q.count = n[k]; q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; }
    this.sombras.count = s; this.sombras.instanceMatrix.needsUpdate = true;
  }
}
Object.assign(Gente, { B: new THREE.Matrix4(), L: new THREE.Matrix4(), M: new THREE.Matrix4(), E: new THREE.Euler(), V: new THREE.Vector3() });
