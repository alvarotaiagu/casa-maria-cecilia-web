/* ------------------------------------------------------------------
   Casa María Cecilia · main.js (agente Web)
   La página: datos de config.js, cabecera y menú, la portada elegida
   (A o B, cada una con montar(seccion) → desmontar()), cookies,
   Mando de la reunión: solo con ?revision (la elección vive en la URL). solo-mando
   galería por estancias y visor por NOMBRE (window.CECILIA.abrirFoto),
   la fecha del permiso de Muniellos (lleva al simulador), distancias
   (data/distancias.json, del agente Valle), mapa bajo clic y apariciones.
   Scroll nativo, sin GSAP ni Lenis. Con movimiento reducido se apaga el
   movimiento, no el contenido.
   Contrato con Azulejo y Valle: eventos cecilia:densidad, cecilia:portada y
   cecilia:sin-3d; window.CECILIA_CONFIG; window.CECILIA (abrirFoto, irA).
   ------------------------------------------------------------------ */
import { inventario } from './portada-comun.js';

const raiz = document.documentElement;
const C = window.CECILIA_CONFIG || {};
const CECILIA = (window.CECILIA = window.CECILIA || {});
const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const guardar = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* sin almacenamiento */ } };
const leer = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const json = url => fetch(url, { cache: 'no-cache' }).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
const miles = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const decimal = n => String(n).replace('.', ',');
const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');

/* ---------- 1. los datos (config.js manda) ---------- */
const derivados = { notaTexto: C.notaGoogle != null ? decimal(C.notaGoogle) : null };
$$('[data-dato]').forEach(el => { const v = derivados[el.dataset.dato] ?? C[el.dataset.dato]; if (v != null && typeof v !== 'object') el.textContent = v; });
$$('[data-dato-href]').forEach(el => { const v = C[el.dataset.datoHref]; if (v != null) el.href = (el.dataset.prefijo || '') + v; });

/* ---------- 2. cabecera: sólida en cuanto la portada se va ---------- */
const cab = $('#cab');
new IntersectionObserver(es => {
  const e = es[es.length - 1];
  cab.classList.toggle('solida', !e.isIntersecting && e.boundingClientRect.top < cab.offsetHeight);
}, { rootMargin: '-72px 0px 0px 0px' }).observe($('#fin-portada'));

/* ---------- 3. menú móvil ---------- */
const menu = $('#menu'), botonMenu = $('#menu-boton');
function cerrarMenu() { menu.classList.remove('abierto'); botonMenu.setAttribute('aria-expanded', 'false'); raiz.classList.remove('menu-abierto'); }
botonMenu.addEventListener('click', () => {
  const abrir = !menu.classList.contains('abierto');
  menu.classList.toggle('abierto', abrir);
  raiz.classList.toggle('menu-abierto', abrir);
  botonMenu.setAttribute('aria-expanded', String(abrir));
});
addEventListener('keydown', e => { if (e.key === 'Escape' && menu.classList.contains('abierto')) { cerrarMenu(); botonMenu.focus(); } });
/** lleva a una sección por su id ('reservar', 'muniellos'…) */
function irA(id) {
  const t = document.getElementById(String(id).replace(/^#/, ''));
  if (!t) return false;
  cerrarMenu();
  t.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
  history.replaceState(null, '', location.search + '#' + t.id);
  return true;
}
CECILIA.irA = irA;
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]');
  if (!a || a.closest('.estancias-indice')) return;
  const id = a.getAttribute('href').slice(1);
  if (id && document.getElementById(id)) { e.preventDefault(); irA(id); }
});

/* ---------- 4. la portada: solo se carga la elegida (su CSS y su JS) ---------- */
const seccion = $('#portada');
const PORTADAS = {
  a: () => import('./portada-a.js'), // solo-portada-a
  b: () => import('./portada-b.js'), // solo-portada-b
};
let desmontarPortada = null;
const cssListo = l => new Promise(ok => {
  if (l.sheet && l.sheet.href && l.sheet.href.endsWith(l.getAttribute('href'))) return ok();
  const fin = () => ok();
  l.addEventListener('load', fin, { once: true }); l.addEventListener('error', fin, { once: true }); setTimeout(fin, 4000);
});
async function montarPortada(n) {
  const mod = await PORTADAS[n]();
  const l = $('#css-portada'); if (l) await cssListo(l);
  if (mod.HTML && !seccion.querySelector(`.portada-${n}`)) seccion.innerHTML = mod.HTML;
  desmontarPortada = mod.montar(seccion) || null;
  raiz.dataset.portada = n;
  dispatchEvent(new CustomEvent('cecilia:portada', { detail: { portada: n } }));
}
CECILIA.portadas = { inventario, actual: () => raiz.dataset.portada };

