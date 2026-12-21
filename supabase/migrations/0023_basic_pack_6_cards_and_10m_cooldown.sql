-- 0023_basic_pack_6_cards_and_10m_cooldown.sql
-- 1. Update shared free pack cooldown (Web + Twitch !pack) from 15 minutes (900s) to 10 minutes (600s).
-- 2. Increase BASIC_PACK cards_count from 3 to 6 cards.

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'free_pack_cooldown_seconds',
  '600'::jsonb,
  'Cooldown compartido (en segundos) entre el pack gratis web y !pack en Twitch (10 minutos)',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = '600'::jsonb,
    description = EXCLUDED.description,
    updated_at = NOW();

UPDATE public.packs
SET cards_count = 6,
    description = REPLACE(REPLACE(description, '3 cartas', '6 cartas'), '15 minutos', '10 minutos'),
    updated_at = NOW()
WHERE code = 'BASIC_PACK';
