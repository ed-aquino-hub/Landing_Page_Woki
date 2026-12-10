# Plan de implementación: landing lista para producción

Rama de trabajo: `landing-v2`. Cada etapa es un commit (o varios) que se sube a esa rama.
No se toca `main` ni se abre PR hasta que el PO lo apruebe.

Objetivo: que el día de la publicación solo haga falta **rellenar los datos del titular
(persona natural, el PO), poner las claves en `.env` y desplegar en el VPS**.

## Etapas

| # | Etapa | Resultado | Estado |
|---|---|---|---|
| 0 | Plan | Este documento. | Hecho |
| 1 | Limpieza del despliegue | Se quita lo de Vercel (ya no se usa), se corrige el ejemplo de Nginx (`X-Forwarded-For`) y se documenta el despliegue en `docs/despliegue-vps.md`. | Hecho |
| 2 | Datos del titular en un solo archivo | `src/data/titular.mjs` concentra nombre, RUC, domicilio y correos. Lo usan Información del sitio, Política de privacidad, Libro de Reclamaciones y el servidor. Mientras esté vacío, las páginas muestran el texto genérico actual (sin avisos de «pendiente»). | Hecho |
| 3 | Libro de Reclamaciones en el propio servidor | Ruta `/api/reclamaciones` en el servidor del VPS: valida, comprueba Turnstile, limita envíos por IP, asigna número correlativo, guarda la hoja en un volumen de Docker y envía dos correos (soporte y consumidor) con Resend. Sustituye al Cloudflare Worker. | Hecho |
| 4 | Contacto sin claves | Si aún no hay claves de Turnstile, el formulario abre el correo del usuario con los datos escritos. Con claves, envía directo. El evento `contact_submit` se registra solo si el envío funciona. | Hecho |
| 5 | Comprobación previa a producción | `npm run check:produccion` revisa que el titular y las claves estén completos antes de desplegar. La Política de privacidad incluye el tratamiento del Libro de Reclamaciones y los proveedores. | Hecho |
| 6 | Revisión final | Accesibilidad, enlaces, móvil, peso y eventos de analítica. Se corrige lo sencillo y se documenta el resto. | Hecho |

## Resultado de la revisión final (etapa 6)

Revisado en las 14 páginas, a 390 px (móvil) y 1440 px (escritorio):

| Punto | Resultado |
|---|---|
| Scroll horizontal | Ninguno. |
| Errores de JavaScript en consola | Ninguno. |
| Enlaces y anclas internas | Ninguno roto. |
| Accesibilidad (axe-core, WCAG 2 A y AA) | 0 fallos tras corregir el contraste del botón «Descargar app» con el header en modo sólido (3,9 → 7,8). |
| Peso por página (móvil) | Entre 70 y 175 KB, incluida la fuente, que queda en caché. |
| Página 404 | El servidor devolvía un texto plano; ahora sirve la página 404 del diseño con código 404. |
| Eventos de analítica | `cta_click`, `store_click`, `contact_click`, `faq_open`, `contact_submit` y `complaint_submit`; solo con consentimiento y sin datos personales. |
| Comprobaciones | `npm run check`, `npm run test:server` (18 pruebas) y `npm run check:seo` en verde. |

Para confirmar con el equipo (no se cambió porque es contenido original):

- **«Soporte 24/7»** aparece en Pasajeros, Conductores y Contacto. Si el soporte no atiende las 24 horas,
  conviene cambiarlo, porque es una promesa al consumidor.
- **La imagen Docker** no se pudo construir en el entorno de desarrollo (sin daemon de Docker).
  El servidor se probó con los mismos archivos que copia el Dockerfile; la primera construcción
  real será en el VPS.

## Lo que queda para el día de publicación

Paso a paso en [`docs/publicacion.md`](publicacion.md).
