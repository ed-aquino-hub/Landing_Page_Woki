// POST /api/contact: formulario de Contacto → correo a soporte.
import { titular } from '../src/data/titular.mjs';
import { formatoCorreo } from '../src/data/reclamaciones-reglas.mjs';
import {
  MENSAJES, configuracionFormularios, crearLimitador, enviarCorreo, ipCliente, leerJson,
  origenPermitido, responderJson, texto, verificarTurnstile,
} from './comun.mjs';

/** Valida el cuerpo del formulario. Devuelve { ok, datos } o { ok: false, error }. */
export function validarConsulta(cuerpo) {
  const nombre = texto(cuerpo.name, 120).replace(/[\r\n]+/g, ' ');
  const correo = texto(cuerpo.email, 254);
  const mensaje = texto(cuerpo.message, 5000);
  if (!nombre || !formatoCorreo.test(correo) || !mensaje || cuerpo.consent !== true) {
    return { ok: false, error: 'Revisa tu nombre, correo, mensaje y autorización.' };
  }
  return { ok: true, datos: { nombre, correo, mensaje } };
}

export function crearManejadorContacto({
  siteUrl,
  env = process.env,
  limitador = crearLimitador({ maximo: 5, ventanaMs: 10 * 60_000 }),
  verificar = verificarTurnstile,
  enviar = enviarCorreo,
} = {}) {
  return async function manejarContacto(req, res) {
    if (req.method !== 'POST') return responderJson(res, 405, { error: MENSAJES.metodo });
    if (!origenPermitido(req, siteUrl)) return responderJson(res, 403, { error: MENSAJES.origen });

    const ip = ipCliente(req);
    if (!limitador.permitir(ip)) return responderJson(res, 429, { error: MENSAJES.limite });

    const lectura = await leerJson(req);
    if (!lectura.ok) return responderJson(res, lectura.status, { error: lectura.error });
    const cuerpo = lectura.datos;

    // Campo trampa: si un bot lo rellena, se responde «ok» sin enviar nada.
    if (typeof cuerpo.website === 'string' && cuerpo.website.trim()) return responderJson(res, 200, { ok: true });

    const validacion = validarConsulta(cuerpo);
    if (!validacion.ok) return responderJson(res, 400, { error: validacion.error });
    if (typeof cuerpo.turnstileToken !== 'string' || !cuerpo.turnstileToken) return responderJson(res, 400, { error: MENSAJES.captchaFalta });

    const config = configuracionFormularios(env);
    if (!config.listo) return responderJson(res, 503, { error: `El formulario aún no está configurado. Escríbenos a ${titular.correoSoporte}.` });

    try {
      if (!(await verificar({ secreto: config.turnstileSecret, token: cuerpo.turnstileToken, ip }))) {
        return responderJson(res, 400, { error: MENSAJES.captchaFalla });
      }
      const { nombre, correo, mensaje } = validacion.datos;
      const enviado = await enviar({
        apiKey: config.resendApiKey,
        from: config.resendFrom,
        to: titular.correoSoporte,
        replyTo: correo,
        subject: `Consulta desde Woki — ${nombre}`,
        text: `Nueva consulta desde el formulario de Woki\n\nNombre: ${nombre}\nCorreo: ${correo}\n\nMensaje:\n${mensaje}`,
      });
      if (!enviado) return responderJson(res, 502, { error: 'No pudimos enviar el mensaje ahora. Intenta de nuevo.' });
      return responderJson(res, 200, { ok: true });
    } catch {
      return responderJson(res, 502, { error: 'No pudimos enviar el mensaje ahora. Intenta de nuevo.' });
    }
  };
}
