# Panel de Control, Todas las URLs y Guía de Operación

Guía centralizada para administrar **VALORANT COLLECTION | GUTACREW (`valorantcards.com`)** de principio a fin y tener toda la infraestructura bajo control.

---

## 1. Todas las URLs del Proyecto

### Web en Producción (`valorantcards.com`)

| Sección | URL | Quién puede acceder |
| --- | --- | --- |
| **Inicio / Landing** | `https://valorantcards.com` | Público |
| **Iniciar sesión con Twitch** | `https://valorantcards.com/login` | Público |
| **Álbum personal** | `https://valorantcards.com/album` | Usuarios con Twitch |
| **Colecciones (10 colecciones)** | `https://valorantcards.com/collection` | Público |
| **Tienda y apertura de sobres** | `https://valorantcards.com/packs` | Usuarios con Twitch |
| **Inventario y reciclaje** | `https://valorantcards.com/inventory` | Usuarios con Twitch |
| **Intercambios P2P** | `https://valorantcards.com/trades` | Usuarios con Twitch |
| **Rankings comunitarios** | `https://valorantcards.com/leaderboard` | Público |
| **Eventos temporales** | `https://valorantcards.com/events` | Público |
| **Perfil público de usuario** | `https://valorantcards.com/profile/<usuario>` | Público (si el usuario lo activa) |
| **Panel de Administración** | `https://valorantcards.com/admin` | **Solo ADMIN (`@gutaardo16_`)** |
| **Aviso legal y licencia** | `https://valorantcards.com/legal` | Público |
| **Estado de salud (Healthcheck)** | `https://valorantcards.com/api/v1/health` | Público (`{"status":"ok"}`) |
| **Overlay OBS (Fuente de Navegador)** | `https://valorantcards.com/overlay?token=<OBS_TOKEN>` | Secreto (copiar desde `/admin → Configuración`) |

### Servicios Cloud y Consolas de Control

| Servicio | URL | Para qué se usa |
| --- | --- | --- |
| **Repositorio GitHub** | `https://github.com/Gutii16/valorant-cards` | Código fuente, historial de commits y trigger automático de deploys |
| **Vercel — Proyecto** | `https://vercel.com/gtd-org/valorant-cards` | Hosting 24/7, logs en tiempo real y rollbacks |
| **Vercel — Variables de Entorno** | `https://vercel.com/gtd-org/valorant-cards/settings/environment-variables` | Claves privadas (`DATABASE_URL`, `TWITCH_*`, `TWITCH_BOT_API_KEY`, etc.) |
| **Vercel — Dominios** | `https://vercel.com/gtd-org/valorant-cards/settings/domains` | Gestión DNS y SSL de `valorantcards.com` |
| **Vercel — Deployment Protection** | `https://vercel.com/gtd-org/valorant-cards/settings/deployment-protection` | Pausar/abrir acceso público si necesitas mantenimiento |
| **Vercel — Web Analytics** | `https://vercel.com/gtd-org/valorant-cards/analytics` | Tráfico, países, dispositivos y páginas vistas |
| **Supabase — Dashboard** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem` | Base de datos PostgreSQL (4.897 cartas, usuarios, sobres, inventario) |
| **Supabase — SQL Editor** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem/sql` | Ejecutar consultas o migraciones manuales si hiciera falta |
| **Supabase — Storage** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem/storage/buckets` | Imágenes subidas desde `/admin` |
| **Twitch Developer Console** | `https://dev.twitch.tv/console/apps` | App OAuth (`Redirect URL`: `https://valorantcards.com/api/v1/auth/twitch/callback`) |
| **Canal de Twitch** | `https://www.twitch.tv/gutaardo16_` | Canal principal donde opera el bot `!pack` |

---

## 2. Arquitectura Activa 24/7 vs Local

- **Web + Base de Datos (`valorantcards.com` + Supabase)**: funcionan **24/7 en la nube automáticamente**, sin tener tu PC encendido.
- **Bot de chat de Twitch (`twitch-bot/`)**: corre en tu PC cuando haces directo haciendo doble clic en `twitch-bot/iniciar-bot.bat` (0 €/mes, con reinicio automático si se desconecta). Si en el futuro lo quieres 24/7, incluye `twitch-bot/Dockerfile` listo para Railway / Render / Fly.io.

---

## 3. Checklist Antes de Abrir Directo

1. **Arranca el bot de Twitch**: haz doble clic en `valorant-cards\twitch-bot\iniciar-bot.bat` y confirma en consola: `Conectado a Twitch IRC como bot_gutacrew en #gutaardo16_`.
2. **Comprueba la web**: abre `https://valorantcards.com/api/v1/health` (debe devolver `"status":"ok"`).
3. **Overlay de OBS**:
   - En OBS añade una **Fuente de Navegador** (`1920x1080`, CSS vacío, marca *"Apagar fuente cuando no sea visible"* opcionalmente).
   - Pega la URL exacta de **`/admin → Configuración → Overlay OBS`**.
   - Pulsa el botón de prueba o abre un sobre para verificar la alerta con sonido.
4. **Discord (opcional)**: si quieres anunciar cada carta **Legendaria** en tu servidor de Discord, pega el Webhook del canal en **`/admin → Configuración → Discord Webhook URL`** y guarda.
5. **Streamer.bot**: asegúrate de tener **desactivado** cualquier comando antiguo `!pack` en Streamer.bot para evitar respuestas duplicadas con `bot_gutacrew`.

---

## 4. Cómo Gestionar y Modificar el Proyecto sin Romper Nada

### Desde el Panel `/admin` (sin tocar código)
- **Añadir tus futuras cartas Especiales inventadas**: ve a `/admin → Cartas → Nueva Carta`, elige categoría `SPECIAL` y colección `Edición Radiante — Especiales GutaCrew` (actualmente vacía y reservada para ellas), sube la imagen y guarda.
- **Ajustar probabilidades o precios**: `/admin → Sobres` y `/admin → Rarezas`.
- **Dar recompensas o monedas a un usuario**: `/admin → Economía / Usuarios`.
- **Eliminar un perfil de usuario**: `/admin → Usuarios → Eliminar` (borrado atómico y seguro).
- **Editar redes sociales, PayPal, cooldown del sobre gratis o rotar token de OBS**: `/admin → Configuración`.
- **Ver visitas y clics totales**: visibles directamente en la barra inferior de la web cuando estás logeado como `ADMIN` (ocultos para usuarios normales).

### Si haces cambios de código en tu PC
```powershell
cd C:\Users\diego\Twitch-Integracion\Projects\valorant-cards

# 1. Comprueba que todo compila y pasan los 72 tests
npm run typecheck
npm run lint
npm run test:unit

# 2. Sube a GitHub (Vercel despliega automáticamente a valorantcards.com en ~45s)
git add -A
git commit -m "feat: descripcion breve del cambio"
git push origin main
```

### Seguridad de Secretos (MUY IMPORTANTE)
- **Nunca** subas `.env`, `.env.local` ni `twitch-bot/.env` a GitHub (ya están bloqueados en `.gitignore`).
- Si alguna vez se filtra `TWITCH_BOT_API_KEY`, genera una nueva clave aleatoria, actualízala en **Vercel → Environment Variables** (y haz Redeploy) y pégala igual en `twitch-bot/.env`.
- Si se filtra la URL del Overlay OBS, pulsa **Rotar token** en `/admin → Configuración` y actualiza la URL en OBS.
