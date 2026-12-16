# Casa María Cecilia · el azulejo redibujado en vector (agente Azulejo, 2026-12-16).
#
# El cartel de cerámica de la puerta solo tiene unos 180 px reales en la foto de Booking 50770730
# (`ref/sello-crop.jpg`), así que NO se calca: se redibuja.
#   - Letras: cada trazo de pincel se da a mano como unos pocos puntos de paso, en el orden en que se
#     escriben. El script los encaja en el eje de la letra de la foto (máximo de la distancia al borde
#     de la máscara verde) y lee ahí el grosor; después suaviza eje y grosor. La forma pintada es la
#     unión de discos a lo largo del eje, trazada con potrace (curvas limpias, sin dientes del JPG).
#   - Placa: contorno de la máscara crema muy suavizado (pieza cortada a mano), más la parte de
#     «casa» como rectángulo con sus medidas.
#   - Casita: dibujada con coordenadas medidas en ref/azulejo-prueba/v-ventanas.png y v-casa.png.
# Unidades: píxeles del recorte (1170,340)-(1710,740) de la foto a 3000 px (las de la rejilla).
# Salida: marca/azulejo.svg, marca/azulejo-trazos.json, marca/azulejo-cabecera.svg,
#         marca/azulejo-pie.svg, marca/favicon.svg, ref/azulejo-prueba/mascara-letras.png
# Uso: python -I -X utf8 scripts/azulejo-dibujo.py
import json, math
from pathlib import Path
import numpy as np, potrace
from PIL import Image, ImageFilter, ImageDraw
from scipy import ndimage as nd

RAIZ = Path(__file__).resolve().parent.parent
X0, Y0, W, H = 1170, 340, 540, 400
K = 4

VERDE, VERDE_HONDO, CREMA, OCRE = '#2F6B4C', '#1F4F37', '#EEF0E5', '#D2B46E'

# ---------------------------------------------------------------- máscaras de la foto
foto = Image.open(RAIZ / 'ref/origen/booking/50770730.jpg').convert('RGB').crop((X0, Y0, X0 + W, Y0 + H))
big = foto.resize((W * K, H * K), Image.LANCZOS).filter(ImageFilter.GaussianBlur(4))
a = np.asarray(big).astype(int)
R, G, B = a[..., 0], a[..., 1], a[..., 2]
yy, xx = np.mgrid[0:H * K, 0:W * K] / K
letras = (G > R + 16) & (G > B + 2) & (R < 175) & (yy > 165)
letras = nd.binary_opening(letras, iterations=2)
lab, n = nd.label(letras)
tam = nd.sum(letras, lab, range(1, n + 1))
letras = np.isin(lab, 1 + np.where(tam > 20 * K * K)[0])
dist = nd.distance_transform_edt(letras) / K            # en unidades del recorte
dist_s = nd.gaussian_filter(dist, K * .6)

crema = (a.sum(-1) > 560) & (np.abs(R - B) < 40) & (yy > 150)
placa_m = nd.binary_closing(crema | letras, iterations=6)
placa_m = nd.binary_fill_holes(placa_m)
lab, n = nd.label(placa_m)
tam = nd.sum(placa_m, lab, range(1, n + 1))
placa_m = lab == (1 + int(np.argmax(tam)))
placa_m = nd.binary_opening(placa_m, iterations=5)
placa_m = nd.binary_fill_holes(nd.binary_closing(placa_m, iterations=10))


def muestra(img, x, y):
    return nd.map_coordinates(img, [[y * K], [x * K]], order=1, mode='constant')[0]


# ---------------------------------------------------------------- utilidades de curvas
def catmull(pts, paso=.5, cerrado=False):
    """Catmull-Rom centrípeta muestreado cada ~paso unidades."""
    P = [np.array(p, float) for p in pts]
    if cerrado:
        P = [P[-1]] + P + [P[0], P[1]]
    else:
        P = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        t0 = 0
        t1 = t0 + max(np.linalg.norm(p1 - p0), 1e-3) ** .5
        t2 = t1 + max(np.linalg.norm(p2 - p1), 1e-3) ** .5
        t3 = t2 + max(np.linalg.norm(p3 - p2), 1e-3) ** .5
        m = max(2, int(np.linalg.norm(p2 - p1) / paso))
        for t in np.linspace(t1, t2, m, endpoint=False):
            A1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
            A2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
            A3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
            B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2
            B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3
            out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    out.append(P[-2])
    return np.array(out)


