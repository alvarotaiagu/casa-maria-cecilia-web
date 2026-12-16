# Casa María Cecilia · capas de la portada B «Entre hortensias» (agente Web).
# Uso:  python -I -X utf8 scripts/imagenes.py      (desde la carpeta de la web)
# Parte del script de los bocetos (ref/bocetos/scripts/imagenes.py) y arregla lo que se vio en el boceto:
#  - img/hortensias-<w>.webp: las hortensias recortadas con alfa (igual que en el boceto).
#  - img/casa-fondo-<w>.webp: la casa SIN las hortensias detrás. En el boceto, detrás de la capa de flores había
#    el mismo macizo desenfocado, y al moverse la capa asomaba «una mancha rosa borrosa con borde». Ahora el hueco
#    se rellena con lo que hay justo encima del macizo (césped a la izquierda, seto a la derecha), alargado hacia
#    abajo, muy desenfocado y algo oscurecido: detrás de las flores hay jardín en sombra, sin rosa y sin borde.
# Nunca amplía: la foto de Booking (50752545) es de 3000 px ampliados; el detalle real llega a ~1.200.
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as nd

ORIGEN = 'ref/origen/booking/50752545.jpg'

def capas(w):
    im = Image.open(ORIGEN).convert('RGB').resize((w, round(w * 2 / 3)), Image.LANCZOS)
    hsv = np.asarray(im.convert('HSV')).astype(float)
    h, s, v = hsv[..., 0] * 360 / 255, hsv[..., 1] / 255, hsv[..., 2] / 255
    flor = ((h > 255) | (h < 12)) & (s > .18) & (v > .45)
    flor = nd.binary_opening(flor, iterations=1)
    lab, n = nd.label(flor); tam = nd.sum(flor, lab, range(1, n + 1))
    flor = np.isin(lab, 1 + np.where(tam > (w / 1280) ** 2 * 120)[0])
    H, W = flor.shape
    cols = np.full(W, H, float)
    ys, xs = np.where(flor)
    for x in range(W):
        c = ys[xs == x]
        if len(c): cols[x] = np.percentile(c, 2)
    k = max(3, W // 28)
    perfil = nd.minimum_filter1d(cols, k)
    perfil = nd.gaussian_filter1d(perfil, W / 260)
    perfil = np.minimum(perfil, nd.gaussian_filter1d(cols, W / 500) + 4)
    perfil = np.minimum(perfil, H * .86)
    yy = np.arange(H)[:, None]
    base = yy >= perfil[None, :]
    hoja = (h > 60) & (h < 160) & (s > .25) & (v > .25)
    franja = (yy < perfil[None, :] + H * .05)
    capa = base & ~(franja & ~(nd.binary_dilation(flor | hoja, iterations=2)))
    capa = nd.binary_fill_holes(nd.binary_closing(capa, iterations=3))
    alfa = Image.fromarray((capa * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(w / 900))
    rgba = im.copy(); rgba.putalpha(alfa)
    rgba.save(f'img/hortensias-{w}.webp', quality=84, method=6)

    # ---- fondo: el hueco del macizo, relleno con el jardín de encima alargado hacia abajo ----
    hueco = nd.binary_dilation(capa, iterations=max(2, w // 64))
    a = np.asarray(im).astype(float)
    relleno = a.copy()
    margen = max(3, w // 160)
    alto_banda = max(4, w // 120)
    for x in range(W):
        filas = np.where(hueco[:, x])[0]
        if not len(filas): continue
        y0 = max(0, filas[0] - margen)
        muestra = a[max(0, y0 - alto_banda):y0 + 1, x].mean(axis=0)
        relleno[y0:, x] = muestra
    # desenfoque fuerte en horizontal (funde las columnas) y algo menos en vertical
    relleno = nd.gaussian_filter(relleno, sigma=(w / 60, w / 14, 0))
    # en sombra hacia abajo, hacia el verde oscuro de la página (--monte)
    rampa = np.clip((yy - perfil.min()) / (H - perfil.min()), 0, 1)[..., None] * (yy >= perfil.min())[..., None]
    sombra = np.array([24, 36, 28], float)
    relleno = relleno * (1 - .55 * rampa) + sombra * .55 * rampa
    m = np.clip(nd.gaussian_filter(hueco.astype(float), sigma=w / 55) * 1.6, 0, 1)[..., None]
    fondo = a * (1 - m) + relleno * m
    Image.fromarray(np.clip(fondo, 0, 255).astype(np.uint8)).save(f'img/casa-fondo-{w}.webp', quality=82, method=6)
    print('portada B', w, 'perfil mínimo', int(perfil.min()))

if __name__ == '__main__':
    for w in (800, 1280):
        capas(w)
