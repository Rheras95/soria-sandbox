// Comprueba que el juego se puede terminar: un jugador automático cumple los seis encargos andando con los muros de verdad.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { Jugador, Moto } from '../web/js/jugador.js';
import { ESCUDOS, LUGARES, MISIONES, Partida, PERSONAJES, PRECIO_COCHE } from '../web/js/misiones.js';
import { Red } from '../web/js/red.js';
import { Relieve } from '../web/js/relieve.js';

const leer = r => JSON.parse(readFileSync(new URL('../web/datos/' + r, import.meta.url), 'utf8'));
const indice = leer('indice.json'), relieve = new Relieve(leer('relieve.json'), indice.relieve), red = new Red(leer('plano.json').red);
relieve.pisos = indice.pisos; relieve.discos = indice.discos;
const j = new Jugador(relieve, indice.paseo);
for (const c of indice.sectores) { const s = leer(`s${c}.json`); j.anadirMuros(c, [...s.edificios.flatMap(e => e.v.flatMap(v => v.k)), ...s.choque]); }
const DT = 1 / 30, azarFijo = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const nueva = (guardado, sucesos = []) => { const p = new Partida({ red, empujar: (q, r) => j.empujar(q, r), avisar: (que, d) => sucesos.push([que, d]), guardado, azar: azarFijo(11) }); p.base = (x, y) => relieve.altura(x, y); return p; };
const mide = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Va corriendo hasta un sitio por la red de calles. Devuelve los segundos que tarda.
function ir(destino, partida, llega = .8, max = 240, corta = () => false) {
  let t = 0, repaso = 0, camino = []; j.teclas.clear(); j.teclas.add('KeyW'); j.teclas.add('ShiftLeft');
  while (mide(j, destino) > llega && t < max && !corta()) {
    if ((repaso -= DT) <= 0) { repaso = 1.5; camino = red.camino(red.arbol(red.cerca(j.x, j.y)), destino.x, destino.y).slice(1); if (destino.y < -66 && destino.x > 140 && destino.x < 160) camino = Math.hypot(j.x - 150, j.y + 60) < 4 ? [[149.6, -64], [destino.x, destino.y]] : Math.hypot(j.x - 150, j.y + 60) < 24 ? [[150, -58], [destino.x, destino.y]] : [...red.camino(red.arbol(red.cerca(j.x, j.y)), 169, -47).slice(1), [150, -58], [destino.x, destino.y]]; } // la escalinata queda fuera de la red
    while (camino.length > 1 && Math.hypot(camino[0][0] - j.x, camino[0][1] - j.y) < 1.2) camino.shift();
    const [x, y] = camino[0] ?? [destino.x, destino.y]; j.rumbo = Math.atan2(y - j.y, x - j.x);
    j.avanzar(DT); partida?.avanzar(DT, { x: j.x, y: j.y, z: j.z, rumbo: j.rumbo, cabeceo: 0, montado: null, v: 0 }); t += DT;
  }
  return t;
}
const foto = () => ({ x: j.x, y: j.y, z: j.z, rumbo: j.rumbo, cabeceo: j.cabeceo, montado: null, v: 0 });
const callar = p => { for (let k = 0; p.charla && k < 20; k++) p.pasarLinea(); };

test('personajes, escudos, lugares y metas están en la calle y se llega andando', () => {
  const sitios = [...Object.entries(PERSONAJES).map(([n, p]) => [n, p.x, p.y, 2]), ...ESCUDOS.map(([x, y], k) => [`escudo ${k}`, x, y, 1.8]), ...LUGARES.map(([n, x, y]) => [n, x, y, 1]),
    ...MISIONES.flatMap(m => m.pasos.filter(p => p.tipo === 'ir').map((p, k) => [`${m.id} ${k}`, p.x, p.y, p.r * .8]))], mal = [];
  for (const [n, x, y, r] of sitios) {
    const q = { x, y }; j.empujar(q, .35); if (Math.hypot(q.x - x, q.y - y) > .3) mal.push(`${n}: dentro de un muro`);
    const i = red.cerca(x, y); j.colocar(red.x(i), red.y(i), 0); ir({ x, y }, null, r, 60); if (Math.hypot(j.x - x, j.y - y) > r) mal.push(`${n}: no se llega, queda a ${Math.hypot(j.x - x, j.y - y).toFixed(1)} m`);
  }
  assert.deepEqual(mal, []);
});

