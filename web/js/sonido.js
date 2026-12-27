// Todo el sonido se calcula en el navegador: no hay grabaciones. Las dos emisoras son melodías propias.
const NOTA = n => 440 * 2 ** ((n - 69) / 12);
export const EMISORAS = [
  { nombre: 'Radio apagada' },
  { nombre: 'Collado FM', pulso: 108, acordes: [[45, 60, 64, 67], [41, 60, 65, 69], [48, 59, 64, 67], [43, 59, 62, 67]], voz: 'sawtooth', bajo: [1, 0, 1, 1, 0, 1, 1, 0], melodia: [76, 0, 0, 74, 0, 72, 0, 0, 69, 0, 72, 0, 74, 0, 0, 0, 72, 0, 0, 69, 0, 67, 0, 69, 0, 0, 0, 0, 0, 0, 0, 0], caja: true },
  { nombre: 'Cero Grados FM', pulso: 78, acordes: [[38, 57, 60, 65], [46, 58, 62, 65], [41, 57, 60, 64], [48, 55, 60, 64]], voz: 'triangle', bajo: [1, 0, 0, 0, 1, 0, 0, 1], melodia: [0, 0, 77, 0, 76, 0, 72, 0, 0, 0, 0, 0, 69, 0, 72, 0, 0, 0, 74, 0, 72, 0, 69, 0, 67, 0, 0, 0, 0, 0, 0, 0], caja: false },
];

