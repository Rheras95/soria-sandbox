# Fases

Los límites están en `datos/zonas.json`. Son rectángulos de trabajo, no barrios oficiales. Las cifras salen de OpenStreetMap (27/12/2026) con `python herramientas/contar_zonas.py`.

| Fase | Zona | Tamaño aprox. | Edificios | Árboles en el mapa | Versión |
|---|---|---|---|---|---|
| 0 | Cimientos: datos, motor y una calle de prueba | El Collado | – | – | v0.1 |
| 1 | Centro histórico | 0,6 × 0,6 km | 289 | 32 | v0.2 |
| 2 | La Dehesa y el ensanche | 0,9 × 0,8 km | 284 | 126 | v0.3 |
| 3 | San Pedro, el Mirón y el Duero | 0,9 × 0,8 km | 179 | 1 | v0.4 |
| 4 | El Castillo, San Polo y San Saturio | 1,2 × 1,3 km | 72 | 2 | v0.5 |
| 5 | Barrios del norte, oeste y sur | el resto | 935 | 179 | v0.6 |
| 6 | Pulido y publicación | toda la ciudad | – | – | v1.0 |

La fase 5 se dividirá al llegar a ella: tiene más de la mitad de los edificios.

## Fase 0 · Cimientos
- Programa que descarga y convierte los datos (OSM, Catastro, relieve) y se puede repetir.
- Motor 3D: suelo con relieve, edificios, calles, andar y chocar con las paredes.
- Carga por sectores, para que las fases siguientes solo añadan zonas.
- Comprobación automática en GitHub.

**Hecho cuando:** se puede recorrer El Collado a pie, con fluidez y con las cuestas y alturas reales.

## Fase 1 · Centro histórico
- Monumentos propios: Santo Domingo, San Juan de Rabanera, Palacio de los Condes de Gómara, Santa María la Mayor, Palacio de la Audiencia y Plaza Mayor.
- Fachadas, soportales, tejados de teja, comercios, farolas y peatones.
- Minimapa, nombre de la calle, plano con viaje rápido y hora del día.

**Hecho cuando:** se puede ir andando de Santo Domingo a la Plaza Mayor y se reconocen los monumentos.

## Fase 2 · La Dehesa y el ensanche
- Alameda de Cervantes con su arbolado, Museo Numantino y estación de autobuses.
- Tráfico y primer vehículo conducible.

**Hecho cuando:** se puede cruzar la Dehesa a pie y conducir por las calles de alrededor.

## Fase 3 · San Pedro, el Mirón y el Duero
- Concatedral de San Pedro, puente medieval, arcos de San Juan de Duero y ermita del Mirón.
- Río, orillas y vegetación. El mapa apenas trae árboles aquí: habrá que generarlos.

**Hecho cuando:** se puede bajar del centro al río, cruzar el puente y entrar en el claustro.

## Fase 4 · El Castillo, San Polo y San Saturio
- Ruinas y mirador del Castillo, Nuestra Señora del Espino, San Polo y ermita de San Saturio sobre la roca.
- Paseo de la ribera completo. Es la fase con más relieve y menos edificios.

**Hecho cuando:** se puede ir de San Polo a San Saturio por la orilla y ver la ciudad desde el mirador.

## Fase 5 · Barrios
- Resto de la ciudad con edificios genéricos correctos en planta y altura.
- Revisar si se amplía el límite sur, que ahora corta la ciudad en la latitud 41,752.

**Hecho cuando:** se puede recorrer la ciudad sin huecos.

## Fase 6 · Pulido y publicación
- Sonido, móvil y mando táctil, rendimiento, créditos y ayuda.
- Publicación en la web.

**Hecho cuando:** funciona en ordenador y en móvil desde una dirección pública.
