// Pruebas de la portada A «El azulejo» (agente Azulejo). Sin WebGL y sin capturas de página:
// solo cuentas en el navegador y, para mirar el brillo, el contenido del lienzo de la luz (no la página).
// Uso: node scripts/azulejo-prueba.mjs [--lento]   (--lento: mide la luz con la CPU ×4 por CDP)
import { createRequire } from 'node:module';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const require = createRequire('C:/Users/alvar/Desktop/WEBS NEGOCIOS/alvarotaiagu.github.io/');
const { chromium } = require('playwright');

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sal = path.join(raiz, 'ref/azulejo-prueba');
const tipos = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.json': 'application/json' };
const servidas = [];
const servidor = http.createServer((q, r) => {
  const ruta = decodeURIComponent(q.url.split('?')[0]);
  servidas.push(ruta);
  const f = path.join(raiz, ruta === '/' ? 'index.html' : ruta);
  fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': tipos[path.extname(f)] || 'application/octet-stream' }); r.end(d); });
});
// puerto del agente Azulejo (ENCARGO): 9042, o el siguiente libre
let puerto = 9042;
await new Promise((ok) => { const prueba = () => servidor.once('error', () => { puerto++; prueba(); }).listen(puerto, '127.0.0.1', ok); prueba(); });
const base = `http://127.0.0.1:${puerto}/`;
const lento = process.argv.includes('--lento');

let fallos = 0;
const mal = (m) => { fallos++; console.log('  ✗ ' + m); };
const bien = (m) => console.log('  ✓ ' + m);

