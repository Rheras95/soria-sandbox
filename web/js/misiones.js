// Reglas del juego: encargos, dinero, escudos y perseguidores. Sin dibujo ni pantalla, para poder probarlo con node.
// Los personajes y sus historias son inventados.

export const PRECIO_COCHE = 250, MULTA = 10;
export const PERSONAJES = {
  remedios: { nombre: 'Remedios', x: 20, y: 36, rumbo: -.6, ropa: ['7a2f3a', '33302e', 'b9b4ac', 'd7a98a'] },
  blas: { nombre: 'Blas', x: 126, y: -42, rumbo: 2.8, ropa: ['d08a2a', '2f3b4c', '2a211c', 'c9977a'] },
  elvira: { nombre: 'Elvira', x: -30, y: 28.6, rumbo: 2.4, ropa: ['2f6f73', '3a3340', '6b3a22', 'dbb094'] },
  frias: { nombre: 'Cabo Frías', x: -214, y: 45, rumbo: -1, ropa: ['24365c', '1c2436', '3b2d25', 'cf9f80'] },
  tino: { nombre: 'Tino', x: -98, y: 14, rumbo: 1.2, ropa: ['3f5a37', '2b2b2e', '1f1a18', 'b98668'] },
};

export const MISIONES = [
  {
    id: 'llegada', nombre: 'Recién llegado', quien: 'remedios', premio: 40,
    dialogo: ['Tú eres quien viene buscando trabajo, ¿no? Remedios, para servirte. Llevo una casa de comidas.', 'Aquí el único vicio es el torrezno. Y de eso me encargo yo.', 'Baja a la Plaza Mayor y mira la Fuente de los Leones. Luego cruza el Arco del Cuerno, que así aprendes el barrio.'],
    pasos: [
      { tipo: 'ir', x: 137, y: -43, r: 6, texto: 'Baja a la Fuente de los Leones' },
      { tipo: 'ir', x: 151.6, y: -23, r: 3, texto: 'Cruza el Arco del Cuerno' },
      { tipo: 'ir', x: 126, y: -42, r: 5, texto: 'Preséntate a Blas en la Plaza Mayor' },
    ],
    fin: ['Blas: Si te manda Remedios, eres de los nuestros. Cuando quieras repartir, aquí estoy.'],
  },
  {
    id: 'torreznos', nombre: 'Torreznos calientes', quien: 'blas', premio: 120, tras: 'llegada', tiempo: 150, vehiculo: true, repite: 30,
    dialogo: ['Cuatro raciones recién hechas y cuatro clientes con hambre.', 'El torrezno frío no se perdona. Tienes dos minutos y medio: saca la moto y vuela.'],
    pasos: [
      { tipo: 'ir', x: -103, y: 22, r: 6, texto: 'Primera ración: plaza de San Esteban' },
      { tipo: 'ir', x: -212, y: 52, r: 6, texto: 'Segunda ración: plaza de Ramón Benito Aceña' },
      { tipo: 'ir', x: -281, y: 66, r: 6, texto: 'Tercera ración: calle Ferial' },
      { tipo: 'ir', x: 22, y: 60, r: 6, texto: 'Última ración: calle Estudios' },
    ],
    fin: ['Blas: ¡Aún crujían! Quédate la propina.'], fallo: 'Blas: Fríos y blandos. Eso ya no es un torrezno, es una suela. Vuelve a intentarlo.',
  },
  {
    id: 'postales', nombre: 'Postales de Soria', quien: 'elvira', premio: 100, tras: 'llegada',
    dialogo: ['¿Tienes buen ojo? Me han encargado cuatro postales y no doy abasto.', 'Acércate a cada sitio, encuádralo bien en el centro y dispara. A pie, que en moto salen movidas.'],
    pasos: [
      { tipo: 'foto', x: 28.6, y: 27.3, z: .6, min: 6, max: 24, texto: 'Fotografía la Tarta, el monumento a los Doce Linajes' },
      { tipo: 'foto', x: 143, y: -45, z: 2, min: 6, max: 28, texto: 'Fotografía la Fuente de los Leones' },
      { tipo: 'foto', x: 149, y: -72, z: 8, min: 14, max: 48, texto: 'Fotografía el Ayuntamiento' },
      { tipo: 'foto', x: 146, y: -38, z: 7, min: 10, max: 40, texto: 'Fotografía la Casa del Común, sobre el Arco del Cuerno' },
    ],
    fin: ['Elvira: ¡Qué luz! Estas se venden solas.'],
  },
  {
    id: 'carterista', nombre: 'El carterista del Collado', quien: 'frias', premio: 150, tras: 'torreznos', tiempo: 110, repite: 30, pie: true,
    dialogo: ['¡Tú, que tienes piernas! Acaban de robarle la cartera a un señor.', 'Va de rojo y corre como un galgo, pero se cansa. A pie, que por las callejas la moto estorba.'],
    pasos: [{ tipo: 'perseguir', x: -160, y: 32, v: 6.3, texto: 'Alcanza al carterista' }],
    fin: ['Cabo Frías: Buen trabajo. La cartera, a su dueño, y esto para ti.'], fallo: 'Cabo Frías: Se nos ha ido. Ya asomará otra vez.',
  },
  {
    id: 'carrera', nombre: 'Vuelta al Collado', quien: 'tino', premio: 110, tras: 'torreznos', tiempo: 130, vehiculo: true, repite: 30, medallas: [72, 92],
    dialogo: ['Moto, coche, me da igual: aquí manda el reloj. Una vuelta por el centro y vuelves a mi esquina.', 'Oro en 72 segundos, plata en 92. Empieza a contar cuando pases el primer aro.'],
    pasos: [
      { tipo: 'ir', x: -88, y: 32.9, r: 6, texto: 'Ve a la salida', espera: true },
      { tipo: 'ir', x: 18, y: 14, r: 6, texto: 'Sigue los aros' }, { tipo: 'ir', x: 80, y: -16, r: 6, texto: 'Sigue los aros' },
      { tipo: 'ir', x: 170, y: -45, r: 6, texto: 'Sigue los aros' }, { tipo: 'ir', x: 261, y: -34, r: 6, texto: 'Sigue los aros' },
      { tipo: 'ir', x: 266, y: 24, r: 6, texto: 'Sigue los aros' }, { tipo: 'ir', x: 146, y: 10.5, r: 6, texto: 'Sigue los aros' },
      { tipo: 'ir', x: 30, y: 17, r: 6, texto: 'Sigue los aros' }, { tipo: 'ir', x: -88, y: 32.9, r: 6, texto: '¡A la meta!' },
    ],
    fin: ['Tino: Ese motor canta. Y tú también.'], fallo: 'Tino: Te ha adelantado hasta el reloj de la Audiencia. Otra vez.',
  },
  {
    id: 'receta', nombre: 'La receta', quien: 'remedios', premio: 300, tras: 'carterista', tiempo: 170, pie: true, noche: true,
    dialogo: ['Ha llegado el momento. Esta es la receta del torrezno perfecto, la de mi abuela. No hay copia.', 'Unos forasteros la quieren y te van a seguir. No dejes que te toquen.', 'Da el rodeo por Zapatería y la calle Real, baja a Doña Urraca y termina en lo alto de la escalinata del Ayuntamiento. ¡Corre!'],
    pasos: [
      { tipo: 'ir', x: 262, y: 26, r: 6, texto: 'Huye por Zapatería hasta la calle Real', acoso: 3 },
      { tipo: 'ir', x: 224, y: -43, r: 6, texto: 'Baja a la torre de Doña Urraca', acoso: 3 },
      { tipo: 'ir', x: 148.7, y: -70.6, r: 3.5, texto: 'Sube la escalinata del Ayuntamiento', acoso: 3 },
    ],
    fin: ['Remedios: La receta está a salvo y la ciudad también.', 'Desde hoy eres de Soria. Y aquí eso no se dice a la ligera.'], fallo: 'Remedios: ¡Que te la quitan! Menos mal que era la lista de la compra. Ven y lo repetimos.',
  },
];

