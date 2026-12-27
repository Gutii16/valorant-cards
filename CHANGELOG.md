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

## [1.1.0] — 2026-12-27 · Identidad GT, Sobres 3D, Misiones Semanales e Intercambios 2.0

### Añadido
- **Nueva Identidad Visual `GT`**: logo transparente integrado en la barra de navegación, marca de agua global sutil en todas las pestañas, favicon circular (`icon.png`) y reversos de cartas renovados (gris neutro al abrir sobres y coloreados por rareza al inspeccionar en el álbum).
- **6 Portadas 3D de Rangos para Sobres**: renders 3D metálicos unificados para todos los sobres (*Básico Plata*, *División Platino*, *Élite Diamante*, *Ascenso Ascendente*, *Sangre Inmortal* y *Top 1 Radiante*), tanto en la tienda como en la animación de apertura y el overlay de OBS.
- **Sonidos Progresivos y Suspense en Aperturas**: sonido escalonado por rareza (Poco Común, Rara, Épica y Legendaria; Común sin sonido) y retardo de suspense con vibración, aura y onda expansiva para cartas **Épicas** y **Legendarias** tanto en la web como en el overlay de OBS/stream.
- **Overlay OBS Adaptativo**: cuadrícula `3×2` (3 y 3) para sobres de 6 cartas y distribución adaptativa para sobres de 3, 4 y 5 cartas, con sonidos sincronizados y banners de *Pull Épica / Legendaria en Directo*.
- **Misiones Diarias / Semanales + Gran Premio**: 3 misiones diarias + 3 misiones semanales con entrega inmediata de sobres y un **Gran Premio semanal** (`3x Pack División Platino + 250 GC`) al completar las 6 misiones.
- **Centro de Intercambios 2.0**: apertura directa en *Crear Intercambio*, **Match Perfecto** en 1 clic (tus repetidas que le faltan ⇄ sus cartas que te faltan), filtros rápidos por rareza, indicador de equilibrio, etiqueta `¡NUEVA PARA TI!` y contador de ofertas pendientes en la barra de navegación.
- **Avatares con Iniciales Estilizadas y Aviso de Despliegue**: avatares con degradados tácticos e iniciales inteligentes para usuarios sin foto de Twitch, barra de navegación reordenada y banner automático cuando Vercel aplica una nueva actualización.

### Corregido
- Alineación vertical uniforme en la cuadrícula de la tienda de sobres y borde verde esmeralda para *Pack Ascenso GutaCrew*.
- Restricción de `voucher_type` al reclamar misiones con recompensa de pack y sincronización inmediata del inventario de sobres.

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
