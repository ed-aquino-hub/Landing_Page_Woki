// Servidor de producción (VPS): sirve el sitio compilado y las rutas de los formularios.
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearManejadorApp } from './server/app.mjs';
import { crearManejadorContacto } from './server/contacto.mjs';
import { crearManejadorReclamaciones } from './server/reclamaciones.mjs';

const appDir = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(process.env.DIST_DIR || resolve(appDir, 'dist'));
const dataDir = resolve(process.env.DATA_DIR || resolve(appDir, 'data'));
const port = Number(process.env.PORT || 8080);
const siteUrl = process.env.PUBLIC_SITE_URL || 'https://woki.pe';
const rutas = {
  // El QR: a Google Play o, mientras tanto, a «Descargar la app» (server/app.mjs).
  '/app': crearManejadorApp(),
  '/app/': crearManejadorApp(),
  '/api/contact': crearManejadorContacto({ siteUrl }),
  '/api/reclamaciones': crearManejadorReclamaciones({ siteUrl, dir: resolve(dataDir, 'reclamaciones') }),
};
const mime = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.avif': 'image/avif',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};

createServer(async (req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  const ruta = rutas[url.pathname];
  if (ruta) return ruta(req, res);
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }); return res.end();
  }
  try {
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.includes('\0')) throw new Error('Invalid path');
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(`${root}${sep}`)) throw new Error('Invalid path');
    if (!extname(file)) {
      try {
        const info = await stat(file);
        if (info.isDirectory()) file = resolve(file, 'index.html');
        else if (!info.isFile()) throw new Error('Not a file');
      } catch {
        try { await stat(`${file}.html`); file = `${file}.html`; }
        catch { file = resolve(file, 'index.html'); }
      }
    } else if ((await stat(file)).isDirectory()) file = resolve(file, 'index.html');
    const data = await readFile(file);
    res.writeHead(200, {
      'Content-Type': mime[extname(file)] || 'application/octet-stream',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin',
      'X-Frame-Options': 'DENY', 'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
      ...(file.includes(`${sep}_astro${sep}`) || file.includes(`${sep}images${sep}`) ? { 'Cache-Control': 'public, max-age=31536000, immutable' } : {}),
    });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {
    // Rutas inexistentes: la página 404 del sitio, con su código 404.
    const pagina404 = await readFile(resolve(root, '404.html')).catch(() => null);
    res.writeHead(404, {
      'Content-Type': pagina404 ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8',
      'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'DENY',
    });
    res.end(req.method === 'HEAD' ? undefined : (pagina404 ?? 'No encontrado'));
  }
}).listen(port, '0.0.0.0', () => console.log(`Woki escuchando en el puerto ${port}`));
