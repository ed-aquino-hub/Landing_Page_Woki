// woki.pe/app: la dirección corta del QR (R206 de la reunión del 21.12). Lleva a la ficha de Google
// Play cuando PUBLIC_GOOGLE_PLAY_URL está puesta y, mientras tanto, a «Descargar la app» del inicio.
// Es una redirección del servidor y no una página: así no entra al sitemap ni a los chequeos de SEO.

const DESCARGAR = '/#descargar';

/** A dónde va el QR: la ficha de Play si la variable es una dirección https válida. */
export function destinoApp(env = process.env) {
  const play = env.PUBLIC_GOOGLE_PLAY_URL?.trim();
  if (!play) return DESCARGAR;
  try {
    return new URL(play).protocol === 'https:' ? play : DESCARGAR;
  } catch {
    return DESCARGAR;
  }
}

/** Responde /app con una redirección temporal (302): cuando la app esté en Play, cambia el destino. */
export function crearManejadorApp(env = process.env) {
  return (req, res) => {
    res.writeHead(302, { Location: destinoApp(env), 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
    res.end();
  };
}
