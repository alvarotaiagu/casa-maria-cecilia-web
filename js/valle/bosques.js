/* ------------------------------------------------------------------
   Los bosques: las clases del Mapa Forestal de España (MITECO, IEPNB,
   «foto fija», CC BY 4.0) tal como las agrupa scripts/valle-datos.py,
   y su color según el día del año y la altitud.

   El color de cada especie NO es una foto de hoy: es el calendario
   típico de cada una en la montaña cantábrica (haya y roble desnudos en
   invierno, hoja tierna en mayo, castaño en flor a primeros de julio,
   cobre y oro en otoño, brezo en flor en agosto), con la cota: arriba
   la hoja sale más tarde y el otoño llega antes. Calendario de partida
   a ~900 m; a 500 m y a 1.500 m se corre unos días (BANDAS).

   Sin Three.js: lo usan la escena 3D (como textura de consulta), el plan
   B (canvas 2D) y la vista previa por software en Node.
   ------------------------------------------------------------------ */
export const CLASES = ['sin', 'matorral', 'haya', 'roble', 'castano', 'abedul', 'ribera', 'pino'];

/** lo que se dice de cada clase (los mandos usan las que tienen «chip») */
export const NOMBRES = {
  sin: { uno: 'prado, roca o pueblo', varios: 'prados, rocas y pueblos' },
  matorral: { art: 'el', uno: 'matorral', varios: 'matorral (brezo, tojo y escoba)', chip: 'Matorral', latin: 'brezos, tojos, escobas' },
  haya: { art: 'las', uno: 'haya', varios: 'hayas', chip: 'Hayas', latin: 'Fagus sylvatica', bosque: 'hayedo' },
  roble: { art: 'los', uno: 'roble', varios: 'robles', chip: 'Robles', latin: 'Quercus petraea, Q. robur y Q. pyrenaica', bosque: 'robledal' },
  castano: { art: 'los', uno: 'castaño', varios: 'castaños', chip: 'Castaños', latin: 'Castanea sativa', bosque: 'castañedo' },
  abedul: { art: 'los', uno: 'abedul', varios: 'abedules', chip: 'Abedules', latin: 'Betula alba', bosque: 'abedular' },
  ribera: { art: 'los', uno: 'aliso, fresno o avellano', varios: 'alisos, fresnos, sauces y avellanos', chip: 'Ribera y avellanos', latin: 'Alnus, Fraxinus, Salix, Corylus…', bosque: 'bosque de ribera' },
  pino: { art: 'los', uno: 'pino', varios: 'pinos y otras coníferas plantadas', chip: 'Pinos', latin: 'Pinus sylvestris, P. pinaster, P. radiata, Pseudotsuga', bosque: 'pinar' },
};
export const CHIPS = ['haya', 'roble', 'castano', 'abedul', 'ribera', 'pino', 'matorral'];

