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
| 6 | Revisión final | Accesibilidad, enlaces, móvil, peso y eventos de analítica. Se corrige lo sencillo y se documenta el resto. | Pendiente |

## Lo que queda para el día de publicación

Paso a paso en [`docs/publicacion.md`](publicacion.md).
