// Piezas comunes de las rutas /api/*: respuestas JSON, lectura del cuerpo, origen,
// IP del cliente, límite de envíos, verificación de Turnstile y envío con Resend.

export const MENSAJES = {
  metodo: 'Método no permitido.',
  origen: 'No se pudo procesar esta solicitud.',
  limite: 'Espera unos minutos antes de volver a enviar.',
  largo: 'El envío es demasiado largo.',
  lectura: 'No se pudo leer el formulario.',
  captchaFalta: 'Completa la validación CAPTCHA.',
  captchaFalla: 'No se pudo validar el CAPTCHA. Intenta de nuevo.',
};

export function responderJson(res, status, body) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(body));
}

/** Lee el cuerpo JSON con un tamaño máximo. Devuelve { ok, datos } o { ok: false, status, error }. */
export async function leerJson(req, maximo = 16_384) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > maximo) return { ok: false, status: 413, error: MENSAJES.largo };
  }
  try {
    const datos = JSON.parse(raw);
    if (!datos || typeof datos !== 'object' || Array.isArray(datos)) throw new Error('No es un objeto');
    return { ok: true, datos };
  } catch {
    return { ok: false, status: 400, error: MENSAJES.lectura };
  }
}

const hostSinWww = (valor) => new URL(valor).hostname.replace(/^www\./i, '').toLowerCase();

/** Solo acepta peticiones hechas desde el dominio del sitio (con o sin www). */
export function origenPermitido(req, siteUrl) {
  try {
    const origen = req.headers.origin;
    return Boolean(origen) && hostSinWww(origen) === hostSinWww(siteUrl);
  } catch {
    return false;
  }
}

/**
 * IP del cliente. Nginx debe enviar `X-Forwarded-For: $remote_addr` (una sola IP real);
 * por eso se toma la última de la lista, que es la que añadió el proxy.
 */
export function ipCliente(req) {
  const reenviada = String(req.headers['x-forwarded-for'] ?? '').split(',').map((ip) => ip.trim()).filter(Boolean);
  return reenviada.at(-1) || req.socket?.remoteAddress || 'desconocida';
}

/** Límite de envíos en memoria: `maximo` envíos por IP cada `ventanaMs`. */
export function crearLimitador({ maximo, ventanaMs }) {
  const registros = new Map();
  return {
    permitir(ip, ahora = Date.now()) {
      const recientes = (registros.get(ip) ?? []).filter((momento) => ahora - momento < ventanaMs);
      if (recientes.length >= maximo) {
        registros.set(ip, recientes);
        return false;
      }
      recientes.push(ahora);
      registros.set(ip, recientes);
      if (registros.size > 5000) {
        for (const [clave, lista] of registros) if (!lista.some((momento) => ahora - momento < ventanaMs)) registros.delete(clave);
      }
      return true;
    },
  };
}

const TURNSTILE_URL = process.env.TURNSTILE_VERIFY_URL || 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const RESEND_URL = process.env.RESEND_API_URL || 'https://api.resend.com/emails';

/** Verifica el token de Turnstile con Cloudflare. */
export async function verificarTurnstile({ secreto, token, ip }) {
  const cuerpo = new URLSearchParams({ secret: secreto, response: token });
  if (ip && ip !== 'desconocida') cuerpo.set('remoteip', ip);
  const respuesta = await fetch(TURNSTILE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: cuerpo,
  });
  const resultado = await respuesta.json().catch(() => ({}));
  if (respuesta.ok && resultado.success === true) return true;
  // Solo el código de Cloudflare: nunca la clave ni el token.
  const codigos = Array.isArray(resultado['error-codes']) ? resultado['error-codes'].join(', ') : '';
  console.error(`[turnstile] Validación rechazada (HTTP ${respuesta.status}): ${codigos || 'sin código'}`);
  return false;
}

/** Envía un correo de texto con Resend. Devuelve true si Resend lo aceptó. */
export async function enviarCorreo({ apiKey, from, to, replyTo, subject, text }) {
  const respuesta = await fetch(RESEND_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: Array.isArray(to) ? to : [to],
      ...(replyTo ? { reply_to: replyTo } : {}),
      subject: String(subject).replace(/[\r\n]+/g, ' ').slice(0, 200),
      text,
    }),
  });
  return respuesta.ok;
}

/** Claves del servidor para los formularios. `listo` es false si falta alguna. */
export function configuracionFormularios(env = process.env) {
  const turnstileSecret = env.TURNSTILE_SECRET_KEY?.trim() ?? '';
  const resendApiKey = env.RESEND_API_KEY?.trim() ?? '';
  const resendFrom = env.RESEND_FROM_EMAIL?.trim() ?? '';
  return { turnstileSecret, resendApiKey, resendFrom, listo: Boolean(turnstileSecret && resendApiKey && resendFrom) };
}

/** Texto acotado: recorta espacios y limita el largo. Devuelve '' si no es texto. */
export const texto = (valor, maximo) => (typeof valor === 'string' ? valor.trim().slice(0, maximo) : '');
