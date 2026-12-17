-- ============================================================================
-- Migration 0004: Trades, Achievements & Temporal Events
-- ============================================================================

-- ----------------------------------------------------------------------------
-- trades: Atomic P2P card exchanges
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trades (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  initiator_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  recipient_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  status TEXT NOT NULL DEFAULT 'PENDING',
  note TEXT NOT NULL DEFAULT '',
  expires_at TIMESTAMPTZ NOT NULL,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_trades_distinct_users CHECK (initiator_user_id <> recipient_user_id),
  CONSTRAINT chk_trades_status_valid CHECK (
    status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'CANCELLED', 'EXPIRED')
  ),
  CONSTRAINT chk_trades_note_length CHECK (LENGTH(note) <= 300)
);

CREATE INDEX IF NOT EXISTS idx_trades_initiator_status
  ON public.trades (initiator_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_trades_recipient_status
  ON public.trades (recipient_user_id, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_trades_pending_expiry
  ON public.trades (expires_at)
  WHERE status = 'PENDING';

CREATE TRIGGER trg_trades_updated_at
  BEFORE UPDATE ON public.trades
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- trade_items
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.trade_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  trade_id UUID NOT NULL REFERENCES public.trades(id) ON DELETE CASCADE,
  owner_user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_trade_items_unique_card UNIQUE (trade_id, owner_user_id, card_id),
  CONSTRAINT chk_trade_items_quantity_positive CHECK (quantity > 0)
);

CREATE INDEX IF NOT EXISTS idx_trade_items_trade
  ON public.trade_items (trade_id);

-- ----------------------------------------------------------------------------
-- achievements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'trophy',
  rule_type TEXT NOT NULL,
  rule_config JSONB NOT NULL DEFAULT '{}'::JSONB,
  reward_gutocoins BIGINT NOT NULL DEFAULT 0,
  reward_xp INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_achievements_code UNIQUE (code),
  CONSTRAINT chk_achievements_rewards_non_neg CHECK (reward_gutocoins >= 0 AND reward_xp >= 0)
);

CREATE TRIGGER trg_achievements_updated_at
  BEFORE UPDATE ON public.achievements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- user_achievements
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_achievements (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  achievement_id UUID NOT NULL REFERENCES public.achievements(id) ON DELETE RESTRICT,
  progress_value INTEGER NOT NULL DEFAULT 0,
  unlocked_at TIMESTAMPTZ,
  reward_claimed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, achievement_id),
  CONSTRAINT chk_user_achievements_progress_non_neg CHECK (progress_value >= 0)
);

CREATE INDEX IF NOT EXISTS idx_user_achievements_unlocked
  ON public.user_achievements (user_id, unlocked_at DESC)
  WHERE unlocked_at IS NOT NULL;

CREATE TRIGGER trg_user_achievements_updated_at
  BEFORE UPDATE ON public.user_achievements
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- events: Temporal community events
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  banner_image_url TEXT,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  participation_rules JSONB NOT NULL DEFAULT '{}'::JSONB,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_events_slug UNIQUE (slug),
  CONSTRAINT chk_events_date_range CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_events_active_window
  ON public.events (is_active, starts_at, ends_at)
  WHERE deleted_at IS NULL;

CREATE TRIGGER trg_events_updated_at
  BEFORE UPDATE ON public.events
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Wire event foreign keys onto collections and packs
ALTER TABLE public.collections
  ADD CONSTRAINT fk_collections_event
  FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE SET NULL;

ALTER TABLE public.packs
  ADD CONSTRAINT fk_packs_event
  FOREIGN KEY (event_id) REFERENCES public.events(id) ON DELETE SET NULL;

-- ----------------------------------------------------------------------------
-- event_rewards & event_claims
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.event_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  reward_type TEXT NOT NULL,
  reward_config JSONB NOT NULL,
  max_claims_per_user INTEGER NOT NULL DEFAULT 1,
  global_cap INTEGER,
  claimed_count INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_event_rewards_type CHECK (reward_type IN ('GUTOCOINS', 'PACK', 'CARD')),
  CONSTRAINT chk_event_rewards_max_claims CHECK (max_claims_per_user > 0),
  CONSTRAINT chk_event_rewards_cap CHECK (
    claimed_count >= 0 AND (global_cap IS NULL OR claimed_count <= global_cap)
  )
);

CREATE TABLE IF NOT EXISTS public.event_claims (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_reward_id UUID NOT NULL REFERENCES public.event_rewards(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_event_claims_idempotency UNIQUE (event_reward_id, user_id, idempotency_key)
);

CREATE INDEX IF NOT EXISTS idx_event_claims_user_reward
  ON public.event_claims (user_id, event_reward_id);
