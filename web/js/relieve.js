// Altura del suelo en cualquier punto (x = este, y = norte, en metros desde el origen).
export class Relieve {
  constructor(datos, { x0, y0, paso, nx, ny }) {
    Object.assign(this, { z: Int16Array.from(datos), x0, y0, paso, nx, ny });
  }
  // Suelo que se pisa: el terreno o, si lo hay, el andén y las escaleras que van encima.
  piso(x, y) {
    let h = this.altura(x, y);
    for (const { o, u, s, d, z } of this.pisos ?? []) {
      const px = x - o[0], py = y - o[1], a = px * u[0] + py * u[1], b = px * u[1] - py * u[0];
      if (a >= s[0] && a <= s[1] && b >= d[0] && b <= d[1]) h = Math.max(h, z[0] + (z[1] - z[0]) * (b - d[0]) / (d[1] - d[0]));
    }
    for (const [cx, cy, r, z] of this.discos ?? []) if (Math.hypot(x - cx, y - cy) < r) h = Math.max(h, z);
    return h;
  }
  altura(x, y) {
    const c = Math.min(Math.max((x - this.x0) / this.paso, 0), this.nx - 1.001);
    const f = Math.min(Math.max((y - this.y0) / this.paso, 0), this.ny - 1.001);
    const i = f | 0, j = c | 0, a = f - i, b = c - j, k = i * this.nx + j, z = this.z;
    return ((z[k] * (1 - b) + z[k + 1] * b) * (1 - a) + (z[k + this.nx] * (1 - b) + z[k + this.nx + 1] * b) * a) / 100;
  }
}
