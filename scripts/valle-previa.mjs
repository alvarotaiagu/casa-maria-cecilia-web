// Vista previa POR SOFTWARE de «Los bosques de alrededor» (agente Valle): marcha de rayos en Node sobre las mismas
// alturas que pinta el navegador (funcionAltura de js/valle/terreno.js, con los .bin de img/valle/), la cámara de
// js/valle/escena.js (poseCamara, VISTAS), el sol y la luna de js/valle/sol.js, los colores de js/valle/luz.js y los
// bosques como los pinta el shader (bosques.png + colorEn + manchas de js/valle/bosques.js), con la sombra que el monte se
// hace a sí mismo y el límite de Muniellos. Sin WebGL ni navegador.
// Sirve para ELEGIR y COMPROBAR encuadre, luz, colores del día y rótulos (qué tapa a qué, dónde cae la casa, si se ve la
// reserva); NO es el aspecto final: sin árboles en 3D, sin filtrado de texturas ni antialias (eso lo mira Álvaro en Chrome).
//
// Uso (desde la carpeta de la web):
//   node scripts/valle-previa.mjs                     → láminas y comprobaciones a ref/valle-prueba/
//   node scripts/valle-previa.mjs vista=muniellos rumbo=40 hora=2026-12-16T11:00:00Z dia=300 destaca=haya formato=960x540 salida=x.png
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { funcionAltura, rejillaDe, ORDEN } from '../js/valle/terreno.js';
import { sol, luna, horasDe, instante, diaDelAno } from '../js/valle/sol.js';
import { luz } from '../js/valle/luz.js';
import { CLASES, colorEn, descodificar, manchas, estado, BANDAS } from '../js/valle/bosques.js';
import { poseCamara, VISTAS, RUMBO_INICIAL } from '../js/valle/escena.js';

const R = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SAL = path.join(R, 'ref', 'valle-prueba');
const meta = JSON.parse(fs.readFileSync(path.join(R, 'img/valle/terreno.json'), 'utf8'));
const alts = {};
for (const c of ORDEN) {
  const [nx, nz] = rejillaDe(meta, c, false);
  const b = fs.readFileSync(path.join(R, 'img/valle', `alt-${c}-${nx}x${nz}.bin`));
  alts[c] = new Uint16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
}
const alturaEn = funcionAltura(meta, alts, false);
const COTA = meta.origen.cota;
const RAD = Math.PI / 180;

// ---------- texturas: ortofotos y bosques en crudo (de scripts/valle-datos.py) ----------
const TEX = {};
for (const f of fs.readdirSync(path.join(SAL, 'datos'))) {
  const m = /^(\w+)-(\w+)-(\d+)x(\d+)\.rgb$/.exec(f) || /^(bosques)-(\d+)x(\d+)\.rgb$/.exec(f);
  if (!m) continue;
  if (m[1] === 'bosques') TEX.bosques = { w: +m[2], h: +m[3], a: fs.readFileSync(path.join(SAL, 'datos', f)) };
  else TEX[m[2]] = { w: +m[3], h: +m[4], a: fs.readFileSync(path.join(SAL, 'datos', f)) };
}
const lin = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4);
const LUT = new Float32Array(256).map((_, i) => lin(i / 255));
function orto(x, z) {
  for (let k = ORDEN.length - 1; k >= 0; k--) {
    const c = ORDEN[k], m = meta.mallas[c];
    if (x >= m.x0 && x <= m.x1 && z >= m.z0 && z <= m.z1) {
      const t = TEX[c], i = Math.min(t.w - 1, Math.floor((x - m.x0) / (m.x1 - m.x0) * t.w)), j = Math.min(t.h - 1, Math.floor((z - m.z0) / (m.z1 - m.z0) * t.h));
      const o = (j * t.w + i) * 3;
      return [LUT[t.a[o]], LUT[t.a[o + 1]], LUT[t.a[o + 2]]];
    }
  }
  return [.05, .06, .05];
}
const B = meta.bosques;
function tesela(x, z) {
  const i = Math.floor((x - B.x0) / B.paso), j = Math.floor((z - B.z0) / B.paso);
  if (i < 0 || j < 0 || i >= B.w || j >= B.h) return null;
  const o = (j * B.w + i) * 3, t = TEX.bosques.a;
  return descodificar(t[o], t[o + 1], t[o + 2]);
}
// el color del suelo como el shader de terreno.js (en lineal)
let cacheFeno = null;
function feno(dia) {
  if (cacheFeno && cacheFeno.dia === dia) return cacheFeno.t;
  const t = CLASES.map(c => BANDAS.map(([cota]) => colorEn(c, dia, cota).map(lin)));
  cacheFeno = { dia, t };
  return t;
}
function colorSuelo(x, y, z, dia, destaca) {
  const o = orto(x, z), t = tesela(x, z), F = feno(dia);
  const kb = Math.min(1, Math.max(0, (y + COTA - 500) / 1000));
  const fc = c => F[c][0].map((v, q) => v + (F[c][1][q] - v) * kb);
  const tin = fc(0);
  const suelo = o.map((v, q) => v * tin[q] * 1.08);
  let c = 0, fcc = 0;
  if (t) { c = manchas(x, z) < t.o1 ? t.c1 : t.c2; fcc = t.fcc; }
  const copa = c >= 2 ? Math.min(1, fcc * 1.05 + .05) : c === 1 ? .72 : 0;
  const lum = o[0] * .299 + o[1] * .587 + o[2] * .114;
  const det = 1 + (Math.min(1.45, Math.max(.55, lum / .09)) - 1) * .55;
  const bc = fc(c).map(v => v * det);
  let col = suelo.map((v, q) => v + (bc[q] - v) * copa);
  if (destaca != null) {
    const es = c === destaca && copa >= .3;
    const g = col[0] * .299 + col[1] * .587 + col[2] * .114;
    col = es ? col.map(v => v * 1.3 + .015) : col.map(v => (g + (v - g) * .2) * .5);
  }
  return { col, clase: c, muniellos: t ? t.dMuniellos : -999 };
}
const LIM = [.807, .553, .144];  // #e8c46a en lineal

