/* =========================================================
   Fitnessindramas — Bienvenida del cliente (25/10/2026, tarea #186)
   La primera vez que entra un cliente nuevo (aún sin ningún seguimiento):
   1. qué es la app · 2. dónde está cada cosa · 3. cómo instalarla (Android e iPhone)
   Al terminar le propone hacer su primer seguimiento, con una guía paso a paso arriba del formulario.
   Se muestra una sola vez por cliente (clientesData[k].bienvenida).
   ========================================================= */
let obPaso = 0;
function obCliente(){ return window.fsdSesionCliente && clienteActual && !isCoachView() && document.getElementById('app').style.display !== 'none'; }
function obToca(){
  if (!obCliente()) return false;
  const d = clientesData[clienteActual]; if (!d || d.bienvenida) return false;
  if ((SEGUIMIENTOS[clienteActual] || []).length) { d.bienvenida = 'antigua'; return false; }   // ya usa la app: no se le enseña
  /* que no se cruce con los avisos de la primera vez (cookies, consentimientos, diálogos) */
  if (document.querySelector('.fsd-overlay.show, .picker-overlay.show, .noti-pop.show, [aria-modal="true"].show, #nhCompra, #cmVisor') || capaVisible('dlgOverlay')) return false;
  return true;
}
function obInstalada(){ try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch(e){ return false; } }
function obIos(){ return /iPhone|iPad|iPod/.test(navigator.userAgent); }
function obCerrar(){ const o = document.getElementById('obBienvenida'); if (o) o.remove(); }
/* guía arriba del formulario del primer seguimiento */
function obGuia(){
  const v = document.getElementById('view-seguimiento'); if (!v) return;
  let g = document.getElementById('obGuia');
  const toca = obCliente() && !(SEGUIMIENTOS[clienteActual] || []).length && !(clientesData[clienteActual] || {}).guiaVista;
  if (!toca) { if (g) g.remove(); return; }
  if (!g) {
    g = document.createElement('div'); g.id = 'obGuia'; g.className = 'ob-guia';
    g.innerHTML = '<div class="ob-guia-h"><b>📋 Tu primer seguimiento</b><button type="button" aria-label="Cerrar la guía">✕</button></div>'
      + '<p class="ob-guia-i">Son unas pocas pantallas: responde y pulsa «Siguiente». Unos consejos:</p>'
      + '<ul><li><b>Cómo te sientes:</b> marca con sinceridad, no hay respuestas malas.</li><li><b>Peso:</b> mejor en ayunas, después de ir al baño.</li>'
      + '<li><b>Medidas:</b> con cinta métrica, sin apretar (cintura a la altura del ombligo).</li><li><b>Fotos (si quieres):</b> con buena luz, de frente, de lado y de espaldas.</li></ul>'
      + '<p>Al enviarlo, tu equipo lo recibe al momento.</p>';
    g.querySelector('button').onclick = function(){ const d = clientesData[clienteActual]; if (d) { d.guiaVista = 1; try { guardarTodo(); } catch(e){} } g.remove(); };
    const top = v.querySelector('.view-top, .topline');
    if (top) top.insertAdjacentElement('afterend', g); else v.insertBefore(g, v.firstChild);
  }
}
fsdTras('goTo', function(r, n){ if (n === 'seguimiento') setTimeout(obGuia, 0); });

setInterval(function(){ if (!document.getElementById('obBienvenida') && obToca()) obAbrir(); }, 1200);