// calendario de color a ~900 m: [día del año, color sRGB]. «sin» es un tinte que multiplica la ortofoto (prados).
const K = {
  sin: [[1, '#c9c4a8'], [75, '#d6d6b0'], [105, '#f1f9e6'], [160, '#ffffff'], [215, '#ebe4c2'], [260, '#efedcf'], [300, '#e3dec2'], [340, '#c9c4a8'], [366, '#c9c4a8']],
  matorral: [[1, '#5b5a3c'], [60, '#5b5a3c'], [85, '#7d7442'], [120, '#9a8c3a'], [145, '#aa9a34'], [172, '#76743e'], [205, '#6b6a40'], [225, '#7c5a6c'], [250, '#835778'], [275, '#6a5c48'], [300, '#5b5a3c'], [366, '#5b5a3c']],
  haya: [[1, '#857d78'], [118, '#857d78'], [128, '#94a660'], [140, '#a9c860'], [165, '#5f8c3c'], [265, '#57813a'], [288, '#8f8f3a'], [300, '#c4892e'], [312, '#b8622a'], [325, '#8d5a3e'], [338, '#86786f'], [366, '#857d78']],
  roble: [[1, '#8e6844'], [128, '#8e6844'], [140, '#a9b870'], [152, '#a9c66a'], [175, '#5c8038'], [280, '#5a7c38'], [300, '#8a8a3c'], [315, '#a8783a'], [330, '#956a40'], [345, '#8e6844'], [366, '#8e6844']],
  castano: [[1, '#66584a'], [125, '#66584a'], [138, '#a0b860'], [155, '#6a9440'], [172, '#7a9a48'], [180, '#bdb874'], [192, '#b5b46c'], [205, '#5e8a3e'], [285, '#64883c'], [300, '#a89a3a'], [310, '#c8a034'], [322, '#9c6c38'], [335, '#66584a'], [366, '#66584a']],
  abedul: [[1, '#80606a'], [105, '#80606a'], [115, '#a2b46a'], [125, '#a8cc70'], [150, '#6a9a48'], [270, '#6c9446'], [285, '#b8ac3e'], [295, '#dcb63a'], [308, '#a08850'], [318, '#80606a'], [366, '#80606a']],
  ribera: [[1, '#5c4c4c'], [100, '#5c4c4c'], [112, '#93b864'], [130, '#5f8c40'], [300, '#4f7a38'], [315, '#6f7a3c'], [328, '#5c4c4c'], [366, '#5c4c4c']],
  pino: [[1, '#2c4632'], [120, '#2f4a30'], [150, '#34522f'], [300, '#30492f'], [366, '#2c4632']],
};
// lo que se dice del estado de cada una: [desde el día, texto] (al calendario de ~900 m)
const ESTADO = {
  matorral: [[1, 'oscuro de invierno: brezo pardo y tojo verde'], [80, 'el tojo empieza a florecer, amarillo'], [120, 'escobas y piornos en flor, amarillo'], [172, 'verde oscuro de verano'], [215, 'el brezo en flor, morado'], [268, 'pardo, ya sin flor'], [300, 'oscuro de invierno: brezo pardo y tojo verde'], [366, '']],
  haya: [[1, 'desnudas: ramas grises y la hoja seca, color cobre, por el suelo'], [118, 'echando la hoja, verde tierno'], [150, 'en verde, con la sombra cerrada'], [282, 'virando a oro'], [296, 'en su otoño: cobre y oro'], [318, 'soltando las últimas hojas'], [332, 'desnudas: ramas grises y la hoja seca, color cobre, por el suelo'], [366, '']],
  roble: [[1, 'sin hoja verde; el rebollo guarda la hoja seca, parda'], [128, 'echando la hoja'], [160, 'en verde'], [295, 'virando a pardo y ocre'], [322, 'pardos, perdiendo la hoja'], [340, 'sin hoja verde; el rebollo guarda la hoja seca, parda'], [366, '']],
  castano: [[1, 'desnudos'], [125, 'echando la hoja'], [160, 'en verde'], [176, 'en flor: amentos de color crema'], [200, 'en verde, con los erizos creciendo'], [288, 'tiempo de castañas; la hoja, amarilla'], [318, 'soltando la hoja'], [332, 'desnudos'], [366, '']],
  abedul: [[1, 'desnudos: troncos blancos y ramas moradas'], [105, 'echando la hoja'], [140, 'en verde'], [280, 'amarillos'], [303, 'perdiendo la hoja'], [316, 'desnudos: troncos blancos y ramas moradas'], [366, '']],
  ribera: [[1, 'sin hoja, con los amentos morados del aliso, siguiendo el agua'], [100, 'echando la hoja junto al agua'], [125, 'en verde junto al agua'], [310, 'perdiendo la hoja casi sin cambiar de color'], [326, 'sin hoja, con los amentos morados del aliso, siguiendo el agua'], [366, '']],
  pino: [[1, 'verdes todo el año'], [366, '']],
};

// el calendario se corre con la cota: [cota de la banda, días de adelanto en primavera, días de retraso en otoño]
export const BANDAS = [[500, 10, 8], [1500, -15, -12]];
const REF = 900;

const hex = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const KC = Object.fromEntries(Object.entries(K).map(([k, v]) => [k, v.map(([d, h]) => [d, hex(h)])]));

/** el día «de calendario» que toca a esa cota (en primavera la cota baja va por delante; en otoño, por detrás) */
export function diaEfectivo(dia, cota) {
  const t = Math.max(-1, Math.min(1.2, (cota - REF) / (cota < REF ? REF - BANDAS[0][0] : BANDAS[1][0] - REF)));
  const [pri, oto] = cota < REF ? [BANDAS[0][1] * -t, BANDAS[0][2] * -t] : [BANDAS[1][1] * t, BANDAS[1][2] * t];
  // primavera: adelanto suma días (está más avanzada); otoño: retraso resta días (va más atrás)
  return dia < 200 ? dia + pri : dia - oto;
}

