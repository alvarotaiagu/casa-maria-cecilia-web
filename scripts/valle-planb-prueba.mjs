// Casa María Cecilia · prueba del plan B del valle (agente Valle), SIN 3D.
// Chromium con --disable-3d-apis: el valle cae solo al plan B (como en un móvil sin WebGL). Nada de WebGL aquí.
// Comprueba: sin errores de js/valle, figura visible, mapa pintado (no vacío), especies, calendario, toque en el mapa,
// «Alrededor» → CECILIA.verSitio, aviso cecilia:sin-3d, ?sin-3d con WebGL «disponible», y que nada desborda.
// Capturas de la sección a 1280 y 390, en la carpeta que se le pase (fuera de la web):
//   node scripts/valle-planb-prueba.mjs "C:/…/capturas-valle"
// Que salga todo OK no quiere decir que se vea bien: eso lo dicen las capturas.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUERTO = +(process.env.PUERTO || 9047);
const BASE = `http://127.0.0.1:${PUERTO}/`;
const CAPT = process.argv[2] || null;
if (CAPT) fs.mkdirSync(CAPT, { recursive: true });
let chromium;
for (const desde of [RAIZ + '/', path.resolve(RAIZ, '..', 'alvarotaiagu.github.io') + '/']) {
  try { ({ chromium } = createRequire(desde)('playwright')); break; } catch { /* siguiente */ }
}
if (!chromium) { console.error('No encuentro playwright.'); process.exit(2); }

const TIPOS = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.bin': 'application/octet-stream' };
const servidor = http.createServer((q, r) => {
  let f = decodeURIComponent(new URL(q.url, BASE).pathname).replace(/^\/+/, '') || 'index.html';
  const ruta = path.join(RAIZ, f);
  if (!ruta.startsWith(RAIZ) || !fs.existsSync(ruta) || fs.statSync(ruta).isDirectory()) { r.writeHead(404); return r.end(''); }
  r.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
  fs.createReadStream(ruta).pipe(r);
});
await new Promise(ok => servidor.listen(PUERTO, '127.0.0.1', ok));

const res = []; let malas = 0;
const ok = (nombre, valor, bien) => { res.push([bien, nombre, valor]); if (!bien) malas++; console.log(`${bien ? 'OK   ' : 'FALLA'} ${nombre} ${JSON.stringify(valor ?? '')}`); };

