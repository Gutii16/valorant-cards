-- 0009_vouchers_cooldown_and_cheer.sql
-- Adds pack vouchers (Welcome free pack, Twitch Sub 2x choice packs, Twitch 500+ Bits special pack),
-- shared 12-minute free pack cooldown indexing (Web + !pack), and channel.cheer EventSub support.

BEGIN;

-- 1. Create user_pack_vouchers table for atomic, idempotent free & choice pack rewards
CREATE TABLE IF NOT EXISTS public.user_pack_vouchers (
  id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  voucher_type        TEXT NOT NULL,
  label               TEXT NOT NULL,
  allowed_pack_codes  TEXT[] NOT NULL,
  source              TEXT NOT NULL,
  idempotency_key     TEXT NOT NULL UNIQUE,
  redeemed_opening_id UUID REFERENCES public.pack_openings(id) ON DELETE SET NULL,
  redeemed_at         TIMESTAMPTZ,
  expires_at          TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_user_pack_vouchers_type CHECK (
    voucher_type IN ('WELCOME_BASIC', 'TWITCH_SUB_CHOICE', 'TWITCH_BITS_SPECIAL', 'ADMIN_GIFT')
  ),
  CONSTRAINT chk_user_pack_vouchers_source CHECK (
    source IN ('WELCOME', 'TWITCH_SUB', 'TWITCH_BITS', 'ADMIN', 'EVENT')
  ),
  CONSTRAINT chk_user_pack_vouchers_allowed_non_empty CHECK (
    array_length(allowed_pack_codes, 1) >= 1
  )
);

CREATE INDEX IF NOT EXISTS idx_user_pack_vouchers_pending
  ON public.user_pack_vouchers (user_id, created_at DESC)
  WHERE redeemed_at IS NULL;

ALTER TABLE public.user_pack_vouchers ENABLE ROW LEVEL SECURITY;

-- 2. Expand pack_openings.source to track FREE_COOLDOWN (shared 12m Web + !pack), WELCOME_VOUCHER, and TWITCH_VOUCHER
ALTER TABLE public.pack_openings DROP CONSTRAINT IF EXISTS chk_pack_openings_source;
ALTER TABLE public.pack_openings
  ADD CONSTRAINT chk_pack_openings_source CHECK (
    source IN (
      'PURCHASE',
      'FREE_COOLDOWN',
      'WELCOME_VOUCHER',
      'TWITCH_VOUCHER',
      'EVENT_REWARD',
      'ADMIN_GRANT',
      'TWITCH_REWARD'
    )
  );

CREATE INDEX IF NOT EXISTS idx_pack_openings_user_free_cooldown
  ON public.pack_openings (user_id, opened_at DESC)
  WHERE source = 'FREE_COOLDOWN';

-- 3. Expand twitch_reward_rules to support channel.cheer (500 bits), channel.subscription.gift, and PACK_VOUCHER rewards
ALTER TABLE public.twitch_reward_rules DROP CONSTRAINT IF EXISTS chk_twitch_rules_event_type;
ALTER TABLE public.twitch_reward_rules
  ADD CONSTRAINT chk_twitch_rules_event_type CHECK (
    event_type IN (
      'channel.follow',
      'channel.subscribe',
      'channel.subscription.message',
      'channel.subscription.gift',
      'channel.cheer',
      'channel.raid'
    )
  );

ALTER TABLE public.twitch_reward_rules DROP CONSTRAINT IF EXISTS chk_twitch_rules_reward_type;
ALTER TABLE public.twitch_reward_rules
  ADD CONSTRAINT chk_twitch_rules_reward_type CHECK (
    reward_type IN ('GUTOCOINS', 'PACK', 'PACK_VOUCHER', 'CARD')
  );

-- 4. Configure default 12-minute free pack cooldown setting (720 seconds)
INSERT INTO public.system_settings (key, value, description)
VALUES (
  'free_pack_cooldown_seconds',
  '720'::jsonb,
  'Tiempo de espera compartido (en segundos) entre sobres gratis de 3 cartas en Web y !pack de Twitch (por defecto 720s = 12 min).'
)
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description;

-- 5. Refine pack descriptions so every tier's quality & perks are crystal clear to viewers
UPDATE public.packs
SET description = 'Sobre estándar de 3 cartas coleccionables de VALORANT. ¡Gratis cada 12 minutos en la web o con !pack en Twitch, o 100 GC extra!'
WHERE code = 'BASIC_PACK';