def media(v, w):
    if w < 2:
        return v
    k = np.ones(w) / w
    if v.ndim == 1:
        pad = np.pad(v, w, mode='edge')
        return np.convolve(pad, k, 'same')[w:-w]
    return np.stack([media(v[:, i], w) for i in range(v.shape[1])], 1)


def rdp(p, eps):
    if len(p) < 3:
        return p
    a_, b_ = p[0], p[-1]
    ab = b_ - a_
    L = np.linalg.norm(ab)
    if L == 0:
        d = np.linalg.norm(p - a_, axis=1)
    else:
        d = np.abs(ab[0] * (p[:, 1] - a_[1]) - ab[1] * (p[:, 0] - a_[0])) / L
    i = int(np.argmax(d))
    if d[i] > eps:
        return np.vstack([rdp(p[:i + 1], eps)[:-1], rdp(p[i:], eps)])
    return np.array([a_, b_])


def bezier(p, cerrado=False, f='{:.1f}'):
    """Puntos -> path con Catmull-Rom convertido a cúbicas."""
    p = [np.array(q) for q in p]
    s = lambda q: f.format(q[0]) + ' ' + f.format(q[1])
    if len(p) == 2:
        return 'M' + s(p[0]) + 'L' + s(p[1])
    n = len(p)
    d = 'M' + s(p[0])
    for i in range(n - (0 if cerrado else 1)):
        p0 = p[(i - 1) % n] if (cerrado or i > 0) else p[0]
        p1, p2 = p[i], p[(i + 1) % n]
        p3 = p[(i + 2) % n] if (cerrado or i + 2 < n) else p2
        c1 = p1 + (p2 - p0) / 6
        c2 = p2 - (p3 - p1) / 6
        d += 'C' + s(c1) + ' ' + s(c2) + ' ' + s(p2)
    return d + ('Z' if cerrado else '')


def traza(mask, escala, dx=0, dy=0, turd=10, alphamax=1.1, opttol=.4, f='{:.1f}'):
    bm = potrace.Bitmap(~mask)
    pl = bm.trace(turdsize=turd, alphamax=alphamax, opticurve=True, opttolerance=opttol)
    q = lambda p: f.format(p.x / escala + dx) + ' ' + f.format(p.y / escala + dy)
    d = []
    for c in pl:
        d.append('M' + q(c.start_point))
        for sg in c.segments:
            d.append(('L' + q(sg.c) + 'L' + q(sg.end_point)) if sg.is_corner else ('C' + q(sg.c1) + ' ' + q(sg.c2) + ' ' + q(sg.end_point)))
        d.append('Z')
    return ''.join(d)


