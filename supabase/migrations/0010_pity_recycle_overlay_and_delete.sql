-- 0010_pity_recycle_overlay_and_delete.sql
-- Adds legendary pity counter on user_stats, DUPLICATE_RECYCLE ledger/inventory movement types,
-- fast index for OBS overlay polling, and generates the initial secret OBS overlay token.

BEGIN;

-- 1. Pity counter on user_stats (packs opened since last LEGENDARY card)
ALTER TABLE public.user_stats
  ADD COLUMN IF NOT EXISTS pity_legendary_counter INTEGER NOT NULL DEFAULT 0;

ALTER TABLE public.user_stats
  DROP CONSTRAINT IF EXISTS chk_user_stats_pity_non_neg;
ALTER TABLE public.user_stats
  ADD CONSTRAINT chk_user_stats_pity_non_neg CHECK (pity_legendary_counter >= 0);

-- 2. Allow DUPLICATE_RECYCLE in wallet_transactions and inventory_movements
ALTER TABLE public.wallet_transactions
  DROP CONSTRAINT IF EXISTS chk_wallet_tx_type_valid;
ALTER TABLE public.wallet_transactions
  ADD CONSTRAINT chk_wallet_tx_type_valid CHECK (
    tx_type IN (
      'WELCOME_BONUS',
      'DAILY_BONUS',
      'PACK_PURCHASE',
      'DUPLICATE_RECYCLE',
      'ACHIEVEMENT_REWARD',
      'EVENT_REWARD',
      'TWITCH_REWARD',
      'ADMIN_CREDIT',
      'ADMIN_DEBIT'
    )
  );

ALTER TABLE public.inventory_movements
  DROP CONSTRAINT IF EXISTS chk_inventory_mov_type;
ALTER TABLE public.inventory_movements
  ADD CONSTRAINT chk_inventory_mov_type CHECK (
    movement_type IN (
      'PACK_OPEN',
      'DUPLICATE_RECYCLE',
      'TRADE_IN',
      'TRADE_OUT',
      'EVENT_REWARD',
      'ADMIN_GRANT',
      'ADMIN_REVOKE'
    )
  );

-- 3. Fast index for OBS overlay recent pack_openings queries
CREATE INDEX IF NOT EXISTS idx_pack_openings_opened_at_desc
  ON public.pack_openings (opened_at DESC);

-- 4. Seed initial secret OBS overlay token (rotatable from /admin)
INSERT INTO public.system_settings (key, value, description)
VALUES (
  'obs_overlay_token',
  to_jsonb(encode(gen_random_bytes(24), 'hex')),
  'Token secreto para autenticar el Browser Source del Overlay de OBS (/overlay?token=...).'
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
