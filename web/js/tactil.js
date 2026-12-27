// Mandos para pantalla táctil: palanca a la izquierda, mirar arrastrando y botones a la derecha.
export const ES_TACTIL = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('tactil');

export function mandosTactiles({ vista, palanca, mirar, pulsar, soltar, activo }) {
  const caja = document.getElementById('mandos'), base = document.getElementById('palanca'), bola = base.firstElementChild, R = 52;
  let mueve = null, x0 = 0, y0 = 0;
  const dedos = new Map(), poner = (a, l) => { palanca.a = a; palanca.l = l; bola.style.transform = `translate(${l * R}px, ${-a * R}px)`; };
  const parar = () => { mueve = null; dedos.clear(); poner(0, 0); base.classList.remove('usada'); };
  vista.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !activo()) return;
    e.preventDefault(); vista.setPointerCapture(e.pointerId);
    if (mueve === null && e.clientX < innerWidth * .42 && e.clientY > innerHeight * .3) { // la palanca nace donde se apoya el dedo
      mueve = e.pointerId; x0 = e.clientX; y0 = e.clientY;
      Object.assign(base.style, { left: x0 + 'px', top: y0 + 'px', bottom: 'auto' }); base.classList.add('usada');
    } else dedos.set(e.pointerId, [e.clientX, e.clientY]);
  });
  vista.addEventListener('pointermove', e => {
    if (e.pointerId === mueve) {
      const dx = (e.clientX - x0) / R, dy = (e.clientY - y0) / R, d = Math.max(1, Math.hypot(dx, dy));
      poner(-dy / d, dx / d);
    } else if (dedos.has(e.pointerId)) {
      const [x, y] = dedos.get(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]);
      mirar((e.clientX - x) * 2.2, (e.clientY - y) * 2.2);
    }
  });
  const fin = e => { if (e.pointerId === mueve) { mueve = null; poner(0, 0); base.classList.remove('usada'); base.removeAttribute('style'); } dedos.delete(e.pointerId); };
  vista.addEventListener('pointerup', fin); vista.addEventListener('pointercancel', fin);
  for (const b of caja.querySelectorAll('button')) {
    b.addEventListener('pointerdown', e => { e.preventDefault(); pulsar(b.dataset.tecla); });
    for (const t of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(t, () => soltar(b.dataset.tecla));
    b.addEventListener('contextmenu', e => e.preventDefault());
  }
  return parar;
}
