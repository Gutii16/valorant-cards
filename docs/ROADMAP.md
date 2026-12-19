# Roadmap de Implementación — Completado

- [x] **Fase 0**: Análisis funcional, arquitectura, modelo de datos, contratos API, seguridad y revisión de riesgos.
- [x] **Fase 1**: Fundación (Next.js App Router, TypeScript strict, Tailwind, componentes base, PostgreSQL/Supabase, migraciones SQL 0001–0006, seed, layout táctico y documentación base).
- [x] **Fase 2**: Autenticación Twitch OAuth 2.0 + PKCE, sesiones seguras, RBAC, perfiles privados/públicos y protección de rutas.
- [x] **Fase 3**: Catálogo completo, categorías, rarezas, colecciones y `/album` interactivo.
- [x] **Fase 4**: Motor de sobres criptográfico atómico, inventario, economía GutoCredits y animaciones de apertura.
- [x] **Fase 5**: Intercambios P2P atómicos, logros, rankings (`/leaderboard`) y eventos temporales (`/events`).
- [x] **Fase 6**: Panel de administración `/admin`, subida segura de imágenes a Supabase Storage y auditoría.
- [x] **Fase 7**: Integración Twitch EventSub (HMAC-SHA256, anti-replay, deduplicación y reglas configurables).
- [x] **Fase 8**: QA completo (Vitest + Playwright E2E + smoke check), auditoría de seguridad, `Dockerfile` multi-stage y documentación inicial.
- [x] **Fase 9 (Producción & Comunidad GutaCrew)**:
  - Despliegue productivo en **`https://valorantcards.com`** (Vercel + Supabase Cloud `eu-west-3` + optimización Supavisor `max_pipeline: 1` + Vercel Web Analytics).
  - Catálogo ampliado a **461 cartas HD** en español (`es-ES`) en 7 colecciones + vitrina táctica HD 1:1 para Amuletos + portada HD propia de Amuletos + **5 portadas 3D metalizadas** propias para sobres.
  - Pack de bienvenida (`500 GC + 1 sobre gratis`), sobre gratis de 3 cartas cada 15 min sincronizado web + `!pack`, vouchers por Suscripción (2 sobres a elegir) y 500+ Bits (1 Sobre Especial).
  - **Protección Pity Legendaria** (soft 10 / hard 15), **reciclaje atómico de duplicados**, **OBS Overlay (`/overlay`)**, **bot autónomo de Twitch (`twitch-bot/`)** y eliminación de perfil (GDPR).
  - Licencia privada (*Todos los derechos reservados © 2026 `@gutaardo16_`*), cumplimiento Riot Games *Legal Jibber Jabber* y enlace único de PayPal voluntario + redes sociales en footer.
