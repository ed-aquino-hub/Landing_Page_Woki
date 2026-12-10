// POST /api/reclamaciones: Libro de Reclamaciones virtual.
// Valida la hoja, comprueba Turnstile, le asigna un número correlativo, la guarda en
// disco (volumen de Docker) y envía una copia al consumidor y la hoja completa a soporte.
// Contrato con el navegador: docs/libro-reclamaciones.md.
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { plazoRespuestaReclamos, titular, titularCompleto } from '../src/data/titular.mjs';
import {
  formatoCorreo, formatoDocumento, formatoTelefono, largoMaximo, limpiarTelefono, montoMaximo,
  serviciosReclamables, tiposDocumento, tiposRegistro,
} from '../src/data/reclamaciones-reglas.mjs';
import {
  MENSAJES, configuracionFormularios, crearLimitador, enviarCorreo, ipCliente, leerJson,
  origenPermitido, responderJson, verificarTurnstile,
} from './comun.mjs';

const ZONA = 'America/Lima';

/** Año en hora de Perú, para el número de hoja. */
export const anioLima = (fecha) => new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, year: 'numeric' }).format(fecha);

/** Fecha y hora legibles en hora de Perú. */
export const fechaLima = (fecha) => new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, dateStyle: 'long', timeStyle: 'short' }).format(fecha);

const campoTexto = (valor, maximo, { obligatorio = true } = {}) => {
  if (valor === undefined || valor === null || valor === '') return obligatorio ? { error: true } : { valor: '' };
  if (typeof valor !== 'string') return { error: true };
  const limpio = valor.trim();
  if ((obligatorio && !limpio) || limpio.length > maximo) return { error: true };
  return { valor: limpio };
};

/**
 * Valida la hoja enviada por el navegador con las mismas reglas del formulario.
 * Devuelve { ok: true, hoja } con los datos normalizados, o { ok: false, campos } con los campos inválidos.
 */
export function validarHoja(cuerpo) {
  const errores = [];
  const consumidor = cuerpo.consumidor && typeof cuerpo.consumidor === 'object' ? cuerpo.consumidor : {};
  const servicio = cuerpo.servicio && typeof cuerpo.servicio === 'object' ? cuerpo.servicio : {};
  const tomar = (nombre, valor, maximo, opciones) => {
    const resultado = campoTexto(valor, maximo, opciones);
    if (resultado.error) errores.push(nombre);
    return resultado.valor ?? '';
  };

  const tipo = tiposRegistro.includes(cuerpo.tipo) ? cuerpo.tipo : (errores.push('tipo'), '');
  const nombre = tomar('nombre', consumidor.nombre, largoMaximo.nombre).replace(/[\r\n]+/g, ' ');
  const tipoDocumento = tiposDocumento.includes(consumidor.tipoDocumento) ? consumidor.tipoDocumento : (errores.push('tipoDocumento'), '');
  const numeroDocumento = tomar('numeroDocumento', consumidor.numeroDocumento, largoMaximo.numeroDocumento);
  if (numeroDocumento && tipoDocumento && !formatoDocumento[tipoDocumento].test(numeroDocumento)) errores.push('numeroDocumento');
  const domicilio = tomar('domicilio', consumidor.domicilio, largoMaximo.domicilio);
  const telefono = tomar('telefono', consumidor.telefono, largoMaximo.telefono);
  if (telefono && !formatoTelefono.test(limpiarTelefono(telefono))) errores.push('telefono');
  const correo = tomar('correo', consumidor.correo, largoMaximo.correo);
  if (correo && !formatoCorreo.test(correo)) errores.push('correo');

  const esMenor = consumidor.esMenor === true;
  let apoderado = null;
  if (esMenor) {
    const datos = consumidor.apoderado && typeof consumidor.apoderado === 'object' ? consumidor.apoderado : {};
    apoderado = {
      nombre: tomar('apoderadoNombre', datos.nombre, largoMaximo.apoderadoNombre),
      documento: tomar('apoderadoDocumento', datos.documento, largoMaximo.apoderadoDocumento),
    };
  }

  const tipoServicio = serviciosReclamables.includes(servicio.tipo) ? servicio.tipo : (errores.push('servicio'), '');
  let fechaServicio = null;
  if (servicio.fecha !== null && servicio.fecha !== undefined && servicio.fecha !== '') {
    if (typeof servicio.fecha === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(servicio.fecha) && !Number.isNaN(Date.parse(servicio.fecha))) fechaServicio = servicio.fecha;
    else errores.push('fechaServicio');
  }
  let monto = null;
  if (servicio.monto !== null && servicio.monto !== undefined && servicio.monto !== '') {
    if (typeof servicio.monto === 'number' && Number.isFinite(servicio.monto) && servicio.monto >= 0 && servicio.monto <= montoMaximo) monto = Math.round(servicio.monto * 100) / 100;
    else errores.push('monto');
  }
  const descripcion = tomar('descripcionServicio', servicio.descripcion, largoMaximo.descripcionServicio);
  const detalle = tomar('detalle', cuerpo.detalle, largoMaximo.detalle);
  const pedido = tomar('pedido', cuerpo.pedido, largoMaximo.pedido);
  if (cuerpo.aceptaDeclaracion !== true) errores.push('declaracion');

  if (errores.length) return { ok: false, campos: errores };
  return {
    ok: true,
    hoja: {
      tipo,
      consumidor: { nombre, tipoDocumento, numeroDocumento, domicilio, telefono, correo, esMenor, apoderado },
      servicio: { tipo: tipoServicio, fecha: fechaServicio, monto, descripcion },
      detalle,
      pedido,
    },
  };
}

