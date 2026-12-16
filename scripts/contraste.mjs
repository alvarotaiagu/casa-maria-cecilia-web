// Casa María Cecilia · contraste de los pares de color de texto (WCAG 2 y APCA), en claro y en oscuro.
// Uso: node scripts/contraste.mjs   (sale con 1 si algún par no llega)
// Lee los valores de css/estilo.css (:root y el bloque de prefers-color-scheme: dark).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = fs.readFileSync(path.join(RAIZ, 'css/estilo.css'), 'utf8');
const bloque = (desde) => { const i = css.indexOf(desde); const a = css.indexOf('{', css.indexOf(':root', i)); let n = 0, j = a; do { if (css[j] === '{') n++; if (css[j] === '}') n--; j++; } while (n); return css.slice(a, j); };
const vars = s => Object.fromEntries([...s.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6}|var\(--[\w-]+\))/g)].map(m => [m[1], m[2]]));
const resuelve = v => { for (let n = 0; n < 4; n++) for (const k in v) { const m = /^var\(--([\w-]+)\)$/.exec(v[k]); if (m && v[m[1]]) v[k] = v[m[1]]; } return v; };
const claro = resuelve(vars(bloque(':root {')));
const oscuro = resuelve({ ...vars(bloque(':root {')), ...vars(bloque('@media (prefers-color-scheme: dark)')) });

const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const L = h => { const [r, g, b] = rgb(h).map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const wcag = (a, b) => { const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
// APCA 0.0.98G (W3C), Lc con signo quitado
function apca(texto, fondo) {
  const Y = h => { const [r, g, b] = rgb(h).map(c => (c / 255) ** 2.4); let y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b; return y > 0.022 ? y : y + (0.022 - y) ** 1.414; };
  const t = Y(texto), f = Y(fondo);
  let c;
  if (f > t) { c = (f ** 0.56 - t ** 0.57) * 1.14; c = c < 0.1 ? 0 : c - 0.027; }
  else { c = (f ** 0.65 - t ** 0.62) * 1.14; c = c > -0.1 ? 0 : c + 0.027; }
  return Math.abs(c * 100);
}
// [qué, texto, fondo, mínimo WCAG, mínimo APCA Lc]
const pares = v => [
  ['texto sobre la página', v.tinta, v.fondo, 4.5, 75],
  ['texto sobre el fondo 2 (anfitriones, reservar)', v.tinta, v['fondo-2'], 4.5, 75],
  ['texto en las piezas (cifras, fecha de Muniellos)', v.tinta, v.pieza, 4.5, 75],
  ['texto secundario sobre la página', v['tinta-suave'], v.fondo, 4.5, 60],
  ['texto secundario sobre el fondo 2', v['tinta-suave'], v['fondo-2'], 4.5, 60],
  ['texto secundario en las piezas', v['tinta-suave'], v.pieza, 4.5, 60],
  ['vidriado de texto (enlaces, cifras) sobre la página', v['acento-texto'], v.fondo, 4.5, 60],
  ['vidriado de texto sobre el fondo 2', v['acento-texto'], v['fondo-2'], 4.5, 60],
  ['vidriado de texto en las piezas', v['acento-texto'], v.pieza, 4.5, 60],
  ['botón', v['boton-texto'], v.boton, 4.5, 60],
  ['botón al pasar', v['boton-texto'], v['boton-hover'], 4.5, 60],
  ['sello «simulación»', v.tinta, v['vidriado-claro'], 4.5, 75],
  ['día del calendario', v.tinta, v.fondo, 4.5, 75],
  ['día ocupado o pasado (tachado) sobre el fondo 2', v['tinta-suave'], v['fondo-2'], 4.5, 60],
];
const fijos = [
  ['habitaciones: crema sobre teja', '#F6EEE6', '#8A3A2A', 4.5, 75],
  ['habitaciones: texto suave sobre teja', '#EAD3C8', '#8A3A2A', 4.5, 60],
  ['portada y valle: claro sobre monte', '#F6F7F1', '#15211A', 4.5, 75],
  ['valle: texto suave', '#BAC6BC', '#15211A', 4.5, 60],
  ['valle: vidriado claro', '#9ECBAE', '#15211A', 4.5, 60],
  ['pie: texto', '#D3DCD5', '#15211A', 4.5, 75],
  ['pie: nota', '#AEBBB1', '#15211A', 4.5, 60],
  ['cookies: botón', '#0F1A13', '#9ECBAE', 4.5, 60],
  ['cookies: botón al pasar', '#0F1A13', '#B6D8C2', 4.5, 60],
  ['cookies y mando: texto', '#E7ECE8', '#15211A', 4.5, 75],
  ['mando: título', '#B9C7BE', '#15211A', 4.5, 60],
  ['mando: botón (sobre el 10 % de claro)', '#E7ECE8', '#2B352F', 4.5, 60],
  ['mando: botón elegido', '#0F1A13', '#9ECBAE', 4.5, 60],
  ['foco sobre fondos oscuros (anillo, 3:1)', '#E4D39F', '#15211A', 3, 0],
  ['foco sobre teja (anillo, 3:1)', '#E4D39F', '#8A3A2A', 3, 0],
];
let mal = 0;
for (const [modo, v] of [['claro', claro], ['oscuro', oscuro], ['fijos', null]]) {
  console.log(`\n${modo}`);
  for (const [q, a, b, mw, ma] of v ? pares(v) : fijos) {
    const w = wcag(a, b), p = apca(a, b), bien = w >= mw && p >= ma;
    if (!bien) mal++;
    console.log(`${bien ? '✔' : '✘'} ${q}: ${a} sobre ${b} · WCAG ${w.toFixed(2)} (≥${mw}) · APCA Lc ${p.toFixed(0)} (≥${ma})`);
  }
}
console.log(mal ? `\n${mal} pares no llegan` : '\nTodos los pares llegan');
process.exit(mal ? 1 : 0);
