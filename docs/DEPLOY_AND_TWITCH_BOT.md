# Guía de Producción, Bot de Twitch y OBS Overlay — GUTACREW CARDS | VALORANT FAN COLLECTION

Guía operativa del entorno real en producción (**`https://gutacrew.valorantcards.com`**) para **`@gutaardo16_` / GutaCrew** (`BETA`).

---

## 1. Arquitectura en Producción (24/7)

| Componente | Servicio | Detalle |
|---|---|---|
| **Web + API** | **Vercel** (`valorant-cards`) | Dominio `https://gutacrew.valorantcards.com` (`valorantcards.com` redirige `308`), despliegue automático desde `main`, **Vercel Web Analytics** y **HSTS** activos |
| **Base de Datos + Storage** | **Supabase Cloud** (`eu-west-3`) | PostgreSQL (Transaction Pooler `:6543`) + buckets `card-assets` / `pack-assets` + **30 migraciones** (`0001–0030`) |
| **Repositorio** | **GitHub (Privado)** | Código propietario con todos los derechos reservados (`LICENSE`) |
| **Bot de Twitch** | **`twitch-bot/`** (PC o nube 24/7) | Node.js 22+ sin dependencias externas (IRC/TLS), heartbeat de visionado (5 min) y avisos de aperturas web |
| **Alertas en Directo** | **OBS Browser Source (`/overlay`)** | Alertas transparentes en vivo con sonido: aperturas `!pack` (5 cartas), Épicas/Legendarias (web y Twitch) y recompensas de Subs/Bits |

---

## 2. Configuración en Vercel

1. **Deployment Protection (`Settings → Deployment Protection`)**:
   - Mantener **`Vercel Authentication → All Except Custom Domains`**: deja `https://gutacrew.valorantcards.com` público para viewers, bot y OBS, mientras protege los previews `*.vercel.app`.
   - Para cerrar temporalmente la web al público, usa el panel **`/admin` → Estado de la Web** (`Online / Offline`, `Cierre programado 23:59`, o `Solo en Directo`).
2. **Firewall y Seguridad (`Settings → Security / Firewall`)**:
   - **HSTS** (`max-age=63072000; includeSubDomains; preload`) y cabeceras de seguridad configuradas en `next.config.ts`.
   - Recomendado activar **Bot Protection** y **Rate Limiting** en Vercel Firewall (`/api/v1/*`).
3. **Web Analytics**:
   - Activo en el proyecto y montado en `src/app/layout.tsx` (`@vercel/analytics/next`).
4. **Cómo generar o rotar `TWITCH_BOT_API_KEY`**:
   - En Vercel esta variable está guardada como **Secret** (solo escritura: por seguridad no se puede volver a mostrar tras guardarla).
   - Cuando necesites vincular o rotar la clave del bot:
     1. Genera una clave aleatoria nueva en tu PowerShell:
        ```powershell
        node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
        ```
     2. Pega **ese mismo texto exacto** en **Vercel → Settings → Environment Variables → `TWITCH_BOT_API_KEY` → Save** y lanza un **Redeploy** en Producción.
     3. Pega **ese mismo texto exacto** en `twitch-bot/.env` (`TWITCH_BOT_API_KEY=...`).

---

## 3. Puesta en Marcha del Bot de Twitch (`twitch-bot/`)

El bot autónomo (`twitch-bot/`) gestiona el chat desde una cuenta dedicada de Twitch (con insignia de Moderador):

- **`!pack`** (y `!sobre`, `!pack basico|premium|especial|gutacrew|legendario|supremo`): pack gratis de **5 cartas cada 10 minutos** (sincronizado con la web; tarda `< 10 s`) o apertura con GutoCredits. Si se pasa un argumento desconocido, cae al pack gratis por defecto.
- **`!album`** (y `!cartas`, `!saldo`): progreso del álbum, legendarias, saldo de GutoCredits y contador **Pity** (`X/15`).
- **`!top`** (y `!ranking`): Top 5 coleccionistas del canal.
- **`!ayuda`** (y `!valorant`): ayuda rápida de comandos.
- **`!regalar @usuario <cantidad> [pack]`** *(solo streamer y mods)*: entrega `1–20` packs gratis al usuario.
- **Recompensas automáticas por apoyo en Twitch**:
  - **1 Suscripción normal / Resub**: otorga **1 pack gratis a elegir** entre *Táctico Básico*, *Operativo Premium* o *Protocolo Especial* (`STANDARD_3`).
  - **Cada 5 Subs regaladas (`submysterygift`) o cada 500 Bits (`cheer`)**: escala automáticamente otorgando **2 packs Élite a elegir** entre *Evento GutaCrew*, *Carmesí Legendario* o *Radiante Supremo* (`ELITE_3`, hasta 20 por evento).
- **Tiempo viendo el directo + GutoCredits**:
  - Heartbeat cada **5 minutos** mientras el canal esté en directo: suma minutos de visionado (`users.watch_time_minutes`) necesarios para desbloquear la apertura de packs (**mínimo 30 min viendo el directo**) y otorga **`+25 GC` cada 30 min**.
- **Anuncios en directo de aperturas web**:
  - Mientras el canal esté en directo, el bot consulta `/api/v1/bot/alerts/web-pulls` cada 5 s y anuncia en el chat las aperturas realizadas desde la web (incluyendo cartas Épicas, Legendarias y God Packs).

### Pasos rápidos

1. Crea una cuenta secundaria de Twitch para el bot (ej. `bot_gutacrew`) y dale moderador en tu canal: `/mod bot_gutacrew`.
2. Inicia sesión en incógnito **con la cuenta del bot** y genera su token en `https://twitchtokengenerator.com/` (**Bot Chat Token**, scopes `chat:read` y `chat:edit`). Añade `oauth:` delante del token.
3. Rellena `twitch-bot/.env` a partir de `twitch-bot/.env.example`:
   ```env
   TWITCH_BOT_USERNAME=bot_gutacrew
   TWITCH_BOT_OAUTH_TOKEN=oauth:tu_token_del_bot
   TWITCH_CHANNEL=gutaardo16_
   VALORANT_CARDS_API_URL=https://gutacrew.valorantcards.com
   TWITCH_BOT_API_KEY=la_misma_clave_que_en_vercel
   ```
4. Arranca el bot (sin instalar paquetes):
   ```powershell
   cd valorant-cards\twitch-bot
   npm start
   ```
   *(Para dejarlo 24/7 en la nube, despliega la carpeta `twitch-bot/` con su `Dockerfile` en Koyeb, Railway, Render o Fly.io).*

---

## 4. Configurar el Overlay de Alertas en OBS (`/overlay`)

1. Entra en **`https://gutacrew.valorantcards.com/admin`** → pestaña **Configuración** → bloque **OBS Overlay**.
2. Pulsa **Copiar URL OBS** (incluye tu token secreto privado; nunca lo muestres en directo).
3. En **OBS Studio**, añade una fuente **Navegador (Browser Source)**:
   - **URL**: pega la URL copiada.
   - **Ancho**: `820` · **Alto**: `620` (o `1920x1080` si prefieres escalado completo).
   - Marca **Controlar audio mediante OBS** para controlar el volumen del sonido de alertas (Épica, Legendaria y Recompensas).
4. Puedes probar cada tipo de alerta añadiendo `?test=pack`, `?test=epic`, `?test=legendary` o `?test=reward` a la URL del overlay (o desde el botón de prueba en `/admin`, y **Rotar token** si alguna vez se filtrase la URL).
