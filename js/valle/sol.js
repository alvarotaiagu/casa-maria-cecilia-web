/* ------------------------------------------------------------------
   El sol y la luna de verdad (fórmulas de SunCalc, V. Agafonkin, BSD)
   sobre Casa María Cecilia (Vega de Rengos, Cangas del Narcea), en
   hora de Madrid. Sin Three.js: lo usan la escena 3D, el plan B y la
   vista previa por software en Node (scripts/valle-previa.mjs).

   La hora es la de AHORA (se rehace cada minuto). Para probar:
   ?fecha=AAAA-MM-DD y ?hora=HH:MM. La fecha también manda en el color
   de los bosques (bosques.js).
   ------------------------------------------------------------------ */
const G = typeof window !== 'undefined' ? window : globalThis;
const C = G.CECILIA_CONFIG || {};
// la casa (VALLE.md, «Dónde está la casa»): el punto de la ficha oficial, que cae sobre su tejado
export const LAT = 43.045901, LON = -6.616942;
const Q = new URLSearchParams(G.location ? G.location.search : '');
const TZ = C.zonaHoraria || 'Europe/Madrid';
const rad = Math.PI / 180, e = rad * 23.4397;
const sin = Math.sin, cos = Math.cos, tan = Math.tan, asin = Math.asin, atan = Math.atan2, acos = Math.acos;

const dias = d => d.valueOf() / 864e5 - .5 + 2440588 - 2451545;
const ar = (l, b) => atan(sin(l) * cos(e) - tan(b) * sin(e), cos(l));
const dc = (l, b) => asin(sin(b) * cos(e) + cos(b) * sin(e) * sin(l));
const sideral = (d, lw) => rad * (280.16 + 360.9856235 * d) - lw;
const acimut = (H, phi, dec) => atan(sin(H), cos(H) * sin(phi) - tan(dec) * cos(phi));
const altura = (H, phi, dec) => asin(sin(phi) * sin(dec) + cos(phi) * cos(dec) * cos(H));
function solCoord(d) {
  const M = rad * (357.5291 + .98560028 * d);
  const L = M + rad * (1.9148 * sin(M) + .02 * sin(2 * M) + .0003 * sin(3 * M)) + rad * 102.9372 + Math.PI;
  return { dec: dc(L, 0), ra: ar(L, 0) };
}
function lunaCoord(d) {
  const L = rad * (218.316 + 13.176396 * d), M = rad * (134.963 + 13.064993 * d), F = rad * (93.272 + 13.22935 * d);
  const l = L + rad * 6.289 * sin(M), b = rad * 5.128 * sin(F);
  return { ra: ar(l, b), dec: dc(l, b), dist: 385001 - 20905 * cos(M) };
}

/** Sol: acimut desde el norte y altura, en grados */
export function sol(fecha) {
  const lw = rad * -LON, phi = rad * LAT, d = dias(fecha), c = solCoord(d), H = sideral(d, lw) - c.ra;
  return { az: (acimut(H, phi, c.dec) / rad + 180 + 360) % 360, alt: altura(H, phi, c.dec) / rad };
}

/** Luna: acimut, altura, parte iluminada (0–1) y fase (0 nueva, .5 llena) */
export function luna(fecha) {
  const lw = rad * -LON, phi = rad * LAT, d = dias(fecha), c = lunaCoord(d), H = sideral(d, lw) - c.ra;
  const s = solCoord(d), sdist = 149598000;
  const fi = acos(sin(s.dec) * sin(c.dec) + cos(s.dec) * cos(c.dec) * cos(s.ra - c.ra));
  const inc = atan(sdist * sin(fi), c.dist - sdist * cos(fi));
  const ang = atan(cos(s.dec) * sin(s.ra - c.ra), sin(s.dec) * cos(c.dec) - cos(s.dec) * sin(c.dec) * cos(s.ra - c.ra));
  return {
    az: (acimut(H, phi, c.dec) / rad + 180 + 360) % 360, alt: altura(H, phi, c.dec) / rad,
    fraccion: (1 + cos(inc)) / 2, fase: .5 + .5 * inc * (ang < 0 ? -1 : 1) / Math.PI,
  };
}

