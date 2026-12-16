# Datos del 3D «Los bosques de alrededor» de Casa María Cecilia (agente Valle).
#
# Marco: UTM 29 (ETRS89, EPSG:25829), origen en la casa (VALLE.md, «Dónde está la casa»):
#   x = este − E0, z = −(norte − N0) (z al sur), y = cota − COTA (metros, sin exagerar).
#
# Tres mallas, de gruesa a fina (cada una se hunde donde la cubre la siguiente):
#   - anillo: 52 × 52 km con el MDT de 200 m (las sierras del horizonte), malla de 500 m
#   - caja:   18,5 × 15 km de la casa a toda la Reserva de Muniellos, MDT05 a 40 m (80 en el móvil)
#   - cerca:  3 km alrededor de la casa, MDT05 a 10 m (20 en el móvil)
#
# Los bosques: Mapa Forestal de España de máxima actualidad («foto fija», capa ff_form_arbolada del IEPNB, MITECO,
# CC BY 4.0), rasterizado a 10 m. Cada tesela trae hasta tres especies con su ocupación en décimas (nm_o1…3) y la
# fracción de cabida cubierta (nm_fccarb). Se agrupan en las clases de CLASES y se empaquetan en una textura RGBA:
#   R = clase1·16 + clase2 · G = round(10·o1/(o1+o2))·16 + round(fcc/10) · B = 128 + distancia firmada al límite
#   de la Reserva de Muniellos / 4 m (dentro > 128) · A = 255
# (se muestrea sin filtrar; el shader reparte clase1/clase2 con un ruido en manchas según la proporción).
#
# Fuentes (se bajan una vez a ref/raw/valle-fuente/, que no se publica; User-Agent genérico):
#   MDT05 y MDT200 (WCS) y ortofoto PNOA (WMS) © Instituto Geográfico Nacional, CC BY 4.0
#   Mapa Forestal de España (IEPNB, WFS foto_fija_mfe) © MITECO, CC BY 4.0
#   Espacios Naturales Protegidos (IEPNB, WFS ENP:enp_2024) © MITECO, CC BY 4.0
#   Nombres: Nomenclátor Geográfico Básico de España (WFS ngbe) © IGN, CC BY 4.0
#
# Salida: img/valle/ (alturas .bin, ortofotos .webp, bosques .png, sombreado, árboles, terreno.json) y
#         ref/valle-prueba/datos/ (lo mismo en crudo pequeño para la vista previa por software).
# Uso (desde la carpeta de la web): python -I -X utf8 scripts/valle-datos.py
import importlib.util, json, math, pathlib, re, sys, collections
import numpy as np
import cv2
import tifffile
from PIL import Image, ImageEnhance
from scipy import ndimage as nd
Image.MAX_IMAGE_PIXELS = None
sys.stdout.reconfigure(encoding='utf-8')
_s = importlib.util.spec_from_file_location('vc', pathlib.Path(__file__).with_name('valle-comun.py')); vc = importlib.util.module_from_spec(_s); _s.loader.exec_module(vc)

R = vc.R
FUENTE = vc.FUENTE
OUT = R / 'img' / 'valle'
PREV = vc.PRUEBA / 'datos'
for d in (OUT, PREV): d.mkdir(parents=True, exist_ok=True)

# ---------- el origen: la casa (punto de la ficha oficial; cae sobre el tejado de la casa en la PNOA, VALLE.md) ----------
LAT0, LON0 = 43.045901, -6.616942
E0, N0 = (float(v) for v in vc.a_utm(LAT0, LON0))
CONV = vc.convergencia(LAT0, LON0)

# ---------- las cajas (UTM 29) ----------
CX0, CY0, CX1, CY1 = 679000, 4758000, 697500, 4773000          # la caja del MDT05 (toda Muniellos y la casa)
AX0, AY0, AX1, AY1 = 662000, 4740000, 714000, 4792000          # el anillo (MDT200)
CER = 3000                                                      # lado de «cerca» (m)
PASO_B = 10.0                                                   # la rejilla de los bosques (m)


def loc(lat, lon):
    E, N = vc.a_utm(lat, lon)
    return float(E - E0), float(N0 - N)


# ---------- 1. relieve ----------
class Raster:
    def __init__(self, f):
        t = tifffile.TiffFile(f); p = t.pages[0]
        self.a = p.asarray().astype(np.float32)
        self.sx, self.sy = p.tags['ModelPixelScaleTag'].value[:2]; tp = p.tags['ModelTiepointTag'].value
        self.O, self.N = tp[3], tp[4]; self.E = self.O + self.sx * self.a.shape[1]; self.S = self.N - self.sy * self.a.shape[0]
        t.close()


