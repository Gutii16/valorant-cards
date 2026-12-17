# VALORANT COLLECTION | GUTACREW

Plataforma web full-stack de álbum digital de cartas coleccionables de **VALORANT** en HD creada por **Diego (`@gutaardo16_`)** para la comunidad **GutaCrew** en Twitch, desplegada en **`https://valorantcards.com`**.

> **Propiedad y Aviso Legal**: Software privado con **todos los derechos reservados © 2026 Diego (`@gutaardo16_` / GutaCrew)** — ver [LICENSE](./LICENSE). Proyecto comunitario fan 100% gratuito bajo la política *Legal Jibber Jabber* de Riot Games, no afiliado ni respaldado por Riot Games, Inc. ni Twitch Interactive, Inc. Economía 100% virtual (**Gutocoins**) sin dinero real, pagos ni compraventa.

---

## Funcionalidades Principales

- **Autenticación Twitch OAuth 2.0 + PKCE (`S256`)**: Identificación canónica por `twitch_id`, sesiones opacas en PostgreSQL con cookies `HttpOnly/Secure/SameSite`, gestión y revocación de sesiones, RBAC server-side (`USER` / `ADMIN`) y eliminación definitiva de cuenta (GDPR) desde `/profile` o `/admin`.
- **Catálogo HD de 461 Cartas y 7 Colecciones (`/collection`, `/collection/[id]`, `/album`)**:
  - 9 categorías (`AGENTS`, `WEAPONS`, `WEAPON_SKINS`, `MAPS`, `PLAYER_CARDS`, `SPRAYS`, `GUN_BUDDIES`, `RANKS`, `SPECIAL`) en español (`es-ES`).
  - Vitrina táctica HD dedicada para `GUN_BUDDIES` (render nativo 1:1 sin reescalado borroso) y portada 3D propia para la colección de Amuletos.
  - Álbum interactivo con siluetas para cartas bloqueadas, filtros, búsqueda, ordenación, paginación y modal de inspección con volteo anverso/reverso.
- **Sobres 3D, RNG Criptográfico, Pity y Economía (`/packs`, `/inventory`)**:
  - 5 sobres con portadas 3D metalizadas propias (`BASIC_PACK`, `PREMIUM_PACK`, `SPECIAL_PACK`, `LEGENDARY_PACK`, `EVENT_PACK`) y probabilidades verificadas en servidor (`10000` bps = `100%`).
  - **Pack de Bienvenida**: `500 Gutocoins + 1 Sobre Normal Gratis` al registrarse.
  - **Sobre Gratis cada 12 minutos**: compartido y sincronizado entre la web (`/packs`) y **`!pack`** en el chat de Twitch.
  - **Protección Pity Legendaria**: Soft Pity desde el sobre 10 (+5% por sobre) y **Legendaria 100% garantizada** en el sobre 15.
  - **Reciclaje de Duplicados**: convierte copias sobrantes en Gutocoins (`10 / 25 / 50 / 120 / 300 GC` según rareza) sin tocar nunca la última copia del álbum ni cartas bloqueadas en intercambios.
  - **Ledger inmutable** de Gutocoins e inventario, aperturas atómicas e idempotentes con `node:crypto.randomInt` y animaciones Framer Motion.
- **Bot Autónomo de Twitch (`twitch-bot/`)**:
  - Zero-dependency (Node.js 22+) para cuenta bot dedicada con insignia de Moderador.
  - Comandos `!pack`, `!album`, `!top`, `!ayuda` y recompensas automáticas por **Suscripción (2 sobres a elegir)** y **500+ Bits (1 Sobre Especial gratis)**.
- **Overlay OBS en Tiempo Real (`/overlay`)**:
  - Fuente de navegador transparente protegida por token secreto rotativo (configurable en `/admin → Configuración`) que lanza alertas animadas con sonido al abrir cartas **Épicas** o **Legendarias**.
- **Intercambios P2P y Gamificación (`/trades`, `/leaderboard`, `/events`)**:
  - Escrow (`locked_quantity`) anti-deadlock, estados `PENDING/ACCEPTED/REJECTED/CANCELLED/EXPIRED`, 5 rankings comunitarios, motor automático de logros y eventos temporales.
- **Panel de Administración (`/admin`) y Analíticas**:
  - Dashboard KPIs, CRUD + soft delete de cartas, subida segura de imágenes (validación de magic bytes) a Supabase Storage, editor de rarezas y sobres, ajustes económicos, configuración de redes/PayPal/OBS, eliminación de perfiles, `audit_logs` inmutables y **Vercel Web Analytics**.

---

## Estructura del Repositorio

```text
valorant-cards/
├── src/
│   ├── app/                  # App Router: páginas SSR/RSC y Route Handlers /api/v1/*
│   ├── components/           # UI reutilizable, layout, cartas HD (card-artwork.tsx) y estados
│   ├── lib/                  # DB/Drizzle (Supavisor), env, seguridad (OAuth/CSRF/upload), site-config
│   └── modules/              # 13 dominios modulares (domain / application / infrastructure / presentation)
├── public/
│   ├── packs/                # 5 portadas 3D metalizadas de sobres
│   └── collections/          # Portada HD propia de Amuletos
├── supabase/migrations/      # 12 migraciones SQL versionadas (0001–0012)
├── twitch-bot/               # Bot autónomo de chat Twitch (IRC/TLS, zero-dependency + Dockerfile)
├── scripts/                  # db-migrate.ts, db-seed.ts, smoke-verify.mjs
├── tests/                    # 10 suites unitarias (65 tests Vitest) + E2E Playwright
└── docs/                     # Documentación técnica y guía de despliegue/bot
```

---

## Inicio Rápido (Desarrollo Local)

```bash
cp .env.example .env.local
npm install
docker compose up -d
npm run db:migrate
npm run db:seed
npm run dev
```

## Scripts Principales

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia Next.js en desarrollo (`http://localhost:3000`) |
| `npm run build` | Compila bundle standalone de producción |
| `npm run lint` | Ejecuta ESLint |
| `npm run typecheck` | Comprueba TypeScript en modo estricto (`tsc --noEmit`) |
| `npm run test:unit` | Ejecuta las 10 suites unitarias en Vitest (65 tests) |
| `npm run test:e2e` | Ejecuta la suite end-to-end en Playwright |
| `npm run qa` | Gate completo: `lint` + `typecheck` + `test:unit` + `build` |
| `npm run db:migrate` | Aplica migraciones SQL pendientes (`0001`–`0012`) |
| `npm run db:seed` | Inserta datos base e iniciales (idempotente) |

---

## Documentación Técnica

- [Arquitectura](./docs/ARCHITECTURE.md)
- [Base de Datos y Migraciones](./docs/DATABASE.md)
- [Contratos API v1](./docs/API.md)
- [Seguridad y Modelo de Amenazas](./docs/SECURITY.md)
- [Desarrollo y Despliegue](./docs/DEVELOPMENT.md)
- [Guía de Producción, Bot Twitch y OBS Overlay](./docs/DEPLOY_AND_TWITCH_BOT.md)
- [Bot de Twitch Autónomo (`twitch-bot/`)](./twitch-bot/README.md)
- [Roadmap de Fases](./docs/ROADMAP.md)