# ---------------------------------------------------------------- los trazos, en orden de escritura
# (letra, puntos de paso, grosor fijo o None = leerlo de la foto, cerrado)
TRAZOS = [
    ('c', [(161, 176), (147, 173), (134, 181), (127, 197), (129, 213), (139, 226), (154, 232), (163, 232)], None),
    ('a', [(178, 180), (191, 175), (203, 182), (209, 196), (211, 211), (203, 222), (191, 221), (185, 208), (190, 197), (201, 195), (209, 199)], None),
    ('s', [(263, 184), (252, 177), (238, 178), (232, 187), (239, 196), (252, 201), (264, 208), (263, 218), (250, 221), (236, 219), (228, 216)], None),
    ('a', [(283, 177), (296, 185), (306, 197), (310, 210), (305, 222), (293, 224), (284, 215), (287, 202), (297, 197), (307, 201)], None),
    ('M', [(55, 368), (45, 350), (36, 325), (30, 295), (32, 265), (40, 247), (52, 243), (61, 247), (67, 252), (69, 258)], None),
    ('M', [(69, 257), (74, 246), (80, 239), (89, 234), (102, 233), (112, 237), (117, 250), (118, 272), (115, 300), (108, 330), (101, 352), (98, 369)], None),
    ('ª', [(145, 249), (140.5, 247.5), (137, 250.5), (137, 255.5), (140.5, 258), (144.5, 255.5), (145.3, 250), (145.8, 258.5)], 2.7),
    ('ª', [(137.6, 267.6), (147.6, 262.2)], 2.5),
    ('C', [(228, 239), (215, 240), (198, 245), (182, 251), (169, 260), (159, 275), (154, 297), (155, 320), (163, 340), (180, 357), (201, 367), (228, 371)], None),
    ('e', [(250, 263), (243, 273), (230, 276), (218, 284), (210, 300), (209, 320), (215, 338), (230, 354), (256, 365)], None),
    ('e', [(212, 316), (228, 316)], None),
    ('c', [(299, 272), (285, 275), (268, 281), (258, 292), (252, 310), (254, 330), (263, 347), (278, 358), (291, 363)], None),
    ('i', [(331, 268), (326, 285), (324, 313), (322, 340), (315, 354)], None),
    ('l', [(373, 270), (361, 276), (357, 292), (357, 322), (366, 334), (383, 347), (398, 360), (414, 368), (430, 368)], None),
    ('i', [(418, 278), (410, 288), (407, 307), (407, 327), (417, 338)], None),
    ('a', [(437, 280), (452, 287), (468, 300), (485, 312), (499, 326)], None),
    ('a', [(494, 318), (478, 309), (462, 313), (453, 328), (458, 345), (474, 353), (492, 349), (502, 338), (514, 335)], None),
    ('MR', [(497.5, 311), (498.5, 302.5), (502, 308.5), (505.5, 302.5), (506.5, 311)], 1.5),
    ('MR', [(509, 311.5), (509, 302.5), (512.5, 302.6), (513.6, 304.8), (512.2, 306.8), (509.6, 307), (514, 311.6)], 1.5),
]


def encaja(pts, fijo):
    c = catmull(pts)
    if fijo:
        return c, np.full(len(c), fijo)
    t = np.gradient(c, axis=0)
    t /= np.linalg.norm(t, axis=1, keepdims=True) + 1e-9
    nrm = np.stack([-t[:, 1], t[:, 0]], 1)
    offs = np.arange(-4, 4.01, .25)
    mov = []
    for p, nv in zip(c, nrm):
        v = [muestra(dist_s, *(p + o * nv)) - .06 * abs(o) for o in offs]
        mov.append(p + offs[int(np.argmax(v))] * nv)
    mov = np.array(mov)
    # los extremos se quedan donde se dieron (ahí el eje de la máscara se va hacia la punta redonda)
    w = np.clip(np.minimum(np.arange(len(c)), np.arange(len(c))[::-1]) / 10, 0, 1)[:, None]
    mov = c * (1 - w) + mov * w
    mov = media(mov, 13)
    mov[0], mov[-1] = c[0] * .5 + mov[0] * .5, c[-1] * .5 + mov[-1] * .5
    g = np.array([2 * muestra(dist, *p) for p in mov])
    med = np.median(g[g > 0]) if (g > 0).any() else 6
    # la máscara sale de una foto blanda: ensancha ~7 %. Grosor casi constante, como una brocha cargada
    g = np.clip(g * .93, .85 * med * .93, 1.12 * med * .93)
    g = media(g, 31)
    # pincel: entra con algo menos de carga y sale afinándose un poco
    s = np.cumsum(np.r_[0, np.linalg.norm(np.diff(mov, axis=0), axis=1)])
    L = s[-1]
    g *= (.86 + .14 * np.clip(s / 6, 0, 1)) * (.74 + .26 * np.clip((L - s) / 10, 0, 1))
    return mov, g


