// Vuelca la geometría del juego a datos/crudo/blender.json para el render. Uso: node herramientas/exportar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const raiz = new URL('../', import.meta.url);
registerHooks({ resolve: (n, c, sig) => n === 'three' ? { url: new URL('web/lib/three.module.js', raiz).href, format: 'module', shortCircuit: true } : sig(n, c) });
const { geometriaSector } = await import('../web/js/sector.js');
const { BALCON, FAROL } = await import('../web/js/piezas.js');
const { Relieve } = await import('../web/js/relieve.js');
const leer = r => JSON.parse(readFileSync(new URL('web/datos/' + r, raiz), 'utf8'));
const cm = v => Math.round(v * 1000) / 1000;

const indice = leer('indice.json'), bin = readFileSync(new URL('web/datos/relieve.bin', raiz));
const relieve = new Relieve(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), indice.relieve);
const sal = { indice, mallas: {}, balcones: [], faroles: [], arboles: [], suelo: {} };
for (const clave of indice.sectores) {
  const datos = leer(`s${clave}.json`), { mallas, balcones, faroles, arboles } = geometriaSector(datos, indice, relieve, clave);
  for (const [k, m] of Object.entries(mallas)) {
    const d = sal.mallas[k] ??= { p: [], c: [], u: [], s: [], i: [] }, b = d.p.length / 3;
    for (const x of ['p', 'c', 'u', 's']) for (const v of m[x]) d[x].push(cm(v));
    for (const i of m.i) d.i.push(i + b);
  }
  for (const b of balcones) sal.balcones.push(b.map(cm));
  for (const b of faroles) sal.faroles.push(b.map(cm));
  sal.arboles.push(...arboles);
  for (const [k, v] of Object.entries(datos.suelo)) (sal.suelo[k] ??= []).push(...v);
}
for (const [k, g] of [['barandilla', BALCON], ['farol', FAROL]]) sal[k] = { p: [...g.attributes.position.array].map(cm), i: [...g.index.array] };
writeFileSync(new URL('datos/crudo/blender.json', raiz), JSON.stringify(sal));
console.log(Object.entries(sal.mallas).map(([k, m]) => `${k}: ${m.i.length / 3}`).join(', '), '| balcones', sal.balcones.length);
