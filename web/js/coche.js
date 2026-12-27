// Utilitario de los años setenta, sin marca. Mira hacia +x; el origen está en el suelo, en el centro.
import * as THREE from 'three';

const mat = (c, extra) => new THREE.MeshPhongMaterial({ color: c, shininess: 45, ...extra });
const LARGO = 3.7, ANCHO = 1.46;

export function modeloCoche() {
  const g = new THREE.Group(), chapa = mat(0xb8923a, { flatShading: true }), negro = mat(0x1b1c1e), cromo = mat(0xa9adb0, { shininess: 90 }), vidrio = mat(0x26313a, { shininess: 100 }), faro = new THREE.MeshBasicMaterial({ color: 0xf3ead0 }), piloto = mat(0xa01c1c, { emissive: 0x400606 });
  const pon = (geo, m, x, y, z, padre = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); padre.add(o); return o; };
  const perfil = (pts, ancho, m) => { // silueta lateral estirada a lo ancho, con canto suave
    const s = new THREE.Shape(); pts.forEach(([x, y], k) => s[k ? 'lineTo' : 'moveTo'](x, y));
    return pon(new THREE.ExtrudeGeometry(s, { depth: ancho - .12, bevelEnabled: true, bevelThickness: .06, bevelSize: .05, bevelSegments: 2 }).translate(0, 0, -(ancho - .12) / 2), m, 0, 0, 0);
  };
  const arco = (cx, r) => Array.from({ length: 7 }, (_, k) => { const a = Math.PI * k / 6; return [cx - Math.cos(a) * r, .3 + Math.sin(a) * r]; });
  perfil([[-1.75, .34], ...arco(-1.12, .36), ...arco(1.14, .36), [1.76, .34], [1.8, .62], [1.72, .8], [.72, .9], [-1.3, .92], [-1.78, .84]], ANCHO, chapa);
  perfil([[-1.28, .9], [-.92, 1.32], [.12, 1.35], [.68, .9]], ANCHO - .16, vidrio);
  pon(new THREE.BoxGeometry(1.08, .06, ANCHO - .2), chapa, -.4, 1.375, 0);
  for (const z of [-1, 1]) { // montantes, manillas, molduras y espejos
    for (const [x, giro, l] of [[-1.1, -.72, .58], [-.34, 0, .44], [.4, .88, .7]]) { const o = pon(new THREE.BoxGeometry(.06, l, .03), chapa, x, 1.12, z * (ANCHO / 2 - .075)); o.rotation.z = giro; }
    pon(new THREE.BoxGeometry(3.2, .025, .02), cromo, 0, .66, z * (ANCHO / 2 + .055)); pon(new THREE.BoxGeometry(.13, .025, .03), cromo, -.24, .8, z * (ANCHO / 2 + .055)); pon(new THREE.BoxGeometry(.05, .09, .14), cromo, .52, .97, z * (ANCHO / 2 + .08));
    const f = pon(new THREE.CylinderGeometry(.1, .1, .04, 14), faro, 1.835, .68, z * .5); f.rotation.z = Math.PI / 2; pon(new THREE.TorusGeometry(.105, .016, 6, 16), cromo, 1.85, .68, z * .5).rotation.y = Math.PI / 2;
    pon(new THREE.BoxGeometry(.03, .13, .2), piloto, -1.835, .7, z * .54);
  }
  for (const x of [-1.85, 1.86]) pon(new THREE.BoxGeometry(.07, .09, ANCHO + .06), cromo, x, .43, 0);
  pon(new THREE.BoxGeometry(.03, .15, .62), negro, 1.82, .66, 0); pon(new THREE.BoxGeometry(.02, .1, .36), mat(0xe8e6de), -1.86, .55, 0);
  const ruedas = [[-1.12, -1], [-1.12, 1], [1.14, -1], [1.14, 1]].map(([x, z]) => {
    const eje = new THREE.Group(), r = new THREE.Group(); eje.position.set(x, .3, z * (ANCHO / 2 - .1)); eje.add(r); g.add(eje);
    pon(new THREE.CylinderGeometry(.3, .3, .17, 18).rotateX(Math.PI / 2), negro, 0, 0, 0, r); pon(new THREE.CylinderGeometry(.17, .17, .19, 10).rotateX(Math.PI / 2), cromo, 0, 0, 0, r); pon(new THREE.BoxGeometry(.24, .04, .2), negro, 0, 0, 0, r);
    return { eje, r, delante: x > 0 };
  });
  const conductor = new THREE.Group(); g.add(conductor); // se intuye tras el cristal
  const sombra = pon(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2).scale(LARGO * .55, 1, ANCHO * .62), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .34, depthWrite: false }), 0, .03, 0);
  const todo = new THREE.Group(), caja = new THREE.Group(); g.remove(sombra); caja.add(g); todo.add(caja, sombra); todo.rotation.order = 'YXZ';
  return {
    grupo: todo, motorista: conductor, pintar: c => chapa.color.set(c),
    poner(q, dt = 0) {
      todo.position.set(q.x, q.z, -q.y); todo.rotation.set(0, q.rumbo, q.cabeceo); caja.rotation.x = -q.inclina * .16;
      for (const { eje, r, delante } of ruedas) { r.rotation.z -= q.v * dt / .3; if (delante) eje.rotation.y = q.giro * .5; }
    },
  };
}
