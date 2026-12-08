// Comparador «antes y después» para los PR de saneamiento (revisión del código 2, 30/11/2026).
// Abre la app de antes (por ejemplo, main) y la nueva en un navegador automático, hace lo mismo en las dos y
// compara el resultado:
//   · recorridos de navegación como cliente y como profesional (pantalla, historial de «Volver», pestaña marcada);
//   · «atrás» con 28 ventanas abiertas una a una (qué se cierra y con qué función);
//   · la ficha de dos clientes (texto y estado), como entrenador y dietista, en móvil y ordenador;
//   · guardar el seguimiento: lo que se ve y lo que se guarda (también en modo servidor y con foto);
//   · editar el plan como entrenador y como dietista (guardar, sin cambios, plan del otro);
//   · enviar mensajes en el chat como cliente y como profesional (vacío, normal y respondiendo a otro);
//   · entrar como cliente con su código: bueno, malo y sin código, en el ordenador (aviso «solo móvil»), el equipo en la
//     vista del cliente y en modo servidor (qué se ve, qué se guarda y qué pasos se dan, en orden);
//   · las 62 capturas de pantallas.cjs, píxel a píxel.
// Un PR de saneamiento no debe cambiar nada; si algo cambia, lo dice (y la persona decide si es lo esperado).
// Uso: node comparar.cjs <carpeta de la app de antes> <carpeta de la app nueva>
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { MOVIL, ESCRITORIO, preparar, D, quitar } = require('./pantallas.cjs');

