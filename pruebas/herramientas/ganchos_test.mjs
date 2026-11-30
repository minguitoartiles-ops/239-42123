// Pruebas del sistema de ganchos (ganchos.js): lo que sustituye a las capas de funciones envueltas.
// Uso: node --test pruebas/herramientas/ganchos_test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const CODIGO = readFileSync(path.join(RAIZ, 'ganchos.js'), 'utf8');

function app() {   // una «app» de prueba con ganchos.js cargado y una función irA
  const c = { console: { error() { c.errores.push([...arguments].join(' ')); } }, errores: [], traza: [] };
  c.window = c;
  vm.createContext(c);
  vm.runInContext(CODIGO + '\nfunction irA(p){ traza.push("irA:" + p); return "ok:" + p; }', c);
  return c;
}
const ejecutar = (c, js) => vm.runInContext(js, c);

test('los «después» corren en orden de registro y reciben el resultado y los argumentos', () => {
  const c = app();
  ejecutar(c, `fsdTras('irA', function(r, p){ traza.push('t1:' + r + ':' + p); });
               fsdTras('irA', function(){ traza.push('t2'); });
               fsdInstalarGanchos(); irA('hoy');`);
  assert.deepEqual(c.traza, ['irA:hoy', 't1:ok:hoy:hoy', 't2']);
});

test('los «antes» corren del último registrado al primero (como las capas) y antes de la función', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(){ traza.push('a1'); });
               fsdAntes('irA', function(){ traza.push('a2'); });
               fsdInstalarGanchos(); irA('hoy');`);
  assert.deepEqual(c.traza, ['a2', 'a1', 'irA:hoy']);
});

test('un «antes» que devuelve false cancela la llamada y sus «después»', () => {
  const c = app();
  const r = ejecutar(c, `fsdAntes('irA', function(p){ return p !== 'bloqueada'; });
                         fsdTras('irA', function(){ traza.push('tras'); });
                         fsdInstalarGanchos(); irA('bloqueada');`);
  assert.equal(r, undefined);
  assert.deepEqual(c.traza, []);
});

test('un «antes» que falla cancela la llamada (un control de seguridad roto no deja pasar) y se avisa', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(){ throw new Error('roto'); });
               fsdInstalarGanchos(); irA('hoy');`);
  assert.deepEqual(c.traza, []);
  assert.match(c.errores[0], /^\[gancho irA\]/);
});

test('un «después» que falla no impide los demás y se avisa', () => {
  const c = app();
  ejecutar(c, `fsdTras('irA', function(){ throw new Error('roto'); });
               fsdTras('irA', function(){ traza.push('sigue'); });
               fsdInstalarGanchos(); irA('hoy');`);
  assert.deepEqual(c.traza, ['irA:hoy', 'sigue']);
  assert.equal(c.errores.length, 1);
});

test('fsdLlamada guarda datos de un «antes» para su «después», también con llamadas anidadas', () => {
  const c = app();
  ejecutar(c, `let vista = 'inicio';
               fsdAntes('irA', function(p){ if (p === 'ajustes' && vista !== 'perfil') irA('perfil'); });
               fsdAntes('irA', function(){ fsdLlamada().previa = vista; });   // registrado después: corre antes
               fsdTras('irA', function(r, p){ traza.push(fsdLlamada().previa + '>' + p); vista = p; });
               fsdInstalarGanchos(); irA('ajustes');`);
  assert.deepEqual(c.traza, ['irA:perfil', 'inicio>perfil', 'irA:ajustes', 'inicio>ajustes']);
});

test('una capa puesta encima después de instalar no hace que los ganchos corran dos veces', () => {
  const c = app();
  ejecutar(c, `fsdTras('irA', function(){ traza.push('gancho'); });
               fsdInstalarGanchos();
               const debajo = irA; irA = function(p){ return debajo(p); };   // capa por fuera
               fsdTras('irA', function(){ traza.push('gancho2'); });       // registrar otro después
               irA('hoy');`);
  assert.deepEqual(c.traza, ['irA:hoy', 'gancho', 'gancho2']);
});
