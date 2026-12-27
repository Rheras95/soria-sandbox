// Comprueba los datos y recorre El Collado con el mismo código de movimiento que usa el juego.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { Jugador, Moto } from '../web/js/jugador.js';
import { Relieve } from '../web/js/relieve.js';

const leer = r => JSON.parse(readFileSync(new URL('../' + r, import.meta.url), 'utf8'));
const indice = leer('web/datos/indice.json'), cotas = leer('web/datos/relieve.json');
const relieve = new Relieve(cotas, indice.relieve);
relieve.pisos = indice.pisos; relieve.discos = indice.discos;
const sectores = indice.sectores.map(c => [c, leer(`web/datos/s${c}.json`)]);
const deSector = s => [...s.edificios.flatMap(e => e.v.flatMap(v => v.k)), ...s.choque];
const muros = sectores.flatMap(([, s]) => deSector(s));
const { puntos } = leer('pruebas/ruta-collado.json');

function nuevo(x, y) {
  const j = new Jugador(relieve, indice.paseo);
  for (const [c, s] of sectores) j.anadirMuros(c, deSector(s));
  j.colocar(x, y, 0);
  return j;
}
const lado = (ax, ay, bx, by, cx, cy) => (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
const cruza = (ax, ay, bx, by, [x1, y1, x2, y2]) =>
  lado(ax, ay, bx, by, x1, y1) * lado(ax, ay, bx, by, x2, y2) < 0 && lado(x1, y1, x2, y2, ax, ay) * lado(x1, y1, x2, y2, bx, by) < 0;

test('el índice y los ficheros de sectores coinciden', () => {
  assert.equal(readdirSync(new URL('../web/datos', import.meta.url)).filter(f => /^s-?\d/.test(f)).length, indice.sectores.length);
  assert.equal(cotas.length, indice.relieve.nx * indice.relieve.ny);
});

test('los edificios tienen datos coherentes', () => {
  for (const [c, s] of sectores) for (const e of s.edificios) {
    assert.ok(e.n >= 1 && e.n <= 20, `${c} ${e.rc}: ${e.n} plantas`);
    assert.ok(e.t > e.z && e.v.every(v => v.m.flat().every(q => q !== null && !Number.isNaN(q))), e.rc);
  }
});

for (const [nombre, ruta] of [['oeste a este', puntos], ['este a oeste', puntos.toReversed()]])
  test(`se recorre El Collado de ${nombre}`, t => {
    const j = nuevo(...ruta[0]);
    let andado = 0, tiempo = 0, bajo = Infinity, alto = -Infinity;
    j.teclas.add('KeyW');
    for (const [x, y] of ruta.slice(1)) {
      let quieto = 0;
      while (Math.hypot(x - j.x, y - j.y) > 1) {
        const [ax, ay] = [j.x, j.y];
        j.rumbo = Math.atan2(y - j.y, x - j.x);
        j.avanzar(1 / 60); tiempo += 1 / 60;
        const d = Math.hypot(j.x - ax, j.y - ay);
        andado += d; quieto = d < .005 ? quieto + 1 : 0;
        bajo = Math.min(bajo, j.z); alto = Math.max(alto, j.z);
        assert.ok(quieto < 120, `atascado en ${j.x.toFixed(1)}, ${j.y.toFixed(1)}`);
        assert.ok(tiempo < 600, 'no llega');
      }
    }
    t.diagnostic(`${andado.toFixed(0)} m en ${tiempo.toFixed(0)} s, desnivel ${(alto - bajo).toFixed(1)} m`);
  });

test('se sube al soportal del Ayuntamiento por la escalinata y no por la barandilla', t => {
  const { o, u, s } = indice.pisos[0], en = (a, b) => [o[0] + u[0] * a + u[1] * b, o[1] + u[1] * a - u[0] * b];
  const andar = eje => {
    const j = nuevo(...en(eje, 6)), z = j.z;
    j.rumbo = Math.atan2(u[0], -u[1]); j.teclas.add('KeyW');
    for (let k = 0; k < 300; k++) j.avanzar(1 / 60);
    return j.z - z;
  };
  const sube = andar((s[0] + s[1]) / 2);
  t.diagnostic(`sube ${sube.toFixed(2)} m`);
  assert.ok(sube > .7, `por la escalinata solo sube ${sube}`);
  assert.ok(andar(11.7) < .4, 'se cuela por la barandilla');
});

test('se cruza el Arco del Cuerno', () => {
  const j = nuevo(149.3, -44); j.teclas.add('KeyW');
  for (const [x, y] of [[149.7, -39], [150.6, -30], [151.6, -23.5]]) {
    for (let k = 0; k < 400 && Math.hypot(x - j.x, y - j.y) > .6; k++) { j.rumbo = Math.atan2(y - j.y, x - j.x); j.avanzar(1 / 60); }
    assert.ok(Math.hypot(x - j.x, y - j.y) < .7, `atascado en ${j.x.toFixed(1)}, ${j.y.toFixed(1)}`);
  }
});

test('la moto recorre El Collado sin atravesar muros', t => {
  const j = nuevo(...puntos[0]), m = new Moto(j).colocar(...puntos[0], 0);
  let i = 1, tiempo = 0, punta = 0;
  while (i < puntos.length && tiempo < 200) {
    const [x, y] = puntos[i], g = Math.atan2(y - m.y, x - m.x) - m.rumbo, e = Math.atan2(Math.sin(g), Math.cos(g));
    j.teclas.clear(); if (m.v < (Math.abs(e) > .3 ? 4 : 14)) j.teclas.add('KeyW'); if (Math.abs(e) > .06) j.teclas.add(e > 0 ? 'KeyA' : 'KeyD');
    const [ax, ay] = [m.x, m.y];
    m.avanzar(1 / 60, j.teclas); tiempo += 1 / 60; punta = Math.max(punta, m.v);
    const roto = muros.find(q => Math.abs(q[0] - ax) < 60 && Math.abs(q[1] - ay) < 60 && cruza(ax, ay, m.x, m.y, q));
    assert.ok(!roto, `atraviesa un muro en ${m.x.toFixed(1)}, ${m.y.toFixed(1)}`);
    if (Math.hypot(x - m.x, y - m.y) < 3) i++;
  }
  assert.equal(i, puntos.length, 'no llega');
  t.diagnostic(`${tiempo.toFixed(0)} s, punta de ${(punta * 3.6).toFixed(0)} km/h`);
});

test('no se atraviesan muros corriendo a lo loco', () => {
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  for (const [x, y] of puntos.filter((_, i) => i % 3 === 0)) {
    const j = nuevo(x, y);
    j.chocar(); j.teclas.add('KeyW'); j.teclas.add('ShiftLeft');
    for (let k = 0; k < 1500; k++) {
      if (k % 45 === 0) j.rumbo = azar() * Math.PI * 2;
      const [ax, ay] = [j.x, j.y];
      j.avanzar(.05); // el peor caso: 20 imágenes por segundo
      const roto = muros.find(m => Math.abs(m[0] - ax) < 60 && Math.abs(m[1] - ay) < 60 && cruza(ax, ay, j.x, j.y, m));
      // rodear una esquina corta la recta entre dos cuadros sin atravesar nada: se exige lejos de los extremos
      if (roto) {
        const fin = Math.min(Math.hypot(roto[0] - j.x, roto[1] - j.y), Math.hypot(roto[2] - j.x, roto[3] - j.y));
        assert.ok(fin < 1, `atraviesa un muro en ${j.x.toFixed(1)}, ${j.y.toFixed(1)}`);
      }
    }
  }
});
