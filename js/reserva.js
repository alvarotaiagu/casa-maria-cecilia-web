/* ------------------------------------------------------------------
   Casa María Cecilia · reserva.js (agente Web)
   Motor de reservas SIMULADO, para enseñar cómo sería uno propio en su web.
   No tienen motor: reservan en Booking, por teléfono o por correo
   (decisión de Álvaro: solo simulador). No hay servidor: no se envía ni se
   guarda nada, ni se piden datos personales.
   Cupo: las 5 habitaciones dobles. Cuántas son de matrimonio y cuántas de dos
   camas está por confirmar: aquí 3 y 2 (SUPUESTO, dicho en la página). Las
   noches ocupadas de cada habitación son de ejemplo y deterministas por año.
   Precios de la ficha oficial de Fuentes del Narcea: doble 45 € (baja) y
   50 € (alta), supletoria 15 €. Qué es temporada alta no lo dice: SUPUESTO
   Semana Santa, del 1 de julio al 15 de septiembre y del 23 de diciembre al
   6 de enero. Con más de dos personas por habitación se suma una supletoria
   por habitación (hay dos en la casa).
   El botón final lleva a SU ficha de Booking (sin aid ni label) con
   checkin, checkout, group_adults, group_children y no_rooms (los nombres
   que se comprobaron en Booking para C'Ambrosio el 2026-12-09 y que usa
   Cabañas Huma).
   window.CECILIA.reserva.fijar(entrada, salida): lo usa «Muniellos».
   ------------------------------------------------------------------ */
const raiz = document.getElementById('motor');
if (raiz) iniciar();

