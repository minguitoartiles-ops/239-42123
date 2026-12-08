// Pruebas del acceso de profesionales de la app (backend/auth.js) contra Supabase local.
// Se ejecutan en GitHub Actions, desde backend/: npm run probar
// Variables: API_URL, ANON_KEY, SERVICE_ROLE_KEY (de `supabase status`).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { crearAuth } from './auth.js';

const API = process.env.API_URL;
const ANON = process.env.ANON_KEY;
const SERVICIO = process.env.SERVICE_ROLE_KEY;
const admin = createClient(API, SERVICIO, { auth: { persistSession: false } });
const nuevo = () => createClient(API, ANON, { auth: { persistSession: false, autoRefreshToken: false } });

const CLAVE = 'Clave-de-prueba-larga-123';
const sufijo = Math.random().toString(36).slice(2, 8);

async function crearUsuario(email) {
  const { data, error } = await admin.auth.admin.createUser({ email, password: CLAVE, email_confirm: true });
  if (error) throw error;
  return data.user.id;
}

test('Acceso de profesionales', async (t) => {
  const fatima = await crearUsuario(`fatima-${sufijo}@prueba.local`);
  await crearUsuario(`cliente-${sufijo}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert({ user_id: fatima, nombre: 'Fátima', rol: 'dietista' });
    if (error) throw error;
  }

  await t.test('Una profesional entra y el servidor le da su papel', async () => {
    const sb = nuevo();
    const p = await crearAuth(sb).entrar(`  FATIMA-${sufijo}@prueba.local `, CLAVE);
    assert.equal(p.nombre, 'Fátima');
    assert.equal(p.rol, 'dietista');
    const { data } = await sb.auth.getSession();
    assert.ok(data.session, 'queda con sesión');
  });

  await t.test('Con una contraseña incorrecta no entra', async () => {
    await assert.rejects(crearAuth(nuevo()).entrar(`fatima-${sufijo}@prueba.local`, 'Otra-Clave-123'),
      /Correo o contraseña incorrectos/);
  });

  await t.test('Una cuenta que no es del equipo no entra y no se queda con sesión', async () => {
    const sb = nuevo();
    await assert.rejects(crearAuth(sb).entrar(`cliente-${sufijo}@prueba.local`, CLAVE),
      /no es de un profesional/);
    const { data } = await sb.auth.getSession();
    assert.equal(data.session, null);
  });

  await t.test('Sin correo o sin contraseña no se intenta', async () => {
    await assert.rejects(crearAuth(nuevo()).entrar('', CLAVE), /Escribe tu correo/);
    await assert.rejects(crearAuth(nuevo()).entrar(`fatima-${sufijo}@prueba.local`, ''), /Escribe tu correo/);
  });

  await t.test('Salir cierra la sesión', async () => {
    const sb = nuevo();
    const auth = crearAuth(sb);
    await auth.entrar(`fatima-${sufijo}@prueba.local`, CLAVE);
    await auth.salir();
    const { data } = await sb.auth.getSession();
    assert.equal(data.session, null);
  });

  await t.test('Sin sesión, la tabla del equipo no se puede leer', async () => {
    const { data } = await nuevo().from('equipo').select('*');
    assert.deepEqual(data ?? [], []);
  });
});

// ---------------------------------------------------------------------
// Paso 2 · Fichas de clientes desde el servidor (backend/clientes.js)
// ---------------------------------------------------------------------
import { crearClientes } from './clientes.js';

test('Clientes desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const domingo = await crearUsuario(`domingo-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert({ user_id: domingo, nombre: 'Domingo', rol: 'entrenador' });
    if (error) throw error;
  }
  // Cada prueba «llega» desde una dirección distinta: así no cuenta para el límite de canjes de las otras pruebas
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const otroDispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });

  const equipo = otroDispositivo();
  await crearAuth(equipo).entrar(`domingo-${s}@prueba.local`, CLAVE);
  const fichas = crearClientes(equipo);
  let alta;

  await t.test('El equipo da de alta y el servidor calcula el acceso', async () => {
    alta = await fichas.crear({ nombre: `Ana ${s}`, objetivo: 'Perder grasa', telefono: '612 345 678',
      programa_semanas: 16, tarifa: 'mensual', precio: 60, pagado: true });
    assert.match(alta.codigo, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    const dias = (Date.parse(alta.acceso_hasta) - Date.parse(new Date().toISOString().slice(0, 10))) / 864e5;
    assert.ok(dias >= 28 && dias <= 31, `mensual: ${alta.acceso_hasta}`);
    const lista = await fichas.listar();
    const ana = lista.find((x) => x.id === alta.id);
    assert.ok(ana, 'aparece en la lista');
    assert.equal(ana.telefono, '612345678');
    assert.equal(ana.programa_semanas, 16);
    assert.equal(ana.user_id, null);
  });

  await t.test('Un correo mal escrito se rechaza con un mensaje claro', async () => {
    await assert.rejects(fichas.crear({ nombre: 'X', email: 'sin-arroba' }), /no es válido/);
  });

  await t.test('El equipo edita la ficha; lo que no se puede tocar se ignora', async () => {
    await fichas.actualizar(alta.id, { nombre: `Ana María ${s}`, programa_semanas: 24, acceso_hasta: '2099-01-01', user_id: domingo });
    const { data } = await admin.from('clientes').select('nombre, programa_semanas, acceso_hasta, user_id').eq('id', alta.id).single();
    assert.equal(data.nombre, `Ana María ${s}`);
    assert.equal(data.programa_semanas, 24);
    assert.equal(data.acceso_hasta, alta.acceso_hasta);
    assert.equal(data.user_id, null);
    await assert.rejects(fichas.actualizar(alta.id, { email: 'mal' }), /no es válido/);
  });

  await t.test('El cliente canjea su código, crea su cuenta y entra', async () => {
    const movil = otroDispositivo();
    const suyas = crearClientes(movil);
    await suyas.canjear(alta.codigo.toLowerCase(), ` Ana-${s}@Prueba.local `, CLAVE);
    const quien = await crearAuth(movil).entrarCliente(`ana-${s}@prueba.local`, CLAVE);
    assert.equal(quien.id, alta.id);
    const f = await suyas.miFicha();
    assert.equal(f.id, alta.id);
    const lista = await suyas.listar();
    assert.deepEqual(lista.map((x) => x.id), [alta.id], 'un cliente solo ve su ficha');
    await suyas.actualizar(alta.id, { nombre: 'Me lo cambio' }).catch(() => {});
    const { data } = await admin.from('clientes').select('nombre').eq('id', alta.id).single();
    assert.notEqual(data.nombre, 'Me lo cambio', 'un cliente no se cambia su ficha');
  });

  await t.test('El código ya canjeado no vale otra vez, ni se crea otro código para quien ya tiene cuenta', async () => {
    await assert.rejects(crearClientes(otroDispositivo()).canjear(alta.codigo, `otra-${s}@prueba.local`, CLAVE), /no válido o caducado/);
    await assert.rejects(fichas.nuevoCodigo(alta.id));
  });

  await t.test('Un profesional no entra como cliente, y una cuenta sin ficha tampoco', async () => {
    await assert.rejects(crearAuth(otroDispositivo()).entrarCliente(`domingo-${s}@prueba.local`, CLAVE), /es de un profesional/);
    await crearUsuario(`suelto-${s}@prueba.local`);
    const sb = otroDispositivo();
    await assert.rejects(crearAuth(sb).entrarCliente(`suelto-${s}@prueba.local`, CLAVE), /no tiene acceso/);
    const { data } = await sb.auth.getSession();
    assert.equal(data.session, null, 'sin sesión tras el rechazo');
  });
});

