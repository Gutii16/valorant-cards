-- ============================================================================
-- Migration 0001: Users, Roles, Sessions, Stats & System Settings
-- Compatible with PostgreSQL 16+ and Supabase PostgreSQL
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Trigger helper to automatically update `updated_at` timestamps
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- users: Identified canonically by immutable Twitch ID
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  twitch_id TEXT NOT NULL,
  username TEXT NOT NULL,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  bio TEXT NOT NULL DEFAULT '',
  is_profile_public BOOLEAN NOT NULL DEFAULT TRUE,
  level INTEGER NOT NULL DEFAULT 1,
  xp BIGINT NOT NULL DEFAULT 0,
  is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_users_twitch_id UNIQUE (twitch_id),
  CONSTRAINT chk_users_level_positive CHECK (level >= 1),
  CONSTRAINT chk_users_xp_non_negative CHECK (xp >= 0),
  CONSTRAINT chk_users_username_non_empty CHECK (LENGTH(TRIM(username)) > 0),
  CONSTRAINT chk_users_bio_length CHECK (LENGTH(bio) <= 300)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_username_lower
  ON public.users (LOWER(username));

CREATE INDEX IF NOT EXISTS idx_users_level_desc
  ON public.users (level DESC, xp DESC);

CREATE TRIGGER trg_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- user_roles: Server-verified RBAC
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  granted_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_roles_user_role UNIQUE (user_id, role),
  CONSTRAINT chk_user_roles_valid CHECK (role IN ('USER', 'MODERATOR', 'ADMIN'))
);

CREATE INDEX IF NOT EXISTS idx_user_roles_user_id
  ON public.user_roles (user_id);

-- ----------------------------------------------------------------------------
-- user_sessions: Opaque server-side sessions (only SHA-256 hash stored)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL,
  ip_hash TEXT,
  user_agent TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_sessions_token_hash UNIQUE (token_hash),
  CONSTRAINT chk_user_sessions_expires_future CHECK (expires_at > created_at)
);

CREATE INDEX IF NOT EXISTS idx_user_sessions_active_user
  ON public.user_sessions (user_id, expires_at)
  WHERE revoked_at IS NULL;

-- ----------------------------------------------------------------------------
-- user_stats: Pre-aggregated collector stats for fast profiles & leaderboards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_stats (
  user_id UUID PRIMARY KEY REFERENCES public.users(id) ON DELETE CASCADE,
  unique_cards_count INTEGER NOT NULL DEFAULT 0,
  total_cards_count INTEGER NOT NULL DEFAULT 0,
  legendary_cards_count INTEGER NOT NULL DEFAULT 0,
  completed_collections_count INTEGER NOT NULL DEFAULT 0,
  packs_opened_count INTEGER NOT NULL DEFAULT 0,
  album_completion_bps INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_user_stats_unique_non_neg CHECK (unique_cards_count >= 0),
  CONSTRAINT chk_user_stats_total_non_neg CHECK (total_cards_count >= 0),
  CONSTRAINT chk_user_stats_legendary_non_neg CHECK (legendary_cards_count >= 0),
  CONSTRAINT chk_user_stats_completed_non_neg CHECK (completed_collections_count >= 0),
  CONSTRAINT chk_user_stats_packs_non_neg CHECK (packs_opened_count >= 0),
  CONSTRAINT chk_user_stats_completion_bps CHECK (album_completion_bps BETWEEN 0 AND 10000)
);

CREATE INDEX IF NOT EXISTS idx_user_stats_unique_cards_desc
  ON public.user_stats (unique_cards_count DESC);
CREATE INDEX IF NOT EXISTS idx_user_stats_completion_desc
  ON public.user_stats (album_completion_bps DESC);
CREATE INDEX IF NOT EXISTS idx_user_stats_legendary_desc
  ON public.user_stats (legendary_cards_count DESC);
CREATE INDEX IF NOT EXISTS idx_user_stats_completed_collections_desc
  ON public.user_stats (completed_collections_count DESC);

CREATE TRIGGER trg_user_stats_updated_at
  BEFORE UPDATE ON public.user_stats
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- system_settings: Dynamic admin-configurable platform settings
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.system_settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  updated_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_system_settings_updated_at
  BEFORE UPDATE ON public.system_settings
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();
