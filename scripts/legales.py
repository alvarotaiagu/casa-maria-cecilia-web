# Casa María Cecilia · escribe las páginas legales y la 404 con la misma cabecera y el mismo pie.
# Uso: python -I -X utf8 scripts/legales.py   (reescribe aviso-legal, privacidad, cookies, accesibilidad y 404)
# El titular NO se nombra: Gloria y Toño son quienes atienden, no se sabe quién es el titular (ENCARGO).
import os
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PC = '<span class="por-confirmar">por confirmar</span>'
TEL = '<a href="tel:+34985911132">985 91 11 32</a>'
MOVIL = '<a href="tel:+34648668253">648 668 253</a>'
CORREO = '<a href="mailto:casamariacecilia@hotmail.com">casamariacecilia@hotmail.com</a>'

def pagina(fichero, titulo, descripcion, cuerpo, h1=None):
  h1 = h1 or titulo
  html = f'''<!doctype html>
<!-- Casa María Cecilia: PROPUESTA de web, sin publicar. Lo que falta, «por confirmar». Generada por scripts/legales.py -->
<html lang="es" class="sin-js">
<head>
<meta charset="utf-8">
<meta name="robots" content="noindex, nofollow">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{titulo} · Casa María Cecilia</title>
<meta name="description" content="{descripcion}">
<meta name="theme-color" content="#15211A">
<link rel="icon" href="marca/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.json">
<link rel="preload" href="fuentes/corben-normal-400-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="fuentes/fuentes.css">
<link rel="stylesheet" href="css/estilo.css">
<script>document.documentElement.classList.replace('sin-js', 'js');</script>
</head>
<body class="pagina">
<a class="saltar" href="#contenido">Saltar al contenido</a>
<header class="pagina-cab">
  <a class="marca" href="./" aria-label="Casa María Cecilia, volver al principio">
    <img src="marca/azulejo-cabecera.svg" alt="" width="64" height="45">
    <span>Casa<br>María Cecilia</span>
  </a>
</header>
<main id="contenido" class="pagina-texto">
<h1>{h1}</h1>
{cuerpo.strip()}
</main>
<footer class="pagina-pie">
  <p>Propuesta de web para Casa María Cecilia (Vega de Rengos, Cangas del Narcea), hecha con datos públicos. Lo que falta está marcado «por confirmar».</p>
  <p><a href="./">Volver a la casa</a> · <a href="aviso-legal.html">Aviso legal</a> · <a href="privacidad.html">Privacidad</a> · <a href="cookies.html">Cookies</a> · <a href="accesibilidad.html">Accesibilidad</a></p>
</footer>
</body>
</html>
'''
  open(os.path.join(RAIZ, fichero), 'w', encoding='utf-8', newline='\n').write(html)
  print('escrito', fichero)

pagina('aviso-legal.html', 'Aviso legal', 'Aviso legal de la web de Casa María Cecilia, en Vega de Rengos (Cangas del Narcea, Asturias).', f'''
<p><b>Esta web es una propuesta</b> para Casa María Cecilia y todavía no es su web oficial. Desde ella no se puede reservar ni pagar: el calendario es una simulación y las reservas se hacen en Booking, por teléfono o por correo.</p>
<h2>Titular</h2>
<table class="tabla">
<tr><th scope="row">Titular de la actividad</th><td>{PC} (nombre o razón social y NIF)</td></tr>
<tr><th scope="row">Dirección</th><td>Vega de Rengos s/n, 33183 Cangas del Narcea (Asturias)</td></tr>
<tr><th scope="row">Teléfono</th><td>{TEL} · móvil {MOVIL}</td></tr>
<tr><th scope="row">Correo</th><td>{CORREO}</td></tr>
<tr><th scope="row">Registro de turismo del Principado de Asturias</th><td>CA.AS.1135 (casa de aldea, 3 trisqueles)</td></tr>
</table>
<h2>Contenidos</h2>
<ul>
<li>Fotografías de la casa: de sus fichas públicas en Booking y en Fuentes del Narcea. Son copias pequeñas; las originales, {PC}.</li>
<li>El azulejo que hace de marca está redibujado a partir de la foto del azulejo real que hay en el muro de la casa.</li>
<li>Las opiniones son frases literales de reseñas públicas de Google, recortadas sin cambiar palabras.</li>
<li>Las condiciones del permiso de Muniellos están sacadas de la ficha oficial del Principado de Asturias, con su fecha de consulta.</li>
<li>Si la web enseña el valle en 3D: relieve y ortofoto © Instituto Geográfico Nacional, con licencia <a href="https://creativecommons.org/licenses/by/4.0/deed.es">CC BY 4.0</a>.</li>
<li>Distancias por carretera: OSRM con datos © colaboradores de OpenStreetMap (ODbL).</li>
<li>Letras Corben y Karla (SIL Open Font License) e iconos Phosphor (MIT).</li>
</ul>
<h2>Enlaces</h2>
<p>La web enlaza con Booking, Google Maps, la reserva de Muniellos del Principado, Instagram y Facebook. Al pulsar esos enlaces se sale de esta web y se aplican las condiciones de cada servicio.</p>
''')