def mdt05():
    cache = FUENTE / f'mdt-utm29-{CX0}-{CY0}-{CX1}-{CY1}.npy'
    if cache.exists(): return np.load(cache)
    la, lo = vc.de_utm(np.array([CX0, CX0, CX1, CX1]), np.array([CY0, CY1, CY0, CY1]))
    LS, LN, LO, LE = la.min() - .004, la.max() + .004, lo.min() - .004, lo.max() + .004
    tes = []
    for i in range(4):
        for j in range(3):
            o = LO + (LE - LO) * i / 4 - .003; e = LO + (LE - LO) * (i + 1) / 4 + .003
            s = LS + (LN - LS) * j / 3 - .003; n = LS + (LN - LS) * (j + 1) / 3 + .003
            f = FUENTE / f'mdt5-{i}{j}.tif'
            vc.baja('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_5'
                    f'&SUBSET=Lat({s:.5f},{n:.5f})&SUBSET=Long({o:.5f},{e:.5f})&FORMAT=image/tiff', f, 200_000)
            tes.append(Raster(f))
    DW, DH = int((CX1 - CX0) / 5) + 1, int((CY1 - CY0) / 5) + 1
    out = np.full((DH, DW), np.nan, np.float32)
    for r0 in range(0, DH, 400):
        rr = np.arange(r0, min(DH, r0 + 400))
        EE, NN = np.meshgrid(CX0 + np.arange(DW) * 5.0, CY1 - rr * 5.0)
        la, lo = vc.de_utm(EE, NN)
        blk = np.full(la.shape, np.nan, np.float32)
        for t in tes:
            m = np.isnan(blk) & (la > t.S + 2 * t.sy) & (la < t.N - 2 * t.sy) & (lo > t.O + 2 * t.sx) & (lo < t.E - 2 * t.sx)
            if m.any():
                blk[m] = nd.map_coordinates(t.a, [(t.N - la[m]) / t.sy - .5, (lo[m] - t.O) / t.sx - .5], order=1, mode='nearest', prefilter=False)
        out[r0:r0 + len(rr)] = blk
    assert not np.isnan(out).any(), 'faltan teselas del MDT05'
    np.save(cache, out)
    return out


dem = nd.gaussian_filter(mdt05(), .8)                         # el WCS viene en metros enteros: quitar escalones
print(f'MDT05 {dem.shape}, cotas {dem.min():.0f}–{dem.max():.0f} m', flush=True)

vc.baja('https://servicios.idee.es/wcs-inspire/mdt?SERVICE=WCS&VERSION=2.0.1&REQUEST=GetCoverage&COVERAGEID=Elevacion4258_200'
        '&SUBSET=Lat(42.78,43.30)&SUBSET=Long(-7.02,-6.30)&FORMAT=image/tiff', FUENTE / 'mdt200-anillo.tif', 50_000)
R200 = Raster(FUENTE / 'mdt200-anillo.tif')


def cota_utm(E, N):
    """cota bilineal; MDT05 dentro de la caja, MDT200 fuera"""
    E = np.atleast_1d(np.asarray(E, np.float64)); N = np.atleast_1d(np.asarray(N, np.float64))
    h = np.empty(E.shape)
    dentro = (E >= CX0) & (E <= CX1) & (N >= CY0) & (N <= CY1)
    if dentro.any():
        h[dentro] = nd.map_coordinates(dem, [(CY1 - N[dentro]) / 5, (E[dentro] - CX0) / 5], order=1, mode='nearest')
    if (~dentro).any():
        la, lo = vc.de_utm(E[~dentro], N[~dentro])
        h[~dentro] = nd.map_coordinates(R200.a, [(R200.N - la) / R200.sy - .5, (lo - R200.O) / R200.sx - .5], order=1, mode='nearest')
    return h


def cota_xz(x, z): return cota_utm(np.asarray(x) + E0, N0 - np.asarray(z))


COTA = round(float(cota_xz(0, 0)[0]), 1)
print('cota de la casa', COTA, 'm · convergencia', round(CONV, 3), '°', flush=True)


# ---------- 2. las rejillas (fila 0 = norte; los vértices caen en las esquinas de cada malla) ----------
def guarda_alturas(nombre, H):
    (OUT / nombre).write_bytes(np.clip(np.round((H + 100) * 10), 0, 65535).astype('<u2').tobytes())


