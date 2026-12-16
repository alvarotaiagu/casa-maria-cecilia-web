/* ------------------------------------------------------------------
   «Los bosques de alrededor»: lo único que carga la página de entrada.
   Monta el DOM dentro de <figure id="valle"> (lo pone Web) y decide:
     - plan B 2D (sin WebGL2, con ahorro de datos o con ?sin-3d): el mapa
       de los bosques dibujado en plano (planb.js), sin Three.js;
     - 3D: cuando la sección se acerca (a ~1,2 pantallas), importa
       escena.js (y con él Three.js). Hasta el primer fotograma se ve el
       plan B de póster; si el 3D falla en cualquier punto, se queda.
   Los mandos valen para los dos: la vista, las especies (tocar una la
   destaca y dice dónde verla cerca), el día del año para los colores y
   la ficha de lo que hay en el punto tocado.
   Expone window.CECILIA.verSitio(nombre) (para «Alrededor») y avisa con
   «cecilia:valle»; si se queda en plan B, lanza «cecilia:sin-3d».
   Parámetros: ?sin-3d, ?ligera, ?fps, ?fecha=AAAA-MM-DD, ?hora=HH:MM.
   ------------------------------------------------------------------ */
import { iniciarPlanB } from './planb.js?v=1';
import { NOMBRES, CHIPS, CLASES, colorEn, estado, textoTesela } from './bosques.js?v=1';
import { ahora, diaDelAno, diaDe, textoDia, rumbo } from './sol.js?v=1';

const VERSION = '1';
const fig = document.getElementById('valle');
const CECILIA = (window.CECILIA = window.CECILIA || {});
const COTA_CASA = 560;