UPDATE public.packs
SET description = 'Sobre ampliado de 5 cartas coleccionables de VALORANT. Ideal para acelerar tu álbum principal.'
WHERE code = 'PREMIUM_PACK';

UPDATE public.packs
SET description = 'Sobre de calidad superior (por encima de normal y por debajo de legendaria): 5 cartas con 1 carta Rara o superior garantizada. También gratis al lanzar 500+ Bits en Twitch.'
WHERE code = 'SPECIAL_PACK';

UPDATE public.packs
SET description = 'Sobre de máxima calidad con probabilidades mejoradas de Épicas y Legendarias + 1 carta garantizada de alta rareza.'
WHERE code = 'LEGENDARY_PACK';

UPDATE public.packs
SET description = 'Sobre conmemorativo de la comunidad GutaCrew (@gutaardo16_) con acceso a las cartas especiales de evento.'
WHERE code = 'EVENT_PACK';

-- 6. Seed default Twitch Sub (2 choice packs) & 500 Bits (1 Special Pack) EventSub rules
INSERT INTO public.twitch_reward_rules (event_type, name, is_enabled, conditions, reward_type, reward_config, cooldown_seconds)
SELECT
  'channel.subscribe',
  'Suscripción Twitch → 2 Sobres Gratis a Elegir',
  TRUE,
  '{"minTier": 1000}'::jsonb,
  'PACK_VOUCHER',
  '{"voucherType":"TWITCH_SUB_CHOICE","count":2,"label":"Recompensa Suscripción Twitch (Sobre a Elegir)","allowedPackCodes":["BASIC_PACK","PREMIUM_PACK","SPECIAL_PACK","LEGENDARY_PACK"]}'::jsonb,
  0
WHERE NOT EXISTS (
  SELECT 1 FROM public.twitch_reward_rules WHERE event_type = 'channel.subscribe' AND reward_type = 'PACK_VOUCHER'
);

INSERT INTO public.twitch_reward_rules (event_type, name, is_enabled, conditions, reward_type, reward_config, cooldown_seconds)
SELECT
  'channel.subscription.message',
  'Resuscripción Twitch → 2 Sobres Gratis a Elegir',
  TRUE,
  '{"minTier": 1000}'::jsonb,
  'PACK_VOUCHER',
  '{"voucherType":"TWITCH_SUB_CHOICE","count":2,"label":"Recompensa Resub Twitch (Sobre a Elegir)","allowedPackCodes":["BASIC_PACK","PREMIUM_PACK","SPECIAL_PACK","LEGENDARY_PACK"]}'::jsonb,
  0
WHERE NOT EXISTS (
  SELECT 1 FROM public.twitch_reward_rules WHERE event_type = 'channel.subscription.message' AND reward_type = 'PACK_VOUCHER'
);

INSERT INTO public.twitch_reward_rules (event_type, name, is_enabled, conditions, reward_type, reward_config, cooldown_seconds)
SELECT
  'channel.cheer',
  '500+ Bits en Twitch → 1 Sobre Protocolo Especial Gratis',
  TRUE,
  '{"minBits": 500}'::jsonb,
  'PACK_VOUCHER',
  '{"voucherType":"TWITCH_BITS_SPECIAL","count":1,"label":"Recompensa 500+ Bits (Sobre Especial)","allowedPackCodes":["SPECIAL_PACK","PREMIUM_PACK"]}'::jsonb,
  0
WHERE NOT EXISTS (
  SELECT 1 FROM public.twitch_reward_rules WHERE event_type = 'channel.cheer' AND reward_type = 'PACK_VOUCHER'
);

-- 7. Retroactively grant 1 Welcome Free Basic Pack voucher to existing registered users who don't have one yet
INSERT INTO public.user_pack_vouchers (user_id, voucher_type, label, allowed_pack_codes, source, idempotency_key)
SELECT
  u.id,
  'WELCOME_BASIC',
  'Sobre Normal de Bienvenida (Gratis)',
  ARRAY['BASIC_PACK'],
  'WELCOME',
  'welcome-pack:' || u.id::text
FROM public.users u
ON CONFLICT (idempotency_key) DO NOTHING;

COMMIT;