const navegador = await chromium.launch();
try {
  // ---------- 1. con movimiento: pincel, luz, vuelo y desmontar, en escritorio y en móvil ----------
  for (const [w, h, movil] of [[1440, 900, false], [1280, 800, false], [390, 844, true], [360, 640, true]]) {
    console.log(`\n${w}×${h}`);
    const c = await navegador.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1, hasTouch: movil, isMobile: movil });
    const p = await c.newPage();
    const errores = [];
    p.on('pageerror', (e) => { const t = e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' '); if (/\/js\/(valle|reserva|portada-b)/.test(t)) console.log('  (error de otro agente, sin contar: ' + t + ')'); else errores.push(t); });
    p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errores.push(m.text()); });
    // los 404 de ficheros de otros agentes que aún no existen no cuentan; los de la portada A, sí
    p.on('response', (x) => { if (x.status() >= 400) { const u = new URL(x.url()).pathname; (/marca\/|portada-a|portada-comun|casa-|fachada-/.test(u) ? errores : ajenos).push(x.status() + ' ' + u); } });
    const ajenos = [];
    // nada de WebGL: el valle no se deja arrancar (está lejos, pero por si acaso)
    await p.addInitScript(() => { const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return /webgl/i.test(t) ? null : g.call(this, t, ...a); }; });
    await p.goto(base);
    await p.waitForFunction(() => document.documentElement.classList.contains('a-lista'), null, { timeout: 8000 });
    const ini = await p.evaluate(() => ({
      svg: !!document.querySelector('.portada-a .az-svg'), mascaras: document.querySelectorAll('.portada-a mask').length,
      img: !!document.querySelector('.portada-a .azulejo-img'),
      estiloFuera: getComputedStyle(document.body).fill,
    }));
    ini.svg ? bien('azulejo en línea montado') : mal('no hay SVG en línea');
    ini.mascaras === 19 ? bien('19 trazos con su máscara de pincel') : mal('máscaras: ' + ini.mascaras);
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    // la portada cabe: el azulejo bajo la cabecera, el texto debajo sin pisarlo y los botones a la vista
    const enc = await p.evaluate(() => {
      const r = (s) => document.querySelector(s).getBoundingClientRect();
      const cab = document.querySelector('.cab'); const b = [...document.querySelectorAll('.portada-a .t0 .boton')].map((x) => x.getBoundingClientRect());
      return { cab: cab ? cab.getBoundingClientRect().bottom : 0, az: r('.portada-a .azulejo'), t0: r('.portada-a .t0'), botones: Math.max(...b.map((x) => x.bottom)), altoBoton: Math.max(...b.map((x) => x.height)) };
    });
    const okEnc = enc.az.top >= enc.cab - 4 && enc.az.bottom <= enc.t0.top + 2 && enc.botones <= h - 8 && enc.altoBoton < 64;
    okEnc ? bien(`encaje: azulejo ${enc.az.top.toFixed(0)}-${enc.az.bottom.toFixed(0)}, texto ${enc.t0.top.toFixed(0)}-${enc.t0.bottom.toFixed(0)}, botones hasta ${enc.botones.toFixed(0)} de ${h}`)
      : mal('encaje: ' + JSON.stringify({ cab: enc.cab, az: [enc.az.top, enc.az.bottom], t0: [enc.t0.top, enc.t0.bottom], botones: enc.botones, altoBoton: enc.altoBoton }));
    // a media pintura: la primera letra ya, la firma todavía no
    await p.waitForTimeout(1500);
    const medio = await p.evaluate(() => {
      const op = (id) => { const m = document.querySelector('#az-m-' + id + ' path'); return m ? getComputedStyle(m).opacity + '/' + getComputedStyle(m).strokeDashoffset : 'sin'; };
      return { t01: op('t01'), t19: op('t19') };
    });
    console.log('  a 1,5 s: c =', medio.t01, '· firma =', medio.t19);
    const t0 = Date.now();
    await p.waitForFunction(() => document.querySelector('.portada-a .az-luz.encendida'), null, { timeout: 9000 });
    const fin = await p.evaluate(() => ({ mascaras: document.querySelectorAll('.portada-a mask').length, conMask: document.querySelectorAll('.portada-a [mask]').length }));
    fin.mascaras === 0 && fin.conMask === 0 ? bien(`pintadas en ~${((Date.now() - t0) / 1000 + 1.5).toFixed(1)} s y sin máscaras después`) : mal('quedan máscaras: ' + JSON.stringify(fin));
    // la luz: mueve el puntero sobre el azulejo y mira que el lienzo cambia
    const caja = await p.evaluate(() => { const b = document.querySelector('.portada-a .az-svg').getBoundingClientRect(); return { x: b.left, y: b.top, w: b.width, h: b.height }; });
    const suma = () => p.evaluate(() => { const cv = document.querySelector('.portada-a .az-luz'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i]; return { s, w: cv.width, h: cv.height }; });
    if (movil) await p.touchscreen.tap(caja.x + caja.w * 0.2, caja.y + caja.h * 0.7);
    else await p.mouse.move(caja.x + caja.w * 0.2, caja.y + caja.h * 0.7);
    await p.waitForTimeout(700);
    const l1 = await suma();
    if (movil) await p.touchscreen.tap(caja.x + caja.w * 0.85, caja.y + caja.h * 0.85);
    else await p.mouse.move(caja.x + caja.w * 0.85, caja.y + caja.h * 0.85);
    await p.waitForTimeout(700);
    const l2 = await suma();
    l1.s > 0 && l1.s !== l2.s ? bien(`la luz sigue al ${movil ? 'dedo' : 'ratón'} (lienzo ${l1.w}×${l1.h})`) : mal('la luz no cambia: ' + l1.s + ' ' + l2.s);
    if (w === 1440) {
      // el lienzo de la luz, a PNG, para mirarlo sobre el dibujo (no es una captura de la página)
      const png = await p.evaluate(() => document.querySelector('.portada-a .az-luz').toDataURL('image/png'));
      fs.writeFileSync(path.join(sal, 'luz-1440.png'), Buffer.from(png.split(',')[1], 'base64'));
    }
    const ms = await p.evaluate(() => document.querySelector('.portada-a').dataset.luzMs);
    console.log('  luz: ' + (ms || '¿?') + ' ms por cálculo');

    // el vuelo: en el punto de posarse, la casita casa con la casa y cabe en la pantalla
    const rec = await p.evaluate(() => document.querySelector('.portada-a').offsetHeight - innerHeight);
    await p.evaluate((y) => scrollTo(0, y), Math.round(rec * 0.47));
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const v = await p.evaluate(() => {
      const fijo = document.querySelector('.portada-a .fijo').getBoundingClientRect();
      const az = document.querySelector('.portada-a .azulejo'), svg = az.querySelector('.az-svg');
      const m = svg.getScreenCTM();
      const pt = (x, y) => new DOMPoint(x, y).matrixTransform(m);
      const a = pt(5, 19), b = pt(528, 19);
      const f = document.querySelector('.portada-a .foto').getBoundingClientRect();
      const casa = { x0: f.left + 0.074 * f.width, x1: f.left + 0.535 * f.width, y0: f.top + 0.2 * f.height };
      return { a: [a.x, a.y], b: [b.x, b.y], casa, vw: fijo.width, vh: fijo.height, opac: getComputedStyle(az).opacity };
    });
    const err = Math.max(Math.abs(v.a[0] - v.casa.x0), Math.abs(v.b[0] - v.casa.x1), Math.abs(v.a[1] - v.casa.y0));
    err < 3 ? bien(`la casita se posa sobre la casa (desvío ${err.toFixed(1)} px)`) : mal(`desvío de la casita ${err.toFixed(1)} px`);
    const dentro = v.a[0] >= -1 && v.b[0] <= v.vw + 1;
    dentro ? bien(`y cabe: de ${v.a[0].toFixed(0)} a ${v.b[0].toFixed(0)} px de ${v.vw}`) : mal(`se sale: de ${v.a[0].toFixed(0)} a ${v.b[0].toFixed(0)} px de ${v.vw}`);
    // al final, el azulejo no está y el texto final sí
    await p.evaluate((y) => scrollTo(0, y), rec);
    await p.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
    const fin2 = await p.evaluate(() => ({ az: getComputedStyle(document.querySelector('.portada-a .azulejo')).visibility, t1: getComputedStyle(document.querySelector('.portada-a .t1')).opacity, t1caja: document.querySelector('.portada-a .t1').getBoundingClientRect().top }));
    fin2.az === 'hidden' && +fin2.t1 > 0.99 ? bien('al final: azulejo fundido y el texto de la casa a la vista') : mal('final: ' + JSON.stringify(fin2));

    // desmontar: no queda nada vivo
    const inv = await p.evaluate(async () => {
      const mod = await import('./js/portada-a.js');
      // montar y desmontar otra vez una copia para medir que liberar suelta todo
      const antes = window.CECILIA?.portadas?.inventario?.() || null;
      const s = document.querySelector('#portada');
      const d = mod.montar(s); await new Promise((ok) => setTimeout(ok, 300)); d();
      const { inventario } = await import('./js/portada-comun.js');
      return { antes, despues: inventario() };
    });
    console.log('  inventario (montada por main.js):', JSON.stringify(inv.antes));
    const quedan = Object.keys(inv.despues).length - (inv.antes ? Object.keys(inv.antes).length : 0);
    quedan <= 0 ? bien('montar → desmontar no deja recursos vivos') : mal('queda vivo: ' + JSON.stringify(inv.despues));
    errores.length ? mal('errores: ' + errores.join(' | ')) : bien('sin errores de JS ni 404 de la portada A');
    if (ajenos.length) console.log('  (404 de otros agentes, sin contar: ' + [...new Set(ajenos)].join(', ') + ')');
    await c.close();
  }

  // ---------- 2. movimiento reducido: quieto con luz fija ----------
  {
    console.log('\nmovimiento reducido 1280×800');
    const c = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
    const p = await c.newPage(); const errores = [];
    p.on('pageerror', (e) => { const t = e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' '); if (/\/js\/(valle|reserva|portada-b)/.test(t)) console.log('  (error de otro agente, sin contar: ' + t + ')'); else errores.push(t); });
    await p.goto(base);
    await p.waitForFunction(() => document.querySelector('.portada-a .az-luz.encendida'), null, { timeout: 8000 });
    await p.waitForTimeout(400);
    const q = await p.evaluate(() => {
      const cv = document.querySelector('.portada-a .az-luz'); const d = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      let s = 0; for (let i = 3; i < d.length; i += 4) s += d[i];
      return { s, mascaras: document.querySelectorAll('.portada-a mask').length, movida: getComputedStyle(document.querySelector('.portada-a .azulejo')).transform, pasos: getComputedStyle(document.querySelector('.portada-a .pasos-quietos')).display };
    });
    q.s > 0 && q.mascaras === 0 && q.movida === 'none' && q.pasos === 'block' ? bien('azulejo quieto, sin pincel, con luz fija; la casa en foto debajo') : mal(JSON.stringify(q));
    errores.length ? mal('errores: ' + errores.join(' | ')) : bien('sin errores de JS');
    await c.close();
  }

  // ---------- 3. «Sobria»: sin pincel ----------
  {
    console.log('\nSobria 1280×800');
    const c = await navegador.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    const p = await c.newPage(); const errores = [];
    p.on('pageerror', (e) => { const t = e.message + ' @ ' + (e.stack || '').split('\n').slice(1, 3).join(' '); if (/\/js\/(valle|reserva|portada-b)/.test(t)) console.log('  (error de otro agente, sin contar: ' + t + ')'); else errores.push(t); });
    await p.addInitScript(() => document.addEventListener('readystatechange', () => document.documentElement.classList.add('sobria'), { once: true }));
    await p.goto(base + '?revision&version=sobria');
    await p.waitForFunction(() => document.documentElement.classList.contains('a-lista'), null, { timeout: 8000 });
    const q = await p.evaluate(() => ({ sobria: document.documentElement.classList.contains('sobria'), mascaras: document.querySelectorAll('.portada-a mask').length }));
    q.sobria && q.mascaras === 0 ? bien('letras ya pintadas, sin pincel') : mal(JSON.stringify(q));
    errores.length ? mal('errores: ' + errores.join(' | ')) : bien('sin errores de JS');
    await c.close();
  }

  // ---------- 4. coste de la luz en un móvil lento (CPU ×4) ----------
  if (lento) {
    for (const [w, h, movil] of [[390, 844, true], [1440, 900, false]]) {
      console.log(`\nluz con CPU ×4 · ${w}×${h}`);
      const c = await navegador.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: movil ? 3 : 1, hasTouch: movil, isMobile: movil });
      const p = await c.newPage();
      const cdp = await c.newCDPSession(p);
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
      await p.goto(base);
      await p.waitForFunction(() => document.querySelector('.portada-a .az-luz.encendida'), null, { timeout: 20000 });
      // la luz pasa sola (nadie toca): se calcula en cada fotograma; dejamos que mida y se ajuste
      await p.waitForFunction(() => document.querySelector('.portada-a').dataset.luzMs, null, { timeout: 15000 });
      await p.waitForTimeout(6000);
      const d = await p.evaluate(() => ({ ...document.querySelector('.portada-a').dataset }));
      console.log(`  ${d.luzMs} ms por cálculo · ${d.luzPx} píxeles · ${d.luzCada === '2' ? 'un fotograma de cada dos' : 'cada fotograma'}`);
      +d.luzMs <= 8 ? bien('dentro de 8 ms') : mal('pasa de 8 ms');
      await c.close();
    }
  }
} finally {
  await navegador.close(); servidor.close();
}
console.log(fallos ? `\n${fallos} fallos` : '\ntodo bien (números, no «se ve bien»)');
process.exit(fallos ? 1 : 0);
