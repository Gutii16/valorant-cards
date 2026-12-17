# VALORANT COLLECTION — GutaCrew Edition

Plataforma web full-stack de álbum digital de cartas coleccionables tácticas orientada a la comunidad **GutaCrew** en Twitch.

> **Aviso legal**: Proyecto comunitario no oficial, no afiliado, patrocinado ni respaldado por Riot Games, Inc. ni Twitch Interactive, Inc. Economía 100% virtual (**Gutocoins**) sin dinero real, pagos, apuestas ni compraventa. Todos los recursos iniciales son placeholders originales reemplazables desde `/admin`.

## Funcionalidades Completas

- **Autenticación Twitch OAuth 2.0 + PKCE**: Identificación canónica por `twitch_id`, sesiones opacas en BD con cookies `HttpOnly/Secure/SameSite`, gestión/revocación de sesiones y RBAC server-side (`USER` / `ADMIN`).
- **Catálogo y Álbum Interactivo (`/collection`, `/collection/[id]`, `/album`)**: 9 categorías, 5 rarezas configurables en puntos básicos (`10000` bps = `100%`), siluetas para cartas no descubiertas, filtros, búsqueda, ordenación, paginación y modal con volteo anverso/reverso.
- **Sobres, RNG Criptográfico e Inventario (`/packs`, `/inventory`)**: 5 tipos de sobres con probabilidades desde servidor, aperturas atómicas e idempotentes con `node:crypto.randomInt`, animaciones Framer Motion + efecto especial para Legendarias, ledger contable inmutable de Gutocoins, bono diario e historial de adquisiciones.
- **Intercambios P2P y Gamificación (`/trades`, `/leaderboard`, `/events`, `/profile`)**: Escrow (`locked_quantity`) anti-deadlock, estados `PENDING/ACCEPTED/REJECTED/CANCELLED/EXPIRED`, 5 rankings comunitarios, motor automático de logros y eventos temporales con recompensas.
- **Panel de Administración (`/admin`)**: Dashboard KPIs, CRUD + soft delete de cartas, subida segura de imágenes a Supabase Storage (validación de magic bytes), editor de probabilidades (100% exacto), sobres, ajustes económicos y entregas con motivo obligatorio, configuración global y `audit_logs` inmutables.
- **Twitch EventSub (`/api/v1/webhooks/twitch/eventsub`)**: Verificación HMAC-SHA256, ventana anti-replay (10 min), deduplicación por `Twitch-Eventsub-Message-Id`, reglas configurables y salvaguarda `DRY_RUN` hasta configurar credenciales y suscripciones.

## Inicio Rápido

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
| `npm run test:unit` | Ejecuta las 8 suites unitarias en Vitest |
| `npm run test:e2e` | Ejecuta la suite end-to-end en Playwright |
| `npm run qa` | Ejecuta `lint` + `typecheck` + `test:unit` + `build` |
| `npm run db:migrate` | Aplica migraciones SQL pendientes en PostgreSQL/Supabase |
| `npm run db:seed` | Inserta el catálogo y configuración inicial (idempotente) |

## Documentación Técnica

- [Arquitectura](./docs/ARCHITECTURE.md)
- [Base de Datos](./docs/DATABASE.md)
- [Contratos API v1](./docs/API.md)
- [Seguridad y Modelo de Amenazas](./docs/SECURITY.md)
- [Desarrollo y Despliegue](./docs/DEVELOPMENT.md)
- [Roadmap de Fases](./docs/ROADMAP.md)
