# Panel de Control, Todas las URLs y Guía de Operación

Guía centralizada para administrar **GUTACREW CARDS | VALORANT FAN COLLECTION (`https://gutacrew.valorantcards.com`)** de principio a fin y tener toda la infraestructura bajo control.

---

## 1. Todas las URLs del Proyecto

### Web en Producción (`gutacrew.valorantcards.com`)

| Sección | URL | Quién puede acceder |
| --- | --- | --- |
| **Inicio / Landing** | `https://gutacrew.valorantcards.com` | Público |
| **Iniciar sesión con Twitch** | `https://gutacrew.valorantcards.com/login` | Público |
| **Álbum personal** | `https://gutacrew.valorantcards.com/album` | Usuarios con Twitch |
| **Colecciones (10 colecciones)** | `https://gutacrew.valorantcards.com/collection` | Público |
| **Tienda y apertura de packs** | `https://gutacrew.valorantcards.com/packs` | Usuarios con Twitch |
| **Inventario y reciclaje de duplicadas** | `https://gutacrew.valorantcards.com/inventory` | Usuarios con Twitch |
| **Intercambios P2P (3 pasos visuales)** | `https://gutacrew.valorantcards.com/trades` | Usuarios con Twitch |
| **Rankings comunitarios (con avatares)** | `https://gutacrew.valorantcards.com/leaderboard` | Público |
| **Eventos temporales** | `https://gutacrew.valorantcards.com/events` | Público |
| **Mi Perfil (ajustes y sesiones)** | `https://gutacrew.valorantcards.com/profile` | Usuarios con Twitch |
| **Perfil público de usuario** | `https://gutacrew.valorantcards.com/profile/<usuario>` | Público (si el usuario lo activa) |
| **Contacto y apoyo voluntario** | `https://gutacrew.valorantcards.com/contact` | Público |
| **Panel de Administración** | `https://gutacrew.valorantcards.com/admin` | **Solo ADMIN (`@gutaardo16_`)** |
| **Aviso legal, privacidad, cookies y Riot** | `https://gutacrew.valorantcards.com/legal` | Público |
| **Estado de salud (Healthcheck)** | `https://gutacrew.valorantcards.com/api/v1/health` | Público (`{"status":"ok"}`) |
| **Overlay OBS (Fuente de Navegador)** | `https://gutacrew.valorantcards.com/overlay?token=<OBS_TOKEN>` | Secreto (copiar desde `/admin → Configuración`) |

*(Nota: `valorantcards.com` y `www.valorantcards.com` redirigen automáticamente con HTTP `308` a `https://gutacrew.valorantcards.com`).*

### Servicios Cloud y Consolas de Control

| Servicio | URL | Para qué se usa |
| --- | --- | --- |
| **Repositorio GitHub** | `https://github.com/gutaardo/valorant-cards` | Código fuente, historial de commits y despliegue automático en Vercel |
| **Vercel — Proyecto** | `https://vercel.com/gtd-org/valorant-cards` | Hosting 24/7, logs en tiempo real y rollbacks |
| **Vercel — Variables de Entorno** | `https://vercel.com/gtd-org/valorant-cards/settings/environment-variables` | Claves privadas (`DATABASE_URL`, `TWITCH_*`, `TWITCH_BOT_API_KEY`, etc.) |
| **Vercel — Dominios** | `https://vercel.com/gtd-org/valorant-cards/settings/domains` | Gestión DNS y SSL de `gutacrew.valorantcards.com` |
| **Vercel — Firewall (WAF / Rate Limit)** | `https://vercel.com/gtd-org/valorant-cards/firewall` | Rate limiting en `/api/v1/*` y *Attack Challenge Mode* en 1 clic |
| **Vercel — Web Analytics** | `https://vercel.com/gtd-org/valorant-cards/analytics` | Tráfico, países, dispositivos y páginas vistas |
| **Supabase — Dashboard** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem` | Base de datos PostgreSQL (4.897 cartas, 32 tablas con RLS estricto) |
| **Supabase — SQL Editor** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem/sql` | Ejecutar consultas o migraciones manuales si hiciera falta |
| **Supabase — Storage** | `https://supabase.com/dashboard/project/jfobwxzgpzkyycdnilem/storage/buckets` | Imágenes subidas desde `/admin` |
| **Twitch Developer Console** | `https://dev.twitch.tv/console/apps` | App OAuth (`Redirect URL`: `https://gutacrew.valorantcards.com/api/v1/auth/twitch/callback`) |
| **IONOS (Dominio)** | `https://my.ionos.es` | Gestión de `valorantcards.com` (recomendado desactivar renovación automática) |
| **Canal de Twitch** | `https://www.twitch.tv/gutaardo16_` | Canal principal donde opera el bot `!pack` |

---

## 2. Resumen Actual de Economía, Packs y Recompensas

### Packs disponibles (6 niveles)

| Pack | Cartas | Precio | Prob. Legendaria | Garantizado |
| --- | --- | --- | --- | --- |
| **Pack Táctico Básico** (`BASIC_PACK`) | 5 cartas | **160 GC** *(Gratis c/10 min)* | **0.5%** | — |
| **Pack Operativo Premium** (`PREMIUM_PACK`) | 5 cartas | **260 GC** | **1.5%** | — |
| **Pack Protocolo Especial** (`SPECIAL_PACK`) | 5 cartas | **420 GC** | **3.5%** | 1 Rara+ |
| **Pack de Evento GutaCrew** (`EVENT_PACK`) | 5 cartas | **580 GC** | **6.0%** | 1 Rara+ |
| **Pack Carmesí Legendario** (`LEGENDARY_PACK`) | 4 cartas | **900 GC** | **11.0%** | 1 Épica+ |
| **Pack Radiante Supremo** (`RADIANT_PACK`) | 4 cartas | **1.600 GC** | **18.0%** | 1 Épica+ |

