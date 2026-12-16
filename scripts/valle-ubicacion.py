# ¿Dónde está la casa de verdad? (agente Valle). Catastro INSPIRE (edificios) + ortofoto PNOA alrededor del punto
# de la ficha oficial (43,045901 −6,616942). Láminas a ref/valle-prueba/ubicacion-*.jpg; crudo a ref/raw/valle-*.
# Uso: python -I -X utf8 scripts/valle-ubicacion.py [lado_m] [centro_lat centro_lon]
import importlib.util, json, pathlib, re, sys
import numpy as np, cv2
from PIL import Image, ImageDraw, ImageFont
sys.stdout.reconfigure(encoding='utf-8')
_s = importlib.util.spec_from_file_location('vc', pathlib.Path(__file__).with_name('valle-comun.py')); vc = importlib.util.module_from_spec(_s); _s.loader.exec_module(vc)

LAT, LON = 43.045901, -6.616942
E0, N0 = (float(v) for v in vc.a_utm(LAT, LON))
print(f'ficha → UTM29 {E0:.1f} {N0:.1f}')
LADO = float(sys.argv[1]) if len(sys.argv) > 1 else 400
if len(sys.argv) > 3:
    EC, NC = (float(v) for v in vc.a_utm(float(sys.argv[2]), float(sys.argv[3])))
else:
    EC, NC = E0, N0

# edificios del Catastro en 1,2 km alrededor del punto de la ficha (una vez)
def catastro(tipo):
    e0, n0, e1, n1 = round(E0 - 600), round(N0 - 600), round(E0 + 600), round(N0 + 600)
    f = vc.RAW / f'valle-catastro-{tipo}-{e0}-{n0}.gml'
    try:
        xml = vc.baja('https://ovc.catastro.meh.es/INSPIRE/wfsBU.aspx?service=WFS&version=2.0.0&request=GetFeature'
                      f'&typenames=BU:{tipo}&srsname=EPSG::25829&bbox={e0},{n0},{e1},{n1}', f, 250, intentos=1).decode('latin-1')
    except Exception as ex:
        print('Catastro no responde:', str(ex)[:120]); return []
    if 'ExceptionReport' in xml[:600] or 'gml:' not in xml[:3000]:
        print('Catastro no da GML (¿mantenimiento?):', re.sub(r'<[^>]*>|\s+', ' ', xml)[-300:].strip()[:160]); f.unlink(); return []
    out = []
    tag = 'bu-ext2d:BuildingPart' if tipo == 'BuildingPart' else 'bu-ext2d:Building'
    for m in re.finditer(rf'<{tag} gml:id="ES\.SDGC\.BU\.([^"]+)"(.*?)</{tag}>', xml, re.S):
        lid, cuerpo = m.group(1), m.group(2)
        pis = re.search(r'numberOfFloorsAboveGround>(\d+)<', cuerpo)
        uso = re.search(r'currentUse>([^<]+)<', cuerpo)
        ano = re.search(r'<bu-core2d:beginning>(\d{4})', cuerpo)
        sup = re.search(r'<bu-ext2d:value uom="m2">(\d+)<', cuerpo)
        for pl in re.finditer(r'<gml:posList[^>]*>([^<]+)</gml:posList>', cuerpo):
            v = list(map(float, pl.group(1).split()))
            out.append({'id': lid, 'pisos': int(pis.group(1)) if pis else None, 'uso': uso.group(1) if uso else None,
                        'ano': ano.group(1) if ano else None, 'sup': int(sup.group(1)) if sup else None,
                        'anillo': [(v[i], v[i + 1]) for i in range(0, len(v), 2)]})
    return out

edif = catastro('Building')
partes = catastro('BuildingPart')
print('edificios', len({e["id"] for e in edif}), '· partes', len(partes))

# ortofoto
W = int(min(2400, LADO / .2))
e0, n0, e1, n1 = EC - LADO / 2, NC - LADO / 2, EC + LADO / 2, NC + LADO / 2
img = vc.orto(e0, n0, e1, n1, W, W, f'ubic-{EC:.0f}-{NC:.0f}-{LADO:.0f}-{W}.jpg')
im = Image.fromarray(img); d = ImageDraw.Draw(im)
px = lambda E, N: ((E - e0) / LADO * W, (n1 - N) / LADO * W)
try: fnt = ImageFont.truetype('arial.ttf', 14)
except OSError: fnt = None
for p in partes:
    d.line([px(*q) for q in p['anillo']], fill=(255, 210, 0), width=1)
vistos = set()
for e in edif:
    d.line([px(*q) for q in e['anillo']], fill=(255, 40, 40), width=2)
    if e['id'] in vistos: continue
    vistos.add(e['id'])
    xs = [px(*q) for q in e['anillo']]
    cx, cy = sum(x for x, _ in xs) / len(xs), sum(y for _, y in xs) / len(xs)
    if 0 < cx < W and 0 < cy < W:
        d.text((cx + 3, cy + 3), f"{e['id'][-7:]} {e['uso'] or ''} {e['ano'] or ''} {e['sup'] or ''}", fill=(255, 255, 255), font=fnt)
x, y = px(E0, N0); d.ellipse([x - 8, y - 8, x + 8, y + 8], outline=(0, 200, 255), width=3)
d.text((x + 10, y - 20), 'ficha', fill=(0, 220, 255), font=fnt)
# escala 50 m
d.line([(20, W - 20), (20 + 50 / LADO * W, W - 20)], fill=(255, 255, 255), width=4); d.text((20, W - 40), '50 m', fill=(255, 255, 255), font=fnt)
salida = vc.PRUEBA / f'ubicacion-{LADO:.0f}m-{EC:.0f}-{NC:.0f}.jpg'
im.save(salida, quality=88)
print('lámina', salida)
# los edificios dentro de la lámina, por distancia al punto de la ficha
fila = {}
for e in edif:
    a = np.array(e['anillo']); c = a.mean(0)
    if abs(c[0] - EC) < LADO / 2 and abs(c[1] - NC) < LADO / 2:
        A = 0.5 * abs(np.dot(a[:-1, 0], a[1:, 1]) - np.dot(a[1:, 0], a[:-1, 1]))
        fila[e['id']] = (round(float(np.hypot(c[0] - E0, c[1] - N0))), e['uso'], e['ano'], e['sup'], round(A), round(float(c[0]), 1), round(float(c[1]), 1))
for k, v in sorted(fila.items(), key=lambda kv: kv[1][0]): print(k, v)
