/* =========================================================
   Fitnessindramas — Pulido (25/10/2026, tarea #184)
   · Estados vacíos: sin clientes, un solo mensaje claro (antes salían dos, uno contradictorio).
   · Progreso del cliente: gráfico de su evolución (peso, medidas, pasos, sensaciones…), como el de los profesionales.
   · Microinteracciones: los botones responden al tocarlos (y se respeta «reducir movimiento»).
   ========================================================= */
function puSinClientes(){ return !Object.keys(clientesData || {}).length; }
/* Seguimientos: «No hay clientes en este apartado» sobra si ya dice «Todavía no hay clientes» */
pintarSegsResumen = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    if (puSinClientes()) { const v = document.getElementById('sgVacio'); if (v) v.remove(); }
    return r;
  };
})(pintarSegsResumen);
/* Planes: «Ningún cliente coincide con la búsqueda» solo cuando hay clientes y una búsqueda */
if (typeof plAplicar === 'function') plAplicar = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const vac = document.getElementById('plVacio');
    if (vac && (puSinClientes() || !(plBusca || '').trim())) vac.hidden = true;
    return r;
  };
})(plAplicar);

/* ---------- gráfico de evolución en «Tu progreso» (cliente) ---------- */
function puGraficoCliente(){
  const v = document.getElementById('view-progreso'); if (!v || isCoachView() || !clienteActual) return;
  let g = document.getElementById('pgGraf');
  const hay = GR_METRICAS.some(function(m){ return grSerie(clienteActual, m[0]).length > 1; });
  if (!hay) { if (g) g.remove(); return; }
  if (!g) {
    g = document.createElement('div'); g.id = 'pgGraf'; g.className = 'card pg-graf';
    g.innerHTML = '<div class="card-head"><b>📈 Tu evolución</b><span>semana a semana</span></div><div class="gr-box fg-box"></div>';
    const ring = v.querySelector('.ring-card');
    if (ring) ring.insertAdjacentElement('afterend', g); else v.appendChild(g);
  }
  if (!grSerie(clienteActual, grMetrica).length) grMetrica = GR_METRICAS.filter(function(m){ return grSerie(clienteActual, m[0]).length; })[0][0];
  grPintar(g.querySelector('.gr-box'));
}
fsdTras('goTo', function(r, n){ if (n === 'progreso') setTimeout(puGraficoCliente, 0); });
grPintar = (function(orig){
  return function(boxIn){
    const r = orig.apply(this, arguments);
    if (!boxIn) { const c = document.querySelector('#pgGraf .gr-box'); if (c && c.offsetParent) orig(c); }
    return r;
  };
})(grPintar);
window.addEventListener('resize', function(){ clearTimeout(puGraficoCliente._t); puGraficoCliente._t = setTimeout(function(){ const b = document.querySelector('#pgGraf .gr-box'); if (b && b.offsetParent) grPintar(b); }, 150); });

/* =========================================================
   #212 · Planes de entrenamiento (Domingo): el resumen de los días y el «Volumen semanal por músculo»
   salen plegados, con una línea de resumen; se abren al tocar su título (se recuerda mientras navegas)
   ========================================================= */
const puAbierto = { res: false, mu: false };
function puPlegable(cual, titulo, res, nodo){
  const d = document.createElement('details'); d.className = 'pu-fold'; d.dataset.fold = cual;
  if (puAbierto[cual]) d.open = true;
  d.innerHTML = '<summary><span class="pu-fold-t">' + titulo + '</span><span class="pu-fold-r">' + res + '</span><span class="pu-fold-ch" aria-hidden="true">⌄</span></summary>';
  nodo.parentNode.insertBefore(d, nodo); d.appendChild(nodo);
}
if (typeof entResumenHtml === 'function') entResumenHtml = (function(orig){
  return function(k){
    const t = document.createElement('template'); t.innerHTML = orig.apply(this, arguments);
    const card = t.content.querySelector('.ent-prev-card');
    if (card) {
      const vis = card.querySelector('.fe-wk.sel') || card;         // 8/11 · con semanas, se cuenta solo la que está a la vista
      const dias = vis.querySelectorAll('.fe-dia').length, ej = vis.querySelectorAll('.fe-ej, .fe-ej2').length;
      puPlegable('res', '🏋️ Resumen del entrenamiento', dias ? dias + (dias === 1 ? ' día' : ' días') + ' · ' + ej + (ej === 1 ? ' ejercicio' : ' ejercicios') : 'sin sesiones', card);
    }
    const mu = t.content.querySelector('.mu-box');
    if (mu) {
      const s = mu.querySelector('.mu-cab span');
      puPlegable('mu', '💪 Volumen semanal por músculo', s ? esc(s.textContent.trim()) : '', mu);
    }
    const w = document.createElement('div'); w.appendChild(t.content.cloneNode(true)); return w.innerHTML;
  };
})(entResumenHtml);
document.addEventListener('toggle', function(e){
  const d = e.target; if (!d.classList || !d.classList.contains('pu-fold')) return;
  puAbierto[d.dataset.fold] = d.open;
}, true);
if (typeof muCambiarModo === 'function') muCambiarModo = (function(orig){
  return function(btn){
    const d = btn.closest('.pu-fold'), r = orig.apply(this, arguments);
    if (d) { const s = d.querySelector('.mu-cab span'), x = d.querySelector('.pu-fold-r'); if (s && x) x.textContent = s.textContent.trim(); }
    return r;
  };
})(muCambiarModo);

/* =========================================================
   #218 · Plegables: que se note siempre si están abiertos o cerrados (móvil y ordenador)
   Un mismo patrón en toda la app: flecha en un círculo que gira y se colorea, título teñido con una línea
   de color al abrir, contenido que entra con una animación corta y, en la ficha, lo que pertenece al
   apartado abierto queda unido a él con una línea a la izquierda. Los lectores de pantalla oyen abierto/cerrado.
   ========================================================= */
fpAplicar = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const v = document.getElementById('view-coach-cliente'); if (!v) return r;
    Array.prototype.forEach.call(v.querySelectorAll('.alta-label.fp-lbl'), function(lbl){
      const ab = lbl.classList.contains('fp-abierto'), cont = fpContenido(lbl);
      cont.forEach(function(x, i){ x.classList.toggle('fp-dentro', ab); x.classList.toggle('fp-dentro-fin', ab && i === cont.length - 1); });
      const ch = lbl.querySelector('.fp-chev'); if (ch) ch.textContent = '⌄';
    });
    return r;
  };
})(fpAplicar);
/* sesiones y comidas: estado para lectores de pantalla y teclado */
function puAria(){
  Array.prototype.forEach.call(document.querySelectorAll('#sesionesCont .sesion-head'), function(h){
    const c = h.parentElement; h.setAttribute('role', 'button'); if (!h.hasAttribute('tabindex')) h.tabIndex = 0;
    h.setAttribute('aria-expanded', c.classList.contains('open') ? 'true' : 'false');
  });
  Array.prototype.forEach.call(document.querySelectorAll('#comidasCont .meal-head'), function(h){
    const b = h.nextElementSibling; h.setAttribute('role', 'button'); if (!h.hasAttribute('tabindex')) h.tabIndex = 0;
    h.setAttribute('aria-expanded', b && b.classList.contains('open') ? 'true' : 'false');
  });
}
if (typeof toggleSesion === 'function') toggleSesion = (function(orig){ return function(){ const r = orig.apply(this, arguments); puAria(); return r; }; })(toggleSesion);
if (typeof toggleMealBlock === 'function') toggleMealBlock = (function(orig){ return function(){ const r = orig.apply(this, arguments); puAria(); return r; }; })(toggleMealBlock);
fsdTras('goTo', function(){ setTimeout(puAria, 0); });
document.addEventListener('keydown', function(e){
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const h = e.target.closest && e.target.closest('#sesionesCont .sesion-head, #comidasCont .meal-head');
  if (!h || e.target !== h) return;
  e.preventDefault(); h.click();
});

/* =========================================================
   25/10 · Ficha en el ordenador: dos columnas fijas (izquierda: evolución, sensaciones, peso y fotos;
   derecha: el resto). Antes las columnas se repartían solas y, al desplegar un apartado, otros saltaban
   de columna y el contenido parecía abrirse por encima.
   ========================================================= */
if (typeof escAgruparFicha === 'function') escAgruparFicha = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const grid = document.getElementById('escFichaGrid'); if (!grid) return r;
    grid.classList.add('pu-cols');
    let a = grid.querySelector(':scope > .esc-col-a'), b = grid.querySelector(':scope > .esc-col-b');
    if (!a) { a = document.createElement('div'); a.className = 'esc-col esc-col-a'; grid.insertBefore(a, grid.firstChild); }
    if (!b) { b = document.createElement('div'); b.className = 'esc-col esc-col-b'; a.insertAdjacentElement('afterend', b); }
    const orden = ESC_GRUPOS[coachActivo && coachActivo.rol === 'dietista' ? 'dietista' : 'entrenador'];
    const grupos = Array.prototype.slice.call(grid.querySelectorAll('.esc-grupo'));
    grupos.sort(function(x, y){ return orden.indexOf(x.dataset.g) - orden.indexOf(y.dataset.g); });
    grupos.forEach(function(g){ (g.dataset.g === 'segui' || g.dataset.g === 'sens' || g.dataset.g === 'fotos' ? a : b).appendChild(g); });
    return r;
  };
})(escAgruparFicha);

/* =========================================================
   #221 Pagos: al tocar un cliente se despliega ahí mismo su «Suscripción»
   (el mismo bloque de la ficha, con sus botones), sin ir a la ficha
   ========================================================= */
