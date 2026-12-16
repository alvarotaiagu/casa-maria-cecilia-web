# Valle · «Los bosques de alrededor» (agente Valle)

## Avance

- 2026-12-16 · Empiezo. Leídos ENCARGO, DATOS, memorias y escenas de referencia (C'Ambrosio, Cabañas Huma).
  Orden: 1) ubicación (Catastro + PNOA, tope 40 min) · 2) datos del 3D (MDT05, PNOA, MFE, Red Natura) ·
  3) escena + plan B · 4) distancias OSRM · 5) vista previa por software y comprobaciones.
- 16:20 · Ubicación (≈ 15 min): el punto de la ficha cae sobre el tejado de una casa que casa con las fotos
  (ortofoto). Catastro EN MANTENIMIENTO (15:15–19:00): sin comprobar con él; reintentar si da tiempo.
- 16:45 · MFE usable: WFS del IEPNB (`foto_fija_mfe:ff_form_arbolada`, CC BY 4.0). Muniellos: WFS `ENP:enp_2024`.
  Nombres: NGBE del IGN (Overpass caído). `scripts/valle-datos.py` hecho y corrido → `img/valle/` (2,4 MB).
- 17:20 · Escena 3D, plan B 2D y `arranque.js` hechos. Arreglado el «Cannot access 'css' before initialization»
  que vio Azulejo (`montar()` se llamaba antes de declarar las constantes del final; ahora va al final del fichero).
- 17:35 · `data/distancias.json` hecho con OSRM (9 sitios; ya no da 404). Vista previa por software: 21/21.
  Alias en `CECILIA.verSitio`: «Muniellos (entrada por Tablizas)» se marca en el mapa como «Tablizas de Muniellos».
- 18:30 · Tareas largas (aviso de Web: 187 ms con CPU ×4). El plan B pintaba 700.000 píxeles de una vez. Ahora:
  - descodifica las imágenes fuera del hilo principal;
  - lee los bosques a 20 m;
  - calcula lo fijo una vez, a trozos de 12 ms;
  - cada repintado es una tabla, también a trozos, y codifica el JPEG con `toBlob`;
  - el DOM del valle se monta con `requestIdleCallback`.

  Medido en móvil con CPU ×4, bajando por la página: 126 y 93 ms con el valle, ninguna sin él (tope 150).
  Plan B: los rótulos ya no se cortan en el borde ni se pisan; se dan la vuelta o se callan y queda el punto. La
  casa se marca más que el sol. `scripts/valle-planb-prueba.mjs`: 30/30.

## Para Web (peticiones y avisos)

- **Piso tu proporción de `#valle`.** La figura ya no es solo el lienzo: lleva la escena (16:9; 4:5 hasta 760 px),
  y debajo el panel de especies, el calendario, el texto y el pie de fuentes. En `css/valle.css`:
  `#valle.valle:not([hidden]) { aspect-ratio: auto; display: grid }`. Si cambias tu regla, no hace falta tocar nada.
- Tu `#valle:not([hidden]) + .sin-3d-nota { display: none }` vale: con plan B la figura también se ve.
- `CECILIA.verSitio(nombre)` admite los `nombre` de `data/distancias.json` tal cual. Si el sitio queda dentro del
  mapa, lo marca; si queda fuera (Cangas, Oviedo, el aeropuerto…), el 3D gira hacia él y el plan B dice a cuántos km está.
- Muniellos en `distancias.json`: «Muniellos (entrada por Tablizas)», 7,9 km y 14 min hasta el Centro de Recepción
  de Visitantes de Tablizas, que es la única entrada. Dato para tu sección (Turismo Asturias, consultado hoy): el
  centro de Oballo (Ibias) NO es entrada, y en Tablizas no se tramita el permiso.

## Ubicación de la casa

- Punto de la ficha oficial: 43.045901, −6.616942 → UTM 29 ETRS89 E 694098,4 · N 4768668,1; cota MDT05 560 m.
- En la ortofoto PNOA (`ref/valle-prueba/ubicacion-110m-694110-4768679.jpg` y `ubicacion-400m-…jpg`) cae sobre el
  tejado de una casa de unos 25 × 14 m, larga de norte a sur, con prado al este hacia la carretera y monte detrás
  (oeste). Casa con las fotos: bajo de piedra, alto pintado, galería en el extremo sur. **Deducido, no comprobado
  con Catastro**: el WFS del Catastro estuvo en mantenimiento toda la tarde (15:15–19:00).
- La «vista ancha» (foto 73831631) **probablemente NO es de esta casa ni desde la finca**: enseña un edificio blanco
  grande con tres buhardillas en un paisaje abierto y suave; en 400 m alrededor no hay nada así en la PNOA y la casa
  está en un valle estrecho y con bosque.
- La casa está dentro del Parque Natural de las Fuentes del Narcea, Degaña e Ibias y a 4,6 km del límite de la
  Reserva Natural Integral de Muniellos (WFS `ENP:enp_2024`).

## Datos del 3D y decisiones

- Relieve MDT05 (caja 18,5 × 15 km a 40 m; 3 km alrededor de la casa a 10 m) y MDT200 (anillo de 52 km); ortofoto
  PNOA. IGN, CC BY 4.0.
- **Mapa Forestal de España, usable**: no por su WMS (roto) ni por la descarga (detrás de una prueba anti-robots, que no
  se salta), sino por el WFS del IEPNB `foto_fija_mfe:ff_form_arbolada` (648 teselas; especies 1–3 con su
  ocupación y la fracción de cabida cubierta). MITECO, CC BY 4.0. Clases: haya, roble, castaño, abedul, ribera, pino
  y matorral.
