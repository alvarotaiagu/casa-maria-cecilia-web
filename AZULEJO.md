# Azulejo · registro del agente Azulejo

## Avance

- 2026-12-16 · Leídos ENCARGO, memorias, DATOS, boceto A y la receta de Cabañas Huma.
- 2026-12-16 · Azulejo redibujado (`scripts/azulejo-dibujo.py`) y comparado con la foto
  (`scripts/azulejo-superpuesto.mjs`). Variantes en `marca/`. Hecho.
- 2026-12-16 · Portada A portada y pulida: `js/portada-a.js` + `css/portada-a.css`. Pruebas en
  `scripts/azulejo-prueba.mjs` en verde (ver «Pruebas»). Hecho.
- No he tocado `index.html`: el HTML que Web copió entre las marcas vale tal cual (la `<img>` del azulejo es lo
  que se ve sin JS; con JS la sustituye el SVG en línea).

## Qué hay

| Fichero | Qué es |
|---|---|
| `marca/azulejo.svg` | El cartel completo (540×380, viewBox `0 10 540 380`, el mismo de antes). Placa, casita y 19 trazos de pincel; cada trazo es `<g class="trazo" id="tNN" data-letra="…">` con su forma y su veta (el verde más hondo donde la brocha dejó más esmalte). 44 KB (~15 KB con gzip). |
| `marca/azulejo-trazos.json` | Orden de escritura, eje (línea central), ancho de la brocha y largo de cada trazo. Lo usa `portada-a.js` para pintar. |
| `marca/azulejo-cabecera.svg` | Para la cabecera (~62 px): sin cuarterones, vetas, tablas ni firma; letras algo más gruesas; coordenadas enteras. 21 KB. |
| `marca/azulejo-pie.svg` | Para el pie (§5 bis): el objeto entero y quieto, con una luz ya horneada (lustre en diagonal, canto biselado, brillo en el lomo de las letras). 60 KB. |
| `marca/favicon.svg` | El tejado ocre sobre la M de corazón (los trazos reales de la M), en un trozo de placa. 4 KB. |
| `js/portada-a.js` | `montar(seccion) → desmontar()`. Pincel, luz y vuelo. Usa `recursos('a')` de `portada-comun.js`. |
| `css/portada-a.css` | Todo bajo `.portada-a`. Lee las variables de `estilo.css`. |
| `scripts/azulejo-dibujo.py` | Genera todo `marca/` desde la foto. `python -I -X utf8 scripts/azulejo-dibujo.py` (~10 s). |
| `scripts/azulejo-superpuesto.mjs` | Foto contra vector, sin navegador (sharp): `ref/azulejo-prueba/superpuesto.png`, `contorno.png`, `lado.png`, `tamanos.png`, `luz-sobre-dibujo.png`. |
| `scripts/azulejo-prueba.mjs` | Pruebas de la portada A en el navegador, sin WebGL y sin capturas. `--lento`: coste de la luz con la CPU ×4 (CDP). Puerto 9042. |

### Cómo funciona la portada A

1. **Pincel**: cada trazo lleva una máscara con su eje (`stroke-dasharray`, `pathLength=1`), animada con la Web
   Animations API por `r.anima`, con el tiempo repartido por largo (0,95 unidades/ms, solape 0,85) y tres
   pausas de mano levantada (antes de la M, de la C y de la firma). Unos 3,5 s en total. Al acabar se quitan
   las máscaras (la capa queda quieta) y se enciende el esmalte.
