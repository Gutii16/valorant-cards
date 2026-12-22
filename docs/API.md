# Referencia de API v1 — GUTACREW CARDS | VALORANT FAN COLLECTION

Todas las rutas REST están bajo `/api/v1` y responden en formato JSON estandarizado:

- **Éxito**: `{ "data": <payload>, "meta": { "requestId": "<uuid>", "pagination"?: { "page", "pageSize", "total", "totalPages" } } }`
- **Error**: `{ "error": { "code": "<ERROR_CODE>", "message": "...", "details"?: {}, "requestId": "<uuid>" } }`

## Reglas Transversales

- **Sesiones**: Cookie `HttpOnly; SameSite=Lax` (`Secure` en producción).
- **Anti-CSRF**: Todas las mutaciones autenticadas (`POST`, `PATCH`, `PUT`, `DELETE`) validan `Origin` / `Referer` / `Sec-Fetch-Site`.
- **Idempotencia**: Los endpoints marcados con `(Idempotency-Key)` requieren la cabecera HTTP `Idempotency-Key` (8–128 caracteres, recomendado UUID v4).

---

## Salud del Servicio

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/health` | Pública | Estado de la aplicación y metadatos de comunidad. |

## Autenticación y Sesiones

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/auth/twitch` | Pública | Inicia Twitch OAuth 2.0 Authorization Code + PKCE (`S256`) y `state` firmado. |
| `GET` | `/api/v1/auth/twitch/callback` | Pública | Valida `state`, intercambia `code`, identifica por `twitch_id`, provisiona bono de bienvenida (`500 GC + 1 sobre gratis`) si es nuevo y crea sesión en BD. |
| `POST` | `/api/v1/auth/logout` | `USER` | Revoca la sesión actual y limpia la cookie. |
| `POST` | `/api/v1/auth/logout-all` | `USER` | Revoca todas las sesiones activas del usuario. |
| `GET` | `/api/v1/auth/me` | `USER` | Usuario actual, roles, saldo GutoCredits y estadísticas. |
| `GET` | `/api/v1/auth/sessions` | `USER` | Lista sesiones activas del usuario autenticado. |
| `DELETE` | `/api/v1/auth/sessions/[id]` | `USER` | Revoca una sesión propia por ID (anti-IDOR). |

## Usuarios y Perfiles

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `PATCH` | `/api/v1/users/me/preferences` | `USER` | Actualiza `isProfilePublic`, `bio`, `favoriteAgent`, `favoriteRole` y `collectorTitle` (avatar y nickname siempre sincronizados con Twitch). |
| `DELETE` | `/api/v1/users/me` | `USER` | Eliminación definitiva de cuenta propia y datos asociados (GDPR; bloqueada para `ADMIN` para evitar auto-lockout). |
| `GET` | `/api/v1/profiles/[username]` | Pública* | Perfil público y estadísticas (`403` si es privado y no es dueño ni `ADMIN`). |

## Catálogo, Colecciones y Álbum

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/cards` | Pública | Catálogo paginado (`category`, `rarity`, `collection`, `q`, `sort`, `order`, `page`, `pageSize`). |
| `GET` | `/api/v1/cards/[id]` | Pública | Detalle de carta y colecciones a las que pertenece. |
| `GET` | `/api/v1/collections` | Pública* | Las 7 colecciones activas (+ progreso si hay sesión). |
| `GET` | `/api/v1/collections/[id]` | Pública* | Detalle de colección por UUID o `slug` con slots ordenados. |
| `GET` | `/api/v1/album` | `USER` | Álbum personal con filtros, búsqueda, ordenación, paginación, siluetas y duplicados. |

## Sobres, Vouchers, Pity, Inventario y Economía

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/packs` | Pública | Packs activos con probabilidades calculadas en servidor. |
| `GET` | `/api/v1/packs/sync` | `USER` | Sincroniza en tiempo real (polling cada 12 s) cooldown gratis, saldo GC, vouchers pendientes y tiempo de visionado entre web y `!pack`. |
| `POST` | `/api/v1/packs/[id]/open` | `USER` | **(Idempotency-Key)** Apertura atómica con RNG criptográfico, sesgo natural de duplicados, God Pack (`0,05%`), protección Pity (soft 10 / hard 15), guardia de mantenimiento y 30 min de directo. |
| `POST` | `/api/v1/packs/[id]/buy-bundle` | `USER` | **(Idempotency-Key)** Compra atómica de lote con descuento (`x5 -10%` o `x10 -20%`) acreditando packs listos para abrir. |
| `POST` | `/api/v1/packs/free-claim` | `USER` | **(Idempotency-Key)** Reclamo del pack gratis de **5 cartas cada 10 min** (cooldown compartido con `!pack`, exige 30 min de visionado en directo). |
| `POST` | `/api/v1/packs/vouchers/[id]/redeem` | `USER` | **(Idempotency-Key)** Canjea un voucher pendiente (bienvenida, suscripción `STANDARD_3`, 5 Subs / 500 Bits `ELITE_3` o regalo admin) a coste `0 GC`. |
| `GET` | `/api/v1/packs/openings` | `USER` | Historial paginado de packs abiertos. |
| `GET` | `/api/v1/inventory` | `USER` | Cartas poseídas, duplicados y copias reservadas (solo lectura). |
| `POST` | `/api/v1/inventory/recycle` | `USER` | **(Idempotency-Key)** Recicla **solo duplicados** por GutoCredits (`5/12/25/60/150 GC`) protegiendo la copia del álbum y bloqueos de trades. |
| `GET` | `/api/v1/inventory/history` | `USER` | Historial append-only `inventory_movements`. |
| `GET` | `/api/v1/wallet` | `USER` | Saldo GutoCredits, acumulados y disponibilidad de bono diario. |
| `GET` | `/api/v1/wallet/transactions` | `USER` | Ledger contable paginado `wallet_transactions`. |
| `POST` | `/api/v1/wallet/daily-claim` | `USER` | **(Idempotency-Key)** Reclamo diario de GutoCredits (cooldown 24h en servidor). |