export const ESCUDOS = [[-325, 113], [-281, 88], [-131, 72], [-20, 84], [37, 133], [224, 77], [296, 0], [170.5, -118], [-122, -40], [-164, -90], [-77, -112], [151, -29]];
export const LUGARES = [
  ['El Collado', -62, 31.5, -.14], ['La Tarta, plaza de San Blas', 21, 38, -.9], ['Plaza Mayor', 128, -36, -.6], ['Torre de Doña Urraca', 206, -42.5, -.35],
  ['Plaza de San Esteban', -101, 8, -1.8], ['San Juan de Rabanera', -58, -62, -.6], ['Plaza de Ramón Benito Aceña', -212, 60, -1.7],
  ['Entrada a la Dehesa', -284, 28, 2.9], ['Plaza de Ramón Ayllón', 224, 88, 2.6], ['Calle Real', 270, 27, .3],
];

const giro = a => Math.atan2(Math.sin(a), Math.cos(a));

export class Partida {
  // empujar(p, radio): saca a p de los muros. avisar(que, dato): lo que la pantalla y el sonido deben contar.
  constructor({ red, empujar = () => {}, avisar = () => {}, guardado = null, azar = Math.random }) {
    Object.assign(this, { red, empujar, avisar, azar, dinero: 0, hechas: new Set(), escudos: new Set(), record: null, coche: false, mision: null, charla: null, actores: [], camino: null, repaso: 0, arbol: null });
    if (guardado) {
      this.dinero = Math.max(0, Number(guardado.dinero) || 0); this.record = Number(guardado.record) || null; this.coche = !!guardado.coche;
      for (const id of guardado.hechas ?? []) if (MISIONES.some(m => m.id === id)) this.hechas.add(id);
      for (const k of guardado.escudos ?? []) if (ESCUDOS[k]) this.escudos.add(k);
    }
  }
  get guardable() { return { dinero: this.dinero, hechas: [...this.hechas], escudos: [...this.escudos], record: this.record, coche: this.coche }; }
  cobrar(q, motivo) { this.dinero = Math.max(0, this.dinero + q); this.avisar('dinero', { q, motivo }); this.avisar('guardar'); }
  abierta(m) { return !m.tras || this.hechas.has(m.tras); }
  // Lo que ofrece cada personaje: primero lo no hecho; si no, lo que se puede repetir.
  oferta(quien) {
    const suyas = MISIONES.filter(m => m.quien === quien && this.abierta(m));
    return suyas.find(m => !this.hechas.has(m.id)) ?? suyas.find(m => m.repite) ?? null;
  }
  // Primer encargo sin hacer: hacia él apunta el plano cuando no hay nada en marcha.
  get siguiente() { return MISIONES.find(m => !this.hechas.has(m.id) && this.abierta(m)) ?? null; }
  get paso() { return this.mision?.m.pasos[this.mision.paso] ?? null; }
  get objetivo() {
    if (this.charla) return null;
    const p = this.paso;
    if (p?.tipo === 'perseguir') return this.ladron ?? null;
    if (p) return p;
    const s = this.siguiente; return s ? PERSONAJES[s.quien] : null;
  }
  get texto() {
    if (this.paso) return this.paso.texto;
    const s = this.siguiente;
    return s ? `Habla con ${PERSONAJES[s.quien].nombre}` : this.escudos.size < ESCUDOS.length ? 'Busca los escudos que faltan' : 'La ciudad es tuya';
  }
  get ladron() { return this.actores.find(a => a.papel === 'ladron'); }

