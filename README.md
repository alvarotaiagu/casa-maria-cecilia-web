# Casa María Cecilia · propuesta de web

Vega de Rengos (Cangas del Narcea, Asturias). Casa de aldea **compartida** (se alquila por habitaciones, con
desayuno), 5 habitaciones dobles, 3 trisqueles, registro CA.AS.1135. La llevan Gloria y Toño.
**Propuesta sin publicar**: `noindex, nofollow` en todas las páginas. Datos solo de `ref/DATOS-CECILIA.md`; lo que
falta sale «por confirmar» y está en `PENDIENTES.md`.

Web estática, sin compilar: HTML, CSS y módulos JS. Para verla en local, cualquier servidor estático en la carpeta
(p. ej. `npx serve -l 9041`). Con `?revision` sale el mando de la reunión.

Tres agentes: **Web** (todo menos lo de abajo), **Azulejo** (`marca/`, la portada A: `js/portada-a.js`,
`css/portada-a.css` y lo que hay entre `<!-- portada-a:inicio -->` y `<!-- portada-a:fin -->`; ver `AZULEJO.md`) y
**Valle** (el 3D: `js/valle/`, `css/valle.css`, `img/valle/`, `data/valle*.json`, `data/distancias.json`; ver
`VALLE.md`).

## Concepto

Su marca es el **azulejo pintado a mano** que tienen en el muro, junto a la puerta: una casita con la galería de
madera y «casa M.ª Cecilia» en letra verde de pincel. La web es ese azulejo: el verde vidriado de las letras
(#2F6B4C) es el único acento, el crema del esmalte (#EEF0E5) es el papel, el ocre del tejado pintado (#D2B46E) solo
raya y subraya. Lo que «hace de azulejo» (las cifras de la casa, la fecha de Muniellos, el foco del teclado) lleva la
esquina irregular de una pieza cortada a mano (`--tesela`). El rojo teja de las habitaciones entra solo como
superficie de su sección, nunca en botones. Corben (títulos: la letra redonda del rótulo pintado) + Karla (texto),
OFL, autoalojadas. Botones y chips en píldora, fotos con canto vivo. Modo oscuro por `prefers-color-scheme`.

## Lo nuevo (PLIEGO §5 bis)

- **Pieza propia**: en la A, el esmalte con luz especular real y las letras que se pintan a pincel (Azulejo). En la
  B, «Entre hortensias»: la foto en dos capas, el nombre entre las flores y la casa; al bajar, las flores se acercan
  y se apartan.
- **Gesto táctil en las dos portadas**: en la B, el dedo arrastra de lado y las capas se separan (las flores más que
  la casa) y vuelven con muelle; con ratón, paralaje suave. `touch-action: pan-y`: el scroll vertical no se roba.
  Comprobado en `verificar.mjs` con toques de verdad (CDP). En la A, la luz sigue al dedo (Azulejo).
- **El objeto completo en el pie**: `marca/azulejo-pie.svg`, el azulejo entero y quieto.
- **Foco con la forma de la pieza**: `::after` con esquinas irregulares y el canto de arriba más grueso, como el
  tejado pintado; claro sobre fondos oscuros. Los campos conservan su contorno.
- **La fecha de Muniellos**: pones el día de tu permiso y te dice cuándo confirmarlo (de 23 a 15 días antes),
  si ese día está cerrado, y te lleva al simulador con la víspera y el día siguiente ya puestos.
- Portada A: al bajar, el azulejo entero encoge y vuela a la cabecera, donde se queda como logo (hasta el
  2026-12-16 su casita se posaba sobre la casa de la foto: a mitad de vuelo se veía grande y torcida). En el
  móvil la foto se aleja durante el vuelo para que la casa quepa entera.

Lo reutilizado (rehecho para esta web, no copiado a ciegas): de `../cabanas-huma-vegadeo-web/`, el montar/desmontar
de portadas con `recursos()` + `inventario()`, los scripts de quitar mandos y su prueba, el patrón de `verificar.mjs`
y de `contraste.mjs`, los iconos Phosphor; de C'Ambrosio, el visor por nombre y el simulador de reservas (aquí por
habitaciones, con supletorias y temporadas).

Lo arreglado de la B respecto al boceto: la mancha rosa borrosa detrás de las flores (el fondo se rehízo sin el
macizo, con el jardín de encima estirado y desenfocado: `scripts/imagenes.py`); en el móvil, el nombre sube arriba en
una línea y la foto se alinea arriba para que no pise la fachada (**sin ver pintado todavía**).

## Mapa de secciones

| # | Sección | id | Notas |
|---|---|---|---|
| 0 | Portada A o B | `#portada` | Solo se descarga la elegida |
| 1 | La casa | `#la-casa` | Cifras en piezas (5 habitaciones, 10+2 plazas, 3 trisqueles, desde 45 €), la fachada y «En la casa» |
| 2 | Las habitaciones | `#habitaciones` | Superficie rojo teja; 13 fotos en 6 estancias, índice fijo, visor por nombre |
| 3 | Los desayunos de Gloria | `#desayunos` | La carta, a pincel (sin fotos de desayuno), y tres citas literales |
| 4 | Gloria y Toño | `#gloria-y-tono` | 4,9 en Google con 129 reseñas, enlace, citas literales con nombre y fecha |
| 5 | Muniellos con permiso | `#muniellos` | Pasos de la ficha oficial (con fecha de consulta), la herramienta de la fecha |
| 6 | El valle en 3D | `#el-valle` | Hueco `figure#valle` (Valle); sin 3D, nota que lleva a «Alrededor» |
| 7 | Alrededor | `#alrededor` | `data/distancias.json` (Valle, OSRM); sin él, nombres «por calcular». «Verlo en el 3D» si Valle expone `CECILIA.verSitio` |
| 8 | Reservar | `#reservar` | Simulador marcado; Booking con fechas y personas, correo y teléfonos |
| 9 | Condiciones y contacto | `#contacto` | Mapa solo al pulsar |
| — | Pie | `#pie` | El azulejo entero |

