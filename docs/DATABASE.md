# Modelo de Datos y Migraciones — VALORANT COLLECTION | GUTACREW

## Migraciones Versionadas (`supabase/migrations/`)

Todas las migraciones son idempotentes y compatibles con **Supabase Cloud PostgreSQL** (Transaction Pooler `:6543`) y **PostgreSQL 16 local** (`docker-compose.yml`):

1. `0001_init_users_auth.sql`: `users`, `user_roles`, `user_sessions`, `user_stats`, `system_settings`.
2. `0002_catalog_cards_collections.sql`: `card_categories`, `rarities`, `collections`, `cards`, `collection_cards`.
3. `0003_packs_inventory_economy.sql`: `wallet_accounts`, `wallet_transactions`, `packs`, `pack_rarity_weights`, `pack_card_pools`, `pack_openings`, `pack_opening_items`, `user_inventory`, `inventory_movements`.
4. `0004_trades_gamification_events.sql`: `trades`, `trade_items`, `achievements`, `user_achievements`, `events`, `event_rewards`, `event_claims`.
5. `0005_twitch_audit_rls.sql`: `twitch_reward_rules`, `twitch_events`, `audit_logs` y endurecimiento RLS denegando por defecto acceso directo desde `anon`/`authenticated`.
6. `0006_atomic_functions_triggers.sql`: Triggers append-only para ledgers, provisión automática de usuario nuevo y validación exacta de suma `10000` bps en rarezas.
7. `0007_valorant_real_catalog.sql`: Primera carga del catálogo real en español (`es-ES`).
8. `0008_valorant_mega_catalog_hd.sql`: Expansión completa a **461 cartas HD** en español repartidas en **7 colecciones** (30 agentes, 21 armas, 120 skins, 90 tarjetas de jugador/VERSUS, 80 grafitis, 65 amuletos, 25 mapas, 25 rangos Hierro 1–Radiante y 5 especiales GutaCrew).
9. `0009_vouchers_cooldown_and_cheer.sql`: Tabla `user_pack_vouchers` (con RLS) para sobres gratis de bienvenida, suscripciones (2 a elegir) y 500+ bits; extensión de `pack_openings.source` (`FREE_COOLDOWN`, `WELCOME_VOUCHER`, `TWITCH_VOUCHER`), cooldown compartido de 720s (12 min) y soporte `channel.cheer` / `channel.subscription.gift`.
10. `0010_pity_recycle_overlay_and_delete.sql`: `user_stats.pity_legendary_counter`, tipo `DUPLICATE_RECYCLE` en `wallet_transactions` e `inventory_movements`, índice `idx_pack_openings_opened_at_desc` para el overlay OBS y clave `obs_overlay_token` en `system_settings`.
11. `0011_pack_artwork_urls.sql`: Asignación de las 5 portadas 3D metalizadas propias (`/packs/*.jpg`) a `public.packs.image_url`.
12. `0012_amuletos_cover_hd.sql`: Asignación de la portada HD 16:9 propia (`/collections/amuletos-cover.jpg`) a la colección `amuletos-valorant`.
13. `0013_cooldown_15m.sql`: Ajuste del cooldown compartido del sobre gratis (web + `!pack`) a 900 segundos (15 minutos).
14. `0014_achievements_and_profile_customization.sql`: 27 logros de coleccionista con recompensas de GutoCredits/XP y campos editables de perfil (`favorite_agent`, `favorite_role`, `collector_title`) manteniendo avatar y nickname vinculados a Twitch.
15. `0015_pack_bundles.sql`: Soporte para lotes de sobres con descuento (`BUNDLE_PACK`, `BUNDLE_PURCHASE`, `BUNDLE_VOUCHER`) y clave `discord_webhook_url` para anunciar Legendarias en Discord.
16. `0016_watch_time_and_battle_pass_collection.sql`: Configuración de recompensas de visionado (`watch_time_reward_gc = 25`, `watch_time_interval_minutes = 30`), colección `pases-de-batalla` e importación histórica completa de skins, tarjetas de Pase de Batalla, agentes y mapas desde Ep. 1 hasta hoy.

## Invariantes Críticos

- `wallet_accounts.balance >= 0`
- `user_inventory.locked_quantity <= user_inventory.quantity`
- `wallet_transactions`, `inventory_movements`, `pack_openings`, `pack_opening_items` y `audit_logs` bloquean `UPDATE` y `DELETE` mediante trigger.
- `pack_openings` exige `UNIQUE (user_id, idempotency_key)`.
- `twitch_events` exige `UNIQUE (twitch_message_id)`.
- El reciclaje de duplicados nunca permite reducir `quantity - locked_quantity` por debajo de `1` (la copia del álbum queda siempre protegida).
- El borrado de usuario (`deleteUserProfileAtomically`) libera primero los bloqueos (`locked_quantity`) de las contrapartes en intercambios pendientes y registra `USER_DELETE` en `audit_logs`.
- `site_presence` y `site_metrics` (migración `0019_presence_visits_titles_flex.sql`): contabilizan visitantes activos (ventana de 90s), usuarios conectados con Twitch, visitas acumuladas y clics totales con RLS habilitado.
- Categorías completas del catálogo: `AGENTS`, `WEAPONS`, `WEAPON_SKINS`, `MAPS`, `PLAYER_CARDS`, `SPRAYS`, `GUN_BUDDIES`, `RANKS`, `TITLES`, `FLEX` y `SPECIAL`. Las cartas almacenan en `metadata` su precio oficial (`costVp`, `costKc`) y estado de disponibilidad (`unobtainable`).
- Migraciones `0020`–`0022`: soporte de borrado seguro de usuarios con ledgers inmutables (`app.allow_user_erasure`), reclasificación VP de skins, probabilidades progresivas de los 6 packs, etiquetas comunitarias de Twitch (`users.community_badge`), tipo de movimiento `PACK_SELL`, clave `maintenance_mode` en `system_settings` y nomenclatura unificada `Pack / Packs`.
