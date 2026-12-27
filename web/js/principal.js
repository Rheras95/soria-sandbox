import * as THREE from 'three';
import { Relieve } from './relieve.js';
import { crearMateriales } from './materiales.js';
import { construirSector } from './sector.js';
import { Jugador, Moto } from './jugador.js';
import { modeloMoto } from './moto.js';
import { modeloCoche } from './coche.js';
import { crearAmbiente, HORAS, noche } from './ambiente.js';
import { Red } from './red.js';
import { FRASES, Gente } from './gente.js';
import { Mapa } from './mapa.js';
import { Marcas } from './marcas.js';
import { EMISORAS, Sonido } from './sonido.js';
import { ESCUDOS, LUGARES, MISIONES, MULTA, Partida, PERSONAJES, PRECIO_COCHE } from './misiones.js';
import { ES_TACTIL, mandosTactiles } from './tactil.js';

const CARGA = ES_TACTIL ? 165 : 260, DESCARGA = ES_TACTIL ? 235 : 340; // metros al centro del sector
const INICIO = [-62, 31.5, -.14]; // El Collado, mirando hacia la plaza de San Blas
const $ = id => document.getElementById(id);
const pedir = async (r, tipo = 'json') => {
  const p = await fetch('datos/' + r);
  if (!p.ok) throw new Error(`${r}: ${p.status}`);
  return p[tipo]();
};

const render = new THREE.WebGLRenderer({ canvas: $('vista'), antialias: !ES_TACTIL, powerPreference: 'high-performance' });
render.setPixelRatio(Math.min(devicePixelRatio, ES_TACTIL ? 1.4 : 1.75));
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFShadowMap;
render.shadowMap.autoUpdate = false; // se recalcula al avanzar o al cambiar la hora
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(68, 1, .1, 1200);
const ambiente = crearAmbiente(escena, ES_TACTIL), { sol } = ambiente;
const farolas = Array.from({ length: ES_TACTIL ? 2 : 5 }, () => new THREE.PointLight(0xffb667, 26, 17, 1.7)), foco = new THREE.SpotLight(0xffe2b0, 90, 38, .5, .6, 1.4);
for (const l of [...farolas, foco]) { l.visible = false; escena.add(l); } escena.add(foco.target);

const sectores = new Map(), sonido = new Sonido();
let mats, indice, relieve, jugador, partida, gente, mapa, marcas, jugando = false, enPlano = false, sombra = null, pasaDia = false, horaPropia = HORAS.tarde;

function lejania() {
  const { x0, y0, paso, nx, ny } = indice.relieve;
  const g = new THREE.PlaneGeometry((nx - 1) * paso, (ny - 1) * paso, nx - 1, ny - 1).rotateX(-Math.PI / 2)
    .translate(x0 + (nx - 1) * paso / 2, 0, -(y0 + (ny - 1) * paso / 2));
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, relieve.altura(p.getX(k), -p.getZ(k)) - .8);
  g.computeVertexNormals();
  escena.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x7d7768 })));
}

async function cargar(clave) {
  const s = { grupo: null, vivo: true };
  sectores.set(clave, s);
  try {
    const datos = await pedir(`s${clave}.json`);
    if (!s.vivo) return;
    s.grupo = construirSector(datos, clave, indice, relieve, mats);
    escena.add(s.grupo);
    jugador.anadirMuros(clave, [...datos.edificios.flatMap(e => e.v.flatMap(v => v.k)), ...datos.choque]);
    render.shadowMap.needsUpdate = true;
  } catch (e) {
    console.error('Sector', clave, e);
    if (sectores.get(clave) === s) setTimeout(() => sectores.delete(clave), 3000); // se reintenta
  }
}

function repasarSectores() {
  const L = indice.lado, tareas = [];
  for (const clave of indice.sectores) {
    const [i, j] = clave.split('_').map(Number), d = Math.hypot((i + .5) * L - jugador.x, (j + .5) * L - jugador.y);
    if (d < CARGA && !sectores.has(clave)) tareas.push(cargar(clave));
    else if (d > DESCARGA && sectores.has(clave)) {
      const s = sectores.get(clave);
      s.vivo = false; sectores.delete(clave); jugador.quitarMuros(clave);
      if (s.grupo) { escena.remove(s.grupo); s.grupo.userData.liberar(); }
    }
  }
  return Promise.all(tareas);
}

