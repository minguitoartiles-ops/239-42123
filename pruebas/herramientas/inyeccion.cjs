// Prueba de inyección de código (auditoría de seguridad del 8/12/2026).
// Hace de atacante: mete trampas de código en todo lo que escribe un cliente (seguimientos, fotos,
// cuestionario, alergias, datos de factura, nombre), las guarda y las vuelve a cargar como lo haría la app,
// y recorre las pantallas del cliente y del profesional. Si alguna trampa llega a ejecutarse, falla.
// Uso: cd pruebas/herramientas && node inyeccion.cjs ../..
const { MOVIL, ESCRITORIO, preparar, D, srv, quitar, PANT } = require('./pantallas.cjs');
const { chromium } = require('playwright');
const PUERTO = Number(process.env.PUERTO || 8899);
const MARCA = 'window.__xss=(window.__xss||[]).concat(1)';
const TRAMPAS = [
  '<img src=x onerror="' + MARCA + '">',                                        // etiqueta nueva
  '" autofocus onfocus="' + MARCA + '" onmouseover="' + MARCA + '" x="',        // salirse de un atributo con "
  "');" + MARCA + ";('",                                                         // salirse de un onclick="f('…')"
];

async function probar(b, rol, opc, T){
  const ctx = await b.newContext(opc); const pg = await ctx.newPage(); pg.on('dialog', d => d.dismiss());
  await pg.goto('http://127.0.0.1:' + PUERTO + '/index.html'); await pg.waitForTimeout(700);
  await preparar(pg, rol, D); await quitar(pg);
  await pg.evaluate((T) => {
    const ahora = new Date().toISOString(), antes = new Date(Date.now() - 8 * 864e5).toISOString();
    Object.keys(clientesData).forEach(function(k){
      // seguimiento tal cual (como si alguien hubiera tocado lo guardado en el móvil)
      const crudo = { s: T, peso: T, e: T, n: T, m: T, x: T, agujetas: T, d: T, prog: T, obs: T, pasos: T, cardio: T,
                      textos: [T, T, T, T], med: { peso: T, cintura: T }, fotos: [{ pos: 'frente', id: T }, { pos: 'perfil', id: 'sf1' }] };
      const r1 = Object.assign(JSON.parse(JSON.stringify(crudo)), { fecha: ahora });
      // y el mismo pasado por la limpieza de lo que llega del servidor
      const r2 = typeof svSgDatos === 'function' ? Object.assign(svSgDatos(crudo), { fecha: antes }) : Object.assign({}, r1, { fecha: antes });
      SEGUIMIENTOS[k] = [r1, r2];
      const cuenta = { cuestionario: { fecha: '2026-11-01', r: { objetivo: T, notas: T, lesiones: T } },
                       alergias: { fecha: '2026-11-01', otras: T, items: {}, gastro: { items: [], txt: T } }, nombreFiscal: T, dirFiscal: T };
      Object.assign(clientesData[k], typeof svSaLimpiar === 'function' ? svSaLimpiar(cuenta) : {});
      clientesData[k].nombre = 'Ana ' + T.replace(/[<>]/g, '');
    });
    // se guarda y se vuelve a cargar por el camino normal de la app
    guardarTodo(); Object.keys(SEGUIMIENTOS).forEach(function(k){ delete SEGUIMIENTOS[k]; }); cargarTodo();
  }, T);
  for (const [, ir] of PANT[rol]) { try { await quitar(pg); await ir(pg); await pg.waitForTimeout(150); await pg.mouse.move(195, 400); } catch (e) {} }
  if (rol === 'pro') for (const v of ['seguimiento', 'progreso', 'hoy', 'perfil', 'CQ', 'CF']) {
    try {
      await pg.evaluate((v) => {
        const k0 = Object.keys(clientesData)[0]; goToCliente(k0);
        if (v === 'CQ') cqVerPro(k0); else if (v === 'CF') cfAbrir(); else abrirVistaCliente(v);
      }, v);
      await pg.waitForTimeout(150); await pg.mouse.move(100, 300);
    } catch (e) {}
  }
  const n = await pg.evaluate(() => (window.__xss || []).length);
  // control: la prueba de verdad detecta una trampa si se ejecuta
  const control = await pg.evaluate((m) => { document.body.insertAdjacentHTML('beforeend', '<img src=x onerror="' + m + '">'); return new Promise(r => setTimeout(() => r((window.__xss || []).length), 300)); }, MARCA);
  await ctx.close();
  return { n, control };
}

(async () => {
  srv.listen(PUERTO, '127.0.0.1');
  const b = await chromium.launch(); let fallos = 0;
  for (const [rol, opc, nombre] of [['pro', MOVIL, 'móvil'], ['pro', ESCRITORIO(1440), 'ordenador'], ['cliente', MOVIL, 'móvil']]) {
    for (let t = 0; t < TRAMPAS.length; t++) {
      const { n, control } = await probar(b, rol, opc, TRAMPAS[t]);
      const ok = n === 0 && control > n;
      if (!ok) fallos++;
      console.log((ok ? '✓' : '✗') + ` ${rol} (${nombre}) trampa ${t + 1}: ` + (n ? `se ejecutó ${n} veces` : 'no se ejecuta') + (control > n ? '' : ' · ¡el control no detecta nada!'));
    }
  }
  await b.close(); srv.close();
  if (fallos) { console.error(`\n${fallos} pruebas con código colado`); process.exit(1); }
  console.log('\nNinguna trampa de código se ejecuta.');
})();