- **God Pack ultra-raro:** **`0,05%`** (1 de cada 2.000 packs) → todas las cartas del pack salen **Legendarias**.
- **Pity Legendaria:** Soft Pity desde el pack 10 (+5% por pack) y 70% de Legendaria en el pack 15.
- **Sesgo natural de repetidas:** 38% Común · 35% Poco Común · 30% Rara · 20% Épica · 15% Legendaria (para alargar el álbum y dar valor al reciclaje e intercambios).
- **Reciclaje (solo duplicadas, nunca última copia, solo desde Inventario/Álbum):** Común `5 GC` · Poco Común `12 GC` · Rara `25 GC` · Épica `60 GC` · Legendaria `150 GC`.
- **Intercambios (`/trades`):** cualquier carta del inventario (duplicada o no), con selector visual de usuario y cartas reales con badge `✨ TE FALTA`.

### Recompensas de Twitch y Comandos del Bot
- **`!pack`** *(alias `!sobre`)*: abre el pack gratis de **5 cartas cada 10 min** (sincronizado en tiempo real con la web) o un pack de pago (`!pack premium`, `!pack especial`, `!pack gutacrew`, `!pack legendario`, `!pack supremo`).
- **`!album` / `!top` / `!ayuda`** y **`!regalar @usuario <cantidad> [tipo]`** *(solo streamer y mods)*.
- **Ver el directo:** suma `+5 min` cada 5 min (requisito de **30 min vistos** para abrir packs gratis/comprados; ADMIN y vales exentos) y entrega **`+25 GC` cada 30 min**.
- **Sub / Resub:** **1 pack gratis** a elegir (*Básico, Premium o Especial*).
- **Cada 5 Subs regaladas o cada 500 Bits (escalable):** **2 packs Élite** a elegir (*GutaCrew, Legendario o Supremo*).
- **Anuncios en directo:** todo pack abierto en la web mientras estás en directo se anuncia en el chat de Twitch.

---

## 3. Checklist Antes de Abrir Directo

1. **Arranca el bot de Twitch**: haz doble clic en `valorant-cards\twitch-bot\iniciar-bot.bat` y confirma en consola que se conecta a `#gutaardo16_` y valida `TWITCH_BOT_API_KEY`.
2. **Control de Estado en `/admin`**:
   - Arriba tienes el panel de 3 tarjetas: **1. Estado (`Online / Offline`)**, **2. Horario de Cierre (`23:59` con contador fijo `CIERRA HOY`)**, **3. `Solo en Directo (Twitch)`**.
3. **Overlay de OBS**:
   - URL exacta de **`/admin → Configuración → Overlay OBS`** (`https://gutacrew.valorantcards.com/overlay?token=...`).
   - Tamaño recomendado: **`820 x 600`** (o `1920 x 1080`) + marcar **"Controlar audio vía OBS"** (y *"Monitorización y salida"* en propiedades avanzadas de audio).
   - Modos de prueba disponibles añadiendo al final de la URL: `&test=pack`, `&test=epic`, `&test=legendary` o `&test=reward`.
   - Muestra automáticamente con sonido: **todos los `!pack` de Twitch (5 cartas)**, **todas las Épicas/Legendarias (web y Twitch)** y **recompensas de Subs/Bits**.
4. **Comprueba la web**: abre `https://gutacrew.valorantcards.com/api/v1/health` (`{"status":"ok"}`).

---

## 4. Cómo Gestionar y Modificar el Proyecto sin Romper Nada

### Desde el Panel `/admin` (sin tocar código)
- **Estado de la Web y Horario:** cambiar entre `Online / Offline`, ajustar la hora de cierre (`23:59`) o activar `Solo en Directo`.
- **Regalar packs:** ahora incluye tiers **`A elegir entre los 3 primeros`** (`STANDARD_3`), **`A elegir entre los 3 Élite`** (`ELITE_3`), **`Cualquiera`** (`ANY`) o packs individuales.
- **Añadir cartas nuevas:** `/admin → Cartas → Nueva Carta`.
- **Editar probabilidades, precios, usuarios, redes o rotar token OBS:** pestañas de `/admin`.

### Si haces cambios de código en tu PC
```powershell
cd C:\Users\diego\Twitch-Integracion\Projects\valorant-cards

# 1. Comprueba tipos y los 73 tests unitarios
npm run typecheck
npm run test:unit

# 2. Sube a GitHub (Vercel despliega automáticamente a gutacrew.valorantcards.com en ~45s)
git add -A
git commit -m "feat: descripcion breve del cambio"
git push origin main
```

### Seguridad y Marco Legal
- **Secretos:** nunca subas `.env`, `.env.local` ni `twitch-bot/.env` a GitHub.
- **Cabeceras y DB:** HSTS, CSP estricta, CSRF `assertSameOrigin` en el 100% de mutaciones de usuario y RLS activo en las 32 tablas de Supabase.
- **Copyright (Riot Games):** disclaimer oficial *Legal Jibber Jabber* en el footer y `/legal`, proyecto 100% gratuito sin venta de cartas. Si algún día decides migrar el dominio a uno sin `valorant` (ej. `gutacards.com`), solo hay que añadirlo en Vercel, actualizar Twitch OAuth Callback + variables de Vercel + `twitch-bot/.env` y URL de OBS (los datos de Supabase no se pierden).
