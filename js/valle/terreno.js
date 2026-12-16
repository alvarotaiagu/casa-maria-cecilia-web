/* ------------------------------------------------------------------
   El relieve de la casa a Muniellos: carga lo que deja
   scripts/valle-datos.py en img/valle/ y monta tres mallas, de gruesa
   a fina (cada una se hunde 60 m donde la cubre la siguiente):
     - anillo (52 × 52 km, MDT200 a 500 m): las sierras del horizonte,
     - caja (18,5 × 15 km, MDT05 a 40 m; 80 en el móvil): la casa y toda
       la Reserva de Muniellos,
     - cerca (3 km alrededor de la casa, a 10 m; 20 en el móvil).
   El suelo se pinta con los bosques del Mapa Forestal (bosques.png),
   cada especie con su color del día (tabla de bosques.js) y la cota; la
   ortofoto PNOA solo pone el grano (y el color de prados y pueblos). El
   límite de la Reserva de Muniellos va dibujado en el propio suelo.
   Marco: x este, z sur, y = cota − cota de la casa (sin exagerar).
   Relieve MDT05/MDT200 y ortofoto PNOA © IGN (CC BY 4.0); Mapa Forestal
   y espacios protegidos © MITECO (CC BY 4.0). Sin Three.js en
   funcionAltura (la usa la vista previa en Node).
   ------------------------------------------------------------------ */
import { GLSL_MANCHAS, CLASES } from './bosques.js?v=1';

export const ORDEN = ['anillo', 'caja', 'cerca'];

const bilineal = (arr, w, h, fx, fy) => {
  fx = Math.min(w - 1.001, Math.max(0, fx)); fy = Math.min(h - 1.001, Math.max(0, fy));
  const i = Math.floor(fx), j = Math.floor(fy), a = fx - i, b = fy - j;
  const p = (ii, jj) => arr[jj * w + ii] / 10 - 100;
  return (p(i, j) * (1 - a) + p(i + 1, j) * a) * (1 - b) + (p(i, j + 1) * (1 - a) + p(i + 1, j + 1) * a) * b;
};

/** qué rejilla usa cada malla (escritorio o móvil/ligera) */
export const rejillaDe = (meta, clave, chico) => meta.mallas[clave].n[chico ? Math.min(1, meta.mallas[clave].n.length - 1) : 0];

/** los ficheros de cada malla */
export function ficherosTerreno(meta, chico) {
  const f = {};
  for (const c of ORDEN) {
    const [nx, nz] = rejillaDe(meta, c, chico);
    f[c] = { alt: `alt-${c}-${nx}x${nz}.bin`, orto: `orto-${c}-${c === 'anillo' || chico ? 1024 : 2048}.webp` };
  }
  return f;
}

/** la función de alturas (la malla más fina que cubre el punto); alts = { anillo, caja, cerca } en Uint16Array */
export function funcionAltura(meta, alts, chico) {
  const cota = meta.origen.cota;
  const M = ORDEN.map(c => ({ c, ...meta.mallas[c], nn: rejillaDe(meta, c, chico), a: alts[c] })).reverse();
  const ult = M[M.length - 1];
  return function alturaEn(x, z) {
    for (const m of M) {
      if (x >= m.x0 && x <= m.x1 && z >= m.z0 && z <= m.z1) {
        const [nx, nz] = m.nn;
        return bilineal(m.a, nx, nz, (x - m.x0) / (m.x1 - m.x0) * (nx - 1), (z - m.z0) / (m.z1 - m.z0) * (nz - 1)) - cota;
      }
    }
    const [nx, nz] = ult.nn;
    return bilineal(ult.a, nx, nz, (x - ult.x0) / (ult.x1 - ult.x0) * (nx - 1), (z - ult.z0) / (ult.z1 - ult.z0) * (nz - 1)) - cota;
  };
}

function rejilla(THREE, alt, nx, nz, x0, z0, x1, z1, cota, hueco, borde) {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx - 1, nz - 1);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = g.attributes.position;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k), i = k % nx, j = Math.floor(k / nx);
    let y = alt[k] / 10 - 100 - cota;
    if (hueco && x > hueco[0] && x < hueco[2] && z > hueco[1] && z < hueco[3]) y -= 60;
    if (i === 0 || i === nx - 1 || j === 0 || j === nz - 1) y -= borde;
    p.setY(k, y);
  }
  g.computeVertexNormals();
  return g;
}

