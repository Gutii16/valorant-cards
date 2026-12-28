# Bot de Twitch Oficial — GUTACREW CARDS | VALORANT FAN COLLECTION (`@gutaardo16_`)

Bot autónomo y **sin dependencias externas** (Node.js 22+) para que una cuenta dedicada (estilo `bot_gutaardo16` o `bot_gutacrew`, con insignia de Moderador) gestione **todos los comandos y recompensas del chat** sin depender de Streamer.bot ni responder desde tu cuenta principal.

## Qué gestiona automáticamente

- **`!pack`** (o **`!vc pack`**): abre el pack gratis de **5 cartas cada 10 minutos** (sincronizado en tiempo real con la web) o un pack con GutoCredits (`!pack oro`, `!pack diamante`, `!pack ascenso`, `!pack inmortal`, `!pack radiante`).
- **`!vc album`** (alias: `cartas`, `saldo`): muestra cartas únicas, porcentaje de álbum, legendarias, saldo de GutoCredits y contador de Pity (`X/15`).
- **`!vc top`** (alias: `ranking`): muestra el Top 5 de coleccionistas del canal.
- **`!vc entrar`** (alias: `participar`, `yo`): participa en un sorteo activo en el chat.
- **`!vc`** (o **`!vc ayuda`**): explica rápidamente los comandos y recompensas del canal.
- **`!vc regalar @usuario <cantidad> [tipo]`** *(solo streamer y mods)*: regala packs directamente a un viewer.
- **`!vc sorteo [segundos|pack]`** *(solo streamer y mods)*: inicia o gestiona sorteos de packs en el chat.
- **Suscripciones / Resubs**: otorga automáticamente **1 pack gratis a elegir** (Básico, Premium o Especial) en `gutacrew.valorantcards.com` y lo anuncia en el chat.
- **Cada 5 Subs regaladas o cada 500 Bits**: otorga automáticamente **2 packs Élite a elegir** (GutaCrew, Legendario o Supremo — escalable con la cantidad) y lo anuncia en el chat.

## Puesta en marcha en 3 minutos

### Paso 1: Crea la cuenta del bot en Twitch
1. Crea una cuenta secundaria de Twitch (por ejemplo **`bot_gutaardo16`** o **`bot_gutacrew`**).
   - *Tip*: en Twitch → Configuración → Seguridad de tu cuenta principal, activa *"Permitir cuentas adicionales con el mismo correo"* para reutilizar tu email.
2. En el chat de tu canal principal (`gutaardo16_`), dale moderador para que no tenga límite lento de mensajes:
   ```text
   /mod bot_gutaardo16
   ```

### Paso 2: Genera el token OAuth del bot
1. Abre una ventana de incógnito e inicia sesión en Twitch **con la cuenta del bot** (`bot_gutaardo16`).
2. Entra en **https://twitchtokengenerator.com/** y pulsa **Bot Chat Token** (permisos `chat:read` y `chat:edit`).
3. Copia el **Access Token** y añade el prefijo `oauth:` (ej. `oauth:abc123...`).

### Paso 3: Configura `TWITCH_BOT_API_KEY` (clave compartida con Vercel)
`TWITCH_BOT_API_KEY` es una contraseña aleatoria creada por ti para que solo tu bot pueda hablar con `gutacrew.valorantcards.com`. Si en Vercel está marcada como *Secret* (no se puede leer tras guardarla), genera una nueva en 5 segundos:
```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```
Pega **el mismo valor exacto** en:
1. **Vercel → Settings → Environment Variables → `TWITCH_BOT_API_KEY` → Save** (y haz **Redeploy** de Production).
2. **`twitch-bot/.env`** → `TWITCH_BOT_API_KEY=...`.

### Paso 4A: Ejecutarlo en tu PC cuando hagas directo
1. Copia `twitch-bot/.env.example` a `twitch-bot/.env` y rellena los 5 valores.
2. Ejecuta (no hace falta `npm install`):
   ```powershell
   cd twitch-bot
   npm start
   ```

### Paso 4B: Dejarlo encendido 24/7 en la nube (gratis o ~\$2/mes)
Este bot incluye `Dockerfile` y endpoint `/health` listos para **Koyeb**, **Railway**, **Render** o **Fly.io**:
- Conecta tu repo privado `gutaardo/valorant-cards`.
- **Root Directory**: `twitch-bot`.
- Añade las 5 variables de `.env.example` en el panel del hosting.
- ¡Listo! Tu bot estará en tu chat 24/7 aunque tengas el PC apagado.