let pgAbierto = null, pgPintando = false;
function pgElegir(k){
  if (clienteActual === k) return;
  try { guardarPlan(); } catch(e){}
  clienteActual = k;
  try { cargarPlan(k); } catch(e){}
}
function pgDesplegar(k){
  pgAbierto = pgAbierto === k ? null : k;
  if (pgAbierto) pgElegir(k);
  pintarPagosPro();
}
function pgPanelHtml(k){
  pgElegir(k);
  pintarSuscripcionFicha();
  const box = document.getElementById('fichaPago'); if (!box) return '';
  const c = box.cloneNode(true);
  c.removeAttribute('id');
  Array.prototype.forEach.call(c.querySelectorAll('.alta-label'), function(x){ x.remove(); });
  Array.prototype.forEach.call(c.querySelectorAll('.fp-oculto,.fp-dentro,.fp-dentro-fin'), function(x){ x.classList.remove('fp-oculto', 'fp-dentro', 'fp-dentro-fin'); });
  Array.prototype.forEach.call(c.querySelectorAll('[id]'), function(x){ x.removeAttribute('id'); });
  return c.innerHTML + '<a href="#" class="lnk pg-ficha-lnk" onclick="mjAbrirFichaPago(\'' + k + '\');return false;">Ver ficha completa ›</a>';
}
pintarPagosPro = (function(orig){
  return function(){
    pgPintando = true;
    let r;
    try {
      r = orig.apply(this, arguments);
      const l = document.querySelector('#pagosPro .pagos-lista');
      if (l) Array.prototype.forEach.call(l.querySelectorAll('.pago-fila'), function(f){
        const m = (f.getAttribute('onclick') || '').match(/mjAbrirFichaPago\('([^']+)'\)/);
        if (!m) return;
        const k = m[1], ab = pgAbierto === k;
        f.setAttribute('onclick', "pgDesplegar('" + k + "')");
        f.setAttribute('aria-expanded', ab ? 'true' : 'false');
        f.classList.add('pg-plegable'); f.classList.toggle('pg-abierta', ab);
        if (ab && clientesData[k]) {
          const p = document.createElement('div');
          p.className = 'pg-panel'; p.setAttribute('role', 'region'); p.setAttribute('aria-label', 'Suscripción de ' + clientesData[k].nombre);
          p.innerHTML = pgPanelHtml(k);
          f.parentNode.insertBefore(p, f.nextSibling);
        }
      });
    } finally { pgPintando = false; }
    return r;
  };
})(pintarPagosPro);
/* al registrar un pago, cambiar el acceso, la tarifa o la baja: se refresca la lista sin cerrar el panel */
pintarSuscripcionFicha = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    if (!pgPintando && pgAbierto && pgAbierto === clienteActual) {
      const v = document.getElementById('view-coach-pagos');
      if (v && v.style.display !== 'none' && v.offsetParent !== null) setTimeout(function(){ if (!pgPintando) pintarPagosPro(); }, 0);
    }
    return r;
  };
})(pintarSuscripcionFicha);
/* las tarjetas de adherencia pueden quedar fuera del documento entre pintadas (p. ej. al desplegar Pagos);
   antes de abrir una ficha se devuelven a su sitio para que se puedan rellenar */
fsdAntes('goToCliente', function(){
  try {
    const v = document.getElementById('view-coach-cliente');
    if (v && typeof fpAdh === 'object') ['e', 'n'].forEach(function(t){ const w = fpAdh[t]; if (w && !w.isConnected) v.appendChild(w); });
  } catch(e){ fsdFalloGancho('goToCliente', e); }
});

/* =========================================================
   #227 Chat en el ordenador (pestaña Chats): la lista ya dice con quién hablas,
   así que la barra de arriba no repite el nombre ni enseña «Volver»
   ========================================================= */
function puChatEsc(){
  const c = document.getElementById('content');
  const enChat = !!(c && c.classList.contains('en-chat') && coachActivo && isCoachView());
  const esc = typeof escActivo === 'function' && escActivo();
  const on = enChat && esc && typeof tabProActual !== 'undefined' && tabProActual === 'chats';
  document.documentElement.classList.toggle('esc-chat-pro', on);
  /* chat 1 · móvil del profesional: cabecera de una línea (Volver · foto · nombre · Ficha, Plan y Seguimientos) */
  document.documentElement.classList.toggle('chat-pro-movil', enChat && !esc);
  if (enChat && !esc) puChatCabecera();
}
function puChatCabecera(){
  const bar = document.getElementById('coachBar'), k = clienteActual, d = k && clientesData[k];
  if (!bar || !d) return;
  let a = document.getElementById('chatAccPro');
  if (!a) { a = document.createElement('div'); a.id = 'chatAccPro'; a.className = 'chat-acc-pro'; bar.appendChild(a); }
  const nutri = coachActivo && coachActivo.rol === 'dietista';
  const firma = k + '|' + (coachActivo && coachActivo.rol);
  if (a.dataset.k !== firma) {
    a.dataset.k = firma;
    a.innerHTML = '<button type="button" onclick="backToCliente()" aria-label="Ficha de ' + esc(d.nombre) + '" title="Ficha"><span aria-hidden="true">👤</span><small>Ficha</small></button>'
      + '<button type="button" onclick="' + (nutri ? 'enAbrirPlanNutri()' : 'enAbrirPlan(clienteActual)') + '" aria-label="Plan de ' + (nutri ? 'nutrición' : 'entrenamiento') + '" title="Plan"><span aria-hidden="true">' + (nutri ? '🍽️' : '🏋️') + '</span><small>Plan</small></button>'
      + '<button type="button" onclick="goToSeguimientos()" aria-label="Seguimientos" title="Seguimientos"><span aria-hidden="true">📋</span><small>Segs.</small></button>';
  }
  let av = document.getElementById('chatAvPro');
  const nom = document.getElementById('coachBarName');
  if (!av && nom) { av = document.createElement('span'); av.id = 'chatAvPro'; av.className = 'chat-av-pro'; av.setAttribute('aria-hidden', 'true'); nom.parentNode.insertBefore(av, nom); }
  if (av) {
    const foto = typeof fotoDe === 'function' ? fotoDe('cliente:' + k) : '';
    const html = foto ? '<img src="' + esc(foto) + '" alt="">' : esc((d.nombre || '?').charAt(0).toUpperCase());
    if (av.dataset.k !== k) { av.dataset.k = k; av.innerHTML = html; }
  }
}
(function(){
  const c = document.getElementById('content');
  if (c && window.MutationObserver) new MutationObserver(puChatEsc).observe(c, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('resize', puChatEsc);
})();
fsdTras('abrirTabPro', function(){ puChatEsc(); });

/* =========================================================
   #226 Hasta 3 opciones por fila (proteína, hidratos o grasa) en cada comida
   Tocar una opción la añade o la quita; la cantidad de la fila se reparte entre las elegidas
   para que la comida siga cuadrando (cliente, y Fátima en modo edición).
   ========================================================= */
function puRecalcComida(mb){
  try { if (mb) updateMealSummary(mb); } catch(e){}
  try { calcularPlan(); } catch(e){}
  try { if (typeof exResumenComidas === 'function') exResumenComidas(); } catch(e){}
  try { if (typeof pintarResumenGramos === 'function') pintarResumenGramos(); } catch(e){}
  try { if (typeof nhPintar === 'function') nhPintar(); } catch(e){}
  try { if (isCoachView() && typeof enUndoRegistrar === 'function') enUndoRegistrar(); } catch(e){}
  if (!isCoachView()) { try { programarGuardado(); } catch(e){} }
}
pick = (function(orig){
  return function(el){
    const g = el && el.closest && el.closest('#comidasCont .macro-group');
    if (!g || (isCoachView() && !coachEditing)) return orig.apply(this, arguments);
    const sel = Array.prototype.slice.call(g.querySelectorAll('.chip.selected'));
    const mb = el.closest('.meal-block');
    if (el.classList.contains('selected')) {
      if (sel.length > 1) { el.classList.remove('selected'); puRecalcComida(mb); toast('Quitado: ' + chipName(el)); return; }
      if (isCoachView()) return orig.apply(this, arguments);           // Fátima puede dejar la fila sin elegir
      toast('Deja al menos una opción en cada fila'); return;
    }
    if (!sel.length) return orig.apply(this, arguments);
    if (sel.length >= NU_MAX_COMBINAR) { toast('Puedes combinar hasta ' + NU_MAX_COMBINAR + ' opciones: quita una antes'); return; }
    el.classList.add('selected');
    puRecalcComida(mb);
    toast('Añadido: ' + chipName(el) + ' · ahora combinas ' + (sel.length + 1));
  };
})(pick);
/* chat 2 · móvil del profesional: en el chat de un cliente se mantiene la barra principal (Chats marcado) */
pintarTabsPro = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const nav = document.getElementById('coachTabs');
    const en = document.documentElement.classList.contains('chat-pro-movil') && pantallaVisible() === 'app';
    if (nav && en) {
      nav.hidden = false;
      Array.prototype.forEach.call(nav.querySelectorAll('.tbi'), function(b){ b.classList.toggle('active', b.id === 'ctab-chats'); });
    }
    return r;
  };
})(pintarTabsPro);
fsdAntes('abrirTabPro', function(){
  if (pantallaVisible() === 'app' && isCoachView()) { try { backToCliente(); } catch(e){} }   // sale del cliente guardando, como «Volver»
});
(function(){
  const c = document.getElementById('content');
  if (c && window.MutationObserver) new MutationObserver(function(){ try { pintarTabsPro(); } catch(e){} }).observe(c, { attributes: true, attributeFilter: ['class'] });
})();
/* chat 3 · lista de chats con tres niveles: normal (<24 h), ámbar (24-48 h) y rojo (+48 h); el aviso sale una sola vez */
const PU_CHAT_AMBAR_H = 24;
pintarChatsPro = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const cont = document.getElementById('chatsPro'); if (!cont) return r;
    const datos = {}; datosChats().forEach(function(x){ datos[x.k] = x; });
    Array.prototype.forEach.call(cont.querySelectorAll('.chat-fila'), function(f){
      const m = (f.getAttribute('onclick') || '').match(/abrirChatPro\('([^']+)'\)/); const x = m && datos[m[1]]; if (!x) return;
      f.classList.remove('rojo', 'espera', 'nv-amb', 'nv-roj');
      let t = f.querySelector('.chat-fila-t'), est = f.querySelector('.chat-fila-est:not(.dd-fila)');
      if (!x.esp) return;
      const nivel = x.h >= ESPERA_ROJA_H ? 'nv-roj' : (x.h >= PU_CHAT_AMBAR_H ? 'nv-amb' : 'espera');
      f.classList.add(nivel);
      /* 5/11 · el aviso «Esperando tu respuesta» ya no sale (basta el aviso de mensaje nuevo y el número rojo): solo el retraso de +24 h */
      if (nivel === 'espera') { if (est) est.remove(); return; }
      if (t) t.textContent = '';                                     // el tiempo ya va en el aviso
      if (!est) { est = document.createElement('div'); est.className = 'chat-fila-est'; const tx = f.querySelector('.chat-fila-txt'); if (tx) tx.appendChild(est); }
      est.textContent = (nivel === 'nv-roj' ? '⚠️ ' : '⏱ ') + 'Sin contestar · ' + textoEspera(x.h).replace('hace ', '');
    });
    return r;
  };
})(pintarChatsPro);
/* chat 4 · buscador por nombre y filtros rápidos en la lista de chats */
let puChatFiltro = 'todos', puChatQ = '';
const PU_CHAT_FILTROS = [['todos', 'Todos'], ['sin', 'Sin contestar'], ['duda', '❓ Con duda'], ['leer', 'Sin leer']];
function puChatCumple(f, filtro){
  if (filtro === 'sin') return f.classList.contains('espera') || f.classList.contains('nv-amb') || f.classList.contains('nv-roj');
  if (filtro === 'duda') return !!f.querySelector('.dd-fila');
  if (filtro === 'leer') return !!f.querySelector('.chat-fila-n');
  return true;
}
function puChatFiltrar(){
  const cont = document.getElementById('chatsPro'); if (!cont) return;
  const q = norm(puChatQ.trim());
  const filas = Array.prototype.slice.call(cont.querySelectorAll('.chat-fila'));
  let vis = 0;
  filas.forEach(function(f){
    const nom = norm(((f.querySelector('.chat-fila-top b') || {}).textContent || ''));
    const ok = (!q || nom.indexOf(q) > -1) && puChatCumple(f, puChatFiltro);
    f.hidden = !ok; if (ok) vis++;
  });
  Array.prototype.forEach.call(cont.querySelectorAll('.chat-filas'), function(l){
    const algo = Array.prototype.some.call(l.querySelectorAll('.chat-fila'), function(f){ return !f.hidden; });
    l.hidden = !algo; const lbl = l.previousElementSibling; if (lbl && lbl.classList.contains('alta-label')) lbl.hidden = !algo;
  });
  Array.prototype.forEach.call(document.querySelectorAll('#puChatChips .chip'), function(c){
    const on = c.dataset.v === puChatFiltro; c.classList.toggle('selected', on); c.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  let v = document.getElementById('puChatVacio');
  if (!vis) { if (!v) { v = document.createElement('div'); v.id = 'puChatVacio'; v.className = 'picker-empty'; cont.appendChild(v); } v.textContent = q ? 'Ningún chat coincide con «' + puChatQ.trim() + '».' : 'No hay chats en este apartado.'; }
  else if (v) v.remove();
}
function puChatElegir(f){ puChatFiltro = f; puChatFiltrar(); }
pintarChatsPro = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const cont = document.getElementById('chatsPro'); if (!cont || !cont.querySelector('.chat-fila')) return r;
    const filas = Array.prototype.slice.call(cont.querySelectorAll('.chat-fila'));
    const n = {}; PU_CHAT_FILTROS.forEach(function(x){ n[x[0]] = filas.filter(function(f){ return puChatCumple(f, x[0]); }).length; });
    /* 27/10 · limpieza: filtros con 0 fuera; si solo queda «Todos», no se muestran */
    const chOp = PU_CHAT_FILTROS.filter(function(x){ return x[0] === 'todos' || n[x[0]] > 0; });
    if (!chOp.some(function(x){ return x[0] === puChatFiltro; })) puChatFiltro = 'todos';
    const barra = document.createElement('div'); barra.className = 'pu-chat-barra';
    barra.innerHTML = '<input type="search" id="puChatQ" class="pu-chat-q" placeholder="Buscar cliente" aria-label="Buscar chat por nombre" autocomplete="off" value="' + esc(puChatQ) + '">'
      + '<div class="chips pu-chat-chips" id="puChatChips" role="tablist"' + (chOp.length < 2 ? ' hidden' : '') + '>' + chOp.map(function(x){
          return '<button type="button" role="tab" class="chip protein" data-v="' + x[0] + '" onclick="puChatElegir(\'' + x[0] + '\')">' + x[1] + (x[0] !== 'todos' && n[x[0]] ? ' <span class="sg-fn">' + n[x[0]] + '</span>' : '') + '</button>'; }).join('') + '</div>';
    const stats = cont.querySelector('.chats-stats');
    if (stats) stats.insertAdjacentElement('afterend', barra); else cont.insertBefore(barra, cont.firstChild);
    barra.querySelector('#puChatQ').addEventListener('input', function(){ puChatQ = this.value; puChatFiltrar(); });
    puChatFiltrar();
    return r;
  };
})(pintarChatsPro);
/* chat 5 · separadores de día («Hoy», «Ayer», «Lunes 20/10») y hora en cada mensaje.
   Cada mensaje nuevo guarda su momento (data-ts); los antiguos no tienen hora y no se inventa. */