/** el material del suelo: ortofoto + bosques del día + límite de Muniellos (uniformes compartidos en «comun») */
function materialSuelo(THREE, map, comun) {
  const m = new THREE.MeshLambertMaterial({ map });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, comun);
    sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader
      .replace('#include <project_vertex>', '#include <project_vertex>\n  vMundo = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = `uniform sampler2D uBosques; uniform sampler2D uLimite; uniform sampler2D uFeno;
uniform vec4 uCaja; uniform float uDia; uniform float uCota; uniform float uDestaca; uniform float uLimiteK; uniform vec3 uLimiteCol;
varying vec3 vMundo;
${GLSL_MANCHAS}
vec3 vFeno(float clase, float kb) {
  float u = (clamp(uDia, 1.0, 366.0) - 0.5) / 366.0;
  vec3 a = texture2D(uFeno, vec2(u, (clase * 2.0 + 0.5) / ${CLASES.length * 2}.0)).rgb;
  vec3 b = texture2D(uFeno, vec2(u, (clase * 2.0 + 1.5) / ${CLASES.length * 2}.0)).rgb;
  return mix(a, b, kb);
}
` + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
  {
    vec3 orto = diffuseColor.rgb;
    vec2 uvB = (vMundo.xz - uCaja.xy) / (uCaja.zw - uCaja.xy);
    float dentro = step(0.0, uvB.x) * step(uvB.x, 1.0) * step(0.0, uvB.y) * step(uvB.y, 1.0);
    vec4 t = floor(texture2D(uBosques, uvB) * 255.0 + 0.5);
    float c1 = floor(t.r / 16.0), c2 = t.r - c1 * 16.0, o1 = floor(t.g / 16.0) / 10.0, fcc = (t.g - floor(t.g / 16.0) * 16.0) / 10.0;
    float c = vManchas(vMundo.xz) < o1 ? c1 : c2;
    c *= dentro;
    float kb = clamp((vMundo.y + uCota - 500.0) / 1000.0, 0.0, 1.0);
    vec3 suelo = orto * vFeno(0.0, kb) * 1.08;
    float copa = c >= 1.5 ? clamp(fcc * 1.05 + 0.05, 0.0, 1.0) : (c >= 0.5 ? 0.72 : 0.0);
    float lum = dot(orto, vec3(0.299, 0.587, 0.114));
    vec3 bosque = vFeno(c, kb) * mix(1.0, clamp(lum / 0.09, 0.55, 1.45), 0.55);
    vec3 col = mix(suelo, bosque, copa);
    if (uDestaca >= 0.0) {
      float es = (1.0 - step(0.5, abs(c - uDestaca))) * step(0.3, copa);
      float g = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(mix(vec3(g), col, 0.2) * 0.5, col * 1.3 + 0.015, es);
    }
    float dL = (texture2D(uLimite, uvB).r * 255.0 - 128.0) * 4.0;
    float px = max(fwidth(dL), 1.0);
    float linea = (1.0 - smoothstep(px * 0.9, px * 2.4, abs(dL))) * dentro;
    col = mix(col, uLimiteCol, linea * uLimiteK);
    diffuseColor.rgb = col;
  }`);
  };
  m.customProgramCacheKey = () => 'valle-suelo';
  return m;
}

/**
 * @returns {Promise<{meta, grupo, alturaEn, comun, mallas, arboles: Int16Array, chico}>}
 */
export async function cargarTerreno(THREE, { base, chico, version, renderer, pedir, tablaFeno }) {
  const v = version ? '?v=' + version : '';
  const meta = await pedir(base + 'terreno.json' + v, 'json');
  const F = ficherosTerreno(meta, chico);
  const cargador = new THREE.TextureLoader();
  const tex = url => new Promise((ok, mal) => cargador.load(url, ok, undefined, mal));
  const lista = await Promise.all(ORDEN.flatMap(c => [pedir(base + F[c].alt + v), tex(base + F[c].orto + v)])
    .concat([pedir(base + meta.arboles.archivo + v), tex(base + meta.bosques.archivo + v), tex(base + meta.limite.archivo + v)]));
  const alts = {}, ortos = {};
  ORDEN.forEach((c, i) => { alts[c] = new Uint16Array(lista[2 * i]); ortos[c] = lista[2 * i + 1]; });
  const n = ORDEN.length * 2;
  const arboles = new Int16Array(lista[n]);
  const texB = lista[n + 1], texL = lista[n + 2];
  const aniso = Math.min(chico ? 4 : 8, renderer.capabilities.getMaxAnisotropy());
  for (const t of Object.values(ortos)) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = aniso; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; }
  // bosques: datos empaquetados, sin filtrar ni mipmaps; el límite sí se filtra (la raya sale suave)
  Object.assign(texB, { flipY: false, magFilter: THREE.NearestFilter, minFilter: THREE.NearestFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace, premultiplyAlpha: false });
  Object.assign(texL, { flipY: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, colorSpace: THREE.NoColorSpace });
  texB.needsUpdate = texL.needsUpdate = true;
  const feno = new THREE.DataTexture(tablaFeno.datos, tablaFeno.ancho, tablaFeno.alto, THREE.RGBAFormat);
  Object.assign(feno, { colorSpace: THREE.SRGBColorSpace, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, needsUpdate: true });

  const B = meta.bosques;
  const comun = {
    uBosques: { value: texB }, uLimite: { value: texL }, uFeno: { value: feno },
    uCaja: { value: new THREE.Vector4(B.x0, B.z0, B.x1, B.z1) },
    uDia: { value: 1 }, uCota: { value: meta.origen.cota }, uDestaca: { value: -1 },
    uLimiteK: { value: .9 }, uLimiteCol: { value: new THREE.Color('#e8c46a') },
  };
  const cota = meta.origen.cota;
  const grupo = new THREE.Group(), mallas = {};
  ORDEN.forEach((c, i) => {
    const m = meta.mallas[c], [nx, nz] = rejillaDe(meta, c, chico);
    const sig = meta.mallas[ORDEN[i + 1]];
    const margen = c === 'anillo' ? 1000 : 60;
    const hueco = sig ? [sig.x0 + margen, sig.z0 + margen, sig.x1 - margen, sig.z1 - margen] : null;
    const borde = c === 'anillo' ? 400 : c === 'caja' ? 3 : 1.2;
    const mat = materialSuelo(THREE, ortos[c], comun);
    if (i) { mat.polygonOffset = true; mat.polygonOffsetFactor = -i; mat.polygonOffsetUnits = -i; }
    const malla = new THREE.Mesh(rejilla(THREE, alts[c], nx, nz, m.x0, m.z0, m.x1, m.z1, cota, hueco, borde), mat);
    malla.matrixAutoUpdate = false;
    malla.receiveShadow = c !== 'anillo';
    malla.castShadow = c !== 'anillo';
    malla.name = 'suelo-' + c;
    mallas[c] = malla;
    grupo.add(malla);
  });
  return { meta, grupo, alturaEn: funcionAltura(meta, alts, chico), comun, mallas, arboles, chico };
}
