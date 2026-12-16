# Utillaje común de los scripts del agente Valle (Casa María Cecilia): descargas con caché y UTM 29 (ETRS89).
# Se carga con importlib desde los otros scripts valle-*.py (el guion del nombre impide «import»).
import math, pathlib, time, urllib.error, urllib.request
import numpy as np

R = pathlib.Path(__file__).resolve().parent.parent
RAW = R / 'ref' / 'raw'
FUENTE = RAW / 'valle-fuente'          # descargas grandes (no se publican)
PRUEBA = R / 'ref' / 'valle-prueba'
for d in (RAW, FUENTE, PRUEBA): d.mkdir(parents=True, exist_ok=True)
UA = {'User-Agent': 'mapa-relieve-script/1.0 (uso puntual)'}


def baja(url, destino, minimo=2000, timeout=300, datos=None, intentos=5):
    p = pathlib.Path(destino)
    if p.exists() and p.stat().st_size > minimo: return p.read_bytes()
    print('pido', p.name, flush=True)
    for intento in range(intentos):
        try:
            req = urllib.request.Request(url, headers=UA, data=datos)
            d = urllib.request.urlopen(req, timeout=timeout).read()
            if d.lstrip()[:1] == b'<' and (b'Exception' in d[:800] or len(d) < minimo): raise IOError(d[:300])
            break
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError, IOError, ConnectionError) as e:
            print('  falla', str(e)[:160], flush=True)
            if intento == intentos - 1: raise
            time.sleep(6 + 10 * intento)
    p.write_bytes(d); time.sleep(1)
    return d


# ---------- UTM 29 (Krüger, GRS80) ----------
_a, _f, _k0, _L0 = 6378137.0, 1 / 298.257222101, 0.9996, math.radians(-9)
_n = _f / (2 - _f); _A = _a / (1 + _n) * (1 + _n ** 2 / 4 + _n ** 4 / 64)
_al = [0, _n / 2 - 2 * _n ** 2 / 3 + 5 * _n ** 3 / 16, 13 * _n ** 2 / 48 - 3 * _n ** 3 / 5, 61 * _n ** 3 / 240]
_be = [0, _n / 2 - 2 * _n ** 2 / 3 + 37 * _n ** 3 / 96, _n ** 2 / 48 + _n ** 3 / 15, 17 * _n ** 3 / 480]
_de = [0, 2 * _n - 2 * _n ** 2 / 3 - 2 * _n ** 3, 7 * _n ** 2 / 3 - 8 * _n ** 3 / 5, 56 * _n ** 3 / 15]


def a_utm(lat, lon):
    lat = np.radians(np.asarray(lat, np.float64)); lam = np.radians(np.asarray(lon, np.float64)) - _L0
    c = 2 * np.sqrt(_n) / (1 + _n)
    t = np.sinh(np.arctanh(np.sin(lat)) - c * np.arctanh(c * np.sin(lat)))
    xi = np.arctan2(t, np.cos(lam)); eta = np.arctanh(np.sin(lam) / np.sqrt(1 + t * t))
    E = 500000 + _k0 * _A * (eta + sum(_al[j] * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j in (1, 2, 3)))
    N = _k0 * _A * (xi + sum(_al[j] * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j in (1, 2, 3)))
    return E, N


def de_utm(E, N):
    xi = np.asarray(N, np.float64) / (_k0 * _A); eta = (np.asarray(E, np.float64) - 500000) / (_k0 * _A)
    xi_ = xi - sum(_be[j] * np.sin(2 * j * xi) * np.cosh(2 * j * eta) for j in (1, 2, 3))
    eta_ = eta - sum(_be[j] * np.cos(2 * j * xi) * np.sinh(2 * j * eta) for j in (1, 2, 3))
    chi = np.arcsin(np.sin(xi_) / np.cosh(eta_))
    lat = chi + sum(_de[j] * np.sin(2 * j * chi) for j in (1, 2, 3))
    lon = _L0 + np.arctan2(np.sinh(eta_), np.cos(xi_))
    return np.degrees(lat), np.degrees(lon)


def convergencia(lat, lon):
    """grados que el norte de la cuadrícula se separa del verdadero (az_cuadrícula = az_verdadero − conv)"""
    return math.degrees(math.atan(math.tan(math.radians(lon) - _L0) * math.sin(math.radians(lat))))


WMS_PNOA = 'https://www.ign.es/wms-inspire/pnoa-ma?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=OI.OrthoimageCoverage&STYLES=&CRS=EPSG:25829&FORMAT=image/jpeg'


def orto(e0, n0, e1, n1, w, h, nombre):
    from PIL import Image
    f = FUENTE / nombre
    baja(f'{WMS_PNOA}&BBOX={e0:.2f},{n0:.2f},{e1:.2f},{n1:.2f}&WIDTH={w}&HEIGHT={h}', f, 800)
    return np.array(Image.open(f).convert('RGB'))