2. **Luz**: sin filtros SVG. Al montar se calcula una vez un mapa de relieve en un lienzo pequeño (bisel de la
   placa, lomo de cada pincelada, relieve de la casita, cristales hundidos y una irregularidad suave del vidriado
   para que el brillo se rompa como en la cerámica de verdad). Por fotograma solo se hace la cuenta de
   Blinn-Phong (brillo cerrado ^96 en blanco cálido #FFF4DE + lustre ancho muy flojo ^12 + sombra de pendiente)
   y `putImageData`. Sigue al ratón o al dedo (también mientras el dedo arrastra la página, por `touchmove`
   pasivo); si nadie toca en 2,6 s, pasa sola. Si un cálculo pasa de 8 ms (media de 24), baja la resolución del lienzo; en el
   mínimo, calcula un fotograma de cada dos. Deja la medida en `.portada-a[data-luz-ms]`.
3. **Sombra**: imagen aparte con el desenfoque ya hecho (data-URL), fija. Se quitó el `drop-shadow` de CSS del
   boceto, que se recalculaba con cada cambio de la luz.
4. **Vuelo**: igual que el boceto en escritorio. **En vertical la casita ya no se sale**: la foto se aleja durante
   el vuelo hasta que la casa ocupa el 94 % del ancho, con su centro al 31 % del alto, y la casita se posa sobre
   ella a su tamaño real (no escalada). Los cantos de arriba y abajo de la foto se funden con el monte
   (`mask-image` fijo, no por fotograma) y el texto final queda debajo, sobre oscuro.
5. **Movimiento reducido**: el azulejo quieto en su sitio, sin pincel, con una luz fija de arriba a la izquierda, y
   la foto de la fachada debajo (`.pasos-quietos`).
6. **Sobria** (`html.sobria` / `cecilia:densidad`): sin pincel (si llega a mitad, se acaba de golpe); la luz se queda.
7. Señal de lista: `html.a-lista` (se quita al desmontar).

## Peticiones a Web

1. **Cabecera**: cambiar `marca/azulejo.svg` por `marca/azulejo-cabecera.svg` en `.cab .marca img` (pesa la mitad y
   se lee mejor a 62 px). Mismo viewBox, mismas medidas.
2. **Pie (§5 bis)**: `<img src="marca/azulejo-pie.svg" width="540" height="380" alt="El azulejo de la puerta de Casa M.ª Cecilia">`.
3. **og:image 1200×630**: sacarla de `marca/azulejo-pie.svg` (sharp lo pinta bien; ver `scripts/azulejo-superpuesto.mjs`).
4. **README**: una línea: «Portada A en el móvil: la foto se aleja durante el vuelo para que la casa quepa entera y
   la casita se posa sobre ella a su tamaño (no se escala)».
5. **verificar.mjs**: esperar a `html.a-lista`; la portada A no usa WebGL; `inventario().a` tras desmontar debe
   desaparecer (lo compruebo en mi prueba, montando y desmontando una segunda vez).
6. El favicon cambió de dibujo pero no de nombre.

## Deducido (con su razón)

- **Orden de los trazos**: nadie lo ha visto pintar. Se deduce de cómo se escribe a mano y de las marcas de la
  foto: la M en dos trazos (en el valle del corazón hay una gota que baja, señal de que se levantó el pincel);
  las «a» uncialas empiezan arriba a la izquierda y cierran la panza; la última «a» es una diagonal y luego el
  anillo con su remate a la derecha; la barra de la «e», después de la curva.
- **La «ª»**: en la foto son unos 10×20 px: un anillo pequeño con su rabito y una raya inclinada debajo. Así se
  dibujó (`v-ordinal.png`).
- **La firma «MR»**: unos 20 px de ancho en la foto, leída como M y R en trazo fino (`v-firma.png`).
- **Cuarterones de las ventanas**: la foto no da para contarlos seguro. Leídos con contraste en
  `v-ventanas.png`: 5×3, 3×3, 3×3 y 3×3. La primera podría tener 4 filas.
- **Grosores**: del eje de la máscara verde de la foto, ×0,93 (la foto blanda ensancha) y casi constantes, como una
  brocha cargada. Entrada algo más fina y salida afinándose.
- **Colores**: verde, crema y ocre, los del ENCARGO; el resto (pizarra, pared, alero, ménsula, postes, cristal),
  la mediana de la foto, algo limpiados.
- **Dónde se posa la casita**: la caja de la casa en la foto (`casa-1280`) es la del boceto, que no he vuelto a
  medir. El azulejo dibuja la casa de frente y la foto la ve en esquina: casan por el ancho, y el fundido hace
  el resto.

## Pruebas (2026-12-16)

`node scripts/azulejo-prueba.mjs --lento` (una sola prueba a la vez, sin WebGL, sin capturas):

| | 1440×900 | 1280×800 | 390×844 | 360×640 |
|---|---|---|---|---|
| Encaje (azulejo bajo la cabecera, texto sin pisarlo, botones a la vista) | 128-511 / 541-820 / 820 | 101-461 / 488-747 / 747 | 86-317 / 581-812 / 812 | 86-249 / 383-608 / 608 |
| 19 máscaras de pincel y ninguna al acabar | sí | sí | sí | sí |
| La luz cambia al mover ratón / dedo | sí (lienzo 272×191) | sí | sí (164×115) | sí |
| Coste de la luz sin freno | 1,6-2,6 ms | 1,3-2,0 ms | 0,6-0,9 ms | 0,4 ms |
| Desvío de la casita sobre la casa | 0,0 px | 0,1 px | 0,0 px | 0,0 px |
| La casita cabe al posarse | 114-827 de 1440 | 102-735 de 1280 | 12-378 de 390 | 11-349 de 360 |
| Final: azulejo fundido, texto a la vista | sí | sí | sí | sí |
| Montar → desmontar sin recursos vivos | sí | sí | sí | sí |

- Luz con CPU ×4 (tres pasadas): 390×844 a DPR 3, 3,1-4,9 ms con 17.233 píxeles; 1440×900, 6,3-6,7 ms con 21.011
  píxeles, tras bajar sola la resolución una vez (empieza más alta y pasa de 8 ms). Siempre por debajo de 8 ms.
- Errores de otros agentes que la prueba ve y no cuenta: `js/valle/arranque.js:94` «Cannot access 'css' before
  initialization» (16:20) y 404 de `data/distancias.json`.
- Movimiento reducido: quieto, sin pincel, luz fija, la fachada debajo. Sobria: letras ya pintadas. Sin errores.
- `comprobar-codigo.mjs`: nada prohibido.
