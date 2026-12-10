# Despliegue en el VPS

La landing se sirve desde un contenedor Docker (`server.mjs`) detrás de Nginx, que pone el HTTPS.
El mismo servidor atiende dos rutas propias:

| Ruta | Qué hace |
|---|---|
| `POST /api/contact` | Formulario de Contacto → correo a `soporte@woki.pe`. |
| `POST /api/reclamaciones` | Libro de Reclamaciones → número de hoja, registro en disco y correos a soporte y al consumidor. |

Las dos comprueban el origen (solo woki.pe), un campo trampa para bots, el CAPTCHA de
Cloudflare Turnstile y un límite de envíos por IP antes de enviar nada.

## 1. Cloudflare Turnstile (CAPTCHA, gratis)

No hace falta tener el DNS de woki.pe en Cloudflare; basta una cuenta.

1. En dash.cloudflare.com abre **Turnstile → Add widget**.
2. **Widget name:** `Woki formularios`.
3. **Hostnames:** `woki.pe` y `www.woki.pe`.
4. **Widget mode:** *Managed* (casi nadie ve una prueba; solo los envíos sospechosos).
5. Copia las dos claves:
   - **Site key** → `PUBLIC_TURNSTILE_SITE_KEY` (pública, va en el HTML).
   - **Secret key** → `TURNSTILE_SECRET_KEY` (privada: no la compartas ni la subas al repositorio).

Claves de prueba de Cloudflare para usar en local (siempre aprueban):
`PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` y `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`.

## 2. Resend (envío de correos)

1. Crea la cuenta en resend.com.
2. **Domains → Add domain → `woki.pe`.** Resend muestra unos registros DNS (normalmente un TXT
   `resend._domainkey` para DKIM, y un MX y un TXT en el subdominio `send` para SPF).
   Cópialos **exactamente** en el panel DNS de woki.pe.
   Van en subdominios: **no tocan el MX de `soporte@woki.pe`** ni el correo que ya recibís.
3. Espera a que el dominio figure como **Verified**.
4. **API Keys → Create API key** con permiso *Sending access* limitado a `woki.pe` → `RESEND_API_KEY`.
5. Remitente → `RESEND_FROM_EMAIL`, por ejemplo `Woki <contacto@woki.pe>`.
   No hace falta que ese buzón exista: los correos de Contacto llegan con «Responder a» la dirección
   de quien escribió, y los del Libro de Reclamaciones con «Responder a» `soporte@woki.pe`.
6. Revisa en su web los límites del plan gratuito.

## 3. Archivo `.env` en el VPS

```bash
cp .env.example .env
nano .env
```

Valores mínimos:

```ini
PUBLIC_SITE_URL=https://woki.pe
PUBLIC_NOINDEX=true                 # true mientras pruebas; false al lanzar
PUBLIC_TURNSTILE_SITE_KEY=0x4AAAA...
TURNSTILE_SECRET_KEY=0x4AAAA...
RESEND_API_KEY=re_...
RESEND_FROM_EMAIL=Woki <contacto@woki.pe>
BIND_ADDRESS=127.0.0.1              # solo Nginx habla con el contenedor
HTTP_PORT=8080
```

`.env` no se sube al repositorio (está en `.gitignore`) ni entra en la imagen: las claves privadas
solo las recibe el contenedor en ejecución.

## 4. Nginx y HTTPS

Ejemplo de configuración (`/etc/nginx/sites-available/woki.pe`). Los certificados se obtienen con
Certbot (`sudo certbot --nginx -d woki.pe -d www.woki.pe`).

```nginx
# Límite extra para los formularios: 10 envíos por minuto por IP (fuera del bloque server).
limit_req_zone $binary_remote_addr zone=woki_forms:10m rate=10r/m;

server {
    listen 80;
    listen [::]:80;
    server_name woki.pe www.woki.pe;
    return 301 https://woki.pe$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name www.woki.pe;
    # ssl_certificate ... (lo añade Certbot)
    return 301 https://woki.pe$request_uri;
}

server {
    listen 443 ssl;
    listen [::]:443 ssl;
    server_name woki.pe;
    # ssl_certificate ... (lo añade Certbot)

    client_max_body_size 64k;

    location /api/ {
        limit_req zone=woki_forms burst=5 nodelay;
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-For $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

**Importante:** `X-Forwarded-For` debe ser `$remote_addr` (la IP real), no
`$proxy_add_x_forwarded_for`. Con esta última, un bot puede inventar una IP distinta en cada envío
y saltarse el límite por IP del servidor.

```bash
sudo nginx -t
sudo systemctl reload nginx
```

## 5. Construir y arrancar

Las variables `PUBLIC_*` se incluyen en el HTML al compilar: **si cambias una, reconstruye**.

```bash
git fetch origin
git checkout landing-v2      # o main, cuando se fusione
git pull
docker compose up -d --build
docker compose ps
```

Comprobaciones rápidas:

```bash
curl -I http://127.0.0.1:8080/
curl -I https://woki.pe/contacto
docker compose logs --tail=100 -f web
```

## Datos que guarda el servidor

Las hojas del Libro de Reclamaciones se guardan en el volumen de Docker `woki-datos`
(`/app/data` dentro del contenedor). Sobrevive a reinicios y reconstrucciones, pero no a
`docker compose down -v`. Las copias de seguridad están explicadas en `docs/libro-reclamaciones.md`.

## 6. Prueba de punta a punta

1. Abre `https://woki.pe/contacto`: debe verse el CAPTCHA y el botón activo. Envía un mensaje y
   comprueba que llega a `soporte@woki.pe`.
2. Abre `https://woki.pe/libro-de-reclamaciones`, registra una hoja de prueba con tu correo y
   comprueba que recibes la copia y que soporte recibe la hoja completa.
3. En Resend, **Emails** muestra cada envío y su estado.

## Problemas frecuentes

| Mensaje | Causa |
|---|---|
| «El formulario aún no está configurado» | Falta `TURNSTILE_SECRET_KEY`, `RESEND_API_KEY` o `RESEND_FROM_EMAIL` en `.env`. Reinicia con `docker compose up -d`. |
| «No se pudo procesar esta solicitud» | El dominio desde el que se abre la web no coincide con `PUBLIC_SITE_URL`. |
| «No se pudo validar el CAPTCHA» | La secret key no es del mismo widget, o falta el hostname en Turnstile. |
| «No pudimos enviar el mensaje ahora» | En Resend el dominio no está verificado, el remitente no es de woki.pe o la API key no es válida. |
| «Espera unos minutos antes de volver a enviar» | Se alcanzó el límite de envíos por IP (normal ante spam). |
| Contacto abre la aplicación de correo en vez de enviar | La imagen se construyó sin `PUBLIC_TURNSTILE_SITE_KEY` (es el modo de respaldo). Reconstruye con `--build`. |
| No aparece el CAPTCHA | La imagen se construyó sin `PUBLIC_TURNSTILE_SITE_KEY`: reconstruye con `--build`. |
