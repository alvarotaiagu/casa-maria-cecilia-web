/* ------------------------------------------------------------------
   Casa María Cecilia · portada A · «El azulejo» (agente Azulejo)
   Su cartel de cerámica pintado a mano, redibujado en vector (marca/azulejo.svg):
   1) las letras se pintan trazo a trazo, en el orden en que se escriben
      (marca/azulejo-trazos.json: eje y grosor de cada pincelada);
   2) el esmalte brilla con una luz especular de verdad: un mapa de relieve
      (bisel de la placa, lomo de cada pincelada, cristales hundidos y un poco
      de irregularidad del vidriado) calculado una vez, y por fotograma solo la
      cuenta de Blinn-Phong en un lienzo pequeño (sin filtros SVG ni blur por
      fotograma). La luz sigue al ratón o al dedo; si nadie toca, pasa sola;
   3) al bajar, el azulejo entero encoge y vuela a la cabecera, donde se queda
      como logo; la foto se queda limpia. En el móvil la foto se aleja hasta que
      la casa entera cabe de lado a lado.
   Movimiento reducido: el azulejo quieto con una luz fija y la casa debajo.
   Densidad «Sobria»: sin pincel (las letras ya están), la luz se queda.
   Exporta montar(seccion) → desmontar(). Portado de ref/bocetos/js/a.js.
   ------------------------------------------------------------------ */
import { vista, quieto, suave, mezcla, cubrir, progreso, recursos } from './portada-comun.js';

const NS = 'http://www.w3.org/2000/svg';
const VB = { x: 0, y: 10, w: 540, h: 380 };
// la casa en la foto (fracciones de casa-1280: del alero izquierdo del tejado al tejadillo bajo)
const CASA = { x0: 0.074, y0: 0.2, x1: 0.535, y1: 0.47 };
const FOTO = { w: 1280, h: 853 };
// luz fija (movimiento reducido): de media tarde, por arriba a la izquierda
const LUZ_QUIETA = { x: 150, y: 190, z: 260 };