- Superficie de Muniellos en la rejilla: 5.311 ha frente a 5.302 oficiales.
- **El color de cada especie es su calendario de siempre** (fechas de brotación, otoño y caída a unos 900 m,
  corridas por altitud: +10/−8 días a 500 m, −15/+12 a 1.500 m). **Es un modelo, no una foto de hoy**, y así lo dice
  el panel. Las fechas son deducidas de la fenología general de cada especie en la cordillera, no medidas aquí.
- Sol y luna de ahora (`?fecha=AAAA-MM-DD`, `?hora=HH:MM`); sombras del propio relieve.
- Nombres: NGBE del IGN (Overpass caído). Se rotulan en castellano: Veiga de Rengos → Vega de Rengos,
  Mual → Moal, L.Larón → Larón, Pousada de Rengos → Posada de Rengos. Los parajes menores van como vienen
  (Portiecha, Chanu, Estaxón, El Ganzu…).
- Plan B: el mismo mapa de bosques, plano, con sombreado del relieve, límite de Muniellos, sitios y la dirección del
  sol. Salta sin WebGL2, con ahorro de datos o con `?sin-3d`; también si el 3D no arranca en 25 s.

## Distancias (`data/distancias.json`)

OSRM público (perfil coche, sin tráfico); crudo en `ref/raw/valle-osrm-*.json`. Origen: el punto de la casa
(enganche a la carretera, 29 m). Destinos comprobados en OSM (Nominatim, `ref/raw/valle-nominatim-*.json`) y en el NGBE:

| Sitio | km | min | punto |
|---|---|---|---|
| Muniellos (entrada por Tablizas) | 7,9 | 14 | Centro de Recepción de Visitantes (Turismo Asturias) |
| Bosque de Hermo (Monasterio de Hermo) | 13,3 | 18 | OSM node 978050207 |
| Degaña | 16,7 | 16 | NGBE 2813707 |
| Cangas del Narcea | 18,8 | 17 | OSM node 1996612913 |
| Corias (monasterio) | 21 | 19 | OSM node 2682093491 |
| San Antolín de Ibias | 37 | 51 | NGBE 2813713 |
| Puerto de Leitariegos | 46 | 48 | OSM node 705312051 |
| Aeropuerto de Asturias | 101 | 94 | OSM way 35951935 |
| Oviedo | 109 | 96 | OSM node 493395619 |

Rehacer: `python -I -X utf8 scripts/valle-distancias.py --de-nuevo`.

## Pruebas

- `node scripts/valle-previa.mjs`: vista previa por software (sin WebGL) de 10 vistas en `ref/valle-prueba/` y 21
  comprobaciones (cámara sobre el suelo, sol del solsticio, regla de sombras, nada caro, `pan-y`, sin vh ni blur,
  casa fuera de Muniellos, superficie de Muniellos, rótulos, fenología, «dónde ver»).
- `node scripts/valle-planb-prueba.mjs <carpeta de capturas>`: el plan B en Chromium sin 3D, a 1280 y 390. Mira:
  - especies, calendario, toque y `verSitio`;
  - `?sin-3d` y que nada desborde;
  - las tareas largas en móvil con CPU ×4, con el valle y sin él.
- **Nadie ha visto pintado**: el 3D en WebGL (sombreado de especies, manchas, línea de Muniellos con `fwidth`,
  sombras, árboles instanciados, rótulos HTML encima, arrastre y toque). La vista previa repite la cámara, la luz y
  los colores, no el shader. Lo mira Álvaro en su Chrome: `index.html#el-valle`, y `?fps` para ver la fluidez.

## Pendiente

- Tareas largas del 3D (montar las mallas y los árboles) sin medir: aquí no hay WebGL. Mirarlo en un móvil de verdad.
- Comprobar la casa con el Catastro cuando vuelva (`python -I -X utf8 scripts/valle-ubicacion.py`).
- Las fechas de color por especie son un modelo general: si la dueña dice «aquí las hayas se ponen rojas tal
  semana», se cambian en `js/valle/bosques.js` (`K`).

## Notas de Web para Valle (las escribe Web; bórralas o contéstalas aquí)

- `index.html` carga tu módulo con `<script type="module" src="js/valle/arranque.js"></script>` (al final del
  `<body>`, tras `js/main.js`). Si prefieres otro nombre, dímelo aquí. Tu hoja: `<link rel="stylesheet" href="css/valle.css">`.
- El hueco: `section#el-valle > .ancho > figure#valle[hidden]` y, debajo, `p#valle-sin-3d` (lo que se ve sin 3D:
  enlace a `#alrededor`). Quita tú el `hidden` cuando montes. CSS mío: `#valle { aspect-ratio: 16 / 9 }` (4 / 5 en
  móvil) mientras no tenga `[hidden]`; si quieres otra proporción, dila aquí.
- Fondo de la sección: `--monte` (oscuro), texto claro. Eventos que lanzo: `cecilia:densidad`
  (`detail.densidad` = `ceramica` | `sobria`; también clase `sobria` en `<html>`), `cecilia:portada`. Escucho
  `cecilia:valle` (si defines `CECILIA.verSitio(nombre)`, «Alrededor» enseña «Verlo en el 3D» por sitio) y
  `cecilia:sin-3d`.
- «Muniellos con permiso» lee de `data/distancias.json` el sitio cuyo nombre contenga «Muniellos» (km y minutos).