const browser = await chromium.launch({ args: ['--disable-3d-apis', '--disable-gpu'] });
try {
  async function abre(url, { ancho, alto, movil = false }) {
    const ctx = await browser.newContext({ viewport: { width: ancho, height: alto }, deviceScaleFactor: 1, hasTouch: movil, isMobile: movil, reducedMotion: 'reduce', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    await ctx.addInitScript(() => {
      try { localStorage.setItem('cecilia-cookies-vistas', '1'); } catch { /* */ }
      window.__sin3d = []; addEventListener('cecilia:sin-3d', e => window.__sin3d.push(e.detail));
    });
    const page = await ctx.newPage();
    const errores = [], malos = [];
    page.on('pageerror', e => errores.push(String(e.stack || e.message).slice(0, 300)));
    page.on('response', r => { if (r.status() >= 400 && /valle|distancias/.test(r.url())) malos.push(r.status() + ' ' + r.url()); });
    await page.goto(BASE + url, { waitUntil: 'domcontentloaded' });
    await page.locator('#el-valle').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => window.CECILIA?.valle?.planB?.listo?.() && document.querySelector('#valle .valle-planb')?.dataset.pintado, null, { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector('#valle .valle-info')?.textContent.trim().length > 20, null, { timeout: 5000 }).catch(() => {});
    return { ctx, page, errores, malos };
  }

  for (const [nombre, ancho, alto, movil] of [['1280', 1280, 800, false], ['390', 390, 844, true]]) {
    const { ctx, page, errores, malos } = await abre('index.html', { ancho, alto, movil });
    const deValle = errores.filter(e => /valle/.test(e));
    ok(`${nombre}: sin errores de js/valle`, deValle, deValle.length === 0);
    ok(`${nombre}: sin 404 de datos del valle`, malos, malos.length === 0);
    const est = await page.evaluate(async () => {
      const fig = document.getElementById('valle'), esc = fig.querySelector('.valle-escena'), im = fig.querySelector('.valle-planb svg image');
      const r = esc.getBoundingClientRect();
      let distintos = new Set(), cv = null;
      if (im && im.getAttribute('href')) {
        const img = new Image(); img.src = im.getAttribute('href'); await img.decode();
        cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
        const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
        const d = x.getImageData(0, 0, cv.width, cv.height).data;
        for (let i = 0; i < d.length; i += 4 * 97) distintos.add((d[i] >> 4) * 256 + (d[i + 1] >> 4) * 16 + (d[i + 2] >> 4));
      }
      return {
        oculta: fig.hidden, clase: fig.className, motivo: fig.dataset.motivo, esc: [Math.round(r.width), Math.round(r.height)],
        lienzo: cv ? [cv.width, cv.height] : null, colores: distintos.size,
        sitios: fig.querySelectorAll('.pb-sitio').length, limite: !!fig.querySelector('.valle-planb svg path'),
        info: fig.querySelector('.valle-info').textContent.trim().replace(/\s+/g, ' ').slice(0, 160),
        mandosOcultos: fig.querySelector('.valle-mandos').hidden,
        desborda: document.documentElement.scrollWidth - innerWidth,
        avisos: window.__sin3d,
      };
    });
    ok(`${nombre}: figura visible y en plan B por falta de WebGL`, [est.oculta, est.motivo, est.clase], !est.oculta && est.motivo === 'sin-webgl' && /sin-3d/.test(est.clase));
    ok(`${nombre}: aviso cecilia:sin-3d lanzado`, est.avisos, est.avisos.length >= 1);
    ok(`${nombre}: el mapa tiene tamaño (px)`, est.esc, est.esc[0] > 250 && est.esc[1] > 200);
    ok(`${nombre}: lienzo pintado y con variedad de color`, { lienzo: est.lienzo, colores: est.colores }, est.lienzo && est.colores > 40);
    ok(`${nombre}: rótulos y límite de Muniellos dibujados`, { sitios: est.sitios, limite: est.limite }, est.sitios >= 8 && est.limite);
    ok(`${nombre}: resumen escrito en el panel`, est.info, /mandan/.test(est.info));
    ok(`${nombre}: sin mandos de vista en plan B`, est.mandosOcultos, est.mandosOcultos === true);
    ok(`${nombre}: la página no desborda en horizontal (px)`, est.desborda, est.desborda <= 0);

    // especie
    const antes = await page.evaluate(() => document.querySelector('#valle .valle-planb svg image').getAttribute('href'));
    await page.click('#valle .valle-chip[data-clase="haya"]');
    await page.waitForFunction(a => /hayas?/i.test(document.querySelector('#valle .valle-info').textContent) && /más cerca/.test(document.querySelector('#valle .valle-info').textContent)
      && document.querySelector('#valle .valle-planb svg image').getAttribute('href') !== a, antes);
    const tHaya = await page.evaluate(() => document.querySelector('#valle .valle-info').textContent.replace(/\s+/g, ' ').trim());
    const despues = await page.evaluate(() => document.querySelector('#valle .valle-planb svg image').getAttribute('href'));
    ok(`${nombre}: tocar «hayas» explica dónde verlas y repinta el mapa`, tHaya.slice(0, 200), /Portiecha|925 m|0,9 km/.test(tHaya) && antes !== despues);
    if (CAPT) await page.locator('#el-valle').screenshot({ path: path.join(CAPT, `valle-planb-${nombre}-hayas.png`) });
    await page.click('#valle .valle-chip[data-clase="haya"]');

    // calendario: 27 de octubre
    const chipAntes = await page.evaluate(() => getComputedStyle(document.querySelector('#valle .valle-chip[data-clase="haya"] i')).backgroundColor);
    await page.evaluate(() => { const r = document.getElementById('valle-dia'); r.value = '300'; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    await page.waitForFunction(() => /octubre/.test(document.getElementById('valle-dia-txt').textContent));
    const pint = await page.evaluate(() => document.querySelector('#valle .valle-planb').dataset.pintado);
    await page.waitForFunction(p => document.querySelector('#valle .valle-planb').dataset.pintado !== p, pint).catch(() => {});
    const cal = await page.evaluate(() => ({ txt: document.getElementById('valle-dia-txt').textContent, hoy: !document.querySelector('#valle .valle-hoy').hidden, chip: getComputedStyle(document.querySelector('#valle .valle-chip[data-clase="haya"] i')).backgroundColor }));
    ok(`${nombre}: el calendario cambia el color y ofrece volver a hoy`, { ...cal, chipAntes }, /octubre/.test(cal.txt) && cal.hoy && cal.chip !== chipAntes);
    if (CAPT) await page.locator('#el-valle').screenshot({ path: path.join(CAPT, `valle-planb-${nombre}-27oct.png`) });
    await page.click('#valle .valle-hoy');

    // toque en el mapa, en el centro de la escena
    const mapa = page.locator('#valle .valle-planb svg'), caja = await mapa.boundingBox();
    await mapa.click({ position: { x: caja.width * .5, y: caja.height * .5 } });   // locator: lo trae a la vista antes
    const tToque = await page.evaluate(() => document.querySelector('#valle .valle-info').textContent.replace(/\s+/g, ' ').trim());
    ok(`${nombre}: tocar el mapa dice qué bosque hay y a qué altitud`, tToque.slice(0, 160), /m de altitud/.test(tToque));

    // «Alrededor»
    const vs = await page.evaluate(async () => [await window.CECILIA.verSitio('Muniellos (entrada por Tablizas)'), document.querySelector('#valle .valle-info').textContent.trim(), await window.CECILIA.verSitio('Oviedo'), document.querySelector('#valle .valle-info').textContent.trim()]);
    ok(`${nombre}: verSitio marca Tablizas y dice que Oviedo queda fuera`, vs, vs[0] === true && vs[2] === false && /108|109/.test(vs[3]));
    if (CAPT && nombre === '1280') await page.locator('#el-valle').screenshot({ path: path.join(CAPT, `valle-planb-${nombre}-hoy.png`) });
    if (CAPT && nombre === '390') await page.locator('#el-valle').screenshot({ path: path.join(CAPT, `valle-planb-${nombre}-hoy.png`) });
    await ctx.close();
  }

  // tareas largas: móvil, CPU ×4, bajando con la rueda por toda la página; con el módulo y sin él (arranque.js vacío)
  async function tareas(conValle) {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce', locale: 'es-ES' });
    await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, r => r.abort());
    if (!conValle) await ctx.route('**/js/valle/arranque.js', r => r.fulfill({ status: 200, contentType: 'text/javascript', body: '' }));
    await ctx.addInitScript(() => {
      try { localStorage.setItem('cecilia-cookies-vistas', '1'); } catch { /* */ }
      window.__largas = [];
      new PerformanceObserver(l => l.getEntries().forEach(e => window.__largas.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true });
    });
    const page = await ctx.newPage();
    const cdp = await ctx.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.goto(BASE + 'index.html', { waitUntil: 'load' });
    await page.waitForTimeout(1500);
    const t0 = await page.evaluate(() => performance.now());
    const alto = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < alto; y += 600) { await page.mouse.wheel(0, 600); await page.waitForTimeout(120); }
    if (conValle) await page.waitForFunction(() => document.querySelector('#valle .valle-planb')?.dataset.pintado, null, { timeout: 60000 });
    await page.waitForTimeout(500);
    const l = await page.evaluate(() => window.__largas);
    await ctx.close();
    return { carga: l.filter(x => x[0] < t0).map(x => x[1]), bajando: l.filter(x => x[0] >= t0).map(x => x[1]) };
  }
  const sinV = await tareas(false), conV = await tareas(true);
  ok('móvil con CPU ×4: tareas largas al bajar por la página, con el valle (ms; tope 150)', { con: conV, sin: sinV }, Math.max(0, ...conV.bajando) <= 150);

  // ?sin-3d: mismo plan B, con motivo «pedido» (aquí tampoco hay WebGL, pero el motivo manda)
  {
    const { ctx, page, errores } = await abre('index.html?sin-3d', { ancho: 1280, alto: 800 });
    const m = await page.evaluate(() => document.getElementById('valle').dataset.motivo);
    ok('?sin-3d: plan B con motivo «pedido» y sin errores', [m, errores.filter(e => /valle/.test(e))], m === 'pedido' && !errores.some(e => /valle/.test(e)));
    await ctx.close();
  }
} finally {
  await browser.close();
  servidor.close();
}
console.log(`${res.length - malas}/${res.length} comprobaciones bien`);
process.exit(malas ? 1 : 0);