  hablar(lineas, luego) { this.charla = { lineas, i: 0, t: 0, luego }; this.avisar('charla', lineas[0]); }
  pasarLinea() {
    const c = this.charla; if (!c) return;
    c.i++; c.t = 0;
    if (c.i < c.lineas.length) return this.avisar('charla', c.lineas[c.i]);
    this.charla = null; this.avisar('charla', null); c.luego?.();
  }
  empezar(m, j) {
    const nombre = PERSONAJES[m.quien].nombre;
    this.hablar(m.dialogo.map(l => `${nombre}: ${l}`), () => {
      this.mision = { m, paso: -1, tiempo: m.tiempo ?? null, corre: !m.pasos[0].espera, usado: 0 };
      this.avisar('empieza', m); this.siguientePaso(j);
    });
  }
  siguientePaso(j) {
    const s = this.mision; s.paso++;
    const p = this.paso;
    if (!p) return this.ganar();
    if (s.paso > 0) { s.corre = true; this.avisar('paso', p); }
    if (p.tipo === 'perseguir') this.actores = [{ papel: 'ladron', x: p.x, y: p.y, rumbo: 0, v: 0, aire: 9, nudo: this.red.cerca(p.x, p.y), viene: -1 }];
    if (p.acoso && !this.actores.length) this.sembrar(p.acoso, j);
    this.repaso = 0;
  }
  // Los perseguidores salen de esquinas cercanas y siempre por detrás: más lejos de la meta que el jugador.
  sembrar(cuantos, j) {
    const { red } = this, yo = red.cerca(j.x, j.y), a = red.arbol(yo), m = red.arbol(red.cerca(this.paso.x, this.paso.y)).dist;
    const sitios = [...red.principal].filter(i => a.dist[i] > 24 && a.dist[i] < 55 && m[i] > m[yo] + 18);
    for (let k = 0; k < cuantos && sitios.length; k++) {
      const [i] = sitios.splice(Math.floor(this.azar() * sitios.length), 1);
      this.actores.push({ papel: 'forastero', x: this.red.x(i), y: this.red.y(i), rumbo: 0, v: 0, nudo: i, ritmo: 5.6 + k * .35 });
    }
  }
  cerrar() { this.mision = null; this.actores = []; this.camino = null; this.repaso = 0; }
  ganar() {
    const { m, usado } = this.mision, primera = !this.hechas.has(m.id); let premio = primera ? m.premio : m.repite ?? 0, extra = '';
    if (m.medallas) {
      const medalla = usado <= m.medallas[0] ? 'oro' : usado <= m.medallas[1] ? 'plata' : 'bronce', mejor = !this.record || usado < this.record;
      extra = `${usado.toFixed(1)} s, ${medalla}${mejor && !primera ? ', nuevo récord' : ''}`; if (mejor) this.record = usado; if (medalla === 'oro') premio += 50;
    }
    this.hechas.add(m.id); this.cerrar(); this.cobrar(premio, m.nombre);
    this.avisar('gana', { m, premio, extra }); this.hablar(m.fin);
  }
  perder(motivo) {
    const { m } = this.mision; this.cerrar(); this.avisar('pierde', { m, motivo });
    if (m.fallo) this.hablar([m.fallo]);
  }
  abandonar() { if (this.mision) { const { m } = this.mision; this.cerrar(); this.avisar('pierde', { m, motivo: 'Encargo abandonado' }); } }