function iniciar() {
  const C = window.CECILIA_CONFIG || {};
  const BAJA = C.precioBaja || 45, ALTA = C.precioAlta || 50, SUP = C.precioSupletoria || 15;
  const SUPLETORIAS = C.supletorias ?? 2;
  const MIN = C.minNoches || 1, MESES = 13;
  const BOOKING = C.booking || 'https://www.booking.com/hotel/es/casa-maria-cecilia.es.html';
  const EMAIL = C.email || 'casamariacecilia@hotmail.com';
  const reparto = C.reparto || C.repartoSupuesto || { matrimonio: 3, 'dos-camas': 2 };
  const HABS = [];
  Object.entries(reparto).forEach(([tipo, n]) => { for (let i = 0; i < n; i++) HABS.push({ id: HABS.length + 1, tipo }); });

  /* ---------- fechas como claves 'aaaa-mm-dd' ---------- */
  const dos = n => String(n).padStart(2, '0');
  const clave = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const fecha = k => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d); };
  const suma = (k, n) => { const d = fecha(k); d.setDate(d.getDate() + n); return clave(d); };
  const noches = (a, b) => Math.round((fecha(b) - fecha(a)) / 864e5);
  const HOY = clave(new Date());
  const fLarga = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
  const fCorta = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
  const fMes = new Intl.DateTimeFormat('es-ES', { month: 'long', year: 'numeric' });
  const eur = n => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace('.', ',')).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' €';

  function pascua(y) {   // domingo de Pascua (algoritmo de Meeus)
    const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    return clave(new Date(y, Math.floor((h + l - 7 * m + 114) / 31) - 1, ((h + l - 7 * m + 114) % 31) + 1));
  }
  /* temporada alta (SUPUESTO): Semana Santa (noches del jueves al domingo), 1 jul - 15 sep, 23 dic - 6 ene */
  const altaCache = new Map();
  function esAlta(k) {
    const y = +k.slice(0, 4), md = k.slice(5);
    if (md >= '07-01' && md <= '09-15') return true;
    if (md >= '12-23' || md <= '01-06') return true;
    if (!altaCache.has(y)) { const p = pascua(y); altaCache.set(y, [suma(p, -3), p]); }
    const [a, b] = altaCache.get(y);
    return k >= a && k < b;
  }
  const precioNoche = k => (esAlta(k) ? ALTA : BAJA);

  /* ---------- noches ocupadas DE EJEMPLO, por habitación (deterministas por año) ---------- */
  function azar(s) { return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  const ocupadas = new Map(HABS.map(h => [h.id, new Set()]));
  {
    const y0 = +HOY.slice(0, 4);
    HABS.forEach(hab => {
      const set = ocupadas.get(hab.id);
      for (const y of [y0, y0 + 1]) {
        const r = azar(y * 2654435761 + hab.id * 131);
        const tomar = (k, c) => { for (let i = 0; i < c; i++) set.add(suma(k, i)); };
        for (let k = `${y}-01-01`; k <= `${y}-12-31`; k = suma(k, 1)) {
          const dia = fecha(k).getDay();
          if (dia === 5 && r() < .42) tomar(k, 2);                             // fines de semana
          if (dia === 2 && r() < .07) tomar(k, 1 + Math.floor(r() * 3));       // alguna noche entre semana
        }
        if (r() < .7) tomar(suma(pascua(y), -3), 3);                           // Semana Santa
        let k = `${y}-07-${dos(3 + hab.id)}`;                                   // verano bastante lleno
        while (k < `${y}-09-10`) { const c = 2 + Math.floor(r() * 4); tomar(k, c); k = suma(k, c + (r() < .45 ? 1 + Math.floor(r() * 3) : 0)); }
        if (r() < .6) tomar(`${y}-12-30`, 3);                                  // fin de año
        if (r() < .5) tomar(`${y}-10-${dos(8 + Math.floor(r() * 18))}`, 2);    // otoño, Muniellos en color
      }
    });
  }

  /* ---------- estado ---------- */
  const elTipo = () => (raiz.querySelector('input[name="tipo"]:checked') || {}).value || '';
  const selHab = document.getElementById('motor-hab'), selPer = document.getElementById('motor-adultos');
  const nHab = () => +selHab.value;
  const candidatas = () => HABS.filter(h => !elTipo() || h.tipo === elTipo());
  const libresEn = k => candidatas().filter(h => !ocupadas.get(h.id).has(k));
  const libresTramo = (a, b) => candidatas().filter(h => { for (let k = a; k < b; k = suma(k, 1)) if (ocupadas.get(h.id).has(k)) return false; return true; });
  const cabe = k => libresEn(k).length >= nHab();
  const cabeTramo = (a, b) => libresTramo(a, b).length >= nHab();

  let mes = new Date(); mes.setDate(1);
  const mes0 = new Date(mes), mesTope = new Date(mes); mesTope.setMonth(mesTope.getMonth() + MESES - 1);
  let entrada = null, salida = null, foco = null;
  const cal = document.getElementById('motor-cal'), resumen = document.getElementById('motor-resumen');
  const booking = document.getElementById('motor-booking'), correo = document.getElementById('motor-correo');
  const notaSup = document.getElementById('motor-nota-sup');
  const verDos = () => cal.clientWidth >= 620;

  function opcionesPersonas() {
    const tope = 2 * nHab() + Math.min(SUPLETORIAS, nHab());
    const antes = +selPer.value || 2;
    selPer.innerHTML = Array.from({ length: tope }, (_, i) => `<option value="${i + 1}">${i + 1}</option>`).join('');
    selPer.value = String(Math.min(Math.max(antes, 1), tope));
  }
  const supletorias = () => Math.max(0, +selPer.value - 2 * nHab());

  function pintar() {
    const nMeses = verDos() ? 2 : 1;
    const bloques = [];
    for (let m = 0; m < nMeses; m++) {
      const d = new Date(mes); d.setMonth(d.getMonth() + m);
      bloques.push(mesHTML(d, m === 0, m === nMeses - 1));
    }
    cal.innerHTML = `<div class="cal-meses" style="grid-template-columns:repeat(${nMeses},minmax(0,1fr))">${bloques.join('')}</div>
      <p class="cal-leyenda"><span>Tachado: sin sitio (ejemplo)</span><span>Recuadro: quedan justas</span><span>Raya ocre: temporada alta (supuesto)</span></p>`;
    cal.querySelector('[data-mes="-1"]')?.addEventListener('click', () => mover(-1));
    cal.querySelector('[data-mes="1"]')?.addEventListener('click', () => mover(1));
    const enfocable = cal.querySelector(`[data-k="${foco}"]:not(:disabled)`) || cal.querySelector('.cal-dia.es-entrada') || cal.querySelector('.cal-dia:not(:disabled)');
    if (enfocable) enfocable.tabIndex = 0;
  }
  function mesHTML(d, primero, ultimo) {
    const y = d.getFullYear(), m = d.getMonth();
    const hueco = (new Date(y, m, 1).getDay() + 6) % 7, dias = new Date(y, m + 1, 0).getDate();
    let h = `<div class="cal-mes"><div class="cal-cabeza">
      ${primero ? `<button class="cal-nav" type="button" data-mes="-1" aria-label="Mes anterior" ${mes <= mes0 ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-izquierda"/></svg></button>` : '<span></span>'}
      <p>${fMes.format(d)}</p>
      ${ultimo ? `<button class="cal-nav" type="button" data-mes="1" aria-label="Mes siguiente" ${d >= mesTope ? 'disabled' : ''}><svg class="ico" aria-hidden="true" focusable="false"><use href="#i-derecha"/></svg></button>` : '<span></span>'}
    </div><div class="cal-rejilla" role="group" aria-label="${fMes.format(d)}">`;
    for (const s of ['lu', 'ma', 'mi', 'ju', 'vi', 'sá', 'do']) h += `<span class="cal-sem" aria-hidden="true">${s}</span>`;
    for (let i = 0; i < hueco; i++) h += '<span class="cal-vacio"></span>';
    for (let di = 1; di <= dias; di++) {
      const k = `${y}-${dos(m + 1)}-${dos(di)}`;
      const pasado = k < HOY, hay = cabe(k), libres = libresEn(k).length;
      // como salida vale un día sin sitio (esa noche ya no es tuya)
      const vale = !pasado && (hay || (entrada && !salida && k > entrada && cabeTramo(entrada, k)));
      const cls = ['cal-dia'];
      if (pasado) cls.push('es-pasado'); else if (!hay) cls.push('es-ocupado'); else if (libres === nHab()) cls.push('es-pocas');
      if (!pasado && esAlta(k)) cls.push('es-alta');
      if (k === entrada) cls.push('es-entrada');
      if (k === salida) cls.push('es-salida');
      if (entrada && salida && k > entrada && k < salida) cls.push('es-tramo');
      const estado = pasado ? ', pasado' : !hay ? ', sin sitio' : libres === nHab() ? ', quedan justas' : ', libre';
      const etiqueta = `${fLarga.format(fecha(k))}${estado}${!pasado && esAlta(k) ? ', temporada alta' : ''}${k === entrada ? ', llegada' : ''}${k === salida ? ', salida' : ''}`;
      h += `<button type="button" class="${cls.join(' ')}" data-k="${k}" tabindex="-1" aria-label="${etiqueta}" aria-pressed="${k === entrada || k === salida}" ${vale ? '' : 'disabled'}>${di}</button>`;
    }
    return h + '</div></div>';
  }
  function mover(n) {
    const d = new Date(mes); d.setMonth(d.getMonth() + n);
    if (d < mes0 || d > mesTope) return;
    mes = d; pintar();
  }
  function irAMes(k) {
    const d = fecha(k); let m = new Date(d.getFullYear(), d.getMonth(), 1);
    if (m < mes0) m = new Date(mes0); if (m > mesTope) m = new Date(mesTope);
    mes = m;
  }

  function elegir(k) {
    if (!entrada || salida || k <= entrada) { entrada = cabe(k) ? k : null; salida = null; }
    else if (noches(entrada, k) < MIN) { aviso(`Mínimo ${MIN} noches (supuesto de la simulación).`); return; }
    else if (!cabeTramo(entrada, k)) { entrada = cabe(k) ? k : null; salida = null; }
    else salida = k;
    foco = k;
    pintar(); contar();
    cal.querySelector(`[data-k="${k}"]`)?.focus();
  }
  function aviso(t) { resumen.innerHTML = `<p>${t}</p>`; }
  const habTexto = () => `${nHab()} ${nHab() === 1 ? 'habitación' : 'habitaciones'}${elTipo() ? (elTipo() === 'matrimonio' ? ' de matrimonio' : ' de dos camas') : ''}`;
  const perTexto = () => `${selPer.value} ${+selPer.value === 1 ? 'persona' : 'personas'}`;
  function enlaces() {
    const q = new URLSearchParams();
    if (entrada && salida) { q.set('checkin', entrada); q.set('checkout', salida); }
    q.set('group_adults', selPer.value); q.set('group_children', '0'); q.set('no_rooms', String(nHab()));
    booking.href = `${BOOKING}?${q}`;
    const asunto = entrada && salida ? `Reserva: del ${fLarga.format(fecha(entrada))} al ${fLarga.format(fecha(salida))}` : 'Reserva';
    const cuerpo = entrada && salida
      ? `Hola, Gloria y Toño. ¿Tenéis ${habTexto()} libre${nHab() === 1 ? '' : 's'} del ${fLarga.format(fecha(entrada))} al ${fLarga.format(fecha(salida))} para ${perTexto()}? Gracias.`
      : `Hola, Gloria y Toño. Quería preguntar por ${habTexto()} para ${perTexto()}. `;
    correo.href = `mailto:${EMAIL}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  }
  function contar() {
    const sup = supletorias();
    notaSup.hidden = !sup;
    if (sup) notaSup.textContent = `Con ${perTexto()} en ${nHab() === 1 ? 'una habitación' : nHab() + ' habitaciones'} hace falta ${sup === 1 ? 'una cama supletoria' : sup + ' camas supletorias'} (${eur(SUP)} la noche cada una).`;
    enlaces();
    if (!entrada) { aviso('Elige el día de llegada.'); return; }
    if (!salida) { aviso(`Llegada el ${fLarga.format(fecha(entrada))}. Ahora, el día de salida.`); return; }
    const n = noches(entrada, salida);
    let nBaja = 0, nAlta = 0;
    for (let k = entrada; k < salida; k = suma(k, 1)) (esAlta(k) ? nAlta++ : nBaja++);
    const total = nHab() * (nBaja * BAJA + nAlta * ALTA) + sup * n * SUP;
    const lineas = [];
    if (nBaja) lineas.push(`<p>${nBaja} ${nBaja === 1 ? 'noche' : 'noches'} de temporada baja × ${eur(BAJA)}${nHab() > 1 ? ` × ${nHab()} habitaciones` : ''}</p>`);
    if (nAlta) lineas.push(`<p>${nAlta} ${nAlta === 1 ? 'noche' : 'noches'} de temporada alta × ${eur(ALTA)}${nHab() > 1 ? ` × ${nHab()} habitaciones` : ''}</p>`);
    if (sup) lineas.push(`<p>Supletoria${sup > 1 ? 's' : ''}: ${n} × ${eur(SUP)}${sup > 1 ? ` × ${sup}` : ''}</p>`);
    resumen.innerHTML = `<p>${fCorta.format(fecha(entrada))} a ${fCorta.format(fecha(salida))}, ${habTexto()}, ${perTexto()}</p>
      ${lineas.join('')}
      <p class="motor-total"><span>Total de ejemplo</span><span class="precio-ejemplo">${eur(total)}</span></p>`;
  }

  raiz.querySelectorAll('input[name="tipo"]').forEach(i => i.addEventListener('change', revisar));
  selHab.addEventListener('change', () => { opcionesPersonas(); revisar(); });
  selPer.addEventListener('change', contar);
  // con otra habitación o más habitaciones puede no caber lo elegido: se vuelve a empezar
  function revisar() {
    if (entrada && (!cabe(entrada) || (salida && !cabeTramo(entrada, salida)))) { entrada = null; salida = null; }
    pintar(); contar();
  }
  cal.addEventListener('click', e => { const b = e.target.closest('.cal-dia'); if (b && !b.disabled) elegir(b.dataset.k); });
  cal.addEventListener('keydown', e => {
    const b = e.target.closest('.cal-dia'); if (!b) return;
    const pasos = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!pasos) return;
    e.preventDefault();
    let k = b.dataset.k;
    for (let i = 0; i < 60; i++) {
      k = suma(k, pasos);
      const otro = cal.querySelector(`[data-k="${k}"]`);
      if (!otro) {   // cambia de mes
        const d = fecha(k);
        if (d < mes0 || d > new Date(mesTope.getFullYear(), mesTope.getMonth() + 1, 0)) return;
        mes = new Date(d.getFullYear(), d.getMonth() - (pasos > 0 && verDos() ? 1 : 0), 1);
        if (mes < mes0) mes = new Date(mes0);
        foco = k; pintar();
        const n = cal.querySelector(`[data-k="${k}"]`);
        if (n && !n.disabled) { n.tabIndex = 0; n.focus(); return; }
        continue;
      }
      if (!otro.disabled) { b.tabIndex = -1; otro.tabIndex = 0; otro.focus(); foco = k; return; }
    }
  });
  let dosAntes = null;
  new ResizeObserver(() => { const v = verDos(); if (v !== dosAntes) { dosAntes = v; pintar(); } }).observe(cal);

  /** pone llegada y salida desde fuera (Muniellos). Si en el ejemplo no hay sitio, lo dice y deja la llegada. */
  function fijar(a, b) {
    if (!a || !b || b <= a || a < HOY) return false;
    irAMes(a); foco = a;
    if (cabeTramo(a, b)) { entrada = a; salida = b; pintar(); contar(); return true; }
    entrada = cabe(a) ? a : null; salida = null; pintar(); contar();
    aviso(`En este ejemplo no hay sitio del ${fLarga.format(fecha(a))} al ${fLarga.format(fecha(b))}. Prueba otra habitación u otras noches.`);
    return false;
  }

  window.CECILIA = window.CECILIA || {};
  window.CECILIA.reserva = { fijar, cabe, cabeTramo, ocupadas, esAlta, habitaciones: HABS };
  opcionesPersonas(); selPer.value = '2';
  pintar(); contar();
}
