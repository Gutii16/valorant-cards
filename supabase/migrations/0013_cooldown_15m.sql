-- 0013_cooldown_15m.sql
-- Update shared free pack cooldown (Web + Twitch !pack) from 12 minutes (720s) to 15 minutes (900s).

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'free_pack_cooldown_seconds',
  '900'::jsonb,
  'Cooldown compartido (en segundos) entre el sobre gratis web y !pack en Twitch (15 minutos)',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = '900'::jsonb,
    description = EXCLUDED.description,
    updated_at = NOW();