// ---------------------------------------------------------------------
// Paso 3 · Pautas y registros desde el servidor (backend/planes.js)
// ---------------------------------------------------------------------
import { crearPlanes } from './planes.js';
import { crearChat } from './chat.js';
import { crearSeguimientos } from './seguimientos.js';
import { crearArchivos } from './archivos.js';
import { crearPerfiles } from './perfiles.js';

test('Planes desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });
  const dom = await crearUsuario(`dom-${s}@prueba.local`);
  const fat = await crearUsuario(`fat-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert([
      { user_id: dom, nombre: 'Domingo', rol: 'entrenador' },
      { user_id: fat, nombre: 'Fátima', rol: 'dietista' },
    ]);
    if (error) throw error;
  }
  const sbD = dispositivo(); await crearAuth(sbD).entrar(`dom-${s}@prueba.local`, CLAVE);
  const sbF = dispositivo(); await crearAuth(sbF).entrar(`fat-${s}@prueba.local`, CLAVE);
  const alta = await crearClientes(sbD).crear({ nombre: `Lucía ${s}`, tarifa: 'mensual', pagado: true });
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `lucia-${s}@prueba.local`, CLAVE);
  await crearAuth(sbC).entrarCliente(`lucia-${s}@prueba.local`, CLAVE);
  const pD = crearPlanes(sbD), pF = crearPlanes(sbF), pC = crearPlanes(sbC);
  t.after(() => { for (const x of [sbD, sbF, sbC]) x.realtime.disconnect(); });   // que no quede nada abierto al terminar
  // 8/12 · semanas relativas a hoy: el cliente solo puede apuntar en semanas cercanas (límite contra el abuso)
  const semISO = (dias) => { const t = new Date(Date.now() + dias * 864e5); t.setUTCHours(0, 0, 0, 0); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
    const y = t.getUTCFullYear(); return y + '-W' + String(Math.ceil(((t - Date.UTC(y, 0, 1)) / 864e5 + 1) / 7)).padStart(2, '0'); };
  const id = alta.id, semana = semISO(0), anterior = semISO(-7), desde = semISO(-28);

  await t.test('Cada profesional guarda la pauta de su área, y solo la suya', async () => {
    await pD.guardarPauta('ent', id, { v: 1, sesiones: [{ id: 's1', titulo: 'Día 1' }] });
    await assert.rejects(pD.guardarPauta('nut', id, { v: 1, comidas: [] }), /permiso/);
    await pF.guardarPauta('nut', id, { v: 1, comidas: [{ id: 'm1', titulo: 'Desayuno' }] });
    await assert.rejects(pF.guardarPauta('ent', id, { v: 1, sesiones: [] }), /permiso/);
  });

  await t.test('El cliente ve sus pautas y apunta su semana', async () => {
    const r = await pC.traer([id], desde);
    assert.equal(r[id].ent.pauta.sesiones[0].titulo, 'Día 1');
    assert.equal(r[id].nut.pauta.comidas[0].titulo, 'Desayuno');
    await pC.guardarRegistro('ent', id, semana, { v: 1, sesiones: { s1: { hecha: '1' } }, ejercicios: {} });
    await pC.guardarRegistro('ent', id, semana, { v: 1, sesiones: { s1: { hecha: '1', hechaFecha: '2026-11-02' } }, ejercicios: {} });
    await pC.guardarRegistro('nut', id, semana, { v: 1, comidas: { m1: { tomada: '1' } }, elegidos: {} });
    await assert.rejects(pC.guardarPauta('ent', id, { v: 1, sesiones: [] }), /permiso/);
  });

  await t.test('El equipo ve lo que ha apuntado el cliente, pero no puede cambiarlo', async () => {
    const r = await pD.traer(null, desde);
    assert.equal(r[id].ent.semana, semana);
    assert.equal(r[id].ent.registro.sesiones.s1.hechaFecha, '2026-11-02');
    assert.equal(r[id].nut.registro.comidas.m1.tomada, '1');
    await assert.rejects(pD.guardarRegistro('ent', id, semana, {}), /permiso/);
  });

  await t.test('Se trae solo la semana más reciente', async () => {
    await pC.guardarRegistro('ent', id, anterior, { v: 1, viejo: true });
    const r = await pC.traer([id], desde);
    assert.equal(r[id].ent.semana, semana);
    assert.equal(r[id].ent.registro.viejo, undefined);
  });

  await t.test('Datos no válidos se rechazan antes de llegar al servidor', async () => {
    await assert.rejects(pC.traer(['no-es-un-id'], desde), /no válido/);
    await assert.rejects(pC.guardarRegistro('ent', id, 'semana 45', {}), /no válida/);
    await assert.rejects(pC.guardarRegistro('otra', id, semana, {}), /no válido/);
  });

  await t.test('En tiempo real: el equipo se entera cuando el cliente apunta algo', async () => {
    const recibido = new Promise((ok) => { const fuera = pD.escuchar((x, tabla, fila) => { if (x === id) { fuera(); ok({ x, tabla, fila }); } }); });
    await new Promise((ok) => setTimeout(ok, 4000));                 // que la suscripción quede lista (en GitHub a veces tarda)
    await pC.guardarRegistro('nut', id, semana, { v: 1, comidas: { m1: { tomada: '1' } }, elegidos: { a1: '1' } });
    const r = await Promise.race([recibido, new Promise((_, mal) => setTimeout(() => mal(new Error('no llegó el aviso')), 20000))]);
    assert.equal(r.x, id);
    // 8/11 · el aviso trae la fila: la app la usa sin volver a pedirla
    assert.equal(r.tabla, 'registro_nutricion');
    assert.equal(r.fila.semana, semana);
    assert.equal(r.fila.datos.comidas.m1.tomada, '1');
  });
});

test('Chat desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });
  const dom = await crearUsuario(`cdom-${s}@prueba.local`);
  const fat = await crearUsuario(`cfat-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert([
      { user_id: dom, nombre: 'Domingo', rol: 'entrenador' },
      { user_id: fat, nombre: 'Fátima', rol: 'dietista' },
    ]);
    if (error) throw error;
  }
  const sbD = dispositivo(); await crearAuth(sbD).entrar(`cdom-${s}@prueba.local`, CLAVE);
  const sbF = dispositivo(); await crearAuth(sbF).entrar(`cfat-${s}@prueba.local`, CLAVE);
  const alta = await crearClientes(sbD).crear({ nombre: `Marta ${s}`, tarifa: 'mensual', pagado: true });
  const otra = await crearClientes(sbD).crear({ nombre: `Nora ${s}`, tarifa: 'mensual', pagado: true });
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `marta-${s}@prueba.local`, CLAVE);
  await crearAuth(sbC).entrarCliente(`marta-${s}@prueba.local`, CLAVE);
  const cD = crearChat(sbD), cF = crearChat(sbF), cC = crearChat(sbC);
  t.after(() => { for (const x of [sbD, sbF, sbC]) x.realtime.disconnect(); });
  const id = alta.id;
  const nuevo = () => crypto.randomUUID();
  const m1 = nuevo(), m2 = nuevo();

  await t.test('El cliente escribe; reintentar el mismo mensaje no lo duplica', async () => {
    await cC.enviar({ id: m1, clienteId: id, lado: 'out', texto: 'Hola, tengo una duda con la cena' });
    await cC.enviar({ id: m1, clienteId: id, lado: 'out', texto: 'Hola, tengo una duda con la cena' });
    const r = await cC.traer(id);
    assert.equal(r.mensajes.length, 1);
    assert.equal(r.dudas.length, 0);
  });

  await t.test('El equipo responde citando; el cliente sabe quién le escribe', async () => {
    await cD.enviar({ id: m2, clienteId: id, lado: 'in', texto: 'Te lo miro', citaDe: m1 });
    const r = await cC.traer(id);
    assert.equal(r.mensajes[1].cita_de, m1);
    const eq = await cC.equipo();
    assert.equal(eq.find((x) => x.user_id === r.mensajes[1].autor).nombre, 'Domingo');
  });

  await t.test('El cliente no escribe en otro chat ni como equipo', async () => {
    await assert.rejects(cC.enviar({ id: nuevo(), clienteId: otra.id, lado: 'out', texto: 'Hola' }), /permiso/);
    await assert.rejects(cC.enviar({ id: nuevo(), clienteId: id, lado: 'in', texto: 'Soy Domingo' }), /permiso/);
  });

  await t.test('Fijar y quitar el fijado', async () => {
    await cC.fijar(id, m2);
    assert.equal((await cD.traer(id)).fijado.mensaje_id, m2);
    await cD.fijar(id, null);
    assert.equal((await cC.traer(id)).fijado, null);
  });

  await t.test('Dudas: solo entre profesionales', async () => {
    await cD.nuevaDuda(id, m1, fat);
    await assert.rejects(cD.nuevaDuda(id, m1, fat), /pendiente/);
    const r = await cF.traer(id);
    assert.equal(r.dudas.length, 1);
    assert.equal((await cC.traer(id)).dudas.length, 0);
    await assert.rejects(cD.cerrarDuda(r.dudas[0].id, 'resuelta'), /permiso|pendiente/);
    await cF.cerrarDuda(r.dudas[0].id, 'resuelta');
    assert.equal((await cD.traer(id)).dudas[0].estado, 'resuelta');
  });

  await t.test('Sin leer y respuesta pendiente en el resumen', async () => {
    let r = (await cF.resumen()).find((x) => x.cliente_id === id);
    assert.equal(r.sin_leer, 1);
    assert.equal(r.espera_desde, null);                       // Domingo ya contestó
    await cF.leido(id);
    r = (await cF.resumen()).find((x) => x.cliente_id === id);
    assert.equal(r.sin_leer, 0);
    r = (await cC.resumen());
    assert.equal(r.length, 1);
    assert.equal(r[0].sin_leer, 1);                           // la respuesta de Domingo
  });

  await t.test('Marcar como no leído (solo lo ve quien lo marca)', async () => {
    const antesD = (await cD.resumen()).find((x) => x.cliente_id === id).sin_leer;
    await cF.noLeido(id);
    assert.equal((await cF.resumen()).find((x) => x.cliente_id === id).sin_leer, 1);
    assert.equal((await cD.resumen()).find((x) => x.cliente_id === id).sin_leer, antesD);   // a Domingo no le cambia
    await cF.leido(id);
    assert.equal((await cF.resumen()).find((x) => x.cliente_id === id).sin_leer, 0);
  });

  await t.test('Eliminar: solo el autor', async () => {
    await assert.rejects(cD.vaciar(m1), /propios/);
    await cC.vaciar(m1);
    const r = await cD.traer(id);
    assert.equal(r.mensajes[0].eliminado, true);
    assert.equal(r.mensajes[0].texto, null);
  });

  await t.test('El mensaje nuevo llega en tiempo real', async () => {
    const llegado = new Promise((bien) => {
      const parar = cD.escuchar((tabla, fila) => { if (tabla === 'mensajes' && fila.texto === 'En directo') { parar(); bien(fila); } });
    });
    await new Promise((r) => setTimeout(r, 1500));            // que la suscripción esté lista
    await cC.enviar({ id: nuevo(), clienteId: id, lado: 'out', texto: 'En directo' });
    const f = await Promise.race([llegado, new Promise((_, mal) => setTimeout(() => mal(new Error('no llegó el mensaje')), 10000))]);
    assert.equal(f.cliente_id, id);
  });

  await t.test('Datos no válidos se rechazan antes de llegar al servidor', async () => {
    await assert.rejects(cC.enviar({ id: 'x', clienteId: id, lado: 'out', texto: 'Hola' }), /no válido/);
    await assert.rejects(cC.enviar({ id: nuevo(), clienteId: id, lado: 'out', texto: '   ' }), /vacío/);
    await assert.rejects(cC.enviar({ id: nuevo(), clienteId: id, lado: 'out', texto: 'x'.repeat(4001) }), /largo/);
  });

  // ---------- Paso 6: fotos y notas de voz ----------
  const aC = crearArchivos(sbC), aD = crearArchivos(sbD);
  const foto = new Blob([new Uint8Array([255, 216, 255, 224, 1, 2, 3, 4])], { type: 'image/jpeg' });
  const voz = new Blob([new Uint8Array([26, 69, 223, 163, 9, 8, 7])], { type: 'audio/webm;codecs=opus' });
  const mf = nuevo(), mv = nuevo();
  let rutaFoto = '';

  await t.test('El cliente sube una foto y la envía; reintentar la subida no la duplica', async () => {
    rutaFoto = await aC.subir('fotos', id, mf, foto);
    assert.equal(rutaFoto, `${id}/${mf}.jpg`);
    assert.equal(await aC.subir('fotos', id, mf, foto), rutaFoto);
    await cC.enviar({ id: mf, clienteId: id, lado: 'out', tipo: 'foto', archivoRuta: rutaFoto });
    const m = (await cD.traer(id)).mensajes.find((x) => x.id === mf);
    assert.equal(m.tipo, 'foto');
    assert.equal(m.archivo_ruta, rutaFoto);
    assert.equal(m.texto, null);
  });

  await t.test('El equipo la descarga con su sesión (sin enlaces)', async () => {
    const b = await aD.descargar('fotos', rutaFoto);
    assert.equal(b.size, foto.size);
  });

  await t.test('Nota de voz con su duración; más de 2 minutos, no', async () => {
    const r = await aC.subir('audios', id, mv, voz);
    assert.match(r, /\.webm$/);
    await assert.rejects(cC.enviar({ id: mv, clienteId: id, lado: 'out', tipo: 'audio', archivoRuta: r, duracion: 121 }), /2 minutos/);
    await cC.enviar({ id: mv, clienteId: id, lado: 'out', tipo: 'audio', archivoRuta: r, duracion: 37 });
    assert.equal((await cF.traer(id)).mensajes.find((x) => x.id === mv).duracion, 37);
  });

  await t.test('Un mensaje con un archivo que no se ha subido, no', async () => {
    const x = nuevo();
    await assert.rejects(cC.enviar({ id: x, clienteId: id, lado: 'out', tipo: 'foto', archivoRuta: `${id}/${x}.jpg` }), /no se ha subido/);
    await assert.rejects(cC.enviar({ id: x, clienteId: id, lado: 'out', tipo: 'foto', archivoRuta: `${otra.id}/${x}.jpg` }), /no válido/);
  });

  await t.test('El servidor pone los límites aunque alguien se salte la app', async () => {
    const grande = new Blob([new Uint8Array(3 * 1024 * 1024 + 1)], { type: 'audio/webm' });
    const r1 = await sbC.storage.from('audios').upload(`${id}/${nuevo()}.webm`, grande, { contentType: 'audio/webm' });
    assert.ok(r1.error, 'una nota de voz de más de 3 MB se rechaza');
    const svg = new Blob(['<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'], { type: 'image/svg+xml' });
    const r2 = await sbC.storage.from('fotos').upload(`${id}/${nuevo()}.jpg`, svg, { contentType: 'image/svg+xml' });
    assert.ok(r2.error, 'un SVG no entra en la carpeta de fotos');
    const r3 = await sbC.storage.from('fotos').upload(`${otra.id}/${nuevo()}.jpg`, foto, { contentType: 'image/jpeg' });
    assert.ok(r3.error, 'no sube a la carpeta de otro cliente');
    await assert.rejects(aC.subir('fotos', id, nuevo(), new Blob([new Uint8Array(5 * 1024 * 1024 + 1)], { type: 'image/jpeg' })), /grande/);
    await assert.rejects(aC.subir('fotos', id, nuevo(), svg), /tipo/);
  });

  await t.test('Eliminar la foto: el mensaje se vacía y el archivo se quita', async () => {
    await cC.vaciar(mf);
    await aC.quitar('fotos', rutaFoto);
    await assert.rejects(aD.descargar('fotos', rutaFoto), /disponible|descargar/);
  });

  // ---------- Fotos de perfil ----------
  const pC = crearPerfiles(sbC), pD = crearPerfiles(sbD), pF = crearPerfiles(sbF);
  const cara = new Blob([new Uint8Array([255, 216, 255, 224, 9, 9, 9])], { type: 'image/jpeg' });

  await t.test('Fotos de perfil: la del cliente la ve el equipo', async () => {
    const r = await pC.poner(cara);
    const f = (await pF.lista()).find((x) => x.cliente_id === id);
    assert.equal(f.ruta, r);
    assert.equal((await pF.descargar(r)).size, cara.size);
  });

  await t.test('Fotos de perfil: la de Domingo la ve el cliente; cada uno solo cambia la suya', async () => {
    const r = await pD.poner(cara);
    const l = await pC.lista();
    assert.ok(l.some((x) => x.user_id === dom && x.ruta === r));
    assert.equal((await pC.descargar(r)).size, cara.size);
    const { data } = await sbC.from('fotos_perfil').update({ ruta: null }).eq('user_id', dom).select('user_id');
    assert.equal(data.length, 0);
    await assert.rejects(pC.poner(new Blob([new Uint8Array(300 * 1024 + 1)], { type: 'image/jpeg' })), /grande/);
    const r2 = await sbC.storage.from('perfiles').upload(`${dom}/${nuevo()}.jpg`, cara, { contentType: 'image/jpeg' });
    assert.ok(r2.error, 'no sube a la carpeta de Domingo');
  });

  await t.test('Fotos de perfil: quitar la suya', async () => {
    await pC.quitar();
    assert.equal((await pD.lista()).find((x) => x.cliente_id === id).ruta, null);
  });
});

