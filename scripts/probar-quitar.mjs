// Casa María Cecilia · prueba la receta de «Quitar los mandos» del README sobre COPIAS de la web (la web no se toca).
// Uso: node scripts/probar-quitar.mjs            (las dos recetas: A + Cerámica y B + Sobria)
//      node scripts/probar-quitar.mjs a ceramica (solo una)
// En cada copia: quitar-portada → quitar-mando → no queda ninguna referencia → comprobar-codigo → node verificar.mjs
// (sin la medida de rendimiento, que no cambia con la receta y depende de lo ocupado que esté el PC).
// verificar abre un navegador: una receta detrás de otra, nunca a la vez.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const recetas = process.argv[2] ? [[process.argv[2], process.argv[3] || 'ceramica']] : [['a', 'ceramica'], ['b', 'sobria']];
const FUERA = new Set(['ref', '.git', 'node_modules', 'pruebas']);
let mal = 0;

for (const [portada, version] of recetas) {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), `cecilia-quitar-${portada}-${version}-`));
  fs.cpSync(RAIZ, copia, { recursive: true, filter: f => !FUERA.has(path.relative(RAIZ, f).split(path.sep)[0]) });
  console.log(`\n=== Receta: portada ${portada.toUpperCase()} + versión ${version} (copia en ${copia}) ===`);
  const corre = (...a) => execFileSync(process.execPath, a, { cwd: copia, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    process.stdout.write(corre('scripts/quitar-portada.mjs', portada));
    process.stdout.write(corre('scripts/quitar-mando.mjs', `--version=${version}`));
  } catch (e) { console.log('✘ la receta falla:', e.stderr || e.message); mal++; fs.rmSync(copia, { recursive: true, force: true }); continue; }

  const otra = portada === 'a' ? 'b' : 'a';
  const ficheros = ['index.html', 'js/main.js', 'css/estilo.css', 'js/portada-comun.js', 'js/reserva.js', `css/portada-${portada}.css`];
  const prohibidas = ['MANDO DE', '?revision', "'revision'", 'id="mando"', 'data-portada="', 'data-densidad', 'cambiarPortada', 'cambiarDensidad', 'marcarMando', 'solo-mando', 'solo-portada', 'VERSION SOBRIA', `portada-${otra}`, 'portada-a:inicio', 'portada-a:fin'];
  if (version === 'ceramica') prohibidas.push('.sobria', 'solo-sobria');
  const quedan = [];
  for (const f of ficheros) {
    if (!fs.existsSync(path.join(copia, f))) { quedan.push(`falta ${f}`); continue; }
    const s = fs.readFileSync(path.join(copia, f), 'utf8');
    for (const p of prohibidas) if (s.includes(p)) quedan.push(`${f}: «${p}»`);
  }
  // el módulo de la portada que se queda no puede nombrar a la otra
  const mod = path.join(copia, `js/portada-${portada}.js`);
  if (fs.existsSync(mod) && fs.readFileSync(mod, 'utf8').includes(`portada-${otra}`)) quedan.push(`js/portada-${portada}.js: «portada-${otra}»`);
  for (const f of [`js/portada-${otra}.js`, `css/portada-${otra}.css`]) if (fs.existsSync(path.join(copia, f))) quedan.push(`sigue el fichero ${f}`);
  const html = fs.readFileSync(path.join(copia, 'index.html'), 'utf8');
  if (version === 'sobria' && !/<html[^>]*class="[^"]*\bsobria\b/.test(html)) quedan.push('index.html: falta la clase sobria fija');
  if (!html.includes(`portada-${portada}`)) quedan.push(`index.html: no está el marcado de la portada ${portada.toUpperCase()}`);
  if (quedan.length) { mal++; console.log('✘ quedan referencias:\n  ' + quedan.join('\n  ')); }
  else console.log('✔ no queda ninguna referencia al mando ni a la otra portada');

  const comprobador = path.resolve(RAIZ, '..', 'plantillas-negocios-web', 'scripts', 'comprobar-codigo.mjs');
  if (fs.existsSync(comprobador)) {
    try { execFileSync(process.execPath, [comprobador, copia], { encoding: 'utf8', stdio: 'pipe' }); console.log('✔ comprobar-codigo: nada prohibido'); }
    catch (e) { mal++; console.log('✘ comprobar-codigo:\n' + (e.stdout || e.message)); }
  }

  try {
    const salida = execFileSync(process.execPath, ['verificar.mjs'], { cwd: copia, encoding: 'utf8', env: { ...process.env, PUERTO: '9045', SIN_RENDIMIENTO: '1', NODE_PATH: path.join(RAIZ, 'node_modules') }, stdio: ['ignore', 'pipe', 'pipe'], timeout: 600000 });
    console.log('✔ verificar.mjs en la copia: ' + salida.trim().split('\n').pop());
  } catch (e) { mal++; console.log('✘ verificar.mjs en la copia:\n' + (e.stdout || '').split('\n').filter(l => l.startsWith('✘')).join('\n') + '\n' + ((e.stdout || e.stderr || e.message) + '').trim().split('\n').slice(-3).join('\n')); }
  fs.rmSync(copia, { recursive: true, force: true });
}
console.log(mal ? `\n${mal} problemas en las recetas` : '\nLas recetas funcionan');
process.exit(mal ? 1 : 0);
