# Guía Completa: Despliegue con Dominio Propio + Integración Bot `!pack` en Twitch

Esta guía te lleva paso a paso desde tu PC hasta tener **VALORANT COLLECTION (GutaCrew)** publicado en tu propio dominio HTTPS, conectado con **Twitch OAuth**, y abriendo sobres directamente desde el chat con `!pack`.

---

## Parte 1 — Base de Datos y Storage en Supabase Cloud (5 min)

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com) (elige la región más cercana a tus viewers, p. ej. `eu-west-1` / `eu-central-1`).
2. Ve a **Settings → Database → Connection string → URI (Transaction pooler, puerto 6543)** y copia la URL. Esa será tu `DATABASE_URL` (con `DATABASE_SSL="true"`).
3. Ve a **Storage → New bucket** y crea dos buckets públicos de lectura:
   - `card-assets`
   - `pack-assets`
4. Ve a **Settings → API** y copia:
   - `Project URL` → `SUPABASE_URL`
   - `service_role` secret → `SUPABASE_SERVICE_ROLE_KEY` *(nunca en el frontend)*
5. Desde tu PC, aplica las 6 migraciones SQL y el catálogo inicial directamente contra Supabase:

```powershell
cd c:\Users\diego\Twitch-Integracion\Projects\valorant-cards
$env:DATABASE_URL="postgresql://postgres.<tu-ref>:<tu-password>@aws-0-eu-west-1.pooler.supabase.com:6543/postgres"
$env:DATABASE_SSL="true"
npm run db:migrate
npm run db:seed
```

---

## Parte 2 — Registrar tu App en Twitch Developer Console (3 min)

