// Pruebas de pantallas: abre la app en un navegador automático (Playwright) y recorre 15 pantallas del cliente y
// del profesional, en el móvil y en el ordenador (1440 y 2560 px), en modo claro y oscuro (62 capturas).
// En cada una mide: contenido que se sale por el lado, texto aplastado, contraste, letra pequeña, botones pequeños
// y errores de la app. Bloquea el PR si algo se sale, hay texto aplastado, la app da un error o una pantalla no abre.
// El contraste y los botones pequeños salen como avisos (la medida automática tiene algún falso positivo).
// Usa datos inventados (pantallas-datos.json y los de preparar()); no toca ningún servidor.
// Uso: node pantallas.cjs <carpeta de la app>
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const RAIZ = path.resolve(process.argv[2] || '../..');
const srv = http.createServer((q, r) => { let p = path.join(RAIZ, decodeURIComponent(q.url.split('?')[0])); if (p.endsWith('/')) p += 'index.html';
  if (!p.startsWith(RAIZ + path.sep)) { r.statusCode = 403; return r.end(); }
  fs.readFile(p, (e, b) => { if (e) { r.statusCode = 404; return r.end(); } r.setHeader('Content-Type', {'.js':'text/javascript','.css':'text/css','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.json':'application/json'}[path.extname(p)] || 'application/octet-stream'); r.end(b); }); });
if (require.main === module) srv.listen(Number(process.env.PUERTO || 8899), '127.0.0.1');   // como librería (comparar.cjs) no arranca su servidor
const D = JSON.parse(fs.readFileSync(__dirname + '/pantallas-datos.json', 'utf8'));
const MOVIL = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1' };
const ESCRITORIO = (w) => ({ viewport: { width: w, height: 1000 }, deviceScaleFactor: 1 });

