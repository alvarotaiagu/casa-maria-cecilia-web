# Casa María Cecilia · créditos

## Fotos

- Todas las fotos de la casa son de **Casa María Cecilia**, de sus fichas públicas:
  - **Booking** (`ref/origen/booking/`, a 3000 px pero ampliadas: el detalle real llega a unos 1.200 px): dormitorios,
    baño, la casa entre las hortensias, la pared del azulejo y la fachada.
  - **Fuentes del Narcea** (`ref/origen/fotos-fdn/`, 1632 px, cámara compacta antigua): salón, cocina, galería-comedor y
    dos dormitorios.
  - Ninguna se amplía por encima de lo real. Origen de cada una: `data/fotos.json` y `scripts/fotos.py`.
- Portada B: `img/casa-fondo-*` y `img/hortensias-*` salen de la foto de la casa entre las hortensias
  (Booking 50752545), recortada en dos capas (`scripts/imagenes.py`). El fondo detrás de las flores está rehecho con
  el jardín de encima, estirado y desenfocado: no es una foto.
- `img/og.jpg`: la misma foto con el azulejo redibujado encima (`scripts/og.mjs`).
- La «vista ancha» de Booking (73831631) **no se usa**: no se sabe si es esta casa.
- Hay que pedir los originales a Gloria y Toño (`PENDIENTES.md`).

## Marca

- El azulejo de la casa, redibujado en vector por el agente Azulejo a partir de la foto del azulejo real (Booking
  50770730). Detalle y lo deducido, en `AZULEJO.md`.

## Textos y datos

- Citas: frases literales de reseñas públicas de Google, recogidas en Sensación Rural (`ref/origen/sr.txt`),
  recortadas sin cambiar palabras. Nota 4,9 con 129 reseñas, de la misma fuente (2026).
- Precios (45 € baja, 50 € alta, supletoria 15 €): ficha oficial de Fuentes del Narcea.
- Horas de llegada y salida y normas: ficha de Booking (vía J2Ski), por confirmar con la casa.
- Muniellos: ficha oficial del Principado de Asturias, AUTO0014T01
  (https://miprincipado.asturias.es/-/dboid-6269000001646778499500), consultada el 16-12-2026; reserva en
  https://www62.asturias.es/muniellos/#/reserva.

## Datos y mapas (los usan el valle en 3D y «Alrededor»)

- Relieve y ortofoto: © Instituto Geográfico Nacional, CC BY 4.0.
- Distancias por carretera: OSRM sobre datos © colaboradores de OpenStreetMap (ODbL).
- Mapa del contacto: Google Maps, solo al pulsar.

(El detalle de lo que usa el 3D está en `VALLE.md`.)

## Letras e iconos

- **Corben** (Vernon Adams) y **Karla** (Jonathan Pinhorn), SIL Open Font License 1.1, autoalojadas en `fuentes/`.
- Iconos **Phosphor** (regular), licencia MIT, en el `<svg>` de símbolos de `index.html`.

## Código

- Sin librerías en la web (las de `js/vendor/` son de Valle: Three.js, MIT). Playwright y sharp solo para las
  comprobaciones y los generadores.
