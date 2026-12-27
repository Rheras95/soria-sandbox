// Moto y motorista, hechos con piezas sencillas. Mira hacia +x; el origen está en el suelo, entre las ruedas.
import * as THREE from 'three';

const mat = (c, extra) => new THREE.MeshPhongMaterial({ color: c, shininess: 30, flatShading: true, ...extra });

export function modeloMoto() {
  const g = new THREE.Group(), rojo = mat(0x9c2f28), negro = mat(0x1d1e20), metal = mat(0x8d9296), cuero = mat(0x33261f), ropa = mat(0x2f3b4c), tela = mat(0x3d3f45), piel = mat(0xc79a7c), casco = mat(0xe8e2d2);
  const pon = (geo, m, x, y, z, padre = g, rz = 0, rx = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); padre.add(o); return o; };
  const caja = (a, b, c) => new THREE.BoxGeometry(a, b, c), tubo = (r, l, r2 = r) => new THREE.CylinderGeometry(r2, r, l, 8), bola = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 10, 7).scale(sx, sy, sz);
  const ruedas = [-.68, .72].map(x => {
    const r = new THREE.Group(); r.position.set(x, .31, 0);
    pon(new THREE.TorusGeometry(.25, .065, 8, 20), negro, 0, 0, 0, r); pon(tubo(.055, .16), metal, 0, 0, 0, r, 0, Math.PI / 2);
    for (let k = 0; k < 5; k++) { const a = k * Math.PI / 5; pon(caja(.46, .02, .03), metal, 0, 0, 0, r, a); }
    return r;
  });
  // el tren delantero gira con el manillar
  const tren = new THREE.Group(); tren.position.set(.5, .85, 0); ruedas[1].position.set(.22, -.54, 0); tren.add(ruedas[1]); g.add(tren, ruedas[0]);
  for (const z of [-.09, .09]) pon(tubo(.025, .72), metal, .11, -.24, z, tren, .38);
  pon(caja(.36, .03, .17), rojo, .22, -.2, 0, tren, -.1); pon(tubo(.018, .66), negro, -.08, .2, 0, tren, 0, Math.PI / 2); pon(bola(.11, .8, 1, 1), metal, .12, .1, 0, tren);
  pon(new THREE.CircleGeometry(.085, 12), new THREE.MeshBasicMaterial({ color: 0xf3ead0 }), .215, .1, 0, tren).rotation.set(0, Math.PI / 2, 0);
  pon(caja(.62, .13, .16), negro, 0, .5, 0); pon(caja(.36, .32, .26), metal, .02, .4, 0); pon(bola(.2, 1.35, .72, .8), rojo, .2, .84, 0);
  pon(caja(.62, .1, .25), cuero, -.32, .8, 0, g, .04); pon(caja(.3, .12, .2), rojo, -.62, .74, 0, g, .22); pon(caja(.05, .08, .16), mat(0xb02020, { emissive: 0x500808 }), -.79, .76, 0);
  pon(tubo(.04, .8), metal, -.35, .3, .16, g, Math.PI / 2 + .08); for (const z of [-.12, .12]) pon(tubo(.025, .5), metal, -.45, .52, z, g, -.45);
  const m = new THREE.Group(); g.add(m); // motorista
  pon(caja(.24, .52, .38), ropa, -.2, 1.17, 0, m, -.22); pon(caja(.27, .16, .36), tela, -.28, .9, 0, m);
  pon(bola(.145, 1.08, 1, 1), casco, -.08, 1.6, 0, m); pon(caja(.05, .09, .2), negro, .065, 1.59, 0, m); pon(tubo(.055, .1), piel, -.11, 1.46, 0, m);
  for (const z of [-1, 1]) {
    pon(caja(.46, .14, .14), tela, -.07, .86, z * .17, m, -.12); pon(caja(.13, .46, .13), tela, .1, .6, z * .19, m, -.18); pon(caja(.26, .09, .11), negro, .1, .35, z * .2, m);
    pon(caja(.46, .1, .1), ropa, .1, 1.2, z * .24, m, -.32); pon(bola(.055), negro, .36, 1.08, z * .27, m);
  }
  const sombra = pon(new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2).scale(1.05, 1, .42), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .32, depthWrite: false }), 0, .03, 0);
  const todo = new THREE.Group(), balancin = new THREE.Group(); g.remove(sombra); balancin.add(g); todo.add(balancin, sombra);
  todo.rotation.order = 'YXZ';
  return {
    grupo: todo, motorista: m,
    poner(q, dt = 0) {
      todo.position.set(q.x, q.z, -q.y); todo.rotation.set(0, q.rumbo, q.cabeceo); balancin.rotation.x = q.inclina;
      tren.rotation.y = q.giro * .4 / (1 + Math.abs(q.v) * .15);
      for (const r of ruedas) r.rotation.z -= q.v * dt / .31;
    },
  };
}