function medir(){
  // ---------- se ejecuta en la página ----------
  const vw = innerWidth, out = { desborde: [], aplastado: [], tactil: [], contraste: [], letra: [] };
  const visible = (e) => { const r = e.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none' && parseFloat(s.opacity) > 0.05 && r.bottom > 0 && r.top < innerHeight * 3; };
  const nom = (e) => { const t = (e.getAttribute('aria-label') || e.textContent || e.value || e.placeholder || '').trim().replace(/\s+/g, ' ').slice(0, 40); return (e.id ? '#' + e.id : e.tagName.toLowerCase() + (e.className && typeof e.className === 'string' ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '')) + (t ? ' «' + t + '»' : ''); };
  if (document.scrollingElement.scrollWidth > vw + 2) out.desborde.push('página: ancho ' + document.scrollingElement.scrollWidth + ' > ' + vw);
  const todos = Array.from(document.querySelectorAll('body *')).filter(visible);
  todos.forEach(function(e){
    const r = e.getBoundingClientRect(), s = getComputedStyle(e);
    if (r.right > vw + 2 && s.position !== 'fixed' && !e.closest('[style*="overflow"],.esc-dcha') && r.left < vw) {
      let p = e.parentElement, cortado = false; while (p && p !== document.body) { const ps = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(ps.overflowX)) { cortado = true; break; } p = p.parentElement; }
      if (!cortado) out.desborde.push(nom(e) + ' se sale ' + Math.round(r.right - vw) + 'px');
    }
    const txt = Array.from(e.childNodes).filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
    if (txt.length >= 4 && r.width < 24 && r.height > 60) out.aplastado.push(nom(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
    if (txt.length) {
      const fs = parseFloat(s.fontSize); if (fs < 11.5) out.letra.push(nom(e) + ' ' + fs + 'px');
      // contraste aproximado: color del texto contra el primer fondo opaco hacia arriba
      const rgb = (c) => (c.match(/[\d.]+/g) || []).map(Number);
      let p = e, bg = null; while (p) { const b = rgb(getComputedStyle(p).backgroundColor); if (b.length >= 3 && (b.length < 4 || b[3] > 0.9)) { bg = b; break; } if (getComputedStyle(p).backgroundImage !== 'none') { bg = null; break; } p = p.parentElement; }
      const fg = rgb(s.color);
      if (bg && fg.length >= 3 && (fg.length < 4 || fg[3] > 0.9)) {
        const L = (c) => { const v = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
        const a = L(fg), b = L(bg), cr = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const grande = fs >= 24 || (fs >= 18.66 && parseInt(s.fontWeight) >= 700);
        const disab = e.closest('[disabled],[aria-disabled="true"]');
        if (!disab && cr < (grande ? 3 : 4.5)) out.contraste.push(nom(e) + ' ' + cr.toFixed(2) + ':1');
      }
    }
  });
  document.querySelectorAll('button, a[href], [role="button"], input:not([type="hidden"]), select, textarea, [onclick]').forEach(function(e){
    if (!visible(e) || e.closest('svg')) return; /* las zonas del muñeco de músculos (dentro del dibujo) no cuentan como botones */ const r = e.getBoundingClientRect();
    const m = Math.min(r.width, r.height);
    if (m < 24) out.tactil.push(nom(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height) + ' (menos de 24)');
    else if (m < 40 && matchMedia('(pointer: coarse)').matches) out.tactil.push(nom(e) + ' ' + Math.round(r.width) + '×' + Math.round(r.height));
  });
  Object.keys(out).forEach(k => { out[k] = Array.from(new Set(out[k])); });
  return out;
}

async function preparar(pg, rol, D){
  await pg.evaluate(({ rol, D }) => {
    document.querySelectorAll('.ob-capa, #cookieBanner').forEach(x => x.remove());
    try { localStorage.setItem('fsd_consent', JSON.stringify({ v: POLICY_V, pref: true, ts: Date.now() })); } catch(e){}
    try { localStorage.setItem('fsd_ios_instalar', String(Date.now())); } catch(e){}   // sin el recordatorio de «Añade la app» (sale a los 4 s y hacía que unas capturas salieran a veces con él y a veces sin él)
    const nutP = { v: 1, comidas: [{ id: 'm1', titulo: 'Desayuno', grupos: {} }, { id: 'm2', titulo: 'Comida', grupos: {} }] };
    const nutR = { v: 1, comidas: {}, elegidos: {} };
    [['cliA', 'Pedro Pitos', 'ABCD2345'], ['cliB', 'Verónica González Herrera', 'EFGH6789']].forEach(function(c){
      clientesData[c[0]] = { nombre: c[1], semanaRef: mjISO(mjLunes()), codigo: c[2], objetivo: 'Ganar fuerza', semana: '3 de 12', fechaAlta: '2026-10-01', duracion: 12, peso: '78', altura: '178', edad: '34' };
      PLANES[c[0]] = { ent: fsdMdIdsHtml(fsdLimpiarHtml(fsdEntPintar(fsdEntUnir(D.pauta, D.reg)))), nut: fsdMdIdsHtml(fsdLimpiarHtml(fsdNutPintar(fsdNutUnir(nutP, nutR)))), chat: fsdChatPintar({ v: 1, mensajes: [
        { id: 'm1', lado: 'in', de: 'Domingo', ts: '2026-11-23T10:00:00Z', tipo: 'texto', texto: '¿Qué tal el entreno de hoy?' },
        { id: 'm2', lado: 'out', ts: '2026-11-23T10:05:00Z', tipo: 'texto', texto: 'Genial, he subido peso en press banca' } ] }) };
    });
    guardarTodo();
    if (rol === 'cliente') { document.getElementById('accessCode').value = 'ABCD2345'; enterApp(); }
    else {
      window.fsdDatos = { esErrorAcceso: () => true, notas: { lista: async () => [
        { id: '00000000-0000-0000-0000-000000000001', texto: 'Competición de Pedro (powerlifting)', fecha: mjISO(new Date(Date.now() + 9 * 864e5)), hecha: false, creada: '2026-11-20T10:00:00Z' },
        { id: '00000000-0000-0000-0000-000000000002', texto: 'Cambiar el plan de Verónica', fecha: mjISO(new Date()), hecha: false, creada: '2026-11-21T10:00:00Z' },
        { id: '00000000-0000-0000-0000-000000000003', texto: 'Llamar a la gestoría', fecha: null, hecha: false, creada: '2026-11-22T10:00:00Z' } ] },
        quienSoy: async () => ({ rol: 'entrenador', activo: true }), derechos: { lista: async () => [], escuchar: () => () => {} }, registro: { permisos: async () => [] }, auth: { dosPasos: { estado: async () => ({ activa: false, factores: [] }) } } };
      coachActivo = { u: 'Domingo', rol: 'entrenador' }; entrarAlPanel();
      window.dispatchEvent(new Event('fsd:pro-dentro'));
    }
  }, { rol, D });
  await pg.waitForTimeout(500);
}
const quitar = (pg) => pg.evaluate(() => { document.querySelectorAll('.ob-capa, #cookieBanner').forEach(x => x.remove()); });

const PANT = {
  cliente: [['Hoy', p => p.evaluate(() => goTo('hoy'))], ['Entreno', p => p.evaluate(() => goTo('entreno'))], ['Nutrición', p => p.evaluate(() => goTo('plan'))],
            ['Seguimiento', p => p.evaluate(() => goTo('seguimiento'))], ['Progreso', p => p.evaluate(() => goTo('progreso'))], ['Chat', p => p.evaluate(() => goTo('chat'))], ['Ajustes', p => p.evaluate(() => goTo('ajustes'))]],
  pro: [['Clientes', p => p.evaluate(() => abrirTabPro('clientes'))], ['Seguimientos', p => p.evaluate(() => abrirTabPro('segs'))], ['Entrenamientos', p => p.evaluate(() => abrirTabPro('planes'))],
        ['Chats', p => p.evaluate(() => abrirTabPro('chats'))], ['Pagos', p => p.evaluate(() => abrirTabPro('pagos'))], ['Tareas', p => p.evaluate(() => abrirTabPro('tareas'))],
        ['Ajustes', p => p.evaluate(() => abrirTabPro('ajustes'))], ['Ficha cliente', p => p.evaluate(() => goToCliente('cliA'))]],
};
module.exports = { MOVIL, ESCRITORIO, preparar, medir, D, srv, quitar, PANT };
if (require.main === module) (async () => {
  const b = await chromium.launch(); const res = [];
  fs.mkdirSync('capturas', { recursive: true });
  const URL_APP = 'http://127.0.0.1:' + Number(process.env.PUERTO || 8899) + '/index.html';
  const casos = [['cliente', 'móvil', MOVIL], ['pro', 'móvil', MOVIL], ['pro', 'ordenador 1440', ESCRITORIO(1440)], ['pro', 'ordenador 2560', ESCRITORIO(2560)]];
  for (const [rol, disp, opc] of casos) for (const tema of ['light', 'dark']) {
    const ctx = await b.newContext(Object.assign({ colorScheme: tema }, opc)); const pg = await ctx.newPage(); const errs = [];
    pg.on('pageerror', e => errs.push(e.message));
    pg.on('console', m => { if (m.type() === 'error' && /^\[gancho /.test(m.text())) errs.push(m.text()); });   // un gancho que falla no rompe la pantalla, pero es un error
    await pg.goto(URL_APP); await pg.waitForTimeout(1000);
    // una capa puesta por fuera de los ganchos (después de instalarlos) es un fallo: la norma es engancharse con fsdTras/fsdAntes
    (await pg.evaluate(() => Object.keys(FSD_GANCHOS).concat(Object.keys(FSD_ANTES))
      .filter((x, i, a) => a.indexOf(x) === i && typeof window[x] === 'function' && !window[x].__fsdGanchos && !window[x].__fsdCapaPermitida)))
      .forEach(x => errs.push('capa por fuera de los ganchos en ' + x + ' (usa fsdTras/fsdAntes)'));
    await preparar(pg, rol, D);
    // sin animaciones: así cada captura sale siempre igual y se puede comparar con la de antes (comparar.cjs)
    await pg.addStyleTag({ content: '*,*::before,*::after{animation-duration:0s !important;animation-delay:0s !important;transition-duration:0s !important;transition-delay:0s !important}' });
    for (const [nombre, ir] of PANT[rol]) {
      await quitar(pg);
      try { await ir(pg); } catch(e) { res.push({ rol, disp, tema, nombre, error: e.message.slice(0, 160) }); continue; }
      await pg.waitForTimeout(450); await quitar(pg); await pg.waitForTimeout(100);
      const m = await pg.evaluate(medir);
      const f = `${rol}_${disp.replace(/\s/g, '')}_${tema}_${nombre.replace(/\s/g, '')}.png`.normalize('NFD').replace(/[̀-ͯ]/g, '');
      await pg.screenshot({ path: 'capturas/' + f, fullPage: false });
      res.push({ rol, disp, tema, nombre, captura: f, ...m });
    }
    res.push({ rol, disp, tema, nombre: '(errores de la app)', js: Array.from(new Set(errs)).slice(0, 8) });
    await ctx.close();
  }
  fs.writeFileSync('resultado.json', JSON.stringify(res, null, 1));
  await b.close(); srv.close();

  // ---------- veredicto ----------
  const donde = (x) => `${x.rol} · ${x.disp} · ${x.tema === 'light' ? 'claro' : 'oscuro'} · ${x.nombre}`;
  const fallos = [], avisos = [];
  for (const x of res) {
    if (x.error) fallos.push(`${donde(x)}: la pantalla no abre (${x.error})`);
    (x.js || []).forEach(e => fallos.push(`${donde(x)}: error de la app: ${e.slice(0, 160)}`));
    (x.desborde || []).forEach(e => fallos.push(`${donde(x)}: se sale por el lado: ${e}`));
    (x.aplastado || []).forEach(e => fallos.push(`${donde(x)}: texto aplastado: ${e}`));
    (x.contraste || []).forEach(e => avisos.push(`${donde(x)}: contraste bajo: ${e}`));
    (x.tactil || []).filter(e => /menos de 24/.test(e)).forEach(e => avisos.push(`${donde(x)}: botón pequeño: ${e}`));
  }
  const capturas = res.filter(x => x.captura).length;
  let md = `### Pruebas de pantallas\n\n${capturas} capturas · **${fallos.length} fallos** · ${avisos.length} avisos (las capturas están en «Artifacts» de esta ejecución)\n\n`;
  if (fallos.length) md += '**Fallos (bloquean):**\n\n' + fallos.map(f => '- ' + f).join('\n') + '\n\n';
  if (avisos.length) md += '<details><summary>Avisos (no bloquean)</summary>\n\n' + avisos.map(f => '- ' + f).join('\n') + '\n\n</details>\n';
  console.log(md);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, md + '\n');
  avisos.slice(0, 10).forEach(a => console.log('::warning::' + a));
  fallos.forEach(f => console.log('::error::' + f));
  process.exit(fallos.length ? 1 : 0);
})();