test('Seguimientos desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });
  const dom = await crearUsuario(`sdom-${s}@prueba.local`);
  const fat = await crearUsuario(`sfat-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert([
      { user_id: dom, nombre: 'Domingo', rol: 'entrenador' },
      { user_id: fat, nombre: 'Fátima', rol: 'dietista' },
    ]);
    if (error) throw error;
  }
  const sbD = dispositivo(); await crearAuth(sbD).entrar(`sdom-${s}@prueba.local`, CLAVE);
  const sbF = dispositivo(); await crearAuth(sbF).entrar(`sfat-${s}@prueba.local`, CLAVE);
  const alta = await crearClientes(sbD).crear({ nombre: `Pablo ${s}`, tarifa: 'mensual', pagado: true });
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `pablo-${s}@prueba.local`, CLAVE);
  await crearAuth(sbC).entrarCliente(`pablo-${s}@prueba.local`, CLAVE);
  const sD = crearSeguimientos(sbD), sF = crearSeguimientos(sbF), sC = crearSeguimientos(sbC);
  t.after(() => { for (const x of [sbD, sbF, sbC]) x.realtime.disconnect(); });
  const id = alta.id, sid = crypto.randomUUID();
  const hoy = new Date().toISOString().slice(0, 10);

  await t.test('El cliente envía su seguimiento; reintentar no lo duplica; otro de la misma semana, no', async () => {
    await sC.enviar({ id: sid, clienteId: id, fecha: hoy, datos: { peso: '80 kg', e: '8' } });
    await sC.enviar({ id: sid, clienteId: id, fecha: hoy, datos: { peso: '80 kg', e: '8' } });
    await assert.rejects(sC.enviar({ id: crypto.randomUUID(), clienteId: id, fecha: hoy, datos: {} }), /Ya enviaste/);
    const r = await sC.traer([id], false);
    assert.equal(r.seguimientos.length, 1);
  });

  await t.test('Lo corrige, y el equipo lo ve corregido', async () => {
    await sC.corregir(sid, { peso: '79,5 kg', e: '8' });
    const r = await sD.traer(null, true);
    const x = r.seguimientos.find((y) => y.id === sid);
    assert.equal(x.datos.peso, '79,5 kg');
    assert.ok(x.editado);
    await assert.rejects(sD.corregir(sid, {}), /no se puede corregir|permiso/);
  });

  await t.test('Cada profesional apunta lo suyo: visto y revisado con comentario', async () => {
    await sD.marcar(sid, { visto: new Date().toISOString() });
    await sD.marcar(sid, { revisado: new Date().toISOString(), comentario: 'Muy bien' });
    await sF.marcar(sid, { visto: new Date().toISOString() });
    const r = await sF.traer([id], true);
    const deD = r.equipo.find((y) => y.user_id === dom), deF = r.equipo.find((y) => y.user_id === fat);
    assert.equal(deD.comentario, 'Muy bien');
    assert.ok(deD.revisado && deD.visto && deF.visto && !deF.revisado);
    await sD.marcar(sid, { revisado: null });
    assert.equal((await sD.traer([id], true)).equipo.find((y) => y.user_id === dom).comentario, null);
  });

  await t.test('El cliente no ve lo del equipo ni puede marcar', async () => {
    const r = await sC.traer([id], true);
    assert.equal(r.equipo.length, 0);
    await assert.rejects(sC.marcar(sid, { revisado: new Date().toISOString() }), /permiso/);
  });

  await t.test('Historial: lo escribe el cliente y lo lee el equipo', async () => {
    await sC.guardarHistorial(id, { ton: [{ sem: '2026-10-26', kg: 4200 }] });
    await sC.guardarHistorial(id, { ton: [{ sem: '2026-10-26', kg: 4300 }] });
    assert.equal((await sF.traer([id], true)).historial[id].ton[0].kg, 4300);
    await assert.rejects(sD.guardarHistorial(id, {}), /permiso/);
  });

  await t.test('Los cambios del historial llegan en tiempo real', async () => {
    const llegado = new Promise((bien) => {
      const parar = sD.escuchar((tabla, cid, ev) => { if (tabla === 'historial' && cid === id) { parar(); bien(ev); } });
    });
    await new Promise((r) => setTimeout(r, 1500));
    await sC.guardarHistorial(id, { ton: [] });
    const ev = await Promise.race([llegado, new Promise((_, mal) => setTimeout(() => mal(new Error('no llegó el aviso')), 10000))]);
    assert.ok(['INSERT', 'UPDATE'].includes(ev));     // el «upsert» puede llegar como cualquiera de los dos
  });
});

// ---------------------------------------------------------------------
// Paso 7 · Pagos y bajas desde el servidor (backend/pagos.js)
// ---------------------------------------------------------------------
import { crearPagos } from './pagos.js';

test('Pagos y bajas desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });
  const dom = await crearUsuario(`pdom-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert({ user_id: dom, nombre: 'Domingo', rol: 'entrenador' });
    if (error) throw error;
  }
  const sbD = dispositivo(); await crearAuth(sbD).entrar(`pdom-${s}@prueba.local`, CLAVE);
  const alta = await crearClientes(sbD).crear({ nombre: `Pepa ${s}`, tarifa: 'mensual', precio: 60, pagado: true });
  const otra = await crearClientes(sbD).crear({ nombre: `Otra ${s}`, tarifa: 'mensual', pagado: true });
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `pepa-${s}@prueba.local`, CLAVE);
  await crearAuth(sbC).entrarCliente(`pepa-${s}@prueba.local`, CLAVE);
  const pD = crearPagos(sbD), pC = crearPagos(sbC);
  const sumar = (iso, dias) => new Date(Date.parse(iso) + dias * 864e5).toISOString().slice(0, 10);
  const hasta = sumar(alta.acceso_hasta, 30);

  await t.test('El equipo registra un pago y el servidor amplía el acceso', async () => {
    const p = await pD.registrar({ clienteId: alta.id, importe: '60', metodo: 'bizum', desde: alta.acceso_hasta, hasta, nota: 'Nota interna' });
    assert.equal(Number(p.importe), 60);
    assert.equal(p.registrado_por, dom);
    assert.equal(p.nota, 'Nota interna');
    const f = await crearClientes(sbC).miFicha();
    assert.equal(f.acceso_hasta, hasta);
    await pD.registrar({ clienteId: otra.id, importe: 40, metodo: 'efectivo' });
  });

  await t.test('Sin importe no se registra; el cliente no puede registrar pagos', async () => {
    await assert.rejects(pD.registrar({ clienteId: alta.id, importe: '', metodo: 'bizum' }), /importe/);
    await assert.rejects(pC.registrar({ clienteId: alta.id, importe: 10, metodo: 'bizum' }), /permiso|no es válido/);
  });

  await t.test('El cliente ve solo sus pagos; el equipo, todos', async () => {
    const suyos = await pC.lista();
    assert.deepEqual([...new Set(suyos.map((x) => x.cliente_id))], [alta.id]);
    // 9/11 · lo interno del pago no le llega al cliente
    assert.ok(suyos.length && suyos.every((x) => x.nota === null && x.registrado_por === null));
    const { error } = await sbC.from('pagos').select('nota');
    assert.ok(error, 'el cliente no puede pedir la nota interna');
    const todos = await pD.lista();
    assert.ok(todos.some((x) => x.cliente_id === otra.id));
  });

  await t.test('Tarifa, precio y «pagado hasta» los cambia el equipo, no el cliente', async () => {
    await pD.tarifa(alta.id, { tarifa: 'trimestral', precio: 150, hasta });
    await pC.tarifa(alta.id, { hasta: '2027-12-31' }).catch(() => {});
    const { data } = await admin.from('clientes').select('tarifa, precio, acceso_hasta').eq('id', alta.id).single();
    assert.equal(data.tarifa, 'trimestral');
    assert.equal(Number(data.precio), 150);
    assert.equal(data.acceso_hasta, hasta);
  });

  await t.test('Datos de pago: los guarda el equipo y los ve el cliente', async () => {
    await pD.guardarDatos({ bizum: ['+34 600 111 222'], iban: 'es12 3456 7890 1234 5678 90', titular: 'Domingo', enlace: 'https://pago.ejemplo.com/x' });
    const d = await pC.datos();
    assert.equal(d.enlace, 'https://pago.ejemplo.com/x');
    assert.equal(d.iban, 'ES12345678901234567890');
    await assert.rejects(pD.guardarDatos({ enlace: 'http://no.es' }), /https/);
    await pC.guardarDatos({ enlace: 'https://malo.com' }).catch(() => {});
    assert.equal((await pD.datos()).enlace, 'https://pago.ejemplo.com/x');
  });

  await t.test('Anular un pago apuntado por error: «pagado hasta» vuelve atrás y queda constancia', async () => {
    const antes = (await crearClientes(sbC).miFicha()).acceso_hasta;
    const p = await pD.registrar({ clienteId: alta.id, importe: 60, metodo: 'bizum', desde: antes, hasta: sumar(antes, 30) });
    assert.equal((await crearClientes(sbC).miFicha()).acceso_hasta, sumar(antes, 30));
    await assert.rejects(pD.anular(p.id, ''), /por qué/);
    await assert.rejects(pC.anular(p.id, 'yo no'), /permiso|No se ha podido/);
    await pD.anular(p.id, 'Repetido');
    assert.equal((await crearClientes(sbC).miFicha()).acceso_hasta, antes);
    const fila = (await pD.lista(alta.id)).find((x) => x.id === p.id);
    assert.ok(fila.anulado);
    assert.equal(fila.anulado_motivo, 'Repetido');
    await assert.rejects(pD.anular(p.id, 'otra'), /ya estaba anulado/);
  });

  await t.test('Baja: el cliente pierde el acceso al momento; no se le registran pagos', async () => {
    await pD.baja(alta.id, 'Fin del objetivo');
    assert.equal(await crearClientes(sbC).miFicha(), null);
    await assert.rejects(pD.registrar({ clienteId: alta.id, importe: 10, metodo: 'bizum' }), /de baja/);
    const { data } = await admin.from('clientes').select('estado, baja').eq('id', alta.id).single();
    assert.equal(data.estado, 'baja');
    assert.equal(data.baja.motivo, 'Fin del objetivo');
    assert.equal(data.baja.por, dom);
  });

  await t.test('Reactivar: vuelve con su acceso pagado', async () => {
    await pD.reactivar(alta.id);
    const f = await crearClientes(sbC).miFicha();
    assert.equal(f.estado, 'activo');
    assert.equal(f.acceso_hasta, hasta);
  });
});