K2 = 8
trazos_svg, trazos_json, union = [], [], np.zeros((H * K2, W * K2), bool)
formas, cajas = {}, {}
for i, (letra, pts, fijo) in enumerate(TRAZOS):
    eje, g = encaja(pts, fijo)
    x0, y0 = np.floor(eje.min(0) - g.max() - 2).astype(int)
    x1, y1 = np.ceil(eje.max(0) + g.max() + 2).astype(int)
    im = Image.new('1', ((x1 - x0) * K2, (y1 - y0) * K2), 0)
    dr = ImageDraw.Draw(im)
    for p, gg in zip(eje, g):
        r = gg / 2 * K2
        cx, cy = (p[0] - x0) * K2, (p[1] - y0) * K2
        dr.ellipse((cx - r, cy - r, cx + r, cy + r), fill=1)
    m = np.asarray(im, bool)
    m = np.pad(m, 4)
    ys, xs = np.nonzero(m)
    union[np.clip(ys - 4 + y0 * K2, 0, H * K2 - 1), np.clip(xs - 4 + x0 * K2, 0, W * K2 - 1)] = True
    d = traza(m, K2, x0 - 4 / K2, y0 - 4 / K2, turd=2, alphamax=1.0, opttol=.8, f='{:.2f}' if fijo and fijo < 3 else '{:.1f}')
    ident = f't{i + 1:02d}'
    eje_s = rdp(eje, .5)
    d_eje = bezier(eje_s, f='{:.2f}' if fijo and fijo < 3 else '{:.1f}')
    # la veta: donde la brocha deja más esmalte, el verde sale más hondo (en el centro del trazo)
    veta = '' if fijo else f'<path class="veta" stroke-width="{np.mean(g) * .42:.1f}" d="{d_eje}"/>'
    trazos_svg.append(f'<g class="trazo" id="{ident}" data-letra="{letra}"><path class="forma" d="{d}"/>{veta}</g>')
    formas[ident] = (d, d_eje, float(np.mean(g)), letra)
    cajas[ident] = (eje.min(0) - g.max() / 2, eje.max(0) + g.max() / 2)
    largo = float(np.sum(np.linalg.norm(np.diff(eje, axis=0), axis=1)))
    trazos_json.append({
        'id': ident, 'letra': letra,
        'eje': d_eje,
        'ancho': round(float(g.max()) + 2.5, 1),
        'grosor_medio': round(float(np.mean(g)), 2),
        'largo': round(largo, 1),
    })
    print(f'{ident} {letra:2} largo {largo:6.1f} grosor {g.min():5.1f}-{g.max():5.1f}')