function puTs(b){ if (b && b.classList && b.classList.contains('bubble') && !b.dataset.ts) b.dataset.ts = new Date().toISOString(); return b; }
burbujaNueva = (function(orig){ return function(){ return puTs(orig.apply(this, arguments)); }; })(burbujaNueva);
meterEnChat = (function(orig){ return function(b){ puTs(b); return orig.apply(this, arguments); }; })(meterEnChat);
function puDiaTxt(d){
  const hoy = new Date(); hoy.setHours(0, 0, 0, 0);
  const x = new Date(d); x.setHours(0, 0, 0, 0);
  const dif = Math.round((hoy - x) / 864e5);
  if (dif === 0) return 'Hoy';
  if (dif === 1) return 'Ayer';
  const dd = ('0' + x.getDate()).slice(-2) + '/' + ('0' + (x.getMonth() + 1)).slice(-2);
  if (dif > 1 && dif < 7) return ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'][x.getDay()] + ' ' + dd;
  return dd + '/' + x.getFullYear();
}
let puFechasOcupado = false;
function puChatFechas(){
  const l = document.getElementById('chatList'); if (!l || puFechasOcupado) return;
  puFechasOcupado = true;
  try {
    Array.prototype.forEach.call(l.querySelectorAll('.chat-dia'), function(s){ s.remove(); });
    let ult = '';
    Array.prototype.forEach.call(l.querySelectorAll('.bubble[data-ts]'), function(b){
      const d = new Date(b.dataset.ts); if (isNaN(d)) return;
      const hora = ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
      if (b.dataset.hora !== hora) b.dataset.hora = hora;
      const dia = puDiaTxt(d);
      if (dia !== ult) {
        ult = dia;
        const s = document.createElement('div'); s.className = 'chat-dia'; s.setAttribute('role', 'separator');
        s.innerHTML = '<span>' + dia + '</span>';
        const fila = b.closest('.msg-row') || b;                 // si la burbuja va envuelta con su foto
        fila.parentNode.insertBefore(s, fila);
      }
    });
  } finally { setTimeout(function(){ puFechasOcupado = false; }, 0); }
}
(function(){
  const l = document.getElementById('chatList'); if (!l || !window.MutationObserver) return;
  let pend = false;
  new MutationObserver(function(recs){
    /* un mensaje que se añade solo (sin vaciar la lista) es nuevo: se le pone la hora; al cargar un chat se reemplaza todo y no se toca */
    recs.forEach(function(r){
      if (r.removedNodes.length) return;
      const nuevos = Array.prototype.filter.call(r.addedNodes, function(n){ return n.nodeType === 1 && n.classList.contains('bubble'); });
      if (nuevos.length && nuevos.length <= 3) nuevos.forEach(puTs);
    });
    if (pend || puFechasOcupado) return; pend = true; requestAnimationFrame(function(){ pend = false; puChatFechas(); });
  }).observe(l, { childList: true });
})();
/* los separadores no se guardan en el chat */
guardarChat = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const p = clienteActual && PLANES[clienteActual];
    if (p && typeof p.chat === 'string' && p.chat.indexOf('chat-dia') > -1) {
      const t = document.createElement('template'); t.innerHTML = p.chat;
      Array.prototype.forEach.call(t.content.querySelectorAll('.chat-dia'), function(x){ x.remove(); });
      p.chat = t.innerHTML;
    }
    return r;
  };
})(guardarChat);
/* la cabecera compacta y la barra principal también al volver a abrir un chat (la clase en-chat puede no cambiar) */
fsdTras('goTo', function(){ try { puChatEsc(); pintarTabsPro(); } catch(e){} });
fsdTras('showScreen', function(){ try { puChatEsc(); pintarTabsPro(); } catch(e){} });
['abrirChatPro', 'verConversacion', 'backToCliente'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){ const r = orig.apply(this, arguments); try { puChatEsc(); pintarTabsPro(); } catch(e){} return r; };
});
/* chat 6 · «Mensajes nuevos» antes del primero sin leer y botón «↓» para bajar al final */
function puMarcarNuevos(n){
  const l = document.getElementById('chatList'); if (!l) return;
  Array.prototype.forEach.call(l.querySelectorAll('.chat-nuevos'), function(x){ x.remove(); });
  if (!n) return;
  const otros = Array.prototype.filter.call(l.querySelectorAll('.bubble'), function(b){ return !b.classList.contains('msg-mio'); });
  const primero = otros[Math.max(0, otros.length - n)]; if (!primero) return;
  const s = document.createElement('div'); s.className = 'chat-nuevos'; s.setAttribute('role', 'separator');
  s.innerHTML = '<span>' + n + (n === 1 ? ' mensaje nuevo' : ' mensajes nuevos') + '</span>';
  primero.parentNode.insertBefore(s, primero);
  // 8/11 · antes saltaba al primero sin leer y a menudo dejaba la conversación a medias (avisado por Domingo): ahora baja al final; el separador queda en su sitio
  setTimeout(function(){ try { puPegarAbajo(2500); } catch(e){} puBajarPintar(); }, 60);
}
(function(){
  const envolver = function(nombre, cuantos){
    if (typeof window[nombre] !== 'function') return;
    const orig = window[nombre];
    window[nombre] = function(){
      let n = 0; try { n = cuantos.apply(this, arguments) || 0; } catch(e){}
      const r = orig.apply(this, arguments);
      if (n) setTimeout(function(){ puMarcarNuevos(n); }, 30);
      return r;
    };
  };
  envolver('abrirChatPro', function(k){ return msgsSinLeer(k); });
  envolver('verConversacion', function(){ return clienteActual ? msgsSinLeer(clienteActual) : 0; });
  /* goTo, con ganchos: cuántos sin leer había al entrar en el chat, y marcarlos después */
  fsdTras('goTo', function(){ const n = fsdLlamada().puNuevos; if (n) setTimeout(function(){ puMarcarNuevos(n); }, 30); });
  fsdAntes('goTo', function(v){ try { fsdLlamada().puNuevos = v === 'chat' && !isCoachView() && typeof clChatSinLeer === 'function' && clienteActual ? clChatSinLeer(clienteActual) : 0; } catch(e){} });
})();
guardarChat = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const p = clienteActual && PLANES[clienteActual];
    if (p && typeof p.chat === 'string' && p.chat.indexOf('chat-nuevos') > -1) {
      const t = document.createElement('template'); t.innerHTML = p.chat;
      Array.prototype.forEach.call(t.content.querySelectorAll('.chat-nuevos'), function(x){ x.remove(); });
      p.chat = t.innerHTML;
    }
    return r;
  };
})(guardarChat);
function puBajarPintar(){
  const l = document.getElementById('chatList'), v = document.getElementById('view-chat'); if (!l || !v) return;
  let b = document.getElementById('chatBajar');
  if (!b) {
    b = document.createElement('button'); b.type = 'button'; b.id = 'chatBajar'; b.className = 'chat-bajar'; b.setAttribute('aria-label', 'Ir al último mensaje'); b.innerHTML = '↓';
    b.addEventListener('click', function(){ try { l.scrollTo({ top: l.scrollHeight, behavior: 'smooth' }); } catch(e){ l.scrollTop = l.scrollHeight; } });
    l.insertAdjacentElement('afterend', b);
  }
  b.hidden = l.scrollHeight - l.clientHeight - l.scrollTop < 160;
}
(function(){ const l = document.getElementById('chatList'); if (l) l.addEventListener('scroll', function(){ puBajarPintar(); }, { passive: true }); })();
/* chat 8 · «✓ Marcar como resuelto»: quita el «Sin contestar» sin escribir nada al cliente (él no ve nada) */
esperaDesde = (function(orig){
  return function(k){
    const r = orig.apply(this, arguments);
    const d = clientesData[k], res = d && d.chatT && d.chatT.resuelto;
    if (!r || !res) return r;
    const pend = d.chatT.cli.filter(function(t){ return t > res && t >= r; });
    return pend.length ? pend[0] : null;
  };
})(esperaDesde);
function puResolver(){
  const k = clienteActual; if (!k || !coachActivo) return;
  const c = chatT(k); c.resuelto = new Date().toISOString();
  try { guardarTodo(); } catch(e){}
  puPendPintar();
  try { if (typeof pintarChatsPro === 'function') pintarChatsPro(); } catch(e){}
  try { if (typeof actualizarPanel === 'function') actualizarPanel(); } catch(e){}
  toast('Marcado como resuelto');
}
function puPendPintar(){
  const barra = document.getElementById('emojiPanel') || document.getElementById('composer'); if (!barra) return;
  let b = document.getElementById('chatPend');
  const k = clienteActual, esp = k && coachActivo && isCoachView() ? esperaDesde(k) : null;
  if (!esp || horasDesde(esp) < PU_CHAT_AMBAR_H) { if (b) b.hidden = true; return; }     // «Esperando respuesta» ya no se avisa; solo +24 h
  if (!b) { b = document.createElement('div'); b.id = 'chatPend'; b.className = 'chat-pend'; barra.parentNode.insertBefore(b, barra); }
  b.hidden = false;
  b.innerHTML = '<span>⏳ Sin contestar · ' + esc(textoEspera(horasDesde(esp))) + '</span><button type="button" onclick="puResolver()">✓ Marcar como resuelto</button>';
}
['sendMsg', 'goTo'].forEach(function(n){ fsdTras(n, function(){ setTimeout(function(){ try { puPendPintar(); } catch(e){} }, 40); }); });
['abrirChatPro', 'verConversacion'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){ const r = orig.apply(this, arguments); setTimeout(function(){ try { puPendPintar(); } catch(e){} }, 40); return r; };
});
/* chat 12 · galería con todas las fotos de la conversación (cliente y profesionales) */
function puFotosChat(){
  return Array.prototype.filter.call(document.querySelectorAll('#chatList .bubble img'), function(i){ return i.src && !i.closest('.msg-av, .msg-av2, .yt-card'); });
}
function puGaleria(){
  const fotos = puFotosChat();
  if (!fotos.length) { toast('Todavía no hay fotos en este chat'); return; }
  const o = mjHoja('chatGaleria');
  o.innerHTML = '<div class="fsd-sheet"><div class="sheet-head"><h3>Fotos del chat · ' + fotos.length + '</h3><button class="x-btn" onclick="mjCerrarHoja(\'chatGaleria\')" aria-label="Cerrar">×</button></div>'
    + '<div class="pu-gal"></div><p class="ajx-note">Toca una foto para verla en grande. Las más recientes salen primero.</p></div>';
  const g = o.querySelector('.pu-gal');
  fotos.slice().reverse().forEach(function(im, i){
    const b = document.createElement('button'); b.type = 'button'; b.className = 'pu-gal-it'; b.setAttribute('aria-label', 'Ver foto ' + (i + 1));
    const c = document.createElement('img'); c.src = im.src; c.alt = ''; c.loading = 'lazy';
    b.appendChild(c);
    b.addEventListener('click', function(){ cmAbrirVisor(im.src, 'Foto del chat'); });
    g.appendChild(b);
  });
  o.classList.add('show');
}
function puGaleriaBotones(){
  const n = puFotosChat().length;
  const txt = '🖼️ Fotos' + (n ? ' · ' + n : '');
  const row = document.querySelector('#view-chat > .team-row');
  if (row) {
    let c = document.getElementById('chatGalChip');
    if (!c) { c = document.createElement('button'); c.type = 'button'; c.id = 'chatGalChip'; c.className = 'team-chip pu-gal-chip'; c.onclick = puGaleria; row.appendChild(c); }
    if (c.textContent !== txt) c.textContent = txt;
  }
  const acc = document.getElementById('chatAccPro');
  if (acc && !acc.querySelector('.pu-gal-btn')) acc.insertAdjacentHTML('afterbegin', '<button type="button" class="pu-gal-btn" onclick="puGaleria()" aria-label="Fotos del chat" title="Fotos"><span aria-hidden="true">🖼️</span><small>Fotos</small></button>');
}
(function(){
  const l = document.getElementById('chatList'); if (!l || !window.MutationObserver) return;
  let pend = false;
  new MutationObserver(function(){ if (pend) return; pend = true; requestAnimationFrame(function(){ pend = false; try { puGaleriaBotones(); } catch(e){} }); }).observe(l, { childList: true });
})();
fsdTras('goTo', function(){ setTimeout(function(){ try { puGaleriaBotones(); } catch(e){} }, 50); });
['abrirChatPro', 'verConversacion'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){ const r = orig.apply(this, arguments); setTimeout(function(){ try { puGaleriaBotones(); } catch(e){} }, 50); return r; };
});
/* chat 13 · borrador por cliente: lo que dejas a medio escribir sigue ahí al volver (solo en este dispositivo) */
const PU_BORR_KEY = 'fsd_borradores';
function puBorrClave(){ return clienteActual ? ((coachActivo && isCoachView()) ? 'pro:' + norm(coachActivo.u) : 'cli') + ':' + clienteActual : null; }
function puBorrLeer(){ try { return JSON.parse(localStorage.getItem(PU_BORR_KEY) || '{}') || {}; } catch(e){ return {}; } }
function puBorrGuardar(txt){
  const k = puBorrClave(); if (!k) return;
  const b = puBorrLeer();
  if (txt && txt.trim()) b[k] = txt.slice(0, 4000); else delete b[k];
  try { localStorage.setItem(PU_BORR_KEY, JSON.stringify(b)); } catch(e){}
}
let puBorrT = null;
(function(){
  const i = document.getElementById('chatInput'); if (!i) return;
  i.addEventListener('input', function(){ if (i.dataset.puRest) return; clearTimeout(puBorrT); const v = i.value; puBorrT = setTimeout(function(){ puBorrGuardar(v); }, 250); });
})();
function puBorrPoner(){
  const i = document.getElementById('chatInput'), k = puBorrClave(); if (!i || !k) return;
  const v = puBorrLeer()[k] || '';
  if (i.dataset.puK === k && i.value) return;            // ya es el de este chat
  i.dataset.puK = k;
  if (i.value === v) return;
  clearTimeout(puBorrT);
  i.dataset.puRest = '1'; i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); delete i.dataset.puRest;
}
fsdTras('sendMsg', function(){ clearTimeout(puBorrT); puBorrGuardar(''); });
fsdTras('goTo', function(r, v){ if (v === 'chat') setTimeout(function(){ try { puBorrPoner(); } catch(e){} }, 30); });
['abrirChatPro', 'verConversacion'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){ const r = orig.apply(this, arguments); setTimeout(function(){ try { puBorrPoner(); } catch(e){} }, 30); return r; };
});