REJ, MALLAS = {}, {}
xa0, za0, xa1, za1 = AX0 - E0, N0 - AY1, AX1 - E0, N0 - AY0
xc0, zc0, xc1, zc1 = CX0 - E0, N0 - CY1, CX1 - E0, N0 - CY0
for clave, (x0, z0, x1, z1), pasos in (
        ('anillo', (xa0, za0, xa1, za1), (500, 500)),
        ('caja', (xc0, zc0, xc1, zc1), (40, 80)),
        ('cerca', (-CER / 2, -CER / 2, CER / 2, CER / 2), (10, 20))):
    MALLAS[clave] = {'x0': x0, 'z0': z0, 'x1': x1, 'z1': z1, 'n': []}
    for k, paso in enumerate(pasos):
        nx = int(round((x1 - x0) / paso)) + 1; nz = int(round((z1 - z0) / paso)) + 1
        X, Z = np.meshgrid(np.linspace(x0, x1, nx), np.linspace(z0, z1, nz))
        if clave == 'anillo':
            H = cota_xz(X.ravel(), Z.ravel()).reshape(X.shape)
        else:
            src = nd.gaussian_filter(dem, paso / 5 / 2.5) if paso >= 20 else dem
            H = nd.map_coordinates(src, [(CY1 - (N0 - Z)) / 5, (X + E0 - CX0) / 5], order=1, mode='nearest')
        nombre = f'alt-{clave}-{nx}x{nz}.bin'
        if k == 0 or nombre not in [f'alt-{clave}-{a}x{b}.bin' for a, b in MALLAS[clave]['n']]:
            guarda_alturas(nombre, H)
        MALLAS[clave]['n'].append([nx, nz])
        REJ[(clave, k)] = (x0, z0, x1, z1, nx, nz, H)
    print('malla', clave, MALLAS[clave]['n'], flush=True)


def bilineal(rej, x, z):
    x0, z0, x1, z1, nx, nz, H = rej
    fx = np.clip((np.asarray(x, np.float64) - x0) / (x1 - x0) * (nx - 1), 0, nx - 1.001)
    fz = np.clip((np.asarray(z, np.float64) - z0) / (z1 - z0) * (nz - 1), 0, nz - 1.001)
    i = fx.astype(int); j = fz.astype(int); a = fx - i; b = fz - j
    return (H[j, i] * (1 - a) + H[j, i + 1] * a) * (1 - b) + (H[j + 1, i] * (1 - a) + H[j + 1, i + 1] * a) * b


def suelo(x, z, k=0):
    """la cota que pinta el navegador (la malla más fina que cubre el punto), como alturaEn de terreno.js"""
    x = np.atleast_1d(np.asarray(x, np.float64)); z = np.atleast_1d(np.asarray(z, np.float64))
    h = bilineal(REJ[('anillo', 0)], x, z)
    m = (x > xc0) & (x < xc1) & (z > zc0) & (z < zc1); h[m] = bilineal(REJ[('caja', k)], x[m], z[m])
    m = (np.abs(x) < CER / 2) & (np.abs(z) < CER / 2); h[m] = bilineal(REJ[('cerca', k)], x[m], z[m])
    return h


# ---------- 3. ortofotos PNOA ----------
def orto_teselas(e0, n0, e1, n1, W, H, nombre, lado=4000):
    out = np.zeros((H, W, 3), np.uint8); mx = (e1 - e0) / W; my = (n1 - n0) / H
    for j in range(0, H, lado):
        for i in range(0, W, lado):
            w = min(lado, W - i); h = min(lado, H - j)
            out[j:j + h, i:i + w] = vc.orto(e0 + i * mx, n1 - (j + h) * my, e0 + (i + w) * mx, n1 - j * my, w, h, f'{nombre}-{i}-{j}.jpg')
    return out


OA = vc.orto(AX0, AY0, AX1, AY1, 2000, 2000, 'pnoa-anillo-2000.jpg')
OC = orto_teselas(CX0, CY0, CX1, CY1, 4000, round(4000 * (CY1 - CY0) / (CX1 - CX0)), 'pnoa-caja')
OK_ = orto_teselas(E0 - CER / 2, N0 - CER / 2, E0 + CER / 2, N0 + CER / 2, 3000, 3000, 'pnoa-cerca')
print('ortofotos', OA.shape, OC.shape, OK_.shape, flush=True)


def guarda_img(a, nombre, lado, q=52):
    h = round(lado * a.shape[0] / a.shape[1])
    im = Image.fromarray(cv2.resize(a, (lado, h), interpolation=cv2.INTER_AREA))
    im = ImageEnhance.Contrast(im).enhance(1.04)
    im.save(OUT / f'{nombre}-{lado}.webp', quality=q, method=6)


guarda_img(OA, 'orto-anillo', 1024, 46)
guarda_img(OC, 'orto-caja', 1024, 50); guarda_img(OC, 'orto-caja', 2048, 50)
guarda_img(OK_, 'orto-cerca', 1024, 54); guarda_img(OK_, 'orto-cerca', 2048, 54)
for nombre, img, lado in (('anillo', OA, 512), ('caja', OC, 1024), ('cerca', OK_, 768)):
    hh = round(lado * img.shape[0] / img.shape[1])
    cv2.resize(img, (lado, hh), interpolation=cv2.INTER_AREA).astype(np.uint8).tofile(PREV / f'orto-{nombre}-{lado}x{hh}.rgb')

