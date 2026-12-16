/* ------------------------------------------------------------------
   «Los bosques de alrededor» en 3D: el relieve real de Vega de Rengos a
   la Reserva de Muniellos (IGN) con cada bosque pintado por especie
   según el Mapa Forestal de España (MITECO) y con el color que toca
   hoy (bosques.js), el límite de la reserva dibujado en el suelo y el
   sol y la luna de ahora sobre la casa (sol.js), con la sombra que el
   monte se hace a sí mismo.

   Gesto: arrastrar a los lados gira alrededor del centro de la vista
   (con inercia); con ratón, arriba y abajo inclina. En el táctil solo el
   giro: el lienzo lleva touch-action: pan-y y el scroll vertical sigue
   siendo de la página. Un toque sin arrastrar pregunta qué bosque hay
   ahí (alToque). Dos vistas: «Alrededor de casa» y «Hasta Muniellos».

   Rendimiento: se pinta solo cuando algo cambia; nada fuera de pantalla
   ni con la pestaña oculta; DPR ≤ 1,5 (1,25 en el móvil); bajada de
   calidad automática si los fotogramas pasan de 30 ms (DPR 1 → sin
   sombras ni árboles); ?ligera arranca abajo; ?fps enseña el contador.
   Sin materiales con refracción, luces de área ni postproceso.
   Sombras (feedback_sombra_3d_parpadea): la luz solo se mueve en el
   fotograma en que se rehace la sombra (ponerHora(conLuz)).
   ------------------------------------------------------------------ */
import * as THREE from '../vendor/three.module.min.js';
import { cargarTerreno } from './terreno.js?v=1';
import { crearCielo } from './cielo.js?v=1';
import { CLASES, colorEn, tablaFenologia } from './bosques.js?v=1';
import { sol, luna, instante, ahora, rotulo, diaDelAno, diaDe, HORA_FIJA, LAT, LON } from './sol.js?v=1';

const pedirUrl = (url, tipo) => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return tipo === 'json' ? r.json() : r.arrayBuffer(); });
const suave = t => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// las dos vistas: centro (x, z), distancia (m), inclinación (°) y cuánto más allá del centro mira (A, m) y a qué altura (yA)
// (elegidas con scripts/valle-previa.mjs; rumbo = desde dónde mira la cámara al cambiar de vista)
export const VISTAS = {
  casa: { T: [-200, 50], R: 3000, fi: 18, A: 3000, yA: 150, rumbo: 52 },
  muniellos: { T: [-3000, 2200], R: 14000, fi: 24, A: 3000, yA: 300, rumbo: 15 },
};
// de partida: la cámara al nordeste de la casa, mirando al suroeste (la casa delante, el valle de Moal y Muniellos al fondo)
export const RUMBO_INICIAL = VISTAS.casa.rumbo;
// altura del árbol por clase (m) y si es conífera
export const ALTO_ARBOL = { haya: 24, roble: 18, castano: 15, abedul: 14, ribera: 15, pino: 20 };

/** La cámara de una vista (sin Three.js: la usa también la vista previa en Node). Devuelve {p, m} */
export function poseCamara(v, theta, alturaEn) {
  const t = theta * Math.PI / 180, f = v.fi * Math.PI / 180;
  const sx = Math.sin(t), sz = -Math.cos(t);
  const base = Math.max(alturaEn(v.T[0], v.T[1]), alturaEn(0, 0));
  const p = [v.T[0] + sx * v.R * Math.cos(f), base + v.R * Math.sin(f), v.T[1] + sz * v.R * Math.cos(f)];
  const suelo = alturaEn(p[0], p[2]);
  const holgura = 60 + v.R * .02;
  if (p[1] < suelo + holgura) p[1] = suelo + holgura;              // nunca bajo el monte
  // mira más allá del centro (A metros), a la altura yA sobre él: así entra el horizonte
  const A = v.A || 0;
  return { p, m: [v.T[0] - sx * A, base + (v.yA || 0), v.T[1] - sz * A] };
}