/** color sRGB (0–1) de una clase en un día del año, al calendario de ~900 m */
export function colorDia(clase, dia) {
  const k = KC[clase] || KC.sin;
  const d = ((dia - 1) % 365 + 365) % 365 + 1;
  let i = 0;
  while (i < k.length - 2 && d > k[i + 1][0]) i++;
  const [d0, c0] = k[i], [d1, c1] = k[i + 1];
  const f = Math.min(1, Math.max(0, (d - d0) / Math.max(1, d1 - d0)));
  return c0.map((v, q) => v + (c1[q] - v) * f);
}

/** color sRGB (0–1) de una clase un día a una cota */
export const colorEn = (clase, dia, cota) => colorDia(clase, diaEfectivo(dia, cota));

/** el estado en palabras («desnudas: ramas grises…») */
export function estado(clase, dia, cota) {
  const e = ESTADO[clase];
  if (!e) return '';
  const d = ((Math.round(diaEfectivo(dia, cota)) - 1) % 365 + 365) % 365 + 1;
  let t = e[0][1];
  for (const [d0, x] of e) if (d >= d0 && x) t = x;
  return t;
}

/**
 * La tabla de consulta para la GPU: 366 × (clases × 2 bandas), RGBA8 en sRGB.
 * Fila = clase·2 + banda (0 = 500 m, 1 = 1.500 m); columna = día − 1.
 */
export function tablaFenologia() {
  const W = 366, H = CLASES.length * 2, a = new Uint8Array(W * H * 4);
  CLASES.forEach((c, ci) => BANDAS.forEach(([cota], b) => {
    for (let d = 1; d <= W; d++) {
      const col = colorEn(c, d, cota), o = ((ci * 2 + b) * W + d - 1) * 4;
      a[o] = Math.round(col[0] * 255); a[o + 1] = Math.round(col[1] * 255); a[o + 2] = Math.round(col[2] * 255); a[o + 3] = 255;
    }
  }));
  return { datos: a, ancho: W, alto: H };
}

/** lo que guarda un píxel de img/valle/bosques.png (ver scripts/valle-datos.py) */
export function descodificar(r, g, b) {
  return { c1: r >> 4, c2: r & 15, o1: (g >> 4) / 10, fcc: (g & 15) / 10, muniellos: b > 128, dMuniellos: (b - 128) * 4 };
}

/** una frase para una tesela: «Robledal: 7 de cada 10 árboles, robles; el resto, castaños.» */
export function textoTesela(t) {
  const n1 = NOMBRES[CLASES[t.c1]], n2 = NOMBRES[CLASES[t.c2]];
  if (t.c1 < 2) return n1 ? n1.uno[0].toUpperCase() + n1.uno.slice(1) : '';
  const cab = n1.bosque ? n1.bosque[0].toUpperCase() + n1.bosque.slice(1) : n1.varios;
  if (t.c2 === t.c1 || t.o1 >= .95) return `${cab}: casi todo ${n1.varios}.`;
  return `${cab}: ${Math.round(t.o1 * 10)} de cada 10 árboles, ${n1.varios}; el resto, ${n2.varios}.`;
}

/* ---------- el ruido en manchas que reparte clase1 y clase2 (el mismo en GLSL y en JS) ---------- */
const fract = x => x - Math.floor(x);
const hash2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
function valor(x, y) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
  const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1);
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return a + (b - a) * su + (c - a) * sv + (a - b - c + d) * su * sv;
}
/** 0–1 en manchas de ~20 m (x, z en metros del mundo) */
export const manchas = (x, z) => Math.min(1, Math.max(0, .62 * valor(x / 22, z / 22) + .38 * valor(x / 8.5 + 17, z / 8.5 + 3)));
export const GLSL_MANCHAS = `
float vHash(vec2 p) { return fract(sin(p.x * 127.1 + p.y * 311.7) * 43758.5453); }
float vValor(vec2 p) {
  vec2 i = floor(p), f = p - i, s = f * f * (3.0 - 2.0 * f);
  float a = vHash(i), b = vHash(i + vec2(1.0, 0.0)), c = vHash(i + vec2(0.0, 1.0)), d = vHash(i + vec2(1.0, 1.0));
  return a + (b - a) * s.x + (c - a) * s.y + (a - b - c + d) * s.x * s.y;
}
float vManchas(vec2 xz) { return clamp(.62 * vValor(xz / 22.0) + .38 * vValor(xz / 8.5 + vec2(17.0, 3.0)), 0.0, 1.0); }
`;