pagina('privacidad.html', 'Privacidad', 'Política de privacidad de la web de Casa María Cecilia.', f'''
<p><b>Esta web no recoge datos personales.</b> No tiene formularios que se envíen a ningún sitio, ni cuentas, ni estadísticas de visitas.</p>
<ul>
<li>El calendario de reservas es una simulación: lo que eliges se queda en tu navegador y se borra al cerrar la página.</li>
<li>El botón «Preguntar por correo» abre tu programa de correo con un texto ya escrito. Si lo envías, lo recibe la casa por correo, como cualquier otro mensaje.</li>
<li>El único dato que se guarda en tu navegador es que has visto el aviso de cookies (ver <a href="cookies.html">Cookies</a>).</li>
</ul>
<h2>Responsable</h2>
<p>Titular: {PC}. Contacto: {CORREO} · {TEL}.</p>
<h2>Servicios de otros</h2>
<p>Si pulsas «Ver el mapa», se carga Google Maps, que puede tratar datos según su política. Booking, la reserva de Muniellos, Instagram y Facebook, igual, al entrar en ellos.</p>
''')

pagina('cookies.html', 'Cookies', 'Qué guarda la web de Casa María Cecilia en tu navegador.', '''
<p><b>Esta web no usa cookies.</b></p>
<table class="tabla">
<tr><th scope="col">Qué</th><th scope="col">Dónde</th><th scope="col">Para qué</th><th scope="col">Cuánto dura</th></tr>
<tr><td><code>cecilia-cookies-vistas</code></td><td>Almacenamiento local del navegador (no es una cookie)</td><td>Recordar que has visto el aviso, para no volver a enseñarlo</td><td>Hasta que lo borres</td></tr>
</table>
<p>Nada más: ni estadísticas ni publicidad. Las fechas que eliges en el calendario se quedan en la página mientras la tienes abierta, no en tu navegador.</p>
<h2>Google Maps</h2>
<p>El mapa no se carga hasta que pulsas «Ver el mapa». Desde ese momento, Google puede poner sus cookies; las gestionas en tu navegador o en tu cuenta de Google.</p>
<h2>Cómo borrarlo</h2>
<p>En tu navegador: ajustes, privacidad, datos de sitios. O abre la web en una ventana privada.</p>
''')

pagina('accesibilidad.html', 'Accesibilidad', 'Declaración de accesibilidad de la web de Casa María Cecilia.', f'''
<p>Esta web se ha hecho para que se pueda usar con teclado, con lector de pantalla y con el texto ampliado, siguiendo las pautas WCAG 2.2 en su nivel AA.</p>
<ul>
<li>Todo se puede recorrer con el tabulador; el foco se ve con la forma de una pieza de azulejo.</li>
<li>Los textos tienen contraste suficiente (calculado, no a ojo) en el modo claro y en el oscuro.</li>
<li>Si tu sistema pide «reducir movimiento», nada se mueve solo y la portada se queda quieta; el contenido es el mismo.</li>
<li>Las fotos llevan su descripción; las que solo adornan, no.</li>
<li>El calendario de reservas se maneja con las flechas del teclado.</li>
<li>El valle en 3D tiene alternativa: una foto del valle y la lista de sitios cercanos con sus distancias.</li>
</ul>
<h2>Lo que se sabe que falta</h2>
<p>El mapa de Google, cuando se carga, es de Google y no lo controla esta web.</p>
<h2>Contacto</h2>
<p>Si algo no te funciona, escribe a {CORREO} o llama al {TEL}.</p>
''')

pagina('404.html', 'Página no encontrada', 'Página no encontrada.', '''
<p>Esta página no existe, o se ha movido.</p>
<p><a class="boton" href="./">Volver a la casa</a></p>
''', h1='Por aquí no se llega a Vega de Rengos')