/* ---------- hora de Madrid ---------- */
const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const partes = d => Object.fromEntries(fmt.formatToParts(d).map(p => [p.type, p.value]));
const desfase = d => { const t = Math.floor(d.getTime() / 6e4) * 6e4, p = partes(new Date(t)); return Math.round((Date.UTC(+p.year, p.month - 1, +p.day, +p.hour, +p.minute) - t) / 6e4); };
/** Instante de un día (año, mes 1-12, día) a los m minutos, hora de Madrid */
export function instante(dia, m) {
  const b = Date.UTC(dia.y, dia.m - 1, dia.d, 0, m);
  return new Date(b - desfase(new Date(b)) * 6e4);
}
export const hhmm = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

const fq = /^(\d{4})-(\d{2})-(\d{2})$/.exec(Q.get('fecha') || '');
const hq = /^(\d{1,2}):(\d{2})$/.exec(Q.get('hora') || '');
/** ?hora=HH:MM: la hora queda fija (minutos del día) */
export const HORA_FIJA = hq ? Math.min(1439, +hq[1] * 60 + +hq[2]) : null;

/** El día y el minuto de ahora (o los de ?fecha y ?hora) */
export function ahora() {
  const p = partes(new Date());
  const dia = fq ? { y: +fq[1], m: +fq[2], d: +fq[3] } : { y: +p.year, m: +p.month, d: +p.day };
  const min = HORA_FIJA != null ? HORA_FIJA : +p.hour * 60 + +p.minute;
  return { dia, min };
}

/** Salida y puesta de un día (minutos) */
const cacheDia = new Map();
export function horasDe(dia) {
  const k = `${dia.y}-${dia.m}-${dia.d}`;
  if (cacheDia.has(k)) return cacheDia.get(k);
  let sale = 420, pone = 1140, ant = sol(instante(dia, 0)).alt;
  for (let m = 2; m < 1440; m += 2) {
    const a = sol(instante(dia, m)).alt;
    if (ant < -.833 && a >= -.833) sale = m;
    if (ant >= -.833 && a < -.833) pone = m;
    ant = a;
  }
  const r = { sale, pone };
  cacheDia.set(k, r);
  return r;
}

const RUMBOS = ['norte', 'nordeste', 'este', 'sudeste', 'sur', 'suroeste', 'oeste', 'noroeste'];
export const rumbo = az => RUMBOS[Math.round(az / 45) % 8];
const fDia = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long', timeZone: 'UTC' });
export const textoDia = dia => fDia.format(new Date(Date.UTC(dia.y, dia.m - 1, dia.d)));

/** El rótulo de la hora: «16 de diciembre · 21:40 · noche, luna creciente» */
export function rotulo(dia, m) {
  const so = sol(instante(dia, m));
  let cielo;
  if (so.alt > .5) cielo = `sol a ${Math.round(so.alt)}° por el ${rumbo(so.az)}`;
  else if (so.alt > -6) cielo = m < 720 ? 'amanece' : 'se pone el sol';
  else {
    const lu = luna(instante(dia, m));
    cielo = lu.alt > 0 ? `noche, luna ${lu.fraccion > .95 ? 'llena' : lu.fraccion < .05 ? 'nueva' : (lu.fase < .5 ? 'creciente' : 'menguante')} por el ${rumbo(lu.az)}` : 'noche cerrada';
  }
  return { dia: textoDia(dia), hora: hhmm(m), cielo };
}

/** Día del año (1–366) de un día {y, m, d} */
export const diaDelAno = dia => Math.round((Date.UTC(dia.y, dia.m - 1, dia.d) - Date.UTC(dia.y, 0, 0)) / 864e5);
/** El día {y, m, d} que cae en el día del año n del año y */
export function diaDe(y, n) { const f = new Date(Date.UTC(y, 0, n)); return { y: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate() }; }