  cercano(j) {
    if (this.mision || this.charla || j.montado) return null;
    for (const [id, p] of Object.entries(PERSONAJES)) if (Math.hypot(p.x - j.x, p.y - j.y) < 3.2) return id;
    return null;
  }
  // ¿Está el motivo a buena distancia y centrado? Devuelve qué falla, o null si se puede disparar.
  encuadre(j) {
    const p = this.paso; if (p?.tipo !== 'foto') return 'nada';
    if (j.montado) return 'Bájate para hacer la foto';
    const dx = p.x - j.x, dy = p.y - j.y, d = Math.hypot(dx, dy);
    if (d > p.max) return 'Acércate más'; if (d < p.min) return 'Aléjate un poco';
    const alto = Math.atan2(p.z + (this.base?.(p.x, p.y) ?? 0) - j.z - 1.65, d);
    return Math.abs(giro(Math.atan2(dy, dx) - j.rumbo)) < .24 && Math.abs(alto - j.cabeceo) < .3 ? null : 'Céntralo en el visor';
  }
  // Qué hará el botón de acción ahora mismo.
  pista(j) {
    if (this.charla) return 'seguir';
    if (this.paso?.tipo === 'foto') return this.encuadre(j) ?? 'hacer la foto';
    const c = this.cercano(j); return c ? `hablar con ${PERSONAJES[c].nombre}` : null;
  }
  accion(j) {
    if (this.charla) { this.pasarLinea(); return true; }
    if (this.paso?.tipo === 'foto') {
      const falta = this.encuadre(j); if (falta) { this.avisar('aviso', falta); return true; }
      this.avisar('foto', this.paso); this.siguientePaso(j); return true;
    }
    const c = this.cercano(j); if (!c) return false;
    const m = this.oferta(c), nombre = PERSONAJES[c].nombre;
    if (m) this.empezar(m, j);
    else this.hablar([`${nombre}: ${MISIONES.some(q => q.quien === c && !this.hechas.has(q.id)) ? 'Ahora no tengo nada para ti. Pregunta por ahí y vuelve.' : 'Ya has hecho bastante por mí. Date una vuelta, que la tarde está buena.'}`]);
    return true;
  }
  comprarCoche() {
    if (this.coche || this.dinero < PRECIO_COCHE) return false;
    this.coche = true; this.cobrar(-PRECIO_COCHE, 'Coche'); return true;
  }