// MANDO DE PORTADA (no viaja al cliente: lo quita scripts/quitar-portada.mjs)
const htmlA = seccion.querySelector('.portada-a') ? seccion.innerHTML : '';
let turno = 0;
async function cambiarPortada(n) {
  if (n === raiz.dataset.portada || !PORTADAS[n]) return;
  const mio = ++turno;
  if (desmontarPortada) { desmontarPortada(); desmontarPortada = null; }
  const l = $('#css-portada');
  await new Promise(ok => {
    const fin = () => ok();
    l.addEventListener('load', fin, { once: true }); l.addEventListener('error', fin, { once: true }); setTimeout(fin, 4000);
    l.href = `css/portada-${n}.css`;
  });
  if (mio !== turno) return;
  seccion.innerHTML = n === 'a' ? htmlA : '';
  if (scrollY < seccion.offsetHeight + innerHeight) scrollTo(0, 0);
  await montarPortada(n);
  ponerEnUrl('portada', n === 'b' ? 'b' : null);
  marcarMando();
}
CECILIA.cambiarPortada = cambiarPortada;
$$('[data-portada]').forEach(b => b.addEventListener('click', () => cambiarPortada(b.dataset.portada)));
// /MANDO DE PORTADA
montarPortada(PORTADAS[raiz.dataset.portada] ? raiz.dataset.portada : Object.keys(PORTADAS)[0]);