function hayWebGL2() {
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl2'); gl && gl.getExtension('WEBGL_lose_context')?.loseContext(); return !!gl; } catch (e) { return false; }
}
const km = m => m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1).replace('.', ',')} km`;
const miles = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const css = c => `rgb(${c.map(v => Math.round(v * 255)).join(' ')})`;

function montar() {
  const q = new URLSearchParams(location.search);
  const reducido = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ahorro = !!(navigator.connection && navigator.connection.saveData);
  const chico = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
  const ligera = q.has('ligera');
  let motivo = null;
  if (q.has('sin-3d')) motivo = 'pedido';
  else if (ahorro) motivo = 'ahorro-de-datos';
  else if (!hayWebGL2()) motivo = 'sin-webgl';

  const hoy = ahora().dia, nHoy = diaDelAno(hoy);
  fig.classList.add('valle');
  fig.setAttribute('aria-labelledby', 'valle-desc');
  fig.innerHTML = `
    <p class="valle-oculto" id="valle-desc">Mapa en relieve de unos 18 por 15 kilómetros alrededor de la casa, de Vega de Rengos
      a la Reserva Natural Integral de Muniellos, con cada bosque pintado por su especie según el Mapa Forestal de España y
      con el color que suelen tener en esta época del año; el sol y la luna, los de ahora.</p>
    <div class="valle-escena">
      <div class="valle-mandos" role="group" aria-label="Vista del mapa">
        <div class="valle-par valle-vistas" role="group" aria-label="Distancia">
          <button type="button" data-vista="casa" aria-pressed="true">Alrededor de casa</button>
          <button type="button" data-vista="muniellos" aria-pressed="false">Hasta Muniellos</button>
        </div>
        <div class="valle-par valle-giro" role="group" aria-label="Girar">
          <button type="button" data-girar="-30" aria-label="Girar a la izquierda"><span aria-hidden="true">‹</span></button>
          <button type="button" data-girar="30" aria-label="Girar a la derecha"><span aria-hidden="true">›</span></button>
        </div>
      </div>
      <p class="valle-pista" aria-hidden="true">Arrastra para girar · toca el monte para saber qué bosque es</p>
    </div>
    <div class="valle-panel">
      <div class="valle-especies" role="group" aria-label="Destacar una especie">
        ${CHIPS.map(c => `<button type="button" class="valle-chip" data-clase="${c}" aria-pressed="false"><i aria-hidden="true"></i>${NOMBRES[c].chip}</button>`).join('')}
      </div>
      <div class="valle-calendario">
        <label for="valle-dia">Color de los bosques: <output id="valle-dia-txt" for="valle-dia">hoy, ${textoDia(hoy)}</output></label>
        <div class="valle-cal-fila">
          <input type="range" id="valle-dia" min="1" max="365" step="1" value="${Math.min(365, nHoy)}" aria-describedby="valle-cal-nota">
          <button type="button" class="valle-hoy" hidden>Volver a hoy</button>
        </div>
        <p class="valle-nota" id="valle-cal-nota">El color es el de cada especie en su calendario de siempre, no una foto de hoy.</p>
      </div>
      <div class="valle-info" aria-live="polite"></div>
    </div>
    <figcaption class="valle-pie">Relieve, ortofoto y nombres © IGN (CC BY 4.0) · bosques (Mapa Forestal de España) y límite
      de la reserva (Espacios Naturales Protegidos) © MITECO (CC BY 4.0).</figcaption>`;
  fig.hidden = false;
  const caja = fig.querySelector('.valle-escena');
  const info = fig.querySelector('.valle-info');
  const rango = fig.querySelector('#valle-dia'), rangoTxt = fig.querySelector('#valle-dia-txt'), btnHoy = fig.querySelector('.valle-hoy');
  const valle = (CECILIA.valle = { motivo, planB: null, api: null });

  let meta = null, dia = null, destaca = null;
  const diaActual = () => dia != null ? dia : nHoy;

  // ---------- los mandos ----------
  const marcar = (attr, v) => fig.querySelectorAll(`[data-${attr}]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset[attr] === v)));
  function pintarChips() {
    const d = diaActual();
    fig.querySelectorAll('.valle-chip').forEach(b => { b.querySelector('i').style.background = css(colorEn(b.dataset.clase, d, 800)); });
  }
  pintarChips();

  function textoResumen() {
    if (!meta) return '';
    const D = meta.donde, d = diaActual();
    const orden = Object.entries(D).sort((a, b) => b[1].ha_copa - a[1].ha_copa).slice(0, 3);
    const lista = orden.map(([c, x]) => `${NOMBRES[c].art} ${NOMBRES[c].varios} (${miles(x.ha_copa)} ha de copa)`);
    const quien = dia != null ? `El ${textoDia(diaDe(hoy.y, d))}` : `Hoy, ${textoDia(hoy)}`;
    return `<p>En este mapa mandan ${lista[0]}, ${lista[1]} y ${lista[2]}. ${quien}, a la altura de la casa, las hayas
      están ${estado('haya', d, COTA_CASA)}; los castaños, ${estado('castano', d, COTA_CASA)}.</p>
      <p class="valle-nota">Toca una especie para verla, o un punto del mapa para saber qué bosque hay.</p>`;
  }
  function frasePunto(p, conParaje = true) {
    const par = conParaje && p.paraje ? `, ${p.paraje[1] < 350 ? 'en' : 'cerca de'} ${p.paraje[0]}` : '';
    return `a ${km(p.dist)} en línea recta hacia el ${p.rumbo}${par}`;
  }
  function textoEspecie(c) {
    const N = NOMBRES[c], d = diaActual();
    const cab = `<p><strong>${N.chip}</strong> <span class="valle-latin">${N.latin}</span></p>`;
    const e1 = estado(c, d, COTA_CASA), e2 = estado(c, d, 1350);
    const est = `<p>${dia != null ? `El ${textoDia(diaDe(hoy.y, d))}` : 'Hoy'}, a la altura de la casa: ${e1}${e2 && e2 !== e1 ? `; arriba, hacia los 1.350 m: ${e2}` : ''}.</p>`;
    const D = meta && meta.donde[c];
    if (!D) return cab + est;
    const m = x => x.en_muniellos ? ', dentro de Muniellos (solo con permiso)' : '';
    const mayor = D.mayor && (D.mayor.x !== D.cerca.x || D.mayor.z !== D.cerca.z)
      ? `<li>La mayor del mapa: ${miles(D.mayor.ha)} ha, ${frasePunto(D.mayor)}${m(D.mayor)}.</li>` : '';
    return cab + est + `<ul>
      <li>La más cerca de casa: ${D.cerca.dist < 120 ? 'junto a la casa' : frasePunto(D.cerca)}${m(D.cerca)} (una mancha de ${String(D.cerca.ha).replace('.', ',')} ha).</li>
      ${mayor}
      ${D.ha_copa_muniellos > 5 ? `<li>En la Reserva de Muniellos: ${miles(D.ha_copa_muniellos)} ha de copa.</li>` : ''}</ul>
      <p class="valle-nota">Manchas donde domina, según el Mapa Forestal de España; las distancias, en línea recta desde la casa.</p>`;
  }
  function ponerInfo() {
    info.innerHTML = destaca ? textoEspecie(destaca) : textoResumen();
  }

  fig.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b || !fig.contains(b)) return;
    if (b.dataset.vista) { marcar('vista', b.dataset.vista); valle.api?.ponerVista(b.dataset.vista); }
    if (b.dataset.girar) valle.api?.girar(+b.dataset.girar);
    if (b.dataset.clase) {
      destaca = destaca === b.dataset.clase ? null : b.dataset.clase;
      marcar('clase', destaca || '');
      const D = destaca && meta ? meta.donde[destaca] : null;
      if (valle.api) valle.api.destacar(destaca, D);
      else valle.planB?.destacar(destaca, D);
      if (valle.api && D && valle.api.vista) marcar('vista', valle.api.vista);
      ponerInfo();
    }
    if (b === btnHoy) { rango.value = String(Math.min(365, nHoy)); cambiarDia(true); }
  });

  // ---------- el día ----------
  let tPlan = 0;
  function cambiarDia(final) {
    const n = +rango.value;
    dia = n === Math.min(365, nHoy) ? null : n;
    rangoTxt.textContent = dia == null ? `hoy, ${textoDia(hoy)}` : textoDia(diaDe(hoy.y, n));
    btnHoy.hidden = dia == null;
    pintarChips();
    if (valle.api) valle.api.ponerDia(dia);
    else if (valle.planB) {
      clearTimeout(tPlan);
      if (final) valle.planB.ponerDia(dia); else tPlan = setTimeout(() => valle.planB.ponerDia(dia), 180);
    }
    ponerInfo();
  }
  rango.addEventListener('input', () => cambiarDia(false));
  rango.addEventListener('change', () => cambiarDia(true));

  // ---------- un toque en el mapa: qué bosque hay ahí ----------
  function alToque({ x, z }) {
    const t = valle.planB && valle.planB.consultar(x, z);
    if (!t || !meta) { info.innerHTML = '<p>Ese punto queda fuera del mapa de los bosques.</p>'; return; }
    const d = Math.hypot(x, z), az = (Math.atan2(x, -z) * 180 / Math.PI + meta.origen.convergencia + 360) % 360;
    const donde = d < 150 ? 'Junto a la casa' : `A ${km(d)} de la casa hacia el ${rumbo(az)}`;
    const clase = CLASES[t.o1 >= .5 ? t.c1 : t.c2];
    const est = clase !== 'sin' ? estado(clase, diaActual(), t.cota) : '';
    info.innerHTML = `<p><strong>${donde}</strong>, a ${miles(t.cota)} m de altitud: ${textoTesela(t)}</p>
      ${est ? `<p>${NOMBRES[clase].varios[0].toUpperCase() + NOMBRES[clase].varios.slice(1)}: ${est}.</p>` : ''}
      ${t.muniellos ? '<p>Dentro de la Reserva Natural Integral de Muniellos: solo se entra con permiso (<a href="#muniellos">cómo pedirlo</a>).</p>' : ''}`;
  }

  // ---------- «Alrededor» → mirar hacia un sitio ----------
  let distancias = null;
  const leerDistancias = () => distancias || (distancias = fetch('data/distancias.json?v=' + VERSION).then(r => r.json()).catch(() => ({ sitios: [] })));
  // nombres de data/distancias.json que en el mapa llevan su rótulo del IGN
  const EN_MAPA = { 'Muniellos (entrada por Tablizas)': 'Tablizas de Muniellos' };
  CECILIA.verSitio = async nombre => {
    const s = ((await leerDistancias()).sitios || []).find(x => x.nombre === nombre);
    const enMapa = EN_MAPA[nombre] || nombre;
    if (valle.api) {
      const ok = valle.api.verSitio(enMapa, s ? { lat: s.lat, lon: s.lon } : {});
      if (ok) { marcar('vista', valle.api.vista); info.innerHTML = `<p>Mirando hacia <strong>${nombre}</strong>${s ? `, a ${String(s.km).replace('.', ',')} km por carretera` : ''}.</p>`; }
      return ok;
    }
    const ok = valle.planB ? valle.planB.verSitio(enMapa) : false;
    info.innerHTML = `<p>${ok ? `<strong>${nombre}</strong>, marcado en el mapa.` : `${nombre} queda fuera de este mapa${s ? `: está a ${String(s.km).replace('.', ',')} km por carretera` : ''}.`}</p>`;
    return ok;
  };

  // ---------- plan B o 3D, todo al acercarse ----------
  function sin3d(m) {
    fig.classList.add('sin-3d'); fig.classList.remove('cargando');
    fig.dataset.motivo = m; valle.motivo = m;
    fig.querySelector('.valle-mandos').hidden = true;
    fig.querySelector('.valle-pista').textContent = 'Toca el mapa para saber qué bosque es';
    if (valle.planB) { valle.planB.ponerDia(dia); valle.planB.destacar(destaca, destaca && meta ? meta.donde[destaca] : null); }
    dispatchEvent(new CustomEvent('cecilia:sin-3d', { detail: { motivo: m, quien: 'valle' } }));
  }

  let empezado = false;
  function empezar() {
    if (empezado) return;
    empezado = true;
    const planB = iniciarPlanB({ caja, version: VERSION, alListo: pb => { meta = pb.meta; ponerInfo(); } });
    valle.planB = planB;
    planB.alToque = alToque;
    planB.prom.then(() => { if (!meta) info.innerHTML = '<p>El mapa de los bosques no ha podido cargar.</p>'; });
    dispatchEvent(new CustomEvent('cecilia:valle', { detail: { motivo } }));
    if (motivo) { sin3d(motivo); return; }
    fig.classList.add('cargando');
    const plazo = setTimeout(() => { if (!valle.api) { console.warn('El 3D del valle tarda más de 25 s; se queda el plan B.'); sin3d('plazo'); } }, 25000);
    import('./escena.js?v=' + VERSION)
      .then(m => m.crearValle({
        contenedor: caja, chico, ligera, version: VERSION, reducido, alToque,
        alPrimerFotograma: () => { fig.classList.remove('cargando'); fig.classList.add('con-3d'); },
      }))
      .then(api => {
        clearTimeout(plazo);
        if (fig.classList.contains('sin-3d')) return;
        valle.api = api;
        if (dia != null) api.ponerDia(dia);
        if (destaca) api.destacar(destaca, meta && meta.donde[destaca]);
        dispatchEvent(new CustomEvent('cecilia:valle', { detail: { api } }));
      })
      .catch(err => { clearTimeout(plazo); console.warn('El 3D del valle no ha podido cargar; se queda el plan B.', err); sin3d('error'); });
  }
  if (motivo) fig.classList.add('sin-3d');
  info.innerHTML = '<p>Cargando el mapa de los bosques…</p>';
  const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); empezar(); } }, { rootMargin: '120% 0px' });
  io.observe(fig);

  addEventListener('cecilia:valle-perdido', () => {
    caja.querySelector('.valle-lienzo')?.remove();
    caja.querySelector('.valle-rotulos')?.remove();
    caja.querySelector('.valle-hora')?.remove();
    fig.classList.remove('con-3d');
    valle.api = null;
    sin3d('contexto-perdido');
  });
}

// al final: las constantes de arriba (km, miles, css) ya existen cuando se monta
// el DOM del valle se monta con el navegador libre (queda lejos de la portada); el trabajo pesado, al acercarse
if (fig) (window.requestIdleCallback || (f => setTimeout(f, 200)))(() => montar(), { timeout: 2500 });
