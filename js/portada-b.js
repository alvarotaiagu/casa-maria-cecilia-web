/* ------------------------------------------------------------------
   Casa María Cecilia · portada B · «Entre hortensias» (agente Web)
   La foto de la fachada partida en dos capas: las hortensias del jardín
   recortadas delante (img/hortensias-*.webp) y la casa detrás
   (img/casa-fondo-*.webp). El nombre va entre las dos. Al bajar, las
   hortensias se acercan y se apartan, como al cruzar el jardín, y queda la
   casa. Con el ratón las capas se separan un poco (paralaje); con el dedo,
   arrastrando de lado, se separan de verdad y vuelven con muelle al soltar
   (touch-action: pan-y: el scroll vertical no se roba).
   Portado del boceto ref/bocetos/js/b.js. Arreglos:
   - detrás de las flores ya no asoma «una mancha rosa borrosa con borde»:
     el fondo se rehízo sin el macizo (scripts/imagenes.py);
   - en el móvil el nombre ya no cae sobre la fachada: va arriba, sobre el
     monte oscuro (css/portada-b.css).
   Solo transform y opacity, sin filtros por fotograma. El bucle se para
   fuera de pantalla y con la pestaña oculta (portada-comun.js).
   Exporta HTML (su marcado) y montar(seccion) → desmontar().
   ------------------------------------------------------------------ */
import { vista, quieto, suave, mezcla, progreso, recursos } from './portada-comun.js';

/* El marcado de la portada B (lo pone main.js; scripts/quitar-portada.mjs b lo copia a index.html). */
export const HTML = `<div class="portada-b">
  <div class="pb-fijo">
    <img class="pb-capa pb-fondo" src="img/casa-fondo-1280.webp" srcset="img/casa-fondo-800.webp 800w, img/casa-fondo-1280.webp 1280w" sizes="100vw" width="1280" height="853" alt="La casa, con la planta baja de piedra, el piso alto verde y la galería de madera, detrás del macizo de hortensias rosas y malvas del jardín" fetchpriority="high">
    <div class="pb-velo-arriba" aria-hidden="true"></div>
    <h1 class="pb-rotulo"><span class="pb-casa">Casa</span> <span class="pb-nombre">María Cecilia</span></h1>
    <img class="pb-capa pb-delante" src="img/hortensias-1280.webp" srcset="img/hortensias-800.webp 800w, img/hortensias-1280.webp 1280w" sizes="100vw" width="1280" height="853" alt="" aria-hidden="true">
    <div class="pb-velo-abajo" aria-hidden="true"></div>
    <div class="pb-texto pb-t0">
      <p>Casa de aldea en Vega de Rengos, cerca de Muniellos. Cinco habitaciones dobles y el desayuno casero de Gloria.</p>
      <div class="botones">
        <a class="boton" href="#reservar">Ver fechas</a>
        <a class="boton claro" href="#habitaciones">Las habitaciones</a>
      </div>
    </div>
    <div class="pb-texto pb-t1" aria-hidden="true">
      <p class="pb-tit">Piedra abajo, verde arriba</p>
      <p>La galería de madera, el césped y las hortensias del jardín. Restaurada sin perder su estructura de aldea.</p>
    </div>
  </div>
  <!-- con movimiento reducido (o sin JS) el paso por el jardín se cuenta con una foto quieta -->
  <div class="pb-quietos">
    <figure>
      <img src="img/fachada-800.webp" alt="La fachada con su galería de madera, el césped y las hortensias" loading="lazy" decoding="async" width="800" height="438">
      <figcaption><b>Piedra abajo, verde arriba.</b> La galería de madera, el césped y las hortensias del jardín. Restaurada sin perder su estructura de aldea.</figcaption>
    </figure>
  </div>
</div>`;

