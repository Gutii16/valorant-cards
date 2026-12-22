# Guía de Desarrollo y QA — GUTACREW CARDS | VALORANT FAN COLLECTION

## 1. Requisitos Previos

- **Node.js** >= 22 LTS (ver `.nvmrc`) y **npm**.
- **PostgreSQL 16** (vía Docker Compose local o **Supabase Cloud**).
- **Aplicación en Twitch Developer Console** (para OAuth 2.0 y, opcionalmente, EventSub).

## 2. Configuración Local Paso a Paso

```bash
# 1. Instalar dependencias de la aplicación web
npm install

# 2. Copiar plantilla de variables de entorno
cp .env.example .env.local
```

Edita `.env.local` con al menos:
- `DATABASE_URL`: cadena PostgreSQL local (`postgresql://postgres:postgres@localhost:54322/valorant_collection`) o de Supabase (Transaction Pooler `:6543` con `DATABASE_SSL="true"`).
- `SESSION_SECRET`: cadena aleatoria de 32 bytes hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
- `TWITCH_BOT_API_KEY`: otra cadena aleatoria de 32 bytes hex compartida con `twitch-bot/.env`.
- `TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET`: obtenidos en `https://dev.twitch.tv/console/apps` con Redirect URI `http://localhost:3000/api/v1/auth/twitch/callback`.
- `INITIAL_ADMIN_TWITCH_IDS`: tu Twitch User ID numérico para recibir rol `ADMIN` automáticamente en tu primer login.

```bash
# 3. Levantar PostgreSQL 16 local (si no usas Supabase Cloud)
docker compose up -d

# 4. Aplicar las 30 migraciones SQL versionadas (0001–0030) y el seed inicial
npm run db:migrate
npm run db:seed

# 5. Iniciar entorno de desarrollo
npm run dev
```

Abre `http://localhost:3000`.

## 3. Bot Autónomo de Twitch (`twitch-bot/`)

El bot **no necesita `npm install`** (zero dependencies en Node.js 22+):

```bash
cd twitch-bot
cp .env.example .env
# Rellena TWITCH_BOT_USERNAME, TWITCH_BOT_OAUTH_TOKEN, TWITCH_CHANNEL, VALORANT_CARDS_API_URL y TWITCH_BOT_API_KEY
npm start
```

Consulta [twitch-bot/README.md](../twitch-bot/README.md) y [DEPLOY_AND_TWITCH_BOT.md](./DEPLOY_AND_TWITCH_BOT.md) para despliegue 24/7 y configuración en Twitch.

## 4. Supabase Storage (Imágenes desde `/admin`)

1. Buckets `card-assets` y `pack-assets` en Supabase Storage (lectura pública, escritura restringida al servidor).
2. `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` solo en variables de servidor (nunca `NEXT_PUBLIC_`).

## 5. Calidad, Pruebas y Verificación

```bash
# Gate completo recomendado antes de subir cambios
npm run qa

# Comandos individuales
npm run typecheck    # tsc --noEmit
npm run lint         # eslint .
npm run test:unit    # 10 suites Vitest (73 tests)
npm run test:e2e     # Playwright E2E
```

## 6. Despliegue en Producción

- **Web**: conectada en **Vercel** (`https://gutacrew.valorantcards.com`) sobre **Supabase Cloud (`eu-west-3`)** con despliegue automático en cada `git push origin main` (compatible con repositorio GitHub privado), **HSTS** y **Vercel Web Analytics** activos.
- **Docker alternativo**: `docker compose --profile prod up --build -d`.
