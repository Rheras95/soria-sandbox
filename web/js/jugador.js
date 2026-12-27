const RADIO = .35, OJOS = 1.65, ANDAR = 3, CORRER = 8, CELDA = 8;

export class Jugador {
  constructor(relieve, paseo) {
    Object.assign(this, { relieve, paseo, celdas: new Map(), teclas: new Set(), vz: 0, rumbo: 0, cabeceo: 0, palanca: { a: 0, l: 0 } });
  }
  colocar(x, y, rumbo) {
    Object.assign(this, { x, y, rumbo, cabeceo: 0, vz: 0, z: this.relieve.piso(x, y) });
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
  chocar() { return this.empujar(this, RADIO); }
  // Saca de los muros a p, un círculo de radio dado. Devuelve si ha tocado algo.
  empujar(p, radio) {
    let toca = false;
    for (let vuelta = 0; vuelta < 3; vuelta++) {
      const ci = Math.floor(p.x / CELDA), cj = Math.floor(p.y / CELDA);
      for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++)
        for (const { m: [x1, y1, x2, y2] } of this.celdas.get(i + ',' + j) ?? []) {
          const dx = x2 - x1, dy = y2 - y1;
          const t = Math.min(1, Math.max(0, ((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy)));
          const ex = p.x - x1 - dx * t, ey = p.y - y1 - dy * t, d = Math.hypot(ex, ey);
          if (d < radio && d > 1e-6) { p.x += ex / d * (radio - d); p.y += ey / d * (radio - d); toca = true; }
        }
    }
    return toca;
  }
  mirar(dx, dy) {
    this.rumbo -= dx * .0023;
    this.cabeceo = Math.max(-1.45, Math.min(1.45, this.cabeceo - dy * .0023));
  }
  avanzar(dt) {
    const t = this.teclas, si = (...k) => k.some(c => t.has(c)) ? 1 : 0;
    let a = si('KeyW', 'ArrowUp') - si('KeyS', 'ArrowDown'), l = si('KeyD', 'ArrowRight') - si('KeyA', 'ArrowLeft');
    a += this.palanca.a; l += this.palanca.l;
    const largo = Math.max(1, Math.hypot(a, l));
    if (Math.hypot(a, l) > .08) {
      const v = (si('ShiftLeft', 'ShiftRight') !== +!!this.siempreCorre ? CORRER : ANDAR) * dt / largo;
      const c = Math.cos(this.rumbo), s = Math.sin(this.rumbo);
      const mx = (c * a + s * l) * v, my = (s * a - c * l) * v;
      const pasos = Math.ceil(Math.hypot(mx, my) / .15); // pasos cortos: no se atraviesan muros
      for (let k = 0; k < pasos; k++) { this.x += mx / pasos; this.y += my / pasos; this.chocar(); }
      const [x0, y0, x1, y1] = this.paseo;
      this.x = Math.min(x1, Math.max(x0, this.x)); this.y = Math.min(y1, Math.max(y0, this.y));
    }
    const suelo = this.relieve.piso(this.x, this.y), pisa = this.z <= suelo + .02;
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

const PUNTA = 19, MARCHA_ATRAS = -2.5; // m/s: unos 68 km/h
export class Moto {
  constructor(jugador) { Object.assign(this, { jugador, v: 0, giro: 0, inclina: 0, cabeceo: 0 }); }
  colocar(x, y, rumbo) { Object.assign(this, { x, y, rumbo, v: 0, giro: 0, inclina: 0 }); this.jugador.empujar(this, .5); this.z = this.jugador.relieve.piso(this.x, this.y); return this; }
  avanzar(dt, t) {
    const si = (...k) => k.some(c => t.has(c)) ? 1 : 0, gas = si('KeyW', 'ArrowUp') || Math.max(0, this.jugador.palanca.a - .12), freno = si('KeyS', 'ArrowDown') || this.jugador.palanca.a < -.35, p = this.jugador.palanca, lado = si('KeyA', 'ArrowLeft') - si('KeyD', 'ArrowRight') - p.l;
    if (gas) this.v += (this.v < 0 ? 12 : 7.5 * gas * (1 - this.v / PUNTA)) * dt;
    else if (freno) this.v = this.v > .2 ? Math.max(0, this.v - 13 * dt) : Math.max(MARCHA_ATRAS, this.v - 3 * dt);
    else this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), (.9 + Math.abs(this.v) * .12) * dt);
    if (si('Space')) this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), 18 * dt);
    this.giro += (lado - this.giro) * Math.min(1, dt * 7);
    const a = Math.abs(this.v);
    this.rumbo += this.giro * Math.min(a / 3, 1) * 2.1 / (1 + a * .07) * Math.sign(this.v) * dt;
    this.inclina += (-this.giro * Math.min(a / 14, 1) * .42 - this.inclina) * Math.min(1, dt * 6);
    const d = this.v * dt, n = Math.max(1, Math.ceil(Math.abs(d) / .15)), x0 = this.x, y0 = this.y, [px0, py0, px1, py1] = this.jugador.paseo;
    for (let k = 0; k < n; k++) {
      this.x += Math.cos(this.rumbo) * d / n; this.y += Math.sin(this.rumbo) * d / n;
      this.jugador.empujar(this, .5);
    }
    this.x = Math.min(px1, Math.max(px0, this.x)); this.y = Math.min(py1, Math.max(py0, this.y));
    // al rozar un muro se pierde la velocidad que el muro se ha comido
    const real = ((this.x - x0) * Math.cos(this.rumbo) + (this.y - y0) * Math.sin(this.rumbo)) / (dt || 1);
    if (Math.abs(real) < a - .3) this.v = real;
    const s = q => this.jugador.relieve.piso(this.x + Math.cos(this.rumbo) * q, this.y + Math.sin(this.rumbo) * q), z = this.jugador.relieve.piso(this.x, this.y);
    this.z += (z - this.z) * Math.min(1, dt * 14);
    this.cabeceo += (Math.atan2(s(.7) - s(-.7), 1.4) - this.cabeceo) * Math.min(1, dt * 10);
  }
}