# ---------------------------------------------------------------- la placa
pm = Image.fromarray((placa_m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(K * 2.2))
pm = np.asarray(pm) > 127
# la parte de «casa»: un rectángulo cortado a mano, metido bajo el alero
rect = Image.new('L', (W * K, H * K), 0)
ImageDraw.Draw(rect).polygon([(p[0] * K, p[1] * K) for p in [(121, 150), (322.5, 150), (323.5, 200), (323, 239), (180, 250), (119, 238), (120.5, 200)]], fill=255)
pm |= np.asarray(rect) > 0
# las letras nunca se salen de la placa: la placa las contiene con un margen
um = Image.fromarray((union * 255).astype(np.uint8)).resize((W * K, H * K), Image.BILINEAR)
pm |= nd.binary_dilation(np.asarray(um) > 127, iterations=int(1.5 * K))
pm = nd.binary_fill_holes(nd.binary_closing(pm, iterations=3 * K))
d_placa = traza(pm, K, turd=400, alphamax=1.15, opttol=1.2)

# ---------------------------------------------------------------- la casita
def yb(x, a_, b_):  # recta entre dos puntos, para leer y en x
    (xa, ya), (xb, yb_) = a_, b_
    return ya + (yb_ - ya) * (x - xa) / (xb - xa)


# borde de pizarra del tejado: festón pequeño, como las losas que asoman
fest = []
for j, x in enumerate(np.arange(6, 523, 7.5)):
    base = 24.5 - 4.2 * math.sin(math.pi * (x - 6) / 517) + 1.5 * (x / 523)
    fest.append((x, base - (1.3 if j % 2 else 0)))
d_pizarra = 'M4 29' + ''.join(f'L{x:.1f} {y:.1f}' for x, y in fest) + 'L524 25L522 30' + \
    ''.join(f'L{x:.1f} {y + 4.5:.1f}' for x, y in fest[::-1]) + 'Z'
d_tejado = 'M5 28.5 C120 23.5 380 22.8 523 26.5 L517 37 C510 48 502 57 494 64.5 C360 61.5 180 57.5 42 57 C30 50 16 40 5 28.5Z'
d_pared = 'M44 56.5 C180 57.5 340 61 472 64.5 L472 146 C400 135 300 128 200 124.5 C140 123 90 124 46 126Z'
d_sombra_izq = 'M44 56.5 L57 57 L58 128 L46 128Z'
d_alero = ('M43 124 C120 121.5 210 122 290 128 C370 134 440 144 486 155 C505 161 520 172 528 184 '
           'L522 201 C505 190 482 183 452 177 C390 164 300 150 220 149 C140 148.5 85 157 47 167Z')
tablas = ('M48 135 C150 131 260 133 350 142 C420 149 470 160 505 175 '
          'M48 147 C150 140 250 140 340 149 C410 156 465 167 500 182 '
          'M48 158 C140 150 240 147 330 155 C400 161 455 172 494 187')
d_mensula = 'M43 170.5 L52 164 L122.5 214.5 L115 222.5Z'
d_mensula_luz = 'M46 168 L52 164 L121 213'
postes = ['M407.5 171 L421 173 L421.5 266 L409 265Z', 'M500 197 L513.5 200 L514 297.5 L501.5 296Z']
postes_luz = ['M412 174 L413 264', 'M505 200 L506 295']

VENTANAS = [  # esquinas (sup-izq, sup-der, inf-der, inf-izq), columnas, filas
    ([(60, 74), (170, 66.5), (170.5, 121), (62.5, 129)], 5, 3),
    ([(200, 61), (260, 61), (260, 112), (200, 113)], 3, 3),
    ([(291, 61), (357, 61.5), (357, 116), (291, 115)], 3, 3),
    ([(384, 69), (451, 77), (450, 132), (382.5, 129)], 3, 3),
]


def bil(q, u, v):
    (a_, b_, c_, d_) = [np.array(p, float) for p in q]
    return (a_ * (1 - u) + b_ * u) * (1 - v) + (d_ * (1 - u) + c_ * u) * v


vent, rej, brillos = [], [], []
for q, nc, nf in VENTANAS:
    vent.append('M' + 'L'.join(f'{x:.1f} {y:.1f}' for x, y in q) + 'Z')
    for i in range(1, nc):
        p0, p1 = bil(q, i / nc, 0), bil(q, i / nc, 1)
        rej.append(f'M{p0[0]:.1f} {p0[1]:.1f}L{p1[0]:.1f} {p1[1]:.1f}')
    for j in range(1, nf):
        p0, p1 = bil(q, 0, j / nf), bil(q, 1, j / nf)
        rej.append(f'M{p0[0]:.1f} {p0[1]:.1f}L{p1[0]:.1f} {p1[1]:.1f}')
    # un toque de esmalte blanco en algunos cristales, como el pintor
    for i in range(nc):
        for j in range(nf):
            if (i * 7 + j * 3) % 4 == 0:
                c0 = bil(q, (i + .22) / nc, (j + .3) / nf)
                c1 = bil(q, (i + .62) / nc, (j + .3) / nf)
                brillos.append(f'M{c0[0]:.1f} {c0[1]:.1f}L{c1[0]:.1f} {c1[1]:.1f}')

# ---------------------------------------------------------------- escribir
ESTILO = f'''.placa{{fill:{CREMA};stroke:#CFCCB0;stroke-width:1.6}}
  .letras{{fill:{VERDE}}} .veta{{fill:none;stroke:{VERDE_HONDO};stroke-linecap:round;stroke-linejoin:round;opacity:.55}} .pizarra{{fill:#4A4B44}} .tejado{{fill:{OCRE}}} .tejado-veta{{fill:none;stroke:#B99550;stroke-width:1.3;stroke-linecap:round;opacity:.55}}
  .pared{{fill:#C6CAB0}} .pared-sombra{{fill:#3A4339}} .vidrio{{fill:#C3CFCE;stroke:#33403A;stroke-width:3.2;stroke-linejoin:round}}
  .rejilla{{fill:none;stroke:#33403A;stroke-width:1.7;stroke-linecap:round}} .brillo{{fill:none;stroke:#F4F7F2;stroke-width:2.2;stroke-linecap:round;opacity:.8}}
  .alero{{fill:#2E3532}} .tablas{{fill:none;stroke:#56605A;stroke-width:1.2;opacity:.75}}
  .mensula{{fill:#56636B}} .mensula-luz{{fill:none;stroke:#8C9AA2;stroke-width:1.6;stroke-linecap:round}}
  .poste{{fill:#353A30}} .poste-luz{{fill:none;stroke:#6E7462;stroke-width:1.4;stroke-linecap:round}}'''

vetas = 'M60 40 C160 36 300 36 470 42M90 50 C200 47 330 49 470 55'
casita = f'''<g class="casita">
  <path class="pizarra" d="{d_pizarra}"/>
  <path class="tejado" d="{d_tejado}"/>
  <path class="tejado-veta" d="{vetas}"/>
  <path class="pared" d="{d_pared}"/>
  <path class="pared-sombra" d="{d_sombra_izq}"/>
  <path class="vidrio" d="{''.join(vent)}"/>
  <path class="rejilla" d="{''.join(rej)}"/>
  <path class="brillo" d="{''.join(brillos)}"/>
  <path class="alero" d="{d_alero}"/>
  <path class="tablas" d="{tablas}"/>
  <path class="mensula" d="{d_mensula}"/>
  <path class="mensula-luz" d="{d_mensula_luz}"/>
  <path class="poste" d="{''.join(postes)}"/>
  <path class="poste-luz" d="{''.join(postes_luz)}"/>
</g>'''

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 10 540 380" role="img" aria-label="Casa M.ª Cecilia">
<style>
  {ESTILO}
</style>
<path class="placa" d="{d_placa}"/>
{casita}
<g class="letras">
{chr(10).join(trazos_svg)}
</g>
</svg>
'''
(RAIZ / 'marca/azulejo.svg').write_text(svg, encoding='utf-8')

CASITA_CAJA = {'x0': 4, 'y0': 19, 'x1': 528, 'y1': 201}  # del borde de pizarra al alero, para el vuelo
json_out = {
    'viewBox': [0, 10, 540, 380],
    'nota': 'Ejes de los trazos de pincel en el orden en que se escriben. Cada id es un <path> de '
            'marca/azulejo.svg (la forma pintada); "eje" es su línea central y "ancho" el grosor de la '
            'brocha que la descubre (máscara). "largo" en unidades del viewBox, para repartir el tiempo.',
    'casita': CASITA_CAJA,
    'trazos': trazos_json,
}
(RAIZ / 'marca/azulejo-trazos.json').write_text(json.dumps(json_out, ensure_ascii=False, indent=1), encoding='utf-8')

Image.fromarray((placa_m * 90 + letras * 165).astype(np.uint8)).resize((W, H)).save(RAIZ / 'ref/azulejo-prueba/mascara-letras.png')
print('azulejo.svg', len(svg.encode()), 'bytes')
# ---------------------------------------------------------------- variantes
import re


def redondea(texto):  # a tamaño de cabecera o favicon, una décima de unidad no se ve: enteros
    return re.sub(r' d="[^"]+"', lambda m: re.sub(r'-?\d+\.\d+', lambda n: str(round(float(n.group()))), m.group()), texto)


def escribe(nombre, texto, entero=False):
    if entero:
        texto = redondea(texto)
    (RAIZ / 'marca' / nombre).write_text(texto, encoding='utf-8')
    print(nombre, len(texto.encode()), 'bytes')


# CABECERA (a ~62 px de ancho): sin lo que a ese tamaño es ruido (cuarterones, vetas, firma, tablas);
# las letras algo más gruesas para que se lean sobre la foto
letras_cab = ''.join(f'<path d="{v[0]}"/>' for k, v in formas.items() if v[3] != 'MR')
casita_cab = '\n'.join(l for l in casita.split('\n') if not any(c in l for c in ('rejilla', 'brillo', 'tablas', 'tejado-veta', '-luz')))
escribe('azulejo-cabecera.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 10 540 380" role="img" aria-label="Casa M.ª Cecilia">
<style>
  {ESTILO}
  .vidrio{{stroke-width:6}} .letras{{stroke:{VERDE};stroke-width:3.2;stroke-linejoin:round}}
</style>
<path class="placa" d="{d_placa}"/>
{casita_cab}
<g class="letras">{letras_cab}</g>
</svg>
''', entero=True)

