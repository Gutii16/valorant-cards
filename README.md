# VALORANT COLLECTION | GUTACREW · `v1.0.0`

Plataforma web full-stack de álbum digital de cartas coleccionables de **VALORANT** en HD creada por **Diego (`@gutaardo16_`)** para la comunidad **GutaCrew** en Twitch, desplegada en **`https://valorantcards.com`**.

> **Versión actual**: **`v1.0.0` (Primera versión en actualización continua)** — Consulta el historial de versiones en [CHANGELOG.md](./CHANGELOG.md).

> **Propiedad y Aviso Legal**: Software privado con **todos los derechos reservados © 2026 Diego (`@gutaardo16_` / GutaCrew)** — ver [LICENSE](./LICENSE). Proyecto comunitario fan 100% gratuito bajo la política *Legal Jibber Jabber* de Riot Games, no afiliado ni respaldado por Riot Games, Inc. ni Twitch Interactive, Inc. Economía 100% virtual (**GutoCredits**) sin dinero real, pagos ni compraventa.

---

## Funcionalidades Principales

- **Autenticación Twitch OAuth 2.0 + PKCE (`S256`)**: Identificación canónica por `twitch_id`, sesiones opacas en PostgreSQL con cookies `HttpOnly/Secure/SameSite`, perfil editable (avatar y nickname bloqueados a Twitch, con filtro de palabrotas), RBAC server-side (`USER` / `ADMIN`) y eliminación definitiva de cuenta (GDPR) desde `/profile` o `/admin`.
- **Catálogo Completo de 4.897 Cartas HD y 10 Colecciones (`/collection`, `/collection/[id]`, `/album`)**:
  - 11 categorías (`AGENTS`, `WEAPONS`, `WEAPON_SKINS`, `MAPS`, `PLAYER_CARDS`, `SPRAYS`, `GUN_BUDDIES`, `RANKS`, `TITLES`, `FLEX`, `SPECIAL`) en español (`es-ES`).
  - Precios oficiales de VALORANT visibles en cada carta (**VP** para skins de armas, **Kingdom Credits (KC)** para tarjetas, grafitis, amuletos, títulos y flex, y etiqueta **No obtenible** para cosméticos exclusivos).
  - Rarezas clasificadas por precio VP, exclusividad y época de lanzamiento (Exclusivas/No obtenibles, Ultra y Exclusivas de pago 2.175–4.350 VP → Legendarias; Prémium 1.775 VP → Épicas; Lujo 1.275 VP → Poco Comunes; Selecta 875 VP y Pase de Batalla → Comunes).
  - Colección `Edición Radiante — Especiales GutaCrew` reservada (`0` cartas) para futuras cartas originales inventadas de la comunidad.
  - Álbum interactivo con siluetas para cartas bloqueadas, filtros, búsqueda, ordenación, paginación y modal de inspección con volteo anverso/reverso.
- **6 Sobres Progresivos, Lotes con Descuento, RNG Criptográfico, Pity y Economía (`/packs`, `/inventory`)**:
  - 6 sobres con portadas propias y probabilidades estrictamente crecientes según su coste en GutoCredits:
    - `BASIC_PACK` (100 GC, 3 cartas · 2% Legendaria) — gratis cada 15 min + lotes x5 (-10%) y x10 (-20% = 800 GC).
    - `PREMIUM_PACK` (220 GC, 5 cartas · 4% Legendaria / 12% Épica).
    - `SPECIAL_PACK` (380 GC, 5 cartas · 7% Legendaria / 16% Épica · 1 Rara+ garantizada · gratis con 500+ Bits).
    - `EVENT_PACK` (500 GC, 5 cartas · 10% Legendaria / 20% Épica · 1 Rara+ garantizada).
    - `LEGENDARY_PACK` (750 GC, 5 cartas · 17% Legendaria / 28% Épica · 1 Épica+ garantizada).
    - `RADIANT_PACK` (1.500 GC, 5 cartas · 30% Legendaria / 35% Épica · 1 Épica+ garantizada).
  - **Pack de Bienvenida**: `500 GutoCredits + 1 Sobre Normal Gratis` al registrarse.
  - **Temporizador en vivo** del sobre gratis cada 15 minutos en la barra superior y en `/packs`.
  - **Protección Pity Legendaria**: probabilidad progresiva desde el sobre 10 hasta **67%** en el sobre 15.
  - **Reciclaje de Duplicados**: convierte copias sobrantes en GutoCredits (`10 / 25 / 50 / 120 / 300 GC`) sin tocar la última copia ni cartas bloqueadas en intercambios.
