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
  - Despliegue productivo en **`https://gutacrew.valorantcards.com`** (Vercel + Supabase Cloud `eu-west-3` + optimización Supavisor `max_pipeline: 1` + HSTS + Vercel Web Analytics).
  - Catálogo ampliado a **4.897 cartas HD** en español (`es-ES`) + vitrina táctica HD 1:1 para Amuletos + portada HD propia de Amuletos + **6 packs con portadas 3D metalizadas** (5 cartas en los 4 primeros, 4 cartas en los 2 top).
  - Pack de bienvenida (`500 GC + 1 pack gratis`), pack gratis de **5 cartas cada 10 min** sincronizado web + `!pack` (con requisito de 30 min viendo el directo), vouchers por 1 Sub (`STANDARD_3`) y cada 5 Subs / 500 Bits (`ELITE_3`), y **God Pack** ultra-raro (`0,05%`).
  - **Protección Pity Legendaria** (soft 10 / hard 15), **reciclaje atómico de duplicados**, **OBS Overlay (`/overlay`)**, **bot autónomo de Twitch (`twitch-bot/`)** y eliminación de perfil (GDPR).
  - Licencia privada (*Todos los derechos reservados © 2026 `@gutaardo16_`*), cumplimiento Riot Games *Legal Jibber Jabber* y enlace único de PayPal voluntario + redes sociales en footer.

---

## TO-DO — Próximas Mejoras

- [ ] **Colección privada de la comunidad (`TOP SECRET`):** diseñar y añadir cartas personalizadas exclusivas de la comunidad GutaCrew.
- [ ] **Canjes por Puntos del Canal de Twitch:** conectar recompensas de Puntos del Canal (Channel Points) para canjear packs, monedas o recompensas automáticamente.
- [ ] **Minijuego "Rasca y Gana":** añadir mecánica interactiva de tarjetas rasca y gana en la web con premios de cartas / GutoCoins / sobres.
- [ ] **Reorganizar economía de puntos (`GutoPoints`, `GutoCoins` y recompensas):** unificar nombres, equivalencias, fuentes de obtención y recompensas para que quede claro y equilibrado.
- [ ] **Alertas de Twitch:** configurar/unificar las alertas en directo (follows, subs, raids, bits, canjes de puntos y eventos del canal).
- [ ] **Revisión legal del uso de la palabra "VALORANT" en colecciones y cartas:** evaluar si conviene mantener referencias descriptivas (*"de VALORANT"*) o ajustarlas a *"inspirado en VALORANT / colección fan no oficial"* en títulos y descripciones de colecciones/cartas.
- [ ] **Rediseño visual de cartas y modal de Lore:** revisar los borradores guardados en `docs/card-redesign-draft/` (anverso, reverso A/B/C, modal con Lore y botón desplegable `Ver metadatos`) y decidir versión definitiva antes de aplicar.

