// Comprobación previa a producción: npm run check:produccion
//
// Revisa que el titular esté completo y que .env tenga las claves reales antes de desplegar.
// No necesita dependencias: en un VPS sin Node puede ejecutarse con Docker:
//   docker run --rm -v "$PWD":/app -w /app node:22-alpine node scripts/check-produccion.mjs
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { revisarTitular, titular } from '../src/data/titular.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rutaEnv = path.resolve(root, process.argv[2] ?? '.env');

/** Lee un archivo .env sencillo (CLAVE=valor, comentarios con #). */
function leerEnv(ruta) {
  if (!existsSync(ruta)) return null;
  const valores = {};
  for (const linea of readFileSync(ruta, 'utf8').split(/\r?\n/)) {
    const coincidencia = linea.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!coincidencia) continue;
    let valor = coincidencia[2];
    if (/^(['"]).*\1$/.test(valor)) valor = valor.slice(1, -1);
    else valor = valor.replace(/\s+#.*$/, '');
    valores[coincidencia[1]] = valor.trim();
  }
  return valores;
}

const archivo = leerEnv(rutaEnv);
const env = { ...(archivo ?? {}), ...Object.fromEntries(Object.entries(process.env).filter(([clave]) => /^(PUBLIC_|TURNSTILE_|RESEND_|BIND_ADDRESS)/.test(clave))) };

const errores = [];
const avisos = [];
const correctos = [];
const revisar = (condicion, ok, mal, lista = errores) => (condicion ? correctos.push(ok) : lista.push(mal));

if (!archivo) avisos.push(`No se encontró ${path.relative(root, rutaEnv)}; se usan solo las variables del entorno.`);

// Titular
const problemasTitular = revisarTitular();
if (problemasTitular.length) problemasTitular.forEach((problema) => errores.push(`Titular: ${problema} (src/data/titular.mjs)`));
else correctos.push(`Titular: ${titular.nombre} · RUC ${titular.ruc}`);
avisos.push(`Fecha de los documentos legales: «${titular.documentosActualizados}». Actualízala si cambiaste algún texto legal.`);

// Dominio e indexación
const siteUrl = env.PUBLIC_SITE_URL ?? '';
revisar(/^https:\/\/(www\.)?woki\.pe\/?$/.test(siteUrl), `PUBLIC_SITE_URL = ${siteUrl}`, `PUBLIC_SITE_URL debe ser https://woki.pe (ahora: «${siteUrl || 'vacío'}»).`);
if (env.PUBLIC_NOINDEX === 'true') avisos.push('PUBLIC_NOINDEX=true: el sitio NO aparecerá en Google. Ponlo en false el día del lanzamiento y reconstruye.');
else correctos.push('PUBLIC_NOINDEX: el sitio se podrá indexar.');

// Claves de los formularios
const esClaveDePrueba = (valor) => /^[123]x0{10,}/.test(valor ?? '');
for (const clave of ['PUBLIC_TURNSTILE_SITE_KEY', 'TURNSTILE_SECRET_KEY', 'RESEND_API_KEY', 'RESEND_FROM_EMAIL']) {
  const valor = env[clave] ?? '';
  if (!valor) errores.push(`${clave} está vacía.`);
  else if (esClaveDePrueba(valor)) errores.push(`${clave} es una clave de prueba de Cloudflare; usa la real.`);
  else correctos.push(`${clave} configurada.`);
}
if (env.RESEND_API_KEY && !env.RESEND_API_KEY.startsWith('re_')) avisos.push('RESEND_API_KEY no empieza por «re_»: revisa que sea una clave de Resend.');
const remitente = env.RESEND_FROM_EMAIL ?? '';
if (remitente && !/@woki\.pe>?\s*$/i.test(remitente)) avisos.push(`RESEND_FROM_EMAIL (${remitente}) no es de woki.pe: Resend solo envía desde dominios verificados.`);

// Servidor
if (env.BIND_ADDRESS && env.BIND_ADDRESS !== '127.0.0.1') avisos.push(`BIND_ADDRESS=${env.BIND_ADDRESS}: el contenedor queda accesible sin pasar por Nginx. Con Nginx delante usa 127.0.0.1.`);
if (!env.PUBLIC_GOOGLE_PLAY_URL) avisos.push('PUBLIC_GOOGLE_PLAY_URL vacía: la app se mostrará como «Próximamente».');

for (const linea of correctos) console.log(`  ✔ ${linea}`);
for (const linea of avisos) console.log(`  ⚠ ${linea}`);
for (const linea of errores) console.log(`  ✖ ${linea}`);
console.log(errores.length
  ? `\nFaltan ${errores.length} punto(s) antes de publicar.`
  : '\nTodo listo para publicar. Despliega con: docker compose up -d --build');
process.exit(errores.length ? 1 : 0);