export class Sonido {
  constructor() { this.emisora = 1; this.volumen = 1; this.pasos = 0; }
  arrancar() { // los navegadores solo dejan sonar tras un gesto
    if (this.c) { this.c.resume(); return; }
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
    const c = this.c = new C(), g = v => { const n = c.createGain(); n.gain.value = v; return n; };
    this.salida = g(this.volumen); const comp = c.createDynamicsCompressor(); this.salida.connect(comp).connect(c.destination);
    const b = this.ruido = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = b.getChannelData(0); for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
    const viento = c.createBufferSource(), fv = c.createBiquadFilter(), gv = g(.035), lfo = c.createOscillator(), gl = g(.018); // cierzo de fondo
    viento.buffer = b; viento.loop = true; fv.type = 'bandpass'; fv.frequency.value = 380; fv.Q.value = .6; lfo.frequency.value = .11;
    viento.connect(fv).connect(gv).connect(this.salida); lfo.connect(gl).connect(gv.gain); viento.start(); lfo.start();
    this.motor = g(0); const f = this.filtro = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    this.osc = ['sawtooth', 'square'].map((t, k) => { const o = c.createOscillator(), q = g(k ? .35 : .6); o.type = t; o.connect(q).connect(f); o.start(); return o; }); f.connect(this.motor).connect(this.salida);
    this.radio = g(0); const eco = c.createDelay(1), ge = g(.28); eco.delayTime.value = .29; this.musica = g(1); this.musica.connect(this.radio); this.musica.connect(eco).connect(ge).connect(eco); ge.connect(this.radio); this.radio.connect(this.salida);
    this.sig = 0; this.n = 0;
  }
  callar(si) { if (this.c) si ? this.c.suspend() : this.c.resume(); }
  ajustarVolumen(v) { this.volumen = v; if (this.c) this.salida.gain.setTargetAtTime(v, this.c.currentTime, .05); }
  tono(f, t, dur, vol, tipo = 'triangle', a = this.salida, corte = 0) {
    const { c } = this, o = c.createOscillator(), g = c.createGain(); o.type = tipo; o.frequency.value = f;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0008, t + dur);
    if (corte) { const q = c.createBiquadFilter(); q.type = 'lowpass'; q.frequency.setValueAtTime(corte, t); q.frequency.exponentialRampToValueAtTime(corte * .3, t + dur); o.connect(q).connect(g); } else o.connect(g);
    g.connect(a); o.start(t); o.stop(t + dur + .02); return o;
  }
  golpe(t, dur, vol, frec, tipo = 'bandpass', a = this.salida) {
    const { c } = this, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.ruido; f.type = tipo; f.frequency.value = frec;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(f).connect(g).connect(a); s.start(t, Math.random()); s.stop(t + dur + .02);
  }
  efecto(cual) {
    if (!this.c) return; const t = this.c.currentTime + .01, serie = (ns, paso, dur, vol) => ns.forEach((n, k) => this.tono(NOTA(n), t + k * paso, dur, vol));
    if (cual === 'dinero') serie([84, 88], .07, .25, .14);
    if (cual === 'escudo') serie([72, 76, 79, 84], .08, .5, .16);
    if (cual === 'paso') serie([79, 84], .09, .3, .16);
    if (cual === 'gana') { serie([67, 72, 76, 79, 84, 88], .1, .7, .16); [60, 64, 67].forEach(n => this.tono(NOTA(n), t + .5, 1.4, .08, 'sawtooth', this.salida, 1800)); }
    if (cual === 'pierde') serie([64, 60, 56, 51], .16, .5, .16);
    if (cual === 'foto') { this.golpe(t, .05, .5, 3200, 'highpass'); this.golpe(t + .09, .07, .35, 2200, 'highpass'); }
    if (cual === 'golpe') { this.golpe(t, .22, .8, 220, 'lowpass'); this.tono(90, t, .2, .4, 'sine'); }
    if (cual === 'campana') [1, 2.01, 2.98, 4.1].forEach((q, k) => this.tono(311 * q, t, 3.4 / (k + 1), .1 / (k + 1), 'sine'));
    if (cual === 'voz') for (let k = 0; k < 4; k++) this.tono(170 + Math.random() * 90, t + k * .075, .07, .07, 'triangle');
  }
  sintonizar() { this.emisora = (this.emisora + 1) % EMISORAS.length; this.n = 0; if (this.c) { this.golpe(this.c.currentTime, .25, .12, 1800); this.sig = this.c.currentTime + .25; } return EMISORAS[this.emisora].nombre; }
  // se llama en cada cuadro
  cuadro(dt, { v, montado, gas, andando }) {
    const { c } = this; if (!c || c.state !== 'running') return; const t = c.currentTime, a = Math.abs(v);
    const marcha = montado === 'coche' ? [0, 5, 10, 16, 40] : [0, 4, 8.5, 13.5, 40], k = marcha.findIndex((m, i) => a < marcha[i + 1]), rev = .35 + .65 * (a - marcha[k]) / Math.min(marcha[k + 1] - marcha[k], 7) + (gas ? .06 : 0), base = montado === 'coche' ? 46 : 62;
    this.osc[0].frequency.setTargetAtTime(base * (1 + rev), t, .05); this.osc[1].frequency.setTargetAtTime(base * (1 + rev) * .502, t, .05);
    this.filtro.frequency.setTargetAtTime(260 + rev * 700 + (gas ? 500 : 0), t, .08); this.motor.gain.setTargetAtTime(montado ? .1 + (gas ? .06 : 0) : 0, t, .08);
    this.radio.gain.setTargetAtTime(montado ? .5 : 0, t, .25);
    if (!montado && andando > .2) { this.pasos += andando * dt; if (this.pasos > (andando > 5 ? 1.9 : .95)) { this.pasos = 0; this.golpe(t, .06, andando > 5 ? .16 : .09, 700 + Math.random() * 300); } }
    const e = EMISORAS[this.emisora]; if (!e.pulso || !montado) { this.sig = t + .1; return; }
    if (this.sig < t) this.sig = t + .05;
    while (this.sig < t + .2) { this.tocar(e, this.n++, this.sig); this.sig += 60 / e.pulso / 4; }
  }
  tocar(e, n, t) { // dieciseisavos: bajo, arpegio, colchón, melodía y batería
    const a = this.musica, acorde = e.acordes[Math.floor(n / 16) % e.acordes.length], p = n % 16;
    if (n % 2 === 0 && e.bajo[(p / 2) % 8]) this.tono(NOTA(acorde[0]), t, .24, .22, 'sawtooth', a, 700);
    if (e.caja ? n % 1 === 0 : p % 4 === 2) this.tono(NOTA(acorde[1 + n % 3] + 12), t, .13, .045, 'square', a, 2600);
    if (p === 0) for (const q of acorde.slice(1)) this.tono(NOTA(q), t, 60 / e.pulso * 3.9, .05, e.voz, a, 1500);
    const vuelta = Math.floor(n / 64) % 3, m = e.melodia[n % e.melodia.length]; if (m && vuelta) this.tono(NOTA(m), t, .42, .1, e.voz === 'triangle' ? 'sine' : 'triangle', a);
    if (p % 8 === 0 || (e.caja && p === 10)) { const o = this.tono(120, t, .2, .4, 'sine', a); o.frequency.exponentialRampToValueAtTime(42, t + .12); }
    if (p % 8 === 4) this.golpe(t, e.caja ? .16 : .08, e.caja ? .2 : .08, 1700, 'bandpass', a);
    if (n % 2 === 0) this.golpe(t, .03, .04, 7000, 'highpass', a);
  }
}
