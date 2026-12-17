# Bot de Twitch Oficial — VALORANT COLLECTION (`@gutaardo16_` // GutaCrew)

Bot autónomo y **sin dependencias externas** (Node.js 22+) para que una cuenta dedicada (estilo `bot_gutaardo16` o `bot_gutacrew`, con insignia de Moderador) gestione **todos los comandos y recompensas del chat** sin depender de Streamer.bot ni responder desde tu cuenta principal.

## Qué gestiona automáticamente

- **`!pack`** (y `!sobre`, `!pack premium`, `!pack especial`, `!pack legendario`): abre el sobre gratis cada 12 minutos (sincronizado con la web) o un sobre con Gutocoins y muestra las cartas con colores de rareza y progreso del álbum.
- **`!album`** (y `!cartas`, `!saldo`): muestra cartas únicas, porcentaje de álbum, legendarias, saldo de Gutocoins y contador de Pity (`X/15`).
- **`!top`** (y `!ranking`): muestra el Top 5 de coleccionistas del canal.
- **`!ayuda`** (y `!valorant`): explica rápidamente los comandos y recompensas del canal.
- **Suscripciones / Resubs / Sub Gifts**: otorga automáticamente **2 sobres gratis a elegir** en `valorantcards.com/packs` y lo anuncia en el chat.
- **500+ Bits (Cheer)**: otorga automáticamente **1 Sobre Protocolo Especial gratis** por cada 500 bits y lo anuncia en el chat.

## Puesta en marcha en 3 minutos

### Paso 1: Crea la cuenta del bot en Twitch
1. Crea una cuenta secundaria de Twitch (por ejemplo **`bot_gutaardo16`** o **`bot_gutacrew`**).
   - *Tip*: en Twitch → Configuración → Seguridad de tu cuenta principal, activa *"Permitir cuentas adicionales con el mismo correo"* para reutilizar tu email.
2. En el chat de tu canal principal (`gutaardo16_`), dale moderador para que no tenga límite de mensajes:
   ```
   /mod bot_gutaardo16
   ```

### Paso 2: Genera el token OAuth del bot
1. Abre una ventana de incógnito e inicia sesión en Twitch **con la cuenta del bot** (`bot_gutaardo16`).
2. Entra en **https://twitchtokengenerator.com/** y pulsa **Bot Chat Token** (permisos `chat:read` y `chat:edit`).
3. Copia el **Access Token** y añade el prefijo `oauth:` (ej. `oauth:abc123...`).

### Paso 3A: Ejecutarlo en tu PC cuando hagas directo
1. Copia `twitch-bot/.env.example` a `twitch-bot/.env` y rellena tus 4 valores.
2. Ejecuta:
   ```bash
   cd twitch-bot
   npm start
   ```

### Paso 3B: Dejarlo encendido 24/7 en la nube (gratis o ~\$2/mes)
Este bot incluye un `Dockerfile` y endpoint `/health` listos para subir en 2 minutos a **Koyeb**, **Railway**, **Render** o **Fly.io**:
- Conecta tu repo `Gutii16/valorant-cards`.
- **Root Directory**: `twitch-bot`.
- Añade las 5 variables de `.env.example` en el panel del hosting.
- ¡Listo! Tu bot estará en tu chat 24/7 aunque tengas el PC apagado.
