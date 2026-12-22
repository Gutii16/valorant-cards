# Arquitectura — GUTACREW CARDS | VALORANT FAN COLLECTION

## Estilo Arquitectónico

Monolito Modular en **Next.js App Router (TypeScript strict)** desplegado en **Vercel** sobre **Supabase PostgreSQL + Storage**, complementado por un proceso satélite autónomo para el chat de Twitch (`twitch-bot/`).

Organizado en **13 dominios funcionales** dentro de `src/modules/`:

1. `auth` — Twitch OAuth 2.0 (Authorization Code + PKCE `S256`), sesiones opacas server-side, RBAC (`USER` / `ADMIN`).
2. `users` — Perfil por `twitch_id`, privacidad configurable, nivel/XP y borrado definitivo atómico (`deleteUserProfileAtomically`).
3. `cards` — Catálogo maestro de 461 cartas HD en español (`es-ES`), 9 categorías, 5 rarezas en puntos básicos (`weight_bps`).
4. `collections` — 7 colecciones con portadas HD y slots ordenados del álbum.
5. `inventory` — Propiedad consolidada (`user_inventory`), ledger inmutable (`inventory_movements`) y reciclaje atómico de duplicados.
6. `packs` — 6 packs con portadas 3D propias (5 cartas en los 4 primeros, 4 cartas en los 2 top), RNG criptográfico (`node:crypto.randomInt`), sesgo natural de duplicados, **God Pack** ultra-raro (`0,05%`), sistema **Pity Legendaria** (soft 10 / hard 15), cooldown gratuito de **10 min** sincronizado web + `!pack`, requisito de 30 min viendo el directo y canje de vouchers (bienvenida, subs `STANDARD_3`, 5 Subs / 500 Bits `ELITE_3`).
7. `economy` — Moneda virtual **GutoCredits** respaldada por `wallet_accounts` y `wallet_transactions` (append-only).
8. `trades` — Intercambios P2P con escrow (`locked_quantity`) y bloqueo determinístico anti-deadlock.
9. `leaderboard` — 5 rankings comunitarios respaldados por `user_stats`.
10. `achievements` — Logros configurables evaluados automáticamente en servidor.
11. `events` — Eventos temporales y recompensas reclamables idempotentemente.
12. `twitch` — Webhook EventSub (HMAC-SHA256, anti-replay, deduplicación), API server-to-server del bot (`!pack`, `!album`, `!top`, subs, bits) y **OBS Overlay** en `/overlay`.
13. `admin` — Backoffice protegido en servidor con CRUD, uploads a Supabase Storage, configuración de comunidad/OBS y `audit_logs` inmutables.

## Separación de Capas

- `src/app/` y `src/components/`: Presentación (RSC, Client Components, Route Handlers delgados). Destaca `src/components/cards/card-artwork.tsx` para el render HD específico por categoría (incluyendo vitrina 1:1 para `GUN_BUDDIES`).
- `src/modules/<domain>/domain/`: Reglas puras, motor de probabilidades/Pity y máquinas de estado (sin dependencias de Next.js ni BD).
- `src/modules/<domain>/application/`: Casos de uso, autorización anti-IDOR y orquestación transaccional.
- `src/modules/<domain>/infrastructure/`: Repositorios SQL (Drizzle/PostgreSQL) y adaptadores externos.
- `src/lib/`: Infraestructura transversal (`env`, `db/client.ts` optimizado para Supavisor Transaction Pooler con `max_pipeline: 1`, `site-config` con caché TTL 30s, `supabase`, `security`, `http`).
- `twitch-bot/`: Cliente IRC sobre TLS zero-dependency (Node.js 22+) que comunica con `/api/v1/bot/*` usando `Authorization: Bearer <TWITCH_BOT_API_KEY>` e `Idempotency-Key`.

## Observabilidad y Rendimiento

- **Vercel Web Analytics** (`@vercel/analytics/next`) montado en `src/app/layout.tsx`.
- Imágenes CDN de `media.valorant-api.com` servidas con `unoptimized` directo en HD para evitar consumo innecesario de cuota de transformación en Vercel Hobby.
- `postgres.js` configurado con `prepare: false`, `max_pipeline: 1` y `max_lifetime: 600` para máxima estabilidad con Supabase Supavisor (`:6543`).
