const RADIO = .35, OJOS = 1.65, ANDAR = 3, CORRER = 8, CELDA = 8;

export class Jugador {
  constructor(relieve, paseo) {
    Object.assign(this, { relieve, paseo, celdas: new Map(), teclas: new Set(), vz: 0, rumbo: 0, cabeceo: 0 });
  }
  colocar(x, y, rumbo) {
    Object.assign(this, { x, y, rumbo, cabeceo: 0, vz: 0, z: this.relieve.altura(x, y) });
  }
  // los muros se reparten en celdas para mirar solo los cercanos
  anadirMuros(clave, muros) {
    for (const m of muros) {
      for (let i = Math.floor(Math.min(m[0], m[2]) / CELDA); i <= Math.floor(Math.max(m[0], m[2]) / CELDA); i++)
        for (let j = Math.floor(Math.min(m[1], m[3]) / CELDA); j <= Math.floor(Math.max(m[1], m[3]) / CELDA); j++) {
          const k = i + ',' + j;
          if (!this.celdas.has(k)) this.celdas.set(k, []);
          this.celdas.get(k).push({ clave, m });
        }
    }
  }
  quitarMuros(clave) {
    for (const [k, v] of this.celdas) {
      const queda = v.filter(o => o.clave !== clave);
      if (queda.length) this.celdas.set(k, queda); else this.celdas.delete(k);
    }
  }
  chocar() {
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const ci = Math.floor(this.x / CELDA), cj = Math.floor(this.y / CELDA);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
        for (const { m: [x1, y1, x2, y2] } of this.celdas.get(i + ',' + j) ?? []) {
          const dx = x2 - x1, dy = y2 - y1;
          const t = Math.min(1, Math.max(0, ((this.x - x1) * dx + (this.y - y1) * dy) / (dx * dx + dy * dy)));
          const ex = this.x - x1 - dx * t, ey = this.y - y1 - dy * t, d = Math.hypot(ex, ey);
          if (d < RADIO && d > 1e-6) { this.x += ex / d * (RADIO - d); this.y += ey / d * (RADIO - d); }
        }
    }
  }
  mirar(dx, dy) {
    this.rumbo -= dx * .0023;
    this.cabeceo = Math.max(-1.45, Math.min(1.45, this.cabeceo - dy * .0023));
  }
  avanzar(dt) {
    const t = this.teclas, si = (...k) => k.some(c => t.has(c)) ? 1 : 0;
    let a = si('KeyW', 'ArrowUp') - si('KeyS', 'ArrowDown'), l = si('KeyD', 'ArrowRight') - si('KeyA', 'ArrowLeft');
    const largo = Math.hypot(a, l);
    if (largo) {
      const v = (si('ShiftLeft', 'ShiftRight') ? CORRER : ANDAR) * dt / largo;
      const c = Math.cos(this.rumbo), s = Math.sin(this.rumbo);
      const mx = (c * a + s * l) * v, my = (s * a - c * l) * v;
      const pasos = Math.ceil(Math.hypot(mx, my) / .15); // pasos cortos: no se atraviesan muros
      for (let k = 0; k < pasos; k++) { this.x += mx / pasos; this.y += my / pasos; this.chocar(); }
      const [x0, y0, x1, y1] = this.paseo;
      this.x = Math.min(x1, Math.max(x0, this.x)); this.y = Math.min(y1, Math.max(y0, this.y));
    }
    const suelo = this.relieve.altura(this.x, this.y), pisa = this.z <= suelo + .02;
    if (pisa && this.vz <= 0) { this.vz = si('Space') ? 4.6 : 0; this.z = suelo; }
    if (this.vz || !pisa) { this.vz -= 12 * dt; this.z = Math.max(suelo, this.z + this.vz * dt); }
    // bajando una cuesta se sigue el suelo en vez de caer a saltitos
    if (this.vz <= 0 && this.z - suelo < .25) { this.z = suelo; this.vz = 0; }
  }
  aplicar(camara) {
    camara.position.set(this.x, this.z + OJOS, -this.y);
    camara.rotation.set(this.cabeceo, this.rumbo - Math.PI / 2, 0, 'YXZ');
  }
}
