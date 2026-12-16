# Casa María Cecilia · galería por estancias (agente Web).
# Uso:  python -I -X utf8 scripts/fotos.py      (desde la carpeta de la web)
# - Escribe img/galeria/<nombre>-800.webp y -1200.webp (nunca amplía: las de Booking vienen a 3000 pero ampliadas,
#   con detalle real de ~1.000–1.300 px, y las de Fuentes del Narcea son de 1632 de cámara antigua; 1200 es el tope).
# - Escribe data/fotos.json (la serie del visor) y el bloque de la galería en index.html, entre
#   <!-- GALERIA --> y <!-- /GALERIA -->. Miniaturas y visor salen de la MISMA lista: el visor abre por nombre.
import json, os, sys
from PIL import Image

B, F = 'ref/origen/booking/', 'ref/origen/fotos-fdn/casa_rural_maria_cecilia_'
ESTANCIAS = [
  ('dormitorios', 'Dormitorios', 'Cinco habitaciones dobles, cada una distinta: paredes rojo teja o claras, espejos dorados, cabeceros de madera tallada y tapicerías de flores. Todas con baño propio.', [
    [('dormitorio-1', B + '235742531.jpg', 'Habitación de paredes rojo teja con cabecero de madera tallada, espejo con forma de corazón y colcha de flores rojas'),
     ('dormitorio-2', B + '50581792.jpg', 'Habitación roja con espejo dorado, butaca y sofá tapizados a rayas y una ventana abierta al monte'),
     ('dormitorio-3', B + '50715006.jpg', 'Habitación de dos camas, con cabeceros de madera oscura y colchas claras')],
    [('dormitorio-4', B + '50581812.jpg', 'Habitación roja con armario de madera, espejo dorado tallado y butaca a rayas'),
     ('dormitorio-5', B + '50581804.jpg', 'Habitación de paredes claras con espejo dorado, mesilla de madera y sofá de flores')],
    [('dormitorio-6', F + '00538.jpg', 'Cama con cabecero de madera oscura, mesilla tallada y un ramo de rosas'),
     ('dormitorio-7', F + '00625.jpg', 'Rincón de una habitación roja: espejo dorado, cómoda oscura y butaca a rayas')],
  ]),
  ('bano', 'Baño', 'Cada habitación tiene el suyo, con ducha y secador.', [
    [('bano-1', B + '226285076.jpg', 'Baño de una habitación: lavabo redondo sobre madera, secador y la mampara de la ducha')],
  ]),
  ('salon', 'Salón', 'Con chimenea, pared de piedra y vigas de madera. De uso común.', [
    [('salon-1', F + '001_193.jpg', 'El salón: chimenea de ladrillo con campana de madera, pared de piedra, sofás y un reloj de pared')],
  ]),
  ('galeria', 'Galería', 'El comedor, en la galería acristalada de madera que se ve desde fuera.', [
    [('galeria-1', F + '0213.jpg', 'La galería-comedor: ventanales con visillos, mesa de comedor, butacas de flores y suelo de baldosa')],
  ]),
  ('cocina', 'Cocina', 'Cocina de uso común, con lavavajillas.', [
    [('cocina-1', F + '00347.jpg', 'La cocina: muebles blancos, placa, campana y una ventana')],
  ]),
  ('fuera', 'Fuera', 'El jardín con césped y hortensias, y el azulejo junto a la puerta.', [
    [('fuera-1', B + '50752545.jpg', 'La casa detrás del macizo de hortensias rosas y malvas del jardín'),
     ('fuera-2', B + '50770730.jpg', 'La pared de piedra junto a la puerta, con el azulejo pintado, ventanas con geranios y hortensias')],
  ]),
]
TOPE = 1200

os.makedirs('img/galeria', exist_ok=True); os.makedirs('data', exist_ok=True)
serie, html = [], []
indice = ''.join(f'<li><a href="#e-{e}" data-estancia="e-{e}">{t}</a></li>' for e, t, _, _ in ESTANCIAS)
html.append(f'<nav class="estancias-indice" aria-label="Estancias"><ul>{indice}</ul></nav>')
html.append('<div class="estancias">')
for est, titulo, texto, filas in ESTANCIAS:
    partes = []
    for fila in filas:
        figs = []
        for nombre, src, alt in fila:
            im = Image.open(src).convert('RGB')
            anchos = [w for w in (800, TOPE) if w <= im.width]
            for w in anchos:
                im.resize((w, round(im.height * w / im.width)), Image.LANCZOS).save(f'img/galeria/{nombre}-{w}.webp', quality=82, method=6)
            wmax = anchos[-1]; hmax = round(im.height * wmax / im.width)
            r = im.width / im.height
            srcset = ', '.join(f'img/galeria/{nombre}-{w}.webp {w}w' for w in anchos)
            serie.append({'nombre': nombre, 'estancia': est, 'alt': alt, 'w': wmax, 'h': hmax, 'anchos': anchos})
            figs.append(f'<figure class="foto" style="--r:{r:.4f}"><button class="foto-abrir" type="button" data-foto="{nombre}" aria-label="Ampliar: {alt}">'
                        f'<img src="img/galeria/{nombre}-800.webp" srcset="{srcset}" sizes="(min-width: 1000px) 30vw, 50vw" width="{wmax}" height="{hmax}" alt="{alt}" loading="lazy" decoding="async"></button></figure>')
        partes.append(f'<div class="fotos" data-n="{len(fila)}">{"".join(figs)}</div>')
    html.append(f'<article class="estancia" id="e-{est}" aria-labelledby="e-{est}-t"><header class="estancia-cab"><h3 id="e-{est}-t">{titulo}</h3><p>{texto}</p></header>{"".join(partes)}</article>')
html.append('</div>')

json.dump({'fotos': serie}, open('data/fotos.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
doc = open('index.html', encoding='utf-8').read()
ini, fin = '<!-- GALERIA (generado por scripts/fotos.py: no editar a mano) -->', '<!-- /GALERIA -->'
a, b = doc.find(ini), doc.find(fin)
if a < 0 or b < a:
    sys.exit('No encuentro las marcas de la galería en index.html')
nuevo = doc[:a + len(ini)] + '\n' + '\n'.join(html) + '\n' + doc[b:]
if nuevo.count('\n') < doc.count('\n') - 40:
    sys.exit('index.html perdería demasiadas líneas: no escribo')
open('index.html', 'w', encoding='utf-8', newline='\n').write(nuevo)
print(len(serie), 'fotos en', len(ESTANCIAS), 'estancias')
