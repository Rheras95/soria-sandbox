// Señales del juego dentro de la calle: aros de paso, rombos sobre los personajes y escudos escondidos.
import * as THREE from 'three';
import { ESCUDOS, PERSONAJES } from './misiones.js';

export class Marcas {
  constructor(escena, relieve) {
    this.relieve = relieve; const luz = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { tono: { value: new THREE.Color(0xff7a45) }, t: { value: 0 } },
      vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 tono; uniform float t; varying vec2 u; void main(){ float a = pow(1. - u.y, 2.2) * .4 + .14 * smoothstep(.06, 0., abs(fract(u.y * 2. - t * .5) - .5)) * (1. - u.y); gl_FragColor = vec4(tono, a); }' });
    this.luz = luz; this.columna = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 5, 40, 1, true).translate(0, 2.5, 0), luz);
    this.aro = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 6, 48).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb07a }));
    const rombo = new THREE.OctahedronGeometry(.17).scale(1, 1.5, 1), mr = this.mr = new THREE.MeshBasicMaterial({ color: 0xffb454 });
    this.rombos = Object.entries(PERSONAJES).map(([id, p]) => { const o = new THREE.Mesh(rombo, mr); o.position.set(p.x, relieve.piso(p.x, p.y) + 2.25, -p.y); o.userData = { id, z: o.position.y }; return o; });
    this.objetivo = new THREE.Mesh(rombo.clone().scale(1.7, 1.7, 1.7), new THREE.MeshBasicMaterial({ color: 0xff5a4a }));
    const s = new THREE.Shape(); s.moveTo(-.3, .34); s.lineTo(.3, .34); s.lineTo(.3, -.05); s.quadraticCurveTo(.28, -.3, 0, -.42); s.quadraticCurveTo(-.28, -.3, -.3, -.05);
    const g = new THREE.ExtrudeGeometry(s, { depth: .05, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 1 }), oro = new THREE.MeshPhongMaterial({ color: 0xe2b23c, emissive: 0x6b4a08, shininess: 90 });
    this.escudos = ESCUDOS.map(([x, y]) => { const o = new THREE.Mesh(g, oro); o.position.set(x, relieve.piso(x, y) + 1.25, -y); return o; });
    escena.add(this.columna, this.aro, this.objetivo, ...this.rombos, ...this.escudos);
  }
  cuadro(t, partida) {
    const p = partida.paso, suelo = p?.tipo === 'ir', l = partida.ladron; this.luz.uniforms.t.value = t;
    this.columna.visible = this.aro.visible = suelo;
    if (suelo) { const z = this.relieve.piso(p.x, p.y), r = Math.min(p.r, 4); this.columna.position.set(p.x, z - .4, -p.y); this.columna.scale.set(r, 1, r); this.aro.position.set(p.x, z + .25 + Math.sin(t * 2.5) * .12, -p.y); this.aro.scale.setScalar(r); }
    this.objetivo.visible = !!l || p?.tipo === 'foto';
    if (this.objetivo.visible) { const [x, y, z] = l ? [l.x, l.y, 2.5] : [p.x, p.y, p.z + 4.5]; this.objetivo.position.set(x, this.relieve.piso(x, y) + z + Math.sin(t * 3) * .12, -y); this.objetivo.rotation.y = t * 2; }
    for (const o of this.rombos) { const m = !partida.mision && partida.oferta(o.userData.id); o.visible = !!m && !partida.hechas.has(m.id); o.rotation.y = t * 1.6; o.position.y = o.userData.z + Math.sin(t * 2.4) * .07; }
    this.escudos.forEach((o, k) => { o.visible = !partida.escudos.has(k); o.rotation.y = t * 1.3 + k; });
  }
}