function servir(raiz, puerto) {
  raiz = path.resolve(raiz);
  return http.createServer((q, r) => {
    let p = path.join(raiz, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
    if (!p.startsWith(raiz + path.sep)) { r.statusCode = 403; return r.end(); }
    fs.readFile(p, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json' }[path.extname(p)] || 'application/octet-stream'); r.end(b); });
  }).listen(puerto, '127.0.0.1');
}

async function abrir(b, url, opc, rol) {
  const ctx = await b.newContext(opc); const pg = await ctx.newPage(); const errs = [];
  pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
  await pg.goto(url); await pg.waitForTimeout(800);
  await preparar(pg, rol, D); await quitar(pg);
  return { ctx, pg, errs };
}

const ESTADO = () => {
  const act = Array.from(document.querySelectorAll('.tbi.active,.tb .active')).map(x => x.id || x.className).join(',');
  const atras = Array.from(document.querySelectorAll('.view.active .view-back')).map(x => x.style.visibility).join(',');
  return [typeof pantallaVisible === 'function' ? pantallaVisible() : '', typeof tabProActual !== 'undefined' ? tabProActual : '', typeof mtOrigen !== 'undefined' ? mtOrigen : '', vistaActual, JSON.stringify(navHist), act, atras, document.getElementById('content').className].join(' | ');
};

const NAVEGAR = {
  cliente: [['goTo', 'entreno'], ['goTo', 'plan'], ['goTo', 'perfil'], ['goTo', 'ajustes'], ['volver'], ['volver'], ['goTo', 'ajustes'], ['volver'], ['goTo', 'chat'], ['goTo', 'seguimiento'], ['volver'], ['goTo', 'hoy'], ['goTo', 'progreso'], ['goTo', 'ajustes', true], ['volver'], ['atras'], ['atras']],
  pro: [['ficha', 'cliA'], ['goTo', 'entreno'], ['goTo', 'plan'], ['goTo', 'chat'], ['goTo', 'seguimiento'], ['volver'], ['atras'], ['tab', 'segs'], ['atras'], ['tab', 'planes'], ['tab', 'chats'], ['tab', 'pagos'], ['tab', 'tareas'], ['atras'], ['ficha', 'cliB'], ['atras'], ['atras'],
        ['tab', 'mas'], ['tab', 'recetas'], ['tab', 'ajustes'], ['atras'], ['ficha', 'cliA'], ['vista', 'entreno'], ['tab', 'chats'], ['tab', 'clientes']],
};
const VENTANAS = ['consentImagen', 'alergiasSheet', 'mjBloqueo', 'mjEditCli', 'mjCopiar', 'mjPago', 'mjTarifa', 'mjEnlace', 'mjBaja', 'nuPlanRapido', 'enAsistente', 'enPlantillas', 'enPlantNombre', 'enTecHoja', 'rcVer', 'rcHoja', 'muHoja', 'prPw', 'prPago', 'nuPlantNombre', 'nuPlantillas', 'prPagos', 'prEmisor', 'prFactura', 'cmVisor', 'nhCompra', 'svPgAnular', 'svFcMias'];

// Entrada del cliente con su código (enterApp, saneamiento 15): qué se ve, qué se guarda y qué pasos se dan, en orden
const ESC_PC = ESCRITORIO(1440);
const ENTRADAS = [
  ['móvil código bueno', MOVIL, { cod: 'ABCD2345' }], ['móvil código malo', MOVIL, { cod: 'ZZZZ9999' }], ['móvil sin código', MOVIL, { cod: '' }],
  ['móvil con el modo edición de un profesional abierto', MOVIL, { cod: 'ABCD2345', edicion: true }],
  ['ordenador código bueno (aviso «solo móvil»)', ESC_PC, { cod: 'ABCD2345' }], ['ordenador sin código', ESC_PC, { cod: '' }],
  ['ordenador equipo, contraseña mala', ESC_PC, { cod: 'ABCD2345', equipo: 'mal' }], ['ordenador equipo en la vista del cliente', ESC_PC, { cod: 'ABCD2345', equipo: 'bien' }],
  ['ordenador equipo con el modo edición abierto', ESC_PC, { cod: 'ABCD2345', equipo: 'bien', edicion: true }],
  ['servidor móvil sin código', MOVIL, { cod: '', sv: true }], ['servidor móvil código mal escrito', MOVIL, { cod: 'AB12', sv: true }],
  ['servidor móvil código (canje)', MOVIL, { cod: 'ABCD-2345', sv: true }], ['servidor ordenador código', ESC_PC, { cod: 'ABCD-2345', sv: true }],
  ['servidor ordenador equipo', ESC_PC, { cod: 'ABCD-2345', sv: true, equipo: 'bien' }],
  ['servidor entra con su cuenta (móvil)', MOVIL, { sv: true, cuenta: true }], ['servidor entra con su cuenta (ordenador)', ESC_PC, { sv: true, cuenta: true }],
];
const SEMBRAR = ({ D, c }) => {
  document.querySelectorAll('.ob-capa, #cookieBanner').forEach(x => x.remove());
  try { localStorage.setItem('fsd_consent', JSON.stringify({ v: POLICY_V, pref: true, ts: Date.now() })); localStorage.setItem('fsd_ios_instalar', String(Date.now())); } catch(e){}
  const nutP = { v: 1, comidas: [{ id: 'm1', titulo: 'Desayuno', grupos: {} }] }, nutR = { v: 1, comidas: {}, elegidos: {} };
  [['cliA', 'Pedro Pitos', 'ABCD2345'], ['cliB', 'Verónica González Herrera', 'EFGH6789']].forEach(function(x){
    clientesData[x[0]] = { nombre: x[1], semanaRef: mjISO(mjLunes()), codigo: x[2], objetivo: 'Ganar fuerza', semana: '3 de 12', fechaAlta: '2026-10-01', duracion: 12, peso: '78', altura: '178', edad: '34' };
    PLANES[x[0]] = { ent: fsdMdIdsHtml(fsdLimpiarHtml(fsdEntPintar(fsdEntUnir(D.pauta, D.reg)))), nut: fsdMdIdsHtml(fsdLimpiarHtml(fsdNutPintar(fsdNutUnir(nutP, nutR)))), chat: '' };
  });
  guardarTodo();
  if (c.sv) window.svActivo = function(){ return true; };
  if (c.edicion && !c.equipo) { coachEditing = true; document.getElementById('app').classList.add('coach-edit'); }
  // se apunta qué pasos se dan y en qué orden (las capas y ganchos de enterApp llaman a estas funciones)
  window.__llamadas = []; window.__toasts = [];
  const t = toast; toast = function(m){ window.__toasts.push(String(m).slice(0, 60)); return t.apply(this, arguments); };
  ['guardarPlan', 'cargarPlan', 'pintarCliente', 'comprobarConsentSalud', 'guardarTodo', 'revisarRecordatorioCliente', 'pintarListas', 'mjRefrescarSemanas', 'mjAvisoAlergiasHoy',
    'mjRevisarCliente', 'apRevisar', 'clSinEdicion', 'escSoloMovil', 'escVistaCliente', 'svAbrirHojaCliente'].forEach(function(n){
    const o = window[n]; if (typeof o !== 'function') return;
    window[n] = function(){ window.__llamadas.push(n); return o.apply(this, arguments); };
  });
};
const ENTRAR = async (c) => {
  const leer = () => { const l = window.__llamadas.join('>'); window.__llamadas = []; return l; };
  let r;
  try {
    if (c.cuenta) svEntrarCliente({ id: '11111111-2222-3333-4444-555555555555', nombre: 'Ana Cuenta', objetivo: 'Salud' });
    else { document.getElementById('accessCode').value = c.cod; enterApp(); }
    r = 'pasos=' + leer();
  } catch (e) { r = 'EXC ' + e.message + ' pasos=' + leer(); }
  if (c.equipo) {
    const b = document.querySelector('.esc-sm-equipo'); if (b) b.click();
    const i = document.getElementById('escSmPass'); if (i) i.value = 'clave';
    if (c.edicion) { coachEditing = true; document.getElementById('app').classList.add('coach-edit'); }   // edición abierta al pulsar «Entrar como cliente»
    huellaPro = function(){ return Promise.resolve(c.equipo === 'bien' ? PRO_HASH[norm('Domingo')] : 'otra'); };
    const e = document.querySelector('#escSmForm .btn-eq'); if (e) e.click();
    r += ' | equipo=' + (e ? 'pulsado' : 'sin botón');
    await Promise.resolve(); await Promise.resolve();   // la contraseña se comprueba con una promesa: así se apuntan en orden los pasos de la entrada del equipo
    r += ' pasos=' + leer();
  }
  return r;
};
const ESTADO_ENTRADA = () => {
  const quita = (t) => (t || '').replace(/"(ts|t|creado|fecha|id|hora|cuando)":("[^"]*"|\d+)/g, '').length;
  const pill = document.getElementById('escCliPill'), smErr = document.getElementById('escSmErr');
  // lo que pasa después, con esperas (aviso de ánimo a los 400 ms, bienvenida que se comprueba cada 1,2 s…): se cuenta, sin orden,
  // porque esas esperas no van unas detrás de otras y su orden cambia de una vez a otra (también en la app de antes)
  const n = {}; window.__llamadas.forEach(function(x){ n[x] = (n[x] || 0) + 1; });
  return ['pasos después=' + Object.keys(n).sort().map(x => x + '×' + n[x]).join(','), 'error=' + JSON.stringify(document.getElementById('loginError').textContent),
    'app=' + document.getElementById('app').style.display, 'splash=' + document.getElementById('view-splash').style.display,
    'cliente=' + clienteActual, 'sesión=' + !!window.fsdSesionCliente, 'vista=' + vistaActual, 'historial=' + JSON.stringify(navHist), 'profesional=' + isCoachView(),
    'edición=' + coachEditing + '/' + document.getElementById('app').classList.contains('coach-edit'),
    'esc-cliente=' + document.documentElement.classList.contains('esc-cliente'), 'pastilla=' + (pill ? pill.hidden + ':' + pill.innerText.replace(/\s+/g, ' ') : '-'),
    'errorEquipo=' + JSON.stringify(smErr ? smErr.textContent : '-'), 'equipo=' + sessionStorage.getItem('fsd_equipo_cliente'),
    'abiertas=' + Array.from(document.querySelectorAll('.show')).map(x => x.id || x.className).join(','),
    'canje=' + (typeof svCodigoCanje !== 'undefined' ? svCodigoCanje : '-'), 'toasts=' + JSON.stringify(window.__toasts),
    'avisos=' + Object.keys(localStorage).filter(x => /aviso/i.test(x)).map(x => x + ':' + quita(localStorage.getItem(x))).join(','),
    'datos=' + quita(localStorage.getItem(DB_KEY))].join(' | ');
};

// «Guardar el seguimiento»: lo que se ve y LO QUE SE GUARDA (registro, datos guardados, avisos, logros, mensajes), en
// cinco casos: sin motivación, envío, repetido la misma semana, corrección, y en modo servidor con foto.
const SEGUIMIENTO = async (pg) => {
  const out = [];
  const foto = async (et) => {
    await pg.waitForTimeout(1900);
    out.push(et + ' → ' + await pg.evaluate(() => {
      const norm = (o) => JSON.stringify(o, function(k, v){ if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v)) return 'FECHA'; if (typeof v === 'number' && v > 1e12) return 'TS'; if (typeof v === 'string' && /^\d{13}$/.test(v)) return 'TS'; if (k === 'sid') return 'SID'; if (k === 'txt') return 'TXT'; if (k === 'id' && /^sf/.test(v)) return 'FOTO'; if (k === 'svFotosT') return 'TS'; if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return 'DIA'; return v; });
      const k = clienteActual, l = SEGUIMIENTOS[k] || [];
      let guardado = ''; try { const t = norm(JSON.parse(localStorage.getItem(DB_KEY) || 'null')); let h = 0; for (let i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) | 0; guardado = 'guardado=' + t.length + '/' + h; } catch(e){ guardado = 'guardado=?'; }
      const logros = ((clientesData[k] || {}).logros || { lista: [] }).lista.map(x => x.id).join(',');
      return ['n=' + l.length, norm(l), 'toasts=' + JSON.stringify(window.__toasts), 'notis=' + (typeof notisCoach !== 'undefined' ? notisCoach.length : '-'), 'editando=' + (typeof sgEditando !== 'undefined' ? sgEditando : '-'), 'paso=' + (typeof exPaso !== 'undefined' ? exPaso : '-'), 'vista=' + vistaActual, 'logros=' + logros, guardado,
        'avisos=' + Object.keys(localStorage).filter(x => /aviso/i.test(x)).map(x => x + ':' + (localStorage.getItem(x) || '').length).join(',')].join(' || ');
    }));
    await pg.evaluate(() => { window.__toasts = []; });
  };
  await pg.evaluate(() => {
    window.__toasts = []; const t = toast; toast = function(m){ window.__toasts.push(String(m).slice(0, 60)); return t.apply(this, arguments); };
    window.fsdSesionCliente = true; goTo('seguimiento');
  });
  await pg.waitForTimeout(400);
  const rellenar = (motiv) => pg.evaluate((motiv) => {
    const sec = document.getElementById('view-seguimiento');
    const filas = sec.querySelectorAll('.esc-row');
    const b0 = filas[0] && filas[0].querySelectorAll('.esc-btn')[2]; if (b0) b0.click();
    if (motiv) { const b1 = filas[1] && filas[1].querySelectorAll('.esc-btn')[3]; if (b1) b1.click(); }
    Array.prototype.forEach.call(sec.querySelectorAll('input[type=range]'), function(r, i){ r.value = String(5 + i); r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); });
    const nums = sec.querySelectorAll('.row2col input'); if (nums[0]) { nums[0].value = '77,5'; nums[0].dispatchEvent(new Event('input', { bubbles: true })); }
    const tx = sec.querySelectorAll('.sg-text'); if (tx[0]) tx[0].value = 'Buena semana'; if (tx[2]) tx[2].value = 'Poco sueño';
  }, motiv);
  await rellenar(false); await pg.evaluate(() => guardarSeguimiento()); await foto('1 sin motivación');
  await rellenar(true); await pg.evaluate(() => guardarSeguimiento()); await foto('2 enviado');
  await pg.evaluate(() => goTo('seguimiento')); await pg.waitForTimeout(300);
  await rellenar(true); await pg.evaluate(() => guardarSeguimiento()); await foto('3 repetido');
  await pg.evaluate(() => { if (typeof sgEditar === 'function') sgEditar(); else sgEditando = true; }); await pg.waitForTimeout(300);
  await pg.evaluate(() => { const n = document.querySelectorAll('#view-seguimiento .row2col input'); if (n[0]) n[0].value = '76'; });
  await pg.evaluate(() => guardarSeguimiento()); await foto('4 corregido');
  // modo servidor (simulado) y fotos
  await pg.evaluate(async () => {   // carga otra vez servidor-seguimientos.js como si la app estuviera en modo servidor
    window.svActivo = function(){ return true; };
    const t = await (await fetch('servidor-seguimientos.js')).text();
    const sc = document.createElement('script'); sc.textContent = '{' + t + '\nlet __n = 0; svSgSesion = function(){ return true; }; svSgCliente = function(){ return true; }; svChId = function(){ return "id" + (++__n); }; svSgProgramar = function(){ window.__subidas = (window.__subidas || 0) + 1; };\n}'; document.head.appendChild(sc);
  });
  await pg.evaluate(() => {
    let n = 0; window.svSgSesion = function(){ return true; }; window.svSgCliente = function(){ return true; };
    window.__subidas = 0;
    SEGUIMIENTOS[clienteActual] = []; sgEditando = false; goTo('seguimiento');
  });
  await pg.waitForTimeout(300);
  await rellenar(true);
  await pg.evaluate(() => { sgFotosNuevas = { frente: new Blob(['x'], { type: 'image/jpeg' }) }; sgFotosPrevias = null; guardarSeguimiento(); });
  await foto('5 servidor nuevo con foto');
  out.push('5b → subidas=' + await pg.evaluate(() => window.__subidas + ' fotos=' + JSON.stringify(((SEGUIMIENTOS[clienteActual] || [])[0] || {}).fotos ? SEGUIMIENTOS[clienteActual][0].fotos.map(f => f.pos) : null)));
  await rellenar(true); await pg.evaluate(() => { sgEditando = true; const n = document.querySelectorAll('#view-seguimiento .row2col input'); if (n[0]) n[0].value = '75'; guardarSeguimiento(); });
  await foto('6 servidor corregido');
  out.push('6b → subidas=' + await pg.evaluate(() => window.__subidas));
  return out;
};
async function recorridos(b, url) {
  const out = [];
  for (const rol of ['cliente', 'pro', 'pro-ordenador']) {
    const { ctx, pg, errs } = await abrir(b, url, rol === 'pro-ordenador' ? ESCRITORIO(1440) : MOVIL, rol === 'cliente' ? 'cliente' : 'pro');
    for (const p of NAVEGAR[rol === 'cliente' ? 'cliente' : 'pro']) {
      const r = await pg.evaluate(({ p, ESTADO }) => {
        try {
          if (p[0] === 'goTo') goTo(p[1], p[2]); else if (p[0] === 'volver') volverAtras(); else if (p[0] === 'atras') window.__atrasR = atrasDentroApp();
          else if (p[0] === 'ficha') goToCliente(p[1]); else if (p[0] === 'tab') abrirTabPro(p[1]); else if (p[0] === 'vista') abrirVistaCliente(p[1]);
        } catch (e) { return 'EXC ' + e.message; }
        const est = (new Function('return (' + ESTADO + ')()'))();
        return p[0] === 'atras' ? est + ' · contesta ' + String(window.__atrasR) : est;
      }, { p, ESTADO: ESTADO.toString() });
      out.push(`navegar ${rol} ${p.join(':')} → ${r}`);
      await pg.waitForTimeout(120);
    }
    // «atrás» con cada ventana abierta (en el móvil)
    if (rol !== 'pro-ordenador') for (const id of VENTANAS) {
      out.push(`atrás ${rol} ${id} → ` + await pg.evaluate((id) => {
        window.__sp = [];
        ['cerrarAlergias', 'nhCerrarCompra', 'cmCerrarVisor', 'mjCerrarHoja'].forEach(function(n){ if (typeof window[n] === 'function' && !window[n].__sp) { const o = window[n]; window[n] = function(){ window.__sp.push(n + ':' + (arguments[0] || '')); return o.apply(this, arguments); }; window[n].__sp = true; } });
        // sin otras ventanas abiertas (las que haya dejado el recorrido): así «atrás» siempre actúa sobre la de la prueba
        document.querySelectorAll('.fsd-overlay.show, .picker-overlay.show').forEach(function(x){ x.classList.remove('show'); });
        document.querySelectorAll('#cmVisor, #cmMenu, .cm-fw, #obBienvenida').forEach(function(x){ x.remove(); });
        let el = document.getElementById(id);
        if (id === 'cmVisor') { el = document.createElement('div'); el.id = 'cmVisor'; el.className = 'cm-visor'; el.style.cssText = 'position:fixed;inset:0;z-index:999'; document.body.appendChild(el); }
        else if (id === 'nhCompra') { el = document.createElement('div'); el.id = 'nhCompra'; el.className = 'cm-fw show'; el.style.cssText = 'position:fixed;inset:0;z-index:999'; document.body.appendChild(el); }
        else { if (!el) el = mjHoja(id); el.innerHTML = el.innerHTML || '<div class="fsd-sheet">x</div>'; el.classList.add('show'); }
        let r; try { r = atrasDentroApp(); } catch (e) { r = 'EXC ' + e.message; }
        const e2 = document.getElementById(id);
        const res = [r, e2 ? (e2.classList.contains('show') ? 'abierta' : 'cerrada') : 'quitada', window.__sp.join(',')].join(' | ');
        if (e2) { e2.classList.remove('show'); if (id === 'cmVisor' || id === 'nhCompra') e2.remove(); }
        const dl = document.getElementById('dlgOverlay'); if (dl) dl.classList.remove('show');
        return res;
      }, id));
    }
    out.push(`errores ${rol} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // ficha de cliente
  for (const [nom, opc, papel] of [['móvil entrenador', MOVIL, 'entrenador'], ['ordenador entrenador', ESCRITORIO(1440), 'entrenador'], ['móvil dietista', MOVIL, 'dietista']]) {
    const { ctx, pg, errs } = await abrir(b, url, opc, 'pro');
    await pg.evaluate((papel) => { coachActivo.rol = papel; }, papel);
    for (const paso of ['cliA', 'cliB', 'editar', 'cliA']) {
      await pg.evaluate((p) => { if (p === 'editar') { goTo('entreno'); editarPlan(); } else goToCliente(p); }, paso);
      await pg.waitForTimeout(350);
      out.push(`ficha ${nom} ${paso} → ` + await pg.evaluate(() => {
        const v = document.getElementById('view-coach-cliente');
        return [clienteActual, typeof enSeccion !== 'undefined' ? enSeccion : '-', coachEditing, pantallaVisible()].join(' | ') + ' || ' + (v ? v.innerText.replace(/\s+/g, ' ').slice(0, 600) : '');
      }));
    }
    out.push(`errores ficha ${nom} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // editar el plan (entrenador y dietista): entrar, cambiar, guardar; sin cambios; plan ajeno
  for (const papel of ['entrenador', 'dietista']) {
    const { ctx, pg, errs } = await abrir(b, url, MOVIL, 'pro');
    await pg.evaluate((papel) => { coachActivo.rol = papel; window.__toasts = []; const t = toast; toast = function(m){ window.__toasts.push(String(m).slice(0, 70)); return t.apply(this, arguments); }; }, papel);
    const estado = () => pg.evaluate(() => {
      const k = clienteActual, d = clientesData[k] || {};
      const avisos = Object.keys(localStorage).filter(x => /aviso/i.test(x)).map(x => x + ':' + (localStorage.getItem(x) || '').replace(/"(ts|t|creado|fecha|id)":("[^"]*"|\d+)/g, '').length).join(',');
      const r = ['edit=' + coachEditing, 'vista=' + vistaActual, 'toasts=' + JSON.stringify(window.__toasts), 'rutina=' + (d.rutina ? Object.keys(d.rutina).sort().join('+') : '-'), 'btn=' + (document.getElementById('editarBtn') || {}).textContent, 'coach-edit=' + document.getElementById('app').classList.contains('coach-edit'), 'pcAntes=' + (typeof pcAntes !== 'undefined' && pcAntes !== null), 'avisos=' + avisos, 'ejercicios=' + document.querySelectorAll('#sesionesCont .ex-item').length].join(' | ');
      window.__toasts = []; return r;
    });
    const pasos = [
      ['ficha cliA', () => goToCliente('cliA')], ['entreno', () => abrirVistaCliente('entreno')], ['editar', () => editarPlan()],
      ['cambiar unas repeticiones', () => { const i = document.querySelector('#sesionesCont input:not([type=hidden])'); if (i) { i.value = String((+i.value || 0) + 2); i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); } }],
      ['guardar', () => { if (coachEditing) editarPlan(); }], ['editar otra vez', () => editarPlan()], ['guardar sin cambios', () => { if (coachEditing) editarPlan(); }],
      ['nutrición', () => abrirVistaCliente('plan')], ['editar nutrición', () => editarPlan()], ['guardar nutrición', () => { if (coachEditing) editarPlan(); }],
      ['editar el plan del otro', () => { if (coachEditing) editarPlan(); const v = coachActivo.rol === 'dietista' ? 'entreno' : 'plan'; vistaActual = v; editarPlan(); }],
    ];
    for (const [nom, fn] of pasos) {
      await pg.evaluate('(' + fn.toString() + ')()').catch(e => out.push('EXC ' + e.message));
      await pg.waitForTimeout(250);
      out.push(`editar ${papel} ${nom} → ` + await estado());
    }
    out.push(`errores editar ${papel} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // enviar mensajes en el chat (cliente y profesional, también respondiendo a un mensaje)
  for (const rol of ['cliente', 'pro']) {
    const { ctx, pg, errs } = await abrir(b, url, MOVIL, rol);
    await pg.evaluate((rol) => { if (rol === 'pro') { goToCliente('cliA'); abrirVistaCliente('chat'); } else goTo('chat'); }, rol);
    await pg.waitForTimeout(300);
    const estado = () => pg.evaluate(() => {
      const burbujas = Array.from(document.querySelectorAll('#chatList .bubble')).map(b => b.className.replace(/\s+/g, '.') + ':' + b.innerText.replace(/\s+/g, ' ').trim().slice(0, 60) + (b.querySelector('.rp-q') ? '[cita]' : ''));
      const quita = (t) => (t || '').replace(/"(ts|t|creado|fecha|id|hora|cuando)":("[^"]*"|\d+)/g, '').length;
      const avisos = Object.keys(localStorage).filter(x => /aviso/i.test(x)).map(x => x + ':' + quita(localStorage.getItem(x))).join(',');
      const k = clienteActual, d = clientesData[k] || {};
      return ['burbujas=' + JSON.stringify(burbujas.slice(-3)), 'n=' + burbujas.length, 'input=' + JSON.stringify(document.getElementById('chatInput').value), 'cita=' + (typeof cmReply !== 'undefined' && cmReply ? 'sí' : 'no'), 'sinLeer=' + JSON.stringify(d.sinLeer || d.chatSinLeer || null), 'avisos=' + avisos, 'datos=' + quita(localStorage.getItem(DB_KEY))].join(' | ');
    });
    const pasos = [
      ['vacío', () => { document.getElementById('chatInput').value = '   '; sendMsg(); }],
      ['mensaje', () => { document.getElementById('chatInput').value = 'Hola, ¿qué tal? 💪'; sendMsg(); }],
      ['respondiendo', () => { const bs = document.querySelectorAll('#chatList .bubble'); if (bs.length && typeof cmResponder === 'function') cmResponder(bs[0]); document.getElementById('chatInput').value = 'Respondo a esto'; sendMsg(); }],
    ];
    for (const [nom, fn] of pasos) {
      await pg.evaluate('(' + fn.toString() + ')()').catch(e => out.push('EXC ' + e.message));
      await pg.waitForTimeout(400);
      out.push(`chat ${rol} ${nom} → ` + await estado());
    }
    out.push(`errores chat ${rol} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // guardar el chat (guardarChat, saneamiento 18): lo que se guarda tras limpiar marcas, separadores, tarjetas y notas de voz
  for (const rol of ['cliente', 'pro']) {
    const { ctx, pg, errs } = await abrir(b, url, MOVIL, rol);
    await pg.evaluate((rol) => { if (rol === 'pro') { goToCliente('cliA'); abrirVistaCliente('chat'); } else goTo('chat'); }, rol);
    await pg.waitForTimeout(300);
    const r = await pg.evaluate(() => {
      const l = document.getElementById('chatList'); const out = [];
      const guardado = () => { guardarChat(); const c = (PLANES[clienteActual] || {}).chat; return typeof c === 'string' ? c.length + ':' + c.replace(/\s+/g, ' ').replace(/data-fid="mx[a-z0-9]+"/g, 'data-fid="(nuevo)"') : String(c); };   // los id nuevos llevan la hora
      out.push('tal cual → ' + guardado());
      const b = l.querySelector('.bubble');
      if (b) {
        b.classList.add('sel-on', 'cm-flash', 'dd-marca');
        b.insertAdjacentHTML('beforeend', '<span class="dd-x">x</span><span class="dd-tag">duda</span><span class="dd-chip">c</span>');
      }
      l.insertAdjacentHTML('afterbegin', '<div class="chat-dia">Hoy</div><div class="chat-nuevos">2 nuevos</div>');
      l.insertAdjacentHTML('beforeend', '<div class="bubble out"><div class="yt-card">vídeo</div>https://youtu.be/x</div>'
        + '<div class="bubble out"><div class="audio-b sonando buscando" data-dur="12"><button class="audio-play">⏸</button><div class="wave" role="slider" aria-label="a" aria-valuenow="3"><i class="on"></i><i></i></div><span class="audio-dur">0:03</span><span class="audio-vel">1,5×</span><span class="wave-dot"></span><audio data-enlazado="1"></audio></div></div>'
        + '<div class="bubble in"><p>texto **negrita**</p></div>');
      out.push('con marcas → ' + guardado());
      out.push('sin cliente → ' + (function(){ const k = clienteActual; clienteActual = null; let x; try { guardarChat(); x = 'ok'; } catch (e) { x = 'EXC ' + e.message; } clienteActual = k; return x; })());
      return out;
    });
    r.forEach(x => out.push(`guardar chat ${rol} ${x}`));
    out.push(`errores guardar chat ${rol} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // entrada del cliente con su código (enterApp): móvil, ordenador, el equipo en la vista del cliente y modo servidor
  for (const [nom, opc, c] of ENTRADAS) {
    const ctx = await b.newContext(opc); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message)); pg.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 160)); });
    await pg.goto(url); await pg.waitForTimeout(2000);   // pasados los avisos que salen al cargar (1,5 s)
    await pg.evaluate(SEMBRAR, { D, c });
    await pg.waitForTimeout(300);
    const r1 = await pg.evaluate(ENTRAR, c);
    await pg.waitForTimeout(1500);
    out.push(`entrada ${nom} → ${r1} || después: ` + await pg.evaluate(ESTADO_ENTRADA));
    out.push(`errores entrada ${nom} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // «atrás» (atrasDentroApp, saneamiento 17): qué contesta (true/false) y adónde lleva en cada situación
  for (const [rol, opc] of [['cliente', MOVIL], ['pro', MOVIL], ['pro-ordenador', ESCRITORIO(1440)]]) {
    const { ctx, pg, errs } = await abrir(b, url, opc, rol === 'cliente' ? 'cliente' : 'pro');
    const casos = rol === 'cliente'
      ? [['en Hoy', () => { goTo('hoy', true); navHist = []; }], ['en Entreno', () => { goTo('entreno'); }], ['en Perfil sin historial', () => { goTo('perfil', true); navHist = []; }],
         ['con el aviso de salir abierto', () => { goTo('hoy', true); navHist = []; atrasDentroApp(); }],
         ['en la bienvenida, paso 2', () => { obAbrir(); obPaso = 1; obPintar(); }],
         ['en la bienvenida, paso 1', () => { obAbrir(); obPaso = 0; obPintar(); }],
         ['con un diálogo', () => { abrirDialogo({ titulo: '¿Seguro?', texto: 'x' }); }],
         ['con mis facturas (servidor)', () => { const h = mjHoja('svFcMias'); h.innerHTML = '<div class="fsd-sheet">x</div>'; h.classList.add('show'); }]]
      : [['en el panel', () => { abrirTabPro('clientes'); }], ['en Seguimientos', () => { abrirTabPro('segs'); }], ['en Ajustes', () => { abrirTabPro('ajustes'); }],
         ['en Chats', () => { abrirTabPro('chats'); }], ['en la ficha', () => { goToCliente('cliA'); }], ['en la ficha, vista Entreno', () => { goToCliente('cliA'); abrirVistaCliente('entreno'); }],
         ['con anular un pago (servidor)', () => { abrirTabPro('clientes'); const h = mjHoja('svPgAnular'); h.innerHTML = '<div class="fsd-sheet">x</div>'; h.classList.add('show'); }],
         ['con la contraseña del profesional', () => { const e = document.getElementById('proPass'); if (e) e.classList.add('show'); }]];
    for (const [nom, fn] of casos) {
      const r = await pg.evaluate(({ fn, ESTADO }) => {
        let antes = '', ret;
        try { (new Function('return (' + fn + ')()'))(); antes = (new Function('return (' + ESTADO + ')()'))(); ret = atrasDentroApp(); } catch (e) { return 'EXC ' + e.message; }
        const abiertas = Array.from(document.querySelectorAll('.fsd-overlay.show, .picker-overlay.show, #obBienvenida, .show[id]')).map(x => x.id).filter(Boolean).sort().join(',');
        const res = 'contesta ' + String(ret) + ' · de ' + antes + ' a ' + (new Function('return (' + ESTADO + ')()'))() + ' · abiertas: ' + abiertas + ' · obPaso ' + (typeof obPaso !== 'undefined' ? obPaso : '-');
        // dejarlo limpio para el siguiente caso
        document.querySelectorAll('.fsd-overlay.show, .picker-overlay.show, .show[id]').forEach(x => { if (!/^(app|coachBar)$/.test(x.id)) x.classList.remove('show'); });
        document.querySelectorAll('#obBienvenida').forEach(x => x.remove());
        return res;
      }, { fn: fn.toString(), ESTADO: ESTADO.toString() });
      out.push(`atrás contesta ${rol} ${nom} → ${r}`);
      await pg.waitForTimeout(150);
    }
    out.push(`errores atrás contesta ${rol} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // panel del profesional (actualizarPanel, saneamiento 16): contadores, tarjetas, bajas, pagos, aviso de copia, notas y semanas
  for (const [rol, opc] of [['pro', MOVIL], ['pro-ordenador', ESCRITORIO(1440)]]) {
    const { ctx, pg, errs } = await abrir(b, url, opc, 'pro');
    const PANEL = () => {
      const t = (id) => { const e = document.getElementById(id); return e ? e.textContent.trim() + (e.classList.contains('warn') ? ' [rojo]' : '') + (e.hidden ? ' [oculto]' : '') : '—'; };
      const p = document.getElementById('view-coach-panel');
      return JSON.stringify({ clientes: t('statClientes'), revis: t('statRevis'), msg: t('statMsg'), pagos: t('ctabPagosN'), copia: !!document.getElementById('avisoCopia'),
        semanas: Object.keys(clientesData).map(k => clientesData[k].semana), tarjetas: Array.from(document.querySelectorAll('#listaClientes .cliente-card')).map(c => c.innerText.replace(/\s+/g, ' ').trim()),
        panel: p ? p.innerText.replace(/\s+/g, ' ').trim() : '' });
    };
    const pasos = [
      ['al entrar', () => {}],
      ['2 sin leer de Pedro', () => { sumarSinLeer('cliA'); sumarSinLeer('cliA'); actualizarPanel(); }],
      ['leídos', () => { const s = sinLeerDe(clavePro(coachActivo.u)); Object.keys(s).forEach(k => { s[k] = 0; }); guardarAvisos(); actualizarPanel(); }],
      ['Verónica de baja', () => { clientesData.cliB.baja = { fecha: '2026-11-01' }; actualizarPanel(); }],
      ['semana guardada atrasada', () => { clientesData.cliA.semana = '1 de 12'; actualizarPanel(); }],
      ['copia de hace 10 días', () => { localStorage.setItem(MJ_COPIA_KEY, new Date(Date.now() - 10 * 864e5).toISOString()); actualizarPanel(); }],
      ['copia de hoy', () => { localStorage.setItem(MJ_COPIA_KEY, new Date().toISOString()); actualizarPanel(); }],
      ['al volver al panel', () => { abrirTabPro('chats'); abrirTabPro('clientes'); }],
    ];
    for (const [nom, fn] of pasos) {
      await pg.evaluate('(' + fn.toString() + ')()').catch(e => out.push('EXC ' + e.message));
      await pg.waitForTimeout(300);
      out.push(`panel ${rol} ${nom} → ` + await pg.evaluate('(' + PANEL.toString() + ')()'));
    }
    // abrir la app con los datos ya guardados (semana atrasada) y volver a entrar: el refresco de la carga
    await pg.evaluate(() => { clientesData.cliA.semana = '1 de 12'; guardarTodo(); });
    await pg.reload(); await pg.waitForTimeout(1500);
    out.push(`panel ${rol} al cargar, semanas → ` + await pg.evaluate(() => JSON.stringify(Object.keys(clientesData).map(k => clientesData[k].semana))));
    await pg.evaluate(() => { document.querySelectorAll('.ob-capa, #cookieBanner').forEach(x => x.remove()); coachActivo = { u: 'Domingo', rol: 'entrenador' }; entrarAlPanel(); });
    await pg.waitForTimeout(400);
    out.push(`panel ${rol} al cargar y entrar → ` + await pg.evaluate('(' + PANEL.toString() + ')()'));
    out.push(`errores panel ${rol} → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  // guardar el seguimiento (como cliente)
  {
    const { ctx, pg, errs } = await abrir(b, url, MOVIL, 'cliente');
    (await SEGUIMIENTO(pg)).forEach(x => out.push('seguimiento ' + x));
    out.push(`errores seguimiento → ${JSON.stringify(errs)}`);
    await ctx.close();
  }
  return out;
}

function capturas(carpeta, raiz, puerto) {
  fs.mkdirSync(carpeta, { recursive: true });
  require('child_process').execFileSync(process.execPath, [path.join(__dirname, 'pantallas.cjs'), path.resolve(raiz)], { cwd: carpeta, env: Object.assign({}, process.env, { PUERTO: String(puerto), GITHUB_STEP_SUMMARY: '' }), stdio: 'ignore' });
}

(async () => {
  const [antes, nueva] = process.argv.slice(2);
  if (!antes || !nueva) { console.error('Uso: node comparar.cjs <app de antes> <app nueva>'); process.exit(2); }
  const sA = servir(antes, 8971), sN = servir(nueva, 8972);
  const b = await chromium.launch();
  const [rA, rN] = [await recorridos(b, 'http://127.0.0.1:8971/index.html'), await recorridos(b, 'http://127.0.0.1:8972/index.html')];
  await b.close(); sA.close(); sN.close();
  const dif = [];
  for (let i = 0; i < Math.max(rA.length, rN.length); i++) if (rA[i] !== rN[i]) dif.push(`- antes: ${rA[i]}\n  ahora: ${rN[i]}`);

  // capturas (pantallas.cjs en cada una) y comparación píxel a píxel
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'comparar-'));
  try { capturas(path.join(tmp, 'antes'), antes, 8973); } catch (e) { /* puede fallar en la de antes: se compara lo que haya */ }
  try { capturas(path.join(tmp, 'nueva'), nueva, 8974); } catch (e) { }
  const b2 = await chromium.launch(); const pg = await b2.newPage(); const distintas = [];
  const dirA = path.join(tmp, 'antes', 'capturas'), dirN = path.join(tmp, 'nueva', 'capturas');
  const lista = fs.existsSync(dirA) ? fs.readdirSync(dirA) : [];
  for (const f of lista) {
    if (!fs.existsSync(path.join(dirN, f))) { distintas.push(f + ' (falta en la nueva)'); continue; }
    const a = fs.readFileSync(path.join(dirA, f)).toString('base64'), n = fs.readFileSync(path.join(dirN, f)).toString('base64');
    if (a === n) continue;
    const px = await pg.evaluate(async ({ a, n }) => {
      const carga = (s) => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.src = 'data:image/png;base64,' + s; });
      const [ia, inn] = [await carga(a), await carga(n)];
      if (ia.width !== inn.width || ia.height !== inn.height) return -1;
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const x = c.getContext('2d');
      x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data;
      x.drawImage(inn, 0, 0); const dn = x.getImageData(0, 0, c.width, c.height).data;
      let n2 = 0; for (let i = 0; i < da.length; i += 4) if (Math.abs(da[i] - dn[i]) + Math.abs(da[i + 1] - dn[i + 1]) + Math.abs(da[i + 2] - dn[i + 2]) > 60) n2++;
      return n2;
    }, { a, n });
    if (px !== 0) distintas.push(`${f} (${px < 0 ? 'otro tamaño' : px + ' píxeles distintos'})`);
  }
  await b2.close();

  let md = `### Comparación con la app de antes\n\n${rN.length} comprobaciones de comportamiento · **${dif.length} diferencias** · ${lista.length} capturas · **${distintas.length} distintas**\n\n`;
  if (dif.length) md += '<details><summary>Comportamiento distinto</summary>\n\n```\n' + dif.join('\n').slice(0, 20000) + '\n```\n</details>\n\n';
  if (distintas.length) md += '<details><summary>Capturas distintas</summary>\n\n' + distintas.map(x => '- ' + x).join('\n') + '\n</details>\n';
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  fs.writeFileSync('comparacion.json', JSON.stringify({ antes: rA, ahora: rN, capturasDistintas: distintas }, null, 1));
})();