function moverSombra(forzar) {
  if (!forzar && sombra && Math.hypot(jugador.x - sombra[0], jugador.y - sombra[1]) < 8) return;
  sombra = [jugador.x, jugador.y];
  sol.target.position.set(jugador.x, jugador.z, -jugador.y);
  sol.position.copy(sol.target.position).addScaledVector(ambiente.hacia, 200);
  render.shadowMap.needsUpdate = true;
}
function ponerHora(h) {
  ambiente.poner(h); moverSombra(true);
  const de = noche.value > .3; for (const l of farolas) l.visible = de;
  mats.luz.color.set(0xd9cfae).lerp(new THREE.Color(1.9, 1.35, .75), noche.value);
}
function encenderCerca() { // las luces de verdad son pocas: van a los faroles más próximos
  if (!farolas[0].visible) return;
  const todos = [...sectores.values()].flatMap(s => s.grupo?.userData.faroles ?? []).map(f => [f, Math.hypot(f[0] - jugador.x, f[1] - jugador.y)]).sort((a, b) => a[1] - b[1]), puestos = [];
  for (const [f] of todos) { if (puestos.length === farolas.length) break; if (puestos.every(p => Math.hypot(p[0] - f[0], p[1] - f[1]) > 9)) puestos.push(f); }
  farolas.forEach((l, k) => { const f = puestos[k]; l.intensity = f ? 26 : 0; if (f) l.position.set(f[0], f[2], -f[1]); });
}

const dentro = p => {
  let si = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > jugador.y !== p[j + 1] > jugador.y && jugador.x < (p[j] - p[i]) * (jugador.y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) si = !si;
  return si;
};
// ---------- vehículos ----------
const garaje = {}, PINTURAS = { ocre: 0xb8923a, rojo: 0x9c2f28, verde: 0x3f6b52, crema: 0xd9ccae };
let moto = null, modelo = null, montado = false, mira = 0, alza = 0, quieto = 0, elegido = 'moto', pintura = 'ocre';
function sacar(tipo) {
  if (modelo) modelo.grupo.visible = false;
  garaje[tipo] ??= (() => { const m = tipo === 'coche' ? modeloCoche() : modeloMoto(); escena.add(m.grupo); return { moto: new Moto(jugador, tipo), modelo: m }; })();
  ({ moto, modelo } = garaje[tipo]); modelo.pintar?.(PINTURAS[pintura]); modelo.grupo.visible = true;
}
const lejosDe = () => !moto || moto.tipo !== elegido || Math.hypot(moto.x - jugador.x, moto.y - jugador.y) > 4;
function usarMoto() {
  if (partida.charla && partida.mision === null && !montado) return;
  if (montado) { // se baja por la izquierda
    montado = false; const r = moto.rumbo, s = moto.d.ancho + .35;
    jugador.colocar(moto.x - Math.sin(r) * s, moto.y + Math.cos(r) * s, r); jugador.chocar(); moto.v = 0; moto.inclina = 0;
    return;
  }
  if (partida.mision?.m.pie) return avisar('Este encargo es a pie', '', 'corto');
  if (lejosDe()) { sacar(elegido); moto.colocar(jugador.x, jugador.y, jugador.rumbo); }
  montado = true; mira = alza = 0; distancia = 2;
  if (!usarMoto.dicho && sonido.emisora) { usarMoto.dicho = true; avisar(`Suena ${EMISORAS[sonido.emisora].nombre}`, '', 'corto'); }
}
function seguirMoto(dt) { // cámara detrás; si hay un muro por medio, se acerca
  quieto += dt; if (quieto > 1.2 && Math.abs(moto.v) > 1) { mira *= Math.exp(-dt * 2.5); alza *= Math.exp(-dt * 2.5); }
  const r = moto.rumbo + mira, p = { x: moto.x, y: moto.y }, ideal = moto.d.lejos + Math.abs(moto.v) * .06; let d = 0;
  while (d < ideal) { p.x -= Math.cos(r) * .2; p.y -= Math.sin(r) * .2; const q = { ...p }; if (jugador.empujar(q, .25)) break; d += .2; }
  distancia += (Math.max(d, 1.1) - distancia) * Math.min(1, dt * (d < distancia ? 14 : 3));
  const h = Math.max(moto.z, relieve.piso(moto.x - Math.cos(r) * distancia, moto.y - Math.sin(r) * distancia)) + moto.d.alto - alza * 1.6;
  camara.position.set(moto.x - Math.cos(r) * distancia, Math.max(h, moto.z + .5), -(moto.y - Math.sin(r) * distancia));
  camara.rotation.set(-.1 + alza, r - Math.PI / 2, 0, 'YXZ');
}
let distancia = 4.4, textoAyuda = '', pararMandos;

