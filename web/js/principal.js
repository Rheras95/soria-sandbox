import * as THREE from 'three';
import { Relieve } from './relieve.js';
import { crearMateriales } from './materiales.js';
import { construirSector } from './sector.js';
import { Jugador, Moto } from './jugador.js';
import { modeloMoto } from './moto.js';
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
render.shadowMap.autoUpdate = false; // el sol no se mueve: se recalcula al avanzar
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(68, 1, .1, 1200);
const HORIZONTE = new THREE.Color(0xaeb6bb);
escena.fog = new THREE.Fog(HORIZONTE, ES_TACTIL ? 60 : 90, ES_TACTIL ? 230 : 420);

const cielo = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { bajo: { value: HORIZONTE }, alto: { value: new THREE.Color(0x71869a) } },
  vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `uniform vec3 bajo, alto; varying vec3 d;
    float az(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float ruido(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(az(i), az(i + vec2(1, 0)), f.x), mix(az(i + vec2(0, 1)), az(i + 1.), f.x), f.y); }
    void main() { // tarde nublada
      float h = clamp(d.y, 0., 1.), n = 0., a = .5; vec2 p = d.xz / (h + .18) * 1.3;
      for (int i = 0; i < 5; i++) { n += a * ruido(p); p = p * 2.1 + 7.; a *= .5; }
      vec3 c = mix(bajo, alto, pow(h, .55));
      c = mix(c, vec3(.60, .61, .61) * (.62 + .55 * n), smoothstep(.36, .66, n) * smoothstep(.02, .3, h) * .85);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
}));
escena.add(cielo, new THREE.HemisphereLight(0xe2ddd2, 0x94826c, 2.05));
const sol = new THREE.DirectionalLight(0xffe9cc, 1.6), HACIA = new THREE.Vector3(-.42, .72, .55).normalize();
sol.castShadow = true;
sol.shadow.mapSize.set(ES_TACTIL ? 1024 : 2048, ES_TACTIL ? 1024 : 2048);
Object.assign(sol.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
sol.shadow.bias = -.0006; sol.shadow.normalBias = .06;
escena.add(sol, sol.target);

const sectores = new Map();
let mats, indice, relieve, jugador, jugando = false, sombra = null;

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

function moverSombra() {
  if (sombra && Math.hypot(jugador.x - sombra[0], jugador.y - sombra[1]) < 8) return;
  sombra = [jugador.x, jugador.y];
  sol.target.position.set(jugador.x, jugador.z, -jugador.y);
  sol.position.copy(sol.target.position).addScaledVector(HACIA, 200);
  render.shadowMap.needsUpdate = true;
}

const dentro = p => {
  let si = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2)
    if (p[i + 1] > jugador.y !== p[j + 1] > jugador.y && jugador.x < (p[j] - p[i]) * (jugador.y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) si = !si;
  return si;
};
// ---------- moto ----------
let moto = null, modelo = null, montado = false, mira = 0, alza = 0, quieto = 0;
function usarMoto() {
  if (montado) { // se baja por la izquierda
    montado = false; const r = moto.rumbo;
    jugador.colocar(moto.x - Math.sin(r) * .95, moto.y + Math.cos(r) * .95, r); jugador.chocar(); moto.v = 0; moto.inclina = 0;
    return;
  }
  if (!moto) { moto = new Moto(jugador); modelo = modeloMoto(); escena.add(modelo.grupo); moto.lejos = true; }
  // si no hay ninguna cerca, se saca la propia
  if (moto.lejos || Math.hypot(moto.x - jugador.x, moto.y - jugador.y) > 4) moto.colocar(jugador.x, jugador.y, jugador.rumbo);
  moto.lejos = false; montado = true; mira = alza = 0;
}
function seguirMoto(dt) { // cámara detrás; si hay un muro por medio, se acerca
  quieto += dt; if (quieto > 1.2 && Math.abs(moto.v) > 1) { mira *= Math.exp(-dt * 2.5); alza *= Math.exp(-dt * 2.5); }
  const r = moto.rumbo + mira, p = { x: moto.x, y: moto.y }, ideal = 4.4 + Math.abs(moto.v) * .06; let d = 0;
  while (d < ideal) { p.x -= Math.cos(r) * .2; p.y -= Math.sin(r) * .2; const q = { ...p }; if (jugador.empujar(q, .25)) break; d += .2; }
  distancia += (Math.max(d, 1.1) - distancia) * Math.min(1, dt * (d < distancia ? 14 : 3));
  const h = Math.max(moto.z, relieve.piso(moto.x - Math.cos(r) * distancia, moto.y - Math.sin(r) * distancia)) + 1.95 - alza * 1.6;
  camara.position.set(moto.x - Math.cos(r) * distancia, Math.max(h, moto.z + .5), -(moto.y - Math.sin(r) * distancia));
  camara.rotation.set(-.1 + alza, r - Math.PI / 2, 0, 'YXZ');
}
let distancia = 4.4, textoAyuda = '', pararMandos;
function ayudar() {
  const cerca = moto && !montado && Math.hypot(moto.x - jugador.x, moto.y - jugador.y) < 4;
  if (ES_TACTIL) {
    const e = `${montado}|${cerca}|${jugador.siempreCorre}`; // los botones dicen lo que harán
    if (e !== textoAyuda) { textoAyuda = e; $('b-moto').textContent = montado ? 'Bajar' : cerca ? 'Subir' : 'Moto'; $('b-correr').textContent = jugador.siempreCorre ? 'Andar' : 'Correr'; $('b-correr').hidden = montado; $('b-salto').textContent = montado ? 'Frenar' : 'Saltar'; }
    $('ayuda').hidden = !montado; if (montado) $('ayuda').textContent = `${Math.round(Math.abs(moto.v) * 3.6)} km/h`;
    return;
  }
  const t = montado ? `<b>F</b> bajar de la moto <b>Espacio</b> frenar <span>${Math.round(Math.abs(moto.v) * 3.6)} km/h</span>`
    : `<b>F</b> ${cerca ? 'subir a la moto' : 'sacar la moto'} <b>C</b> ${jugador.siempreCorre ? 'ir andando' : 'ir corriendo'}`;
  if (t !== textoAyuda) $('ayuda').innerHTML = textoAyuda = t;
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

function ajustar() {
  render.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
}
addEventListener('resize', ajustar);

function poner(jugar) {
  jugando = jugar;
  $('portada').hidden = jugar; $('ayuda').hidden = !jugar; if (!jugar) $('calle').hidden = true; $('mira').hidden = !jugar;
  jugador.teclas.clear(); pararMandos?.(); $('mandos').hidden = !jugar || !ES_TACTIL;
  if (!jugar) { $('entrar').textContent = 'Seguir'; $('estado').textContent = 'En pausa'; $('entrar').focus(); }
}
const capturar = () => { try { $('vista').requestPointerLock()?.catch?.(() => {}); } catch { /* se mira arrastrando */ } };
$('entrar').onclick = () => {
  poner(true);
  if (!ES_TACTIL) return capturar();
  document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).then(() => screen.orientation?.lock?.('landscape')).catch(() => {}); // si no deja, se juega igual
};
$('vista').addEventListener('click', () => jugando && !ES_TACTIL && !document.pointerLockElement && capturar());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && jugando) poner(false); });
function mirar(dx, dy) {
  if (montado) { mira -= dx * .0023; alza = Math.max(-.9, Math.min(.6, alza - dy * .0023)); quieto = 0; } else jugador.mirar(dx, dy);
}
addEventListener('pointermove', e => { if (jugando && e.pointerType === 'mouse' && (document.pointerLockElement || e.buttons)) mirar(e.movementX, e.movementY); });
const USADAS = /^(Key[WASDR]|Arrow\w+|Space|Shift\w+)$/;
function accion(codigo) {
  if (codigo === 'Escape') poner(false);
  if (codigo === 'KeyR') { if (montado) moto.colocar(...INICIO); else jugador.colocar(...INICIO); }
  if (codigo === 'KeyF') usarMoto();
  if (codigo === 'KeyC') jugador.siempreCorre = !jugador.siempreCorre;
}
addEventListener('keydown', e => {
  if (!jugando) return;
  if (!e.repeat) accion(e.code);
  if (USADAS.test(e.code) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); jugador.teclas.add(e.code); }
});
addEventListener('keyup', e => jugador?.teclas.delete(e.code));
addEventListener('blur', () => jugador?.teclas.clear());

let antes = 0, repaso = 0;
document.body.classList.toggle('tactil', ES_TACTIL);
function cuadro(t) {
  const dt = Math.min(.05, (t - antes) / 1000); antes = t;
  if (jugando) { if (montado) { moto.avanzar(dt, jugador.teclas); Object.assign(jugador, { x: moto.x, y: moto.y, z: moto.z }); } else jugador.avanzar(dt); }
  if (moto) { modelo.poner(moto, montado && jugando ? dt : 0); modelo.motorista.visible = montado; }
  if (t - repaso > 400) { repaso = t; repasarSectores(); }
  moverSombra();
  if (montado) seguirMoto(dt); else jugador.aplicar(camara);
  if (jugando) { rotular(); ayudar(); }
  cielo.position.copy(camara.position);
  render.render(escena, camara);
}

try {
  indice = await pedir('indice.json');
  relieve = new Relieve(await pedir('relieve.json'), indice.relieve);
  relieve.pisos = indice.pisos; relieve.discos = indice.discos;
  jugador = new Jugador(relieve, indice.paseo);
  jugador.colocar(...INICIO);
  mats = await crearMateriales();
  ajustar(); lejania();
  if (ES_TACTIL) pararMandos = mandosTactiles({ vista: $('vista'), palanca: jugador.palanca, mirar, activo: () => jugando, pulsar: k => { accion(k); if (k === 'Space') jugador.teclas.add(k); }, soltar: k => jugador.teclas.delete(k) });
  await repasarSectores();
  $('estado').textContent = `${indice.tramo} · fase 0`;
  $('entrar').disabled = false;
  render.setAnimationLoop(cuadro);
  window.paseo = { jugador, render, sectores, poner, cuadro, usarMoto, get moto() { return moto; } }; // para las pruebas
} catch (e) {
  console.error(e);
  $('estado').textContent = 'No se ha podido cargar la ciudad. Recarga la página para volver a intentarlo.';
}
