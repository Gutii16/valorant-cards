-- Migration 0034: Engagement features
-- 1. Daily mission claims (user_daily_mission_claims)
-- 2. Stream watch streak tracking on users (stream_streak_days, last_stream_day)
-- 3. Public profile 3-card showcase on users (showcase_card_ids)

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS stream_streak_days integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS last_stream_day text,
  ADD COLUMN IF NOT EXISTS showcase_card_ids uuid[] NOT NULL DEFAULT '{}';

CREATE TABLE IF NOT EXISTS public.user_daily_mission_claims (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  mission_date text NOT NULL,
  mission_code text NOT NULL,
  reward_gutocoins integer NOT NULL DEFAULT 0,
  reward_pack_code text,
  claimed_at timestamptz NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, mission_date, mission_code)
);

CREATE INDEX IF NOT EXISTS idx_user_daily_mission_claims_user_date
  ON public.user_daily_mission_claims (user_id, mission_date);
