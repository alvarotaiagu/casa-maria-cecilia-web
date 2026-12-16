/* ------------------------------------------------------------------
   Plan B 2D (sin WebGL, con ahorro de datos, con ?sin-3d, o mientras
   carga el 3D, de póster): el mapa de los bosques dibujado en plano.
   La misma caja que el 3D (de Vega de Rengos a toda Muniellos), cada
   bosque con su especie (Mapa Forestal) y el color de hoy (bosques.js),
   el relieve sombreado con luz del noroeste (la de los mapas), el límite
   de la Reserva de Muniellos, la casa, los pueblos y hacia dónde está
   ahora el sol. Sin Three.js: un canvas para el color y un SVG encima.

   También guarda la tesela de cada punto (consultar), así el 3D
   pregunta aquí qué bosque hay donde se toca.
   ------------------------------------------------------------------ */
import { CLASES, colorEn, descodificar, manchas } from './bosques.js?v=1';
import { sol, luna, instante, ahora, diaDelAno, diaDe, rumbo } from './sol.js?v=1';

const NS = 'http://www.w3.org/2000/svg';
const ESC = 2;                                  // el lienzo va a la mitad de la rejilla de bosques (20 m por píxel)
const PRADO = [.6, .66, .46];
const TROZO = 12;                               // ms de trabajo seguido como mucho (móvil lento ×4 ≈ 50 ms)
const pausa = () => (globalThis.scheduler?.yield ? scheduler.yield() : new Promise(ok => setTimeout(ok, 0)));

// la imagen se descodifica fuera del hilo principal (decode) antes de dibujarla
const cargarImagen = async url => { const i = new Image(); i.src = url; await i.decode(); return i; };
// a w × h; «exacto» = vecino más cercano (la de bosques lleva datos empaquetados, no se puede mezclar)
const pixeles = (img, w, h, exacto) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d', { willReadFrequently: true });
  if (exacto) x.imageSmoothingEnabled = false;
  x.drawImage(img, 0, 0, w, h);
  return x.getImageData(0, 0, w, h).data;
};

