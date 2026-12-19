# Changelog — VALORANT COLLECTION | GUTACREW

Todos los cambios relevantes de **VALORANT COLLECTION | GUTACREW** (`valorantcards.com`) se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico (SemVer)](https://semver.org/lang/es/):

- **MAJOR (`v2.0.0`)**: grandes rediseños o nuevas temporadas/sistemas principales.
- **MINOR (`v1.1.0`)**: nuevas colecciones, cartas Especiales GutaCrew, eventos o funcionalidades nuevas.
- **PATCH (`v1.0.1`)**: correcciones de errores, ajustes de balanceo o mejoras visuales menores.

---

## [Unreleased] — Próximas actualizaciones
- Cartas **Especiales originales de GutaCrew** en la colección reservada `Edición Radiante — Especiales GutaCrew`.
- Anuncio oficial del **Premio Especial por completar el 100% del álbum**.
- Nuevos cosméticos de VALORANT con cada nuevo Acto/Episodio y eventos temporales de la comunidad.

---

## [1.0.0] — 2026-12-18 · Lanzamiento Inicial
Primera versión pública y operativa de **VALORANT COLLECTION | GUTACREW** en `https://valorantcards.com`.

### Añadido
- **Autenticación y Seguridad**: Twitch OAuth 2.0 + PKCE (`S256`), cookies `HttpOnly/Secure/SameSite`, CSRF, rate limiting, filtro de palabrotas en perfiles/notas, RLS activado en las 32 tablas de Supabase y borrado definitivo de cuenta.
- **Catálogo Completo (4.897 cartas HD · 10 colecciones)**: Agentes, Armas, Skins con precio VP oficial, Mapas, Tarjetas de Jugador y Pases de Batalla (Ep. 1 hasta hoy), Grafitis, Amuletos, Rangos, Títulos y Flex.
- **6 Packs Progresivos y Lotes Instantáneos**: Básico, Premium, Especial, Evento, Legendario y Radiante Supremo con probabilidades crecientes según coste en GutoCredits, protección Pity hasta 67%, apertura masiva instantánea de lotes x5/x10 (15–50 cartas de golpe), modo *Solo Highlights*, ordenación por rareza, reciclaje rápido y venta múltiple de packs sin abrir.
- **Economía, Intercambios y Gamificación**: Moneda virtual **GutoCredits** con ledger inmutable, 27 logros de coleccionista, intercambios P2P con escrow, rankings comunitarios y etiquetas de Twitch (`Follower`, `Suscriptor`, `VIP`, `Mod`, `Streamer`).
- **Integración Twitch (`bot_gutacrew`), OBS y Discord**: Comandos `!pack`, `!album`, `!top`, `!ayuda` y `!regalar` (mods/streamer), recompensas por Subs, 500+ Bits y +25 GC cada 30 min viendo el directo, Overlay OBS en tiempo real (`/overlay`) y Webhook de Discord para Legendarias.
- **Panel `/admin` y Contacto**: Gestión completa de cartas/packs/usuarios, botón 1-clic de **Modo Mantenimiento**, entrega masiva de packs a usuarios seleccionados, presencia en vivo (con visitas/clics solo para ADMIN), footer minimalista con redes y página profesional `/contact`.
