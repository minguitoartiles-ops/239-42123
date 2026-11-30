// Comparador «antes y después» para los PR de saneamiento (revisión del código 2, 30/11/2026).
// Abre la app de antes (por ejemplo, main) y la nueva en un navegador automático, hace lo mismo en las dos y
// compara el resultado:
//   · recorridos de navegación como cliente y como profesional (pantalla, historial de «Volver», pestaña marcada);
//   · «atrás» con 28 ventanas abiertas una a una (qué se cierra y con qué función);
//   · la ficha de dos clientes (texto y estado), como entrenador y dietista, en móvil y ordenador;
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
  return [typeof pantallaVisible === 'function' ? pantallaVisible() : '', vistaActual, JSON.stringify(navHist), act, atras, document.getElementById('content').className].join(' | ');
};

const NAVEGAR = {
  cliente: [['goTo', 'entreno'], ['goTo', 'plan'], ['goTo', 'perfil'], ['goTo', 'ajustes'], ['volver'], ['volver'], ['goTo', 'ajustes'], ['volver'], ['goTo', 'chat'], ['goTo', 'seguimiento'], ['volver'], ['goTo', 'hoy'], ['goTo', 'progreso'], ['goTo', 'ajustes', true], ['volver'], ['atras'], ['atras']],
  pro: [['ficha', 'cliA'], ['goTo', 'entreno'], ['goTo', 'plan'], ['goTo', 'chat'], ['goTo', 'seguimiento'], ['volver'], ['atras'], ['tab', 'segs'], ['atras'], ['tab', 'planes'], ['tab', 'chats'], ['tab', 'pagos'], ['tab', 'tareas'], ['atras'], ['ficha', 'cliB'], ['atras'], ['atras']],
};
const VENTANAS = ['consentImagen', 'alergiasSheet', 'mjBloqueo', 'mjEditCli', 'mjCopiar', 'mjPago', 'mjTarifa', 'mjEnlace', 'mjBaja', 'nuPlanRapido', 'enAsistente', 'enPlantillas', 'enPlantNombre', 'enTecHoja', 'rcVer', 'rcHoja', 'muHoja', 'prPw', 'prPago', 'nuPlantNombre', 'nuPlantillas', 'prPagos', 'prEmisor', 'prFactura', 'cmVisor', 'nhCompra', 'svPgAnular', 'svFcMias'];

async function recorridos(b, url) {
  const out = [];
  for (const rol of ['cliente', 'pro']) {
    const { ctx, pg, errs } = await abrir(b, url, MOVIL, rol);
    for (const p of NAVEGAR[rol]) {
      const r = await pg.evaluate(({ p, ESTADO }) => {
        try {
          if (p[0] === 'goTo') goTo(p[1], p[2]); else if (p[0] === 'volver') volverAtras(); else if (p[0] === 'atras') atrasDentroApp();
          else if (p[0] === 'ficha') goToCliente(p[1]); else if (p[0] === 'tab') abrirTabPro(p[1]);
        } catch (e) { return 'EXC ' + e.message; }
        return (new Function('return (' + ESTADO + ')()'))();
      }, { p, ESTADO: ESTADO.toString() });
      out.push(`navegar ${rol} ${p.join(':')} → ${r}`);
      await pg.waitForTimeout(120);
    }
    // «atrás» con cada ventana abierta
    for (const id of VENTANAS) {
      out.push(`atrás ${rol} ${id} → ` + await pg.evaluate((id) => {
        window.__sp = [];
        ['cerrarAlergias', 'nhCerrarCompra', 'cmCerrarVisor', 'mjCerrarHoja'].forEach(function(n){ if (typeof window[n] === 'function' && !window[n].__sp) { const o = window[n]; window[n] = function(){ window.__sp.push(n + ':' + (arguments[0] || '')); return o.apply(this, arguments); }; window[n].__sp = true; } });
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
