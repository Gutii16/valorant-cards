-- Migration 0021: Community Twitch badges (FOLLOWER/SUBSCRIBER/VIP/MOD/BROADCASTER),
-- maintenance_mode setting, and PACK_SELL wallet transaction type.

-- 1. Add community_badge column on public.users
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS community_badge TEXT NOT NULL DEFAULT 'FOLLOWER';

ALTER TABLE public.users
  DROP CONSTRAINT IF EXISTS chk_users_community_badge;

ALTER TABLE public.users
  ADD CONSTRAINT chk_users_community_badge
  CHECK (community_badge IN ('FOLLOWER', 'SUBSCRIBER', 'VIP', 'MOD', 'BROADCASTER'));

-- Mark channel owner as BROADCASTER if already registered
UPDATE public.users
SET community_badge = 'BROADCASTER'
WHERE LOWER(username) = 'gutaardo16_';

-- 2. Allow PACK_SELL in wallet_transactions.tx_type
ALTER TABLE public.wallet_transactions
  DROP CONSTRAINT IF EXISTS chk_wallet_tx_type_valid;

ALTER TABLE public.wallet_transactions
  ADD CONSTRAINT chk_wallet_tx_type_valid
  CHECK (
    tx_type IN (
      'WELCOME_BONUS',
      'DAILY_BONUS',
      'PACK_PURCHASE',
      'PACK_SELL',
      'DUPLICATE_RECYCLE',
      'ACHIEVEMENT_REWARD',
      'EVENT_REWARD',
      'TWITCH_REWARD',
      'ADMIN_CREDIT',
      'ADMIN_DEBIT'
    )
  );

-- 3. Seed maintenance_mode in system_settings (default disabled)
INSERT INTO public.system_settings (key, value, description)
VALUES (
  'maintenance_mode',
  '{"enabled": false, "message": "Estamos actualizando VALORANT COLLECTION | GUTACREW con nuevas mejoras. ¡Volvemos enseguida!"}'::jsonb,
  'Activa o desactiva el modo mantenimiento global desde el panel /admin'
)
ON CONFLICT (key) DO NOTHING;
