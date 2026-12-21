-- 0028_user_watch_time_minutes.sql
-- Track accumulated live Twitch watch-time minutes per user and enforce a 30-minute minimum to open packs.

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS watch_time_minutes INTEGER NOT NULL DEFAULT 0;

-- Backfill existing viewers who already earned 30-min TWITCH_WATCH_TIME rewards
UPDATE public.users u
SET watch_time_minutes = GREATEST(u.watch_time_minutes, sub.earned_minutes)
FROM (
  SELECT user_id, (COUNT(*)::int * 30) AS earned_minutes
  FROM public.wallet_transactions
  WHERE reference_type = 'TWITCH_WATCH_TIME'
  GROUP BY user_id
) sub
WHERE u.id = sub.user_id;

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'min_watch_minutes_for_packs',
  '30'::jsonb,
  'Minutos mínimos viendo el directo de Twitch para poder abrir packs (0 = sin requisito)',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();
