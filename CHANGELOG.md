# Changelog — GUTACREW CARDS

Historial de versiones de **GUTACREW CARDS** (`https://cards.gutacrew.com`) numerado de forma secuencial desde `v0.0.0`:

---

## [0.1.7] — 2026-12-31 · Muro de Pioneros en el Ranking (Tributo a ivooonnne)
- Añadida una placa conmemorativa dorada «Muro de Pioneros · Memoria GutaCrew» al final de `/leaderboard` en honor a `ivooonnne` con enlace directo a `https://www.twitch.tv/ivooonnne`.

## [0.1.6] — 2026-12-30 · Papelera de Reciclaje de Perfiles (Decisión Final del Admin)
- El borrado de perfil por parte del usuario ahora deshabilita la cuenta y la envía a la **papelera de revisión del administrador** conservando intactas todas sus cartas, saldo y logros.
- En `/admin` se muestra la etiqueta **`🗑️ En papelera`** junto al botón **«Restaurar perfil»** (1 clic) y el botón **«Eliminar»** definitivo, dejando la última palabra exclusivamente al administrador.

## [0.1.5] — 2026-12-30 · Interfaz de Apertura Ampliada, Etiqueta «REPETIDA» y Botón «Reciclar»
- Ampliada la interfaz de apertura de sobres (`max-w-7xl`) y añadida la etiqueta **`REPETIDA · xN`** en ámbar para cartas duplicadas.
- Unificado el botón de reciclaje rápido en `/inventory` a **«Reciclar Comunes–Raras (X → +Y GC)»**.

## [0.1.4] — 2026-12-30 · Sonido de Reciclaje de Duplicados
- Añadido efecto de sonido táctico de reciclaje + monedas (`playRecycleSound`) al reciclar duplicados en `/inventory`.

## [0.1.3] — 2026-12-30 · Requisito Diario de 30 min en Twitch (+50 GC/día) y Títulos del Podio
- El requisito de 30 min en Twitch para abrir packs en la web se reinicia automáticamente cada 24h (00:00 `Europe/Madrid`) y otorga **+50 GC/día** al completarlo.
- Títulos personalizados en el Podio de Temporada: `#1 👑 LÍDER (Sin Vida Social)`, `#2 🥈 PODIO (Casi, pero no)` y `#3 🥉 PODIO (Por los Pelos)`.

## [0.1.2] — 2026-12-30 · Apertura Unificada de Todos los Sobres
- Restaurada la apertura rápida estándar en todos los sobres (rasgado 3D IRL movido al backlog para una versión futura).

## [0.1.1] — 2026-12-30 · Etiquetas de Calidad en Sobres
- Unificadas las etiquetas de calidad en los 6 sobres (*Normal, Ampliada, Élite, Ascendente, Legendaria, Suprema*).

## [0.1.0] — 2026-12-30 · Balanceo Pack Élite Diamante
- Ajustada la carta garantizada de *Pack Élite Diamante* (`SPECIAL_PACK`) a **1x Poco Común+ garantizada**.

## [0.0.9] — 2026-12-30 · Pruebas de Apertura Interactiva
- Primera iteración de apertura interactiva para sobres de gama alta.

## [0.0.8] — 2026-12-30 · Portada Solo Épicas/Legendarias, Hero Clicable y Podio Oro/Plata/Bronce
- Las 6 cartas aleatorias de la portada (2 Hero + 4 Destacadas) son exclusivamente **Épicas o Legendarias** clicables con visor 3D.
- Podio de Temporada diferenciado en **Oro / Plata / Bronce** y etiqueta de versión dinámica en ámbar.

## [0.0.7] — 2026-12-30 · Versión Dinámica, Home Interactiva y Logro Secreto del 100%
- Versión dinámica en el footer leída automáticamente desde `package.json`.
- Podio de Temporada unificado con enlace directo al ranking completo.
- Logro especial **«Leyenda Suprema · 100% del Álbum»** (Recompensa Secreta Bloqueada) con decoración dorada y **alerta automática en Discord** al superar el 50% (excluyendo admins).

## [0.0.6] — 2026-12-30 · Atajos del Bot (`!entrar` / `!salir`) y Vista Bloqueada
- Añadidos atajos directos `!entrar` y `!salir` en el bot de Twitch y acortado `!vc ayuda`.
- Vista previa atenuada del arte detrás del candado en cartas bloqueadas.

## [0.0.5] — 2026-12-30 · Perfil Privado Táctico, Vitrina Personalizable y Packs Reordenados
- Rediseño del perfil privado (`/profile`) a juego con el perfil público y editor interactivo **«Elegir mis 3 cartas»** para la vitrina.
- Página `/packs` reordenada con el sobre gratis arriba del todo y aviso de intercambios cancelados por inactividad tras 3 días.

## [0.0.4] — 2026-12-30 · Perfil Público Táctico, Álbum 2.0, 45 Logros Paginados y Bot Expandido
- Rediseño del perfil público (`/profile/[username]`), 18 nuevos logros paginados (3×3), buscador/filtros en español en `/album` y comandos `!web` / `!hub` / `!cards`.
- Enriquecidas 571 cartas con Pase de Batalla / Evento / Contrato y fecha de salida, y habilitado RLS en `user_daily_mission_claims`.

## [0.0.3] — 2026-12-29 · Rediseño Táctico de Cartas, Portadas Oficiales y Overlays Sin Spoilers
- Marco biselado con esquineros por rareza, estrellas, fondo de matriz de puntos, reverso Mezcla B + C, bloque de Lore y metadatos desplegables.
- 9 portadas oficiales en 3×3 + `TOP SECRET`, ranking semanal automático en Discord y overlays OBS sin spoilers.

## [0.0.2] — 2026-12-27 · Identidad GT, Sobres 3D, Misiones Semanales e Intercambios 2.0
- Logo GT, 6 portadas 3D de sobres, sonidos progresivos, misiones diarias/semanales e intercambios con Match Perfecto.

## [0.0.1] — 2026-12-18 · Lanzamiento Público Inicial
- Twitch OAuth 2.0, catálogo completo de cartas, 6 packs progresivos con Pity, economía GutoCredits, bot de Twitch y panel `/admin`.

## [0.0.0] — 2026-12-17 · Base Inicial del Proyecto
- Primer commit de **GUTACREW CARDS**.
