-- 0015_pack_bundles.sql
-- 1) Allow discounted pack bundle vouchers (x5 -10%, x10 -20%) in user_pack_vouchers & pack_openings
-- 2) Update BASIC_PACK description to reflect 15-minute cooldown
-- 3) Register optional Discord Webhook URL setting for Legendary pull announcements

BEGIN;

ALTER TABLE public.user_pack_vouchers DROP CONSTRAINT IF EXISTS chk_user_pack_vouchers_type;
ALTER TABLE public.user_pack_vouchers
  ADD CONSTRAINT chk_user_pack_vouchers_type CHECK (
    voucher_type IN (
      'WELCOME_BASIC',
      'TWITCH_SUB_CHOICE',
      'TWITCH_BITS_SPECIAL',
      'ADMIN_GIFT',
      'BUNDLE_PACK'
    )
  );

ALTER TABLE public.user_pack_vouchers DROP CONSTRAINT IF EXISTS chk_user_pack_vouchers_source;
ALTER TABLE public.user_pack_vouchers
  ADD CONSTRAINT chk_user_pack_vouchers_source CHECK (
    source IN (
      'WELCOME',
      'TWITCH_SUB',
      'TWITCH_BITS',
      'ADMIN',
      'EVENT',
      'BUNDLE_PURCHASE'
    )
  );

ALTER TABLE public.pack_openings DROP CONSTRAINT IF EXISTS chk_pack_openings_source;
ALTER TABLE public.pack_openings
  ADD CONSTRAINT chk_pack_openings_source CHECK (
    source IN (
      'PURCHASE',
      'FREE_COOLDOWN',
      'WELCOME_VOUCHER',
      'TWITCH_VOUCHER',
      'BUNDLE_VOUCHER',
      'EVENT_REWARD',
      'ADMIN_GRANT',
      'TWITCH_REWARD'
    )
  );

UPDATE public.packs
SET description = 'Sobre estándar de 3 cartas coleccionables de VALORANT. ¡Gratis cada 15 minutos en la web o con !pack en Twitch, o compra lotes con hasta -20% de descuento!',
    updated_at = NOW()
WHERE code = 'BASIC_PACK';

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'discord_webhook_url',
  '""'::jsonb,
  'URL opcional de Webhook de Discord para anunciar automáticamente en tu servidor cuando alguien abre una carta Legendaria.',
  NOW()
)
ON CONFLICT (key) DO NOTHING;

COMMIT;