/* =========================================================
   Chat · enlaces de YouTube con portada y título (25/10/2026)
   La tarjeta se pinta al ver el chat y no se guarda en él. El título se pide una vez a YouTube (oEmbed)
   y se recuerda en el dispositivo; si no llega, «Vídeo de YouTube». Al tocarla se abre en YouTube.
   ========================================================= */
const PU_YT_RE = /(?:https?:\/\/)?(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:[^\s#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/;
const PU_YT_KEY = 'fsd_yt_titulos';
function puYtTitulos(){ try { return JSON.parse(localStorage.getItem(PU_YT_KEY) || '{}') || {}; } catch(e){ return {}; } }
function puYtGuardarTitulo(id, t){ const o = puYtTitulos(); o[id] = t; const ks = Object.keys(o); if (ks.length > 300) delete o[ks[0]]; try { localStorage.setItem(PU_YT_KEY, JSON.stringify(o)); } catch(e){} }
const puYtPidiendo = {};
function puYtTitulo(id, cb){
  const t = puYtTitulos()[id]; if (t) { cb(t); return; }
  if (puYtPidiendo[id] || !window.fetch) return;
  puYtPidiendo[id] = 1;
  fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id), { credentials: 'omit', referrerPolicy: 'no-referrer' })
    .then(function(r){ return r.ok ? r.json() : null; })
    .then(function(j){ const tt = j && typeof j.title === 'string' ? j.title.slice(0, 200) : ''; if (tt) { puYtGuardarTitulo(id, tt); cb(tt); } })
    .catch(function(){}).then(function(){ delete puYtPidiendo[id]; });
}
function puYtTarjetas(){
  const l = document.getElementById('chatList'); if (!l) return;
  Array.prototype.forEach.call(l.querySelectorAll('.bubble'), function(b){
    if (b.querySelector('.yt-card')) return;
    const txt = Array.prototype.filter.call(b.childNodes, function(n){ return n.nodeType === 3; }).map(function(n){ return n.textContent; }).join(' ');
    const m = txt.match(PU_YT_RE); if (!m) return;
    const id = m[1], url = 'https://www.youtube.com/watch?v=' + id;
    const a = document.createElement('a'); a.className = 'yt-card'; a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.setAttribute('aria-label', 'Abrir vídeo de YouTube');
    a.innerHTML = '<span class="yt-img"><img alt="" loading="lazy" referrerpolicy="no-referrer"><span class="yt-play" aria-hidden="true">▶</span></span><span class="yt-txt"><b>Vídeo de YouTube</b><small>YouTube · youtube.com</small></span>';
    const im = a.querySelector('img'); im.onerror = function(){ im.style.visibility = 'hidden'; }; im.src = 'https://i.ytimg.com/vi/' + id + '/hqdefault.jpg';
    a.addEventListener('click', function(e){ e.stopPropagation(); });
    const av = b.querySelector('.msg-av, .msg-av2');
    if (av) b.insertBefore(a, av); else b.appendChild(a);
    puYtTitulo(id, function(t){ const x = a.querySelector('.yt-txt b'); if (x) x.textContent = t; });
  });
}
(function(){
  const l = document.getElementById('chatList'); if (!l || !window.MutationObserver) return;
  let pend = false;
  new MutationObserver(function(){ if (pend) return; pend = true; requestAnimationFrame(function(){ pend = false; try { puYtTarjetas(); } catch(e){} }); }).observe(l, { childList: true, subtree: true });
})();
guardarChat = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const p = clienteActual && PLANES[clienteActual];
    if (p && typeof p.chat === 'string' && p.chat.indexOf('yt-card') > -1) {
      const t = document.createElement('template'); t.innerHTML = p.chat;
      Array.prototype.forEach.call(t.content.querySelectorAll('.yt-card'), function(x){ x.remove(); });
      p.chat = t.innerHTML;
    }
    return r;
  };
})(guardarChat);

/* Ficha: «Peso actual» y «Próxima revisión» aparte, arriba del todo (encima de Evolución y Sensaciones del día).
   En el ordenador van fuera de la tarjeta, encima de ella, en la columna izquierda. */