/* ---------- 5. MANDO DE MAQUETA (no viaja al cliente: lo quita scripts/quitar-mando.mjs) ---------- */
function ponerEnUrl(clave, valor) {
  const q = new URLSearchParams(location.search);
  if (valor) q.set(clave, valor); else q.delete(clave);
  history.replaceState(null, '', '?' + q.toString().replace(/=(?=&|$)/g, '') + location.hash);
}
function marcarMando() {
  $$('#mando [data-portada]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.portada === raiz.dataset.portada)));
  const d = raiz.classList.contains('sobria') ? 'sobria' : 'ceramica';
  $$('#mando [data-densidad]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.densidad === d)));
}
function cambiarDensidad(d) {
  raiz.classList.toggle('sobria', d === 'sobria');
  ponerEnUrl('version', d === 'sobria' ? 'sobria' : null);
  marcarMando();
  dispatchEvent(new CustomEvent('cecilia:densidad', { detail: { densidad: d } }));
}
CECILIA.cambiarDensidad = cambiarDensidad;
if (raiz.classList.contains('revision')) {
  $('#mando').hidden = false;
  $$('#mando [data-densidad]').forEach(b => b.addEventListener('click', () => cambiarDensidad(b.dataset.densidad)));
  marcarMando();
}
/* /MANDO DE MAQUETA */

/* ---------- 6. cookies (lo único que se guarda: que has visto el aviso) ---------- */
const avisoC = $('#cookies');
if (!leer('cecilia-cookies-vistas')) { avisoC.hidden = false; raiz.classList.add('cookies-abiertas'); }
$('#cookies-ok').addEventListener('click', () => { avisoC.hidden = true; raiz.classList.remove('cookies-abiertas'); guardar('cecilia-cookies-vistas', '1'); });

/* ---------- 7. galería: el índice marca la estancia que se ve ---------- */
const enlacesE = $$('[data-estancia]');
const indice = $('.estancias-indice');
const verEst = new IntersectionObserver(es => es.forEach(e => {
  if (!e.isIntersecting) return;
  enlacesE.forEach(a => { const si = a.dataset.estancia === e.target.id; a.classList.toggle('es-actual', si); if (si) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); });
  const activo = enlacesE.find(a => a.dataset.estancia === e.target.id);
  if (activo && indice && indice.scrollWidth > indice.clientWidth) indice.scrollTo({ left: activo.offsetLeft - 16, behavior: reducido ? 'auto' : 'smooth' });
}), { rootMargin: '-40% 0px -55% 0px' });
$$('.estancia').forEach(a => verEst.observe(a));
enlacesE.forEach(a => a.addEventListener('click', e => {
  e.preventDefault();
  document.getElementById(a.dataset.estancia)?.scrollIntoView({ behavior: reducido ? 'auto' : 'smooth' });
}));
// el índice desborda en el móvil: solo entonces es enfocable (PLIEGO §5)
function indiceEnfocable() {
  if (!indice) return;
  const desborda = indice.scrollWidth > indice.clientWidth + 2;
  if (desborda) { indice.tabIndex = 0; indice.setAttribute('role', 'group'); } else { indice.removeAttribute('tabindex'); indice.removeAttribute('role'); }
}
indiceEnfocable();
if (indice) new ResizeObserver(indiceEnfocable).observe(indice);

/* ---------- 8. visor: abre por NOMBRE; la serie es la de la galería, en el mismo orden ---------- */
const visor = $('#visor'), vImg = $('#visor-img'), vPie = $('#visor-pie'), vCuenta = $('#visor-cuenta');
const serie = $$('[data-foto]').map(b => {
  const img = b.querySelector('img');
  const fuentes = (img.getAttribute('srcset') || '').split(',').map(s => s.trim().split(/\s+/)[0]).filter(Boolean);
  return { nombre: b.dataset.foto, alt: img.alt, peque: fuentes[0] || img.src, grande: fuentes[fuentes.length - 1] || img.src, w: +img.getAttribute('width'), h: +img.getAttribute('height'), boton: b };
});
let vi = 0, origen = null;
function mostrar(i) {
  vi = (i + serie.length) % serie.length;
  const f = serie[vi];
  vImg.width = f.w; vImg.height = f.h;
  vImg.alt = f.alt; vImg.dataset.nombre = f.nombre;
  // primero la pequeña (ya en caché) y la grande al cargar: en el móvil no se queda la anterior a la vista
  vImg.src = f.peque;
  if (f.grande !== f.peque) { const pre = new Image(); pre.onload = () => { if (vImg.dataset.nombre === f.nombre) vImg.src = pre.src; }; pre.src = f.grande; }
  vPie.textContent = f.alt;
  vCuenta.textContent = `${vi + 1} de ${serie.length}`;
}
const llano = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/^e-/, '').replace(/ /g, '-');
const ALIAS = { dormitorio: 'dormitorio', habitacion: 'dormitorio', habitaciones: 'dormitorio', dormitorios: 'dormitorio', cuarto: 'dormitorio', bano: 'bano', aseo: 'bano', comedor: 'galeria', jardin: 'fuera', exterior: 'fuera', azulejo: 'fuera' };
/** abre el visor en la foto `nombre` ('dormitorio-3') o en la primera de una estancia ('salon', 'baño', 'galería'…) */
function abrirFoto(nombre, desde) {
  const n = llano(nombre);
  let i = serie.findIndex(f => f.nombre === n);
  if (i < 0) { const est = ALIAS[n] || n; i = serie.findIndex(f => f.nombre.startsWith(est + '-')); }
  if (i < 0) return false;
  origen = desde instanceof Element ? desde : document.activeElement || null;
  mostrar(i);
  if (!visor.open) visor.showModal();
  $('#visor-cerrar').focus();
  return true;
}
CECILIA.abrirFoto = abrirFoto;
serie.forEach(f => f.boton.addEventListener('click', () => abrirFoto(f.nombre, f.boton)));
$('#visor-ant').addEventListener('click', () => mostrar(vi - 1));
$('#visor-sig').addEventListener('click', () => mostrar(vi + 1));
$('#visor-cerrar').addEventListener('click', () => visor.close());
visor.addEventListener('close', () => { if (origen && origen.focus) origen.focus(); });
visor.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') mostrar(vi - 1); if (e.key === 'ArrowRight') mostrar(vi + 1); });
visor.addEventListener('click', e => { if (e.target === visor) visor.close(); });
let x0 = null;
visor.addEventListener('pointerdown', e => { x0 = e.clientX; });
visor.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 60 && e.pointerType !== 'mouse') mostrar(vi + (e.clientX < x0 ? 1 : -1)); x0 = null; });