## Intercambios, Rankings, Logros y Eventos

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/trades` | `USER` | Lista ofertas recibidas, enviadas e historial (expira vencidas automáticamente). |
| `GET` | `/api/v1/trades/partners` | `USER` | Lista coleccionistas activos disponibles para proponer un intercambio visual. |
| `GET` | `/api/v1/trades/partners/[username]/cards` | `USER` | Lista cartas intercambiables de otro usuario marcando con `✨ TE FALTA` las que no tienes en tu álbum. |
| `POST` | `/api/v1/trades` | `USER` | Crea propuesta `PENDING` (cualquier carta poseída, duplicada o no) y bloquea cartas ofrecidas (`locked_quantity`). |
| `POST` | `/api/v1/trades/[id]/accept` | `USER` | Swap atómico anti-deadlock (solo destinatario). |
| `POST` | `/api/v1/trades/[id]/reject` | `USER` | Rechaza oferta y libera escrow (solo destinatario). |
| `POST` | `/api/v1/trades/[id]/cancel` | `USER` | Cancela oferta y libera escrow (solo creador). |
| `GET` | `/api/v1/leaderboard` | Pública | 5 clasificaciones (`unique_cards`, `completion_pct`, `legendaries`, `completed_collections`, `level`). |
| `GET` | `/api/v1/achievements` | `USER` | Catálogo de los 27 logros y progreso en vivo del usuario. |
| `POST` | `/api/v1/achievements/sync` | `USER` | Comprueba y desbloquea idempotentemente logros pendientes acreditando sus GutoCredits y XP. |
| `GET` | `/api/v1/events` | Pública* | Eventos temporales (`UPCOMING`, `LIVE`, `ENDED`) y recompensas. |
| `POST` | `/api/v1/events/[id]/claim` | `USER` | **(Idempotency-Key)** Reclamo atómico de recompensa de evento. |

## Bot de Twitch (`Authorization: Bearer <TWITCH_BOT_API_KEY>`)

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `POST` | `/api/v1/bot/packs/open` | `Bot Bearer` | **(Idempotency-Key)** Ejecuta `!pack` (gratis de **5 cartas cada 10 min** o de pago con GutoCredits) y devuelve `chatMessage` formateado. |
| `GET` | `/api/v1/bot/alerts/web-pulls` | `Bot Bearer` | Feed consultado cada 5 s por el bot mientras el canal está LIVE para anunciar en el chat las aperturas realizadas desde la web. |
| `GET` | `/api/v1/bot/users/[twitchId]/summary` | `Bot Bearer` | Respuesta para `!album` / `!saldo` con cartas únicas, porcentaje, saldo GC y Pity (`X/15`). |
| `GET` | `/api/v1/bot/leaderboard` | `Bot Bearer` | Respuesta para `!top` con el Top 5 del canal. |
| `POST` | `/api/v1/bot/rewards/twitch-event` | `Bot Bearer` | **(Idempotency-Key)** Entrega vouchers automáticos: 1 Sub/Resub = **1 pack `STANDARD_3`**; cada 5 Subs regaladas o 500 Bits = **2 packs `ELITE_3`** (escalable hasta 20). |
| `POST` | `/api/v1/bot/rewards/watch-time` | `Bot Bearer` | Verifica vía Twitch Helix que el canal está LIVE, suma `watch_time_minutes` cada 5 min (requisito de 30 min para abrir packs) y entrega `+25 GC` cada 30 min. |

## OBS Overlay y Twitch EventSub

| Método | Ruta | Auth | Descripción |
|---|---|---|---|
| `GET` | `/api/v1/overlay/events` | Query `token` | Feed en tiempo real de aperturas **Épicas** y **Legendarias** para la fuente de navegador `/overlay` en OBS (validado con `timingSafeEqual` contra `obs_overlay_token`). |
| `POST` | `/api/v1/webhooks/twitch/eventsub` | HMAC-SHA256 | Verifica firma sobre raw body, timestamp <= 10 min, deduplica `Twitch-Eventsub-Message-Id`. Modo `DRY_RUN` hasta activar live switch. |

## Administración (`/api/v1/admin/*` — Solo rol `ADMIN`)

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/api/v1/admin/dashboard` | KPIs, tablas operativas, configuración (incl. token OBS y redes/PayPal) y `audit_logs`. |
| `PATCH` | `/api/v1/admin/users` | Suspender/reactivar cuentas o gestionar rol `ADMIN` (anti self-lockout). |
| `DELETE` | `/api/v1/admin/users/[id]` | Eliminación completa y atómica de un perfil de usuario con liberación de escrow y auditoría. |
| `POST` | `/api/v1/admin/cards` | Crea carta y opcionalmente la asigna a una colección. |
| `PATCH` / `DELETE` | `/api/v1/admin/cards/[id]` | Edita, activa/desactiva o elimina lógicamente (`deleted_at`). |
| `POST` | `/api/v1/admin/categories` | Crea nueva categoría. |
| `POST` | `/api/v1/admin/collections` | Crea nueva colección. |
| `PUT` | `/api/v1/admin/rarities/weights` | Actualiza probabilidades globales exigiendo suma exacta `10000` bps. |
| `POST` | `/api/v1/admin/packs` | Crea sobre y pool asociado. |
| `POST` | `/api/v1/admin/uploads/image` | Sube imagen a Supabase Storage tras validar magic bytes (PNG/JPEG/WebP <= 4 MB). |
| `POST` | `/api/v1/admin/economy/adjust` | Crédito/débito contable de GutoCredits con motivo obligatorio. |
| `POST` | `/api/v1/admin/rewards/grant` | Entrega manual de cartas con motivo obligatorio. |
| `POST` | `/api/v1/admin/events` | Crea evento temporal y recompensa asociada. |
| `POST` | `/api/v1/admin/achievements` | Crea logro configurable. |
| `GET` / `POST` / `PATCH` | `/api/v1/admin/twitch/rules` | Consulta, crea y activa/desactiva reglas EventSub. |
| `PUT` | `/api/v1/admin/settings` | Actualiza claves en `system_settings` (redes, PayPal, cooldown, rotación de `obs_overlay_token`, etc.) e invalida caché local. |
| `POST` | `/api/v1/presence/heartbeat` | Registra presencia en vivo (sesión anónima o usuario logado con Twitch), incrementa `total_page_views` y `total_clicks` en `site_metrics`, y devuelve estadísticas en tiempo real (`onlineTotal`, `onlineTwitchCount`; `totalPageViews`/`totalClicks` solo para `ADMIN`). |
| `POST` | `/api/v1/admin/packs/grant` | *(Solo ADMIN)* Entrega `1–50` packs gratis (de tipo específico o `ANY` a elegir) a uno o varios usuarios seleccionados y registra `PACK_GRANT` en `audit_logs`. |
| `POST` | `/api/v1/admin/maintenance` | *(Solo ADMIN)* Activa o desactiva el modo mantenimiento global (`maintenance_mode` en `system_settings`) y registra `MAINTENANCE_TOGGLE` en `audit_logs`. |
| `POST` | `/api/v1/packs/vouchers/[id]/sell` | Vende 1 pack sin abrir del usuario por el 60% de su coste en GutoCredits (`txType: PACK_SELL`). |
| `POST` | `/api/v1/packs/vouchers/sell-bulk` | Vende de golpe `1–50` packs sin abrir del usuario en una sola transacción atómica (`txType: PACK_SELL`). |
| `POST` | `/api/v1/packs/vouchers/redeem-bulk` | Abre de golpe hasta `20` packs apilados del mismo tipo en una sola transacción atómica con progresión Pity. |
| `POST` | `/api/v1/bot/packs/grant` | *(Bot Twitch `TWITCH_BOT_API_KEY`)* Entrega `1–20` packs desde el chat (`!regalar @usuario <cantidad> [pack]`) a un usuario registrado. |