  avanzar(dt, j) {
    const c = this.charla;
    if (c) { c.t += dt; if (c.t > 2 + c.lineas[c.i].length * .048) this.pasarLinea(); }
    ESCUDOS.forEach(([x, y], k) => {
      if (this.escudos.has(k) || Math.hypot(x - j.x, y - j.y) > 2.2) return;
      this.escudos.add(k); const n = this.escudos.size;
      this.avisar('escudo', n); this.cobrar(n === ESCUDOS.length ? 200 : 10, n === ESCUDOS.length ? 'Los doce escudos' : 'Escudo');
    });
    if ((this.repaso -= dt) <= 0) {
      this.repaso = .4; this.arbol = this.red.arbol(this.red.cerca(j.x, j.y));
      const o = this.objetivo; this.camino = o ? this.red.camino(this.arbol, o.x, o.y) : null;
    }
    const s = this.mision; if (!s) return;
    if (s.corre && !c) {
      s.usado += dt;
      if (s.tiempo !== null && (s.tiempo -= dt) <= 0) return this.perder('Se ha acabado el tiempo');
    }
    const p = this.paso;
    if (!c) for (const a of this.actores) if (this.mover(a, dt, j)) return;
    if (p.tipo === 'ir' && Math.hypot(p.x - j.x, p.y - j.y) < p.r) this.siguientePaso(j);
  }
  // Mueve a ladrón y forasteros por la red. Devuelve true si eso termina el encargo.
  mover(a, dt, j) {
    const { red, arbol } = this, d = Math.hypot(a.x - j.x, a.y - j.y), ladron = a.papel === 'ladron'; let tx, ty, v;
    if (ladron) {
      if (d < 1.8) { this.siguientePaso(j); return true; }
      if (arbol.dist[a.nudo] > 190) { this.perder('El carterista ha escapado'); return true; }
      // corre mientras tiene aire y afloja para recuperarlo
      a.aire -= dt; if (a.aire < -3) a.aire = 7;
      v = a.aire > 0 ? this.paso.v : 4.2;
      if (Math.hypot(red.x(a.nudo) - a.x, red.y(a.nudo) - a.y) < .8) {
        const op = red.v[a.nudo], libres = op.length > 1 ? op.filter(i => i !== a.viene || arbol.dist[i] > arbol.dist[a.nudo]) : op;
        const elige = (libres.length ? libres : op).reduce((m, i) => arbol.dist[i] > arbol.dist[m] ? i : m); a.viene = a.nudo; a.nudo = elige;
      }
      tx = red.x(a.nudo); ty = red.y(a.nudo);
    } else {
      if (d < 1.15) { this.perder('Te han quitado la receta'); return true; }
      v = a.ritmo + Math.max(0, Math.min(1.7, (d - 22) * .07)); tx = j.x; ty = j.y;
      if (d > 9) { // lejos va por las calles; cerca, derecho
        if (Math.hypot(red.x(a.nudo) - a.x, red.y(a.nudo) - a.y) < 1) a.nudo = arbol.previo[a.nudo] >= 0 ? arbol.previo[a.nudo] : a.nudo;
        else if (d > 14 && a.cerca) a.nudo = red.cerca(a.x, a.y);
        a.cerca = false; tx = red.x(a.nudo); ty = red.y(a.nudo);
      } else a.cerca = true;
    }
    const ex = tx - a.x, ey = ty - a.y, l = Math.hypot(ex, ey) || 1, paso = Math.min(l, v * dt);
    a.rumbo += giro(Math.atan2(ey, ex) - a.rumbo) * Math.min(1, dt * 10); a.v = v;
    a.x += ex / l * paso; a.y += ey / l * paso; this.empujar(a, .3);
    return false;
  }
}
