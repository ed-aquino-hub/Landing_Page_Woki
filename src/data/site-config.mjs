export const DEFAULT_SITE_URL = 'https://woki.pe';

const withoutTrailingSlash = (value) => value.replace(/\/+$/, '');

function normalizeSiteUrl(value) {
  const url = new URL(withoutTrailingSlash(value));
  if (url.hostname.toLowerCase() === 'www.woki.pe') url.hostname = 'woki.pe';
  return withoutTrailingSlash(url.href);
}

export function getSiteConfig(env = {}) {
  const requestedSiteUrl = normalizeSiteUrl(env.PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL);
  // PUBLIC_NOINDEX=true mantiene el sitio fuera de los buscadores mientras se prueba.
  const isNoIndex = env.PUBLIC_NOINDEX === 'true';
  return { siteUrl: requestedSiteUrl, isNoIndex, requestedSiteUrl };
}

export function getContactEmail(siteUrl) {
  const hostname = new URL(siteUrl).hostname.replace(/^www\./i, '');
  return `hola@${hostname}`;
}
