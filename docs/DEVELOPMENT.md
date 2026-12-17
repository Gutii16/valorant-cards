# Guía de Desarrollo y Despliegue — VALORANT COLLECTION (GutaCrew)

## 1. Requisitos Previos

- **Node.js** >= 20.18 (recomendado Node 22 LTS — ver `.nvmrc`) y **npm**.
- **PostgreSQL 16** (vía Docker Compose local o proyecto **Supabase Cloud**).
- **Aplicación en Twitch Developer Console** (para OAuth 2.0 y, opcionalmente, EventSub).

## 2. Configuración Local Paso a Paso

```bash
# 1. Instalar dependencias
npm install

# 2. Copiar plantilla de variables de entorno
cp .env.example .env.local
```

Edita `.env.local` con al menos:
- `DATABASE_URL`: cadena PostgreSQL local (`postgresql://postgres:postgres@localhost:54322/valorant_collection`) o de Supabase (Transaction Pooler / Direct).
- `SESSION_SECRET`: cadena aleatoria de mínimo 32 bytes hex (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`).
- `TWITCH_CLIENT_ID` y `TWITCH_CLIENT_SECRET`: obtenidos en https://dev.twitch.tv/console/apps con Redirect URI `http://localhost:3000/api/v1/auth/twitch/callback`.
- `INITIAL_ADMIN_TWITCH_IDS`: tu Twitch User ID numérico separado por comas para recibir rol `ADMIN` automáticamente en tu primer login.

```bash
# 3. Levantar PostgreSQL 16 local (si no usas Supabase Cloud)
docker compose up -d

# 4. Aplicar las 6 migraciones SQL versionadas y el catálogo seed
npm run db:migrate
npm run db:seed

# 5. Iniciar entorno de desarrollo
npm run dev
```

Abre `http://localhost:3000`.

## 3. Configuración de Supabase Storage (Imágenes en `/admin`)

1. Crea los buckets `card-assets` y `pack-assets` en Supabase Storage (lectura pública para servir imágenes optimizadas, escritura restringida al servidor).
2. Añade `SUPABASE_URL` y `SUPABASE_SERVICE_ROLE_KEY` en `.env.local` (variables **server-only**, nunca con prefijo `NEXT_PUBLIC_`).
3. Las políticas RLS ya están aplicadas por `0005_twitch_audit_rls.sql` denegando cualquier acceso directo desde el navegador a PostgREST.

## 4. Activación de Twitch EventSub (Solo cuando estés listo)

1. Define `TWITCH_EVENTSUB_SECRET` (secreto >= 10 caracteres usado al crear tus suscripciones EventSub).
2. Registra el callback HTTPS `https://tu-dominio.com/api/v1/webhooks/twitch/eventsub` para `channel.follow`, `channel.subscribe`, `channel.subscription.message` y `channel.raid`.
3. Por seguridad, todas las notificaciones verificadas se registran primero en modo **`DRY_RUN`** sin entregar recompensas reales.
4. Cuando verifiques las notificaciones en `/admin -> Twitch EventSub`, activa:
   - `TWITCH_EVENTSUB_LIVE_REWARDS_ENABLED="true"` en el servidor, y
   - `eventsub_rewards_live_enabled = true` en `system_settings`, además de activar las reglas deseadas en `/admin`.

## 5. Calidad, Pruebas y QA

```bash
# Gate completo (ESLint + TypeScript strict + Vitest unit + Next.js build)
npm run qa

# Pruebas unitarias en modo watch
npm run test:watch

# Instalar navegadores Playwright (solo una vez) y ejecutar E2E
npx playwright install chromium
npm run test:e2e
```

## 6. Despliegue en Producción con Docker

```bash
# Construir e iniciar PostgreSQL + Next.js standalone en producción
docker compose --profile prod up --build -d
```

O desplegar directamente el código en **Vercel** (Next.js App Router) conectado a **Supabase Cloud** (PostgreSQL + Storage), configurando las mismas variables de `.env.example` en el panel de secretos del entorno productivo.