# ---------- 4. el Mapa Forestal (IEPNB, foto fija) ----------
f_mfe = FUENTE / 'mfe-caja.json'
la, lo = vc.de_utm(np.array([CX0, CX0, CX1, CX1]), np.array([CY0, CY1, CY0, CY1]))
vc.baja('https://iepnb.gob.es/geoserver/foto_fija_mfe/wfs?service=WFS&version=2.0.0&request=GetFeature'
        '&typeNames=foto_fija_mfe:ff_form_arbolada&outputFormat=application/json&srsName=EPSG:25829'
        '&propertyName=id_ff21,descr_clamfe,descr_forarb,nb_subfor,nom_sp1,nm_o1,nom_sp2,nm_o2,nom_sp3,nm_o3,nm_fccarb,nb_tipestr,nb_format,geom'
        f'&bbox={la.min() - .002:.4f},{lo.min() - .002:.4f},{la.max() + .002:.4f},{lo.max() + .002:.4f},urn:ogc:def:crs:EPSG::4326', f_mfe, 100_000, timeout=900)
MFE = json.loads(f_mfe.read_text(encoding='utf-8'))
assert MFE['crs']['properties']['name'].endswith('25829'), MFE['crs']

# clases (el orden es el de la textura y el de js/valle/bosques.js)
CLASES = ['sin', 'matorral', 'haya', 'roble', 'castano', 'abedul', 'ribera', 'pino']


def clase_sp(nom):
    n = (nom or '').strip()
    if n.startswith('Fagus'): return 2
    if n.startswith('Quercus'): return 3
    if n.startswith('Castanea'): return 4
    if n.startswith('Betula'): return 5
    if n.startswith(('Pinus', 'Pseudotsuga', 'Larix', 'Picea', 'Chamaecyparis')): return 7
    if n in ('', 'Sin especie arbórea'): return 0
    return 6                                                    # aliso, fresno, sauce, avellano, serbal, arce, acebo…


MATORRAL = ('Arbustedos', 'Pastizal-Matorral', 'Matorral con arbolado disperso', 'Superficies desarboladas quemadas',
            'Superficies arboladas quemadas con regeneración de matorral')
BW, BH = int((CX1 - CX0) / PASO_B), int((CY1 - CY0) / PASO_B)
ident = np.zeros((BH, BW), np.int32)
props = [None]
for f in MFE['features']:
    g = f['geometry']
    if not g: continue
    polys = g['coordinates'] if g['type'] == 'MultiPolygon' else [g['coordinates']]
    props.append(f['properties']); k = len(props) - 1
    for poly in polys:
        anillos = [np.round(np.c_[(np.array(r)[:, 0] - CX0) / PASO_B, (CY1 - np.array(r)[:, 1]) / PASO_B] * 16).astype(np.int32) for r in poly]
        tmp = np.zeros((BH, BW), np.uint8)
        cv2.fillPoly(tmp, anillos, 1, lineType=cv2.LINE_8, shift=4)   # agujeros: par-impar
        ident[tmp > 0] = k
print('MFE', len(props) - 1, 'teselas; sin tesela', f'{(ident == 0).mean() * 100:.2f} %', flush=True)

C1 = np.zeros(len(props), np.uint8); C2 = np.zeros(len(props), np.uint8); O1 = np.zeros(len(props), np.uint8); FCC = np.zeros(len(props), np.uint8)
DESCR = [None]
for k, p in enumerate(props[1:], 1):
    sp = [(clase_sp(p['nom_sp1']), p['nm_o1'] or 0), (clase_sp(p['nom_sp2']), p['nm_o2'] or 0), (clase_sp(p['nom_sp3']), p['nm_o3'] or 0)]
    pesos = collections.Counter()
    for c, o in sp:
        if c: pesos[c] += o
    if pesos:
        orden = pesos.most_common()
        c1, w1 = orden[0]; c2, w2 = orden[1] if len(orden) > 1 else (c1, 0)
        C1[k], C2[k] = c1, c2
        O1[k] = round(10 * w1 / max(1, w1 + w2))
        FCC[k] = min(10, round((p['nm_fccarb'] or 0) / 10))
        if FCC[k] == 0: FCC[k] = 1
    else:
        c = 1 if (p['nb_tipestr'] or '').strip() in MATORRAL else 0
        C1[k] = C2[k] = c; O1[k] = 10; FCC[k] = 0