- **Bot Autónomo de Twitch (`twitch-bot/`)**:
  - Zero-dependency (Node.js 22+) con lanzador de 1 clic en Windows (`twitch-bot/iniciar-bot.bat`).
  - Comandos `!pack`, `!album`, `!top`, `!ayuda`, recompensas por **Suscripción (2 sobres a elegir)**, **500+ Bits (1 Sobre Especial)** y **+25 GC cada 30 min viendo el directo**.
- **Overlay OBS en Tiempo Real (`/overlay`) y Webhook de Discord**:
  - Fuente de navegador transparente protegida por token secreto rotativo (configurable en `/admin → Configuración`) para alertas con sonido al abrir cartas **Épicas** o **Legendarias**.
  - Webhook opcional de Discord para anunciar automáticamente cada carta **Legendaria** obtenida.
- **Panel `/admin`, Modo Mantenimiento y Contacto (`/contact`)**:
  - Gestión completa de cartas/packs/usuarios, botón 1-clic de **Modo Mantenimiento** (solo ADMIN accede cuando está activo), entrega masiva de packs a usuarios seleccionados, presencia en vivo (con visitas/clics solo para ADMIN), etiquetas de comunidad de Twitch (`Follower`, `Suscriptor`, `VIP`, `Mod`, `Streamer`), `audit_logs` inmutables, **Vercel Web Analytics** y página profesional de contacto (`/contact`).

---

## Estructura del Repositorio

```text
valorant-cards/
├── src/
│   ├── app/                  # App Router: páginas SSR/RSC, favicon VC/GTD y Route Handlers /api/v1/*
│   ├── components/           # UI reutilizable, layout, presencia en vivo, cartas HD y estados
│   ├── lib/                  # DB/Drizzle (Supavisor), env, seguridad (OAuth/CSRF/profanity/upload), site-config
│   └── modules/              # 13 dominios modulares (domain / application / infrastructure / presentation)
├── public/
│   ├── packs/                # 6 portadas propias de sobres (5 JPG 3D + radiant-pack.svg)
│   └── collections/          # Portadas propias de Amuletos, Títulos y Especiales GutaCrew
├── supabase/migrations/      # 22 migraciones SQL versionadas (0001–0022)
├── twitch-bot/               # Bot autónomo de chat Twitch (IRC/TLS, iniciar-bot.bat + Dockerfile)
├── scripts/                  # db-migrate.ts, db-seed.ts, smoke-verify.mjs
├── tests/                    # 11 suites unitarias (72 tests Vitest) + E2E Playwright
└── docs/                     # Documentación técnica, URLs y guía de control operativo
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
| `npm run test:unit` | Ejecuta las 11 suites unitarias en Vitest (72 tests) |
| `npm run test:e2e` | Ejecuta la suite end-to-end en Playwright |
| `npm run qa` | Gate completo: `lint` + `typecheck` + `test:unit` + `build` |
| `npm run db:migrate` | Aplica migraciones SQL pendientes (`0001`–`0022`) |
| `npm run db:seed` | Inserta datos base e iniciales (idempotente) |

---

## Documentación Técnica y Control Operativo

- **[Historial de Versiones (Changelog)](./CHANGELOG.md)**
- **[Panel de Control, Todas las URLs y Guía de Operación](./docs/CONTROL_PANEL_Y_URLS.md)** *(empieza por aquí)*
- [Arquitectura](./docs/ARCHITECTURE.md)
- [Base de Datos y Migraciones](./docs/DATABASE.md)
- [Contratos API v1](./docs/API.md)
- [Seguridad y Modelo de Amenazas](./docs/SECURITY.md)
- [Desarrollo y Despliegue](./docs/DEVELOPMENT.md)
- [Guía de Producción, Bot Twitch y OBS Overlay](./docs/DEPLOY_AND_TWITCH_BOT.md)
- [Bot de Twitch Autónomo (`twitch-bot/`)](./twitch-bot/README.md)
- [Roadmap de Fases](./docs/ROADMAP.md)
