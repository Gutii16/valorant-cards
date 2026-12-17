-- ============================================================================
-- Migration 0005: Twitch EventSub, Audit Logs & Supabase RLS Hardening
-- ============================================================================

-- ----------------------------------------------------------------------------
-- twitch_reward_rules: Admin-configurable EventSub -> Reward mapping
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.twitch_reward_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type TEXT NOT NULL,
  name TEXT NOT NULL,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  conditions JSONB NOT NULL DEFAULT '{}'::JSONB,
  reward_type TEXT NOT NULL,
  reward_config JSONB NOT NULL,
  cooldown_seconds INTEGER NOT NULL DEFAULT 0,
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_twitch_rules_event_type CHECK (
    event_type IN (
      'channel.follow',
      'channel.subscribe',
      'channel.subscription.message',
      'channel.raid'
    )
  ),
  CONSTRAINT chk_twitch_rules_reward_type CHECK (
    reward_type IN ('GUTOCOINS', 'PACK', 'CARD')
  ),
  CONSTRAINT chk_twitch_rules_cooldown CHECK (cooldown_seconds >= 0)
);

CREATE INDEX IF NOT EXISTS idx_twitch_rules_lookup
  ON public.twitch_reward_rules (event_type, is_enabled);

CREATE TRIGGER trg_twitch_reward_rules_updated_at
  BEFORE UPDATE ON public.twitch_reward_rules
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- twitch_events: Deduplicated, auditable record of EventSub notifications
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.twitch_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twitch_message_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  twitch_user_id TEXT,
  resolved_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL,
  message_timestamp TIMESTAMPTZ NOT NULL,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'RECEIVED',
  rule_id UUID REFERENCES public.twitch_reward_rules(id) ON DELETE SET NULL,
  error_message TEXT,
  processed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_twitch_events_message_id UNIQUE (twitch_message_id),
  CONSTRAINT chk_twitch_events_status CHECK (
    status IN ('RECEIVED', 'PROCESSED', 'IGNORED', 'DRY_RUN', 'FAILED')
  )
);

CREATE INDEX IF NOT EXISTS idx_twitch_events_status_created
  ON public.twitch_events (event_type, status, created_at DESC);

-- ----------------------------------------------------------------------------
-- audit_logs: Immutable administrative & security audit trail
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_user_id UUID REFERENCES public.users(id) ON DELETE RESTRICT,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  reason TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_hash TEXT,
  request_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON public.audit_logs (entity_type, entity_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor
  ON public.audit_logs (actor_user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created
  ON public.audit_logs (created_at DESC);

-- ----------------------------------------------------------------------------
-- Row Level Security (RLS) — Defense in Depth for Supabase PostgREST
-- The browser NEVER queries Supabase directly; all traffic flows through
-- server-side Next.js handlers. Enabling RLS with zero permissive policies
-- denies all direct anon/authenticated PostgREST access by default.
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY[
    'users', 'user_roles', 'user_sessions', 'user_stats', 'system_settings',
    'card_categories', 'rarities', 'collections', 'cards', 'collection_cards',
    'wallet_accounts', 'wallet_transactions', 'packs', 'pack_rarity_weights',
    'pack_card_pools', 'pack_openings', 'pack_opening_items',
    'user_inventory', 'inventory_movements',
    'trades', 'trade_items',
    'achievements', 'user_achievements',
    'events', 'event_rewards', 'event_claims',
    'twitch_reward_rules', 'twitch_events', 'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
  END LOOP;

  -- Revoke public API role grants when running on Supabase
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
    REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
  END IF;
END $$;
