import * as THREE from 'three';
import { materialSuelo } from './materiales.js';

const MUROS_VIEJOS = [0xd9c49a, 0xe3d3b0, 0xcfae7c, 0xb99467, 0xe8dcc4, 0xc98f6a, 0xd6c8ae, 0xbfa27a];
const MUROS_NUEVOS = [0xa35c43, 0xb8724f, 0xe0d6c2, 0xcdb591, 0x96543f, 0xd8cbb4, 0xbd9a74];
const TEJAS = [0xa9583a, 0x9c4f36, 0xb5684a, 0x8f4a35];
const color = new THREE.Color();

class Malla {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; this.i = []; }
  vertice(x, y, z, n, c, u = 0, v = 0) {
    this.p.push(x, z, -y); this.n.push(n[0], n[2], -n[1]); this.c.push(c.r, c.g, c.b); this.u.push(u, v);
  }
  // esquinas en orden antihorario vistas desde fuera: [x, y, z, u, v]
  cara(e, n, c) {
    const b = this.p.length / 3;
    for (const [x, y, z, u, v] of e) this.vertice(x, y, z, n, c, u, v);
    this.i.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  geometria() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setIndex(this.i);
    return g;
  }
}

function barandilla() {
  const m = new Malla(), c = color.set(0xffffff).clone();
  const caja = (x0, x1, y0, y1, z0, z1) => {
    m.cara([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], c);
    m.cara([[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], [0, 1, 0], c);
    m.cara([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0], c);
    m.cara([[x0, y1, z0], [x0, y0, z0], [x0, y0, z1], [x0, y1, z1]], [-1, 0, 0], c);
    m.cara([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1], c);
    m.cara([[x0, y1, z0], [x1, y1, z0], [x1, y0, z0], [x0, y0, z0]], [0, 0, -1], c);
  };
  // x a lo largo del muro, y = 0 en el muro y negativa hacia la calle
  caja(-.8, .8, -.5, 0, -.1, 0);
  caja(-.8, .8, -.5, -.46, .96, 1); caja(-.8, -.76, -.5, 0, .96, 1); caja(.76, .8, -.5, 0, .96, 1);
  for (let k = 0; k <= 10; k++) caja(-.8 + k * .158, -.78 + k * .158, -.49, -.47, 0, .97);
  for (const x of [-.79, .77]) for (const y of [-.33, -.17]) caja(x, x + .02, y, y + .02, 0, .97);
  return m.geometria();
}
export const BALCON = barandilla();
const TRONCO = new THREE.CylinderGeometry(.13, .2, 3, 6).translate(0, 1.5, 0);
const COPA = new THREE.IcosahedronGeometry(1, 1);

function edificio(e, mallas, balcones, { bajo, planta }) {
  const viejo = !e.anyo || e.anyo < 1945;
  const paleta = viejo ? MUROS_VIEJOS : MUROS_NUEVOS;
  const muro = new THREE.Color(paleta[e.s % paleta.length]).multiplyScalar(.94 + (e.s % 13) / 100);
  const medianera = muro.clone().lerp(color.set(0xa89c8a), .6);
  const teja = new THREE.Color(TEJAS[e.s % TEJAS.length]);
  const cubierta = e.p ? teja : new THREE.Color(0x9a9084);
  const conBalcon = viejo || e.s % 3 === 0;
  const zb = e.z + bajo;

  for (const [tipo, x1, y1, x2, y2, base] of e.m) {
    const largo = Math.hypot(x2 - x1, y2 - y1), ux = (x2 - x1) / largo, uy = (y2 - y1) / largo;
    const n = [uy, -ux, 0], vanos = largo < 1.7 ? 0 : Math.max(1, Math.round(largo / 2.7));
    const c = tipo === 'm' ? medianera : muro;
    // de d a h: vanos que ocupa el paño (por defecto, el muro entero)
    const pano = (malla, z0, z1, v0, v1, d = 0, h = vanos || 1) => {
      if (z1 - z0 < .01 || h <= d) return;
      const en = k => [x1 + (x2 - x1) * k / (vanos || 1), y1 + (y2 - y1) * k / (vanos || 1)];
      const a = en(d), b = en(h);
      mallas[malla].cara([[...a, z0, d, v0], [...b, z0, h, v0], [...b, z1, h, v1], [...a, z1, d, v1]], n, c);
    };
    if (!vanos || tipo === 'm') pano('liso', base, e.t, 0, 0);
    else {
      const cierre = Math.min(zb, e.t);
      if (base < e.z + 1) {
        const v0 = (base - e.z) / bajo, v1 = (cierre - e.z) / bajo;
        if (tipo === 'p') pano('liso', base, cierre, 0, 0);
        else { // un portal por fachada y locales en el resto
          const q = e.s % vanos;
          pano('comercio', base, cierre, v0, v1, 0, q);
          pano('portal', base, cierre, v0, v1, q, q + 1);
          pano('comercio', base, cierre, v0, v1, q + 1, vanos);
        }
      } else pano('liso', base, cierre, 0, 0);
      // si un vecino tapa parte del muro, las ventanas empiezan en la primera planta entera
      const primera = Math.max(0, Math.ceil((base - zb) / planta - .05)), z0 = zb + primera * planta;
      const hueco = conBalcon && tipo === 'c' ? 'balcon' : 'ventana';
      if (base > zb) pano('liso', base, Math.min(z0, e.t), 0, 0);
      pano(hueco, z0, e.t, 0, (e.t - z0) / planta);
      if (hueco === 'balcon' && largo > 2.4) {
        const giro = Math.atan2(uy, ux);
        for (let k = primera; k < e.n - 1; k++) for (let v = 0; v < vanos; v++) {
          const s = (v + .5) / vanos;
          balcones.push([x1 + (x2 - x1) * s, y1 + (y2 - y1) * s, zb + k * planta + .06, giro]);
        }
      }
    }
    if (e.p && tipo !== 'm' && largo > .3) { // alero
      const o = .45, a = [x1 + n[0] * o, y1 + n[1] * o], b = [x2 + n[0] * o, y2 + n[1] * o], z = e.t, w = z - .19;
      mallas.liso.cara([[...a, w + .12], [...b, w + .12], [x2, y2, z], [x1, y1, z]], [n[0] * .4, n[1] * .4, .92], teja);
      mallas.liso.cara([[...a, w], [...b, w], [...b, w + .12], [...a, w + .12]], n, teja);
      mallas.liso.cara([[x1, y1, w], [x2, y2, w], [...b, w], [...a, w]], [0, 0, -1], medianera);
    }
  }
  for (const [v, idx] of e.r) {
    const m = mallas.liso;
    for (let k = 0; k < idx.length; k += 3) {
      const t = [idx[k], idx[k + 1], idx[k + 2]].map(i => [v[i * 3], v[i * 3 + 1], v[i * 3 + 2]]);
      const a = t[1].map((q, i) => q - t[0][i]), b = t[2].map((q, i) => q - t[0][i]);
      let n = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
      if (n[2] < 0) { n = n.map(q => -q); t.reverse(); }
      const l = Math.hypot(...n) || 1, i0 = m.p.length / 3;
      for (const q of t) m.vertice(...q, n.map(q => q / l), cubierta);
      m.i.push(i0, i0 + 1, i0 + 2);
    }
  }
}

function suelo(datos, i, j, lado, relieve) {
  const px = 1024, c = document.createElement('canvas');
  c.width = c.height = px;
  const g = c.getContext('2d'), esc = px / lado;
  g.fillStyle = '#000'; g.fillRect(0, 0, px, px);
  for (const [capa, tono] of [['hierba', '#0f0'], ['adoquin', '#00f'], ['asfalto', '#f00']]) {
    g.fillStyle = tono;
    for (const p of datos.suelo[capa] ?? []) {
      g.beginPath();
      for (const a of p) {
        for (let k = 0; k < a.length; k += 2) g[k ? 'lineTo' : 'moveTo']((a[k] - i * lado) * esc, px - (a[k + 1] - j * lado) * esc);
        g.closePath();
      }
      g.fill('evenodd');
    }
  }
  const mapa = new THREE.CanvasTexture(c);
  mapa.anisotropy = 8;
  const n = 40, geo = new THREE.PlaneGeometry(lado, lado, n, n).rotateX(-Math.PI / 2).translate((i + .5) * lado, 0, -(j + .5) * lado);
  const p = geo.attributes.position;
  for (let k = 0; k < p.count; k++) p.setY(k, relieve.altura(p.getX(k), -p.getZ(k)));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, materialSuelo(mapa));
  m.receiveShadow = true;
  return m;
}

