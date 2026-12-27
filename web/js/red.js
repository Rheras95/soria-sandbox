// Red de calles por la que anda la gente y se calculan los caminos (sale de datos/plano.json).
export class Red {
  constructor({ n, v }) { this.n = n; this.v = v; this.total = v.length; }
  x(i) { return this.n[i * 2]; }
  y(i) { return this.n[i * 2 + 1]; }
  largo(i, j) { return Math.hypot(this.x(i) - this.x(j), this.y(i) - this.y(j)); }
  // Solo cuentan los nudos unidos al resto: los trozos sueltos no llevan a ningún sitio.
  get principal() {
    if (this._principal) return this._principal;
    let mejor = null; const vistos = new Uint8Array(this.total);
    for (let i = 0; i < this.total; i++) {
      if (vistos[i]) continue;
      const g = new Set([i]), pila = [i]; vistos[i] = 1;
      while (pila.length) for (const j of this.v[pila.pop()]) if (!vistos[j]) { vistos[j] = 1; g.add(j); pila.push(j); }
      if (!mejor || g.size > mejor.size) mejor = g;
    }
    return this._principal = mejor;
  }
  cerca(x, y) {
    let m = -1, d = Infinity;
    for (const i of this.principal) { const q = (this.x(i) - x) ** 2 + (this.y(i) - y) ** 2; if (q < d) { d = q; m = i; } }
    return m;
  }
  // Distancias desde un nudo a todos los demás y por dónde se vuelve a él.
  arbol(desde) {
    const dist = new Float64Array(this.total).fill(Infinity), previo = new Int32Array(this.total).fill(-1), cola = [[0, desde]];
    dist[desde] = 0;
    while (cola.length) {
      const [d, i] = cola[0], ultimo = cola.pop();
      if (cola.length) { // montículo binario: baja el último a su sitio
        let k = 0;
        for (;;) {
          let h = 2 * k + 1; if (h >= cola.length) break;
          if (h + 1 < cola.length && cola[h + 1][0] < cola[h][0]) h++;
          if (cola[h][0] >= ultimo[0]) break;
          cola[k] = cola[h]; k = h;
        }
        cola[k] = ultimo;
      }
      if (d > dist[i]) continue;
      for (const j of this.v[i]) {
        const nd = d + this.largo(i, j);
        if (nd >= dist[j]) continue;
        dist[j] = nd; previo[j] = i;
        let k = cola.length; cola.push(null);
        while (k > 0) { const p = (k - 1) >> 1; if (cola[p][0] <= nd) break; cola[k] = cola[p]; k = p; }
        cola[k] = [nd, j];
      }
    }
    return { desde, dist, previo };
  }
  // Camino desde la raíz del árbol hasta un punto, como lista de [x, y].
  camino(arbol, x, y) {
    let i = this.cerca(x, y); const p = [[x, y]];
    if (arbol.dist[i] === Infinity) return p;
    for (; i >= 0; i = arbol.previo[i]) p.push([this.x(i), this.y(i)]);
    return p.reverse();
  }
}
