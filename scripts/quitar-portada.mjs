// Casa María Cecilia · deja UNA portada y quita la otra y su mando (agente Web; receta de Cabañas Huma).
// Uso (desde la carpeta de la web):  node scripts/quitar-portada.mjs a   (o b: la portada que SE QUEDA)
// Después, para quitar también el mando de la versión: node scripts/quitar-mando.mjs --version=ceramica|sobria
// Lo comprueba scripts/probar-quitar.mjs sobre una copia (ver README, «Quitar los mandos»).
//
// Qué hace, con las marcas que hay en el código:
//  - borra los bloques «MANDO DE PORTADA» (index.html y js/main.js) y las líneas «solo-mando-portada»;
//  - borra las líneas «solo-portada-<la otra>»;
//  - si se queda la B: pone su marcado (el HTML que exporta js/portada-b.js, leído como texto) donde estaba el de
//    la A (entre <!-- portada-a:inicio --> y <!-- portada-a:fin -->), cambia la hoja de la portada y la precarga
//    de las fotos; si se queda la A, solo quita sus dos marcas;
//  - borra js/portada-<otra>.js, css/portada-<otra>.css y las fotos de la otra que ya no usa nadie.
// Se niega a escribir si un fichero pierde más líneas de las que tocan (PLIEGO §6, «Parchear archivos»).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const deja = (process.argv[2] || '').toLowerCase();
if (!['a', 'b'].includes(deja)) { console.error('Uso: node scripts/quitar-portada.mjs a|b  (la portada que se QUEDA)'); process.exit(2); }
const quita = deja === 'a' ? 'b' : 'a';
const L = f => path.join(RAIZ, f);
const lee = f => fs.readFileSync(L(f), 'utf8').replace(/\r\n/g, '\n');
const existe = f => fs.existsSync(L(f));
function escribe(f, s, tope) {
  const antes = lee(f).split('\n').length, despues = s.split('\n').length;
  if (antes - despues > tope) { console.error(`${f} perdería ${antes - despues} líneas (tope ${tope}): no escribo.`); process.exit(1); }
  fs.writeFileSync(L(f), s);
}

if (!lee('index.html').includes('MANDO DE PORTADA')) { console.error('El mando de portada ya no está: no hay nada que quitar.'); process.exit(1); }

// bloque entre la línea que abre la marca y la que la cierra (ambas incluidas)
function sinBloque(s, marca) {
  const fuera = []; let dentro = 0;
  for (const l of s.split('\n')) {
    const cierra = l.includes('/' + marca);
    const abre = !cierra && l.includes(marca);
    if (abre) { dentro++; continue; }
    if (cierra) { dentro = Math.max(0, dentro - 1); continue; }
    if (!dentro) fuera.push(l);
  }
  return fuera.join('\n');
}
const sinLineas = (s, marca) => s.split('\n').filter(l => !l.includes(marca)).join('\n');
const sinMarca = (s, marca) => s.replace(new RegExp(`\\s*<!-- ${marca} -->`, 'g'), '').replace(new RegExp(`\\s*// ${marca}$`, 'gm'), '');

// ---- index.html ----
let html = lee('index.html');
const INI = '<!-- portada-a:inicio -->', FIN = '<!-- portada-a:fin -->';
const i = html.indexOf(INI), f = html.indexOf(FIN);
if (i < 0 || f < i) { console.error('No encuentro las marcas de la portada A en index.html'); process.exit(1); }
if (deja === 'b') {
  const js = lee('js/portada-b.js');
  const m = js.match(/export const HTML = `([\s\S]*?)`;/);
  if (!m) { console.error('No encuentro «export const HTML = `…`;» en js/portada-b.js'); process.exit(1); }
  const marcadoB = m[1];
  html = html.slice(0, i) + marcadoB.trim() + html.slice(f + FIN.length);
  // las precargas de las dos capas, sacadas de sus <img>
  const pre = marcadoB.match(/<img class="pb-capa[^>]*>/g).map(img => {
    const at = n => (img.match(new RegExp(`${n}="([^"]*)"`)) || [])[1];
    return `<link rel="preload" as="image" href="${at('src')}" imagesrcset="${at('srcset')}" imagesizes="${at('sizes')}"${/pb-fondo/.test(img) ? ' fetchpriority="high"' : ''}>`;
  }).join('\n');
  const lin = html.split('\n').findIndex(l => l.includes('<!-- solo-portada-a -->'));
  if (lin < 0) { console.error('No encuentro la precarga de la A (solo-portada-a) en index.html'); process.exit(1); }
  const ls = html.split('\n'); ls[lin] = pre; html = ls.join('\n');
  html = html.replace('href="css/portada-a.css" id="css-portada"', 'href="css/portada-b.css" id="css-portada"');
  html = html.replace("h.dataset.portada = 'a';", "h.dataset.portada = 'b';");
} else {
  html = html.split('\n').filter(l => !l.includes(INI) && !l.includes(FIN)).join('\n');
}
html = sinBloque(html, 'MANDO DE PORTADA');
html = sinLineas(html, `solo-portada-${quita}`);
html = sinLineas(html, 'solo-mando-portada');
html = sinMarca(html, `solo-portada-${deja}`);
escribe('index.html', html, deja === 'b' ? 80 : 20);

// ---- js/main.js ----
let main = lee('js/main.js');
main = sinBloque(main, 'MANDO DE PORTADA');
main = sinLineas(main, `solo-portada-${quita}`);
main = sinMarca(main, `solo-portada-${deja}`);
escribe('js/main.js', main, 30);

// ---- css/estilo.css ----
let css = lee('css/estilo.css');
css = sinLineas(css, 'solo-mando-portada');
escribe('css/estilo.css', css, 2);

// ---- ficheros de la otra portada y fotos que ya no usa nadie ----
for (const g of [`js/portada-${quita}.js`, `css/portada-${quita}.css`]) if (existe(g)) fs.rmSync(L(g));
const textos = [];
const recoge = d => { if (!existe(d)) return; for (const e of fs.readdirSync(L(d), { withFileTypes: true })) {
  const r = path.posix.join(d, e.name);
  if (e.isDirectory()) { if (e.name !== 'vendor') recoge(r); }
  else if (/\.(js|mjs|css|json|html)$/.test(e.name)) textos.push(lee(r));
} };
recoge('js'); recoge('css'); recoge('data'); textos.push(lee('index.html'));
const SUYAS = { a: ['casa'], b: ['casa-fondo', 'hortensias'] }[quita];
for (const g of fs.readdirSync(L('img'))) {
  const base = g.replace(/-\d+\.webp$/, '');
  if (!SUYAS.includes(base)) continue;
  if (!textos.some(t => t.includes(`img/${base}-`))) { fs.rmSync(L(`img/${g}`)); console.log('borrada img/' + g); }
}
console.log(`Listo: queda la portada ${deja.toUpperCase()}; la ${quita.toUpperCase()} y su mando, fuera.`);
