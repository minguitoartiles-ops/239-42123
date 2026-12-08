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

test('un «antes» que devuelve false corta como una capa: ni la función ni lo «de dentro»; lo «de fuera», sí', () => {
  const c = app();
  const r = ejecutar(c, `fsdTras('irA', function(){ traza.push('dentro'); });          // capa 1 (de dentro)
                         fsdTras('irA', function(){ traza.push('propio'); });          // capa 2: su «después»…
                         fsdAntes('irA', function(p){ traza.push('control'); return p !== 'bloqueada'; });   // …y su control
                         fsdAntes('irA', function(){ traza.push('fuera-antes'); });    // capa 3 (de fuera)
                         fsdTras('irA', function(){ traza.push('fuera-despues'); });
                         fsdInstalarGanchos(); irA('bloqueada');`);
  assert.equal(r, undefined);
  assert.deepEqual(c.traza, ['fuera-antes', 'control', 'fuera-despues']);
});

test('es lo mismo que hacían las capas encadenadas', () => {
  const capas = app(), ganchos = app();
  ejecutar(capas, `irA = (function(o){ return function(p){ const r = o(p); traza.push('dentro'); return r; }; })(irA);
                   irA = (function(o){ return function(p){ if (p === 'bloqueada') { traza.push('control'); return; } const r = o(p); traza.push('propio'); return r; }; })(irA);
                   irA = (function(o){ return function(p){ traza.push('fuera-antes'); const r = o(p); traza.push('fuera-despues'); return r; }; })(irA);
                   irA('bloqueada'); irA('hoy');`);
  ejecutar(ganchos, `fsdTras('irA', function(){ traza.push('dentro'); });
                     fsdTras('irA', function(){ traza.push('propio'); });
                     fsdAntes('irA', function(p){ if (p === 'bloqueada') { traza.push('control'); return false; } });
                     fsdAntes('irA', function(){ traza.push('fuera-antes'); });
                     fsdTras('irA', function(){ traza.push('fuera-despues'); });
                     fsdInstalarGanchos(); irA('bloqueada'); irA('hoy');`);
  assert.deepEqual(ganchos.traza, capas.traza);
});

test('un «antes» que falla corta la llamada entera (un control de seguridad roto no deja pasar) y se avisa', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(){ throw new Error('roto'); });
               fsdTras('irA', function(){ traza.push('fuera-despues'); });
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

test('un «después» registrado «fuera» corre al final y ningún corte lo salta (como la capa más exterior)', () => {
  const c = app();
  ejecutar(c, `fsdTras('irA', function(){ traza.push('fuera'); }, 'fuera');
               fsdTras('irA', function(){ traza.push('normal'); });
               fsdAntes('irA', function(p){ if (p === 'bloqueada') return false; });
               fsdInstalarGanchos(); irA('hoy'); irA('bloqueada');`);
  assert.deepEqual(c.traza, ['irA:hoy', 'normal', 'fuera', 'fuera']);
});

test('un «antes» puede cambiar el argumento para lo de dentro (como una capa que llamaba con otro valor)', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(p){ traza.push('dentro-ve:' + p); });
               fsdAntes('irA', function(p){ if (p === 'mas') fsdLlamada().args[0] = 'ajustes'; });
               fsdInstalarGanchos(); irA('mas');`);
  assert.deepEqual(c.traza, ['dentro-ve:ajustes', 'irA:ajustes']);
});

// 8/12/2026 · saneamiento 17 («atrás» contesta true/false): lo que devuelve la llamada
test('un «antes» que corta puede decir qué devuelve la llamada, y los «después» de fuera lo reciben', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(p){ if (p === 'x') { fsdLlamada().resultado = 'cortado'; return false; } });
               fsdTras('irA', function(r){ traza.push('fuera:' + r); });
               fsdInstalarGanchos(); traza.push(irA('x')); traza.push(irA('hoy'));`);
  assert.deepEqual(c.traza, ['fuera:cortado', 'cortado', 'irA:hoy', 'fuera:ok:hoy', 'ok:hoy']);
});

test('un «antes» que corta sin decir nada devuelve undefined; uno que no corta no cambia el resultado', () => {
  const c = app();
  ejecutar(c, `fsdAntes('irA', function(p){ fsdLlamada().resultado = 'ignorado'; if (p === 'x') return false; });
               fsdInstalarGanchos(); traza.push(String(irA('hoy'))); `);
  assert.deepEqual(c.traza, ['irA:hoy', 'ok:hoy']);
  const d = app();
  ejecutar(d, `fsdAntes('irA', function(p){ if (p === 'x') return false; }); fsdInstalarGanchos(); traza.push(String(irA('x')));`);
  assert.deepEqual(d.traza, ['undefined']);
});

test('un «después» puede cambiar lo que devuelve la llamada, y los siguientes reciben el valor cambiado', () => {
  const c = app();
  ejecutar(c, `fsdTras('irA', function(r){ if (r === 'ok:hoy') fsdLlamada().resultado = 'cambiado'; });
               fsdTras('irA', function(r){ traza.push('siguiente:' + r); });
               fsdInstalarGanchos(); traza.push(irA('hoy'));`);
  assert.deepEqual(c.traza, ['irA:hoy', 'siguiente:cambiado', 'cambiado']);
});

test('el valor de una llamada no se cuela en otra anidada ni en la siguiente', () => {
  const c = app();
  ejecutar(c, `function otra(){ return 'otra'; }
               fsdTras('otra', function(){ fsdLlamada().resultado = 'otra cambiada'; });
               fsdTras('irA', function(r){ traza.push('anidada:' + otra()); });
               fsdInstalarGanchos(); traza.push(irA('hoy')); traza.push(irA('plan'));`);
  assert.deepEqual(c.traza, ['irA:hoy', 'anidada:otra cambiada', 'ok:hoy', 'irA:plan', 'anidada:otra cambiada', 'ok:plan']);
});
