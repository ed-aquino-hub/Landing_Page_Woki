// Pruebas de las rutas del servidor: npm run test:server
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { crearManejadorApp, destinoApp } from './app.mjs';
import { crearLimitador, ipCliente, verificarTurnstile } from './comun.mjs';
import { crearManejadorContacto, validarConsulta } from './contacto.mjs';
import { crearManejadorReclamaciones, crearRegistro, textoHoja, validarHoja } from './reclamaciones.mjs';

const SITE = 'https://woki.pe';
const ENV = { TURNSTILE_SECRET_KEY: 'secreto', RESEND_API_KEY: 're_prueba', RESEND_FROM_EMAIL: 'Woki <contacto@woki.pe>' };

const hojaValida = () => ({
  tipo: 'reclamo',
  consumidor: {
    nombre: 'Ana Pérez Quispe', tipoDocumento: 'DNI', numeroDocumento: '12345678',
    domicilio: 'Jr. Ejemplo 123, Chaupimarca, Pasco', telefono: '987 654 321', correo: 'ana@correo.com',
  },
  servicio: { tipo: 'Viaje como pasajero', fecha: '2026-11-20', monto: 6.5, descripcion: 'Viaje de Plaza Chaupimarca al hospital' },
  detalle: 'El conductor cobró un monto distinto al acordado.',
  pedido: 'Devolución de la diferencia.',
  aceptaDeclaracion: true,
  fechaRegistroCliente: '2026-11-23T15:04:05.000Z',
  website: '',
  turnstileToken: 'token-valido',
});

/** Levanta un servidor HTTP temporal con el manejador y devuelve su URL. */
async function levantar(manejador) {
  const servidor = createServer(manejador);
  await new Promise((listo) => servidor.listen(0, '127.0.0.1', listo));
  const { port } = servidor.address();
  return { url: `http://127.0.0.1:${port}`, cerrar: () => new Promise((listo) => servidor.close(listo)) };
}

const enviarJson = (url, cuerpo, { origen = SITE, ip = '203.0.113.7' } = {}) => fetch(url, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: origen, 'X-Forwarded-For': ip },
  body: typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo),
});

describe('comun', () => {
  test('el limitador corta tras el máximo y se recupera al pasar la ventana', () => {
    const limitador = crearLimitador({ maximo: 2, ventanaMs: 1000 });
    assert.equal(limitador.permitir('a', 0), true);
    assert.equal(limitador.permitir('a', 10), true);
    assert.equal(limitador.permitir('a', 20), false);
    assert.equal(limitador.permitir('b', 20), true);
    assert.equal(limitador.permitir('a', 1500), true);
  });

  test('la IP del cliente es la que añade el proxy (la última)', () => {
    assert.equal(ipCliente({ headers: { 'x-forwarded-for': '1.1.1.1, 9.9.9.9' }, socket: {} }), '9.9.9.9');
    assert.equal(ipCliente({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }), '127.0.0.1');
  });
});

describe('verificarTurnstile', () => {
  test('registra el código de error sin mostrar la clave ni el token', async (t) => {
    const mensajes = [];
    t.mock.method(console, 'error', (mensaje) => mensajes.push(mensaje));
    t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-secret'] }), { status: 400 }));
    assert.equal(await verificarTurnstile({ secreto: 'mi-clave', token: 'mi-token' }), false);
    assert.match(mensajes[0], /invalid-input-secret/);
    assert.doesNotMatch(mensajes[0], /mi-clave|mi-token/);
  });

  test('acepta una validación correcta', async (t) => {
    t.mock.method(globalThis, 'fetch', async () => new Response('{"success":true}', { status: 200 }));
    assert.equal(await verificarTurnstile({ secreto: 'x', token: 'y' }), true);
  });
});

describe('validarHoja', () => {
  test('acepta una hoja válida y normaliza los datos', () => {
    const resultado = validarHoja(hojaValida());
    assert.equal(resultado.ok, true);
    assert.equal(resultado.hoja.servicio.monto, 6.5);
    assert.equal('turnstileToken' in resultado.hoja, false);
  });

  test('rechaza documento, correo, teléfono, monto y declaración inválidos', () => {
    const hoja = hojaValida();
    hoja.consumidor.numeroDocumento = '123';
    hoja.consumidor.correo = 'no-es-correo';
    hoja.consumidor.telefono = 'abc';
    hoja.servicio.monto = -1;
    hoja.aceptaDeclaracion = false;
    const resultado = validarHoja(hoja);
    assert.equal(resultado.ok, false);
    assert.deepEqual(resultado.campos.sort(), ['correo', 'declaracion', 'monto', 'numeroDocumento', 'telefono']);
  });

  test('rechaza textos demasiado largos y valores fuera de lista', () => {
    const hoja = hojaValida();
    hoja.detalle = 'x'.repeat(3001);
    hoja.tipo = 'otro';
    hoja.servicio.tipo = 'Inventado';
    assert.deepEqual(validarHoja(hoja).campos.sort(), ['detalle', 'servicio', 'tipo']);
  });
});