// ---------- lo que se ve en pantalla ----------
const escribir = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };
const euros = n => `${n.toLocaleString('es-ES')} €`, reloj = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let finAviso = 0, vistoDinero = 0;
function avisar(texto, menor = '', clase = '') {
  const a = $('aviso'); a.textContent = texto; if (menor) { const s = document.createElement('small'); s.textContent = menor; a.append(s); }
  a.className = 'si ' + clase; clearTimeout(finAviso); finAviso = setTimeout(() => a.classList.remove('si'), clase === 'corto' ? 2200 : 3800);
}
function ayudar() {
  const encuadre = partida.paso?.tipo === 'foto' && !partida.charla ? partida.encuadre(estado()) : null, lejos = encuadre && Math.hypot(partida.paso.x - jugador.x, partida.paso.y - jugador.y) > partida.paso.max + 25;
  const pista = encuadre ? null : partida.pista(estado()) ?? (gente.cercana(jugador) && !montado && !partida.mision ? 'saludar' : null), cerca = !montado && !lejosDe(), v = `${Math.round(Math.abs(moto?.v ?? 0) * 3.6)} km/h`, nombre = elegido === 'coche' ? 'coche' : 'moto';
  if (ES_TACTIL) {
    const e = `${montado}|${cerca}|${jugador.siempreCorre}|${pista}|${nombre}`; // los botones dicen lo que harán
    if (e !== textoAyuda) {
      textoAyuda = e; $('b-moto').textContent = montado ? 'Bajar' : cerca ? 'Subir' : nombre === 'coche' ? 'Coche' : 'Moto'; $('b-correr').textContent = montado ? 'Radio' : jugador.siempreCorre ? 'Andar' : 'Correr'; $('b-correr').dataset.tecla = montado ? 'KeyT' : 'KeyC'; $('b-salto').textContent = montado ? 'Frenar' : 'Saltar';
      $('b-accion').hidden = !pista; $('b-accion').textContent = !pista ? '' : pista.startsWith('hablar') ? 'Hablar' : pista === 'seguir' ? 'Seguir' : pista === 'saludar' ? 'Saludar' : 'Foto';
    }
    const t = montado ? v : encuadre && !lejos ? encuadre : ''; $('ayuda').hidden = !t || !!partida.charla; escribir('ayuda', t);
    return;
  }
  const t = (encuadre && !lejos ? `${encuadre} ` : '') + (pista && pista !== 'seguir' ? `<b>E</b>${pista}` : '') + (montado ? `<b>F</b>bajar<b>T</b>radio<span>${v}</span>` : `<b>F</b>${cerca ? 'subir' : `sacar ${nombre === 'coche' ? 'el coche' : 'la moto'}`}<b>M</b>plano`);
  if (t !== textoAyuda) $('ayuda').innerHTML = textoAyuda = t;
}
function informar() {
  const m = partida.mision, o = partida.objetivo;
  if (vistoDinero !== partida.dinero) { const d = partida.dinero - vistoDinero; vistoDinero += Math.sign(d) * Math.max(1, Math.round(Math.abs(d) * .12)); }
  escribir('dinero', euros(vistoDinero)); escribir('cuenta', `Escudos ${partida.escudos.size}/${ESCUDOS.length}`);
  escribir('e-nombre', m ? m.m.nombre : 'Ciudad libre');
  escribir('e-texto', m?.m.vehiculo && !montado && partida.paso?.tipo === 'ir' ? `${partida.texto}. ${ES_TACTIL ? 'Mejor sobre ruedas' : 'Mejor sobre ruedas: F'}` : partida.texto);
  const t = $('e-tiempo'); t.hidden = m?.tiempo == null; if (!t.hidden) { escribir('e-tiempo', reloj(Math.max(0, m.tiempo))); t.classList.toggle('poco', m.tiempo < 20); }
  escribir('e-lejos', o ? `a ${Math.round(Math.hypot(o.x - jugador.x, o.y - jugador.y) / 5) * 5} m` : '');
}
function revelar(paso) { // la postal sale de la imagen que se acaba de dibujar
  $('mira').hidden = true; $('aviso').classList.remove('si'); marcas.objetivo.visible = false; render.render(escena, camara);
  const v = $('vista'), c = $('postal').querySelector('canvas'), g = c.getContext('2d'), r = c.width / c.height, h = Math.min(v.height * .72, v.width * .72 / r), w = h * r;
  g.drawImage(v, (v.width - w) / 2, (v.height - h) / 2, w, h, 0, 0, c.width, c.height);
  $('postal').querySelector('figcaption').textContent = paso.texto.replace('Fotografía ', '').split(',')[0].replace(/^./, q => q.toUpperCase());
  $('postal').hidden = false; $('mira').hidden = false; clearTimeout(revelar.fin); revelar.fin = setTimeout(() => $('postal').hidden = true, 2600);
}
const GUARDADO = 'soria-vice-city';
const guardar = () => { try { localStorage.setItem(GUARDADO, JSON.stringify({ ...partida.guardable, elegido, pintura })); } catch { /* sin almacén, la partida dura lo que la página */ } };
const guardada = () => { try { return JSON.parse(localStorage.getItem(GUARDADO)); } catch { return null; } };
function suceso(que, d) {
  if (que === 'guardar') guardar();
  if (que === 'aviso') avisar(d, '', 'corto');
  if (que === 'dinero' && d.q > 0) sonido.efecto('dinero');
  if (que === 'charla') {
    $('charla').hidden = !d; if (!d) return; const k = d.indexOf(': '), [b, p, s] = $('charla').children;
    b.textContent = k > 0 ? d.slice(0, k) : ''; p.textContent = k > 0 ? d.slice(k + 2) : d; s.innerHTML = '<b>E</b>seguir'; sonido.efecto('voz');
  }
  if (que === 'empieza') { avisar(d.nombre, d.tiempo ? `Tienes ${reloj(d.tiempo)}` : '', 'bien'); sonido.efecto('campana'); if (d.pie && montado) usarMoto(); if (d.noche) ponerHora(HORAS.noche); }
  if (que === 'paso') sonido.efecto('paso');
  if (que === 'foto') { sonido.efecto('foto'); revelar(d); }
  if (que === 'escudo') { sonido.efecto('escudo'); avisar(`Escudo ${d} de ${ESCUDOS.length}`, d === ESCUDOS.length ? 'Los tienes todos: 200 € de premio' : '10 €', 'bien'); }
  if (que === 'gana') { sonido.efecto('gana'); avisar(d.m.id === 'receta' ? 'Ya eres de Soria' : 'Encargo cumplido', [d.extra, d.premio ? `+${euros(d.premio)}` : ''].filter(Boolean).join(' · '), 'bien'); if (d.m.noche) ponerHora(horaPropia); }
  if (que === 'pierde') { sonido.efecto('pierde'); avisar(d.motivo, d.m.nombre, 'mal'); if (d.m.noche) ponerHora(horaPropia); }
}
const estado = () => ({ x: jugador.x, y: jugador.y, z: jugador.z, rumbo: montado ? moto.rumbo : jugador.rumbo, cabeceo: jugador.cabeceo, montado: montado ? moto.tipo : null, v: montado ? moto.v : 0 });
function actuar() {
  const j = estado(); if (partida.accion(j)) return;
  const p = !montado && !partida.mision && gente.cercana(jugador); if (!p) return;
  p.para = 5; p.mira = Math.atan2(j.y - p.y, j.x - p.x); let f; do f = FRASES[Math.floor(Math.random() * FRASES.length)]; while (f === actuar.ultima); partida.hablar([actuar.ultima = f]);
}