/* ---------- 9. Muniellos: con el día del permiso, cuándo confirmarlo y qué noches dormir aquí ---------- */
{
  const dos = n => String(n).padStart(2, '0');
  const clave = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const fecha = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const suma = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
  const fLarga = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const fCorta = new Intl.DateTimeFormat('es-ES', { day: 'numeric', month: 'long' });
  const hoy = clave(new Date());
  const form = $('#mun-fecha'), dia = $('#mun-dia'), salida = $('#mun-salida'), ver = $('#mun-ver');
  dia.min = suma(hoy, 1);
  dia.max = `${new Date().getFullYear() + 1}-12-31`;
  // cerrado: 1 y 6 de enero; 24, 25 y 31 de diciembre; martes de enero, febrero, marzo, noviembre y diciembre
  const cerrado = k => { const d = fecha(k), m = d.getMonth() + 1, dd = d.getDate();
    return (m === 1 && (dd === 1 || dd === 6)) || (m === 12 && [24, 25, 31].includes(dd)) || (d.getDay() === 2 && [1, 2, 3, 11, 12].includes(m)); };
  function contar() {
    const k = dia.value;
    if (!k || k <= hoy) { ver.disabled = true; salida.innerHTML = '<p>Pon el día y te decimos cuándo confirmarlo y qué noches dormir aquí.</p>'; return; }
    const desde = suma(k, -23), hasta = suma(k, -15);
    const partes = [];
    if (cerrado(k)) partes.push(`<p class="mun-aviso">Ese día la reserva está cerrada. Elige otro.</p>`);
    if (hasta < hoy) partes.push(`<p class="mun-aviso">El plazo para confirmarlo (hasta el ${fCorta.format(fecha(hasta))}) ya ha pasado.</p>`);
    else partes.push(`<p>Confírmalo <b>entre el ${fCorta.format(fecha(desde))} y el ${fCorta.format(fecha(hasta))}</b>.</p>`);
    partes.push(`<p>Duerme aquí la víspera: llegada el <b>${fLarga.format(fecha(suma(k, -1)))}</b> y salida el ${fLarga.format(fecha(suma(k, 1)))}, dos noches.</p>`);
    salida.innerHTML = partes.join('');
    ver.disabled = cerrado(k);
  }
  dia.addEventListener('input', contar);
  dia.addEventListener('change', contar);
  form.addEventListener('submit', e => {
    e.preventDefault();
    const k = dia.value; if (!k || cerrado(k)) return;
    if (CECILIA.reserva && CECILIA.reserva.fijar) CECILIA.reserva.fijar(suma(k, -1), suma(k, 1));
    irA('reservar');
  });
  contar();
}

