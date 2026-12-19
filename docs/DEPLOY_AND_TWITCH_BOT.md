# Guía de Producción, Bot de Twitch y OBS Overlay — VALORANT COLLECTION | GUTACREW

Guía operativa del entorno real en producción (**`https://valorantcards.com`**) para **`@gutaardo16_` / GutaCrew**.

---

## 1. Arquitectura en Producción (24/7)

| Componente | Servicio | Detalle |
|---|---|---|
| **Web + API** | **Vercel** (`valorant-cards`) | Dominio `https://valorantcards.com`, despliegue automático desde `main`, **Vercel Web Analytics** activo |
| **Base de Datos + Storage** | **Supabase Cloud** (`eu-west-3`) | PostgreSQL (Transaction Pooler `:6543`) + buckets `card-assets` / `pack-assets` + 12 migraciones (`0001–0012`) |
| **Repositorio** | **GitHub (Privado)** | Código propietario con todos los derechos reservados (`LICENSE`) |
| **Bot de Twitch** | **`twitch-bot/`** (PC o nube 24/7) | Node.js 22+ sin dependencias externas (IRC/TLS) |
| **Alertas en Directo** | **OBS Browser Source (`/overlay`)** | Alertas transparentes en vivo al abrir cartas Épicas o Legendarias |

---

## 2. Configuración en Vercel

1. **Deployment Protection (`Settings → Deployment Protection`)**:
   - Mantener **`Vercel Authentication → All Except Custom Domains`**: deja `https://valorantcards.com` público para viewers, bot y OBS, mientras protege los previews `*.vercel.app`.
   - Para cerrar temporalmente la web al público, cambiar a **`All Deployments`** y pulsar **Save**.
2. **Web Analytics**:
   - Activo en el proyecto y montado en `src/app/layout.tsx` (`@vercel/analytics/next`).
3. **Cómo generar o rotar `TWITCH_BOT_API_KEY`**:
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

El bot autónomo (`twitch-bot/`) gestiona todo desde una cuenta dedicada de Twitch (con insignia de Moderador):

- **`!pack`** (y `!sobre`, `!pack premium`, `!pack especial`, `!pack legendario`): sobre gratis de 3 cartas cada **15 minutos** (mismo cooldown que la web) o apertura con GutoCredits.
- **`!album`** (y `!cartas`, `!saldo`): progreso del álbum, legendarias, saldo de GutoCredits y contador **Pity** (`X/15`).
- **`!top`** (y `!ranking`): Top 5 coleccionistas del canal.
- **`!ayuda`** (y `!valorant`): ayuda rápida de comandos.
- **Suscripciones / Resubs / Sub Gifts**: otorga automáticamente **2 sobres gratis a elegir** en `valorantcards.com/packs`.
- **500+ Bits**: otorga automáticamente **1 Sobre Protocolo Especial gratis** por cada 500 bits.

### Pasos rápidos

1. Crea una cuenta secundaria de Twitch para el bot (ej. `bot_gutaardo16`) y dale moderador en tu canal: `/mod bot_gutaardo16`.
2. Inicia sesión en incógnito **con la cuenta del bot** y genera su token en `https://twitchtokengenerator.com/` (**Bot Chat Token**, scopes `chat:read` y `chat:edit`). Añade `oauth:` delante del token.
3. Rellena `twitch-bot/.env` a partir de `twitch-bot/.env.example`:
   ```env
   TWITCH_BOT_USERNAME=bot_gutacrew
   TWITCH_BOT_OAUTH_TOKEN=oauth:tu_token_del_bot
   TWITCH_CHANNEL=gutaardo16_
   VALORANT_CARDS_API_URL=https://valorantcards.com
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

1. Entra en **`https://valorantcards.com/admin`** → pestaña **Configuración** → bloque **OBS Overlay**.
2. Pulsa **Copiar URL OBS** (incluye tu token secreto privado; nunca lo muestres en directo).
3. En **OBS Studio**, añade una fuente **Navegador (Browser Source)**:
   - **URL**: pega la URL copiada.
   - **Ancho**: `800` · **Alto**: `700`.
   - Marca **Controlar audio mediante OBS** si quieres ajustar el volumen del sonido de alerta.
4. Usa el botón **Probar Alerta Legendaria** en `/admin` para verificarlo al instante (y **Rotar token** si alguna vez se filtrase la URL).
