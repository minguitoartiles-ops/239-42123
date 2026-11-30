/* =========================================================
   Fitnessindramas — Ganchos «antes de…» y «después de…» (21/10/2026 · limpieza interna; 30/11/2026 · «antes»)
   En vez de envolver una función una y otra vez (goTo llegó a tener 33 capas), cada módulo registra
   lo que quiere hacer:
     · fsdTras('goTo', fn)  → después. fn recibe (resultado, ...argumentos originales).
     · fsdAntes('goTo', fn) → antes. fn recibe (...argumentos originales). Si devuelve false, la llamada
                              se cancela: no se ejecuta la función ni sus ganchos «después». Si un «antes»
                              da un error, también se cancela (como pasaba con las capas: el error cortaba
                              la llamada), para que un control de seguridad que falle no deje pasar.
   Al final de la carga (fsdInstalarGanchos, en datos.js) se envuelve cada función UNA sola vez, como capa
   exterior (y nunca dos: si después alguien pone otra capa encima, los ganchos siguen corriendo una sola vez). Los «antes» corren del último registrado al primero (como hacían las capas: la de fuera,
   primero) y los «después», del primero al último. Cada gancho corre aislado: si uno falla, los demás
   siguen, la pantalla no se rompe y el error sale en la consola como «[gancho …]» (las pruebas de
   pantallas lo cuentan como fallo). Un «antes» que no debe cortar nada si falla lleva su propio try.
   fsdLlamada() devuelve un objeto propio de la llamada en curso, para pasar datos de un «antes» a su
   «después» (por ejemplo, en qué pantalla se estaba antes de cambiar).
   ========================================================= */
const FSD_GANCHOS = {};
const FSD_ANTES = {};
const FSD_LLAMADAS = [];
const FSD_ENVUELTAS = {};   // funciones que ya tienen la capa de ganchos
let fsdGanchosListos = false;
function fsdTras(nombre, fn){
  (FSD_GANCHOS[nombre] = FSD_GANCHOS[nombre] || []).push(fn);
  if (fsdGanchosListos) fsdEnvolver(nombre);
}
function fsdAntes(nombre, fn){
  (FSD_ANTES[nombre] = FSD_ANTES[nombre] || []).push(fn);
  if (fsdGanchosListos) fsdEnvolver(nombre);
}
function fsdLlamada(){ return FSD_LLAMADAS[FSD_LLAMADAS.length - 1] || {}; }
function fsdFalloGancho(nombre, e){ try { console.error('[gancho ' + nombre + ']', e); } catch(_){} }
function fsdEnvolver(nombre){
  const orig = window[nombre];
  if (typeof orig !== 'function' || orig.__fsdGanchos || FSD_ENVUELTAS[nombre]) return;
  FSD_ENVUELTAS[nombre] = true;
  const env = function(){
    const args = Array.prototype.slice.call(arguments);
    FSD_LLAMADAS.push({});
    try {
      const antes = FSD_ANTES[nombre] || [];
      for (let i = antes.length - 1; i >= 0; i--) {
        let sigue = true;
        try { sigue = antes[i].apply(this, args) !== false; } catch(e){ fsdFalloGancho(nombre, e); sigue = false; }
        if (!sigue) return undefined;
      }
      const r = orig.apply(this, arguments), tras = [r].concat(args);
      (FSD_GANCHOS[nombre] || []).forEach(function(f){ try { f.apply(this, tras); } catch(e){ fsdFalloGancho(nombre, e); } }, this);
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