export function montar(seccion) {
  const r = recursos('b');
  const raiz = document.documentElement;
  const caja = seccion.querySelector('.portada-b');
  const fijo = caja.querySelector('.pb-fijo');
  const fondo = fijo.querySelector('.pb-fondo'), delante = fijo.querySelector('.pb-delante');
  const rotulo = fijo.querySelector('.pb-rotulo'), velo = fijo.querySelector('.pb-velo-abajo');
  const t0 = fijo.querySelector('.pb-t0'), t1 = fijo.querySelector('.pb-t1');
  raiz.classList.add('b-montada');
  const desmontar = () => {
    r.liberar();
    raiz.classList.remove('b-montada', 'b-lista');
    [fondo, delante, rotulo, velo, t0, t1].forEach(el => el && el.removeAttribute('style'));
  };
  if (quieto() || !raiz.classList.contains('con-movimiento')) { raiz.classList.add('b-lista'); return desmontar; }

  /* la mano: ratón = paralaje suave; dedo = arrastre lateral que separa las capas y vuelve con muelle */
  const mano = { x: 0, y: 0, ax: 0, ay: 0, v: 0, arrastre: null };
  let despierto = true;
  const despertar = () => { despierto = true; };
  r.on(window, 'pointermove', e => {
    if (e.pointerType === 'mouse') { mano.ax = e.clientX / vista.ancho - .5; mano.ay = e.clientY / vista.alto - .5; despertar(); }
  }, { passive: true });
  r.on(fijo, 'pointerdown', e => {
    if (e.pointerType === 'mouse' || e.target.closest('a, button')) return;
    mano.arrastre = { x0: e.clientX, id: e.pointerId, base: mano.ax };
    despertar();
  });
  r.on(fijo, 'pointermove', e => {
    const a = mano.arrastre; if (!a || e.pointerId !== a.id) return;
    // de -1 a 1 a lo ancho de la pantalla, con resistencia al final
    const d = (e.clientX - a.x0) / (vista.ancho * .5);
    mano.ax = Math.max(-1.2, Math.min(1.2, a.base + d * .9));
    despertar();
  }, { passive: true });
  const soltar = e => { const a = mano.arrastre; if (!a || e.pointerId !== a.id) return; mano.arrastre = null; mano.ax = 0; mano.ay = 0; despertar(); };
  r.on(fijo, 'pointerup', soltar);
  r.on(fijo, 'pointercancel', soltar);

  // entrada: las hortensias suben un poco y el nombre aparece detrás de ellas
  if (delante.animate) {
    r.anima(delante, [{ translate: '0 6%' }, { translate: '0 0' }], { duration: 1600, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
    r.anima(rotulo, [{ opacity: 0, translate: '0 3rem' }, { opacity: 1, translate: '0 0' }], { duration: 1400, delay: 250, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' });
  }

  let pAntes = -1;
  r.bucle(fijo, () => {
    const p = progreso(caja);
    // muelle: con el dedo la mano va pegada; al soltar, vuelve a 0 con un rebote corto
    if (mano.arrastre) { mano.x += (mano.ax - mano.x) * .35; mano.v = 0; }
    else { mano.v = (mano.v + (mano.ax - mano.x) * .09) * .78; mano.x += mano.v; }
    mano.y += (mano.ay - mano.y) * .06;
    const quietoYa = Math.abs(mano.ax - mano.x) < .0005 && Math.abs(mano.v) < .0005 && Math.abs(mano.ay - mano.y) < .0005;
    if (!despierto && quietoYa && Math.abs(p - pAntes) < 1e-4) return;   // nada cambia: no se toca el DOM
    if (quietoYa) despierto = false;
    pAntes = p;
    const k = suave(0, .7, p);
    const movil = vista.ancho <= 760;
    // de partida, el macizo nítido algo más bajo que en la foto: detrás asoma el jardín en sombra
    const base = movil ? 2 : 5.5;
    const sD = mezcla(1.02, 1.6, k);
    const sep = movil ? 70 : 34;   // cuánto separa la mano las capas (px por unidad)
    delante.style.transform = `translate3d(${(-mano.x * sep).toFixed(1)}px, ${(base + k * 20 - mano.y * 1.2).toFixed(2)}%, 0) scale(${sD.toFixed(4)})`;
    delante.style.opacity = (1 - suave(.52, .72, p)).toFixed(3);
    const sF = mezcla(1.03, 1.12, suave(.05, .9, p));
    fondo.style.transform = `translate3d(${(mano.x * sep * .22).toFixed(1)}px, ${(-mano.y * 4).toFixed(1)}px, 0) scale(${sF.toFixed(4)})`;
    const rr = suave(.06, .4, p);
    rotulo.style.transform = `translate3d(${(-mano.x * sep * .4).toFixed(1)}px, ${(-rr * vista.alto * .22 - mano.y * 6).toFixed(1)}px, 0)`;
    rotulo.style.opacity = (1 - rr).toFixed(3);
    const a0 = suave(.01, .14, p);
    t0.style.opacity = (1 - a0).toFixed(3); t0.style.visibility = a0 > .99 ? 'hidden' : '';
    velo.style.opacity = mezcla(1, .7, a0).toFixed(3);
    const a1 = suave(.64, .8, p);
    t1.style.opacity = a1.toFixed(3); t1.style.transform = `translateY(${((1 - a1) * 30).toFixed(1)}px)`;
  });
  // al volver a la pestaña o al cambiar de tamaño de verdad, se repinta una vez
  r.alCambiar(despertar);
  r.raf(() => raiz.classList.add('b-lista'));
  return desmontar;
}