describe('registro de hojas', () => {
  let dir;
  before(async () => { dir = await mkdtemp(join(tmpdir(), 'woki-registro-')); });
  after(async () => { await rm(dir, { recursive: true, force: true }); });

  test('asigna números correlativos únicos aunque lleguen envíos a la vez', async () => {
    const registro = crearRegistro(dir);
    const hoja = validarHoja(hojaValida()).hoja;
    const ahora = new Date('2026-12-10T15:00:00Z');
    const guardados = await Promise.all(Array.from({ length: 20 }, () => registro.guardar(hoja, ahora)));
    const numeros = guardados.map((item) => item.numero).sort();
    assert.equal(new Set(numeros).size, 20);
    assert.equal(numeros[0], 'WOKI-2026-000001');
    assert.equal(numeros[19], 'WOKI-2026-000020');
    assert.equal((await readdir(join(dir, '2026'))).length, 20);
    assert.deepEqual(JSON.parse(await readFile(join(dir, 'contador.json'), 'utf8')), { 2026: 20 });
  });

  test('usa el año de Perú: el 1 de enero a las 03:00 UTC todavía es el año anterior', async () => {
    const registro = crearRegistro(dir);
    const guardado = await registro.guardar(validarHoja(hojaValida()).hoja, new Date('2027-01-01T03:00:00Z'));
    assert.match(guardado.numero, /^WOKI-2026-/);
  });

  test('si el contador se pierde, no sobrescribe hojas existentes', async () => {
    await rm(join(dir, 'contador.json'));
    const guardado = await crearRegistro(dir).guardar(validarHoja(hojaValida()).hoja, new Date('2026-12-10T15:00:00Z'));
    assert.equal(guardado.numero, 'WOKI-2026-000022');
  });

  test('el texto de la hoja incluye número, consumidor, detalle y aviso de INDECOPI', async () => {
    const guardado = await crearRegistro(dir).guardar(validarHoja(hojaValida()).hoja, new Date('2026-12-10T15:00:00Z'));
    const textoGenerado = textoHoja(guardado);
    for (const fragmento of [guardado.numero, 'Ana Pérez Quispe', 'DNI 12345678', 'S/ 6.50', 'Devolución de la diferencia.', 'INDECOPI']) {
      assert.ok(textoGenerado.includes(fragmento), `falta «${fragmento}»`);
    }
  });
});