// ---------------------------------------------------------------------
// Paso 8 · Facturas desde el servidor (backend/facturas.js)
// ---------------------------------------------------------------------
import { crearFacturas } from './facturas.js';

test('Facturas desde el servidor', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip } },
  });
  const dom = await crearUsuario(`fdom-${s}@prueba.local`);
  const fat = await crearUsuario(`ffat-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert([
      { user_id: dom, nombre: 'Domingo', rol: 'entrenador' },
      { user_id: fat, nombre: 'Fátima', rol: 'dietista' },
    ]);
    if (error) throw error;
  }
  const sbD = dispositivo(); await crearAuth(sbD).entrar(`fdom-${s}@prueba.local`, CLAVE);
  const sbF = dispositivo(); await crearAuth(sbF).entrar(`ffat-${s}@prueba.local`, CLAVE);
  const alta = await crearClientes(sbD).crear({ nombre: `Lola ${s}`, tarifa: 'mensual', pagado: true });
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `lola-${s}@prueba.local`, CLAVE);
  await crearAuth(sbC).entrarCliente(`lola-${s}@prueba.local`, CLAVE);
  const fD = crearFacturas(sbD), fF = crearFacturas(sbF), fC = crearFacturas(sbC);
  const pago = await crearPagos(sbD).registrar({ clienteId: alta.id, importe: 80, metodo: 'bizum' });

  await t.test('Sin datos de facturación no se factura; cada uno guarda los suyos', async () => {
    await assert.rejects(fF.emitirCliente([pago.id], { nombre: 'Lola' }), /Faltan los datos de facturación/);
    await assert.rejects(fF.guardarDatosFiscales({ nombre: 'F', nif: 'x', direccion: 'Calle 1, Pueblo' }), /NIF/);
    await fF.guardarDatosFiscales({ nombre: 'Fátima T', nif: '11.111.111-h', direccion: 'Calle 2, Pueblo' });
    await fD.guardarDatosFiscales({ nombre: 'Domingo A', nif: '00000000T', direccion: 'Calle 1, Pueblo' });
    const todos = await fD.datosFiscales();
    assert.ok(todos.some((x) => x.user_id === fat && x.nif === '11111111H'));
    assert.deepEqual(await fC.datosFiscales(), [], 'el cliente no ve los datos fiscales');
  });

  await t.test('Fátima sigue su numeración y factura con el IGIC incluido', async () => {
    const n = await fF.numeracion();
    if (n.se_puede_fijar) await fF.fijarNumeracion(25);
    const codigo = await fF.emitirCliente([pago.id], { nombre: 'Lola', nif: '12345678Z' });
    assert.match(codigo, /^F-\d{4}-\d{4}$/);
    const f = (await fF.lista()).find((x) => x.codigo === codigo);
    assert.equal(Number(f.total), 80);
    assert.equal(Number(f.datos.base), 74.77);
    assert.equal(f.datos.emisor.nombre, 'Fátima T');
    await assert.rejects(fF.emitirCliente([pago.id], { nombre: 'Lola' }), /ya está facturado/);
  });

  await t.test('El cliente ve su factura; Domingo no factura a clientes', async () => {
    const suyas = await fC.lista();
    assert.ok(suyas.length >= 1 && suyas.every((x) => x.cliente_id === alta.id && x.serie === 'F'));
    await assert.rejects(fD.emitirCliente([pago.id], { nombre: 'X' }), /permiso/);
  });

  await t.test('Domingo: factura del mes cerrado (50 %, retención 15 %); el mes en curso, no', async () => {
    const hoy = new Date();
    const pasado = new Date(Date.UTC(hoy.getUTCFullYear(), hoy.getUTCMonth() - 1, 10)).toISOString().slice(0, 10);
    {
      const { error } = await admin.from('pagos').insert({ cliente_id: alta.id, importe: 100, metodo: 'bizum', fecha: pasado });
      if (error) throw error;
    }
    await assert.rejects(fD.emitirMensual(hoy.toISOString().slice(0, 7)), /mes ya cerrado/);
    const codigo = await fD.emitirMensual(pasado.slice(0, 7));
    const f = (await fD.lista()).find((x) => x.codigo === codigo);
    assert.equal(f.tipo, 'mensual');
    assert.equal(f.datos.receptor.nif, '11111111H');
    assert.equal(Number(f.total), Number((Number(f.datos.base) - Number(f.datos.retencion.cuota)).toFixed(2)));
    assert.equal(Number(f.datos.retencion.cuota), Number((Number(f.datos.base) * 0.15).toFixed(2)));
    await assert.rejects(fD.emitirMensual(pasado.slice(0, 7)), /./);
    assert.ok(!(await fC.lista()).some((x) => x.tipo === 'mensual'), 'el cliente no ve la factura de Domingo a Fátima');
  });
});

// ---------------------------------------------------------------------
// 6/11 · Entrada única y consentimientos en el servidor
// ---------------------------------------------------------------------
import { crearConsentimientos } from './consentimientos.js';
import { crearSalud } from './salud.js';

test('Entrada única y consentimientos', async (t) => {
  const s = Math.random().toString(36).slice(2, 8);
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const dispositivo = () => createClient(API, ANON, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { 'x-forwarded-for': ip, 'user-agent': 'PruebaFSD/1.0' } },
  });
  const dom = await crearUsuario(`edom-${s}@prueba.local`);
  {
    const { error } = await admin.from('equipo').insert({ user_id: dom, nombre: 'Domingo', rol: 'entrenador' });
    if (error) throw error;
  }
  const sbD = dispositivo();
  const alta = await (async () => { await crearAuth(sbD).entrar(`edom-${s}@prueba.local`, CLAVE); return crearClientes(sbD).crear({ nombre: `Rita ${s}`, tarifa: 'mensual', pagado: true }); })();
  const sbC = dispositivo();
  await crearClientes(sbC).canjear(alta.codigo, `rita-${s}@prueba.local`, CLAVE);

  await t.test('Con la misma puerta entran el profesional y el cliente', async () => {
    const p = await crearAuth(dispositivo()).entrarCualquiera(`edom-${s}@prueba.local`, CLAVE);
    assert.deepEqual([p.tipo, p.rol], ['pro', 'entrenador']);
    const c = await crearAuth(sbC).entrarCualquiera(`rita-${s}@prueba.local`, CLAVE);
    assert.deepEqual([c.tipo, c.id], ['cliente', alta.id]);
    await assert.rejects(crearAuth(dispositivo()).entrarCualquiera(`rita-${s}@prueba.local`, 'mala-clave'), /incorrectos/);
  });

  await t.test('El cliente registra su consentimiento; queda con fecha, versión y navegador', async () => {
    const cC = crearConsentimientos(sbC);
    await cC.registrar('salud', 'dado', '2026-10-19-2');
    await cC.registrar('imagen', 'dado', '2026-10-19-2', { progreso: true, reconocible: false, nombre: false });
    const suyos = await cC.lista();
    assert.equal(suyos.length, 2);
    assert.ok(suyos.every((x) => x.cliente_id === alta.id));
    const { data } = await admin.from('consentimientos').select('navegador, user_id').eq('cliente_id', alta.id);
    assert.ok(data.every((x) => /PruebaFSD/.test(x.navegador || '') || x.navegador === ''), 'navegador apuntado (si el servidor lo pasa)');
    await assert.rejects(crearConsentimientos(sbD).registrar('salud', 'dado', 'v1'), /acceso/);
    assert.ok((await crearConsentimientos(sbD).lista()).some((x) => x.cliente_id === alta.id), 'el equipo lo ve');
  });

  await t.test('8/11 · El cuestionario llega al equipo en tiempo real y se puede pedir solo el de un cliente', async () => {
    const sD = crearSalud(sbD);
    const recibido = new Promise((ok) => { const fuera = sD.escuchar((cid) => { if (cid === alta.id) { fuera(); ok(cid); } }); });
    await new Promise((ok) => setTimeout(ok, 4000));                 // que la suscripción quede lista
    const fecha = new Date().toISOString();
    await crearSalud(sbC).guardar(alta.id, { cuestionario: { fecha, v: 1, r: { ent_objetivo: 'Fuerza' } } });
    const r = await Promise.race([recibido, new Promise((_, mal) => setTimeout(() => mal(new Error('no llegó el aviso')), 20000))]);
    assert.equal(r, alta.id);
    const uno = await sD.lista([alta.id]);
    assert.equal(uno.length, 1);
    assert.equal(uno[0].datos.cuestionario.fecha, fecha);
    await assert.rejects(sD.lista(['no-es-un-id']), /no válido/);
  });
});