// Nombre de la calle o plaza más cercana, como en las placas.
function rotular() {
  let mejor = 16, nombre = '';
  for (const [n, p] of indice.calles) for (let k = 0; k < p.length - 2; k += 2) {
    const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], t = Math.min(1, Math.max(0, ((jugador.x - p[k]) * dx + (jugador.y - p[k + 1]) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(jugador.x - p[k] - dx * t, jugador.y - p[k + 1] - dy * t) - (n.startsWith('Plaza') && dentro(p) ? 50 : 0);
    if (d < mejor) { mejor = d; nombre = n; }
  }
  if (nombre !== $('calle').textContent) $('calle').textContent = nombre;
  $('calle').hidden = !nombre;
}

// ---------- plano, viajes, garaje y hora ----------
const boton = (texto, alPulsar, pulsado) => { const b = document.createElement('button'); b.textContent = texto; b.onclick = alPulsar; if (pulsado !== undefined) b.setAttribute('aria-pressed', pulsado); return b; };
function viajar([, x, y, r]) {
  if (partida.mision) return; if (montado) usarMoto();
  jugador.colocar(x, y, r); partida.repaso = 0; gente.lista.length = 0; abrirPlano(false); repasarSectores();
}
function llenarPlano() {
  const ocupado = !!partida.mision; escribir('p-nota', ocupado ? 'Con un encargo en marcha no se puede viajar.' : '');
  $('p-lugares').replaceChildren(...LUGARES.map(l => { const li = document.createElement('li'), b = boton(l[0], () => viajar(l)); b.disabled = ocupado; li.append(b); return li; }));
  const elige = t => { elegido = t; if (montado) usarMoto(); guardar(); llenarPlano(); };
  $('p-garaje').replaceChildren(boton('Moto', () => elige('moto'), elegido === 'moto'), partida.coche ? boton('Coche', () => elige('coche'), elegido === 'coche') : Object.assign(boton(`Comprar coche, ${euros(PRECIO_COCHE)}`, () => { if (partida.comprarCoche()) elige('coche'); }), { disabled: partida.dinero < PRECIO_COCHE }),
    ...(partida.coche && elegido === 'coche' ? Object.keys(PINTURAS).map(c => boton(c[0].toUpperCase() + c.slice(1), () => { pintura = c; garaje.coche?.modelo.pintar(PINTURAS[c]); guardar(); llenarPlano(); }, pintura === c)) : []));
  $('p-horas').replaceChildren(...[['Mañana', 'manana'], ['Tarde', 'tarde'], ['Anochecer', 'anochecer'], ['Noche', 'noche']].map(([n, k]) => boton(n, () => { pasaDia = false; ponerHora(horaPropia = HORAS[k]); llenarPlano(); }, !pasaDia && horaPropia === HORAS[k])), boton('Pasa el día', () => { pasaDia = true; llenarPlano(); }, pasaDia));
  $('p-encargos').replaceChildren(...MISIONES.map(m => { const li = document.createElement('li'), a = document.createElement('span'), b = document.createElement('span'), hecha = partida.hechas.has(m.id), abierta = partida.abierta(m); a.textContent = abierta ? m.nombre : 'Por descubrir'; b.textContent = hecha ? (m.medallas && partida.record ? `${partida.record.toFixed(1)} s` : 'hecho') : abierta ? PERSONAJES[m.quien].nombre : ''; if (!abierta) li.className = 'aun'; li.append(a, b); return li; }));
}
function abrirPlano(si) {
  if (si === enPlano) return; enPlano = si; $('plano').hidden = !si; jugador.teclas.clear(); pararMandos?.();
  if (si) { document.exitPointerLock?.(); llenarPlano(); mapa.grande($('p-lienzo'), jugador, montado ? moto.rumbo : jugador.rumbo, partida); $('p-cerrar').focus(); }
  else if (!ES_TACTIL) capturar();
}
$('p-cerrar').onclick = () => abrirPlano(false);
$('p-lienzo').onclick = e => { const c = e.currentTarget.getBoundingClientRect(); let m = 26, k = -1; mapa.sitios.forEach(([x, y], i) => { const d = Math.hypot(x - e.clientX + c.left, y - e.clientY + c.top); if (d < m) { m = d; k = i; } }); if (k >= 0) viajar(LUGARES[k]); };

function ajustar() {
  render.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
  if (enPlano) mapa.grande($('p-lienzo'), jugador, montado ? moto.rumbo : jugador.rumbo, partida);
}
addEventListener('resize', ajustar);

function poner(jugar) {
  jugando = jugar; sonido.callar(!jugar);
  $('portada').hidden = jugar; $('juego').hidden = !jugar; $('mira').hidden = !jugar;
  jugador.teclas.clear(); pararMandos?.(); $('mandos').hidden = !jugar || !ES_TACTIL;
  if (!jugar) { $('entrar').textContent = 'Seguir'; $('estado').textContent = 'En pausa'; $('abandonar').hidden = !partida.mision; $('borrar').hidden = !partida.hechas.size && !partida.escudos.size; $('entrar').focus(); }
}
let sinCaptura = false; // si el navegador no deja capturar el ratón, se mira arrastrando
const capturar = () => { try { $('vista').requestPointerLock()?.catch?.(() => { sinCaptura = true; }); } catch { sinCaptura = true; } };
$('entrar').onclick = () => {
  sonido.arrancar(); poner(true);
  if (!ES_TACTIL) return capturar();
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); // si no deja, se juega igual
};
$('sonido').onclick = e => { const v = sonido.volumen ? 0 : 1; sonido.ajustarVolumen(v); e.currentTarget.textContent = `Sonido: ${v ? 'sí' : 'no'}`; };
$('abandonar').onclick = () => { partida.abandonar(); $('abandonar').hidden = true; };
$('borrar').onclick = e => { // pide confirmación en el propio botón
  const b = e.currentTarget; if (b.dataset.seguro !== 'si') { b.dataset.seguro = 'si'; b.textContent = '¿Borrar todo lo conseguido?'; return; }
  try { localStorage.removeItem(GUARDADO); } catch { /* nada que borrar */ } location.reload();
};
$('vista').addEventListener('mousedown', e => {
  if (!jugando || enPlano || ES_TACTIL || e.button) return;
  const suelto = !document.pointerLockElement; if (suelto) capturar();
  if ((!suelto || sinCaptura) && (partida.charla || partida.paso?.tipo === 'foto')) actuar();
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && jugando && !enPlano) poner(false); });
function mirar(dx, dy) {
  if (montado) { mira -= dx * .0023; alza = Math.max(-.9, Math.min(.6, alza - dy * .0023)); quieto = 0; } else jugador.mirar(dx, dy);
}
addEventListener('pointermove', e => { if (jugando && !enPlano && e.pointerType === 'mouse' && (document.pointerLockElement || e.buttons)) mirar(e.movementX, e.movementY); });
const USADAS = /^(Key[WASD]|Arrow\w+|Space|Shift\w+)$/;
function desatascar() { // al inicio; con un encargo en marcha, a la calle más cercana
  const red = partida.red, i = red.cerca(jugador.x, jugador.y), a = partida.mision ? [red.x(i), red.y(i), jugador.rumbo] : INICIO;
  if (montado) moto.colocar(...a); else jugador.colocar(...a);
}
function accion(codigo) {
  if (codigo === 'KeyM' || (codigo === 'Escape' && enPlano)) return abrirPlano(!enPlano);
  if (enPlano) return;
  if (codigo === 'Escape') poner(false);
  if (codigo === 'KeyR') desatascar();
  if (codigo === 'KeyF') usarMoto();
  if (codigo === 'KeyE') actuar();
  if (codigo === 'KeyT' && montado) avisar(sonido.sintonizar(), '', 'corto');
  if (codigo === 'KeyC') jugador.siempreCorre = !jugador.siempreCorre;
}
addEventListener('keydown', e => {
  if (!jugando || e.ctrlKey || e.metaKey) return;
  if (!e.repeat) accion(e.code);
  if (USADAS.test(e.code) && !enPlano) { e.preventDefault(); jugador.teclas.add(e.code); }
});
addEventListener('keyup', e => jugador?.teclas.delete(e.code));
addEventListener('blur', () => jugador?.teclas.clear());
document.addEventListener('visibilitychange', () => sonido.callar(document.hidden || !jugando));