fpOrdenarArriba = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    try {
      const peso = document.getElementById('cd-peso'), fila = peso ? peso.closest('.stat-row') : null;
      const graf = document.getElementById('fichaGraf'), sens = document.getElementById('fichaSens');
      if (!fila) return r;
      fila.classList.add('fp-peso-arriba');
      const primero = graf && graf.parentNode ? graf : sens;
      if (!primero || !primero.parentNode) return r;
      const grupo = primero.closest('.esc-grupo'), col = grupo && grupo.parentNode && grupo.parentNode.classList.contains('esc-col') ? grupo.parentNode : null;
      if (col) { if (fila.parentNode !== col || fila.nextElementSibling !== grupo) col.insertBefore(fila, grupo); }
      else if (fila.nextElementSibling !== primero) primero.parentNode.insertBefore(fila, primero);
    } catch(e){}
    return r;
  };
})(fpOrdenarArriba);
/* sin filtros en la ficha: siempre se ve todo */
fsdAntes('goToCliente', function(){ try { if (typeof enSeccion !== 'undefined' && enSeccion !== 'todo') enSeccion = 'todo'; } catch(e){ fsdFalloGancho('goToCliente', e); } });

/* 25/10 · móvil: con el teclado abierto se oculta la barra de pestañas para dejar sitio a lo que se escribe */
(function(){
  const NO_TXT = /^(checkbox|radio|button|submit|reset|range|color|file|image|hidden)$/;
  function esCampo(el){
    if (!el || !el.tagName) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
    return el.tagName === 'INPUT' && !NO_TXT.test(el.type || '');
  }
  function tactil(){ return !document.documentElement.classList.contains('esc') && window.matchMedia('(pointer:coarse)').matches; }
  // iPhone: el teclado tapa la pantalla sin encogerla; lo lleva el gestor del teclado (más abajo), una sola vez
  // cuando el teclado ha terminado de salir. Ocultar la barra en mitad de la animación la hacía más lenta (8/11).
  if (typeof esIOS !== 'undefined' && esIOS) return;
  let t = null;
  document.addEventListener('focusin', function(e){
    if (!tactil() || !esCampo(e.target)) return;
    clearTimeout(t); document.documentElement.classList.add('fsd-teclado');
  });
  document.addEventListener('focusout', function(){
    clearTimeout(t);
    t = setTimeout(function(){ if (!esCampo(document.activeElement)) document.documentElement.classList.remove('fsd-teclado'); }, 120);
  });
  // si el usuario baja el teclado sin quitar el foco (botón atrás de Android), la ventana vuelve a crecer
  if (window.visualViewport) {
    let alto = window.visualViewport.height;
    window.visualViewport.addEventListener('resize', function(){
      const h = window.visualViewport.height;
      if (h > alto + 120 && document.documentElement.classList.contains('fsd-teclado')) {
        document.documentElement.classList.remove('fsd-teclado');
        if (esCampo(document.activeElement)) document.activeElement.blur();
      }
      alto = h;
    });
  }
})();

/* 25/10 · fuera el temporizador de descanso al marcar una serie (a petición: resultaba tedioso) */
if (typeof dsEmpezar === 'function') { dsEmpezar = function(){}; if (typeof dsParar === 'function') dsParar(); }

/* 25/10 · Cambios del plan resaltados: al guardar, se apunta qué ejercicios / grupos de alimentos han cambiado;
   el cliente toca el aviso → va a Entreno o Nutrición, abre lo cambiado, lo marca y lo explica arriba */
function pcTxt(el){ return ((el && el.textContent) || '').replace(/\s*✎\s*/g, '').replace(/\s+/g, ' ').trim(); }
function pcPauta(it){
  try {
    const p = enPesos(it); if (!p.length) return '';
    const r = p.map(function(x){ return x.dataset.reps || '—'; }), i = p.map(function(x){ return x.dataset.rir == null ? '' : x.dataset.rir; });
    const rT = r.every(function(v){ return v === r[0]; }) ? r[0] : r.join('/');
    const iT = i.every(function(v){ return v === i[0]; }) ? i[0] : i.join('/');
    return p.length + '×' + rT + (iT !== '' ? ' · RIR ' + iT : '');
  } catch(e){ return ''; }
}
function pcChips(g){ return Array.prototype.slice.call(g.querySelectorAll('.chip')).filter(function(c){ return !c.classList.contains('chip-add'); }).map(function(c){ return chipName(c); }).filter(Boolean); }
/* unidades comparables: un ejercicio dentro de su sesión, un grupo de alimentos dentro de su comida */
function pcUnidades(nut){
  const u = {};
  if (nut) {
    mealBlocks().forEach(function(b, i){
      const com = pcTxt(b.querySelector('.meal-block-title')) || ('Comida ' + (i + 1));
      b.querySelectorAll('.macro-group').forEach(function(g){
        const lab = pcTxt(g.querySelector('.macro-label'));
        u[i + '|' + lab] = { h: huellaPlan(g), t: com + ' · ' + lab.replace(/^([^\p{L}]+)(?=\p{L})/u, '$1 '), chips: pcChips(g) };
      });
    });
  } else {
    Array.prototype.forEach.call(contEnt().querySelectorAll('.sesion-card'), function(c, i){
      const ses = pcTxt(c.querySelector('.sesion-title')) || ('Día ' + (i + 1));
      c.querySelectorAll('.ex-item').forEach(function(it){
        const n = enNombreEj(it); if (!n) return;
        u[i + '|' + n] = { h: huellaPlan(it), t: n, ses: ses, pauta: pcPauta(it) };
      });
    });
  }
  return u;
}
let pcAntes = null;
fsdTras('editarPlan', function(){ if (!coachEditing) pcAntes = null; });
fsdAntes('editarPlan', function(){
  if (!coachEditing) { try { pcAntes = { ent: (sincronizarInputs(contEnt()), pcUnidades(false)), nut: (sincronizarInputs(contNut()), pcUnidades(true)) }; } catch(e){ pcAntes = null; } }
});
function pcDiff(nut){
  const a = pcAntes && pcAntes[nut ? 'nut' : 'ent']; if (!a) return null;
  const d = pcUnidades(nut), cambios = [], quitados = [], usados = {};
  const nombre = function(k){ return k.slice(k.indexOf('|') + 1); };
  Object.keys(d).forEach(function(k){
    const x = d[k], y = a[k];
    if (y && y.h === x.h) return;
    let det = '', tipo = 'c';
    if (!y) {
      // 26/10 · si el mismo ejercicio estaba en otro día y ya no está allí, es que se ha movido (no «nuevo» + «quitado»)
      const antes = !nut && Object.keys(a).filter(function(o){ return o !== k && nombre(o) === nombre(k) && !d[o] && !usados[o]; })[0];
      if (antes) { usados[antes] = true; tipo = 'm'; det = 'movido a «' + x.ses + '»'; }
      else { tipo = 'n'; det = 'nuevo'; }
    } else if (nut) {
      const mas = x.chips.filter(function(c){ return y.chips.indexOf(c) === -1; }), menos = y.chips.filter(function(c){ return x.chips.indexOf(c) === -1; });
      det = [mas.length ? 'añadido: ' + mas.join(', ') : '', menos.length ? 'quitado: ' + menos.join(', ') : ''].filter(Boolean).join(' · ') || 'cantidades';
    } else det = (y.pauta && x.pauta && y.pauta !== x.pauta) ? y.pauta + ' → ' + x.pauta : 'detalles';
    cambios.push({ k: k, t: x.t, d: det, n: tipo === 'n', m: tipo === 'm' });
  });
  Object.keys(a).forEach(function(k){ if (!d[k] && !usados[k]) quitados.push(a[k].t); });
  if (!cambios.length && !quitados.length) return null;
  // cambio grande: la mitad o más del plan, o días nuevos / quitados → «entrenamiento (o plan) nuevo»
  const dias = function(m){ const s = {}; Object.keys(m).forEach(function(k){ s[k.split('|')[0]] = 1; }); return Object.keys(s).length; };
  const total = Math.max(Object.keys(a).length, Object.keys(d).length, 1);
  const grande = !Object.keys(a).length || (cambios.length + quitados.length) / total >= 0.5 || (!nut && dias(a) !== dias(d));
  return { c: cambios.slice(0, 60), q: quitados.slice(0, 40), grande: grande };
}
crearAviso = (function(orig){
  return function(dest, tipo, titulo, texto, ir){
    if (tipo === 'plan' && pcAntes && ir && (ir.vista === 'plan' || ir.vista === 'entreno')) {
      try { const df = pcDiff(ir.vista === 'plan'); if (df) { ir = Object.assign({}, ir, { cambios: df, quien: coachActivo ? coachActivo.u : '' }); } } catch(e){}
    }
    return orig.call(this, dest, tipo, titulo, texto, ir);
  };
})(crearAviso);

