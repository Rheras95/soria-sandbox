import * as THREE from 'three';
import { Relieve } from './relieve.js';
import { crearMateriales } from './materiales.js';
import { construirSector } from './sector.js';
import { Jugador } from './jugador.js';

const CARGA = 260, DESCARGA = 340; // metros al centro del sector
const INICIO = [36, 17, Math.PI * .93]; // Plaza de San Blas y el Rosel, mirando a El Collado
const $ = id => document.getElementById(id);
const pedir = async (r, tipo = 'json') => {
  const p = await fetch('datos/' + r);
  if (!p.ok) throw new Error(`${r}: ${p.status}`);
  return p[tipo]();
};

const render = new THREE.WebGLRenderer({ canvas: $('vista'), antialias: true });
render.setPixelRatio(Math.min(devicePixelRatio, 1.75));
render.shadowMap.enabled = true;
render.shadowMap.type = THREE.PCFShadowMap;
render.shadowMap.autoUpdate = false; // el sol no se mueve: se recalcula al avanzar
const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(68, 1, .1, 1200);
const HORIZONTE = new THREE.Color(0xc9d9e4);
escena.fog = new THREE.Fog(HORIZONTE, 140, 460);

const cielo = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { bajo: { value: HORIZONTE }, alto: { value: new THREE.Color(0x3f7fc4) } },
  vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: 'uniform vec3 bajo, alto; varying float h; void main(){ gl_FragColor = vec4(mix(bajo, alto, pow(clamp(h, 0., 1.), .55)), 1.);\n#include <colorspace_fragment>\n}',
}));
escena.add(cielo, new THREE.HemisphereLight(0xdcebfa, 0x9c8a72, 1.9));
const sol = new THREE.DirectionalLight(0xfff0d6, 2.6), HACIA = new THREE.Vector3(-.42, .72, .55).normalize();
sol.castShadow = true;
sol.shadow.mapSize.set(2048, 2048);
Object.assign(sol.shadow.camera, { left: -75, right: 75, top: 75, bottom: -75, near: 1, far: 400 });
sol.shadow.bias = -.0006; sol.shadow.normalBias = .06;
escena.add(sol, sol.target);

const mats = crearMateriales(), sectores = new Map();
let indice, relieve, jugador, jugando = false, sombra = null;

function lejania() {
  const { x0, y0, paso, nx, ny } = indice.relieve;
  const g = new THREE.PlaneGeometry((nx - 1) * paso, (ny - 1) * paso, nx - 1, ny - 1).rotateX(-Math.PI / 2)
    .translate(x0 + (nx - 1) * paso / 2, 0, -(y0 + (ny - 1) * paso / 2));
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, relieve.altura(p.getX(k), -p.getZ(k)) - .8);
  g.computeVertexNormals();
  escena.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x9a917c })));
}

async function cargar(clave) {
  const s = { grupo: null, vivo: true };
  sectores.set(clave, s);
  try {
    const datos = await pedir(`s${clave}.json`);
    if (!s.vivo) return;
    s.grupo = construirSector(datos, clave, indice, relieve, mats);
    escena.add(s.grupo);
    jugador.anadirMuros(clave, datos.edificios.flatMap(e => e.k));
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

function ajustar() {
  render.setSize(innerWidth, innerHeight, false);
  camara.aspect = innerWidth / innerHeight; camara.updateProjectionMatrix();
}
addEventListener('resize', ajustar);

function poner(jugar) {
  jugando = jugar;
  $('portada').hidden = jugar; $('mira').hidden = !jugar;
  jugador.teclas.clear();
  if (!jugar) { $('entrar').textContent = 'Seguir'; $('estado').textContent = 'En pausa'; $('entrar').focus(); }
}
const capturar = () => { try { $('vista').requestPointerLock()?.catch?.(() => {}); } catch { /* se mira arrastrando */ } };
$('entrar').onclick = () => { poner(true); capturar(); };
$('vista').addEventListener('click', () => jugando && !document.pointerLockElement && capturar());
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && jugando) poner(false); });
addEventListener('pointermove', e => {
  if (jugando && (document.pointerLockElement || e.buttons)) jugador.mirar(e.movementX, e.movementY);
});
const USADAS = /^(Key[WASDR]|Arrow\w+|Space|Shift\w+)$/;
addEventListener('keydown', e => {
  if (!jugando) return;
  if (e.code === 'Escape') return poner(false);
  if (e.code === 'KeyR') jugador.colocar(...INICIO);
  if (USADAS.test(e.code) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); jugador.teclas.add(e.code); }
});
addEventListener('keyup', e => jugador?.teclas.delete(e.code));
addEventListener('blur', () => jugador?.teclas.clear());

let antes = 0, repaso = 0;
function cuadro(t) {
  const dt = Math.min(.05, (t - antes) / 1000); antes = t;
  if (jugando) jugador.avanzar(dt);
  if (t - repaso > 400) { repaso = t; repasarSectores(); }
  moverSombra();
  jugador.aplicar(camara);
  cielo.position.copy(camara.position);
  render.render(escena, camara);
}

try {
  indice = await pedir('indice.json');
  relieve = new Relieve(await pedir('relieve.bin', 'arrayBuffer'), indice.relieve);
  jugador = new Jugador(relieve, indice.paseo);
  jugador.colocar(...INICIO);
  ajustar(); lejania();
  await repasarSectores();
  $('estado').textContent = `${indice.tramo} · fase 0`;
  $('entrar').disabled = false;
  render.setAnimationLoop(cuadro);
  window.paseo = { jugador, render, sectores, poner, cuadro }; // para las pruebas
} catch (e) {
  console.error(e);
  $('estado').textContent = 'No se ha podido cargar la ciudad. Recarga la página para volver a intentarlo.';
}
