// Revisor de código (ESLint) de la app. Lo usan Google, Meta, Airbnb… para cazar errores antes de publicar.
// La app son ~70 archivos que se cargan como scripts normales y comparten los nombres de nivel superior, así que
// esta configuración lee todos los archivos y da por conocidos esos nombres: así solo avisa de lo que de verdad
// no existe en ningún sitio (una función mal escrita, una variable olvidada).
//   · error  → bloquea el PR
//   · aviso  → sale en el informe del PR pero no bloquea (código mejorable, para la revisión cada 10 PR)
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FUERA = ['sw.js', 'lz-string.min.js', 'backend.js'];

function nombresCompartidos() {
  const g = new Set(['LZString', 'fsdDatos', 'fsdCrudo', 'fsdTamGuardado']);
  for (const f of readdirSync(RAIZ).filter((x) => x.endsWith('.js') && !FUERA.includes(x))) {
    for (const l of readFileSync(path.join(RAIZ, f), 'utf8').split('\n')) {
      let m = l.match(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/); if (m) g.add(m[1]);
      m = l.match(/^window\.([A-Za-z_$][\w$]*)\s*=/); if (m) g.add(m[1]);
      if (/^(?:let|const|var)\s/.test(l)) {          // let a = 1, b = [], c;  → a, b, c
        let prof = 0, cur = ''; const partes = [];
        for (const c of l.replace(/^(?:let|const|var)\s+/, '')) {
          if ('([{'.includes(c)) prof++; else if (')]}'.includes(c)) prof--;
          if (c === ',' && prof === 0) { partes.push(cur); cur = ''; } else cur += c;
          if (c === ';' && prof === 0) break;
        }
        partes.push(cur);
        for (const p of partes) { const m2 = p.trim().match(/^([A-Za-z_$][\w$]*)/); if (m2) g.add(m2[1]); }
      }
    }
  }
  return Object.fromEntries([...g].map((n) => [n, 'writable']));
}
// lo que trae el navegador (window, document, fetch, Storage, MediaRecorder, IDBFactory…)
const NAVEGADOR = ['window', 'document', 'navigator', 'localStorage', 'sessionStorage', 'location', 'history', 'getComputedStyle',
  'requestAnimationFrame', 'cancelAnimationFrame', 'MutationObserver', 'IntersectionObserver', 'ResizeObserver', 'Image', 'FileReader',
  'Blob', 'File', 'alert', 'confirm', 'prompt', 'matchMedia', 'screen', 'HTMLElement', 'Element', 'SVGElement', 'Node', 'NodeFilter',
  'Event', 'CustomEvent', 'KeyboardEvent', 'indexedDB', 'IDBFactory', 'caches', 'Storage', 'Notification', 'AudioContext', 'Audio',
  'MediaRecorder', 'DOMParser', 'XMLSerializer', 'getSelection', 'innerWidth', 'innerHeight', 'scrollTo', 'open', 'print', 'performance',
  'crypto', 'atob', 'btoa', 'fetch', 'visualViewport', 'CSS', 'createImageBitmap', 'OffscreenCanvas', 'URL', 'URLSearchParams',
  'Intl', 'TextEncoder', 'TextDecoder', 'AbortController', 'BroadcastChannel', 'structuredClone', 'queueMicrotask', 'setTimeout',
  'clearTimeout', 'setInterval', 'clearInterval', 'console', 'Promise', 'Map', 'Set', 'WeakMap', 'WeakSet', 'Symbol', 'Proxy',
  'Reflect', 'JSON', 'Math', 'Date', 'Number', 'String', 'Boolean', 'Array', 'Object', 'RegExp', 'Error', 'TypeError', 'RangeError',
  'Uint8Array', 'Uint8ClampedArray', 'Float32Array', 'ArrayBuffer', 'DataView', 'BigInt', 'globalThis', 'isNaN', 'isFinite',
  'parseInt', 'parseFloat', 'encodeURIComponent', 'decodeURIComponent', 'encodeURI', 'decodeURI', 'escape', 'unescape',
  'Infinity', 'NaN', 'undefined', 'self', 'devicePixelRatio', 'scrollY', 'scrollX', 'pageYOffset', 'addEventListener',
  'removeEventListener', 'dispatchEvent', 'frames', 'top', 'parent', 'opener', 'name', 'origin', 'isSecureContext',
  'speechSynthesis', 'SpeechSynthesisUtterance', 'PointerEvent', 'TouchEvent', 'MouseEvent', 'FocusEvent', 'InputEvent',
  'HTMLInputElement', 'HTMLCanvasElement', 'HTMLImageElement', 'HTMLVideoElement', 'HTMLTextAreaElement', 'HTMLSelectElement',
  'DocumentFragment', 'Range', 'Selection', 'Response', 'Request', 'Headers', 'FormData', 'WebSocket', 'Worker', 'Path2D',
  'ImageData', 'ImageBitmap', 'Option', 'DOMRect', 'FontFace', 'Clipboard', 'ClipboardItem', 'vibrate', 'AggregateError'];

