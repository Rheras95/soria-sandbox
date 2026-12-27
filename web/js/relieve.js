// Altura del suelo en cualquier punto (x = este, y = norte, en metros desde el origen).
export class Relieve {
  constructor(datos, { x0, y0, paso, nx, ny }) {
    Object.assign(this, { z: new Int16Array(datos), x0, y0, paso, nx, ny });
  }
  altura(x, y) {
    const c = Math.min(Math.max((x - this.x0) / this.paso, 0), this.nx - 1.001);
    const f = Math.min(Math.max((y - this.y0) / this.paso, 0), this.ny - 1.001);
    const i = f | 0, j = c | 0, a = f - i, b = c - j, k = i * this.nx + j, z = this.z;
    return ((z[k] * (1 - b) + z[k + 1] * b) * (1 - a) + (z[k + this.nx] * (1 - b) + z[k + this.nx + 1] * b) * a) / 100;
  }
}