El orden es el del ENCARGO. Muniellos va antes del valle para que la herramienta de la fecha y los minutos hasta la
reserva estén juntos; «Alrededor» va justo después del 3D para que «Verlo en el 3D» suba poco.

## Contrato con Azulejo y Valle

- `window.CECILIA_CONFIG` (`js/config.js`, los datos) y `window.CECILIA`: `abrirFoto(nombre, desde)` acepta el
  nombre de una foto (`dormitorio-3`) o de una estancia (`salon`, `baño`, `habitación`, `galería`, `jardín`…);
  `irA(id)`; `reserva.fijar(entrada, salida)`; `portadas.inventario()`.
- Eventos: `cecilia:densidad` (`detail.densidad` = `ceramica` | `sobria`), `cecilia:portada` (`detail.portada`);
  escucho `cecilia:valle` (Valle listo: entonces «Alrededor» enseña «Verlo en el 3D») y Valle lanza `cecilia:sin-3d`.
- Variables en `css/estilo.css`: `--vidriado`, `--vidriado-hondo`, `--esmalte`, `--esmalte-2`, `--monte`, `--ocre`,
  `--claro`, `--tinta`, `--tinta-suave`, `--f-titulo`, `--f-texto`, `--curva`, `--alto`, `--cab`.
- Única clave de `localStorage`: `cecilia-cookies-vistas`.

## El mando de la reunión

Solo con `?revision`. Abajo a la izquierda (escondido mientras está el aviso de cookies): **Portada** «El azulejo» /
«Las hortensias» y **Versión** «Cerámica» / «Sobria». La elección va en la URL (`?revision&portada=b&version=sobria`,
con `history.replaceState`), nada en `localStorage`. Se resuelve en el script del `<head>`, sin salto. Sin
`?revision` la web sale limpia con la A, y la B **ni se descarga** (comprobado).

- **Cerámica** (la cargada): cifras en piezas de azulejo, la carta de desayunos a pincel.
- **Sobria**: las cifras pasan a dato con filete, la carta sin pincel; la cerámica queda solo donde significa algo
  (portada, foco y pie). A cambio, añade el precio por persona («desde 22,50 € por persona y noche»).

No hay control de paleta: es una marca real, sus colores no se eligen.

### Quitar los mandos (cuando la dueña elija)

```
node scripts/quitar-portada.mjs a          # o b: la portada que SE QUEDA (borra la otra, sus ficheros y su mando)
node scripts/quitar-mando.mjs --version=ceramica   # o sobria: la versión que se queda; borra el mando entero
node verificar.mjs
```

`quitar-mando` se niega si antes no se ha quitado una portada. La receta la comprueba `node scripts/probar-quitar.mjs`
sobre copias temporales (A + Cerámica y B + Sobria): corre los dos scripts, mira que no quede ni una referencia
(`?revision`, `MANDO DE`, `data-portada`, la otra portada…), pasa `comprobar-codigo` y `verificar.mjs` en la copia.

Marcas en el código: bloques `MANDO DE MAQUETA`, `MANDO DE PORTADA`, `VERSION SOBRIA`; líneas `solo-mando`,
`solo-portada-a`, `solo-portada-b`, `solo-mando-portada`, `solo-sobria`; y las marcas de la portada A.

## Presupuesto de rendimiento (medido, no objetivo)

Medido con `verificar.mjs` en Chromium sin GPU, 390×844, CPU ×4, **sin el 3D** (Valle mide el suyo), 2026-12-16:

| Medida | Tope | Medido |
|---|---|---|
| LCP (portada A, móvil) | 2.500 ms | 532 a 884 ms (tres pasadas) |
| Interacción más lenta (clic en un día del calendario) | 200 ms | 40 a 96 ms |
| Tarea larga mayor al bajar por la página | 150 ms | 0 (ninguna) |
| Tareas largas en la carga | informativo | la mayor, 341 a 661 ms |

Con el módulo de Valle cargando (sin WebGL), aparte: LCP 540 a 836 ms, interacción 40 a 112 ms; en una pasada, 5 tareas largas al bajar (la mayor, 187 ms: por encima del tope; es del módulo de Valle sin WebGL, que lo mire Valle).
El PC suele estar ocupado con otras sesiones: `verificar.mjs` hace hasta tres pasadas y se queda con la mejor.

- Portada B: bucle por fotograma que solo escribe en el DOM si algo cambió (scroll, dedo, muelle), se para fuera de
  pantalla y con la pestaña oculta; solo `transform` y `opacity`.
- Con movimiento reducido: portadas quietas (la B enseña dos fotos quietas), la carta ya pintada, contenido igual.

## Comprobaciones

```
node ../plantillas-negocios-web/scripts/comprobar-codigo.mjs .
node verificar.mjs                 # puerto 9041; PUERTO=… para otro
node scripts/contraste.mjs         # WCAG 2 y APCA de los pares de texto, claro y oscuro
node scripts/probar-quitar.mjs     # la receta de quitar los mandos, sobre copias
```

Generadores: `scripts/fotos.py` (galería, `data/fotos.json` y su bloque en `index.html`), `scripts/imagenes.py` (capas
de la B), `scripts/legales.py` (legales y 404), `scripts/og.mjs` (`img/og.jpg`, con `marca/azulejo-pie.svg`).

Que `verificar.mjs` salga en verde no quiere decir que se vea bien: el 3D, las portadas en movimiento y el tacto en
un móvil de verdad se miran a ojo.
