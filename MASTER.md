# Documento maestro · Soria: Vice City

Referencia única del proyecto: qué se hace, cómo, en qué punto está y por qué se decidió. Si otro documento lo contradice, manda este. Actualizado: 27/12/2026.

## 1. Estado

| | |
|---|---|
| Fase abierta | Ninguna. La fase 0 está **aprobada y cerrada (v0.1)**. La fase 1 espera el sí del usuario |
| Construido | **Videojuego** sobre El Collado y la Plaza Mayor: seis encargos, doce escudos, moto, coche, peatones, plano, radio y hora del día. Debajo, el paseo por El Collado y alrededores: 518 edificios del Catastro, relieve, choques y carga por sectores. Fachadas de la calle según foto. Plaza Mayor, mercado e iglesias modelados aparte. Once renders en `renders/fase-0/` |
| Repositorio | https://github.com/Rheras95/soria-sandbox (**público** desde el 27/12/2026) |
| Web | https://rheras95.github.io/soria-sandbox/ · se actualiza sola con cada push a `main` si pasan las pruebas |

## 2. Qué es

Un videojuego de mundo abierto por Soria, en primera persona y en el navegador, con la ciudad real. Se llama «Soria: Vice City»; el repositorio conserva el nombre `soria-sandbox`. Inspirado en [Ciudad del Cierzo](https://davidmartcresp.github.io/zaragoza-sandbox/) (Zaragoza), sin copiar su código, modelos, textos ni identidad: no publica una licencia abierta.

## 3. Normas de trabajo

1. **Todo pasa por la aprobación del usuario**: abrir una fase, dar por bueno un monumento, cambiar el plan, subir a GitHub y publicar.
2. **Un push por fase**, cuando sus renders estén terminados y aprobados. Entre medias se guarda en commits locales.
3. Cada fase va en una rama `fase-N-nombre`.
4. Este documento se actualiza con cada decisión y al cerrar cada fase.
5. Los datos se generan con scripts repetibles, no a mano.
6. Lo inventado (fachadas, comercios, árboles generados) se declara en los créditos.

## 4. Fases
Los límites están en `datos/zonas.json`. Son rectángulos de trabajo, no barrios oficiales. Las cifras salen de OpenStreetMap (27/12/2026) con `python herramientas/contar_zonas.py`.

| Fase | Zona | Tamaño aprox. | Edificios | Árboles en el mapa | Versión |
|---|---|---|---|---|---|
| 0 | Cimientos: datos, motor y una calle de prueba | El Collado | – | – | v0.1 |
| 1 | Centro histórico | 0,6 × 0,6 km | 289 | 32 | v0.2 |
| 2 | La Dehesa y el ensanche | 0,9 × 0,8 km | 284 | 126 | v0.3 |
| 3 | San Pedro, el Mirón y el puente | 0,9 × 0,8 km | 179 | 1 | v0.4 |
| 4 | El Castillo y el Espino | 0,8 × 0,6 km | 57 | 2 | v0.5 |
| 5 | Barrios del norte, oeste y sur | el resto | 935 | 179 | v0.6 |
| 6 | Río Duero y San Saturio | 1,2 × 1,3 km | 15 | 0 | v0.7 |
| 7 | Las Camaretas (Golmayo) | 2,3 × 2,0 km | 325 | sin contar | v0.8 |
| 8 | Las Casas | 1,4 × 1,6 km | 253 | sin contar | v0.9 |
| 9 | Pulido y publicación | toda la ciudad | – | – | v1.0 |

Camaretas y Las Casas se contaron aparte en OpenStreetMap, porque quedan fuera del fichero descargado. Hay que ampliarlo antes de la fase 7.

La fase 5 se dividirá al llegar a ella: tiene más de la mitad de los edificios.

### Fase 0 · Cimientos
- [x] Programas que descargan y convierten los datos (OSM, Catastro, relieve) y se pueden repetir.
- [x] Motor 3D: suelo con relieve, edificios, calles, andar y chocar con las paredes.
- [x] Carga por sectores de 100 m, para que las fases siguientes solo añadan zonas.
- [x] Comprobación automática escrita. Se ejecutará en GitHub con el primer push.
- [x] Renders en Blender con la misma geometría del juego.
- [x] Aprobación del usuario (27/12/2026).

**Hecho cuando:** se puede recorrer El Collado a pie, con fluidez y con las cuestas y alturas reales.

**Rehecha el 27/12/2026** tras la primera revisión del usuario («no identifico ningún lugar»). Qué estaba mal:
- Las fachadas eran sorteadas. Ahora hay 96 fichas hechas mirando la foto de cada edificio (`datos/fichas.json`): color, material, huecos por planta, balcones, miradores, carpintería y soportal.
- Se leía mal el Catastro: las franjas y salientes con menos plantas **vuelan sobre la calle** (soportales y miradores) y no cuentan la planta baja. Se apoyaban en el suelo como muros.
- No había texturas de verdad. Ahora piedra, ladrillo, enfoscado, teja y pavimento son fotográficos (Poly Haven, CC0).
- Luz más apagada, de tarde nublada, y título nuevo.

**Plaza Mayor revisada el 27/12/2026** con unas 60 fotos de Wikimedia Commons. Se modela aparte en `web/js/plaza.js`:

| Edificio | Qué se ha reproducido de las fotos |
|---|---|
| Ayuntamiento (Doce Linajes) | 13 arcos sobre andén elevado, 3 escalinatas con pretiles y 6 farolas, 11 balcones en grupos de 3, 5 y 3 con frontones, 12 ventanas, escudo redondo y 14 remates |
| Santa María la Mayor | Portada románica con arquivoltas, columnas y tejaroz de canecillos; ventanas, bajantes, contrafuertes con pináculos; estatua de Leonor |
| Torre de Doña Urraca | Mampostería con esquinas de sillar, puerta, dos balcones, relieve superior y muro contiguo con puerta en arco y reja |
| Audiencia | 5 arcos, balcón corrido, 4 balcones con frontón, reloj y campanario de hierro |
| Casa del Común | 4 vanos en arco por planta, balcón corrido, portón y Arco del Cuerno |
| Fuente de los Leones | Vaso con pilares y cadenas, peñasco, dos leones y obelisco con piña |

**Tercera revisión (27/12/2026):**
- **Huecos entre edificios:** los muros se cortan exactamente donde empieza el vecino, y se cierran las rendijas de menos de 1,5 m del Catastro. `pruebas/huecos.mjs` lanza 20.160 rayos y falla si se ve un edificio por dentro.
- **Plazas inventadas:** solo es calle lo que está junto a una vía, plaza o parque del mapa. El resto son fincas: suelo de tierra y tapia. Las excepciones se declaran en `publico` (`datos/tramos.json`).
- **Arco del Cuerno:** es un paso real bajo la Casa del Común y ahora se cruza (`paso` en su ficha).
- **La Tarta** (plaza de San Blas y el Rosel): monumento a los Doce Linajes, con sus doce losas y la farola. También la estatua de Gerardo Diego y el Casino en rojo.
- **Moverse:** correr siempre (C) y moto (F), con cámara detrás. En móvil, palanca, arrastrar para mirar y botones.

**Cuarta revisión (27/12/2026): mercado moderno y edificios que no correspondían.**
- **Causa:** solo 96 de los 518 edificios tenían ficha; los otros 422 se vestían al azar. El Catastro sí traía ya el mercado de 2017, pero se dibujaba con una fachada antigua sorteada.
- **Fichas:** 349, todas con su foto oficial delante. Cubren la zona de juego salvo 4 edificios sin foto: 4438001, 4438011, 4340130 y 4739427.
- **Mercado Municipal (2017):** lamas verticales, caja oscura en voladizo, porche rojo con mural, letras «mm!», cuerpo de instalaciones y pasarela al anexo. El dibujo del mural es propio, no copia el real. Alturas sacadas de proporciones en fotos.
- **Iglesias:** el Catastro las cuenta como de una planta y salían como casas bajas. Rehechas San Juan de Rabanera, San José y San Francisco. La Diputación lleva frontón y balcón central; faltan sus estatuas.
- **Cotejo con OpenStreetMap:** ninguna diferencia de plantas en la zona de juego.
- **Límite:** cada planta lleva un solo tipo de hueco. Si una fachada mezcla miradores y ventanas en el mismo piso, se dibuja el que domina. Muchas fotos son de hacia 2014-2016.
- **Por comprobar en la calle:** el Catastro da por ruinoso el 4340517 y por deteriorados otros 14; pueden haber cambiado.

**Videojuego (27/12/2026), pedido por el usuario.** Se adelantan a la fase 0 el minimapa, el plano y los peatones (eran de la fase 1), el primer coche (fase 2) y el sonido (fase 9). No se ha abierto ninguna zona nueva.

| Encargo | Quién | Qué hay que hacer | Premio |
|---|---|---|---|
| Recién llegado | Remedios, la Tarta | Fuente de los Leones, Arco del Cuerno y presentarse a Blas | 40 € |
| Torreznos calientes | Blas, Plaza Mayor | Cuatro repartos en 2:30 | 120 € |
| Postales de Soria | Elvira, El Collado | Cuatro fotos encuadradas | 100 € |
| El carterista del Collado | Cabo Frías, plaza de Ramón Benito Aceña | Alcanzarlo a pie en 1:50 | 150 € |
| Vuelta al Collado | Tino, plaza de San Esteban | Carrera con aros; oro en 72 s, plata en 92 s | 110 € y 50 € por el oro |
| La receta | Remedios, de noche | Huir de tres forasteros hasta el Ayuntamiento | 300 € |

- **Libre:** doce escudos escondidos (10 € cada uno, 200 € el último), coche por 250 €, viaje rápido, hora del día y dos emisoras. Atropellar cuesta 10 €.
- **Inventado:** personajes, historias, precios, emisoras y música. El sonido se calcula en el navegador, sin grabaciones.
- **Dónde está:** reglas en `misiones.js`; gente en `gente.js`; calles por las que se anda en `red.js` y `datos/plano.json`; plano en `mapa.js`; señales en `marcas.js`; cielo y noche en `ambiente.js`; sonido en `sonido.js`; coche en `coche.js`.
- **Sin hacer:** tráfico, interiores y conductor visible en el coche. Peatones y personajes no proyectan sombra real, solo una mancha.

**Sin hacer o estimado en la plaza:** la torre románica de la iglesia (lado norte) y los escudos del ábside, por falta de fotos claras; las medidas de altura salen de proporciones en las fotos; pretil y escultura de acero están situados a ojo.

**Aproximado en esta fase:**
- El Catastro da plantas, no metros (se supone 3,8 m en la baja y 3,05 m en las demás).
- En las fichas, el número exacto de huecos por planta sale del ancho del muro, no de contarlos en la foto. Las tiendas son genéricas, sin rótulos.
- Las fotos del Catastro son de años distintos: algún edificio puede haber cambiado de color o de local.
- Fuera de la zona de juego, las fachadas que se ven a lo lejos siguen siendo supuestas, con los tonos del centro.

### Fase 1 · Centro histórico
- Monumentos propios: Santo Domingo, San Juan de Rabanera, Palacio de los Condes de Gómara, Santa María la Mayor, Palacio de la Audiencia y Plaza Mayor.
- Fachadas, soportales, tejados de teja, comercios, farolas y peatones.
- Minimapa, nombre de la calle, plano con viaje rápido y hora del día.

**Hecho cuando:** se puede ir andando de Santo Domingo a la Plaza Mayor y se reconocen los monumentos.

### Fase 2 · La Dehesa y el ensanche
- Alameda de Cervantes con su arbolado, Museo Numantino y estación de autobuses.
- Tráfico y primer vehículo conducible.

**Hecho cuando:** se puede cruzar la Dehesa a pie y conducir por las calles de alrededor.

### Fase 3 · San Pedro, el Mirón y el puente
- Concatedral de San Pedro, puente medieval, arcos de San Juan de Duero y ermita del Mirón.
- El río a su paso por el puente. El resto de la ribera va en la fase 6.

**Hecho cuando:** se puede bajar del centro al río, cruzar el puente y entrar en el claustro.

### Fase 4 · El Castillo y el Espino
- Ruinas y mirador del Castillo, parque y Nuestra Señora del Espino.
- Mucho relieve y pocos edificios.

**Hecho cuando:** se puede subir andando al mirador y ver la ciudad desde arriba.

### Fase 5 · Barrios
- Resto de la ciudad con edificios genéricos correctos en planta y altura.
- Revisar si se amplía el límite sur, que ahora corta la ciudad en la latitud 41,752.

**Hecho cuando:** se puede recorrer la ciudad sin huecos.

### Fase 6 · Río Duero y San Saturio
- Agua, orillas, paseos y vegetación de ribera. El mapa no trae árboles aquí: habrá que generarlos.
- San Polo y ermita de San Saturio sobre la roca. Es el monumento con más trabajo de relieve.

**Hecho cuando:** se puede ir por la orilla desde el puente hasta San Saturio, pasando por San Polo.

### Fase 7 · Las Camaretas
- Urbanización, centro cívico, polideportivo y centro comercial. Pertenece a Golmayo, así que usa otro fichero del Catastro.
- Carretera de unión con Soria y su entorno.

**Hecho cuando:** se puede ir en vehículo desde Soria y recorrer la urbanización.

### Fase 8 · Las Casas
- Núcleo de casas bajas al noroeste y su carretera de unión con Soria.

**Hecho cuando:** se puede llegar desde Soria y recorrer el pueblo.

### Fase 9 · Pulido y publicación
- Sonido, móvil y mando táctil, rendimiento, créditos y ayuda.
- Publicación en la web.

**Hecho cuando:** funciona en ordenador y en móvil desde una dirección pública.

### Cierre de cada fase
1. Enseño el resultado en el navegador y los renders de Blender.
2. El usuario aprueba o pide cambios.
3. Con la aprobación: commit, push a GitHub y etiqueta de versión.
4. Se anota el cierre en el diario de este documento.

## 5. Fuentes

| Fuente | Para qué | Estado | Condiciones |
|---|---|---|---|
| Catastro INSPIRE, municipio 42900 | Planta y número de alturas de los edificios | En uso | Citar a la Dirección General del Catastro |
| OpenStreetMap | Calles, plazas, río, árboles, comercios | En uso | ODbL, © colaboradores de OpenStreetMap |
| IGN, MDT de 5 m | Relieve | En uso. Viene redondeado a metros y se suaviza | CC BY 4.0, citando «obra derivada de MDT05 CC BY 4.0 scne.es». Confirmado en las [condiciones del IGN](https://www.ign.es/resources/licencia/Condiciones_licenciaUso_IGN.pdf) y el [registro INSPIRE](https://inspire-geoportal.ec.europa.eu/srv/api/records/spaignMDT05) |
| Google Street View | Consulta visual de fachadas | Uso por aprobar, ver abajo | Condiciones de Google |
| Wikimedia Commons | Referencia para los monumentos | En uso, solo como referencia: ninguna foto se copia al juego | Según cada foto |
| Poly Haven | Texturas de piedra, ladrillo, enfoscado, teja y suelo | En uso | CC0 |
| Fotos propias | Texturas, colores y detalle de monumentos | Propuesta | Del usuario |

Catastro es imprescindible: en OpenStreetMap solo 139 elementos indican plantas, para 1.768 edificios. Los originales van a `datos/crudo/`, que no se sube a git.

### Mercado Municipal
[Ficha de Mercasa](https://mercasa.es/wp-content/uploads/2022/05/16_Mercado_Municipal_de_Soria.pdf), [Ayuntamiento de Soria](https://www.soria.es/es/actualidad/soria-ya-tiene-un-espacio-comercial-y-de-ocio-con-un-mercado-del-siglo-xxi-y-se-fija) y [fotos de SM Estructuras](https://smestructuras.com/proyecto/mercado-municipal-de-soria). El de 1914 se derribó en 2013 y el nuevo abrió en marzo de 2017.

### Cómo se referencia cada edificio
La clave es la **referencia catastral**: une la planta, la altura, el año, el uso y las fotos de un mismo edificio. Con ella se genera una ficha por edificio.

| Dato de la ficha | De dónde sale |
|---|---|
| Planta y número de alturas | Catastro |
| Año y uso (vivienda, comercio…) | Catastro |
| Foto de la fachada | Catastro, servicio público por referencia |
| Altura real y forma del tejado | Vuelo LiDAR del IGN (por comprobar) |
| Color del tejado | Ortofoto del IGN (por comprobar) |
| Detalle de monumentos | Wikimedia Commons y fotos propias |

**Comprobado el 27/12/2026**
- La foto de fachada del Catastro llega para los 3 edificios del centro probados. Falta saber cuántos la tienen, y puede ser antigua o llevar coches y carteles delante.
- Wikimedia Commons tiene 500 fotos o más situadas en el centro (500 es el tope de la consulta), 275 en la Dehesa y 78 en San Saturio. Junto al puente, sin dato: el servicio estaba saturado.

**Tres niveles de detalle**
1. **Monumentos:** modelado a mano en Blender con varias fotos.
2. **Edificios reconocibles:** fachada propia (color, balcones, soportales) a partir de su foto.
3. **El resto:** fachada generada según alturas, año, uso y color de su ficha.

**Derechos de las fotos**
- Con licencia libre (Commons): se pueden usar, también como textura, citando autor y licencia. Se guarda la procedencia de cada una.
- Del Catastro: referencia para modelar. No se publican ni se usan como textura hasta confirmar sus condiciones.
- Del resto de internet (prensa, blogs, redes): solo mirarlas. No se copian al proyecto.

### Street View
Condiciones consultadas el 27/12/2026 en las [directrices de Google](https://about.google/brand-resource-center/products-and-services/geo-guidelines/) y las [condiciones de Maps](https://www.google.com/help/terms_maps/).

- **Prohibido:** descargar o capturar imágenes, calcar o digitalizar datos a partir de ellas y analizarlas con programas. Las texturas no se nombran, pero exigen copiar la imagen.
- **Mirarlo:** las páginas leídas no lo restringen, aunque tampoco autorizan expresamente usarlo para modelar.
- **Propuesta:** consulta visual del usuario para resolver dudas. Las fotos del Catastro cubren buena parte de lo que se buscaba en él.

## 6. Herramientas

| Herramienta | Papel |
|---|---|
| Python | Convertir Catastro, OSM y relieve en datos del juego |
| Blender 5.3 | Modelar los monumentos y hacer los renders de cada fase. Exporta los modelos en `.glb` |
| Three.js 0.188 | El paseo en el navegador, en tiempo real. Va copiado en `web/lib/`, sin instalación ni compilación |
| git y GitHub | Historial y copia de cada fase aprobada |

Blender no puede dibujar el paseo en directo dentro del navegador. Da los modelos y las imágenes; el paseo los carga con Three.js, con una calidad algo menor que la del render. Las medidas de la ciudad salen siempre de los datos: Blender recibe copias.

### Cómo se usa
| Paso | Orden |
|---|---|
| Fotos de fachada (referencia) | `python herramientas/fotos.py` |
| Fotos libres (referencia, con autor y licencia) | `python herramientas/fotos_libres.py 41.7634 -2.4640 75` |
| Texturas | `python herramientas/texturas.py` |
| Preparar Python | `pip install -r herramientas/requisitos.txt` (en Windows, con el entorno en una ruta corta) |
| Bajar los datos | `python herramientas/descargar.py` |
| Convertirlos | `python herramientas/convertir.py collado` |
| Plano y red de calles, después de convertir | `python herramientas/plano.py` |
| Ver el paseo | `python -m http.server 5173 --directory web` y abrir http://localhost:5173 |
| Probar | `node --test pruebas/recorrido.mjs pruebas/huecos.mjs pruebas/juego.mjs` |
| Versión para publicar | `python herramientas/empaquetar.py` (deja `dist/`) |
| Probar los mandos táctiles en el ordenador | http://localhost:5173/?tactil |
| Renders | `node herramientas/exportar.mjs` y después `blender -b -P herramientas/render.py -- renders/fase-0 40` |

Los recuadros que se convierten en cada fase están en `datos/tramos.json`.

## 7. Decisiones

| Fecha | Decisión | Quién |
|---|---|---|
| 27/12/2026 | Hacer un paseo como el de Zaragoza, para Soria | Usuario |
| 27/12/2026 | Montar primero el proyecto, dividir por fases, usar git y GitHub | Usuario |
| 27/12/2026 | Todo pasa por aprobación | Usuario |
| 27/12/2026 | Usar Catastro y Google Street View | Usuario |
| 27/12/2026 | Usar Blender para los renders | Usuario |
| 27/12/2026 | Push al terminar los renders de cada fase | Usuario |
| 27/12/2026 | Un documento maestro con toda la información | Usuario |
| 27/12/2026 | Añadir al final Duero y San Saturio, Camaretas y Las Casas | Usuario |
| 27/12/2026 | Referenciar los edificios con datos públicos y fotos de internet | Usuario |
| 27/12/2026 | Plan aprobado y fase 0 abierta | Usuario |
| 27/12/2026 | Título: «Soria: Vice City» | Usuario |
| 27/12/2026 | Texturas cuidadas a partir de imágenes y luz más apagada | Usuario |
| 27/12/2026 | Rehacer Ayuntamiento, Santa María la Mayor y torre de Doña Urraca con fotos | Usuario |
| 27/12/2026 | Corregir huecos y plazas inventadas; añadir el arco, la Tarta, correr y moto | Usuario |
| 27/12/2026 | Enlace para el móvil: https://claude.ai/artifact/CXqFdTFxZE9eXtv7nohJ2o (privado, solo su cuenta) | Usuario |
| 27/12/2026 | Convertirlo en videojuego, como el de Zaragoza | Usuario |
| 27/12/2026 | Poner el mercado moderno y repasar los edificios que no corresponden | Usuario |
| 27/12/2026 | Fase 0 aprobada: rehacer los renders y push, sin abrir la fase 1 | Usuario |
| 27/12/2026 | Hacer público el repositorio y jugar desde GitHub Pages | Usuario |
| 27/12/2026 | Historia, personajes, precios y tiempos de los encargos | Claude, por revisar |
| 27/12/2026 | Prescindir de Vite: `npm` está estropeado en el equipo y el proyecto no lo necesita | Claude, por revisar |
| 27/12/2026 | Repositorio privado `soria-sandbox` | Claude, por revisar |

## 8. Pendiente de aprobar

- [x] El reparto en fases y su orden.
- [x] La ficha por referencia catastral y los tres niveles de detalle.
- [x] El uso de Street View solo como consulta visual.
- [x] Abrir la fase 0.
- [x] Cierre de la fase 0 y su push.
- [x] Unir `fase-0-cimientos` con `main` (27/12/2026).
- [ ] Abrir la fase 1.
- [ ] Historia, personajes y dificultad del juego.
- [ ] Trazado de las tapias: siguen la distancia a la calle, no la linde real.
- [ ] «Vice City» es marca de Take-Two (Rockstar). **Ya está publicado con este nombre**, avisado el usuario; pueden pedir retirarlo 
- [x] Repositorio público o privado: público, decidido por el usuario.
- [ ] Leer entera la licencia vigente del Catastro; solo se han visto resúmenes.

## 9. Diario

- **27/12/2026** · Analizada la web de Zaragoza. Descargado OpenStreetMap y contadas las zonas. Creado el repositorio privado con el primer plan. Escrito este documento.
- **27/12/2026** · Añadidas tres zonas al final. San Polo y San Saturio pasan de la fase 4 a la 6. Probadas las fotos de fachada del Catastro y contadas las de Wikimedia Commons.
- **27/12/2026** · Fase 0 construida. OSM y Catastro casan con unos 2 cm de desfase en 872 edificios. La prueba automática recorre 415 m de El Collado en los dos sentidos, con 6,4 m de desnivel, sin atascos ni atravesar muros. 60 imágenes por segundo en el equipo del usuario, medidas en una ventana de 1.211 × 908.
- **27/12/2026** · Primera revisión de la fase 0: rechazada por falta de parecido. Revisadas las fotos de 95 edificios, escritas 86 fichas, corregida la lectura de soportales y miradores, texturas y luz nuevas.
- **27/12/2026** · Segunda revisión: Plaza Mayor documentada y modelada. Se puede subir al soportal del Ayuntamiento por la escalinata; prueba automática añadida.
- **27/12/2026** · Tercera revisión: huecos, fincas, Arco del Cuerno, la Tarta, moto, mandos táctiles y primera versión para el móvil.
- **27/12/2026** · El paseo pasa a ser videojuego. Un jugador automático cumple los seis encargos en `pruebas/juego.mjs` con los muros de verdad.
- **27/12/2026** · Cuarta revisión: mercado de 2017, tres iglesias, Diputación y 253 fichas nuevas. Al cotejarlas con las fotos se corrigieron plantas, bajos y colores, y se retiraron dos fichas de edificios sin foto. Pasan las 14 pruebas.
- **27/12/2026** · Cierre de la fase 0. Repetidos los nueve renders y añadidos el mercado y San Juan de Rabanera. Push de `fase-0-cimientos` y etiqueta `v0.1`.
- **27/12/2026** · Unida la fase 0 con `main`, con el sí del usuario. La fase 1 sigue sin abrir.
- **27/12/2026** · Repositorio público y web en GitHub Pages. Revisado antes todo el historial: sin claves, correos ni fotos del Catastro.
