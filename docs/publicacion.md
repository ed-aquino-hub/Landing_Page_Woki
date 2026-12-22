# Lista para publicar

Pasos para llevar `landing-v2` a producción. El titular es una **persona natural** (el PO).

## 1. Datos del titular

Edita `src/data/titular.mjs`; es el único archivo con datos personales del titular:

| Campo | Qué poner |
|---|---|
| `nombre` | Nombres y apellidos completos, como en la ficha RUC. |
| `ruc` | 11 dígitos; el de persona natural empieza por 10. |
| `domicilio` | Domicilio fiscal completo: dirección, distrito, provincia y región. |
| `documentosActualizados` | Fecha que aparece en los documentos legales (por ejemplo, `10 de diciembre de 2026`). |

Con los datos completos, el sitio los muestra solo en:

- **Aviso legal** (`/aviso-legal`): quién opera el sitio.
- **Política de privacidad** (`/privacidad`): titular del banco de datos y responsable del tratamiento.
- **Términos del pasajero y del conductor**: quién es el titular.
- **Libro de Reclamaciones**: datos del proveedor en la hoja y en la copia por correo.
  Además, el envío de hojas solo se activa con el titular completo.

## 2. Revisión legal (recomendada antes de publicar)

Los textos viven en `src/legal/*.md` y son los mismos de la app. Para actualizar uno, reemplaza el
archivo completo: el título, la versión y el índice se generan solos. Si cambian el nombre, el RUC o el
domicilio, cámbialos también en `src/data/titular.mjs`; `npm run check:seo` avisa si no coinciden.
La Política de cookies sigue en `src/pages/cookies.astro`.

Conviene que los valide un abogado:

- [ ] Aviso legal, Términos del pasajero y del conductor.
- [ ] Política de privacidad: proveedores (Cloudflare Turnstile, Resend, alojamiento del VPS),
      transferencias fuera del Perú y plazos de conservación.
- [ ] Registro del banco de datos personales ante la Autoridad Nacional de Protección de Datos
      Personales, si corresponde.
- [ ] Libro de Reclamaciones: campos, avisos, plazo de respuesta y conservación de las hojas.
- [ ] Política de cookies.

## 3. Claves y `.env`

Sigue `docs/despliegue-vps.md` (Turnstile, Resend, `.env` y Nginx).

## 4. Comprobación previa

En tu equipo o en el VPS, con el `.env` de producción:

```bash
npm run check:produccion
```

Sin Node en el VPS:

```bash
docker run --rm -v "$PWD":/app -w /app node:22-alpine node scripts/check-produccion.mjs
```

Debe terminar con «Todo listo para publicar». Los avisos (⚠) no bloquean, pero léelos.

## 5. Desplegar y probar

```bash
docker compose up -d --build
```

1. Contacto: envía un mensaje y comprueba que llega a `soporte@woki.pe`.
2. Libro de Reclamaciones: registra una hoja de prueba con tu correo; comprueba la copia y el correo a
   soporte. Después borra esa hoja del volumen y ajusta el contador (`docs/libro-reclamaciones.md`).
3. Recorre las páginas en el móvil.

## 6. Abrir a Google

Cuando todo esté bien:

1. `PUBLIC_NOINDEX=false` en `.env` y `docker compose up -d --build`.
2. En Google Search Console, envía `https://woki.pe/sitemap.xml`.
3. Programa la copia de seguridad diaria de las hojas (`docs/libro-reclamaciones.md`).
