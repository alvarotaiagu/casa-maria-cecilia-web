/* ------------------------------------------------------------------
   El cielo y las luces: cúpula (degradado + halo + disco del sol +
   estrellas), la luna con su fase de hoy, el sol o la luna como luz
   direccional con sombra sobre todo el valle (el monte se hace sombra a
   sí mismo: en diciembre el sol bajo deja el fondo del Narcea a la
   sombra buena parte del día) y la bruma.
   Colores de luz.js, ángulos de sol.js. El mundo va en la cuadrícula
   UTM 29: el norte verdadero cae `conv` grados al oeste del de la
   cuadrícula (≈ 1,6° en la casa), así que a cada acimut se le resta.

   Sombras (regla de feedback_sombra_3d_parpadea): la dirección de la
   luz solo cambia en moverLuz(), y escena.js la llama en el mismo
   fotograma en que pide renderer.shadowMap.needsUpdate.
   ------------------------------------------------------------------ */
import { luz } from './luz.js?v=1';

const VERT = `varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position = p.xyww;
}`;
const FRAG = `uniform vec3 uCen; uniform vec3 uHor; uniform vec3 uBrillo; uniform vec3 uSol; uniform float uNoche; uniform float uSolVis;
varying vec3 vDir;
float hash(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  vec3 col = mix(uHor, uCen, pow(smoothstep(-.02, .55, h), .62));
  float sd = max(dot(d, uSol), 0.0);
  col += uBrillo * (pow(sd, 5.0) * .32 + pow(sd, 48.0) * .5) * uSolVis;
  col += vec3(1.0, .93, .82) * smoothstep(.99955, .99975, sd) * 3.0 * step(-.01, uSol.y);
  if (uNoche > .01) {
    vec3 q = d * 260.0, id = floor(q), f = fract(q) - .5;
    float n = hash(id);
    float est = step(.9972, n) * smoothstep(.22, .0, length(f)) * smoothstep(.0, .18, h);
    col += vec3(.85, .9, 1.0) * est * uNoche * (.45 + .9 * hash(id + 7.0));
  }
  col = mix(col, uHor * .82, smoothstep(.0, -.12, h));
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

function texturaLuna(THREE, fase) {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), r = 50;
  const halo = x.createRadialGradient(64, 64, r * .9, 64, 64, 64);
  halo.addColorStop(0, 'rgba(210,220,255,.28)'); halo.addColorStop(1, 'rgba(210,220,255,0)');
  x.fillStyle = halo; x.fillRect(0, 0, 128, 128);
  x.fillStyle = 'rgba(70,78,98,.55)'; x.beginPath(); x.arc(64, 64, r, 0, Math.PI * 2); x.fill();
  const creciente = fase < .5, k = Math.cos(fase * 2 * Math.PI);
  x.fillStyle = '#eef0ea';
  x.beginPath();
  x.arc(64, 64, r, -Math.PI / 2, Math.PI / 2, !creciente);
  x.ellipse(64, 64, Math.abs(k) * r, r, 0, Math.PI / 2, -Math.PI / 2, (k > 0) === creciente);
  x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crearCielo(THREE, { escena, renderer, chico, conv = 0 }) {
  const u = {
    uCen: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uBrillo: { value: new THREE.Color() },
    uSol: { value: new THREE.Vector3(0, 1, 0) }, uNoche: { value: 0 }, uSolVis: { value: 1 },
  };
  const cupula = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24),
    new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: false }));
  cupula.scale.setScalar(150000);
  cupula.frustumCulled = false;
  cupula.renderOrder = -1;
  escena.add(cupula);

  const lunaMat = new THREE.SpriteMaterial({ transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const lunaS = new THREE.Sprite(lunaMat);
  lunaS.scale.setScalar(3200);
  escena.add(lunaS);
  let faseHecha = -1;

  const sol = new THREE.DirectionalLight(0xffffff, 2);
  sol.castShadow = true;
  // la sombra cubre la caja entera (18,5 × 15 km): ~10 m por texel en escritorio; la luz está a 40 km
  sol.shadow.mapSize.set(chico ? 1024 : 2048, chico ? 1024 : 2048);
  Object.assign(sol.shadow.camera, { left: -11000, right: 11000, top: 11000, bottom: -11000, near: 100, far: 90000 });
  sol.shadow.camera.updateProjectionMatrix();
  sol.shadow.bias = -.0006; sol.shadow.normalBias = chico ? 40 : 22;
  escena.add(sol, sol.target);
  const cielo = new THREE.HemisphereLight(0xbfd2e8, 0x4a4030, 1);
  escena.add(cielo);
  escena.fog = new THREE.FogExp2(0xcfdde8, 1.6e-5);

  const dir = (az, alt) => {
    const a = (az - conv) * Math.PI / 180, e = alt * Math.PI / 180;
    return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  };
  const srgb = (c, rgb) => c.setRGB(rgb[0], rgb[1], rgb[2], THREE.SRGBColorSpace);
  const deLuna = (so, lu) => so.alt < -4 && lu.alt > 2;

  /** Colores, exposición, intensidades y la luna (cada fotograma si hace falta). Devuelve la tabla de luz. */
  function poner(so, lu) {
    const L = luz(so.alt);
    srgb(u.uCen.value, L.cen); srgb(u.uHor.value, L.hor); srgb(u.uBrillo.value, L.brillo);
    u.uSol.value.copy(dir(so.az, so.alt)); u.uNoche.value = L.noche;
    u.uSolVis.value = Math.min(1, Math.max(0, (so.alt + 8) / 8));
    escena.fog.color.copy(u.uHor.value).multiplyScalar(.95);
    escena.fog.density = 1.6e-5 * (1 + .4 * L.noche);
    renderer.toneMappingExposure = L.exp;
    const lunaLuz = deLuna(so, lu);
    srgb(sol.color, lunaLuz ? [.66, .74, .92] : L.sol);
    sol.intensity = lunaLuz ? .12 + .38 * lu.fraccion : L.i;
    srgb(cielo.color, L.hc); srgb(cielo.groundColor, L.hs);
    // r155+ (luces físicas): la luz de cielo necesita más que en la tabla, y más de noche
    cielo.intensity = L.hi * (2.4 + .8 * L.noche);
    lunaS.visible = lu.alt > -2 && L.noche > .05;
    lunaS.position.copy(dir(lu.az, lu.alt)).multiplyScalar(100000);
    lunaMat.opacity = Math.min(1, L.noche * 1.4);
    const f = Math.round(lu.fase * 40) / 40;
    if (f !== faseHecha) { lunaMat.map?.dispose(); lunaMat.map = texturaLuna(THREE, f); lunaMat.needsUpdate = true; faseHecha = f; }
    return L;
  }

  /** La dirección de la luz y si da sombra: SOLO en el fotograma que rehace la sombra */
  function moverLuz(so, lu, centro) {
    const lunaLuz = deLuna(so, lu);
    const d = lunaLuz ? dir(lu.az, lu.alt) : (so.alt > -2 ? dir(so.az, so.alt) : dir(lu.az, lu.alt));
    sol.target.position.copy(centro);
    sol.position.copy(d).multiplyScalar(40000).add(centro);
    sol.target.updateMatrixWorld();
    sol.castShadow = sol.intensity > .08 && d.y > .07;     // sin sombra con la luz a menos de ~4° (se estira y barre el valle)
  }
  return { poner, moverLuz, cupula, sol, cielo, uniforms: u };
}