// ---------- marcha de rayos sobre el relieve ----------
function chocaSuelo(o, d, tMax) {
  let t = 1, ant = 0;
  if (o[1] - alturaEn(o[0], o[2]) < 0) return 0;
  while (t < tMax) {
    const x = o[0] + d[0] * t, y = o[1] + d[1] * t, z = o[2] + d[2] * t;
    const h = y - alturaEn(x, z);
    if (h < 0) {
      let a = ant, b = t;
      for (let i = 0; i < 18; i++) { const mm = (a + b) / 2; if (o[1] + d[1] * mm - alturaEn(o[0] + d[0] * mm, o[2] + d[2] * mm) < 0) b = mm; else a = mm; }
      return b;
    }
    ant = t;
    t += Math.max(2, Math.min(h * .5, 30 + t * .006));
    if (y > 3500 && d[1] > 0) break;
  }
  return null;
}
function normal(x, z, e) {
  const hx = alturaEn(x + e, z) - alturaEn(x - e, z), hz = alturaEn(x, z + e) - alturaEn(x, z - e);
  const n = [-hx, 2 * e, -hz], l = Math.hypot(...n);
  return [n[0] / l, n[1] / l, n[2] / l];
}
function aces(c, exp) {
  const [r, g, b] = c.map(v => v * exp / .6);
  const m1 = [[.59719, .07600, .02840], [.35458, .90834, .13383], [.04823, .01566, .83777]];
  const m2 = [[1.60475, -.10208, -.00327], [-.53108, 1.10813, -.07276], [-.07367, -.00605, 1.07602]];
  const mul = (m, v) => [m[0][0] * v[0] + m[1][0] * v[1] + m[2][0] * v[2], m[0][1] * v[0] + m[1][1] * v[1] + m[2][1] * v[2], m[0][2] * v[0] + m[1][2] * v[1] + m[2][2] * v[2]];
  let v = mul(m1, [r, g, b]);
  v = v.map(x => (x * (x + .0245786) - .000090537) / (x * (.983729 * x + .4329510) + .238081));
  return mul(m2, v).map(x => Math.min(1, Math.max(0, x)));
}
const srgb = v => v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055;

// ---------- PNG sin dependencias ----------
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = b => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(file, W, H, px) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; px.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  const chunk = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  fs.writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