export function iniciarPlanB({ caja, version, base = 'img/valle/', alListo }) {
  const v = '?v=' + version;
  const el = document.createElement('div');
  el.className = 'valle-planb';
  caja.prepend(el);
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('focusable', 'false');
  svg.setAttribute('aria-hidden', 'true');
  el.appendChild(svg);
  let meta = null, bos = null, som = null, alt = null, W = 0, H = 0, dia = null, destaca = null, donde = null, listo = false;
  const lienzo = document.createElement('canvas');
  let imagen = null, gMarcas = null, gSol = null, marcado = null;

  const prom = (async () => {
    meta = await fetch(base + 'terreno.json' + v).then(r => r.json());
    const B = meta.bosques;
    const [ib, is, ab] = await Promise.all([
      cargarImagen(base + B.archivo + v), cargarImagen(base + meta.sombreado.archivo + v),
      fetch(base + `alt-caja-${meta.mallas.caja.n[1][0]}x${meta.mallas.caja.n[1][1]}.bin` + v).then(r => r.arrayBuffer()),
    ]);
    W = Math.round(B.w / ESC); H = Math.round(B.h / ESC);
    await pausa();
    bos = pixeles(ib, W, H, true);                 // a 20 m: para pintar y para consultar sobra
    await pausa();
    som = pixeles(is, W, H);
    alt = { a: new Uint16Array(ab), nx: meta.mallas.caja.n[1][0], nz: meta.mallas.caja.n[1][1] };
    lienzo.width = W; lienzo.height = H;
    await prepararFijo();
    montarSvg();
    listo = true;
    await pintar();
    alListo && alListo(api);
  })().catch(e => { console.warn('Plan B del valle sin datos', e); el.classList.add('sin-datos'); });

  // ---------- coordenadas ----------
  const aPx = (x, z) => [(x - meta.bosques.x0) / (meta.bosques.x1 - meta.bosques.x0) * W, (z - meta.bosques.z0) / (meta.bosques.z1 - meta.bosques.z0) * H];
  const dePx = (i, j) => [meta.bosques.x0 + i / W * (meta.bosques.x1 - meta.bosques.x0), meta.bosques.z0 + j / H * (meta.bosques.z1 - meta.bosques.z0)];
  function cota(x, z) {
    const m = meta.mallas.caja, fx = Math.min(alt.nx - 1.001, Math.max(0, (x - m.x0) / (m.x1 - m.x0) * (alt.nx - 1)));
    const fz = Math.min(alt.nz - 1.001, Math.max(0, (z - m.z0) / (m.z1 - m.z0) * (alt.nz - 1)));
    const i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, p = (ii, jj) => alt.a[jj * alt.nx + ii] / 10 - 100;
    return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
  }
  /** la tesela del Mapa Forestal en un punto (x, z del mundo), o null fuera de la caja */
  function consultar(x, z) {
    if (!bos) return null;
    const B = meta.bosques, i = Math.floor((x - B.x0) / (B.paso * ESC)), j = Math.floor((z - B.z0) / (B.paso * ESC));
    if (i < 0 || j < 0 || i >= W || j >= H) return null;
    const o = (j * W + i) * 4;
    return { ...descodificar(bos[o], bos[o + 1], bos[o + 2]), cota: Math.round(cota(x, z)) };
  }

  // ---------- lo que no cambia con el día: especie de cada píxel, copa, cota y sombra (una vez, a trozos) ----------
  let fCls = null, fCopa = null, fBanda = null, fSom = null;
  async function prepararFijo() {
    const n = W * H;
    fCls = new Uint8Array(n); fCopa = new Float32Array(n); fBanda = new Uint8Array(n); fSom = new Float32Array(n);
    let t = performance.now();
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const q = j * W + i, o = q * 4;
        const td = descodificar(bos[o], bos[o + 1], bos[o + 2]);
        const [wx, wz] = dePx(i + .5, j + .5);
        const c = manchas(wx, wz) < td.o1 ? td.c1 : td.c2;
        fCls[q] = c;
        fCopa[q] = c >= 2 ? Math.min(1, td.fcc * 1.05 + .05) : c === 1 ? .72 : 0;
        fBanda[q] = Math.max(0, Math.min(17, Math.round((cota(wx, wz) - 300) / 100)));
        fSom[q] = (.38 + .82 * som[o] / 255) * 255;
      }
      if (performance.now() - t > TROZO) { await pausa(); t = performance.now(); }
    }
  }

  // ---------- el color del día: tabla clase × cota y una pasada por píxel, a trozos ----------
  let vuelta = 0, url = null;
  async function pintar() {
    if (!listo) return;
    const mia = ++vuelta;
    const a = ahora();
    const d = dia != null ? dia : diaDelAno(a.dia);
    // tabla del día: clase × cota (cada 100 m de 300 a 2.000)
    const tabla = CLASES.map(c => Array.from({ length: 18 }, (_, k) => colorEn(c, d, 300 + k * 100)));
    const iDest = destaca ? CLASES.indexOf(destaca) : -1;
    const x = lienzo.getContext('2d'), img = x.createImageData(W, H), px = img.data;
    let t = performance.now();
    for (let j = 0; j < H; j++) {
      for (let i = 0; i < W; i++) {
        const q = j * W + i, c = fCls[q], k = fBanda[q], copa = fCopa[q];
        const tinte = tabla[0][k], bc = tabla[c][k];
        const p0 = PRADO[0] * tinte[0], p1 = PRADO[1] * tinte[1], p2 = PRADO[2] * tinte[2];
        let r = p0 + (bc[0] - p0) * copa, g = p1 + (bc[1] - p1) * copa, b = p2 + (bc[2] - p2) * copa;
        if (iDest >= 0) {
          if (c === iDest && copa > .3) { r = r * 1.18 + .02; g = g * 1.18 + .02; b = b * 1.18 + .02; }
          else { const l = (r + g + b) / 3; r = (l + (r - l) * .2) * .55; g = (l + (g - l) * .2) * .55; b = (l + (b - l) * .2) * .55; }
        }
        const s = fSom[q], o = q * 4;
        px[o] = Math.min(255, r * s); px[o + 1] = Math.min(255, g * s); px[o + 2] = Math.min(255, b * s); px[o + 3] = 255;
      }
      if (performance.now() - t > TROZO) { await pausa(); if (mia !== vuelta) return; t = performance.now(); }
    }
    x.putImageData(img, 0, 0);
    // a JPEG sin parar la página (toBlob codifica aparte)
    const blob = await new Promise(ok => lienzo.toBlob(ok, 'image/jpeg', .86));
    if (mia !== vuelta || !blob) return;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(blob);
    imagen.setAttribute('href', url);
    el.dataset.pintado = String(mia);
    pintarSol();
  }

  // ---------- el SVG: mapa, límite, casa, pueblos, marcas ----------
  function nodo(tag, at = {}, padre = svg) { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); padre.appendChild(n); return n; }
  function montarSvg() {
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    imagen = nodo('image', { x: 0, y: 0, width: W, height: H, preserveAspectRatio: 'none' });
    const d = meta.muniellos.limite.map(an => 'M' + an.map(([x, z]) => aPx(x, z).map(n => n.toFixed(1)).join(',')).join('L') + 'Z').join('');
    nodo('path', { d, class: 'pb-limite' });
    const [mx, mz] = aPx(...meta.muniellos.centro);
    const tm = nodo('text', { x: mx, y: mz, class: 'pb-reserva' }); tm.textContent = 'Reserva de Muniellos';
    const g = nodo('g', { class: 'pb-sitios' });
    for (const s of meta.sitios) {
      if (s.tipo === 'reserva' || s.tipo === 'sierra') continue;
      const [x, y] = aPx(...s.xz);
      const gs = nodo('g', { class: 'pb-sitio', 'data-nombre': s.nombre, 'data-tipo': s.tipo }, g);
      nodo('circle', { cx: x, cy: y, r: 2.6 }, gs);
      const t = nodo('text', { x: x + 5, y: y + 3.5 }, gs); t.textContent = s.nombre;
    }
    gSol = nodo('g', { class: 'pb-sol' });
    const [cx, cy] = aPx(0, 0);
    const gc = nodo('g', { class: 'pb-casa' });
    nodo('circle', { cx, cy, r: 5.5 }, gc);
    const tc = nodo('text', { x: cx - 8, y: cy - 9, 'text-anchor': 'end' }, gc); tc.textContent = 'Casa María Cecilia';
    gMarcas = nodo('g', { class: 'pb-marcas' });
    encuadrar();
  }
  function pintarSol() {
    if (!gSol) return;
    const a = ahora(), d = dia != null ? diaDe(a.dia.y, dia) : a.dia, f = instante(d, a.min);
    const so = sol(f), lu = luna(f);
    const [cx, cy] = aPx(0, 0);
    gSol.innerHTML = '';
    const astro = so.alt > -1 ? { az: so.az, alt: so.alt, n: 'sol' } : lu.alt > 0 ? { az: lu.az, alt: lu.alt, n: 'luna' } : null;
    el.dataset.cielo = astro ? astro.n : 'noche';
    if (!astro) return;
    const ag = (astro.az - meta.origen.convergencia) * Math.PI / 180, L = 70;
    nodo('line', { x1: cx, y1: cy, x2: cx + Math.sin(ag) * L, y2: cy - Math.cos(ag) * L, class: 'pb-rayo-' + astro.n }, gSol);
    nodo('circle', { cx: cx + Math.sin(ag) * (L + 8), cy: cy - Math.cos(ag) * (L + 8), r: astro.n === 'sol' ? 7 : 5.5, class: 'pb-astro-' + astro.n }, gSol);
    gSol.dataset.texto = `${astro.n === 'sol' ? 'El sol' : 'La luna'} está ahora al ${rumbo(astro.az)}, a ${Math.round(astro.alt)}° sobre el horizonte`;
  }
  /** el recorte que llena la caja sin deformar, centrado entre la casa y Muniellos */
  function encuadrar() {
    if (!W) return;
    const r = caja.getBoundingClientRect(), asp = (r.width || 16) / (r.height || 9);
    let vw = W, vh = W / asp;
    if (vh > H) { vh = H; vw = H * asp; }
    const [cx] = aPx(-2600, 0);
    const x0 = Math.max(0, Math.min(W - vw, cx - vw / 2)), y0 = (H - vh) / 2;
    svg.setAttribute('viewBox', `${x0.toFixed(1)} ${y0.toFixed(1)} ${vw.toFixed(1)} ${vh.toFixed(1)}`);
    // letra a tamaño de pantalla: unidades del viewBox por píxel
    const u = vw / Math.max(1, r.width);
    el.style.setProperty('--pb-u', u.toFixed(4));
    ajustarRotulos(x0, y0, vw, vh, u);
  }
  /** que ningún rótulo se corte en el borde ni pise otro: se da la vuelta o se calla (el punto se queda) */
  function ajustarRotulos(x0, y0, vw, vh, u) {
    if (!r0()) return;
    const m = 4 * u, x1 = x0 + vw, y1 = y0 + vh;
    const choca = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
    const fuera = b => b.x < x0 + m || b.x + b.width > x1 - m || b.y < y0 + m || b.y + b.height > y1 - m;
    const casa = svg.querySelector('.pb-casa text');
    const puestas = casa ? [casa.getBBox()] : [];
    // la reserva: dentro del recorte aunque su centro quede al borde
    const tm = svg.querySelector('.pb-reserva');
    if (tm) {
      tm.setAttribute('x', tm.dataset.x || (tm.dataset.x = tm.getAttribute('x')));
      const bm = tm.getBBox(), dx = Math.max(0, x0 + m - bm.x) - Math.max(0, bm.x + bm.width - (x1 - m));
      if (dx) tm.setAttribute('x', (+tm.dataset.x + dx).toFixed(1));
      puestas.push(tm.getBBox());
    }
    const sitios = [...svg.querySelectorAll('.pb-sitio')].sort((a, b) => b.classList.contains('marcado') - a.classList.contains('marcado'));
    for (const g of sitios) {
      const c = g.querySelector('circle'), t = g.querySelector('text');
      const cx = +c.getAttribute('cx'), cy = +c.getAttribute('cy');
      t.removeAttribute('visibility');
      t.setAttribute('x', (cx + 6 * u).toFixed(1)); t.setAttribute('y', (cy + 4 * u).toFixed(1)); t.setAttribute('text-anchor', 'start');
      let b = t.getBBox();
      if (fuera(b) || puestas.some(p => choca(p, b))) {
        t.setAttribute('x', (cx - 6 * u).toFixed(1)); t.setAttribute('text-anchor', 'end'); b = t.getBBox();
      }
      if (!g.classList.contains('marcado') && (fuera(b) || puestas.some(p => choca(p, b)))) { t.setAttribute('visibility', 'hidden'); continue; }
      puestas.push(b);
    }
  }
  const r0 = () => svg.isConnected && svg.getBoundingClientRect().width > 0;
  new ResizeObserver(encuadrar).observe(caja);

  svg.addEventListener('click', e => {
    if (!listo || !api.alToque) return;
    const m = svg.getScreenCTM(); if (!m) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse());
    const [x, z] = dePx(p.x, p.y);
    api.alToque({ x, z });
  });
  setInterval(() => { if (!document.hidden && listo) pintarSol(); }, 60000);

  const api = {
    el, consultar, listo: () => listo, prom,
    get meta() { return meta; },
    alToque: null,
    ponerDia(n) { dia = n; pintar(); },
    destacar(clase, dd) {
      destaca = clase || null; donde = dd || null;
      pintar();
      if (!gMarcas) return;
      gMarcas.innerHTML = '';
      if (destaca && donde) {
        for (const [k, txt] of [['cerca', 'La más cerca'], ['mayor', 'La mayor']]) {
          const p = donde[k]; if (!p || (k === 'mayor' && p.x === donde.cerca.x && p.z === donde.cerca.z)) continue;
          const [x, y] = aPx(p.x, p.z);
          const g = nodo('g', { class: 'pb-marca' }, gMarcas);
          nodo('circle', { cx: x, cy: y, r: 9 }, g);
          const t = nodo('text', { x, y: y - 14, 'text-anchor': 'middle' }, g); t.textContent = txt;
        }
      }
    },
    /** marca un sitio por su nombre (si está en el mapa); devuelve si estaba */
    verSitio(nombre) {
      if (marcado) marcado.classList.remove('marcado');
      marcado = svg.querySelector(`.pb-sitio[data-nombre="${CSS.escape(nombre)}"]`);
      if (marcado) marcado.classList.add('marcado');
      encuadrar();
      return !!marcado;
    },
    get textoSol() { return gSol ? gSol.dataset.texto || '' : ''; },
  };
  return api;
}
