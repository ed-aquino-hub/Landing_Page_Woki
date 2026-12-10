# Libro de Reclamaciones virtual

La página `/libro-de-reclamaciones` envía cada hoja al propio servidor del VPS
(`server/reclamaciones.mjs`, ruta `POST /api/reclamaciones`). No hace falta ningún servicio externo
salvo Turnstile (CAPTCHA) y Resend (correo), los mismos del formulario de Contacto.

| Pieza | Archivo |
|---|---|
| Datos del titular y plazo de respuesta | `src/data/titular.mjs` |
| Reglas de validación (navegador y servidor) | `src/data/reclamaciones-reglas.mjs` |
| Textos de la página | `src/data/reclamaciones.ts` |
| Página | `src/pages/libro-de-reclamaciones.astro` |
| Formulario | `src/components/reclamaciones/ComplaintForm.astro` |
| Lógica del navegador | `src/scripts/reclamaciones.ts` (validación, envío, constancia y evento GA) |
| Servidor | `server/reclamaciones.mjs` (pruebas en `server/servidor.test.mjs`) |
| Estilos | `src/styles/reclamaciones.css` |
| Enlace | footer de todas las páginas, botón "Libro de Reclamaciones" |

## Cuándo se activa

El botón de envío se activa solo si se cumplen las dos condiciones al compilar:

1. `PUBLIC_TURNSTILE_SITE_KEY` tiene valor.
2. El titular está completo en `src/data/titular.mjs` (nombre, RUC y domicilio).

Si falta algo, el botón sale desactivado y la página ofrece `soporte@woki.pe`
(`npm run check:seo` lo verifica). El servidor aplica la misma regla y, además, necesita
`TURNSTILE_SECRET_KEY`, `RESEND_API_KEY` y `RESEND_FROM_EMAIL`; si falta alguna responde 503.

## Qué hace el servidor con cada hoja

1. Acepta solo peticiones desde el dominio del sitio (`PUBLIC_SITE_URL`, con o sin `www`).
2. Limita a 5 hojas por IP cada 30 minutos.
3. Descarta en silencio los envíos con el campo trampa relleno.
4. Valida todos los campos con las mismas reglas que el navegador.
5. Verifica el CAPTCHA con Cloudflare.
6. Asigna un **número correlativo** por año, `WOKI-AAAA-NNNNNN`, con el año en hora de Perú.
   Las hojas se procesan de una en una, así que dos envíos simultáneos nunca comparten número.
7. **Guarda la hoja completa** (con fecha oficial del servidor y datos del proveedor) en el volumen
   `woki-datos`: `/app/data/reclamaciones/AAAA/WOKI-AAAA-NNNNNN.json`. Una hoja nunca se sobrescribe.
8. Envía dos correos con Resend:
   - a `soporte@woki.pe`, con la hoja completa, el plazo de respuesta y «Responder a» el consumidor;
   - al consumidor, con la copia de su hoja y «Responder a» `soporte@woki.pe`.
9. Responde con el número. Si un correo falla, la hoja sigue guardada y queda un aviso en los
   registros del contenedor (`docker compose logs web | grep reclamaciones`).

## Atender una hoja

- Responde al consumidor desde `soporte@woki.pe` (basta con «Responder» al correo de la hoja) dentro
  del plazo de 15 días hábiles desde la fecha de registro.
- Para ver las hojas guardadas en el VPS:

  ```bash
  docker compose exec web ls /app/data/reclamaciones/2026
  docker compose exec web cat /app/data/reclamaciones/2026/WOKI-2026-000001.json
  ```

## Copias de seguridad

La normativa exige conservar las hojas. El volumen sobrevive a reinicios y a `docker compose up --build`,
pero **no** a `docker compose down -v` ni a la pérdida del VPS. Copia periódica recomendada (por ejemplo,
con cron una vez al día):

```bash
docker run --rm -v landing_page_woki_woki-datos:/datos -v "$PWD/respaldos":/respaldos alpine \
  tar czf /respaldos/reclamaciones-$(date +%F).tar.gz -C /datos reclamaciones
```

El nombre exacto del volumen se ve con `docker volume ls` (lleva delante el nombre de la carpeta del proyecto).
Guarda los respaldos fuera del VPS.

## Antes de publicar

1. **Titular:** completa `src/data/titular.mjs`.
2. **Claves:** Turnstile y Resend en `.env` (`docs/despliegue-vps.md`).
3. **Revisión legal:** valida campos, textos y plazos con el reglamento vigente del Libro de
   Reclamaciones (INDECOPI) o con un abogado, en especial el plazo de conservación, el envío de la
   copia por correo y los avisos obligatorios.
4. **Prueba:** registra una hoja de prueba y comprueba los dos correos. Después borra esa hoja del
   volumen si no debe contar, y ajusta `contador.json`.

## Contrato con el navegador

### Petición

`POST /api/reclamaciones` con `Content-Type: application/json` desde `https://woki.pe`:

```json
{
  "tipo": "reclamo",
  "consumidor": {
    "nombre": "Ana Pérez Quispe",
    "tipoDocumento": "DNI",
    "numeroDocumento": "12345678",
    "domicilio": "Jr. Ejemplo 123, Chaupimarca, Pasco",
    "telefono": "987654321",
    "correo": "ana@correo.com",
    "esMenor": false,
    "apoderado": null
  },
  "servicio": {
    "tipo": "Viaje como pasajero",
    "fecha": "2026-11-20",
    "monto": 6.5,
    "descripcion": "Viaje de Plaza Chaupimarca al hospital"
  },
  "detalle": "…",
  "pedido": "…",
  "aceptaDeclaracion": true,
  "fechaRegistroCliente": "2026-11-23T15:04:05.000Z",
  "website": "",
  "turnstileToken": "…"
}
```

Valores y reglas:
- `tipo`: `"reclamo"` o `"queja"`.
- `tipoDocumento`: `"DNI"`, `"Carné de extranjería"` o `"Pasaporte"`.
- `apoderado`: `{ "nombre", "documento" }` cuando `esMenor` es `true`; si no, `null`.
- `servicio.fecha` y `servicio.monto` pueden ser `null`.
- `website` es un campo trampa: si llega con texto, el servidor responde `ok` sin registrar nada.
- `turnstileToken` es el token del CAPTCHA (campo `cf-turnstile-response` del formulario).
- El tipo TypeScript `ComplaintPayload` está en `src/scripts/reclamaciones.ts`.

### Respuesta

- **Éxito (HTTP 200):**
  ```json
  { "ok": true, "numero": "WOKI-2026-000123", "fecha": "2026-11-23T15:04:07.000Z", "copiaEnviada": true }
  ```
- **Error (HTTP 4xx/5xx):**
  ```json
  { "ok": false, "message": "Descripción del error", "campos": ["telefono"] }
  ```

`campos` solo aparece cuando la validación del servidor falla. El navegador muestra la constancia (número, fecha, tipo y correo) solo si llega `ok: true` con un `numero`; si `copiaEnviada` es `false`, pide imprimir o guardar la constancia. En cualquier otro caso muestra un mensaje genérico y deja reintentar.

## Analítica

Al registrarse la hoja, el sitio envía `complaint_submit` al `dataLayer`:
- `cta_label`: `reclamo` o `queja`
- `cta_location`: `libro_reclamaciones`

Se envía solo con consentimiento de analítica y **sin datos personales**.
En GTM crea el activador de evento personalizado `complaint_submit`, igual que para los demás eventos.

El enlace del footer envía `cta_click` con `libro_reclamaciones` / `footer`.