/**
 * Registro de hojas en disco:
 *   {dir}/contador.json              último número de cada año
 *   {dir}/{año}/WOKI-{año}-{n}.json  una hoja por archivo (nunca se sobrescribe)
 * Las escrituras van en cola para que dos envíos simultáneos no compartan número.
 */
export function crearRegistro(dir) {
  let cola = Promise.resolve();
  const enCola = (tarea) => {
    const resultado = cola.then(tarea);
    cola = resultado.catch(() => {});
    return resultado;
  };

  return {
    guardar(hoja, ahora = new Date()) {
      return enCola(async () => {
        const anio = anioLima(ahora);
        const carpeta = join(dir, anio);
        await mkdir(carpeta, { recursive: true });
        const rutaContador = join(dir, 'contador.json');
        let contador = {};
        try {
          contador = JSON.parse(await readFile(rutaContador, 'utf8'));
        } catch (error) {
          if (error.code !== 'ENOENT') throw error;
        }

        let correlativo = Number(contador[anio] ?? 0);
        let numero;
        const registro = { numero: '', fecha: ahora.toISOString(), fechaPeru: fechaLima(ahora), proveedor: proveedor(), ...hoja };
        // Si el contador quedó atrás (por ejemplo, tras un corte), salta los números ya usados.
        for (;;) {
          correlativo += 1;
          numero = `WOKI-${anio}-${String(correlativo).padStart(6, '0')}`;
          registro.numero = numero;
          try {
            await writeFile(join(carpeta, `${numero}.json`), `${JSON.stringify(registro, null, 2)}\n`, { flag: 'wx' });
            break;
          } catch (error) {
            if (error.code !== 'EEXIST') throw error;
          }
        }

        contador[anio] = correlativo;
        const temporal = `${rutaContador}.${process.pid}.tmp`;
        await writeFile(temporal, `${JSON.stringify(contador)}\n`);
        await rename(temporal, rutaContador);
        return registro;
      });
    },
  };
}

const proveedor = () => ({
  nombre: titular.nombre.trim(),
  tipo: titular.tipo,
  ruc: titular.ruc.trim(),
  domicilio: titular.domicilio.trim(),
  nombreComercial: titular.nombreComercial,
});

/** Texto de la hoja, igual para soporte y para la copia del consumidor. */
export function textoHoja(registro) {
  const { consumidor: c, servicio: s, proveedor: p } = registro;
  const lineas = [
    `HOJA DE RECLAMACIÓN N.º ${registro.numero}`,
    `Fecha de registro: ${registro.fechaPeru} (hora de Perú)`,
    '',
    'PROVEEDOR',
    `${p.nombre} (${p.tipo}) · RUC ${p.ruc}`,
    `Nombre comercial: ${p.nombreComercial}`,
    `Domicilio: ${p.domicilio}`,
    '',
    '1. IDENTIFICACIÓN DEL CONSUMIDOR',
    `Nombre: ${c.nombre}`,
    `Documento: ${c.tipoDocumento} ${c.numeroDocumento}`,
    `Domicilio: ${c.domicilio}`,
    `Teléfono: ${c.telefono}`,
    `Correo: ${c.correo}`,
    ...(c.esMenor && c.apoderado ? [`Menor de edad. Padre, madre o apoderado: ${c.apoderado.nombre} (${c.apoderado.documento})`] : []),
    '',
    '2. IDENTIFICACIÓN DEL SERVICIO CONTRATADO',
    `Servicio: ${s.tipo}`,
    `Fecha del servicio: ${s.fecha ?? 'No indicada'}`,
    `Monto reclamado: ${s.monto === null ? 'No indicado' : `S/ ${s.monto.toFixed(2)}`}`,
    `Descripción: ${s.descripcion}`,
    '',
    `3. DETALLE DE LA RECLAMACIÓN Y PEDIDO (${registro.tipo === 'queja' ? 'QUEJA' : 'RECLAMO'})`,
    'Detalle:',
    registro.detalle,
    '',
    'Pedido:',
    registro.pedido,
    '',
    `El proveedor responderá en un plazo no mayor a ${plazoRespuestaReclamos} días hábiles.`,
    'La formulación del reclamo no impide acudir a otras vías de solución de controversias ni es requisito previo para interponer una denuncia ante el INDECOPI.',
  ];
  return lineas.join('\n');
}

