// Busca fachadas abiertas: lanza rayos horizontales desde la calle y exige que nunca se vea un muro por su cara interior,
// que es lo que pasa cuando falta el de delante. Uso: node --test pruebas/huecos.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const leer = r => JSON.parse(readFileSync(new URL('../' + r, import.meta.url), 'utf8'));
const indice = leer('web/datos/indice.json'), muros = [];
for (const c of indice.sectores) for (const e of leer(`web/datos/s${c}.json`).edificios) for (const v of e.v)
  for (const [t, x1, y1, x2, y2, z0, z1] of v.m) muros.push({ rc: e.rc, x1, y1, x2, y2, z0, z1 });
const { puntos } = leer('pruebas/ruta-collado.json'), { x0, y0, paso, nx } = indice.relieve, cotas = leer('web/datos/relieve.json');
const suelo = (x, y) => cotas[Math.round((y - y0) / paso) * nx + Math.round((x - x0) / paso)] / 100;

test('no se ve ningún edificio por dentro desde la calle', t => {
  const fallos = new Map(); let rayos = 0;
  const miradores = [...puntos, [143, -56], [160, -50], [125, -45], [30, 38], [-105, 20], [200, -47]];
  for (const [x, y] of miradores) {
    const cerca = muros.filter(m => Math.hypot((m.x1 + m.x2) / 2 - x, (m.y1 + m.y2) / 2 - y) < 70);
    for (const h of [1.7, 6, 9]) for (let g = 0; g < 360; g += 1.5) {
      const a = g * Math.PI / 180 + .0037, dx = Math.cos(a), dy = Math.sin(a), z = suelo(x, y) + h; let d = 60, toca = null;
      for (const m of cerca) {
        if (z <= m.z0 || z >= m.z1) continue;
        const ex = m.x2 - m.x1, ey = m.y2 - m.y1, den = dx * ey - dy * ex; if (Math.abs(den) < 1e-9) continue;
        const s = ((m.x1 - x) * ey - (m.y1 - y) * ex) / den, u = ((m.x1 - x) * dy - (m.y1 - y) * dx) / den;
        if (s > .05 && s < d && u >= 0 && u <= 1) { d = s; toca = [m, den]; }
      }
      rayos++;
      if (toca && toca[1] > 0) { const k = toca[0].rc.slice(0, 7); fallos.set(k, [(fallos.get(k)?.[0] ?? 0) + 1, (x + dx * d).toFixed(1), (y + dy * d).toFixed(1), h]); }
    }
  }
  t.diagnostic(`${rayos} rayos, ${[...fallos.values()].reduce((a, b) => a + b[0], 0)} ven un interior`);
  for (const [k, v] of [...fallos].sort((a, b) => b[1][0] - a[1][0]).slice(0, 12)) t.diagnostic(`${k}: ${v}`);
  assert.ok([...fallos.values()].reduce((a, b) => a + b[0], 0) / rayos < .001, 'hay fachadas abiertas');
});