CL1, CL2, OC1, FC = C1[ident], C2[ident], O1[ident], FCC[ident]

# ---------- 5. Muniellos (Reserva Natural Integral, ENP del IEPNB) ----------
f_enp = FUENTE / 'enp-caja.json'
vc.baja('https://iepnb.gob.es/geoserver/ENP/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=ENP:enp_2024'
        '&outputFormat=application/json&srsName=EPSG:25829&propertyName=nombre,figura,superficie_ha,id_ref_es,geom'
        f'&bbox={la.min() - .02:.4f},{lo.min() - .02:.4f},{la.max() + .02:.4f},{lo.max() + .02:.4f},urn:ogc:def:crs:EPSG::4326', f_enp, 10_000, timeout=600)
ENP = json.loads(f_enp.read_text(encoding='utf-8'))
mun = [f for f in ENP['features'] if f['properties']['nombre'] == 'Muniellos']
assert len(mun) == 1, [f['properties']['nombre'] for f in ENP['features']]
mun = mun[0]
mask_m = np.zeros((BH, BW), np.uint8)
anillos_m = []
for poly in (mun['geometry']['coordinates'] if mun['geometry']['type'] == 'MultiPolygon' else [mun['geometry']['coordinates']]):
    an = [np.array(r) for r in poly]; anillos_m.append(an)
    cv2.fillPoly(mask_m, [np.round(np.c_[(a[:, 0] - CX0) / PASO_B, (CY1 - a[:, 1]) / PASO_B] * 16).astype(np.int32) for a in an], 1, shift=4)
dent = nd.distance_transform_edt(mask_m) * PASO_B; fuera = nd.distance_transform_edt(1 - mask_m) * PASO_B
dfirm = np.where(mask_m > 0, dent, -fuera)
B = np.clip(np.round(128 + dfirm / 4), 0, 255).astype(np.uint8)
B[(mask_m > 0) & (B < 129)] = 129; B[(mask_m == 0) & (B > 127)] = 127
dentro_casa = bool(mask_m[int((CY1 - N0) / PASO_B), int((E0 - CX0) / PASO_B)])
# el límite en coordenadas locales, simplificado a ~15 m (rótulo y plan B)
lim = []
for an in anillos_m:
    a = an[0]
    s = cv2.approxPolyDP(np.c_[a[:, 0] - E0, N0 - a[:, 1]].astype(np.float32).reshape(-1, 1, 2), 15, True).reshape(-1, 2)
    lim.append([[round(float(x), 1), round(float(z), 1)] for x, z in s])
_jm, _im = np.argwhere(mask_m > 0).mean(0)
cx_m, cz_m = float(CX0 + (_im + .5) * PASO_B - E0), float(N0 - (CY1 - (_jm + .5) * PASO_B))
d_lim = float(fuera[int((CY1 - N0) / PASO_B), int((E0 - CX0) / PASO_B)])
print(f"Muniellos: {mun['properties']['superficie_ha']} ha; la casa {'dentro' if dentro_casa else 'fuera'}, a {d_lim:.0f} m del límite", flush=True)
# ¿la casa dentro del Parque Natural de Fuentes del Narcea?
pn = [f for f in ENP['features'] if 'Narcea' in f['properties']['nombre']]
casa_en_parque = None
if pn:
    t = np.zeros((BH, BW), np.uint8)
    for poly in (pn[0]['geometry']['coordinates'] if pn[0]['geometry']['type'] == 'MultiPolygon' else [pn[0]['geometry']['coordinates']]):
        cv2.fillPoly(t, [np.round(np.c_[(np.array(r)[:, 0] - CX0) / PASO_B, (CY1 - np.array(r)[:, 1]) / PASO_B] * 16).astype(np.int32) for r in poly], 1, shift=4)
    casa_en_parque = bool(t[int((CY1 - N0) / PASO_B), int((E0 - CX0) / PASO_B)])
    print('la casa en el Parque Natural', pn[0]['properties']['nombre'], ':', casa_en_parque, flush=True)

