// Vuelca la geometría del juego a datos/crudo/blender.json para el render. Uso: node herramientas/exportar.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

const raiz = new URL('../', import.meta.url);
registerHooks({ resolve: (n, c, sig) => n === 'three' ? { url: new URL('web/lib/three.module.js', raiz).href, format: 'module', shortCircuit: true } : sig(n, c) });
const { geometriaSector, BALCON } = await import('../web/js/sector.js');
const leer = r => JSON.parse(readFileSync(new URL('web/datos/' + r, raiz), 'utf8'));
const cm = v => Math.round(v * 1000) / 1000;

const indice = leer('indice.json'), sal = { indice, mallas: {}, balcones: [], arboles: [], suelo: {} };
for (const clave of indice.sectores) {
  const datos = leer(`s${clave}.json`), { mallas, balcones } = geometriaSector(datos, indice);
  for (const [k, m] of Object.entries(mallas)) {
    const d = sal.mallas[k] ??= { p: [], c: [], u: [], i: [] }, b = d.p.length / 3;
    for (const x of ['p', 'c', 'u']) for (const v of m[x]) d[x].push(cm(v));
    for (const i of m.i) d.i.push(i + b);
  }
  for (const b of balcones) sal.balcones.push(b.map(cm));
  sal.arboles.push(...datos.arboles);
  for (const [k, v] of Object.entries(datos.suelo)) (sal.suelo[k] ??= []).push(...v);
}
sal.barandilla = { p: [...BALCON.attributes.position.array].map(cm), i: [...BALCON.index.array] };
writeFileSync(new URL('datos/crudo/blender.json', raiz), JSON.stringify(sal));
console.log(Object.entries(sal.mallas).map(([k, m]) => `${k}: ${m.i.length / 3}`).join(', '), '| balcones', sal.balcones.length);