export async function crearValle({ contenedor, chico, ligera, version, reducido, alPrimerFotograma, alToque }) {
  const q = new URLSearchParams(location.search);
  const lienzo = document.createElement('canvas');
  lienzo.className = 'valle-lienzo';
  lienzo.setAttribute('aria-hidden', 'true');
  lienzo.addEventListener('webglcontextlost', e => { e.preventDefault(); dispatchEvent(new CustomEvent('cecilia:valle-perdido')); });
  const renderer = new THREE.WebGLRenderer({ canvas: lienzo, antialias: !chico, powerPreference: 'high-performance', alpha: false });
  const DPR_MAX = chico ? 1.25 : 1.5;
  let nivel = ligera ? 1 : 3;                              // 3 entero · 2 DPR 1 · 1 sin sombras ni árboles
  const dprDe = n => n >= 3 ? Math.min(DPR_MAX, devicePixelRatio || 1) : 1;
  renderer.setPixelRatio(dprDe(nivel));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = nivel >= 2;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false;

  const escena = new THREE.Scene();
  const camara = new THREE.PerspectiveCamera(40, 1, 20, 260000);

  // ---------- el mundo ----------
  const T = await cargarTerreno(THREE, { base: 'img/valle/', chico: chico || ligera, version, renderer, pedir: pedirUrl, tablaFeno: tablaFenologia() });
  const { meta, alturaEn, comun } = T;
  escena.add(T.grupo);
  const cielo = crearCielo(THREE, { escena, renderer, chico: chico || ligera, conv: meta.origen.convergencia });

  // ---------- los árboles de alrededor de casa (copas del valle con su especie): dos mallas instanciadas ----------
  const arboles = (() => {
    const a = T.arboles, total = a.length / 4, n = Math.min(total, chico || ligera ? 5000 : 16000);
    const geoF = new THREE.IcosahedronGeometry(1, 1); geoF.scale(.42, .5, .42); geoF.translate(0, .62, 0);
    const geoC = new THREE.ConeGeometry(.2, 1, 7); geoC.translate(0, .55, 0);
    const lista = { f: [], c: [] };
    for (let i = 0; i < n; i++) lista[CLASES[a[4 * i + 3]] === 'pino' ? 'c' : 'f'].push(i);
    const hacer = (geo, ids) => {
      const im = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color: '#ffffff' }), Math.max(1, ids.length));
      im.count = ids.length;
      const o = new THREE.Object3D();
      ids.forEach((i, k) => {
        const x = a[4 * i] / 2, z = a[4 * i + 1] / 2, s = a[4 * i + 2] / 100, alto = ALTO_ARBOL[CLASES[a[4 * i + 3]]] || 15;
        o.position.set(x, alturaEn(x, z) - .8, z);
        o.scale.set(alto * s * (.85 + ((i * 7) % 5) * .05), alto * s, alto * s * (.85 + ((i * 11) % 5) * .05)); o.rotation.y = i; o.updateMatrix();
        im.setMatrixAt(k, o.matrix);
      });
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = true; im.receiveShadow = true;
      escena.add(im);
      return { im, ids };
    };
    return { f: hacer(geoF, lista.f), c: hacer(geoC, lista.c), a };
  })();
  function colorearArboles(dia, destaca) {
    const c = new THREE.Color(), a = arboles.a;
    for (const g of [arboles.f, arboles.c]) {
      g.ids.forEach((i, k) => {
        const clase = CLASES[a[4 * i + 3]], x = a[4 * i] / 2, z = a[4 * i + 1] / 2;
        const rgb = colorEn(clase, dia, alturaEn(x, z) + meta.origen.cota);
        const v = .86 + ((i * 13) % 7) * .045;
        c.setRGB(rgb[0] * v, rgb[1] * v, rgb[2] * v, THREE.SRGBColorSpace);
        if (destaca != null && destaca !== clase) { const l = (c.r + c.g + c.b) / 3; c.setRGB(l * .55, l * .55, l * .55); }
        g.im.setColorAt(k, c);
      });
      if (g.im.instanceColor) g.im.instanceColor.needsUpdate = true;
    }
  }

  // centro de la sombra: el centro de la caja
  const B = meta.bosques;
  const centroSombra = new THREE.Vector3((B.x0 + B.x1) / 2, 0, (B.z0 + B.z1) / 2);

  // ---------- rótulos (HTML encima del lienzo) ----------
  const capa = document.createElement('div');
  capa.className = 'valle-rotulos';
  capa.setAttribute('aria-hidden', 'true');
  const rotulos = [
    { id: 'casa', nombre: 'Casa María Cecilia', tipo: 'casa', pos: new THREE.Vector3(0, alturaEn(0, 0) + 12, 0) },
    ...meta.sitios.filter(s => s.tipo !== 'sierra').map(s => ({ id: s.nombre, nombre: s.nombre, tipo: s.tipo, pos: new THREE.Vector3(s.xz[0], s.y + (s.tipo === 'reserva' ? 260 : 30), s.xz[1]) })),
  ];
  const nuevoRotulo = r => {
    r.el = document.createElement('span');
    r.el.className = 'valle-rotulo';
    r.el.dataset.tipo = r.tipo;
    r.el.textContent = r.nombre;
    capa.appendChild(r.el);
    return r;
  };
  rotulos.forEach(nuevoRotulo);
  const marcas = [nuevoRotulo({ id: 'm-cerca', nombre: '', tipo: 'especie' }), nuevoRotulo({ id: 'm-mayor', nombre: '', tipo: 'especie' })];
  marcas.forEach(m => { m.pos = null; rotulos.push(m); });
  let rotuloExtra = null;

  contenedor.append(lienzo, capa);

  // ---------- estado ----------
  let vista = 'casa', vistaDe = VISTAS.casa, vistaA = VISTAS.casa, tVista = 1;
  let theta = RUMBO_INICIAL, velTheta = 0, fiExtra = 0, giroObj = null;
  let sobria = document.documentElement.classList.contains('sobria');
  let visible = false, ultimoMin = -1, ultimaLuz = '', sombraPendiente = true;
  let destaca = null, diaElegido = null;
  let w = 0, h = 0;

  function medir() {
    const r = contenedor.getBoundingClientRect();
    w = Math.max(1, Math.round(r.width)); h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.fov = w / h < 1 ? 50 : 36;
    camara.updateProjectionMatrix();
    pedir();
  }
  new ResizeObserver(medir).observe(contenedor);
  function pedir() { if (visible && !document.hidden) arrancar(); }

  // ---------- la hora y el día ----------
  const hora = { dia: null, min: 0, n: 1 };
  function calcularHora() {
    const a = ahora();
    hora.dia = diaElegido != null ? diaDe(a.dia.y, diaElegido) : a.dia;
    hora.min = a.min;
    hora.n = diaDelAno(hora.dia);
  }
  function ponerHora(conLuz) {
    const f = instante(hora.dia, hora.min), so = sol(f), lu = luna(f);
    cielo.poner(so, lu);
    if (conLuz) { cielo.moverLuz(so, lu, centroSombra); sombraPendiente = true; }
    return { so, lu };
  }
  let diaPintado = -1;
  function pintarDia() {
    if (hora.n === diaPintado) return;
    diaPintado = hora.n;
    comun.uDia.value = hora.n;
    colorearArboles(hora.n, destaca);
  }
  const elHora = document.createElement('p');
  elHora.className = 'valle-hora';
  contenedor.appendChild(elHora);
  function rotularHora() {
    const r = rotulo(hora.dia, hora.min);
    elHora.textContent = `${diaElegido != null ? 'Día elegido' : HORA_FIJA != null ? 'Hora elegida' : 'Ahora en la casa'} · ${r.dia}, ${r.hora} · ${r.cielo}`;
  }

  // ---------- el gesto ----------
  let arrastre = null;
  lienzo.addEventListener('pointerdown', e => {
    if (e.button !== undefined && e.button !== 0) return;
    arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now(), tipo: e.pointerType, decidido: e.pointerType === 'mouse', movido: false };
    velTheta = 0; giroObj = null;
  });
  lienzo.addEventListener('pointermove', e => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    if (Math.hypot(e.clientX - arrastre.x0, e.clientY - arrastre.y0) > 6) arrastre.movido = true;
    if (!arrastre.decidido) {
      // en el táctil, si el dedo va sobre todo en vertical, es scroll de la página (touch-action: pan-y ya lo deja pasar)
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) { arrastre = null; return; }
      arrastre.decidido = true;
      try { lienzo.setPointerCapture(e.pointerId); } catch (_) { /* sin captura */ }
    }
    const ahoraT = performance.now(), dt = Math.max(8, ahoraT - arrastre.t);
    const k = 180 / Math.max(320, w);
    theta -= dx * k;
    velTheta = -dx * k / dt * 16;
    if (arrastre.tipo === 'mouse') fiExtra = Math.max(-14, Math.min(30, fiExtra + dy * .15));
    arrastre.x = e.clientX; arrastre.y = e.clientY; arrastre.t = ahoraT;
    contenedor.classList.add('girado');
    pedir();
  });
  const soltar = e => {
    if (!arrastre || e.pointerId !== arrastre.id) return;
    const toque = !arrastre.movido && e.type === 'pointerup';
    arrastre = null; if (reducido) velTheta = 0;
    if (toque && alToque) {
      const r = lienzo.getBoundingClientRect();
      const p = puntoEn((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
      if (p) alToque({ x: p.x, z: p.z, y: p.y });
    }
    pedir();
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);

  /** el punto del suelo bajo una posición de pantalla (−1…1): marcha de rayos sobre alturaEn */
  function puntoEn(nx, ny) {
    const o = camara.position.clone(), d = new THREE.Vector3(nx, ny, .5).unproject(camara).sub(o).normalize();
    let t = 20, ant = 0;
    while (t < 120000) {
      const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
      const hh = y - alturaEn(x, z);
      if (hh < 0) {
        let a = ant, b = t;
        for (let i = 0; i < 20; i++) { const m = (a + b) / 2; if (o.y + d.y * m - alturaEn(o.x + d.x * m, o.z + d.z * m) < 0) b = m; else a = m; }
        return new THREE.Vector3(o.x + d.x * b, o.y + d.y * b, o.z + d.z * b);
      }
      ant = t; t += Math.max(4, Math.min(hh * .5, 40 + t * .01));
    }
    return null;
  }

  // ---------- mandos ----------
  function vistaActual() {
    const t = suave(Math.min(1, tVista));
    const l = k => lerp(vistaDe[k] || 0, vistaA[k] || 0, t);
    return { T: [lerp(vistaDe.T[0], vistaA.T[0], t), lerp(vistaDe.T[1], vistaA.T[1], t)], R: l('R'), fi: l('fi'), A: l('A'), yA: l('yA') };
  }
  function ponerVista(n, { instantaneo = false, conRumbo = true } = {}) {
    if (!VISTAS[n]) return;
    vistaDe = vistaActual(); vistaA = VISTAS[n]; vista = n; tVista = instantaneo || reducido ? 1 : 0;
    fiExtra = 0;
    if (conRumbo) { const d = ((VISTAS[n].rumbo - theta) % 360 + 540) % 360 - 180; if (reducido) theta += d; else giroObj = theta + d; }
    pedir();
  }
  function girar(grados) { if (reducido) theta += grados; else velTheta += grados / 14; pedir(); }
  function mirarHacia(x, z) {
    const v = vistaA, az = (Math.atan2(x - v.T[0], -(z - v.T[1])) * 180 / Math.PI + 360) % 360;
    const destino = az + 180, d = ((destino - theta) % 360 + 540) % 360 - 180;
    if (reducido) theta += d; else giroObj = theta + d;
    pedir();
  }
  const enPantalla = p => { const v = p.clone().project(camara); return v.z < 1 && Math.abs(v.x) < .85 && Math.abs(v.y) < .85; };

  /** destacar una clase (o null): el suelo y los árboles de las demás se apagan; marca la mancha más cercana y la mayor */
  function destacar(clase, donde) {
    destaca = clase || null;
    comun.uDestaca.value = destaca ? CLASES.indexOf(destaca) : -1;
    diaPintado = -1; pintarDia();
    const D = destaca && donde ? donde : null;
    const ponerMarca = (m, d, txt) => {
      if (!d) { m.pos = null; m.el.classList.remove('visible'); return; }
      m.pos = new THREE.Vector3(d.x, d.y + 40, d.z); m.nombre = txt; m.el.textContent = txt; m.ancho = 0;
    };
    ponerMarca(marcas[0], D && D.cerca, D ? 'La más cerca' : '');
    ponerMarca(marcas[1], D && D.mayor && (D.mayor.x !== D.cerca.x || D.mayor.z !== D.cerca.z) ? D.mayor : null, 'La mayor');
    if (D) {
      // si la mancha más cercana no se ve, la vista que la abarca y girar hacia ella
      const lejos = Math.hypot(D.cerca.x, D.cerca.z) > 2600 || (D.mayor && Math.hypot(D.mayor.x - VISTAS.casa.T[0], D.mayor.z - VISTAS.casa.T[1]) > 4000);
      if (lejos && vista === 'casa') ponerVista('muniellos', { conRumbo: false });
      if (!enPantalla(marcas[0].pos)) mirarHacia(D.cerca.x, D.cerca.z);
    }
    pedir();
  }
  /** el día del año para los colores y el sol (null = hoy) */
  function ponerDia(n) { diaElegido = n; calcularHora(); ultimaLuz = ''; rotularHora(); pedir(); }

  /** mirar hacia un sitio (nombre de los rótulos o lat/lon de data/distancias.json) */
  function verSitio(nombre, { lat, lon } = {}) {
    let r = rotulos.find(x => x.nombre === nombre && x.pos);
    let pos = r && r.pos.clone();
    if (!pos && lat != null) {
      const R = 6371000, p1 = LAT * Math.PI / 180, p2 = lat * Math.PI / 180, dl = (lon - LON) * Math.PI / 180;
      const az = Math.atan2(Math.sin(dl) * Math.cos(p2), Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dl)) * 180 / Math.PI;
      const d = 2 * R * Math.asin(Math.sqrt(Math.sin((p2 - p1) / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2));
      const ag = (az - meta.origen.convergencia) * Math.PI / 180, dd = Math.min(d, 24000);
      const x = Math.sin(ag) * dd, z = -Math.cos(ag) * dd;
      pos = new THREE.Vector3(x, alturaEn(x, z) + 120, z);
      if (!rotuloExtra) { rotuloExtra = nuevoRotulo({ id: 'extra', nombre: '', tipo: 'extra' }); rotulos.push(rotuloExtra); }
      rotuloExtra.nombre = nombre + (d > 24000 ? ` (a ${Math.round(d / 1000)} km)` : ''); rotuloExtra.el.textContent = rotuloExtra.nombre; rotuloExtra.ancho = 0;
      rotuloExtra.pos = pos; r = rotuloExtra;
    }
    if (!pos) return false;
    rotulos.forEach(x => x.el.classList.toggle('marcado', x === r));
    const dist = Math.hypot(pos.x - VISTAS.casa.T[0], pos.z - VISTAS.casa.T[1]);
    ponerVista(dist > 2800 ? 'muniellos' : 'casa', { conRumbo: false });
    mirarHacia(pos.x, pos.z);
    return true;
  }

  addEventListener('cecilia:densidad', () => { sobria = document.documentElement.classList.contains('sobria'); contenedor.classList.toggle('valle-sobria', sobria); pedir(); });
  contenedor.classList.toggle('valle-sobria', sobria);

  // ---------- visibilidad y reloj ----------
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) pedir(); }, { rootMargin: '80px' }).observe(contenedor);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { calcularHora(); pedir(); } });
  setInterval(() => { if (!document.hidden && visible) { calcularHora(); if (hora.min !== ultimoMin) pedir(); } }, 30000);

  // ---------- ?fps ----------
  let elFps = null, cuentaFps = 0, tFps = performance.now();
  if (q.has('fps')) { elFps = document.createElement('span'); elFps.className = 'valle-fps'; contenedor.appendChild(elFps); }

  // ---------- calidad automática ----------
  const tiempos = [];
  function bajarCalidad() {
    if (nivel <= 1) return;
    nivel--;
    if (nivel === 2) renderer.setPixelRatio(1);
    if (nivel === 1) {
      renderer.shadowMap.enabled = false; arboles.f.im.visible = arboles.c.im.visible = false;
      escena.traverse(o => { if (o.material) [].concat(o.material).forEach(m => { m.needsUpdate = true; }); });
    }
    medir();
    contenedor.dataset.calidad = String(nivel);
  }
  contenedor.dataset.calidad = String(nivel);
  if (nivel <= 1) { renderer.shadowMap.enabled = false; arboles.f.im.visible = arboles.c.im.visible = false; }

  // ---------- rótulos: posición y si los tapa el monte ----------
  const v3 = new THREE.Vector3();
  function tapado(p) {
    const c = camara.position, n = 60;
    for (let i = 2; i < n; i++) {
      const t = i / n, x = c.x + (p.x - c.x) * t, y = c.y + (p.y - c.y) * t, z = c.z + (p.z - c.z) * t;
      if (alturaEn(x, z) > y + 2) return true;
    }
    return false;
  }
  const PRIORIDAD = { especie: -1, extra: 0, casa: 1, reserva: 2, muniellos: 3, pueblo: 4, pico: 5 };
  function colocarRotulos() {
    const puestos = [];
    const prio = r => r.el.classList.contains('marcado') ? -2 : (PRIORIDAD[r.tipo] ?? 9);
    const lista = rotulos.slice().sort((a, b) => prio(a) - prio(b));
    const lejosCam = camara.position.distanceTo(new THREE.Vector3(vistaA.T[0], 0, vistaA.T[1]));
    for (const r of lista) {
      if (!r.pos) { r.el.classList.remove('visible'); continue; }
      const ocultoDensidad = sobria && (r.tipo === 'pico');
      const ocultoLejos = r.tipo === 'pueblo' && lejosCam > 9000 && !['Vega de Rengos', 'Moal', 'Larón'].includes(r.nombre);
      v3.copy(r.pos).project(camara);
      const fuera = v3.z > 1 || Math.abs(v3.x) > 1.02 || Math.abs(v3.y) > 1.02;
      let ver = !ocultoDensidad && !ocultoLejos && !fuera && (r.tipo === 'reserva' || r.tipo === 'especie' || !tapado(r.pos));
      const x = (v3.x + 1) / 2 * w, y = (1 - v3.y) / 2 * h;
      if (ver) {
        const an = r.ancho || (r.ancho = r.el.offsetWidth) || r.nombre.length * 8;
        const al = r.alto || (r.alto = r.el.offsetHeight) || 22;
        const choca = puestos.some(p => Math.abs(p.x - x) < (p.an + an) / 2 + 6 && Math.abs(p.y - y) < (p.al + al) / 2 + 4);
        if (choca && prio(r) > 1) ver = false; else puestos.push({ x, y, an, al });
      }
      r.el.classList.toggle('visible', ver);
      r.el.classList.toggle('tapada', r.tipo === 'especie' && ver && tapado(r.pos));
      if (ver) r.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  }

  // ---------- el bucle (solo mientras algo se mueve) ----------
  let corriendo = false, tAnt = 0, primer = true;
  function arrancar() { if (!corriendo) { corriendo = true; tAnt = performance.now(); requestAnimationFrame(fotograma); } }
  function fotograma(ts) {
    if (!visible || document.hidden) { corriendo = false; return; }
    const dt = Math.min(.1, (ts - tAnt) / 1000); tAnt = ts;
    let moviendo = false;
    if (tVista < 1) { tVista = Math.min(1, tVista + dt / 1.8); moviendo = true; }
    if (giroObj != null) {
      const d = giroObj - theta;
      if (Math.abs(d) < .05) { theta = giroObj; giroObj = null; } else { theta += d * Math.min(1, dt * 3); moviendo = true; }
    }
    if (!arrastre && Math.abs(velTheta) > .01) { theta += velTheta * dt * 60; velTheta *= Math.pow(.05, dt); moviendo = true; }
    else if (!arrastre) velTheta = 0;
    if (arrastre) moviendo = true;

    // cámara
    const va = vistaActual(), vv = { ...va, fi: Math.max(8, Math.min(70, va.fi + fiExtra)) };
    const pose = poseCamara(vv, theta, alturaEn);
    camara.position.set(...pose.p); camara.lookAt(...pose.m);
    const verArboles = nivel >= 2 && camara.position.length() < 9000;
    arboles.f.im.visible = arboles.c.im.visible = verArboles;

    // el día (colores) y la luz: la dirección y la sombra en el mismo fotograma (solo si cambió el minuto o el día)
    pintarDia();
    const clave = hora.n + '|' + hora.min;
    const cambiaLuz = clave !== ultimaLuz || primer;
    ponerHora(cambiaLuz);
    if (cambiaLuz) { ultimaLuz = clave; ultimoMin = hora.min; rotularHora(); }
    if (renderer.shadowMap.enabled && sombraPendiente) { renderer.shadowMap.needsUpdate = true; sombraPendiente = false; }

    const t0 = performance.now();
    renderer.render(escena, camara);
    colocarRotulos();
    const ms = performance.now() - t0;
    if (primer) { primer = false; alPrimerFotograma && alPrimerFotograma(); }
    else if (moviendo) {
      tiempos.push(dt * 1000);
      if (tiempos.length >= 45) {
        const media = tiempos.reduce((a, b) => a + b, 0) / tiempos.length;
        tiempos.length = 0;
        if (media > 30) bajarCalidad();
      }
    }
    if (elFps) {
      cuentaFps++;
      if (ts - tFps > 1000) { elFps.textContent = `${Math.round(cuentaFps * 1000 / (ts - tFps))} fps · ${ms.toFixed(1)} ms · calidad ${nivel}`; cuentaFps = 0; tFps = ts; }
      moviendo = true;   // con ?fps se mide todo el rato
    }
    if (moviendo) requestAnimationFrame(fotograma); else corriendo = false;
  }

  calcularHora(); rotularHora(); pintarDia();
  medir();
  camara.position.set(...poseCamara(VISTAS.casa, theta, alturaEn).p);
  if (renderer.compileAsync) { try { await renderer.compileAsync(escena, camara); } catch (_) { /* sigue */ } }
  pedir();

  return {
    renderer, escena, camara, meta, alturaEn,
    ponerVista, girar, verSitio, destacar, ponerDia,
    get vista() { return vista; },
    pedir, medir,
  };
}