function pcLimpiar(){
  document.querySelectorAll('.pc-marca').forEach(function(x){ x.classList.remove('pc-marca'); });
  document.querySelectorAll('.pc-tag, .pc-banner, .pc-dia').forEach(function(x){ x.remove(); });
}
function pcN(n, uno, varios){ return n + ' ' + (n === 1 ? uno : varios); }
function pcResaltar(ir){
  pcLimpiar();
  const nut = ir.vista === 'plan', df = ir.cambios; if (!df) return;
  const porDia = {};
  if (!df.grande) df.c.forEach(function(c){
    const i = +c.k.split('|')[0], clave = c.k.slice(c.k.indexOf('|') + 1);
    let el = null, cab = null;
    if (nut) {
      const b = mealBlocks()[i]; if (!b) return;
      el = Array.prototype.slice.call(b.querySelectorAll('.macro-group')).filter(function(g){ return pcTxt(g.querySelector('.macro-label')) === clave; })[0];
      cab = b.querySelector('.meal-head-txt');
    } else {
      const card = contEnt().querySelectorAll('.sesion-card')[i]; if (!card) return;
      el = Array.prototype.slice.call(card.querySelectorAll('.ex-item')).filter(function(it){ return enNombreEj(it) === clave; })[0];
      cab = card.querySelector('.sesion-title');
    }
    if (!el) return;
    el.classList.add('pc-marca');
    const tag = document.createElement('span'); tag.className = 'pc-tag'; tag.textContent = c.n ? 'Nuevo' : (c.m ? 'Movido' : 'Cambiado');
    el.insertBefore(tag, el.firstChild);
    if (cab) { porDia[i] = porDia[i] || { cab: cab, n: 0 }; porDia[i].n++; }
  });
  // etiqueta en la cabecera de cada día / comida (siguen plegados: se ve dónde están los cambios sin abrir nada)
  Object.keys(porDia).forEach(function(i){
    const x = porDia[i], t = document.createElement('span');
    t.className = 'pc-dia'; t.textContent = pcN(x.n, 'cambio', 'cambios');
    x.cab.insertAdjacentElement('afterend', t);
  });
  const quien = esc(ir.quien || 'Tu profesional');
  const nN = df.c.filter(function(c){ return c.n; }).length, nM = df.c.filter(function(c){ return c.m; }).length, nC = df.c.length - nN - nM, nQ = df.q.length;
  const cifras = [nN ? pcN(nN, 'nuevo', 'nuevos') : '', nC ? pcN(nC, 'cambiado', 'cambiados') : '', nM ? pcN(nM, 'movido', 'movidos') : '', nQ ? pcN(nQ, 'quitado', 'quitados') : ''].filter(Boolean).join(' · ');
  const bn = document.createElement('div'); bn.className = 'pc-banner' + (df.grande ? ' pc-grande' : ''); bn.setAttribute('role', 'status');
  bn.innerHTML = df.grande
    ? '<b>🆕 ' + quien + ' te ha preparado ' + (nut ? 'un plan de nutrición nuevo' : 'un entrenamiento nuevo') + '</b>'
      + '<p class="pc-sub">Échale un vistazo ' + (nut ? 'comida a comida' : 'día a día') + ': abre ' + (nut ? 'cada comida' : 'cada día') + ' para ver ' + (nut ? 'lo que te toca' : 'sus ejercicios') + '.</p>'
      + '<button type="button" class="pc-ok">Entendido</button>'
    : '<b>✨ ' + quien + ' ha cambiado ' + (nut ? 'tu nutrición' : 'tu entrenamiento') + '</b>'
      + '<p class="pc-sub">' + esc(cifras) + (Object.keys(porDia).length ? ' · lo verás marcado en ' + (nut ? 'cada comida' : 'cada día') : '') + '</p>'
      + '<details class="pc-det"><summary>Ver detalle</summary><ul>' + df.c.map(function(c){ return '<li><span>' + esc(c.t) + '</span> <em>' + esc(c.d) + '</em></li>'; }).join('')
      + df.q.map(function(t){ return '<li class="pc-fuera"><span>' + esc(t) + '</span> <em>quitado</em></li>'; }).join('') + '</ul></details>'
      + '<button type="button" class="pc-ok">Entendido</button>';
  bn.querySelector('.pc-ok').onclick = pcLimpiar;
  const cont = nut ? contNut() : contEnt();
  cont.parentNode.insertBefore(bn, cont);
  setTimeout(function(){ bn.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 120);
}
abrirAviso = (function(orig){
  return function(dest, id){
    const x = ((leerAvisos().lista[dest]) || []).filter(function(y){ return y.id === id; })[0];
    const r = orig.apply(this, arguments);
    if (x && x.ir && x.ir.cambios && dest.indexOf('pro:') !== 0) setTimeout(function(){ try { pcResaltar(x.ir); } catch(e){} }, 200);
    return r;
  };
})(abrirAviso);
fsdTras('goTo', function(){ if (document.querySelector('.pc-banner')) { const v = typeof vistaActual !== 'undefined' ? vistaActual : ''; const b = document.querySelector('.pc-banner'); if (b && !b.closest('#view-' + v)) pcLimpiar(); } });

/* =========================================================
   26/10 · Plegables siempre plegados al entrar (toda la app)
   Cada vez que se entra en una pantalla, sus apartados plegables empiezan cerrados; no se recuerda
   lo que se dejó abierto. Solo se abre algo solo cuando se llega a propósito a ello (un aviso de pago
   o de alergias, «Ver suscripción» desde Pagos, tocar una comida concreta desde Hoy).
   ========================================================= */
function puPlegarComidas(){
  try { if (typeof exPlegarComidas === 'function') { exPlegarComidas(-1); return; } } catch(e){}
  mealBlocks().forEach(function(b){
    const body = b.querySelector('.meal-body'), ch = b.querySelector('.meal-chevron');
    if (body) body.classList.remove('open'); if (ch) ch.classList.remove('open');
  });
}
function puPlegarSesiones(){
  Array.prototype.forEach.call(contEnt().querySelectorAll('.sesion-card'), function(c){
    const body = c.querySelector('.sesion-body'), head = c.querySelector('.sesion-head');
    if (body && head && body.style.display !== 'none') toggleSesion(head);
  });
}
fsdTras('goTo', function(r, name){
  if (name === 'plan') puPlegarComidas();
  if (name === 'entreno') puPlegarSesiones();
});
/* ficha del cliente: cada vez que se abre (también al volver de su plan o de su chat), todo plegado */
fsdAntes('goToCliente', function(){ try { fpReiniciar(); } catch(e){ fsdFalloGancho('goToCliente', e); } });
backToCliente = (function(orig){ return function(){ try { fpReiniciar(); } catch(e){} const r = orig.apply(this, arguments); try { fpAplicar(); } catch(e){} return r; }; })(backToCliente);
/* Ajustes: todos los apartados cerrados y sin recordar cuáles se abrieron */
if (typeof exAjGuardar === 'function') exAjGuardar = function(){};
try { sessionStorage.removeItem('fsd_ajustes_abiertos'); } catch(e){}
renderAjustes = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    Array.prototype.forEach.call(document.querySelectorAll('.aj-sec.abierta'), function(s){
      s.classList.remove('abierta'); const b = s.querySelector('.aj-sec-h'); if (b) b.setAttribute('aria-expanded', 'false');
    });
    return r;
  };
})(renderAjustes);
/* al abrir un plan ya en edición (Entreno / Nutrición del profesional), también plegado */
['enAbrirPlan', 'enAbrirPlanNutri'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){
    const r = orig.apply(this, arguments);
    try { if (vistaActual === 'plan') puPlegarComidas(); else if (vistaActual === 'entreno') puPlegarSesiones(); } catch(e){}
    return r;
  };
});

/* 26/10 · Seguimiento: «¿Cómo ha sido tu descanso?» con deslizador 1–10 (10 = genial), como el del estrés.
   Se guarda en el seguimiento como «d»; el texto queda como nota opcional. */
const SG_CARAS_DESC = ['😫','😫','😣','😟','😐','😐','🙂','🙂','😌','😴'];
if (typeof SG_RANGOS !== 'undefined' && !SG_RANGOS.some(function(g){ return g[0] === 'rDescanso'; })) SG_RANGOS.push(['rDescanso', 'd', 7]);
function sgDescVisual(){
  const out = document.getElementById('rDescanso'); if (!out) return;
  const fila = out.parentElement, inp = fila.querySelector('input[type=range]');
  fila.classList.add('sg-estres');
  let cara = fila.querySelector('.sg-cara');
  if (!cara) { cara = document.createElement('span'); cara.className = 'sg-cara'; cara.setAttribute('aria-hidden', 'true'); fila.insertBefore(cara, out); }
  const pinta = function(){ const n = +inp.value; cara.textContent = SG_CARAS_DESC[n - 1] || '😐'; const c = sgTono(n, 1, 10); inp.style.accentColor = c; out.style.color = c; };
  if (!inp.dataset.sgVis) { inp.dataset.sgVis = 1; inp.addEventListener('input', pinta); }
  pinta();
}
sgDescVisual();
fsdTras('goTo', function(r, n){ if (n === 'seguimiento') setTimeout(sgDescVisual, 0); });
fsdTras('guardarSeguimiento', function(){
  const c = fsdLlamada(), k = c.puK, val = c.puVal;
  try {
    const r = k && (typeof sgDeEstaSemana === 'function' ? sgDeEstaSemana(k) : (SEGUIMIENTOS[k] || [])[0]);
    if (r && val) { r.d = val; programarGuardado(); }
  } catch(e){}
  setTimeout(sgDescVisual, 0);
});
fsdAntes('guardarSeguimiento', function(){ const c = fsdLlamada(), out = document.getElementById('rDescanso'); c.puK = clienteActual; c.puVal = out ? out.textContent : null; });
if (typeof sgRellenar === 'function') sgRellenar = (function(orig){
  return function(r){
    const x = orig.apply(this, arguments);
    const inp = document.querySelector('#view-seguimiento .sg-desc input[type=range]'), n = r && parseInt(r.d, 10);
    if (inp && n) { inp.value = n; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    return x;
  };
})(sgRellenar);
/* lo ven Domingo y Fátima: tarjeta del seguimiento, resumen de la pestaña Seguimientos y gráfico */
if (typeof GR_METRICAS !== 'undefined' && !GR_METRICAS.some(function(m){ return m[0] === 'd'; })) GR_METRICAS.splice(GR_METRICAS.findIndex(function(m){ return m[0] === 'x'; }) + 1, 0, ['d', 'Descanso', '/10']);
if (typeof tarjetaSeguimiento === 'function') tarjetaSeguimiento = (function(orig){
  return function(r){
    let h = orig.apply(this, arguments);
    if (r && r.d && h.indexOf('>Descanso<') < 0) h = h.replace(/(<span class="segui-lbl">Estrés<\/span><span class="segui-val">[^<]*<\/span><\/div>)/, '$1<div><span class="segui-lbl">Descanso</span><span class="segui-val">' + esc(r.d) + '/10</span></div>');
    return h;
  };
})(tarjetaSeguimiento);

/* 26/10 · «✓ Completar seguimiento» también en los seguimientos de cada cliente (vista multitarea y ampliada):
   franja fija bajo el título, con el mismo comentario opcional al chat. */
function sgRevCentro(){
  const v = document.getElementById('view-coach-seguimientos'); if (!v || !coachActivo) return;
  const k = clienteActual, r = k && (SEGUIMIENTOS[k] || [])[0];
  let f = document.getElementById('sgRevCentro');
  if (!r) { if (f) f.remove(); return; }
  if (!f) { f = document.createElement('div'); f.id = 'sgRevCentro'; const top = v.querySelector('.alta-top'); v.insertBefore(f, top ? top.nextSibling : v.firstChild); }
  f.className = 'sg-rev sg-rev-centro';
  const mio = r.rev && r.rev[sgYo()], otros = r.rev ? Object.keys(r.rev).filter(function(x){ return x !== sgYo(); }) : [];
  const nom = esc(((clientesData[k] || {}).nombre || '').split(' ')[0]);
  f.innerHTML = mio
    ? '<span class="sg-rev-ok">✓ Revisado el ' + fechaCorta(mio.f) + (mio.c ? ' · «' + esc(mio.c.length > 60 ? mio.c.slice(0, 59) + '…' : mio.c) + '»' : '') + '</span><button type="button" class="mini-btn" onclick="sgRevDeshacer(\'' + k + '\')">Deshacer</button>'
    : '<button type="button" class="btn-primary sg-rev-btn" onclick="sgRevAbrir(this)">✓ Completar seguimiento</button>'
      + '<span class="sg-rev-de">' + esc(r.s || '') + '</span>'
      + (otros.length ? '<span class="sg-rev-otro">Ya lo revisó ' + otros.map(function(x){ return x.charAt(0).toUpperCase() + x.slice(1); }).join(' y ') + '</span>' : '')
      + '<div class="sg-rev-form"><label for="sgcCentro">Comentario para ' + nom + ' (opcional · le llegará al chat)</label>'
      + '<textarea id="sgcCentro" rows="3" class="sg-text" placeholder="¡Buena semana! Esta semana subimos un poco el peso en…"></textarea>'
      + '<div class="sg-rev-acts"><button type="button" class="btn-eq" onclick="sgRevCancelar(this)">Cancelar</button><button type="button" class="btn-primary" onclick="sgRevCompletar(this,\'' + k + '\')">Completar</button></div></div>';
}
fsdTras('goToSeguimientos', function(){ setTimeout(sgRevCentro, 0); });
['sgRevCompletar', 'sgRevDeshacer'].forEach(function(n){
  if (typeof window[n] !== 'function') return;
  const orig = window[n];
  window[n] = function(){ const r = orig.apply(this, arguments); try { sgRevCentro(); } catch(e){} return r; };
});

/* 26/10 · Pestaña Seguimientos: buscador de clientes (se combina con los filtros y se mantiene al repintar) */
let sgBusca = '';
function sgBuscarAplicar(){
  const q = norm(sgBusca || '');
  const cont = document.getElementById('segsResumen'); if (!cont) return;
  let n = 0;
  cont.querySelectorAll(':scope > .sg-bloque').forEach(function(bl){
    const nom = norm(((bl.querySelector('.cliente-name') || {}).textContent) || '');
    const fuera = !!q && nom.indexOf(q) < 0;
    bl.classList.toggle('sg-busca-oculto', fuera);
    if (!fuera && !bl.hidden) n++;
  });
  let v = document.getElementById('sgBuscaVacio');
  if (q && !n) { if (!v) { v = document.createElement('div'); v.id = 'sgBuscaVacio'; v.className = 'picker-empty'; cont.appendChild(v); } v.textContent = 'Ningún cliente coincide con «' + sgBusca + '».'; }
  else if (v) v.remove();
}
pintarSegsResumen = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const fil = document.getElementById('sgFiltros');
    if (fil && !document.getElementById('sgBuscar')) {
      const i = document.createElement('input');
      i.type = 'search'; i.id = 'sgBuscar'; i.className = 'esc-buscar sg-buscar'; i.placeholder = 'Buscar cliente…';
      i.setAttribute('aria-label', 'Buscar cliente en seguimientos'); i.autocomplete = 'off';
      i.addEventListener('input', function(){ sgBusca = this.value; sgBuscarAplicar(); });
      const ref = document.getElementById('sgPorRev') || fil;
      ref.parentNode.insertBefore(i, ref);
    }
    const i = document.getElementById('sgBuscar'); if (i && i.value !== sgBusca) i.value = sgBusca;
    sgBuscarAplicar();
    return r;
  };
})(pintarSegsResumen);