export function crearManejadorReclamaciones({
  siteUrl,
  dir,
  env = process.env,
  registro = crearRegistro(dir),
  limitador = crearLimitador({ maximo: 5, ventanaMs: 30 * 60_000 }),
  verificar = verificarTurnstile,
  enviar = enviarCorreo,
  titularListo = titularCompleto,
  registrarError = (mensaje) => console.error(`[reclamaciones] ${mensaje}`),
} = {}) {
  const error = (res, status, message) => responderJson(res, status, { ok: false, message });

  return async function manejarReclamacion(req, res) {
    if (req.method !== 'POST') return error(res, 405, MENSAJES.metodo);
    if (!origenPermitido(req, siteUrl)) return error(res, 403, MENSAJES.origen);

    const ip = ipCliente(req);
    if (!limitador.permitir(ip)) return error(res, 429, MENSAJES.limite);

    const lectura = await leerJson(req, 32_768);
    if (!lectura.ok) return error(res, lectura.status, lectura.error);
    const cuerpo = lectura.datos;

    // Campo trampa: si un bot lo rellena, no se registra nada.
    if (typeof cuerpo.website === 'string' && cuerpo.website.trim()) return responderJson(res, 200, { ok: true });

    const validacion = validarHoja(cuerpo);
    if (!validacion.ok) return responderJson(res, 400, { ok: false, message: 'Revisa los datos de la hoja.', campos: validacion.campos });
    if (typeof cuerpo.turnstileToken !== 'string' || !cuerpo.turnstileToken) return error(res, 400, MENSAJES.captchaFalta);

    const config = configuracionFormularios(env);
    if (!config.listo || !titularListo) return error(res, 503, `El Libro de Reclamaciones aún no está configurado. Escríbenos a ${titular.correoSoporte}.`);

    try {
      if (!(await verificar({ secreto: config.turnstileSecret, token: cuerpo.turnstileToken, ip }))) return error(res, 400, MENSAJES.captchaFalla);
    } catch {
      return error(res, 502, MENSAJES.captchaFalla);
    }

    let guardado;
    try {
      guardado = await registro.guardar(validacion.hoja);
    } catch (causa) {
      registrarError(`No se pudo guardar la hoja: ${causa?.message ?? causa}`);
      return error(res, 500, 'No pudimos registrar tu hoja ahora.');
    }

    const cuerpoCorreo = textoHoja(guardado);
    const tipo = guardado.tipo === 'queja' ? 'Queja' : 'Reclamo';
    const [aSoporte, aConsumidor] = await Promise.allSettled([
      enviar({
        apiKey: config.resendApiKey,
        from: config.resendFrom,
        to: titular.correoSoporte,
        replyTo: guardado.consumidor.correo,
        subject: `Libro de Reclamaciones — ${tipo} ${guardado.numero}`,
        text: `Se registró una nueva hoja. Plazo de respuesta: ${plazoRespuestaReclamos} días hábiles desde la fecha de registro.\n\n${cuerpoCorreo}`,
      }),
      enviar({
        apiKey: config.resendApiKey,
        from: config.resendFrom,
        to: guardado.consumidor.correo,
        replyTo: titular.correoSoporte,
        subject: `Copia de tu hoja de reclamación ${guardado.numero} — ${titular.nombreComercial}`,
        text: `Hola, ${guardado.consumidor.nombre}:\n\nRegistramos tu hoja en el Libro de Reclamaciones virtual de ${titular.nombreComercial}. Esta es tu copia; guárdala.\n\n${cuerpoCorreo}\n\nPara cualquier consulta sobre tu hoja, responde a este correo o escribe a ${titular.correoSoporte}.`,
      }),
    ]);
    const ok = (resultado) => resultado.status === 'fulfilled' && resultado.value === true;
    if (!ok(aSoporte)) registrarError(`No se pudo enviar la hoja ${guardado.numero} a soporte. Está guardada en disco.`);
    if (!ok(aConsumidor)) registrarError(`No se pudo enviar la copia de la hoja ${guardado.numero} al consumidor.`);

    return responderJson(res, 200, { ok: true, numero: guardado.numero, fecha: guardado.fecha, copiaEnviada: ok(aConsumidor) });
  };
}
