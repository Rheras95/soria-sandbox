# Soria: Vice City

- Leer `MASTER.md` antes de empezar: es la referencia única. Actualizarlo con cada decisión y al cerrar cada fase.
- Todo pasa por la aprobación del usuario. No hacer push, publicar, crear tareas en GitHub ni abrir una fase sin su sí.
- Un push por fase, con los renders terminados y aprobados. Entre medias, commits locales en `fase-N-nombre`.
- Trabajar solo en la fase abierta.
- Textos, nombres y mensajes de commit en español.
- `datos/zonas.json` es la única fuente de los límites de las zonas.
- Street View: no descargar, capturar, calcar ni analizar sus imágenes con programas.
- Las reglas del juego (encargos, premios, personajes) van en `web/js/misiones.js`, sin pantalla, para poder probarlas. Tras convertir datos, pasar `herramientas/plano.py`.
- No copiar nada de «Ciudad del Cierzo».
- Tras cambiar datos o movimiento, pasar `node --test pruebas/recorrido.mjs pruebas/huecos.mjs pruebas/juego.mjs`. Sin npm ni compilación.
- Cada fachada reconocible lleva ficha en `datos/fichas.json`, hecha mirando su foto. Comparar foto y juego antes de darla por buena.
- Los monumentos van en `web/js/plaza.js` y se activan con `mon` en su ficha. Las piezas comunes, en `web/js/piezas.js`.