/* =========================================================
   #284 · Hoy: si el seguimiento de esta semana ya está enviado,
   la tarjeta deja de decir «¡Hoy toca rellenarlo!».
   Plazo: domingo y lunes. Cuenta cualquier envío desde el domingo
   anterior al lunes que toca (hoy si es lunes, si no el próximo).
   ========================================================= */
function puSeguiHecho(){
  const k = (typeof clienteActual !== 'undefined') ? clienteActual : null;
  if (!k || typeof SEGUIMIENTOS === 'undefined') return null;
  const ult = (SEGUIMIENTOS[k] || [])[0];
  if (!ult || !ult.fecha) return null;
  const hoy = new Date(); hoy.setHours(12, 0, 0, 0);
  const i = (hoy.getDay() + 6) % 7;
  const lunes = new Date(hoy); lunes.setDate(hoy.getDate() + (i === 0 ? 0 : 7 - i));
  const desde = new Date(lunes); desde.setDate(lunes.getDate() - 1); desde.setHours(0, 0, 0, 0);
  if (new Date(ult.fecha) < desde) return null;
  const prox = new Date(lunes); prox.setDate(lunes.getDate() + 7);
  return prox;
}
renderHoy = (function(orig){
  return function(){
    const r = orig.apply(this, arguments);
    const av = document.getElementById('seguiAviso');
    if (av) {
      const prox = puSeguiHecho();
      av.classList.toggle('hecho', !!prox);
      const sub = av.querySelector('.segui-aviso-sub');
      if (sub && !sub.dataset.orig) sub.dataset.orig = sub.textContent;
      if (prox) {
        av.classList.remove('hoy');
        const main = document.getElementById('seguiCuando'), cta = document.getElementById('seguiCta');
        if (main) main.textContent = 'Seguimiento enviado ✓';
        if (cta) cta.textContent = 'Ver';
        if (sub) sub.textContent = 'El próximo, el lunes ' + prox.getDate() + '/' + (prox.getMonth() + 1);
      } else if (sub && sub.dataset.orig) sub.textContent = sub.dataset.orig;
    }
    return r;
  };
})(renderHoy);
// Al volver a Hoy (por ejemplo, tras enviar el seguimiento) se repinta la tarjeta.
fsdTras('goTo', function(r, n){ if (n === 'hoy' && !isCoachView()) renderHoy(); });

/* =========================================================
   #291 · Tarjeta de cliente más sencilla (Domingo y Fátima, móvil y ordenador):
   nombre · «Semana X de 12» · estado solo si hay algo («Pendiente», «Nuevo») ·
   Global / Entreno / Nutrición · aviso de pago corto. El resto (objetivo, mensajes,
   seguimientos nuevos…) se ve en la ficha, en Chats y en la campana.
   ========================================================= */
function puTarjetasSimples(){
  document.querySelectorAll('#listaClientes .cliente-card').forEach(function(card){
    const sub = card.querySelector('.cliente-sub');
    if (sub && sub.textContent.indexOf(' · ') > -1) { sub.title = sub.textContent; sub.textContent = sub.textContent.split(' · ')[0]; }
    const est = card.querySelector('.kc-estado.pend');
    if (est && est.textContent.trim() !== 'Seguimiento sin rellenar') { est.title = 'Seguimiento sin rellenar'; est.textContent = 'Seguimiento sin rellenar'; }
    const p = card.querySelector('.kc-pago');
    if (p && !p.dataset.corto) {
      const t = p.textContent; let m, c = null;
      if (/sin acceso/i.test(t)) { m = t.match(/se borra en (\d+) d/i); c = '🔒 Sin acceso' + (m ? ' · se borra en ' + m[1] + ' d' : ''); }
      else if (/gracia/i.test(t)) { m = t.match(/quedan? (\d+) d/i); c = '💳 Gracia' + (m ? ' · ' + m[1] + ' d' : ''); }
      if (c) { p.title = t.trim(); p.textContent = c; p.dataset.corto = '1'; }
    }
  });
}
document.addEventListener('DOMContentLoaded', function(){
  if (typeof pintarListaClientes !== 'function') return;
  pintarListaClientes = (function(orig){ return function(){ const r = orig.apply(this, arguments); try { puTarjetasSimples(); } catch(e){} return r; }; })(pintarListaClientes);
  try { puTarjetasSimples(); } catch(e){}
});