// ---------- una vista ----------
function vista({ nombreVista = 'casa', rumbo = RUMBO_INICIAL, fecha = new Date(), dia = null, destaca = null, W = 480, H = 300, archivo }) {
  const conv = meta.origen.convergencia;
  const so = sol(fecha), lu = luna(fecha), L = luz(so.alt);
  const n = dia ?? diaDelAno({ y: fecha.getUTCFullYear(), m: fecha.getUTCMonth() + 1, d: fecha.getUTCDate() });
  const iDest = destaca ? CLASES.indexOf(destaca) : null;
  const deLuna = so.alt < -4 && lu.alt > 2;
  const dirDe = (az, alt) => { const a = (az - conv) * RAD, e = alt * RAD; return [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)]; };
  const dL = deLuna ? dirDe(lu.az, lu.alt) : so.alt > -2 ? dirDe(so.az, so.alt) : dirDe(lu.az, lu.alt);
  const I = deLuna ? .12 + .38 * lu.fraccion : L.i;
  const colL = (deLuna ? [.66, .74, .92] : L.sol).map(lin), hc = L.hc.map(lin), hs = L.hs.map(lin), hi = L.hi * (2.4 + .8 * L.noche);
  const conSombra = I > .08 && dL[1] > .07;
  const nieblaD = 1.6e-5 * (1 + .4 * L.noche), nieblaC = L.hor.map(v => lin(v * .95));
  const pose = poseCamara(typeof nombreVista === 'object' ? nombreVista : VISTAS[nombreVista], rumbo, alturaEn);
  const fov = (W / H < 1 ? 50 : 36) * RAD, o = pose.p;
  let f = [pose.m[0] - o[0], pose.m[1] - o[1], pose.m[2] - o[2]]; const fl = Math.hypot(...f); f = f.map(v => v / fl);
  const rl = Math.hypot(f[2], f[0]); const r = [-f[2] / rl, 0, f[0] / rl];
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
  const th = Math.tan(fov / 2), asp = W / H;
  const px = Buffer.alloc(W * H * 3);
  const cuenta = { cielo: 0, suelo: 0, sombra: 0, muniellos: 0 }, clases = new Array(CLASES.length).fill(0);
  const sD = dirDe(so.az, so.alt);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const sx = ((i + .5) / W * 2 - 1) * th * asp, sy = (1 - (j + .5) / H * 2) * th;
    let d = [f[0] + r[0] * sx + u[0] * sy, f[1] + r[1] * sx + u[1] * sy, f[2] + r[2] * sx + u[2] * sy];
    const dl = Math.hypot(...d); d = d.map(v => v / dl);
    const t = chocaSuelo(o, d, 120000);
    const o3 = (j * W + i) * 3;
    if (t == null) {
      cuenta.cielo++;
      const h = d[1], s0 = Math.min(1, Math.max(0, (h + .02) / .57)), k = Math.pow(s0 * s0 * (3 - 2 * s0), .62);
      let col = L.hor.map((v, q) => v + (L.cen[q] - v) * k);
      const sd = Math.max(0, d[0] * sD[0] + d[1] * sD[1] + d[2] * sD[2]), sv = Math.min(1, Math.max(0, (so.alt + 8) / 8));
      col = col.map((v, q) => Math.min(1, v + L.brillo[q] * (Math.pow(sd, 5) * .32 + Math.pow(sd, 48) * .5) * sv));
      px[o3] = col[0] * 255; px[o3 + 1] = col[1] * 255; px[o3 + 2] = col[2] * 255;
      continue;
    }
    cuenta.suelo++;
    const p = [o[0] + d[0] * t, o[1] + d[1] * t, o[2] + d[2] * t];
    const n2 = normal(p[0], p[2], Math.max(5, t * .003));
    const S = colorSuelo(p[0], p[1], p[2], n, iDest);
    clases[S.clase]++;
    let sombra = 1;
    if (conSombra) {
      const ndl = n2[0] * dL[0] + n2[1] * dL[1] + n2[2] * dL[2];
      if (ndl <= 0) sombra = 0;
      else {
        const o2 = [p[0] + n2[0] * 3, p[1] + n2[1] * 3, p[2] + n2[2] * 3];
        if (chocaSuelo(o2, dL, 9000) != null) sombra = 0;
      }
      if (!sombra) cuenta.sombra++;
    }
    const ndl = Math.max(0, n2[0] * dL[0] + n2[1] * dL[1] + n2[2] * dL[2]) * (conSombra ? sombra : (I > .08 ? 1 : 0));
    const hk = .5 * n2[1] + .5;
    let c = S.col.map((a, q) => a / Math.PI * (colL[q] * I * ndl + (hs[q] + (hc[q] - hs[q]) * hk) * hi));
    // la raya del límite (aquí de 2 px a la distancia del píxel: ~ t·2·tan(fov/2)/H metros)
    const ancho = Math.max(12, t * 2 * th / H * 2.2);
    if (Math.abs(S.muniellos) < ancho) c = c.map((v, q) => v + (LIM[q] * .3 - v) * .9);
    if (S.muniellos > 0) cuenta.muniellos++;
    c = aces(c, L.exp);
    const fog = 1 - Math.exp(-Math.pow(nieblaD * t, 2));
    c = c.map((v, q) => v + (nieblaC[q] - v) * fog);
    for (let q = 0; q < 3; q++) px[o3 + q] = Math.round(srgb(Math.min(1, Math.max(0, c[q]))) * 255);
  }
  // rótulos: blanco si se ve, rojo si lo tapa el monte (la misma prueba que escena.js)
  const marcas = [];
  const sitios = [{ n: 'Casa María Cecilia', tipo: 'casa', p: [0, alturaEn(0, 0) + 12, 0] }]
    .concat(meta.sitios.filter(s => s.tipo !== 'sierra').map(s => ({ n: s.nombre, tipo: s.tipo, p: [s.xz[0], s.y + (s.tipo === 'reserva' ? 260 : 30), s.xz[1]] })));
  if (destaca && meta.donde[destaca]) for (const k of ['cerca', 'mayor']) { const q = meta.donde[destaca][k]; sitios.push({ n: `${destaca} ${k}`, tipo: 'especie', p: [q.x, q.y + 40, q.z] }); }
  for (const s of sitios) {
    const v = [s.p[0] - o[0], s.p[1] - o[1], s.p[2] - o[2]];
    const zc = v[0] * f[0] + v[1] * f[1] + v[2] * f[2]; if (zc <= 0) continue;
    const X = (v[0] * r[0] + v[1] * r[1] + v[2] * r[2]) / zc / th / asp, Y = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / zc / th;
    if (Math.abs(X) > 1 || Math.abs(Y) > 1) continue;
    let tap = false;
    for (let k = 2; k < 60; k++) { const tt = k / 60; if (alturaEn(o[0] + v[0] * tt, o[2] + v[2] * tt) > o[1] + v[1] * tt + 2) { tap = true; break; } }
    const ci = Math.round((X + 1) / 2 * W), cj = Math.round((1 - Y) / 2 * H);
    const color = s.tipo === 'casa' ? [255, 0, 255] : tap ? [230, 40, 40] : [255, 255, 255];
    for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const ii = ci + a, jj = cj + b; if (ii >= 0 && jj >= 0 && ii < W && jj < H) { const q = (jj * W + ii) * 3; px[q] = color[0]; px[q + 1] = color[1]; px[q + 2] = color[2]; } }
    marcas.push({ n: s.n, tapado: tap, x: ci, y: cj });
  }
  if (archivo) png(archivo, W, H, px);
  const tot = W * H;
  return {
    pose, dia: n,
    cuenta: Object.fromEntries(Object.entries(cuenta).map(([k, v]) => [k, +(v / tot * 100).toFixed(1)])),
    clases: Object.fromEntries(CLASES.map((c, i) => [c, +(clases[i] / Math.max(1, cuenta.suelo) * 100).toFixed(1)])),
    marcas, sol: { az: +so.az.toFixed(1), alt: +so.alt.toFixed(1) }, luz: { i: +I.toFixed(2), sombra: conSombra },
  };
}

