// Casa María Cecilia · img/og.jpg (1200×630) para compartir: la casa entre las hortensias y, encima, el azulejo
// redibujado (marca/azulejo-pie.svg, del agente Azulejo), pintado con sharp/librsvg. Uso: node scripts/og.mjs
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const sharp = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/')('sharp');
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const W = 1200, H = 630;
const fondo = await sharp(path.join(RAIZ, 'img/casa-1280.webp')).resize(W, H, { fit: 'cover', position: 'centre' }).toBuffer();
// el azulejo: 440 px de ancho, con su proporción (viewBox 540×380), abajo a la derecha
const aw = 440, ah = Math.round(aw * 380 / 540);
const svg = fs.readFileSync(path.join(RAIZ, 'marca/azulejo-pie.svg'), 'utf8').replace(/<svg\b([^>]*)>/, (m, at) => `<svg${at.replace(/\s(width|height)="[^"]*"/g, '')} width="${aw}" height="${ah}">`);
const azulejo = await sharp(Buffer.from(svg)).png().toBuffer();
const x = W - aw - 56, y = H - ah - 44;
// sombra suave teñida de monte, con la silueta del propio azulejo (su borde es irregular)
const mascara = await sharp(azulejo).extractChannel(3).linear(0.5, 0).raw().toBuffer();
const sombra = await sharp({ create: { width: aw, height: ah, channels: 3, background: { r: 21, g: 33, b: 26 } } })
  .joinChannel(mascara, { raw: { width: aw, height: ah, channels: 1 } }).png().toBuffer()
  .then(b => sharp(b).extend({ top: 40, bottom: 40, left: 40, right: 40, background: { r: 0, g: 0, b: 0, alpha: 0 } }).blur(14).png().toBuffer());
await sharp(fondo).composite([{ input: sombra, left: x - 40 + 6, top: y - 40 + 12 }, { input: azulejo, left: x, top: y }])
  .jpeg({ quality: 86, progressive: true, mozjpeg: true }).toFile(path.join(RAIZ, 'img/og.jpg'));
console.log('escrito img/og.jpg', W + '×' + H);
