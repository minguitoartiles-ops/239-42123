/* =========================================================
   Fitnessindramas — Ganchos «antes de…» y «después de…» (21/10/2026 · limpieza interna; 30/11/2026 · «antes»)
   En vez de envolver una función una y otra vez (goTo llegó a tener 33 capas), cada módulo registra
   lo que quiere hacer:
     · fsdTras('goTo', fn)  → después. fn recibe (resultado, ...argumentos originales).
     · fsdAntes('goTo', fn) → antes. fn recibe (...argumentos) y fsdLlamada().args, que puede cambiar (como una capa
                              que llamaba a la de dentro con otro valor): lo de dentro recibe el valor cambiado.
   Al final de la carga (fsdInstalarGanchos, en datos.js) se envuelve cada función UNA sola vez, como capa
   exterior (y nunca dos: si después alguien pone otra capa encima, los ganchos siguen corriendo una sola vez).

   Se comporta exactamente como las capas a las que sustituye, en el orden en que se registran:
     · los «antes» corren del último registrado al primero (la capa de fuera, primero), y los «después»,
       del primero al último;
     · un «antes» que devuelve false corta la llamada: no se ejecuta la función ni los ganchos registrados
       ANTES que él (los «de dentro»), pero sí los «después» registrados DESPUÉS (los «de fuera»), igual que
       una capa que hacía «return» sin llamar a la de dentro. Por eso, cuando un módulo tiene un «antes» que
       puede cortar y un «después» propio que no debe correr si corta, registra primero el «después».
     · un «antes» que da un error corta la llamada entera (como pasaba con las capas: el error la cortaba),
       para que un control de seguridad roto no deje pasar. Un «antes» que no debe cortar nada si falla
       lleva su propio try.
   Cada «después» corre aislado: si uno falla, los demás siguen, la pantalla no se rompe y el error sale en
   la consola como «[gancho …]» (las pruebas de pantallas lo cuentan como fallo).
   fsdTras(nombre, fn, 'fuera') registra un «después» que corre al final de todo y que ningún corte salta (como
   los ganchos de antes del 30/11, que eran la capa más exterior).
   fsdLlamada() devuelve un objeto propio de la llamada en curso, para pasar datos de un «antes» a su
   «después» (por ejemplo, en qué pantalla se estaba antes de cambiar).
   Lo que devuelve la función (8/12/2026 · saneamiento 17, para «atrás», que contesta true/false):
     · un «antes» que corta puede decir qué devuelve la llamada: fsdLlamada().resultado = valor; return false
       (como una capa que hacía «return valor» sin llamar a la de dentro). Si no lo dice, devuelve undefined;
     · un «después» puede cambiar lo que devuelve: fsdLlamada().resultado = valor (como una capa que devolvía
       otra cosa). Los «después» que corren detrás reciben ya el valor cambiado.
   ========================================================= */
const FSD_GANCHOS = {};
const FSD_ANTES = {};
const FSD_LLAMADAS = [];
const FSD_ENVUELTAS = {};   // funciones que ya tienen la capa de ganchos
let fsdGanchosListos = false;
let fsdGanchoN = 0;         // orden de registro (sustituye al orden de las capas)
function fsdRegistrar(lista, nombre, fn, fuera){
  const g = function(){ return fn.apply(this, arguments); };   // propio de este registro (la misma función puede engancharse a varias)
  g.__fsdN = ++fsdGanchoN + (fuera ? 1e9 : 0);                 // «fuera»: como la capa más exterior, al final y sin cortes que lo salten
  (lista[nombre] = lista[nombre] || []).push(g);
  if (fsdGanchosListos) fsdEnvolver(nombre);
}
function fsdOrden(lista){   // por n.º de registro (los «fuera», al final)
  return lista.slice().sort(function(a, b){ return a.__fsdN - b.__fsdN; });
}
function fsdTras(nombre, fn, donde){ fsdRegistrar(FSD_GANCHOS, nombre, fn, donde === 'fuera'); }
function fsdAntes(nombre, fn){ fsdRegistrar(FSD_ANTES, nombre, fn); }
function fsdLlamada(){ return FSD_LLAMADAS[FSD_LLAMADAS.length - 1] || {}; }
function fsdFalloGancho(nombre, e){ try { console.error('[gancho ' + nombre + ']', e); } catch(_){} }
function fsdEnvolver(nombre){
  const orig = window[nombre];
  if (typeof orig !== 'function' || orig.__fsdGanchos || FSD_ENVUELTAS[nombre]) return;
  FSD_ENVUELTAS[nombre] = true;
  const env = function(){
    const args = Array.prototype.slice.call(arguments);
    const llamada = { args: args };
    FSD_LLAMADAS.push(llamada);
    // lo que un gancho ha dicho que devuelva la llamada (fsdLlamada().resultado); se recoge y se borra
    const recoger = function(r){ if ('resultado' in llamada) { r = llamada.resultado; delete llamada.resultado; } return r; };
    try {
      const antes = FSD_ANTES[nombre] || [];
      let corte = 0, r;                                    // corte: n.º del «antes» que cortó (0 = ninguno)
      for (let i = antes.length - 1; i >= 0; i--) {
        let sigue;
        try { sigue = antes[i].apply(this, args.slice()) !== false; } catch(e){ fsdFalloGancho(nombre, e); return undefined; }
        if (!sigue) { corte = antes[i].__fsdN; r = recoger(undefined); break; }
        delete llamada.resultado;                          // solo cuenta el valor de un «antes» que corta
      }
      if (!corte) r = orig.apply(this, args);
      fsdOrden(FSD_GANCHOS[nombre] || []).forEach(function(f){
        if (f.__fsdN < corte) return;                      // los «de dentro» de un corte no corren
        try { f.apply(this, [r].concat(args)); } catch(e){ fsdFalloGancho(nombre, e); }
        r = recoger(r);                                    // un «después» que cambia lo que se devuelve
      }, this);
      return r;
    } finally {
      FSD_LLAMADAS.pop();
    }
  };
  env.__fsdGanchos = true;
  window[nombre] = env;
}
function fsdInstalarGanchos(){
  fsdGanchosListos = true;
  Object.keys(FSD_GANCHOS).concat(Object.keys(FSD_ANTES)).forEach(fsdEnvolver);
}