# el límite con filtro lineal (el shader dibuja la raya donde cruza 128): gris 128 + d/4, a 20 m
Image.fromarray(cv2.resize(np.clip(128 + dfirm / 4, 0, 255).astype(np.float32), (BW // 2, BH // 2), interpolation=cv2.INTER_AREA).round().astype(np.uint8), 'L').save(OUT / 'muniellos.png', optimize=True)

# la textura
RG = np.dstack([CL1 * 16 + CL2, OC1 * 16 + FC, B, np.full_like(B, 255)]).astype(np.uint8)
Image.fromarray(RG, 'RGBA').save(OUT / 'bosques.png', optimize=True)
RG[..., :3].tofile(PREV / f'bosques-{BW}x{BH}.rgb')
print('bosques.png', RG.shape, (OUT / 'bosques.png').stat().st_size // 1024, 'KB', flush=True)

# reparto por clase (superficie ponderada por la ocupación y la cabida)
area = collections.Counter()
w1 = OC1.astype(np.float32) / 10; fc = FC.astype(np.float32) / 10
for c in range(2, 8):
    area[c] = float(((CL1 == c) * w1 * fc + (CL2 == c) * (1 - w1) * fc).sum() * PASO_B ** 2 / 1e4)
area_m = {c: float((((CL1 == c) * w1 + (CL2 == c) * (1 - w1)) * fc * (mask_m > 0)).sum() * PASO_B ** 2 / 1e4) for c in range(2, 8)}
print('hectáreas de copa por clase (caja):', {CLASES[c]: round(v) for c, v in area.items()}, flush=True)
print('… dentro de Muniellos:', {CLASES[c]: round(v) for c, v in area_m.items()}, flush=True)

# ---------- 6. nombres: Nomenclátor Geográfico Básico (IGN) ----------
f_ngbe = R / 'ref' / 'raw' / 'valle-ngbe-caja.xml'
vc.baja('https://www.ign.es/wfs-inspire/ngbe?service=WFS&version=2.0.0&request=GetFeature&typeNames=GN:NamedPlace&count=5000'
        f'&srsName=urn:ogc:def:crs:EPSG::4326&bbox={la.min():.3f},{lo.min():.3f},{la.max():.3f},{lo.max():.3f},urn:ogc:def:crs:EPSG::4326', f_ngbe, 10_000)
NG = []
for m in re.finditer(r'<gn:NamedPlace.*?</gn:NamedPlace>', f_ngbe.read_text(encoding='utf-8'), re.S):
    b = m.group(0); pos = re.search(r'<gml:pos>([^<]+)<', b); t = re.search(r'locale="es-ES">([^<]+)<', b); n = re.search(r'<gn:text>([^<]+)<', b)
    i = re.search(r'gml:id="ES\.IGN\.NGBE\.(\d+)"', b)
    if pos and n:
        a, o = map(float, pos.group(1).split())
        x, z = loc(a, o)
        if xc0 < x < xc1 and zc0 < z < zc1:
            NG.append({'nombre': n.group(1), 'tipo': t.group(1) if t else '', 'x': x, 'z': z, 'ngbe': i.group(1) if i else None})
print('NGBE', len(NG), 'nombres en la caja', flush=True)
# formas que se buscan en castellano (la toponimia oficial asturiana entre paréntesis en VALLE.md)
CAST = {'Veiga de Rengos': 'Vega de Rengos', 'Mual': 'Moal', 'L.Larón': 'Larón', 'Pousada de Rengos': 'Posada de Rengos'}
PUEBLOS = {}
for p in NG:
    if p['tipo'] in ('Entidad singular', 'Núcleos de población') and p['nombre'] not in PUEBLOS:
        PUEBLOS[p['nombre']] = p
PARAJES = [p for p in NG if p['tipo'] in ('Paraje', 'Montaña', 'Vertientes', 'Alineación montañosa', 'Entidad singular', 'Núcleos de población', 'Edificación', 'Paso de montaña')]


def rumbo(az):
    return ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'suroeste', 'oeste', 'noroeste'][round(az / 45) % 8]


def nombre_cerca(x, z, maxd=900):
    mejor = min(PARAJES, key=lambda p: (p['x'] - x) ** 2 + (p['z'] - z) ** 2)
    d = math.hypot(mejor['x'] - x, mejor['z'] - z)
    return (CAST.get(mejor['nombre'], mejor['nombre']), round(d), mejor['tipo']) if d < maxd else None


# ---------- 7. dónde ver cada especie cerca: la mancha (≥ 1 ha, dominante) más cercana y la mayor ----------
XB = (np.arange(BW) + .5) * PASO_B + CX0 - E0
ZB = (np.arange(BH) + .5) * PASO_B + (N0 - CY1)
NOMBRE_CLASE = {2: 'hayas', 3: 'robles', 4: 'castaños', 5: 'abedules', 6: 'ribera y otras frondosas', 7: 'pinos y otras coníferas'}
DONDE = {}
for c in range(2, 8):
    dom = ((CL1 == c) & (OC1 >= 5) & (FC >= 3)) | ((CL2 == c) & (OC1 <= 5) & (FC >= 3))
    lab, n = nd.label(dom)
    if n == 0: continue
    tam = nd.sum(dom, lab, index=np.arange(1, n + 1)) * PASO_B ** 2 / 1e4
    ok = np.where(tam >= 1.0)[0] + 1
    if not len(ok): continue
    # la más cercana a la casa (distancia al borde más cercano)
    jj, ii = np.nonzero(np.isin(lab, ok))
    d2 = XB[ii] ** 2 + ZB[jj] ** 2
    q = int(np.argmin(d2)); comp = lab[jj[q], ii[q]]
    xq, zq = float(XB[ii[q]]), float(ZB[jj[q]])
    jc, ic = np.nonzero(lab == comp)
    cxx, czz = float(XB[ic].mean()), float(ZB[jc].mean())
    # el punto de la mancha más cercano a su centro (para el marcador)
    k2 = int(np.argmin((XB[ic] - cxx) ** 2 + (ZB[jc] - czz) ** 2)); mx_, mz_ = float(XB[ic[k2]]), float(ZB[jc[k2]])
    grande = int(ok[np.argmax(tam[ok - 1])]); jg, ig = np.nonzero(lab == grande)
    kg = int(np.argmin((XB[ig] - XB[ig].mean()) ** 2 + (ZB[jg] - ZB[jg].mean()) ** 2)); gx, gz = float(XB[ig[kg]]), float(ZB[jg[kg]])
    az = (math.degrees(math.atan2(xq, -zq)) + CONV) % 360
    azg = (math.degrees(math.atan2(gx, -gz)) + CONV) % 360
    DONDE[CLASES[c]] = {
        'cerca': {'x': round(mx_), 'z': round(mz_), 'y': round(float(suelo(mx_, mz_)[0]) - COTA), 'dist': round(math.sqrt(xq * xq + zq * zq)),
                  'rumbo': rumbo(az), 'ha': round(float(tam[comp - 1]), 1), 'paraje': nombre_cerca(mx_, mz_),
                  'en_muniellos': bool(mask_m[jc[k2], ic[k2]])},
        'mayor': {'x': round(gx), 'z': round(gz), 'y': round(float(suelo(gx, gz)[0]) - COTA), 'dist': round(math.hypot(gx, gz)), 'rumbo': rumbo(azg),
                  'ha': round(float(tam[grande - 1])), 'paraje': nombre_cerca(gx, gz, 1500), 'en_muniellos': bool(mask_m[jg[kg], ig[kg]])},
        'ha_copa': round(area[c]), 'ha_copa_muniellos': round(area_m[c]),
    }
    print(CLASES[c], json.dumps(DONDE[CLASES[c]], ensure_ascii=False), flush=True)

# ---------- 8. árboles de cerca: copas sobre la ortofoto dentro del bosque, con su clase ----------
celda = 7.0
RA = 1700.0
nA = int(2 * RA / celda)
Ak = cv2.resize(OK_, (round(CER / celda), round(CER / celda)), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
lumK = Ak.mean(axis=2)
arb = []
rng = np.random.default_rng(11)
XA, ZA = np.meshgrid(-RA + (np.arange(nA) + .5) * celda, -RA + (np.arange(nA) + .5) * celda)
ib = np.clip(((XA + E0 - CX0) / PASO_B).astype(int), 0, BW - 1); jb = np.clip(((ZA - (N0 - CY1)) / PASO_B).astype(int), 0, BH - 1)
c1a, c2a, o1a, fca = CL1[jb, ib], CL2[jb, ib], OC1[jb, ib], FC[jb, ib]
# dentro de «cerca» la ortofoto fina dice dónde hay copa (oscuro); fuera, la cabida del MFE
ik = np.clip(((XA + CER / 2) / celda).astype(int), 0, lumK.shape[1] - 1); jk = np.clip(((ZA + CER / 2) / celda).astype(int), 0, lumK.shape[0] - 1)
dentroK = (np.abs(XA) < CER / 2 - 4) & (np.abs(ZA) < CER / 2 - 4)
copa = np.where(dentroK, lumK[jk, ik] < .30, rng.random(XA.shape) < fca / 10)
bos = (c1a >= 2) & (fca >= 1) & copa & (np.hypot(XA, ZA) < RA) & (np.hypot(XA, ZA) > 45)
for j, i in np.argwhere(bos):
    if rng.random() > .7: continue
    c = c1a[j, i] if rng.random() < o1a[j, i] / 10 else c2a[j, i]
    if c < 2: continue
    arb.append((XA[j, i] + rng.uniform(-2.8, 2.8), ZA[j, i] + rng.uniform(-2.8, 2.8), rng.uniform(.8, 1.2), c))
arb = np.array(arb)
orden = np.argsort(np.hypot(arb[:, 0], arb[:, 1]) + rng.uniform(0, 300, len(arb)))
arb = arb[orden][:16000]
(OUT / 'arboles.bin').write_bytes(np.c_[np.round(arb[:, 0] * 2), np.round(arb[:, 1] * 2), np.round(arb[:, 2] * 100), arb[:, 3]].astype('<i2').tobytes())
print('árboles', len(arb), dict(collections.Counter(CLASES[int(c)] for c in arb[:, 3])), flush=True)

# ---------- 9. sombreado del relieve para el plan B (luz del noroeste, la de los mapas) ----------
Hs = cv2.resize(dem, (BW // 2, BH // 2), interpolation=cv2.INTER_AREA)
gy, gx = np.gradient(Hs, 20.0)
az_l, alt_l = math.radians(315), math.radians(42)
nrm = np.sqrt(1 + gx ** 2 + gy ** 2)
# filas hacia el sur: el gradiente gy es d/dsur
sh = (math.sin(alt_l) + math.cos(alt_l) * (-gx * math.sin(az_l) + gy * math.cos(az_l))) / nrm
Image.fromarray(np.clip(sh * 255, 0, 255).astype(np.uint8)).save(OUT / 'sombreado.webp', quality=60, method=6)
(OUT / 'sombreado.png').unlink(missing_ok=True)

# ---------- 10. rótulos ----------
SITIOS = []
QUIERO = [('Veiga de Rengos', 'pueblo'), ('Mual', 'pueblo'), ('L.Larón', 'pueblo'), ('Pousada de Rengos', 'pueblo'), ('Sisterna', 'pueblo'),
          ('Oubachu', 'pueblo'), ('Moncóu', 'pueblo'), ('Larna', 'pueblo'), ('Omente', 'pueblo'), ('Taladrid', 'pueblo'),
          ('Tablizas de Muniellos', 'muniellos'), ('Pico Abedulín', 'pico'), ('Sierra de Muniellos', 'sierra')]
for n, tipo in QUIERO:
    p = next((q for q in NG if q['nombre'] == n), None)
    if not p: print('  sin', n); continue
    SITIOS.append({'nombre': CAST.get(n, n), 'oficial': n, 'tipo': tipo, 'ngbe': p['ngbe'], 'xz': [round(p['x'], 1), round(p['z'], 1)],
                   'y': round(float(suelo(p['x'], p['z'])[0]) - COTA, 1)})
SITIOS.append({'nombre': 'Reserva de Muniellos', 'tipo': 'reserva', 'xz': [round(cx_m), round(cz_m)], 'y': round(float(suelo(cx_m, cz_m)[0]) - COTA, 1)})
for p in SITIOS:
    a_ = (math.degrees(math.atan2(p['xz'][0], -p['xz'][1])) + CONV) % 360
    p['acimut'] = round(a_, 1); p['dist'] = round(math.hypot(*p['xz']))

meta = {
    'version': 1,
    'origen': {'utm29': [round(E0, 1), round(N0, 1)], 'latlon': [LAT0, LON0], 'cota': COTA, 'convergencia': round(CONV, 3)},
    'mallas': MALLAS,
    'bosques': {'archivo': 'bosques.png', 'w': BW, 'h': BH, 'x0': xc0, 'z0': zc0, 'x1': xc1, 'z1': zc1, 'paso': PASO_B, 'clases': CLASES,
                'formato': 'R = clase1·16 + clase2 · G = décimas de clase1 frente a clase2 ·16 + cabida/10 · B = 128 + distancia firmada al límite de Muniellos / 4 m'},
    'limite': {'archivo': 'muniellos.png', 'w': BW // 2, 'h': BH // 2, 'formato': 'gris = 128 + distancia firmada / 4 m (dentro > 128)'},
    'sombreado': {'archivo': 'sombreado.webp', 'w': BW // 2, 'h': BH // 2},
    'arboles': {'n': int(len(arb)), 'archivo': 'arboles.bin', 'formato': 'Int16 LE: x·2, z·2, escala·100, clase'},
    'muniellos': {'nombre': 'Reserva Natural Integral de Muniellos', 'ha': mun['properties']['superficie_ha'], 'limite': lim,
                  'centro': [round(cx_m), round(cz_m)], 'casa_dentro': dentro_casa, 'casa_al_limite_m': round(d_lim)},
    'casa_en_parque_natural': casa_en_parque,
    'donde': DONDE,
    'sitios': SITIOS,
    'fuente': 'Relieve MDT05 y MDT200, ortofoto PNOA y nombres del NGBE © Instituto Geográfico Nacional (CC BY 4.0) · '
              'Mapa Forestal de España y Espacios Naturales Protegidos © MITECO, IEPNB (CC BY 4.0)',
}
(OUT / 'terreno.json').write_text(json.dumps(meta, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
tot = 0
for p in sorted(OUT.iterdir()):
    tot += p.stat().st_size; print(f'{p.name:32} {p.stat().st_size // 1024:6} KB')
print(f'total img/valle: {tot / 1048576:.1f} MB')