// Geometría sin materiales: la usa el juego y también el render de Blender.
export function geometriaSector(datos, indice) {
  const mallas = Object.fromEntries(['balcon', 'ventana', 'comercio', 'portal', 'liso'].map(k => [k, new Malla()]));
  const balcones = [];
  for (const e of datos.edificios) edificio(e, mallas, balcones, indice);
  return { mallas, balcones };
}

export function construirSector(datos, clave, indice, relieve, mats) {
  const [i, j] = clave.split('_').map(Number), grupo = new THREE.Group();
  const { mallas, balcones } = geometriaSector(datos, indice);
  for (const [k, m] of Object.entries(mallas)) {
    if (!m.i.length) continue;
    const malla = new THREE.Mesh(m.geometria(), mats[k]);
    malla.castShadow = malla.receiveShadow = true;
    grupo.add(malla);
  }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), eje = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1);
  if (balcones.length) {
    const inst = new THREE.InstancedMesh(BALCON, mats.hierro, balcones.length);
    balcones.forEach(([x, y, z, a], k) => inst.setMatrixAt(k, m4.compose(new THREE.Vector3(x, z, -y), q.setFromAxisAngle(eje, a), uno)));
    inst.castShadow = true;
    grupo.add(inst);
  }
  if (datos.arboles.length) {
    const t = new THREE.InstancedMesh(TRONCO, mats.tronco, datos.arboles.length);
    const h = new THREE.InstancedMesh(COPA, mats.copa, datos.arboles.length * 3);
    datos.arboles.forEach(([x, y], k) => {
      const z = relieve.altura(x, y), s = .85 + (Math.abs(x * 7 + y * 13) % 1) * .4;
      t.setMatrixAt(k, m4.compose(new THREE.Vector3(x, z, -y), q.identity(), new THREE.Vector3(s, s, s)));
      [[0, 4.3, 0, 1.9], [.9, 3.6, .5, 1.3], [-.7, 3.7, -.8, 1.4]].forEach(([dx, dy, dz, r], l) => {
        h.setMatrixAt(k * 3 + l, m4.compose(new THREE.Vector3(x + dx * s, z + dy * s, -y + dz * s), q.setFromAxisAngle(eje, x + l), new THREE.Vector3(r * s, r * s, r * s)));
        h.setColorAt(k * 3 + l, color.setHSL(.25 + (k % 5) * .008, .38, .3 + l * .025));
      });
    });
    for (const m of [t, h]) { m.castShadow = m.receiveShadow = true; grupo.add(m); }
  }
  const s = suelo(datos, i, j, indice.lado, relieve);
  grupo.add(s);
  grupo.userData.liberar = () => {
    grupo.traverse(o => {
      if (o.isInstancedMesh) o.dispose();
      else if (o.isMesh) o.geometry.dispose();
    });
    s.material.map.dispose(); s.material.dispose();
  };
  return grupo;
}
