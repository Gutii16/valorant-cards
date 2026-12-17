# Modelo de Datos y Migraciones — VALORANT COLLECTION

## Migraciones Versionadas

Todas las migraciones se encuentran en `supabase/migrations/` y son compatibles tanto con **Supabase PostgreSQL** como con **PostgreSQL 16 local** (`docker-compose.yml`):

1. `0001_init_users_auth.sql`: `users`, `user_roles`, `user_sessions`, `user_stats`, `system_settings`.
2. `0002_catalog_cards_collections.sql`: `card_categories`, `rarities`, `collections`, `cards`, `collection_cards`.
3. `0003_packs_inventory_economy.sql`: `wallet_accounts`, `wallet_transactions`, `packs`, `pack_rarity_weights`, `pack_card_pools`, `pack_openings`, `pack_opening_items`, `user_inventory`, `inventory_movements`.
4. `0004_trades_gamification_events.sql`: `trades`, `trade_items`, `achievements`, `user_achievements`, `events`, `event_rewards`, `event_claims`.
5. `0005_twitch_audit_rls.sql`: `twitch_reward_rules`, `twitch_events`, `audit_logs` y endurecimiento RLS en las 29 tablas.
6. `0006_atomic_functions_triggers.sql`: Triggers append-only para ledgers, provisión automática de usuario nuevo y validación exacta de suma `10000` bps en rarezas.

## Invariantes Críticos

- `wallet_accounts.balance >= 0`
- `user_inventory.locked_quantity <= user_inventory.quantity`
- `wallet_transactions`, `inventory_movements`, `pack_openings`, `pack_opening_items` y `audit_logs` bloquean `UPDATE` y `DELETE` mediante trigger.
- `pack_openings` exige `UNIQUE (user_id, idempotency_key)`.
- `twitch_events` exige `UNIQUE (twitch_message_id)`.
