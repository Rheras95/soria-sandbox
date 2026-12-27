# Soria sandbox

Paseo por Soria en primera persona, en el navegador, hecho con datos abiertos. Nombre provisional.

**Estado:** planificación. Todavía no hay nada jugable.

- [Fases de la ciudad](docs/FASES.md)
- [Fuentes de datos](docs/DATOS.md)
- Zonas: [`datos/zonas.json`](datos/zonas.json)

Inspirado en [Ciudad del Cierzo](https://davidmartcresp.github.io/zaragoza-sandbox/) (Zaragoza). El código, los modelos y la identidad de este proyecto son propios: aquel no publica una licencia abierta y no se copia nada de él.

## Cómo trabajamos

1. Cada fase tiene una tarea (*issue*) en GitHub con su lista de comprobación.
2. Cada fase se hace en una rama `fase-N-nombre` y entra en `main` con una *pull request*.
3. `main` siempre funciona. Una fase se cierra cuando se ha recorrido en el navegador y cumple su «hecho cuando».
4. Al cerrar una fase se etiqueta la versión (`v0.1`, `v0.2`…).
