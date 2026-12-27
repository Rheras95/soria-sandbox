// Minimapa y plano grande: el mismo dibujo, hecho una vez, con lo que se mueve encima.
import { ESCUDOS, LUGARES, PERSONAJES } from './misiones.js';

const TAU = Math.PI * 2, C = { calle: '#22365a', suelo: { finca: '#1b2b48', hierba: '#2f5a4c', asfalto: '#2b4470', adoquin: '#294068' }, casa: '#4a6492', borde: '#6f8bbb', ruta: '#ffb454', meta: '#ff7a59', yo: '#fff6e6', gente: '#8fd3c8', malo: '#ff4d5e', escudo: '#e8c35a' };

export class Mapa {
  constructor({ edificios, suelo }, paseo, esc) {
    const [x0, y0, x1, y1] = paseo, m = 60, c = this.lienzo = document.createElement('canvas');
    Object.assign(this, { esc, x0: x0 - m, y1: y1 + m, ancho: x1 - x0 + 2 * m, alto: y1 - y0 + 2 * m });
    c.width = this.ancho * esc; c.height = this.alto * esc;
    const g = c.getContext('2d'), traza = p => { g.beginPath(); for (const a of p) { for (let k = 0; k < a.length; k += 2) g[k ? 'lineTo' : 'moveTo']((a[k] - this.x0) * esc, (this.y1 - a[k + 1]) * esc); g.closePath(); } };
    g.fillStyle = C.calle; g.fillRect(0, 0, c.width, c.height);
    for (const k of ['asfalto', 'adoquin', 'finca', 'hierba']) for (const p of suelo[k] ?? []) { traza(p); g.fillStyle = C.suelo[k]; g.fill('evenodd'); }
    g.lineWidth = 1.2; g.strokeStyle = C.borde; g.fillStyle = C.casa; for (const p of edificios) { traza(p); g.fill('evenodd'); g.stroke(); }
  }
  // Dibuja en g con el origen ya puesto; z = píxeles por metro, P = de metros a píxeles, giro = lo girado que está el plano.
  capas(g, P, partida, gente, k) {
    const punto = (x, y, r, color, borde = '#0c1526') => { const [a, b] = P(x, y); g.beginPath(); g.arc(a, b, r * k, 0, TAU); g.fillStyle = color; g.fill(); g.lineWidth = 1.5 * k; g.strokeStyle = borde; g.stroke(); };
    if (partida.camino) { g.beginPath(); partida.camino.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](...P(x, y))); g.lineWidth = 3.5 * k; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = C.ruta; g.stroke(); }
    if (gente) for (const p of gente) { const [a, b] = P(p.x, p.y); g.fillStyle = C.gente; g.fillRect(a - 1.2 * k, b - 1.2 * k, 2.4 * k, 2.4 * k); }
    if (!partida.mision) for (const [id, p] of Object.entries(PERSONAJES)) {
      const m = partida.oferta(id); if (!m) continue; const nueva = !partida.hechas.has(m.id);
      punto(p.x, p.y, nueva ? 7 : 5, nueva ? C.ruta : '#a9b6cf'); const [a, b] = P(p.x, p.y); g.fillStyle = '#0c1526'; g.font = `700 ${(nueva ? 10 : 7) * k}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.nombre.replace('Cabo ', '')[0], a, b + .5 * k);
    }
    for (const a of partida.actores) punto(a.x, a.y, 4.5, C.malo);
    const o = partida.paso; if (o && o.tipo !== 'perseguir') { punto(o.x, o.y, 6.5, C.meta, '#fff6e6'); }
  }
  flecha(g, x, y, giro, k) { g.save(); g.translate(x, y); g.rotate(giro); g.beginPath(); g.moveTo(0, -9 * k); g.lineTo(6.5 * k, 7 * k); g.lineTo(0, 3.5 * k); g.lineTo(-6.5 * k, 7 * k); g.closePath(); g.fillStyle = C.yo; g.strokeStyle = '#0c1526'; g.lineWidth = 2 * k; g.stroke(); g.fill(); g.restore(); }
  mini(canvas, j, rumbo, partida, gente, metros) {
    const g = canvas.getContext('2d'), L = canvas.width, R = L / 2, z = R / metros, k = L / 200, a = rumbo - Math.PI / 2, s = Math.sin(a), c = Math.cos(a);
    const P = (x, y) => { const dx = (x - j.x) * z, dy = -(y - j.y) * z; return [R + dx * c - dy * s, R * 1.12 + dx * s + dy * c]; };
    g.clearRect(0, 0, L, L); g.save(); g.beginPath(); g.arc(R, R, R, 0, TAU); g.clip(); g.fillStyle = '#101b30'; g.fillRect(0, 0, L, L);
    g.save(); g.translate(R, R * 1.12); g.rotate(a); g.scale(z / this.esc, z / this.esc); g.drawImage(this.lienzo, -(j.x - this.x0) * this.esc, -(this.y1 - j.y) * this.esc); g.restore();
    this.capas(g, P, partida, gente, k); g.restore();
    const o = partida.objetivo; // si la meta queda fuera, se marca en el borde
    if (o) { const [x, y] = P(o.x, o.y), d = Math.hypot(x - R, y - R); if (d > R - 9 * k) { g.beginPath(); g.arc(R + (x - R) / d * (R - 9 * k), R + (y - R) / d * (R - 9 * k), 6 * k, 0, TAU); g.fillStyle = partida.paso ? C.meta : C.ruta; g.fill(); g.strokeStyle = '#fff6e6'; g.lineWidth = 1.5 * k; g.stroke(); } }
    const nx = R - s * -(R - 11 * k), ny = R - c * (R - 11 * k); g.beginPath(); g.arc(nx, ny, 9 * k, 0, TAU); g.fillStyle = '#0c1526'; g.fill(); g.fillStyle = '#fff6e6'; g.font = `700 ${11 * k}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('N', nx, ny + .5 * k);
    this.flecha(g, R, R * 1.12, 0, k);
  }
  grande(canvas, j, rumbo, partida) {
    const caja = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio, 2), W = canvas.width = Math.round(caja.width * dpr), H = canvas.height = Math.round(caja.height * dpr), g = canvas.getContext('2d');
    const z = Math.min(W / this.ancho, H / this.alto), ox = (W - this.ancho * z) / 2, oy = (H - this.alto * z) / 2, P = (x, y) => [ox + (x - this.x0) * z, oy + (this.y1 - y) * z], k = Math.max(dpr * .8, W / 1100);
    g.fillStyle = '#101b30'; g.fillRect(0, 0, W, H); g.drawImage(this.lienzo, ox, oy, this.ancho * z, this.alto * z);
    ESCUDOS.forEach(([x, y], i) => { if (!partida.escudos.has(i)) return; const [a, b] = P(x, y); g.fillStyle = C.escudo; g.fillRect(a - 3 * k, b - 3 * k, 6 * k, 6 * k); }); // solo los encontrados
    g.font = `600 ${11 * k}px "Segoe UI", system-ui, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    this.sitios = LUGARES.map(([n, x, y]) => { const [a, b] = P(x, y); g.beginPath(); g.arc(a, b, 3 * k, 0, TAU); g.fillStyle = '#fff6e6'; g.fill(); if (W / dpr > 520) { g.lineWidth = 4 * k; g.strokeStyle = 'rgb(12 21 38 / .8)'; const t = n.split(',')[0]; g.strokeText(t, a, b - 11 * k); g.fillText(t, a, b - 11 * k); } return [a / dpr, b / dpr]; });
    this.capas(g, P, partida, null, k); this.flecha(g, ...P(j.x, j.y), Math.PI / 2 - rumbo, k * 1.2);
  }
}