/* chat 13 · clic derecho (o pulsación larga en el móvil) sobre un chat de la lista → «Marcar como no leído» (5/11) */
function chMarcarNoLeido(k){
  if (!coachActivo || !clientesData[k]) return;
  const a = sinLeerDe(clavePro(coachActivo.u));
  a[k] = Math.max(1, a[k] || 0);
  guardarAvisos();
  try { pintarCampanas(); } catch(e){}
  try { pintarBadgeChats(); } catch(e){}
  try { pintarChatsPro(); } catch(e){}
  toast('Marcado como no leído');
}
function chMenuCerrar(){ const m = document.getElementById('chMenu'); if (m) m.remove(); }
function chMenuAbrir(k, x, y, fila){
  chMenuCerrar();
  const m = document.createElement('div');
  m.id = 'chMenu'; m.className = 'ch-menu'; m.setAttribute('role', 'menu');
  const b = document.createElement('button');
  b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = '✉️ Marcar como no leído';
  b.addEventListener('click', function(){ chMenuCerrar(); chMarcarNoLeido(k); });
  m.appendChild(b);
  ((fila && fila.closest('.screen')) || document.body).appendChild(m);   // dentro de su pantalla: así lleva sus colores (claro u oscuro)
  m.style.left = Math.max(8, Math.min(x, window.innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, window.innerHeight - m.offsetHeight - 8)) + 'px';
  b.focus();
}
(function(){
  const clave = function(f){ const m = (f.getAttribute('onclick') || '').match(/abrirChatPro\('([^']+)'\)/); return m && m[1]; };
  document.addEventListener('contextmenu', function(e){
    const f = e.target.closest && e.target.closest('#chatsPro .chat-fila'); const k = f && coachActivo && clave(f);
    if (!k) return;
    e.preventDefault(); chMenuAbrir(k, e.clientX, e.clientY, f);
  });
  /* móvil: pulsación larga (0,6 s) sin mover el dedo */
  let tp = null, pos = null, largo = false;
  document.addEventListener('touchstart', function(e){
    const f = e.target.closest && e.target.closest('#chatsPro .chat-fila'); const k = f && coachActivo && clave(f);
    clearTimeout(tp); largo = false; if (!k || !e.touches[0]) return;
    pos = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    tp = setTimeout(function(){ largo = true; chMenuAbrir(k, pos.x, pos.y, f); }, 600);
  }, { passive: true });
  document.addEventListener('touchmove', function(e){
    const t = e.touches[0]; if (tp && pos && t && (Math.abs(t.clientX - pos.x) > 10 || Math.abs(t.clientY - pos.y) > 10)) { clearTimeout(tp); tp = null; }
  }, { passive: true });
  ['touchend', 'touchcancel'].forEach(function(n){ document.addEventListener(n, function(e){ clearTimeout(tp); tp = null; if (largo) { if (e.cancelable) e.preventDefault(); setTimeout(function(){ largo = false; }, 400); } }); });
  document.addEventListener('click', function(e){ if (largo) { largo = false; e.stopPropagation(); e.preventDefault(); return; } if (!e.target.closest || !e.target.closest('#chMenu')) chMenuCerrar(); }, true);
  document.addEventListener('keydown', function(e){ if (e.key === 'Escape') chMenuCerrar(); });
  window.addEventListener('scroll', chMenuCerrar, true);
  window.addEventListener('resize', chMenuCerrar);
})();

/* =========================================================
   8/11 · Gestor único del teclado (auditoría iPhone, 8/11/2026)
   En el iPhone el teclado se pone encima de la pantalla sin encogerla. Antes reaccionaban cuatro trozos de
   la app a la vez y en cada fotograma de la animación (cambiaban el alto de toda la app, subían la página
   arriba, ocultaban la barra…): el teclado iba lento y daba saltos. Ahora se espera a que el teclado
   termine de moverse y se coloca todo UNA vez:
   · ventanas (cuestionario, formularios): caben en el hueco de encima del teclado;
   · chat: la app ocupa ese hueco, así el cuadro de escribir queda justo encima del teclado;
   · el campo que se rellena queda a la vista (sin animación, solo si estaba tapado);
   · la barra de pestañas se oculta (detrás del teclado no se veía).
   En Android la pantalla sí se encoge sola: aquí no se hace nada (hueco tapado ≈ 0).
   ========================================================= */
(function(){
  const vv = window.visualViewport; if (!vv) return;
  const raiz = document.documentElement;
  const IOS = typeof esIOS !== 'undefined' && esIOS;
  const NO_TXT = /^(checkbox|radio|button|submit|reset|range|color|file|image|hidden)$/;
  const escribe = function(el){
    if (!el || !el.tagName) return false;
    if (el.isContentEditable || el.tagName === 'TEXTAREA') return true;
    return el.tagName === 'INPUT' && !NO_TXT.test(el.type || '');
  };
  let t = 0, ult = '';
  function ponerVars(alto, arriba){
    raiz.style.setProperty('--vv-alto', alto + 'px');
    raiz.style.setProperty('--vv-arriba', arriba + 'px');
  }
  function aLaVista(el, alto, arriba){
    requestAnimationFrame(function(){
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect();
      if (r.bottom > arriba + alto - 12 || r.top < arriba + 8) { try { el.scrollIntoView({ block: 'center' }); } catch(e){} }
    });
  }
  function asentar(){
    t = 0;
    const el = document.activeElement;
    const alto = Math.round(vv.height), arriba = Math.round(vv.offsetTop);
    const abierto = (window.innerHeight - vv.height) > 120 && escribe(el);
    const enChat = abierto && !!(el.closest && el.closest('#view-chat'));
    const firma = [abierto, enChat, alto, arriba].join('|');
    if (firma === ult) return;
    ult = firma;
    if (abierto) {
      ponerVars(alto, arriba);
      raiz.classList.add('fsd-vv');
      if (IOS) {
        raiz.classList.add('fsd-teclado');
        raiz.classList.toggle('con-teclado', !!el.closest('#view-seguimiento'));
      }
      if (enChat) {
        raiz.style.setProperty('--app-h', alto + 'px');
        if (arriba) window.scrollTo(0, 0);
        const cl = document.getElementById('chatList'); if (cl) cl.scrollTop = cl.scrollHeight;
      } else if (raiz.style.getPropertyValue('--app-h')) raiz.style.removeProperty('--app-h');
      if (!enChat) aLaVista(el, alto, arriba);
    } else {
      raiz.classList.remove('fsd-vv');
      raiz.style.removeProperty('--app-h');
      if (IOS && !escribe(el)) { raiz.classList.remove('fsd-teclado'); raiz.classList.remove('con-teclado'); }
    }
  }
  function pedir(){ clearTimeout(t); t = setTimeout(asentar, 140); }
  vv.addEventListener('resize', pedir);
  vv.addEventListener('scroll', pedir);
  document.addEventListener('focusin', pedir);
  document.addEventListener('focusout', pedir);
  window.fsdTecladoAsentar = asentar;      // para las pruebas
})();

/* 8/11 · Al entrar en un chat (pedido por Domingo):
   1) el chat queda atendido: se quita el «sin contestar» (y su número en la pestaña Chats) aunque no se conteste.
      Si el cliente escribe después, vuelve a contar. Reutiliza «Marcar como resuelto» (chatT.resuelto).
   2) la conversación baja sola hasta el último mensaje y se queda ahí mientras termina de cargar
      (mensajes del servidor, fotos…), hasta que se toca o se desplaza la conversación. */
function puAtender(k){
  try {
    if (!coachActivo || !k || !clientesData[k]) return;
    const c = chatT(k);
    if (c.resuelto && Date.now() - Date.parse(c.resuelto) < 400) return;      // sin guardar de más cuando llegan varios mensajes a la vez
    c.resuelto = new Date().toISOString();
    guardarTodo();
    try { pintarBadgeChats(); } catch(e){}
    try { pintarBotonChatFicha(); } catch(e){}
    try { if (typeof pintarChatsPro === 'function' && tabProActual === 'chats') pintarChatsPro(); } catch(e){}
    try { if (typeof puPendPintar === 'function') puPendPintar(); } catch(e){}
    try { if (typeof actualizarPanel === 'function') actualizarPanel(); } catch(e){}
  } catch(e){}
}
let puPegarHasta = 0;
function puChatAlFinal(){ const l = document.getElementById('chatList'); if (l && l.scrollHeight > l.clientHeight) l.scrollTop = l.scrollHeight; }
function puPegarAbajo(ms){ puPegarHasta = Date.now() + (ms || 4000); puChatAlFinal(); requestAnimationFrame(puChatAlFinal); }
(function(){
  const l = document.getElementById('chatList'); if (!l) return;
  const sigue = function(){ if (Date.now() < puPegarHasta) { puChatAlFinal(); try { puBajarPintar(); } catch(e){} } };
  try { new MutationObserver(sigue).observe(l, { childList: true, subtree: true }); } catch(e){}
  l.addEventListener('load', sigue, true);               // las fotos que terminan de cargar cambian el alto
  ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach(function(ev){ l.addEventListener(ev, function(){ puPegarHasta = 0; }, { passive: true }); });
})();
abrirVistaCliente = (function(orig){
  return function(vista){
    const r = orig.apply(this, arguments);
    if (vista === 'chat') { puPegarAbajo(); puAtender(clienteActual); }
    return r;
  };
})(abrirVistaCliente);
fsdTras('goTo', function(r, n){ if (n === 'chat') puPegarAbajo(); });

/* 8/11 · Seguimientos de un cliente (profesionales): cada semana se pliega y despliega tocando su título
   (pedido por Domingo). Al abrir, la más reciente sale desplegada y las demás plegadas; lo que cada uno
   abre o cierra se recuerda mientras la app está abierta. */
const SG_PLIEGUE = {};
function sgPliegueClave(card){
  const w = card.querySelector('.segui-week');
  return (clienteActual || '') + '|' + ((w && w.textContent) || '').replace(/\s+/g, ' ').trim();
}
function sgPliegueAplicar(){
  const cont = document.getElementById('seguiList'); if (!cont) return;
  const cards = Array.prototype.slice.call(cont.querySelectorAll('.segui-card'));
  cards.forEach(function(card, i){
    const head = card.querySelector('.segui-head'); if (!head) return;
    if (!head.querySelector('.sg-chev')) {
      const c = document.createElement('span'); c.className = 'sg-chev'; c.setAttribute('aria-hidden', 'true'); c.textContent = '▾';
      head.appendChild(c);
      head.setAttribute('role', 'button'); head.tabIndex = 0;
    }
    card.classList.add('sg-plegable');
    const k = sgPliegueClave(card);
    const plegada = (k in SG_PLIEGUE) ? SG_PLIEGUE[k] : i > 0;
    card.classList.toggle('plegada', plegada);
    head.setAttribute('aria-expanded', String(!plegada));
  });
}
function sgPliegueTocar(head){
  const card = head.closest('.segui-card'); if (!card) return;
  const plegada = !card.classList.contains('plegada');
  card.classList.toggle('plegada', plegada);
  head.setAttribute('aria-expanded', String(!plegada));
  SG_PLIEGUE[sgPliegueClave(card)] = plegada;
}
(function(){
  const cont = document.getElementById('seguiList'); if (!cont) return;
  cont.addEventListener('click', function(e){
    const head = e.target.closest && e.target.closest('.sg-plegable > .segui-head');
    if (!head || e.target.closest('button, a, input, select, textarea')) return;
    sgPliegueTocar(head);
  });
  cont.addEventListener('keydown', function(e){
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const head = e.target.closest && e.target.closest('.sg-plegable > .segui-head');
    if (head && e.target === head) { e.preventDefault(); sgPliegueTocar(head); }
  });
  try { new MutationObserver(sgPliegueAplicar).observe(cont, { childList: true }); } catch(e){}
})();
goToSeguimientos = (function(orig){
  return function(){ const r = orig.apply(this, arguments); try { sgPliegueAplicar(); } catch(e){} return r; };
})(goToSeguimientos);

/* 8/11 · auditoría iPhone: si se usa desde Safari (sin añadirla a la pantalla de inicio), Safari borra lo que la
   app guarda en el móvil tras 7 días sin abrirla (también la sesión). Al entrar se recuerda cómo añadirla,
   como mucho una vez por semana y sin taparle otra ventana. */
function puIosInstalarRecordar(intento){
  try {
    if (typeof esIOS === 'undefined' || !esIOS || esInstalada()) return;
    const CL = 'fsd_ios_instalar', ult = +(localStorage.getItem(CL) || 0);
    if (Date.now() - ult < 7 * 864e5) return;
    if (typeof cqToca === 'function' && window.fsdSesionCliente && cqToca()) return;     // primero, su cuestionario inicial
    const ocupado = document.querySelector('.fsd-overlay.show, .ob-capa') || document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
    if (ocupado) { if ((intento || 0) < 15) setTimeout(function(){ puIosInstalarRecordar((intento || 0) + 1); }, 8000); return; }
    localStorage.setItem(CL, String(Date.now()));
    abrirDialogo({ titulo: 'Añade la app a tu pantalla de inicio',
      texto: 'En el iPhone, si usas la app desde Safari y pasas 7 días sin abrirla, Safari borra lo que guarda en el móvil y tendrás que volver a entrar. Añadida a la pantalla de inicio no pasa y se abre a pantalla completa. Cómo: en Safari, pulsa Compartir (el cuadrado con la flecha) y después «Añadir a pantalla de inicio».',
      ok: 'Entendido', soloOk: true });
  } catch(e){}
}
['fsd:cliente-dentro', 'fsd:pro-dentro'].forEach(function(ev){ window.addEventListener(ev, function(){ setTimeout(puIosInstalarRecordar, 4000); }); });

/* 8/11 · Al completar un día de entreno o una comida, su cuadro se pliega solo (pedido por Domingo). Solo en la vista del cliente;
   un pequeño retardo para que se vea el ✓ antes de plegarse. Si lo vuelve a abrir, se queda abierto. */
toggleSesionHecha = (function(orig){
  return function(ev, el){
    const c = el && el.closest && el.closest('.sesion-card'), antes = c && c.classList.contains('hecha');
    const r = orig.apply(this, arguments);
    if (c && !antes && c.classList.contains('hecha') && !isCoachView()) setTimeout(function(){
      const h = c.querySelector('.sesion-head'), b = c.querySelector('.sesion-body');
      if (h && b && b.style.display === 'block' && c.classList.contains('hecha')) toggleSesion(h);
    }, 450);
    return r;
  };
})(toggleSesionHecha);
toggleComida = (function(orig){
  return function(ev, el){
    const b = el && el.closest && el.closest('.meal-block'), antes = b && b.classList.contains('eaten');
    const r = orig.apply(this, arguments);
    if (b && !antes && b.classList.contains('eaten') && !isCoachView()) setTimeout(function(){
      const h = b.querySelector('.meal-head'), cu = b.querySelector('.meal-body');
      if (h && cu && cu.classList.contains('open') && b.classList.contains('eaten')) toggleMealBlock(h);
    }, 450);
    return r;
  };
})(toggleComida);