1. Entra en [dev.twitch.tv/console/apps](https://dev.twitch.tv/console/apps) → **Register Your Application**.
2. Configura:
   - **Name**: `GutaCrew Collection` (o tu marca final)
   - **OAuth Redirect URLs** (añade ambas):
     - `http://localhost:3000/api/v1/auth/twitch/callback`
     - `https://tu-dominio.com/api/v1/auth/twitch/callback`
   - **Category**: `Website Integration`
3. Copia tu **Client ID** (`TWITCH_CLIENT_ID`) y genera un **Client Secret** (`TWITCH_CLIENT_SECRET`).
4. Genera tus 3 secretos criptográficos en PowerShell:

```powershell
# Ejecuta 3 veces para obtener SESSION_SECRET, TWITCH_EVENTSUB_SECRET y TWITCH_BOT_API_KEY
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Parte 3 — Hostear en Vercel con tu Dominio Propio (5 min)

1. Sube la carpeta `valorant-cards` a un repositorio privado en **GitHub**:
   ```powershell
   cd c:\Users\diego\Twitch-Integracion\Projects\valorant-cards
   git add .
   git commit -m "feat: VALORANT COLLECTION GutaCrew v1.0"
   git branch -M main
   git remote add origin https://github.com/<tu-usuario>/<tu-repo>.git
   git push -u origin main
   ```
2. Entra en [vercel.com](https://vercel.com) → **Add New Project** → importa tu repositorio de GitHub.
3. En **Settings → Environment Variables**, añade todas las variables de `.env.example`:
   - `NEXT_PUBLIC_APP_NAME` = `VALORANT COLLECTION` (o tu nombre comercial)
   - `NEXT_PUBLIC_COMMUNITY_NAME` = `GutaCrew`
   - `NEXT_PUBLIC_APP_URL` = `https://tu-dominio.com`
   - `DATABASE_URL` = *(tu URI de Supabase)*
   - `DATABASE_SSL` = `true`
   - `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`
   - `SESSION_SECRET` / `TWITCH_BOT_API_KEY` / `TWITCH_EVENTSUB_SECRET`
   - `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET`
   - `TWITCH_REDIRECT_URI` = `https://tu-dominio.com/api/v1/auth/twitch/callback`
   - `INITIAL_ADMIN_TWITCH_IDS` = *(tu Twitch User ID numérico para acceder a `/admin`)*
4. Pulsa **Deploy**.
5. Conecta tu dominio propio en **Vercel → Settings → Domains**:
   - Añade `tu-dominio.com` (o un subdominio como `cards.tu-dominio.com`).
   - En tu registrador de dominios (Cloudflare, Namecheap, GoDaddy, etc.), añade el registro `A` (`76.76.21.21`) o `CNAME` (`cname.vercel-dns.com`) que te indique Vercel.
   - Vercel emitirá el certificado **HTTPS (SSL)** automáticamente en pocos minutos.

---

## Parte 4 — Conectar tu Bot de Twitch (`!pack` y `!saldo`)

Tu backend ya expone dos endpoints seguros server-to-server:

1. **Abrir sobre (`!pack` / `!pack premium` / `!pack legendario`)**:
   - `POST https://tu-dominio.com/api/v1/bot/packs/open`
   - Cabeceras:
     - `Authorization: Bearer <TWITCH_BOT_API_KEY>`
     - `Idempotency-Key: <twitch-msg-id>` *(evita doble cobro si el bot reintenta)*
     - `Content-Type: application/json`
   - Body JSON:
     ```json
     {
       "twitchId": "123456789",
       "username": "gutafan",
       "displayName": "GutaFan",
       "packCode": "basic"
     }
     ```
   - Respuesta (`201 Created`): devuelve `{ data: { opening, chatMessage } }`. Solo tienes que enviar `data.chatMessage` al chat de Twitch.
   - **Sincronización en vivo**: las rutas `/album`, `/packs` e `/inventory` incorporan refresco automático (`LiveSyncOnFocus`), de modo que cuando un follower ejecuta `!pack` en el chat y mira su pestaña abierta, sus cartas y saldo de Gutocoins se actualizan automáticamente.

2. **Consultar saldo y álbum (`!saldo` / `!album`)**:
   - `GET https://tu-dominio.com/api/v1/bot/users/<twitchId>/summary`
   - Cabecera: `Authorization: Bearer <TWITCH_BOT_API_KEY>`
   - Devuelve `{ data: { chatMessage, balance, uniqueCardsCount, albumCompletionPct, ... } }`.

### Opción A — Integración con Streamer.bot (Recomendado para streamers)

1. Crea un comando `!pack` en **Commands** con cooldown de usuario (ej. 5s).
2. Crea una **Action** con un sub-action **Core → C# → Execute C# Code**:

```csharp
using System;
using System.Net.Http;
using System.Text;
using Newtonsoft.Json;
using Newtonsoft.Json.Linq;

public class CPHInline
{
    private static readonly HttpClient http = new HttpClient();
    private const string API_BASE = "https://tu-dominio.com";
    private const string BOT_KEY = "TU_TWITCH_BOT_API_KEY";

    public bool Execute()
    {
        string userId = args["userId"].ToString();
        string userName = args["userName"].ToString();
        string displayName = args["user"].ToString();
        string msgId = args.ContainsKey("msgId") ? args["msgId"].ToString() : Guid.NewGuid().ToString();
        string packArg = args.ContainsKey("input0") ? args["input0"].ToString() : "basic";

        var payload = JsonConvert.SerializeObject(new {
            twitchId = userId,
            username = userName,
            displayName = displayName,
            packCode = packArg
        });

        var req = new HttpRequestMessage(HttpMethod.Post, $"{API_BASE}/api/v1/bot/packs/open");
        req.Headers.Add("Authorization", $"Bearer {BOT_KEY}");
        req.Headers.Add("Idempotency-Key", msgId);
        req.Content = new StringContent(payload, Encoding.UTF8, "application/json");

        var res = http.SendAsync(req).GetAwaiter().GetResult();
        var body = res.Content.ReadAsStringAsync().GetAwaiter().GetResult();
        var json = JObject.Parse(body);

        if (res.IsSuccessStatusCode && json["data"]?["chatMessage"] != null)
        {
            CPH.SendMessage(json["data"]["chatMessage"].ToString());
        }
        else
        {
            string err = json["error"]?["message"]?.ToString() ?? "No se pudo abrir el sobre.";
            CPH.SendMessage($"@{displayName} {err}");
        }
        return true;
    }
}
```

### Opción B — Bot ligero propio en Node.js (`tmi.js`)

En una carpeta separada (o VPS/Railway), instala `tmi.js`:

```js
import tmi from "tmi.js";

const API_BASE = process.env.APP_URL; // https://tu-dominio.com
const BOT_KEY = process.env.TWITCH_BOT_API_KEY;

const client = new tmi.Client({
  identity: { username: process.env.BOT_USERNAME, password: process.env.BOT_OAUTH_TOKEN },
  channels: [process.env.TWITCH_CHANNEL],
});

client.on("message", async (channel, tags, message, self) => {
  if (self) return;
  const parts = message.trim().split(/\s+/);
  const cmd = parts[0]?.toLowerCase();

  if (cmd === "!pack") {
    const res = await fetch(`${API_BASE}/api/v1/bot/packs/open`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${BOT_KEY}`,
        "Idempotency-Key": tags.id ?? crypto.randomUUID(),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        twitchId: tags["user-id"],
        username: tags.username,
        displayName: tags["display-name"] ?? tags.username,
        packCode: parts[1] ?? "basic",
      }),
    });
    const json = await res.json();
    const reply = res.ok
      ? json.data.chatMessage
      : `@${tags["display-name"]} ${json.error?.message ?? "Error al abrir sobre."}`;
    await client.say(channel, reply);
  }

  if (cmd === "!saldo" || cmd === "!album") {
    const res = await fetch(`${API_BASE}/api/v1/bot/users/${tags["user-id"]}/summary`, {
      headers: { Authorization: `Bearer ${BOT_KEY}` },
    });
    const json = await res.json();
    const reply = res.ok
      ? json.data.chatMessage
      : `@${tags["display-name"]} Usa !pack o entra en ${API_BASE} para empezar tu álbum.`;
    await client.say(channel, reply);
  }
});

client.connect();
```
