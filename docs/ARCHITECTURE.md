# Arquitectura — VALORANT COLLECTION (GutaCrew)

## Estilo Arquitectónico

Monolito Modular organizado en **13 dominios funcionales** dentro de `src/modules/`:

1. `auth` — Twitch OAuth 2.0 (Authorization Code + PKCE), sesiones opacas server-side, RBAC.
2. `users` — Perfil por `twitch_id`, privacidad configurable, nivel y experiencia.
3. `cards` — Catálogo maestro, categorías, rarezas en puntos básicos (`weight_bps`).
4. `collections` — Colecciones por temporada, slots ordenados del álbum.
5. `inventory` — Propiedad consolidada (`user_inventory`) y ledger inmutable (`inventory_movements`).
6. `packs` — Sobres configurables, pools, RNG criptográfico (`node:crypto`), aperturas atómicas e idempotentes.
7. `economy` — Moneda virtual **Gutocoins** respaldada por `wallet_accounts` y `wallet_transactions` (append-only).
8. `trades` — Intercambios P2P con escrow (`locked_quantity`) y máquina de estados controlada.
9. `leaderboard` — 5 rankings comunitarios respaldados por `user_stats`.
10. `achievements` — Logros configurables evaluados en servidor.
11. `events` — Eventos temporales y recompensas reclamables idempotentemente.
12. `twitch` — Receptor webhook EventSub con firma HMAC-SHA256, deduplicación y reglas configurables.
13. `admin` — Backoffice protegido en servidor con `audit_logs` inmutables.

## Separación de Capas

- `src/app/` y `src/components/`: Presentación (RSC, Client Components y Route Handlers delgados).
- `src/modules/<domain>/domain/`: Reglas puras y máquinas de estado (sin dependencias de Next.js ni BD).
- `src/modules/<domain>/application/`: Casos de uso, autorización anti-IDOR y orquestación transaccional.
- `src/modules/<domain>/infrastructure/`: Repositorios SQL (Drizzle/PostgreSQL) y adaptadores externos.
- `src/lib/`: Infraestructura transversal (`env`, `db`, `supabase`, `security`, `http`).
