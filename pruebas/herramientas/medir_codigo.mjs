// Medidas del código para vigilar el «código espagueti». Se ejecuta en cada PR (sale en el resumen de GitHub)
// y en la revisión del código cada 10 PR, para ver si los números suben o bajan.
// No bloquea nada: solo informa. Uso: node medir_codigo.mjs [carpeta de la app]
import { readFileSync, readdirSync, appendFileSync } from 'node:fs';
import path from 'node:path';

const RAIZ = path.resolve(process.argv[2] || '../..');
const FUERA = new Set(['sw.js', 'lz-string.min.js', 'backend.js']);
const js = readdirSync(RAIZ).filter((f) => f.endsWith('.js') && !FUERA.has(f)).sort();
const css = readdirSync(RAIZ).filter((f) => f.endsWith('.css')).sort();
const leer = (f) => readFileSync(path.join(RAIZ, f), 'utf8');
const contar = (txt, re) => (txt.match(re) || []).length;

let lineas = 0, envolturas = 0, ganchos = 0, onclick = 0, innerHTML = 0, esperas = 0, desactivado = 0;
const porFuncion = new Map(), grandes = [];
for (const f of js) {
  const t = leer(f), n = t.split('\n').length;
  lineas += n; if (n > 1500) grandes.push(`${f} (${n})`);
  // «x = (function(orig){ … })(x)»: una función que envuelve a otra ya existente
  for (const m of t.matchAll(/^\s*(?:window\.)?([A-Za-z_$][\w$]*)\s*=\s*\(function\s*\(/gm)) {
    envolturas++; porFuncion.set(m[1], (porFuncion.get(m[1]) || 0) + 1);
  }
  ganchos += contar(t, /fsdTras\(/g);
  // también las capas escritas de otras formas (las de lista y «const g = x; x = function»), que antes no se contaban
  for (const m of t.matchAll(/\[([^\]\n]*)\]\.forEach\(function\s*\((\w+)\)\s*\{[^]{0,260}?window\[\2\]\s*=\s*function/g)) {
    for (const n of m[1].split(',').map((x) => x.trim().replace(/^'|'$/g, '')).filter(Boolean)) { envolturas++; porFuncion.set(n, (porFuncion.get(n) || 0) + 1); }
  }
  for (const m of t.matchAll(/\bconst\s+\w+\s*=\s*(\w+);\s*\n?\s*\1\s*=\s*function/g)) { envolturas++; porFuncion.set(m[1], (porFuncion.get(m[1]) || 0) + 1); }
  onclick += contar(t, /onclick="/g);
  innerHTML += contar(t, /innerHTML\s*\+?=/g);
  esperas += contar(t, /setTimeout\(/g);
  desactivado += contar(t, /if\s*\(\s*false\b/g);
}
let importantes = 0; for (const f of css) importantes += contar(leer(f), /!important/g);
const html = leer('index.html');
const scripts = contar(html, /<script\b/g);
const masEnvueltas = [...porFuncion.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([n, c]) => `${n} ×${c}`).join(', ');

const filas = [
  ['Archivos JavaScript', js.length], ['Líneas de JavaScript', lineas], ['Scripts que carga index.html', scripts],
  ['Funciones envueltas por otras (parches encadenados)', envolturas], ['Las más envueltas', masEnvueltas],
  ['Ganchos fsdTras (la forma ordenada de engancharse)', ganchos],
  ['Archivos de más de 1500 líneas', grandes.join(', ') || 'ninguno'], ['«!important» en el CSS', importantes],
  ['onclick dentro del HTML generado', onclick], ['Asignaciones a innerHTML', innerHTML], ['Esperas con setTimeout', esperas],
  ['Bloques desactivados con if (false…)', desactivado],
];
const md = '### Medidas del código (espagueti)\n\n| Medida | Valor |\n|---|---|\n' + filas.map(([a, b]) => `| ${a} | ${b} |`).join('\n') + '\n';
console.log(md);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