let antes = 0, repaso = 0, vuelta = 0, relojDia = 0;
document.body.classList.toggle('tactil', ES_TACTIL);
function cuadro(t) {
  const dt = Math.min(.05, (t - antes) / 1000); antes = t;
  if (enPlano) return;
  const x0 = jugador.x, y0 = jugador.y;
  if (jugando) {
    if (montado) { moto.avanzar(dt, jugador.teclas); Object.assign(jugador, { x: moto.x, y: moto.y, z: moto.z, rumbo: moto.rumbo, cabeceo: 0 }); } else jugador.avanzar(dt);
    for (const p of gente.avanzar(dt, jugador, montado ? { v: moto.v, rumbo: moto.rumbo, morro: moto.d.morro, ancho: moto.d.ancho } : null)) { moto.v *= .5; sonido.efecto('golpe'); if (partida.dinero) partida.cobrar(-Math.min(MULTA, partida.dinero), 'Multa'); avisar('¡Cuidado con la gente!', `Multa de ${MULTA} €`, 'corto mal'); p.para = 1; }
    partida.avanzar(dt, estado());
    if (pasaDia && !partida.mision?.m.noche && (relojDia += dt) > .5) { ponerHora(horaPropia = ambiente.hora + relojDia / 30); relojDia = 0; } // una vuelta entera, doce minutos
  }
  if (modelo) { modelo.poner(moto, montado && jugando ? dt : 0); modelo.motorista.visible = montado; }
  if (t - repaso > 400) { repaso = t; repasarSectores(); encenderCerca(); }
  moverSombra();
  if (montado) seguirMoto(dt); else jugador.aplicar(camara);
  foco.visible = montado && noche.value > .3; if (foco.visible) { const c = Math.cos(moto.rumbo), s = Math.sin(moto.rumbo); foco.position.set(moto.x + c * moto.d.morro, moto.z + .8, -(moto.y + s * moto.d.morro)); foco.target.position.set(moto.x + c * 14, moto.z - .3, -(moto.y + s * 14)); }
  gente.dibujar(jugando ? dt : 0, partida.actores); marcas.cuadro(t / 1000, partida);
  if (jugando) {
    sonido.cuadro(dt, { v: montado ? moto.v : 0, montado: montado && moto.tipo, gas: jugador.teclas.has('KeyW') || jugador.teclas.has('ArrowUp') || jugador.palanca.a > .12, andando: dt ? Math.hypot(jugador.x - x0, jugador.y - y0) / dt : 0 });
    if (vuelta++ % (ES_TACTIL ? 3 : 2) === 0) { mapa.mini($('mini'), jugador, montado ? moto.rumbo + mira : jugador.rumbo, partida, gente.lista, montado ? 85 : 60); informar(); }
    rotular(); ayudar();
  }
  ambiente.cielo.position.copy(camara.position);
  render.render(escena, camara);
}

