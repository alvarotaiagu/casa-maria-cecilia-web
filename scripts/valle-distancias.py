# Distancias en coche desde Casa María Cecilia (agente Valle).
#
# Origen: la casa (punto de la ficha oficial, que cae sobre su tejado en la PNOA; VALLE.md). OSRM lo engancha a la
# vía más cercana; la distancia de ese enganche se escribe en la salida.
# Destinos comprobados (VALLE.md, «Distancias»): nodos de OpenStreetMap (Nominatim) y del Nomenclátor Geográfico Básico
# del IGN (NGBE); crudo en ref/raw/valle-nominatim-*.json y ref/raw/valle-ngbe-*.xml.
# Muniellos: la entrada de las visitas con permiso es SOLO por Tablizas, en el Centro de Recepción de Visitantes
# (Turismo Asturias: 43.035449, −6.681805; el NGBE pone «Tablizas de Muniellos» a 180 m). Ojo: el otro centro, el de
# Oballo (Ibias), es de interpretación y NO es entrada; el permiso no se tramita en Tablizas.
# Rutas: OSRM público (router.project-osrm.org, perfil coche), crudo en ref/raw/valle-osrm-*.json.
# Salida: data/distancias.json → { desde, aproximado, sitios: [{ nombre, tipo, km, minutos, lat, lon, fuente }] }.
#
# Uso (desde la carpeta de la web): python -I -X utf8 scripts/valle-distancias.py   (--de-nuevo para volver a pedir)
import json, pathlib, sys, time, urllib.request, datetime

R = pathlib.Path(__file__).resolve().parent.parent
RAW = R / 'ref' / 'raw'
UA = {'User-Agent': 'mapa-relieve-script/1.0 (uso puntual)'}
DE_NUEVO = '--de-nuevo' in sys.argv

DESDE = {'nombre': 'Casa María Cecilia (Vega de Rengos)', 'lat': 43.045901, 'lon': -6.616942}

# nombre que se enseña · tipo · lat, lon · de dónde sale el punto (y su nombre allí)
SITIOS = [
    ('Muniellos (entrada por Tablizas)', 'naturaleza', 43.035449, -6.681805,
     'Turismo Asturias, Centro de Recepción de Visitantes de Muniellos; NGBE «Tablizas de Muniellos» a 180 m; OSM node/4143388213 «Las Tablizas»'),
    ('Bosque de Hermo', 'naturaleza', 42.9783668, -6.5380805, 'OSM node/978050207 «Monesteriu d\'Ermu» (el pueblo de entrada al bosque)'),
    ('Puerto de Leitariegos', 'naturaleza', 42.9989734, -6.4185374, 'OSM node/705312051 «Puertu de Ḷḷeitariegos» (mountain_pass)'),
    ('Cangas del Narcea', 'pueblo', 43.1774374, -6.5499784, 'OSM node/1996612913 (place=town)'),
    ('Corias (monasterio)', 'pueblo', 43.1946596, -6.5435213, 'OSM node/2682093491 «Monasterio de Courias»'),
    ('Degaña', 'pueblo', 42.940944, -6.573103, 'NGBE 2813707 (capital de municipio)'),
    ('San Antolín de Ibias', 'pueblo', 43.037796, -6.872503, 'NGBE 2813713 «San Antolín» (capital de Ibias)'),
    ('Oviedo', 'pueblo', 43.3618625, -5.8483581, 'OSM node/493395619 (place=city)'),
    ('Aeropuerto de Asturias', 'aeropuerto', 43.5616190, -6.0309098, 'OSM way/35951935 (aeroway=aerodrome)'),
]


def ruta(i, lat, lon):
    f = RAW / f'valle-osrm-{i:02d}.json'
    if f.exists() and not DE_NUEVO:
        return json.loads(f.read_text(encoding='utf-8'))
    url = (f'https://router.project-osrm.org/route/v1/driving/{DESDE["lon"]},{DESDE["lat"]};{lon},{lat}'
           '?overview=false&alternatives=false&steps=false')
    for intento in range(4):
        try:
            d = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60).read()
            j = json.loads(d)
            if j.get('code') != 'Ok': raise IOError(j.get('code'))
            f.write_bytes(d); time.sleep(1.2)
            return j
        except Exception as e:
            print('  falla', e, flush=True); time.sleep(5 + 5 * intento)
    raise SystemExit('OSRM no responde')


sitios, enganches = [], []
for i, (nombre, tipo, lat, lon, fuente) in enumerate(SITIOS):
    j = ruta(i, lat, lon)
    r = j['routes'][0]
    eng = [round(w['distance']) for w in j['waypoints']]
    enganches.append(eng)
    km = r['distance'] / 1000
    minutos = r['duration'] / 60
    sitios.append({'nombre': nombre, 'tipo': tipo, 'km': round(km, 1) if km < 20 else round(km),
                   'minutos': max(1, round(minutos)), 'lat': lat, 'lon': lon, 'fuente': fuente})
    print(f'{nombre:38} {km:7.1f} km {minutos:6.0f} min   (enganche a la vía: {eng[0]} m / {eng[1]} m)', flush=True)

salida = {
    'desde': 'Casa María Cecilia, en Vega de Rengos',
    'origen': {'lat': DESDE['lat'], 'lon': DESDE['lon'], 'enganche_m': enganches[0][0]},
    'aproximado': False,
    'nota': 'En coche por la ruta más rápida (OSRM con datos de OpenStreetMap); los minutos son de la ruta sin tráfico. '
            'Origen: el punto de la ficha oficial, que cae sobre el tejado de la casa en la ortofoto (VALLE.md). '
            'Muniellos: hasta la entrada de Tablizas; dentro solo se entra con permiso.',
    'fuente': 'Rutas: OSRM (project-osrm.org) · lugares © colaboradores de OpenStreetMap (ODbL) y Nomenclátor Geográfico Básico © IGN (CC BY 4.0)',
    'fecha': datetime.date.today().isoformat(),
    'sitios': sitios,
}
(R / 'data').mkdir(exist_ok=True)
(R / 'data' / 'distancias.json').write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print('data/distancias.json ·', len(sitios), 'sitios')