test('se cumplen los seis encargos, uno detrás de otro', t => {
  const sucesos = [], p = nueva(null, sucesos); j.colocar(-62, 31.5, 0);
  for (const m of [MISIONES[0], MISIONES[1], MISIONES[2], MISIONES[3], MISIONES[4], MISIONES[5]]) {
    const quien = PERSONAJES[m.quien]; ir(quien, p, 2.5); callar(p);
    assert.equal(p.oferta(m.quien)?.id, m.id, `${quien.nombre} debería ofrecer ${m.id}`);
    assert.equal(p.pista(foto()), `hablar con ${quien.nombre}`); assert.ok(p.accion(foto())); callar(p); assert.equal(p.mision?.m.id, m.id);
    for (let k = 0; p.mision && k < 40; k++) {
      const s = p.paso, n = p.mision.paso, sigue = () => !p.mision || p.mision.paso !== n;
      if (s.tipo === 'ir') ir(s, p, s.r * .5, 200, sigue);
      else if (s.tipo === 'foto') {
        // busca un punto de la calle desde el que el motivo queda a buena distancia
        const i = [...red.principal].filter(q => { const d = Math.hypot(red.x(q) - s.x, red.y(q) - s.y); return d > s.min + 1.5 && d < s.max - 1.5; }).sort((a, b) => Math.hypot(red.x(a) - j.x, red.y(a) - j.y) - Math.hypot(red.x(b) - j.x, red.y(b) - j.y))[0];
        assert.ok(i >= 0, `sin sitio para la foto: ${s.texto}`); ir({ x: red.x(i), y: red.y(i) }, p, .8); j.rumbo = Math.atan2(s.y - j.y, s.x - j.x) + 1;
        assert.equal(p.encuadre(foto()), 'Céntralo en el visor'); j.rumbo -= 1;
        j.cabeceo = Math.atan2(s.z + relieve.altura(s.x, s.y) - j.z - 1.65, Math.hypot(s.x - j.x, s.y - j.y)); assert.equal(p.encuadre(foto()), null); p.accion(foto()); j.cabeceo = 0;
      } else ir(p.ladron, p, .5, 6, sigue);
    }
    const usado = sucesos.filter(q => q[0] === 'gana').at(-1); assert.ok(p.hechas.has(m.id), `${m.id} no se cumple en ${j.x.toFixed(1)}, ${j.y.toFixed(1)}: ${JSON.stringify(sucesos.slice(-4))}`);
    callar(p); t.diagnostic(`${m.nombre}: ${p.dinero} € ${usado?.[1].extra ?? ''}`);
  }
  assert.ok(p.dinero >= PRECIO_COCHE); assert.ok(p.comprarCoche()); assert.ok(!p.comprarCoche());
});

test('el tiempo se agota, se puede repetir y la partida se guarda', () => {
  const p = nueva({ dinero: 40, hechas: ['llegada', 'inventada'], escudos: [0, 99] }); assert.deepEqual([...p.hechas], ['llegada']); assert.equal(p.escudos.size, 1);
  j.colocar(PERSONAJES.blas.x + 1, PERSONAJES.blas.y, 0); p.accion(foto()); callar(p);
  for (let k = 0; k < 151 / DT && p.mision; k++) p.avanzar(DT, foto());
  assert.equal(p.mision, null); assert.ok(!p.hechas.has('torreznos')); callar(p); assert.equal(p.oferta('blas').id, 'torreznos');
  assert.deepEqual(nueva(JSON.parse(JSON.stringify(p.guardable))).guardable, p.guardable);
});

test('quien se queda parado pierde la receta', () => {
  const sucesos = [], p = nueva({ hechas: ['llegada', 'torreznos', 'carterista'] }, sucesos); j.colocar(PERSONAJES.remedios.x + 1, PERSONAJES.remedios.y, 0);
  p.accion(foto()); callar(p); assert.ok(p.actores.length >= 2, 'faltan perseguidores');
  for (let k = 0; k < 60 / DT && p.mision; k++) p.avanzar(DT, foto());
  assert.equal(sucesos.find(q => q[0] === 'pierde')?.[1].motivo, 'Te han quitado la receta');
});

test('el coche gira y no atraviesa muros', () => {
  const muros = [...new Set([...j.celdas.values()].flat().map(o => o.m))], azar = azarFijo(5), lado = (a, b, c, d, x, y) => (c - a) * (y - b) - (d - b) * (x - a);
  for (const [x, y] of [[-62, 31.5], [128, -40], [-212, 55], [224, 88]]) {
    const c = new Moto(j, 'coche').colocar(x, y, 0), t = new Set(['KeyW']);
    for (let k = 0; k < 900; k++) {
      if (k % 40 === 0) { t.clear(); t.add(azar() < .8 ? 'KeyW' : 'KeyS'); const g = azar(); if (g < .4) t.add('KeyA'); else if (g < .8) t.add('KeyD'); }
      const ax = c.x, ay = c.y; c.avanzar(.05, t);
      const roto = muros.find(([a, b, d, e]) => Math.abs(a - ax) < 40 && Math.abs(b - ay) < 40 && lado(ax, ay, c.x, c.y, a, b) * lado(ax, ay, c.x, c.y, d, e) < 0 && lado(a, b, d, e, ax, ay) * lado(a, b, d, e, c.x, c.y) < 0);
      assert.ok(!roto, `atraviesa un muro en ${c.x.toFixed(1)}, ${c.y.toFixed(1)}`);
    }
  }
});