# PIE (§5 bis: el objeto entero y quieto): con una luz fija ya horneada, la de media tarde por la izquierda
brillo_letras = ''.join(f'<path stroke-width="{v[2] * .16:.1f}" d="{v[1]}"/>' for k, v in formas.items() if v[3] not in ('MR', 'ª') and k != 't11')
escribe('azulejo-pie.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 10 540 380" role="img" aria-label="El azulejo de Casa M.ª Cecilia">
<style>
  {ESTILO}
  .lustre{{fill:url(#pie-lustre)}} .canto{{fill:none;stroke:url(#pie-canto);stroke-width:3.2}}
  .brillo-letras{{fill:none;stroke:#BFE3C9;stroke-linecap:round;opacity:.5}}
</style>
<defs>
  <linearGradient id="pie-lustre" x1="0" y1="0" x2="1" y2="1">
    <stop offset=".18" stop-color="#FFF6DF" stop-opacity="0"/>
    <stop offset=".34" stop-color="#FFF6DF" stop-opacity=".5"/>
    <stop offset=".44" stop-color="#FFF6DF" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="pie-canto" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#FFFCF0"/>
    <stop offset=".55" stop-color="#D9D6BE"/>
    <stop offset="1" stop-color="#A9A687"/>
  </linearGradient>
  <clipPath id="pie-recorte"><path d="{d_placa}"/></clipPath>
</defs>
<path class="placa" d="{d_placa}"/>
<path class="canto" d="{d_placa}"/>
{casita}
<g class="letras">
{chr(10).join(trazos_svg)}
</g>
<g class="brillo-letras" transform="translate(-1.1 -1.3)">{brillo_letras}</g>
<rect class="lustre" x="0" y="150" width="540" height="240" clip-path="url(#pie-recorte)"/>
</svg>
''')

# FAVICON: el tejado ocre sobre la M de corazón, en un trozo de placa cortado a mano
(mx0, my0), (mx1, my1) = np.min([cajas['t05'][0], cajas['t06'][0]], 0), np.max([cajas['t05'][1], cajas['t06'][1]], 0)
esc = 104 / (my1 - my0)
tx, ty = 80 - (mx0 + mx1) / 2 * esc, 46 - my0 * esc
m_fav = ''.join(f'<path d="{formas[k][0]}"/>' for k in ('t05', 't06'))
escribe('favicon.svg', f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
<path fill="{CREMA}" d="M14 30 C40 27 120 26 148 31 C152 70 151 110 147 146 C120 152 52 153 13 148 C9 110 9 68 14 30Z"/>
<path fill="{OCRE}" d="M2 30 C40 20 120 18 158 26 L150 42 C110 36 50 37 10 42Z"/>
<path fill="#4A4B44" d="M2 30 C40 20 120 18 158 26 L157 21 C120 13 40 15 3 25Z"/>
<g fill="{VERDE}" stroke="{VERDE}" stroke-width="2.6" stroke-linejoin="round" transform="translate({tx:.2f} {ty:.2f}) scale({esc:.4f})">{m_fav}</g>
</svg>
''')