/* ---------- 10. alrededor: data/distancias.json (OSRM, del agente Valle) ---------- */
const GRUPOS = [['naturaleza', 'Naturaleza'], ['pueblo', 'Pueblos'], ['aeropuerto', 'Aeropuerto']];
const RESPALDO = {
  naturaleza: ['Muniellos', 'Puerto de Leitariegos', 'Bosque de Hermo'],
  pueblo: ['Cangas del Narcea', 'Corias', 'Degaña', 'Ibias', 'Oviedo'],
  aeropuerto: ['Aeropuerto de Asturias'],
};
const minutos = m => m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h${Math.round(m % 60) ? ' ' + Math.round(m % 60) : ''}`;
let datosCerca = null, sitioActual = null;
function pintarCerca(d) {
  const sitios = (d && d.sitios) || [];
  const caja = $('#alr-sitios');
  caja.innerHTML = GRUPOS.map(([tipo, nombre]) => {
    let lista = sitios.filter(s => s.tipo === tipo).sort((a, b) => (a.minutos ?? 1e9) - (b.minutos ?? 1e9));
    if (!lista.length) lista = (RESPALDO[tipo] || []).map(n => ({ nombre: n }));
    if (!lista.length) return '';
    return `<div class="alr-grupo"><h3>${nombre}</h3><div>${lista.map(s => `<button class="alr-sitio" type="button" aria-pressed="false" data-sitio="${esc(s.nombre)}">${esc(s.nombre)}</button>`).join('')}</div></div>`;
  }).join('');
  const todos = sitios.length ? sitios : Object.values(RESPALDO).flat().map(n => ({ nombre: n }));
  $$('.alr-sitio', caja).forEach(b => b.addEventListener('click', () => elegirSitio(todos.find(s => s.nombre === b.dataset.sitio))));
  if (d && d.desde) $('#alr-desde').textContent = `En coche y por carretera, desde ${d.desde}.${d.aproximado ? ' El punto de partida es aproximado: la ubicación exacta de la casa está por confirmar.' : ''}`;
  if (d && sitios.length) $('#pie-fuentes').textContent = 'Distancias por carretera: OSRM sobre datos de © colaboradores de OpenStreetMap.';
  elegirSitio(todos.find(s => sitioActual && s.nombre === sitioActual) || todos.find(s => /muniellos/i.test(s.nombre)) || todos[0]);
  // la distancia a Muniellos, también en su sección
  const mun = sitios.find(s => /muniellos/i.test(s.nombre));
  if (mun && Number.isFinite(mun.minutos)) $('#mun-distancia').textContent = ` Desde la casa, ${minutos(mun.minutos)} en coche (${miles(mun.km)} km) hasta ${mun.nombre}.`;
}
function elegirSitio(s) {
  if (!s) return;
  sitioActual = s.nombre;
  $$('.alr-sitio').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.sitio === s.nombre)));
  const hay = Number.isFinite(s.minutos) && Number.isFinite(s.km);
  $('#alr-nombre').textContent = s.nombre;
  $('#alr-min').textContent = hay ? minutos(s.minutos) : '';
  $('#alr-km').textContent = hay ? `${miles(s.km)} km` : 'Distancia por calcular';
  $('#alr-nota').textContent = s.nota || '';
  const boton = $('#alr-ver');
  boton.hidden = !(typeof CECILIA.verSitio === 'function' && hay);
  boton.onclick = () => { irA('el-valle'); CECILIA.verSitio(s.nombre); };
}
json('data/distancias.json').then(d => { datosCerca = d; pintarCerca(d); }).catch(() => pintarCerca(null));
addEventListener('cecilia:valle', () => pintarCerca(datosCerca));   // si Valle expone CECILIA.verSitio después

/* ---------- 11. mapa solo bajo clic (el iframe no existe hasta pulsar) ---------- */
$('#mapa-boton')?.addEventListener('click', () => {
  const f = document.createElement('iframe');
  f.src = `https://www.google.com/maps?q=${encodeURIComponent(C.mapa || 'Casa María Cecilia, Vega de Rengos')}&z=13&output=embed`;
  f.title = 'Mapa: Casa María Cecilia, en Vega de Rengos (Cangas del Narcea)'; f.loading = 'lazy'; f.referrerPolicy = 'no-referrer-when-downgrade';
  $('#mapa').replaceChildren(f);
});

/* ---------- 12. la carta de los desayunos se pinta a pincel al llegar; apariciones de los titulares ---------- */
{
  const carta = $('.carta');
  if (carta && raiz.classList.contains('con-movimiento')) {
    const o = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { carta.classList.add('visto'); o.disconnect(); } }), { rootMargin: '0px 0px -15% 0px' });
    o.observe(carta);
  } else if (carta) carta.classList.add('visto');
}
if (raiz.classList.contains('con-movimiento')) {
  const aparecer = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.querySelector('.titular')?.classList.add('visto'); aparecer.unobserve(e.target); }
  }), { rootMargin: '0px 0px -8% 0px' });
  $$('main > .seccion .titular').forEach(t => {
    if (t.getBoundingClientRect().top < innerHeight) return;   // lo que ya se ve, quieto
    t.classList.add('aparece'); aparecer.observe(t.parentElement);   // se observa el contenedor (memoria: clip-path/IO)
  });
}