// ---------- comprobaciones ----------
function comprobaciones() {
  const out = [];
  const ok = (prueba, valor, bien) => out.push({ prueba, valor, ok: !!bien });
  // 1. la cámara nunca bajo el monte (las dos vistas, cada 5°, con la inclinación del ratón al mínimo y al máximo)
  for (const v of Object.keys(VISTAS)) {
    let peor = 1e9;
    for (const fiE of [-14, 0, 30]) for (let a = 0; a < 360; a += 5) {
      const vv = { ...VISTAS[v], fi: Math.max(8, Math.min(70, VISTAS[v].fi + fiE)) };
      const p = poseCamara(vv, a, alturaEn).p; peor = Math.min(peor, p[1] - alturaEn(p[0], p[2]));
    }
    ok(`vista «${v}»: altura mínima de la cámara sobre el suelo en toda la vuelta (m)`, +peor.toFixed(1), peor >= 59);
  }
  // 2. el sol: solsticio en la latitud de la casa (43,046°): 90 − 43,046 − 23,44 = 23,51°
  const dia = { y: 2026, m: 12, d: 21 }, hs = horasDe(dia);
  let maxAlt = -90; for (let mm = 600; mm < 900; mm += 2) maxAlt = Math.max(maxAlt, sol(instante(dia, mm)).alt);
  ok('sol el 21-dic-2026: altura máxima (°), salida y puesta (hora de Madrid)', [+maxAlt.toFixed(2), `${Math.floor(hs.sale / 60)}:${String(hs.sale % 60).padStart(2, '0')}`, `${Math.floor(hs.pone / 60)}:${String(hs.pone % 60).padStart(2, '0')}`], Math.abs(maxAlt - 23.51) < .3);
  // 3. la regla de las sombras (feedback_sombra_3d_parpadea)
  const esc = fs.readFileSync(path.join(R, 'js/valle/escena.js'), 'utf8');
  const llamadas = (esc.match(/cielo\.moverLuz\(/g) || []).length;
  const enPoner = /if \(conLuz\) \{ cielo\.moverLuz\([^)]*\); sombraPendiente = true; \}/.test(esc);
  const mismo = /ponerHora\(cambiaLuz\);[\s\S]{0,260}renderer\.shadowMap\.needsUpdate = true/.test(esc);
  ok('sombras: la luz solo se mueve en el fotograma que rehace la sombra', { llamadas, enPoner, mismo }, llamadas === 1 && enPoner && mismo);
  const cie = fs.readFileSync(path.join(R, 'js/valle/cielo.js'), 'utf8');
  const posLuz = (cie.match(/sol\.position\./g) || []).length, dirEnPoner = /function poner[\s\S]*?\n  }/.exec(cie)[0].includes('sol.position');
  ok('sombras: poner() (cada fotograma) no toca la dirección de la luz; sin sombra bajo ~4°', { posLuz, dirEnPoner }, posLuz === 1 && !dirEnPoner && /d\.y > \.07/.test(cie));
  // 4. nada caro; colores en sRGB
  const todo = fs.readdirSync(path.join(R, 'js/valle')).map(f => fs.readFileSync(path.join(R, 'js/valle', f), 'utf8')).join('\n');
  ok('sin transmission, RectAreaLight, EffectComposer ni Color(r, g, b) lineal', null, !/transmission|RectAreaLight|EffectComposer|UnrealBloom|new THREE\.Color\(\s*[\d.]+\s*,/.test(todo));
  const cssV = fs.readFileSync(path.join(R, 'css/valle.css'), 'utf8');
  ok('el lienzo deja el scroll vertical (touch-action: pan-y)', null, /\.valle-lienzo\s*\{[^}]*touch-action:\s*pan-y/.test(cssV));
  ok('sin alturas en vh/svh ni filtros por fotograma en css/valle.css', null, !/\d(s|d|l)?vh\b|backdrop-filter|filter:\s*blur/.test(cssV));
  // 5. los datos
  const casaT = tesela(0, 0);
  ok('la casa cae dentro de la caja de bosques y fuera de Muniellos', { casa: casaT, limite_m: meta.muniellos.casa_al_limite_m }, casaT && !casaT.muniellos && meta.muniellos.casa_al_limite_m > 1000);
  let mun = 0, tot = 0;
  for (let i = 0; i < B.w; i += 4) for (let j = 0; j < B.h; j += 4) { tot++; if (tesela(B.x0 + (i + .5) * B.paso, B.z0 + (j + .5) * B.paso).muniellos) mun++; }
  const haM = mun / tot * (B.x1 - B.x0) * (B.z1 - B.z0) / 1e4;
  ok('superficie de Muniellos en la rejilla frente a la oficial (ha)', { rejilla: Math.round(haM), oficial: meta.muniellos.ha }, Math.abs(haM - meta.muniellos.ha) / meta.muniellos.ha < .03);
  const bajo = meta.sitios.filter(s => s.y + 30 < alturaEn(...s.xz) - 1);
  ok('ningún rótulo bajo el suelo', bajo.map(s => s.nombre), !bajo.length);
  // 6. el calendario: 16-dic hayas desnudas a la altura de la casa; 27-oct, a 1.500 m más avanzadas que a 500 m; castaño en flor a primeros de julio
  const e1 = estado('haya', 350, 560), cA = colorEn('haya', 300, 1500), cB = colorEn('haya', 300, 500);
  ok('16-dic: hayas junto a casa', e1, /desnudas/.test(e1));
  ok('27-oct: haya a 1.500 m más roja que a 500 m (R−G)', [+(cA[0] - cA[1]).toFixed(3), +(cB[0] - cB[1]).toFixed(3)], cA[0] - cA[1] > cB[0] - cB[1] + .05);
  ok('5-jul: castaños en flor a 700 m', estado('castano', 186, 700), /flor/.test(estado('castano', 186, 700)));
  ok('pinos: el mismo verde en enero y en julio', null, Math.abs(colorEn('pino', 15, 800)[1] - colorEn('pino', 196, 800)[1]) < .06);
  // 7. «dónde verla»: cada clase con mancha cercana y mayor, y la cercana a menos de 5 km salvo pinos
  for (const c of ['haya', 'roble', 'castano', 'abedul', 'ribera', 'pino']) {
    const D = meta.donde[c];
    ok(`dónde ver ${c}: la más cerca y la mayor`, D && { cerca: [D.cerca.dist, D.cerca.rumbo, D.cerca.paraje && D.cerca.paraje[0]], mayor: [D.mayor.dist, D.mayor.ha] }, D && D.cerca && D.mayor && (c === 'pino' || D.cerca.dist < 5000));
  }
  return out;
}

