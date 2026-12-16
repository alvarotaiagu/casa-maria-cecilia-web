/* ------------------------------------------------------------------
   Casa María Cecilia · portada-comun.js (agente Web; lo usan las dos portadas)
   Lo que comparten A «El azulejo» y B «Entre hortensias» (receta de Cabañas Huma):
   - las medidas de la vista (el alto NO se rehace con la barra del móvil),
   - cuentas de encaje (object-fit: cover con un punto de interés) y de progreso,
   - `recursos(nombre)`: cada portada pide sus bucles, oyentes, observadores y
     temporizadores por aquí, y `liberar()` los suelta todos. Así cambiar de
     portada en vivo no deja nada vivo de la anterior (lo mide verificar.mjs con
     `inventario()`).
   Cada portada exporta `montar(seccion) → desmontar()`.
   ------------------------------------------------------------------ */

export const vista = { ancho: innerWidth, alto: innerHeight };
const avisos = new Set();
addEventListener('resize', () => {
  // la barra del navegador del móvil cambia solo el alto y poco: no se rehace nada
  if (innerWidth === vista.ancho && Math.abs(innerHeight - vista.alto) < 160) return;
  vista.ancho = innerWidth; vista.alto = innerHeight;
  document.documentElement.style.setProperty('--alto', vista.alto + 'px');
  avisos.forEach(f => f(vista));
});

export const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const suave = (a, b, t) => { t = Math.min(1, Math.max(0, (t - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mezcla = (a, b, t) => a + (b - a) * t;
export const limita = (t, a = 0, b = 1) => Math.min(b, Math.max(a, t));

/** encaja una imagen como object-fit: cover dentro de (vw × vh) con un punto de interés (fx, fy en 0..1) */
export function cubrir(iw, ih, vw, vh, fx, fy, zoom = 1) {
  const s = Math.max(vw / iw, vh / ih) * zoom;
  const w = iw * s, h = ih * s;
  let x = vw / 2 - fx * w, y = vh / 2 - fy * h;
  x = Math.min(0, Math.max(vw - w, x));
  y = Math.min(0, Math.max(vh - h, y));
  return { s, x, y, w, h };
}

/** progreso 0..1 de una sección con su hijo fijado (sticky). Se lee dentro de un fotograma, nunca en un oyente de scroll. */
export function progreso(seccion) {
  const r = seccion.getBoundingClientRect();
  const recorrido = r.height - vista.alto;
  return recorrido > 0 ? limita(-r.top / recorrido) : 0;
}

export function carga(src) {
  return new Promise((ok, mal) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = mal; i.src = src; });
}

/* ---------- registro de recursos de una portada ---------- */
const vivos = new Set();
export function recursos(nombre) {
  const r = {
    nombre, rafs: new Set(), oyentes: [], observadores: [], cambios: [], temporizadores: new Set(), animaciones: new Set(), vivo: true,
    /** pide un fotograma; si la portada ya se desmontó, no hace nada */
    raf(f) {
      if (!r.vivo) return 0;
      const id = requestAnimationFrame(t => { r.rafs.delete(id); if (r.vivo) f(t); });
      r.rafs.add(id); return id;
    },
    on(obj, ev, f, op) { obj.addEventListener(ev, f, op); r.oyentes.push([obj, ev, f, op]); },
    observar(obs) { r.observadores.push(obs); return obs; },
    alCambiar(f) { avisos.add(f); r.cambios.push(f); },
    espera(f, ms) { const id = setTimeout(() => { r.temporizadores.delete(id); if (r.vivo) f(); }, ms); r.temporizadores.add(id); return id; },
    /** una animación de la Web Animations API que se cancela al desmontar */
    anima(el, fotogramas, op) { const a = el.animate(fotogramas, op); r.animaciones.add(a); a.finished.then(() => r.animaciones.delete(a), () => r.animaciones.delete(a)); return a; },
    /** repite f(t) en cada fotograma mientras `el` está cerca de la pantalla y la pestaña se ve */
    bucle(el, f) {
      let cerca = false, id = 0, andando = false;
      const paso = t => { if (!andando) return; f(t); id = r.raf(paso); };
      const decide = () => {
        const debe = r.vivo && cerca && !document.hidden;
        if (debe && !andando) { andando = true; id = r.raf(paso); }
        else if (!debe && andando) { andando = false; cancelAnimationFrame(id); r.rafs.delete(id); }
      };
      r.observar(new IntersectionObserver(([e]) => { cerca = e.isIntersecting; decide(); }, { rootMargin: '200px 0px' })).observe(el);
      r.on(document, 'visibilitychange', decide);
      return { forzar: () => f(performance.now()) };
    },
    liberar() {
      r.vivo = false;
      r.rafs.forEach(id => cancelAnimationFrame(id)); r.rafs.clear();
      r.temporizadores.forEach(id => clearTimeout(id)); r.temporizadores.clear();
      r.animaciones.forEach(a => a.cancel()); r.animaciones.clear();
      r.oyentes.forEach(([o, ev, f, op]) => o.removeEventListener(ev, f, op)); r.oyentes = [];
      r.observadores.forEach(o => o.disconnect()); r.observadores = [];
      r.cambios.forEach(f => avisos.delete(f)); r.cambios = [];
      vivos.delete(r);
    },
    /** lo que sigue vivo (para verificar.mjs) */
    cuenta() { return { rafs: r.rafs.size, oyentes: r.oyentes.length, observadores: r.observadores.length, cambios: r.cambios.length, temporizadores: r.temporizadores.size, animaciones: r.animaciones.size }; },
  };
  vivos.add(r);
  return r;
}
/** lo que siguen teniendo vivo todas las portadas montadas: { a: {...}, b: {...} } */
export function inventario() {
  const o = {};
  vivos.forEach(r => { o[r.nombre] = r.cuenta(); });
  return o;
}