try {
  indice = await pedir('indice.json');
  relieve = new Relieve(await pedir('relieve.json'), indice.relieve);
  relieve.pisos = indice.pisos; relieve.discos = indice.discos;
  jugador = new Jugador(relieve, indice.paseo);
  jugador.colocar(...INICIO);
  mats = await crearMateriales(); ponerHora(HORAS.tarde);
  const plano = await pedir('plano.json'), red = new Red(plano.red), empujar = (p, r) => jugador.empujar(p, r), previa = guardada();
  partida = new Partida({ red, empujar, avisar: suceso, guardado: previa }); partida.base = (x, y) => relieve.altura(x, y); vistoDinero = partida.dinero;
  if (previa) { if (partida.coche && previa.elegido === 'coche') elegido = 'coche'; if (PINTURAS[previa.pintura]) pintura = previa.pintura; }
  gente = new Gente({ red, relieve, empujar, escena, cuantos: ES_TACTIL ? 26 : 56, fijos: Object.values(PERSONAJES).map((p, k) => ({ ...p, reposo: p.rumbo, v: 0, fase: k, tinte: Gente.vestir(p.ropa) })) });
  mapa = new Mapa(plano, indice.paseo, ES_TACTIL ? 2.2 : 3); marcas = new Marcas(escena, relieve);
  ajustar(); lejania();
  if (ES_TACTIL) pararMandos = mandosTactiles({ vista: $('vista'), palanca: jugador.palanca, mirar, activo: () => jugando, pulsar: k => { accion(k); if (k === 'Space') jugador.teclas.add(k); }, soltar: k => jugador.teclas.delete(k) });
  await repasarSectores();
  $('estado').textContent = partida.hechas.size ? `Partida guardada: ${partida.hechas.size} de ${MISIONES.length} encargos, ${euros(partida.dinero)}` : 'El Collado y la Plaza Mayor. Seis encargos y doce escudos escondidos.';
  $('entrar').textContent = partida.hechas.size ? 'Seguir' : 'Empezar'; $('borrar').hidden = !partida.hechas.size;
  $('entrar').disabled = false;
  render.setAnimationLoop(cuadro);
  window.paseo = { jugador, render, sectores, poner, cuadro, usarMoto, partida, gente, ponerHora, abrirPlano, accion, camara, escena, sonido, get moto() { return moto; } }; // para las pruebas
} catch (e) {
  console.error(e);
  $('estado').textContent = 'No se ha podido cargar la ciudad. Recarga la página para volver a intentarlo.';
}
