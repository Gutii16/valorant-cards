# Changelog — VALORANT COLLECTION | GUTACREW

Todos los cambios relevantes de **VALORANT COLLECTION | GUTACREW** (`valorantcards.com`) se documentan en este archivo siguiendo [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/) y [Versionado Semántico (SemVer)](https://semver.org/lang/es/):

- **MAJOR (`v2.0.0`)**: grandes rediseños o nuevas temporadas/sistemas principales.
- **MINOR (`v1.1.0`)**: nuevas colecciones, cartas Especiales GutaCrew, eventos o funcionalidades nuevas.
- **PATCH (`v1.0.1`)**: correcciones de errores, ajustes de balanceo o mejoras visuales menores.

---

## [Unreleased] — Próximas actualizaciones
- Cartas **Especiales originales de GutaCrew** en la colección reservada `Expediente Comunidad (TOP SECRET)`.
- Canjes automáticos mediante **Puntos del Canal de Twitch**.
- Minijuego interactivo **Rasca y Gana**.

---

## [1.5.9] — 2026-12-30 · Visor de Apertura de Sobres Más Grande y Etiqueta «REPETIDA»

### Mejorado
- **Interfaz de apertura de sobres ampliada (`max-w-7xl`)**: las cartas reveladas al abrir un pack se muestran ahora más grandes y nítidas en pantalla.
- **Indicador claro de duplicados**: las cartas que ya posees muestran ahora la etiqueta destacada **`REPETIDA · xN`** en ámbar (frente a **`¡NUEVA!`** en verde).

---

## [1.5.8] — 2026-12-30 · Sonido de Reciclaje de Duplicados

### Añadido
- **Sonido de reciclaje + monedas (`playRecycleSound`)**: al reciclar cartas duplicadas en `/inventory` suena un efecto táctico de reciclaje con tintineo de monedas (respetando el silencio global) y unificado el botón individual a **«Reciclar 1 dup.»**.

---

## [1.5.7] — 2026-12-30 · Requisito Diario de 30 min en Twitch (+50 GC/día) y Títulos del Podio

### Mejorado
- **Bloqueo de 30 min en Twitch con reinicio diario (cada 24h)**: el requisito de 30 minutos viendo el directo para abrir packs en la web ahora se reinicia automáticamente cada día (00:00 `Europe/Madrid`) y otorga **+50 GC de recompensa diaria** al alcanzarlos.
- **Títulos personalizados en el Podio de Temporada**: `#1 👑 LÍDER (Sin Vida Social)`, `#2 🥈 PODIO (Casi, pero no)` y `#3 🥉 PODIO (Por los Pelos)`.

---

## [1.5.6] — 2026-12-30 · Apertura Unificada de Todos los Sobres

### Cambiado
- **Apertura de sobres unificada**: restaurada la apertura rápida estándar en *Paquete Legendario* y *Pack Radiante* para mantener la misma experiencia fluida en todos los sobres (la mecánica de rasgado 3D queda en el backlog para una versión futura más elaborada).

---

## [1.5.5] — 2026-12-30 · Etiquetas de Calidad en Sobres y Rasgado 3D en Pack Radiante

### Mejorado
- **Etiquetas de calidad unificadas en todos los sobres**: todos los packs en `/packs` muestran ahora su etiqueta de calidad limpia sin recortes (*Calidad Normal*, *Calidad Ampliada*, *Calidad Élite*, *Calidad Ascendente*, *Calidad Legendaria* y *Calidad Suprema*).
- **Rasgado 3D IRL también en Pack Radiante (`RADIANT_PACK`)**: activada la animación interactiva de rasgar el sobre con tijeras (`✂️`) tanto para *Sangre Inmortal* (`LEGENDARY_PACK`) como para *Top 1 Radiante* (`RADIANT_PACK`).

---

## [1.5.4] — 2026-12-30 · Rasgado 3D IRL del Paquete Legendario y Balanceo Pack Élite Diamante

### Mejorado
- **Apertura 3D IRL del Paquete Legendario**: el sobre ahora se divide físicamente en dos piezas —la solapa superior se dobla y desprende volando en 3D al deslizar las tijeras (`✂️`), mostrando un haz de luz en la costura y el brillo de las cartas asomando desde el interior.
- **Pack Élite Diamante (`SPECIAL_PACK`)**: ajustada la carta garantizada a **1x Poco Común+ garantizada**.

---

## [1.5.3] — 2026-12-30 · Apertura Interactiva con Rasgado Exclusiva para el Paquete Legendario

### Añadido
- **Apertura interactiva «Rasgar el Sobre» (Paquete Legendario)**: al abrir un *Paquete Legendario*, ahora puedes deslizar las tijeras (`✂️`) de izquierda a derecha sobre el sobre 3D con el ratón o el dedo para rasgarlo antes de revelar las cartas (incluye botón *«Abrir directo →»*).

---

## [1.5.2] — 2026-12-30 · Portada Solo Épicas/Legendarias, Hero Clicable, Podio Oro/Plata/Bronce y Tag Ámbar

### Mejorado
- **Portada 100% Épicas y Legendarias clicables**: tanto las 2 cartas de la cabecera (Hero) como las 4 de *Cartas Destacadas* muestran exclusivamente cartas `EPIC` y `LEGENDARY` aleatorias en cada recarga y permiten abrir el visor 3D (reverso + Lore).
- **Podio de Temporada Oro / Plata / Bronce**: diferenciación visual para **#1 👑 LÍDER** (oro), **#2 🥈 PODIO** (plata) y **#3 🥉 PODIO** (bronce).
- **Etiqueta de versión en el Footer**: restaurado el estilo amarillo/ámbar para el badge dinámico (`v1.5.2`).

---

## [1.5.0] — 2026-12-30 · Versión Dinámica, Home Interactiva con Cartas Aleatorias, Podio Unificado y Logro Secreto del 100%

### Añadido
- **Cartas Destacadas Interactivas y Aleatorias en la Home**: cada vez que recargas la portada se muestran 4 cartas reales distintas del catálogo; al hacer clic en cualquiera se abre el visor completo con giro 3D (reverso), Lore, valor y metadatos.
- **Logro Especial «Leyenda Suprema · 100% del Álbum» (Recompensa Secreta Bloqueada)**: tarjeta destacada dorada en la parte superior de Logros con barra de progreso hacia el 100%, decoración especial extra al superar el 50% y **alerta automática en Discord** cuando cualquier coleccionista (excepto admins) alcanza el **50% del álbum**.
- **Versión dinámica en el Footer (`v1.5.0`)**: sustituida la etiqueta `BETA` por la versión real leída automáticamente desde `package.json`.

### Mejorado
- **Podio de Temporada unificado en la Home**: eliminada la lista duplicada de *Clasificación en Vivo* e integrado el enlace **«Ver Ranking Completo →»** directamente en el Podio de Temporada (Top 3 del mes).
- **Marco de avatar en perfil público**: alineado al formato cuadrado redondeado con degradado e insignia de nivel integrada.

---

## [1.4.1] — 2026-12-30 · Ajustes de Bot (`!entrar` / `!salir`) y Vista Bloqueada

### Mejorado
- **Bot de Twitch**: añadidos atajos directos `!entrar` y `!salir` para sorteos (manteniendo todos los alias bajo `!vc`) y acortado el mensaje de `!vc` / `!vc ayuda` para lectura rápida en el chat.
- **Vista previa de cartas bloqueadas**: el visor muestra el arte atenuado de la carta detrás del candado de *Bloqueada*.

---

## [1.4.0] — 2026-12-30 · Perfil Privado Táctico, Vitrina Personalizable, Packs Reordenados y Aviso de Inactividad

### Añadido
- **Perfil Privado Rediseñado (`/profile`)**: renovado con estética de dossier táctico a juego con el perfil público (fondo de matriz de puntos, halos de color, esquineros tácticos, avatar con insignia de nivel, barras integradas de XP y progreso del álbum, y 6 KPIs diferenciados por color e icono).
- **Vitrina Personalizable de Top 3 Cartas**: nuevo editor interactivo en `/profile` (*«Elegir mis 3 cartas»*) para seleccionar tus 3 cartas favoritas del inventario y lucirlas en orden tanto en tu perfil privado como en tu perfil público (`/profile/[username]`).
- **Recompensa de +50 GC al desbloquear los 30 min en Twitch**: al acumular 30 minutos viendo el directo, además de desbloquear la apertura de packs en la web, recibes automáticamente un bono único de **+50 GC**.
- **Aviso de Intercambios Cancelados por Inactividad**: banner de aviso en `/trades` y etiqueta *«Cancelado por inactividad»* tras 3 días sin respuesta (con devolución automática de cartas).

### Mejorado
- **Vista previa de cartas bloqueadas**: al inspeccionar una carta aún no descubierta, el visor muestra ahora el arte atenuado de la carta con el candado de *Bloqueada* encima (a juego con el álbum).
- **Página `/packs` reordenada**: el **Pack Táctico Básico gratis** pasa a mostrarse arriba del todo como primer elemento interactivo, dejando la barra de Protección de Mala Suerte (Pity) justo debajo.
- **Paginación en Colecciones (`/collection/[id]`)**: las colecciones ahora cargan de **24 en 24 cartas** con controles numerados y filtros en español.

---

## [1.3.0] — 2026-12-30 · Perfil Público Táctico, Álbum 2.0, 45 Logros Paginados y Bot Expandido

### Añadido
- **Perfil Público Rediseñado (`/profile/[username]`)**: nueva estética de dossier táctico con fondo de matriz de puntos, avatar con halo e insignia flotante de nivel (`N{nivel}`), título de coleccionista enmarcado, barra de progreso integrada, **vitrina visual Top 3 de cartas** con arte real en marco táctico, 6 KPIs diferenciados por color e icono y tarjetas de logros renovadas.
- **18 Nuevos Logros y Paginación (45 logros totales)**: ampliado el repertorio en Supabase (hitos de 750–2.500 cartas, 50–250 legendarias, 10–1.000 packs, niveles 5–50, colecciones Flex/Títulos y 6 colecciones) y organizada la vista en páginas de 9 logros (cuadrícula 3×3) con contador.
- **Álbum (`/album`) con Buscador y Filtros Reorganizados**: buscador más amplio con botón de limpiar (`X`), selector de categorías en español, píldoras rápidas de rareza con su color a un clic junto a los filtros de estado y botón «Limpiar filtros».
- **Bot de Twitch (`!web`, `!hub` y `!cards`)**: nuevos comandos directos en el chat apuntando a `https://gutacrew.com` y `https://cards.gutacrew.com`.
- **Vista Previa Admin del Bloqueo de 30 min en `/packs`**: barra informativa para administradores con botón *«Ver como viewer bloqueado»* para previsualizar el banner morado de 30 min y el estado bloqueado de los packs.
- **Enlace a `gutacrew.com` en Mantenimiento**: botón directo a `https://gutacrew.com` en la pantalla de mantenimiento / cierre de sesión.

### Mejorado
- **Fechas y Pases Exactos en Cartas**: enriquecidas 571 cartas en Supabase con el nombre exacto de su Pase de Batalla, Pase de Evento o Contrato de Agente y su fecha de salida (`DD/MM/YYYY`), ocultando textos genéricos redundantes en el visor.
- **Seguridad y Cumplimiento Legal**: habilitado RLS en `user_daily_mission_claims` (0 errores / 0 avisos en Supabase Security Advisor) y añadida la cláusula oficial de marcas de Riot Games en el footer.

---

## [1.2.0] — 2026-12-29 · Rediseño Táctico de Cartas, Portadas Oficiales y Overlays Sin Spoilers

### Añadido
- **Rediseño Táctico de Cartas**: marco biselado con esquineros por rareza, estrellas (`★`–`★★★★★`), fondo de matriz de puntos, reverso Mezcla B + C, bloque *Archivo de Lore · VALORANT* y desplegable *Ver metadatos técnicos*.
- **9 Portadas de Colecciones Oficiales + `TOP SECRET`**: cuadrícula 3×3 con assets oficiales de VALORANT, barras de progreso alineadas y tarjeta bloqueada de la comunidad.
- **Overlays OBS Sin Spoilers & Discord Semanal**: animaciones en todas las rarezas, reverso táctico unificado, notificación semanal automática del ranking en Discord (domingos 20:00) y pool rotativo de 15 misiones diarias/semanales con precarga SSR.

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