describe('POST /api/reclamaciones', () => {
  let dir;
  let correos;
  let servidor;
  let fallarCopia = false;

  before(async () => {
    dir = await mkdtemp(join(tmpdir(), 'woki-api-'));
    correos = [];
    const manejador = crearManejadorReclamaciones({
      siteUrl: SITE,
      dir,
      env: ENV,
      titularListo: true,
      limitador: crearLimitador({ maximo: 100, ventanaMs: 60_000 }),
      verificar: async ({ token }) => token === 'token-valido',
      enviar: async (correo) => { correos.push(correo); return !(fallarCopia && correo.to !== 'soporte@woki.pe'); },
      registrarError: () => {},
    });
    servidor = await levantar(manejador);
  });
  after(async () => { await servidor.cerrar(); await rm(dir, { recursive: true, force: true }); });

  test('registra la hoja, devuelve el número y envía dos correos', async () => {
    const respuesta = await enviarJson(servidor.url, hojaValida());
    const datos = await respuesta.json();
    assert.equal(respuesta.status, 200);
    assert.equal(datos.ok, true);
    assert.match(datos.numero, /^WOKI-\d{4}-000001$/);
    assert.equal(datos.copiaEnviada, true);
    assert.equal(correos.length, 2);
    const [soporte, consumidor] = correos;
    assert.equal(soporte.to, 'soporte@woki.pe');
    assert.equal(soporte.replyTo, 'ana@correo.com');
    assert.equal(consumidor.to, 'ana@correo.com');
    assert.ok(consumidor.text.includes(datos.numero));
  });

  test('avisa si no se pudo enviar la copia al consumidor', async () => {
    fallarCopia = true;
    const datos = await (await enviarJson(servidor.url, hojaValida())).json();
    fallarCopia = false;
    assert.equal(datos.ok, true);
    assert.equal(datos.copiaEnviada, false);
  });

  test('rechaza otros orígenes, CAPTCHA inválido, datos inválidos y JSON roto', async () => {
    assert.equal((await enviarJson(servidor.url, hojaValida(), { origen: 'https://otro.com' })).status, 403);
    assert.equal((await enviarJson(servidor.url, { ...hojaValida(), turnstileToken: 'malo' })).status, 400);
    assert.equal((await enviarJson(servidor.url, { ...hojaValida(), turnstileToken: '' })).status, 400);
    const invalida = await enviarJson(servidor.url, { ...hojaValida(), pedido: '' });
    assert.equal(invalida.status, 400);
    assert.deepEqual((await invalida.json()).campos, ['pedido']);
    assert.equal((await enviarJson(servidor.url, '{roto')).status, 400);
  });

  test('el campo trampa responde ok sin registrar ni enviar nada', async () => {
    const antes = correos.length;
    const datos = await (await enviarJson(servidor.url, { ...hojaValida(), website: 'spam' })).json();
    assert.equal(datos.ok, true);
    assert.equal(datos.numero, undefined);
    assert.equal(correos.length, antes);
  });

  test('sin titular completo o sin claves responde 503', async () => {
    const sinTitular = await levantar(crearManejadorReclamaciones({ siteUrl: SITE, dir, env: ENV, titularListo: false, verificar: async () => true, enviar: async () => true }));
    const sinClaves = await levantar(crearManejadorReclamaciones({ siteUrl: SITE, dir, env: {}, titularListo: true, verificar: async () => true, enviar: async () => true }));
    assert.equal((await enviarJson(sinTitular.url, hojaValida())).status, 503);
    assert.equal((await enviarJson(sinClaves.url, hojaValida())).status, 503);
    await sinTitular.cerrar();
    await sinClaves.cerrar();
  });

  test('aplica el límite de envíos por IP', async () => {
    const limitado = await levantar(crearManejadorReclamaciones({
      siteUrl: SITE, dir, env: ENV, titularListo: true, limitador: crearLimitador({ maximo: 1, ventanaMs: 60_000 }),
      verificar: async () => true, enviar: async () => true, registrarError: () => {},
    }));
    assert.equal((await enviarJson(limitado.url, hojaValida(), { ip: '198.51.100.1' })).status, 200);
    assert.equal((await enviarJson(limitado.url, hojaValida(), { ip: '198.51.100.1' })).status, 429);
    await limitado.cerrar();
  });
});

describe('POST /api/contact', () => {
  test('valida la consulta', () => {
    assert.equal(validarConsulta({ name: 'Ana', email: 'ana@correo.com', message: 'Hola', consent: true }).ok, true);
    assert.equal(validarConsulta({ name: 'Ana', email: 'ana', message: 'Hola', consent: true }).ok, false);
    assert.equal(validarConsulta({ name: 'Ana', email: 'ana@correo.com', message: 'Hola', consent: false }).ok, false);
  });

  test('envía la consulta a soporte con «Responder a» del usuario', async () => {
    const correos = [];
    const servidor = await levantar(crearManejadorContacto({
      siteUrl: SITE, env: ENV, verificar: async () => true, enviar: async (correo) => { correos.push(correo); return true; },
    }));
    const respuesta = await enviarJson(servidor.url, { name: 'Ana', email: 'ana@correo.com', message: 'Hola', consent: true, website: '', turnstileToken: 't' });
    assert.equal(respuesta.status, 200);
    assert.equal(correos[0].to, 'soporte@woki.pe');
    assert.equal(correos[0].replyTo, 'ana@correo.com');
    await servidor.cerrar();
  });
});

describe('woki.pe/app, el QR', () => {
  test('sin la ficha de Play, lleva a «Descargar la app» del inicio', () => {
    assert.equal(destinoApp({}), '/#descargar');
    assert.equal(destinoApp({ PUBLIC_GOOGLE_PLAY_URL: '  ' }), '/#descargar');
    assert.equal(destinoApp({ PUBLIC_GOOGLE_PLAY_URL: 'javascript:alert(1)' }), '/#descargar');
  });

  test('con la ficha de Play, lleva a Google Play', () => {
    const play = 'https://play.google.com/store/apps/details?id=pe.woki.app';
    assert.equal(destinoApp({ PUBLIC_GOOGLE_PLAY_URL: play }), play);
  });

  test('responde con una redirección temporal', async () => {
    const { url, cerrar } = await levantar(crearManejadorApp({}));
    try {
      const respuesta = await fetch(`${url}/app`, { redirect: 'manual' });
      assert.equal(respuesta.status, 302);
      assert.equal(respuesta.headers.get('location'), '/#descargar');
    } finally {
      await cerrar();
    }
  });
});
