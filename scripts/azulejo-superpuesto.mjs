// Compara el azulejo redibujado con la foto (sin navegador: sharp/librsvg).
// Salida en ref/azulejo-prueba/:
//   superpuesto.png  la foto y, encima, el vector al 55 %
//   contorno.png     la foto con los bordes del vector en rojo (letras), azul (placa) y amarillo (casita)
//   lado.png         foto | vector, a la misma escala
//   tamanos.png      el vector a los tamaños de uso (cabecera, favicon, pie, portada)
//   luz-sobre-dibujo.png  el lienzo de la luz (de azulejo-prueba.mjs) encima del dibujo
// Uso: node scripts/azulejo-superpuesto.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const sharp = require('sharp');

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sal = path.join(raiz, 'ref/azulejo-prueba');
fs.mkdirSync(sal, { recursive: true });
const S = 3;                                   // escala de la comparación
const X0 = 1170, Y0 = 340, VB = [0, 10, 540, 380];
const W = VB[2] * S, H = VB[3] * S;

const svg = fs.readFileSync(path.join(raiz, 'marca/azulejo.svg'), 'utf8');
const conTam = (s, w, h) => s.replace('<svg ', `<svg width="${w}" height="${h}" `);

const foto = await sharp(path.join(raiz, 'ref/origen/booking/50770730.jpg'))
  .extract({ left: X0 + VB[0], top: Y0 + VB[1], width: VB[2], height: VB[3] })
  .resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();

const vector = await sharp(Buffer.from(conTam(svg, W, H))).png().toBuffer();
const vector55 = await sharp(vector).ensureAlpha().composite([{
  input: Buffer.from(`<svg width="${W}" height="${H}"><rect width="100%" height="100%" fill="#fff" fill-opacity=".55"/></svg>`),
  blend: 'dest-in',
}]).png().toBuffer();
await sharp(foto).composite([{ input: vector55 }]).toFile(path.join(sal, 'superpuesto.png'));

// solo bordes
const bordes = svg
  .replace(/<style>[\s\S]*?<\/style>/, `<style>
    *{fill:none!important;stroke-width:.7!important;stroke-opacity:1!important;opacity:1!important}
    .placa{stroke:#1060ff!important} .placa-borde{stroke:none!important}
    .casita *{stroke:#ffd000!important} .letras path{stroke:#ff1010!important}
    .rejilla,.brillo,.tablas,.tejado-veta,.mensula-luz,.poste-luz{stroke:none!important}</style>`);
const capaBordes = await sharp(Buffer.from(conTam(bordes, W, H))).png().toBuffer();
await sharp(foto).modulate({ saturation: .5 }).composite([{ input: capaBordes }]).toFile(path.join(sal, 'contorno.png'));

// lado a lado
await sharp({ create: { width: W * 2 + 20, height: H, channels: 3, background: '#808080' } })
  .composite([{ input: foto, left: 0, top: 0 }, { input: vector, left: W + 20, top: 0 }])
  .png().toFile(path.join(sal, 'lado.png'));

// tamaños de uso
const piezas = [];
let x = 20;
for (const [f, w] of [['favicon.svg', 32], ['favicon.svg', 64], ['azulejo-cabecera.svg', 62], ['azulejo-cabecera.svg', 120], ['azulejo-pie.svg', 260], ['azulejo.svg', 420]]) {
  const p = path.join(raiz, 'marca', f);
  if (!fs.existsSync(p)) continue;
  const s = fs.readFileSync(p, 'utf8');
  const vb = s.match(/viewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);
  const h = Math.round(w * vb[3] / vb[2]);
  piezas.push({ input: await sharp(Buffer.from(conTam(s, w, h))).png().toBuffer(), left: x, top: 20 });
  x += w + 24;
}
await sharp({ create: { width: x, height: 340, channels: 3, background: '#15211A' } })
  .composite(piezas).png().toFile(path.join(sal, 'tamanos.png'));
// el brillo del esmalte que dejó azulejo-prueba.mjs (lienzo de la luz a 1440), encima del dibujo
const luzPng = path.join(sal, 'luz-1440.png');
if (fs.existsSync(luzPng)) {
  const base = await sharp(Buffer.from(conTam(svg, 1080, 760))).png().toBuffer();
  const luz = await sharp(luzPng).resize(1080, 760, { kernel: 'cubic', fit: 'fill' }).png().toBuffer();
  await sharp({ create: { width: 1080, height: 760, channels: 3, background: '#2a3a30' } })
    .composite([{ input: base }, { input: luz }]).png().toFile(path.join(sal, 'luz-sobre-dibujo.png'));
}
console.log('hecho:', ['superpuesto.png', 'contorno.png', 'lado.png', 'tamanos.png'].map((f) => path.join(sal, f)).join('\n'));