// ---------- principal ----------
const args = Object.fromEntries(process.argv.slice(2).filter(a => a.includes('=')).map(a => [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)]));
if (args.vista || args.salida) {
  const [W, H] = (args.formato || '480x300').split('x').map(Number);
  const r = vista({ nombreVista: args.v ? JSON.parse(args.v) : args.vista || 'casa', rumbo: +(args.rumbo ?? RUMBO_INICIAL), fecha: new Date(args.hora || Date.now()), dia: args.dia ? +args.dia : null, destaca: args.destaca || null, W, H, archivo: args.salida || path.join(SAL, 'previa.png') });
  console.log(JSON.stringify(r, null, 1));
} else {
  const t0 = Date.now();
  const res = { comprobaciones: comprobaciones(), vistas: [] };
  const hoy = { y: 2026, m: 12, d: 16 };
  const casos = [
    ['casa', RUMBO_INICIAL, instante(hoy, 11 * 60), null, null, 480, 300, 'previa-casa-1100.png'],
    ['casa', RUMBO_INICIAL, instante(hoy, 15 * 60 + 30), null, null, 480, 300, 'previa-casa-1530.png'],
    ['casa', RUMBO_INICIAL, instante(hoy, 22 * 60), null, null, 480, 300, 'previa-casa-2200.png'],
    ['casa', RUMBO_INICIAL, instante(hoy, 11 * 60), null, null, 280, 350, 'previa-casa-movil.png'],
    ['casa', RUMBO_INICIAL, instante(hoy, 11 * 60), null, 'castano', 480, 300, 'previa-casa-castanos.png'],
    ['muniellos', null, instante(hoy, 11 * 60), null, null, 480, 300, 'previa-muniellos-1100.png'],
    ['muniellos', null, instante(hoy, 11 * 60), null, null, 280, 350, 'previa-muniellos-movil.png'],
    ['muniellos', null, instante({ y: 2026, m: 10, d: 27 }, 12 * 60), 300, 'haya', 480, 300, 'previa-muniellos-27oct-hayas.png'],
    ['muniellos', null, instante({ y: 2026, m: 5, d: 20 }, 12 * 60), 140, null, 480, 300, 'previa-muniellos-20may.png'],
    ['muniellos', null, instante({ y: 2026, m: 7, d: 15 }, 12 * 60), 196, null, 480, 300, 'previa-muniellos-15jul.png'],
  ];
  for (const [v, rb, fecha, dia, dest, W, H, nombre] of casos) {
    const r = vista({ nombreVista: v, rumbo: rb ?? VISTAS[v].rumbo, fecha, dia, destaca: dest, W, H, archivo: path.join(SAL, nombre) });
    res.vistas.push({ archivo: nombre, vista: v, rumbo: rb, hora: fecha.toISOString(), ...r, pose: { p: r.pose.p.map(x => +x.toFixed(0)), m: r.pose.m.map(x => +x.toFixed(0)) } });
    console.log(nombre, JSON.stringify(r.cuenta), 'sol', JSON.stringify(r.sol), '·', r.marcas.map(m => m.n + (m.tapado ? ' (tapado)' : '')).join(' · '));
  }
  fs.writeFileSync(path.join(SAL, 'resumen.json'), JSON.stringify(res, null, 1));
  let fallos = 0;
  for (const c of res.comprobaciones) { if (!c.ok) fallos++; console.log(c.ok ? 'OK   ' : 'FALLA', c.prueba, JSON.stringify(c.valor ?? '')); }
  console.log(`${res.comprobaciones.length - fallos}/${res.comprobaciones.length} comprobaciones bien (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  if (fallos) process.exitCode = 1;
}