export function montar(seccion) {
  const r = recursos('a');
  const raiz = document.documentElement;
  const pa = seccion.querySelector('.portada-a');
  if (!pa) return () => r.liberar();
  const fijo = pa.querySelector('.fijo');
  const foto = fijo.querySelector('.foto');
  const velo = fijo.querySelector('.velo');
  const sitio = fijo.querySelector('.sitio-azulejo');
  const azulejo = fijo.querySelector('.azulejo');
  const t0 = fijo.querySelector('.t0'), t1 = fijo.querySelector('.t1');
  const mueve = !quieto();
  const sobria = () => raiz.classList.contains('sobria');
  const corte = new AbortController();

  let lienzo = null, capaPlaca = null, sombra = null, luz = null, casita = null;
  let pintando = [];

  Promise.all([
    fetch('marca/azulejo.svg', { signal: corte.signal }).then((x) => x.text()),
    fetch('marca/azulejo-trazos.json', { signal: corte.signal }).then((x) => x.json()),
  ]).then(([texto, datos]) => { if (r.vivo) construir(texto, datos); })
    .catch(() => { if (r.vivo) raiz.classList.add('a-lista'); });   // sin datos: se queda la <img> del HTML

  function construir(texto, datos) {
    const doc = new DOMParser().parseFromString(texto, 'image/svg+xml');
    const o = doc.documentElement;
    const placa = o.querySelector('.placa');
    casita = o.querySelector('.casita');
    const letras = o.querySelector('.letras');
    // el <style> del SVG suelto, encerrado en este SVG (si no, .placa o .letras valdrían para toda la página)
    const estilo = o.querySelector('style').textContent.replace(/(^|\})\s*([^{}]+?)\s*\{/g,
      (m, a, sel) => a + sel.split(',').map((s) => '.az-svg ' + s.trim()).join(',') + '{');

    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('class', 'az-svg');
    svg.setAttribute('viewBox', `${VB.x} ${VB.y} ${VB.w} ${VB.h}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'El cartel de cerámica de la casa: la casita pintada y «casa M.ª Cecilia» en letra verde');
    svg.innerHTML = `<style>${estilo}</style><defs></defs><g class="az-placa"></g><g class="az-casita"></g>`;
    const defs = svg.querySelector('defs');
    capaPlaca = svg.querySelector('.az-placa');
    capaPlaca.appendChild(document.importNode(placa, true));
    const capaLetras = document.importNode(letras, true);
    capaPlaca.appendChild(capaLetras);
    svg.querySelector('.az-casita').appendChild(document.importNode(casita, true));
    capaLetras.querySelectorAll('[id]').forEach((n) => { n.id = 'az-' + n.id; });

    // sombra fija: imagen aparte con el desenfoque ya hecho (no se recalcula nunca)
    sombra = new Image();
    const formas = [...casita.querySelectorAll('path')].map((n) => `<path d="${n.getAttribute('d')}"/>`).join('') +
      `<path d="${placa.getAttribute('d')}"/>`;
    sombra.src = 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="${NS}" viewBox="-40 -10 620 440"><filter id="d" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="11"/></filter>` +
      `<g filter="url(#d)" fill="#06100A" fill-opacity=".5" transform="translate(5 16)">${formas}</g></svg>`);
    sombra.className = 'az-sombra'; sombra.alt = ''; sombra.decoding = 'async';

    // el lienzo de la luz, encima, a baja resolución (el brillo es suave: no hace falta más)
    const cv = document.createElement('canvas');
    cv.className = 'az-luz'; cv.setAttribute('aria-hidden', 'true');

    azulejo.replaceChildren(sombra, svg, cv);
    lienzo = svg;

    pintaLetras(datos, defs, capaLetras);
    if (mueve) { fijo.appendChild(azulejo); medir(); r.alCambiar(() => { medir(); luz && luz.rehaz(); }); }

    luz = crearLuz(cv, placa, casita, letras);
    luz.listo.then(() => {
      if (!r.vivo) return;
      if (!mueve) { luz.pinta(LUZ_QUIETA.x, LUZ_QUIETA.y, LUZ_QUIETA.z); cv.classList.add('encendida'); }
    });
    if (mueve) {
      escuchaLuz();
      r.bucle(fijo, fotograma);
    }
    r.on(window, 'cecilia:densidad', () => { if (sobria()) pintando.forEach((a) => a.finish()); });
    r.raf(() => raiz.classList.add('a-lista'));
  }

  // ---------- 1. las letras se pintan, trazo a trazo ----------
  function pintaLetras(datos, defs, capaLetras) {
    const fin = () => {
      // ya pintadas: fuera las máscaras (la capa queda quieta y barata), y se enciende el esmalte
      capaLetras.querySelectorAll('[mask]').forEach((n) => n.removeAttribute('mask'));
      defs.querySelectorAll('mask').forEach((n) => n.remove());
      pa.classList.add('pintada');
      lienzo && lienzo.parentNode.querySelector('.az-luz').classList.add('encendida');
    };
    if (!mueve || sobria() || !Element.prototype.animate) { fin(); return; }
    const vel = 0.95;                               // unidades del viewBox por milisegundo
    const pausas = { t05: 220, t09: 160, t18: 260 }; // se levanta la mano: antes de la M, de la C y de la firma
    let t = 420;                                    // primero se ve la foto y la placa en blanco
    const ultimos = [];
    for (const tr of datos.trazos) {
      const g = capaLetras.querySelector('#az-' + tr.id);
      if (!g) continue;
      const m = document.createElementNS(NS, 'mask');
      m.id = 'az-m-' + tr.id;
      m.setAttribute('maskUnits', 'userSpaceOnUse');
      m.setAttribute('x', VB.x); m.setAttribute('y', VB.y); m.setAttribute('width', VB.w); m.setAttribute('height', VB.h);
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', tr.eje);
      p.setAttribute('pathLength', '1');
      p.setAttribute('stroke-width', tr.ancho);
      p.setAttribute('class', 'az-pincel');
      m.appendChild(p); defs.appendChild(m);
      g.setAttribute('mask', `url(#${m.id})`);
      t += pausas[tr.id] || 0;
      const dur = Math.max(140, tr.largo / vel);
      // opacidad 0 hasta su turno: la punta redonda pintaría un punto suelto (memoria «pen stroke»)
      const a = r.anima(p, [
        { strokeDashoffset: 1, opacity: 0, offset: 0 },
        { strokeDashoffset: 0.995, opacity: 1, offset: 0.02 },
        { strokeDashoffset: 0, opacity: 1, offset: 1 },
      ], { duration: dur, delay: t, easing: 'cubic-bezier(.42,.08,.48,1)', fill: 'both' });
      pintando.push(a); ultimos.push(a);
      t += dur * 0.85;
    }
    Promise.all(ultimos.map((a) => a.finished)).then(() => { if (r.vivo) fin(); }, () => {});
  }

  // ---------- 2. la luz ----------
  const foco = { x: 270, y: 250, ax: 270, ay: 250, ultimo: -1e9 };
  function escuchaLuz() {
    const sigue = (x, y) => {
      const m = lienzo && lienzo.getScreenCTM(); if (!m) return;
      const p = new DOMPoint(x, y).matrixTransform(m.inverse());
      foco.ax = Math.max(-200, Math.min(740, p.x)); foco.ay = Math.max(-160, Math.min(560, p.y));
      foco.ultimo = performance.now();
    };
    r.on(window, 'pointermove', (e) => sigue(e.clientX, e.clientY), { passive: true });
    r.on(window, 'pointerdown', (e) => sigue(e.clientX, e.clientY), { passive: true });
    // con el dedo, mientras baja la página el navegador cancela los punteros: el toque sigue llegando por aquí
    r.on(fijo, 'touchmove', (e) => { const q = e.touches[0]; if (q) sigue(q.clientX, q.clientY); }, { passive: true });
  }
  function mueveLuz(t, apagada) {
    if (t - foco.ultimo > 2600) { // nadie toca: la luz pasa sola, despacio, como el sol por la fachada
      foco.ax = 270 + 330 * Math.sin(t / 3400);
      foco.ay = 255 + 105 * Math.cos(t / 4700);
    }
    foco.x += (foco.ax - foco.x) * 0.085;
    foco.y += (foco.ay - foco.y) * 0.085;
    if (!apagada) luz.pinta(foco.x, foco.y, 230);
  }

  // ---------- 3. el vuelo del azulejo a la casa ----------
  // destino: el logo de la cabecera (fija). Mientras vuela, el logo se esconde y, al llegar, se cambian.
  const logo = document.querySelector('.cab .marca img');
  let reposo = null, destino = null;
  function medir() {
    const f = fijo.getBoundingClientRect(), s = sitio.getBoundingClientRect();
    reposo = { x: s.left - f.left, y: s.top - f.top, w: s.width };
    azulejo.style.width = s.width + 'px';
    const l = logo && logo.getBoundingClientRect();
    // mientras vuela, el escenario está fijado arriba (top 0): el destino se cuenta desde ahí
    destino = l && l.width ? { x: l.left - f.left, y: l.top, w: l.width } : null;
  }

  function encuadre(vw, vh, p) {
    const retrato = vw < 761 || vh > vw * 1.1;
    const zoom = mezcla(1.03, retrato ? 1 : 1.12, suave(0.2, 0.75, p));
    const c = cubrir(FOTO.w, FOTO.h, vw, vh, retrato ? 0.3 : 0.33, retrato ? 0.5 : 0.42, zoom);
    if (!retrato) return c;
    // en vertical la casa no cabe con la foto a pantalla completa: la foto se aleja hasta que la casa
    // ocupa el 94 % del ancho, con su centro al 31 % del alto (debajo, sobre oscuro, el texto final)
    const w = Math.max(vw, (vw * 0.94) / (CASA.x1 - CASA.x0)), h = (w * FOTO.h) / FOTO.w;
    const fin = { w, h, x: vw * 0.03 - CASA.x0 * w, y: vh * 0.31 - ((CASA.y0 + CASA.y1) / 2) * h };
    const k = suave(0.1, 0.46, p);
    return { w: mezcla(c.w, fin.w, k), h: mezcla(c.h, fin.h, k), x: mezcla(c.x, fin.x, k), y: mezcla(c.y, fin.y, k), retrato };
  }

  function fotograma(t) {
    if (!reposo) return;
    const p = progreso(pa);
    const vw = fijo.clientWidth, vh = fijo.clientHeight;
    const e = encuadre(vw, vh, p);
    foto.style.width = e.w.toFixed(1) + 'px'; foto.style.height = e.h.toFixed(1) + 'px';
    foto.style.transform = `translate3d(${e.x.toFixed(1)}px, ${e.y.toFixed(1)}px, 0)`;

    // el azulejo entero (placa, casita y letras) vuela al logo de la cabecera
    const k = suave(0.08, 0.42, p);
    const d = destino || { x: reposo.x, y: reposo.y, w: reposo.w };
    const x = mezcla(reposo.x, d.x, k), y = mezcla(reposo.y, d.y, k);
    // la escala, en proporción (no en línea): el encogido se reparte igual por todo el vuelo
    const s = Math.exp(mezcla(0, Math.log(d.w / reposo.w), k));
    const giro = Math.sin(k * Math.PI) * -3;         // un leve giro de pieza descolgada mientras vuela
    azulejo.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${s.toFixed(4)}) rotate(${giro.toFixed(2)}deg)`;

    const fuera = suave(0.14, 0.32, p);
    sombra.style.opacity = (1 - k).toFixed(3);
    // al llegar, se cambia por el logo de verdad (mismo dibujo, versión para 62 px)
    const llega = destino ? suave(0.4, 0.44, p) : suave(0.3, 0.44, p);
    azulejo.style.opacity = (1 - llega).toFixed(3);
    azulejo.style.visibility = llega > 0.995 ? 'hidden' : '';
    if (logo) logo.style.opacity = llega.toFixed(3);
    velo.style.opacity = mezcla(1, e.retrato ? 0.7 : 0.3, suave(0.14, 0.5, p)).toFixed(3);
    luz.capa.style.opacity = (1 - fuera).toFixed(3);
    // la luz se calcula solo mientras la placa se ve y la pieza está en reposo o casi
    mueveLuz(t, fuera > 0.98 || !luz.capa.classList.contains('encendida'));

    const a0 = suave(0.01, 0.13, p);
    t0.style.opacity = (1 - a0).toFixed(3);
    t0.style.transform = `translateY(${(-a0 * 40).toFixed(1)}px)`;
    t0.style.visibility = a0 > 0.99 ? 'hidden' : '';
    const a1 = suave(0.62, 0.78, p);
    t1.style.opacity = a1.toFixed(3);
    t1.style.transform = `translateY(${((1 - a1) * 30).toFixed(1)}px)`;
  }

  // ---------- la luz especular: mapa de relieve una vez, Blinn-Phong por fotograma ----------
  function crearLuz(cv, placa, casitaG, letrasG) {
    const ctx = cv.getContext('2d');
    let q = 0.5, cada = 1, n = 0, idx = null, NX, NY, NZ, PX, PY, img = null, buf = null, cuenta = 0;
    let ultima = { x: NaN, y: NaN, z: NaN }, ms = [], listoOk;
    const listo = new Promise((ok) => { listoOk = ok; });
    const casitaD = [...casitaG.querySelectorAll('path')].filter((n_) => !/rejilla|brillo|tablas|veta|-luz/.test(n_.getAttribute('class')))
      .map((n_) => n_.getAttribute('d'));
    const vidrioD = casitaG.querySelector('.vidrio').getAttribute('d');
    const letrasD = [...letrasG.querySelectorAll('.forma')].map((n_) => n_.getAttribute('d'));
    const svgDe = (ds, w, h) => 'data:image/svg+xml,' + encodeURIComponent(
      `<svg xmlns="${NS}" width="${w}" height="${h}" viewBox="${VB.x} ${VB.y} ${VB.w} ${VB.h}" preserveAspectRatio="none">` +
      ds.map((d) => `<path d="${d}"/>`).join('') + '</svg>');

    async function alfa(ds, w, h) {
      const im = new Image(); im.src = svgDe(ds, w, h);
      await im.decode();
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h);
      const d = x.getImageData(0, 0, w, h).data, a = new Float32Array(w * h);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] / 255;
      return a;
    }
    // desenfoque de caja separable (tres pasadas ≈ gaussiano). Solo al preparar el mapa, nunca por fotograma.
    function difumina(a, w, h, rad) {
      rad = Math.max(1, Math.round(rad));
      const t = new Float32Array(a.length);
      for (let pasada = 0; pasada < 3; pasada++) {
        for (let y = 0; y < h; y++) {
          let s = 0; const o = y * w;
          for (let x = -rad; x <= rad; x++) s += a[o + Math.min(w - 1, Math.max(0, x))];
          for (let x = 0; x < w; x++) {
            t[o + x] = s / (2 * rad + 1);
            s += a[o + Math.min(w - 1, x + rad + 1)] - a[o + Math.max(0, x - rad)];
          }
        }
        for (let x = 0; x < w; x++) {
          let s = 0;
          for (let y = -rad; y <= rad; y++) s += t[Math.min(h - 1, Math.max(0, y)) * w + x];
          for (let y = 0; y < h; y++) {
            a[y * w + x] = s / (2 * rad + 1);
            s += t[Math.min(h - 1, y + rad + 1) * w + x] - t[Math.max(0, y - rad) * w + x];
          }
        }
      }
      return a;
    }
    // irregularidad del vidriado: ruido de valor suave, fijo (semilla constante)
    function ruido(w, h, celda) {
      const gw = Math.ceil(w / celda) + 2, gh = Math.ceil(h / celda) + 2, g = new Float32Array(gw * gh);
      let s = 1234567;
      for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
      const o = new Float32Array(w * h);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const fx = x / celda, fy = y / celda, ix = fx | 0, iy = fy | 0;
        let u = fx - ix, v = fy - iy; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
        const a = g[iy * gw + ix], b = g[iy * gw + ix + 1], c = g[(iy + 1) * gw + ix], d = g[(iy + 1) * gw + ix + 1];
        o[y * w + x] = a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
      }
      return o;
    }

    let turno = 0;
    async function prepara() {
      const mio = ++turno;
      const css = azulejo.offsetWidth || 400;                     // ancho sin la escala del vuelo
      const w = Math.max(120, Math.round(css * Math.min(devicePixelRatio || 1, 2) * q)), h = Math.round((w * VB.h) / VB.w);
      const u = w / VB.w;                                         // píxeles por unidad
      const [aP, aC, aV, aL] = await Promise.all([alfa([placa.getAttribute('d')], w, h), alfa(casitaD, w, h), alfa([vidrioD], w, h), alfa(letrasD, w, h)]);
      if (mio !== turno || !r.vivo) return;
      const cob = new Float32Array(w * h);
      for (let i = 0; i < cob.length; i++) cob[i] = Math.max(aP[i], aC[i]);
      const bP = difumina(Float32Array.from(aP), w, h, 3.2 * u);
      const bL = difumina(Float32Array.from(aL), w, h, 1.5 * u);
      const bC = difumina(Float32Array.from(aC), w, h, 1.1 * u);
      const bV = difumina(Float32Array.from(aV), w, h, 0.7 * u);
      const rr = ruido(w, h, 16 * u);
      const H = new Float32Array(w * h);  // alturas en unidades del dibujo
      for (let i = 0; i < H.length; i++) {
        const bisel = bP[i] * bP[i] * (3 - 2 * bP[i]);
        H[i] = 3.2 * bisel + 2.3 * bL[i] + 1.4 * bC[i] - 0.9 * bV[i] + 0.55 * rr[i] * aP[i];
      }
      const lista = [];
      for (let i = 0; i < H.length; i++) if (cob[i] > 0.02) lista.push(i);
      n = lista.length; idx = Uint32Array.from(lista);
      NX = new Float32Array(n); NY = new Float32Array(n); NZ = new Float32Array(n); PX = new Float32Array(n); PY = new Float32Array(n);
      const COB = new Float32Array(n);
      for (let k = 0; k < n; k++) {
        const i = idx[k], x = i % w, y = (i / w) | 0;
        const hx = (H[i + (x < w - 1 ? 1 : 0)] - H[i - (x > 0 ? 1 : 0)]) * u / 2;
        const hy = (H[i + (y < h - 1 ? w : 0)] - H[i - (y > 0 ? w : 0)]) * u / 2;
        const l = 1 / Math.hypot(hx, hy, 1);
        NX[k] = -hx * l; NY[k] = -hy * l; NZ[k] = l;
        PX[k] = VB.x + (x + 0.5) / u; PY[k] = VB.y + (y + 0.5) / u;
        COB[k] = cob[i];
      }
      cv.width = w; cv.height = h;
      img = ctx.createImageData(w, h); buf = new Uint32Array(img.data.buffer);
      cobertura = COB;
      ultima = { x: NaN, y: NaN, z: NaN };
      listoOk();
    }
    let cobertura = null;

    // color del brillo: blanco cálido de horno, no blanco de plástico
    const BR = 255, BG = 244, BB = 222;
    function pinta(lx, ly, lz) {
      if (!idx) return;
      if (Math.abs(lx - ultima.x) < 0.4 && Math.abs(ly - ultima.y) < 0.4 && lz === ultima.z) return;
      if (cada > 1 && (cuenta++ % cada)) return;
      const t0_ = performance.now();
      ultima = { x: lx, y: ly, z: lz };
      for (let k = 0; k < n; k++) {
        const nx = NX[k], ny = NY[k], nz = NZ[k];
        const Lx = lx - PX[k], Ly = ly - PY[k];
        const il = 1 / Math.sqrt(Lx * Lx + Ly * Ly + lz * lz);
        const ux = Lx * il, uy = Ly * il, uz = lz * il;
        // semivector con la vista de frente (0,0,1)
        const hz = uz + 1, ih = 1 / Math.sqrt(ux * ux + uy * uy + hz * hz);
        let c = (nx * ux + ny * uy + nz * hz) * ih;
        if (c < 0) c = 0;
        const c2 = c * c, c4 = c2 * c2, c8 = c4 * c4, c16 = c8 * c8, c32 = c16 * c16, c64 = c32 * c32;
        // vidriado: un brillo cerrado (^96) y un lustre ancho muy suave (^12)
        let s = 0.85 * c64 * c32 + 0.07 * c8 * c4;
        // sombra de pendiente: lo que mira lejos de la luz se oscurece un poco (el flanco del lomo, el bisel)
        const ndl = nx * ux + ny * uy + nz * uz;
        let d = (uz - ndl) * 0.7;
        if (d < 0) d = 0;
        const cb = cobertura[k];
        s *= cb; d *= cb;
        let a = s + d; if (a > 1) a = 1;
        if (a < 0.004) { buf[idx[k]] = 0; continue; }
        const f = s / (s + d);
        buf[idx[k]] = ((a * 255) << 24) | ((BB * f) << 16) | ((BG * f) << 8) | (BR * f);
      }
      ctx.putImageData(img, 0, 0);
      // presupuesto: si un cálculo pasa de 8 ms (ENCARGO), se baja la resolución; en el mínimo, se calcula un fotograma de cada dos
      ms.push(performance.now() - t0_);
      if (ms.length >= 24) {
        const media = ms.reduce((x, y) => x + y, 0) / ms.length; ms = [];
        pa.dataset.luzMs = media.toFixed(2); pa.dataset.luzPx = n; pa.dataset.luzCada = cada;
        if (media > 8) { if (q > 0.26) { q *= 0.75; prepara(); } else cada = 2; }
      }
    }
    prepara();
    return { capa: cv, listo, pinta, rehaz: () => prepara(), estado: () => ({ q, cada, n }) };
  }

  return () => {
    corte.abort();
    r.liberar();
    if (logo) logo.style.opacity = '';
    raiz.classList.remove('a-lista');
  };
}