export default [{
  files: ['*.js'],
  ignores: FUERA,
  languageOptions: {
    ecmaVersion: 2022,
    sourceType: 'script',
    globals: { ...Object.fromEntries(NAVEGADOR.map((n) => [n, 'readonly'])), ...nombresCompartidos() },
  },
  linterOptions: { reportUnusedDisableDirectives: 'off' },
  rules: {
    // errores (bloquean): fallos de verdad o de seguridad
    'no-undef': 'error',
    'no-redeclare': ['error', { builtinGlobals: false }],
    'no-dupe-keys': 'error',
    'no-dupe-else-if': 'error',
    'no-duplicate-case': 'error',
    'no-unreachable': 'error',
    'no-self-assign': 'error',
    'no-eval': 'error',
    'no-implied-eval': 'error',
    'no-new-func': 'error',
    'no-script-url': 'error',
    'no-shadow-restricted-names': 'error',
    'use-isnan': 'error',
    'valid-typeof': 'error',
    // avisos (no bloquean): señales de código espagueti, para la revisión cada 10 PR
    'no-unused-vars': ['warn', { vars: 'local', args: 'none', caughtErrors: 'none' }],
    'no-constant-condition': ['warn', { checkLoops: false }],
    'complexity': ['warn', 25],
    'max-depth': ['warn', 5],
    'max-params': ['warn', 6],
    'max-lines-per-function': ['warn', { max: 120, skipComments: true, skipBlankLines: true }],
    'max-lines': ['warn', { max: 1500, skipComments: true, skipBlankLines: true }],
  },
}, {
  // 8/12/2026 · revisión 3: nada de escapes hechos a mano. Para HTML, fsdEsc; dentro de un onclick, fsdEscJs
  // (seguridad.js). El fallo de las plantillas (#86) vino de esc(n).replace(/'/g, "\\'"): esc ya había
  // cambiado la comilla por &#39;, el replace no hacía nada y el navegador la devolvía dentro del onclick.
  files: ['*.js'],
  ignores: [...FUERA, 'seguridad.js'],
  rules: {
    'no-restricted-syntax': ['error',
      { selector: "CallExpression[callee.property.name='replace'][arguments.0.regex.pattern=/^[\\x27\\x22]$/][arguments.1.value=/^\\\\/]",
        message: 'Escape hecho a mano: usa fsdEscJs() (dentro de un onclick) o fsdEsc() (en HTML), de seguridad.js.' },
      { selector: "CallExpression[callee.property.name='replace'][callee.object.type='CallExpression'][callee.object.callee.name=/^(esc|fsdEsc|fsdEscJs)$/][arguments.0.regex.pattern=/[\\x27\\x22&]/]",   // .replace(/\n/g, '<br>') sí vale,
        message: 'No retoques lo que ya devuelve esc()/fsdEsc(): usa fsdEscJs() si va dentro de un onclick.' }],
  },
}];
