-- ============================================================================
-- Migration 0002: Card Categories, Rarities, Collections & Cards Catalog
-- ============================================================================

-- ----------------------------------------------------------------------------
-- card_categories
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.card_categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  icon TEXT NOT NULL DEFAULT 'layers',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_card_categories_code UNIQUE (code)
);

CREATE TRIGGER trg_card_categories_updated_at
  BEFORE UPDATE ON public.card_categories
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- rarities: Weights stored in basis points (10000 bps = 100.00%)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.rarities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  rank_order INTEGER NOT NULL,
  default_weight_bps INTEGER NOT NULL,
  color_hex TEXT NOT NULL,
  effect_style TEXT NOT NULL DEFAULT 'standard',
  xp_new_card INTEGER NOT NULL DEFAULT 25,
  xp_duplicate INTEGER NOT NULL DEFAULT 5,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_rarities_code UNIQUE (code),
  CONSTRAINT uq_rarities_rank_order UNIQUE (rank_order),
  CONSTRAINT chk_rarities_weight_bps CHECK (default_weight_bps BETWEEN 0 AND 10000),
  CONSTRAINT chk_rarities_xp_non_neg CHECK (xp_new_card >= 0 AND xp_duplicate >= 0),
  CONSTRAINT chk_rarities_color_hex CHECK (color_hex ~ '^#[0-9A-Fa-f]{6}$')
);

CREATE TRIGGER trg_rarities_updated_at
  BEFORE UPDATE ON public.rarities
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- collections
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  season TEXT NOT NULL DEFAULT 'S01',
  cover_image_url TEXT,
  counts_for_main_album BOOLEAN NOT NULL DEFAULT TRUE,
  event_id UUID,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_collections_slug UNIQUE (slug),
  CONSTRAINT chk_collections_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_collections_active
  ON public.collections (is_active, season)
  WHERE deleted_at IS NULL;

CREATE TRIGGER trg_collections_updated_at
  BEFORE UPDATE ON public.collections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- cards
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category_id UUID NOT NULL REFERENCES public.card_categories(id) ON DELETE RESTRICT,
  subcategory TEXT,
  rarity_id UUID NOT NULL REFERENCES public.rarities(id) ON DELETE RESTRICT,
  front_image_url TEXT NOT NULL,
  back_image_url TEXT,
  season TEXT NOT NULL DEFAULT 'S01',
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  counts_for_main_album BOOLEAN NOT NULL DEFAULT TRUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB NOT NULL DEFAULT '{}'::JSONB,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_cards_code UNIQUE (code)
);

CREATE INDEX IF NOT EXISTS idx_cards_catalog_filter
  ON public.cards (category_id, rarity_id, is_active)
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cards_name_lower
  ON public.cards (LOWER(name))
  WHERE deleted_at IS NULL;

CREATE INDEX IF NOT EXISTS idx_cards_metadata_gin
  ON public.cards USING GIN (metadata);

CREATE TRIGGER trg_cards_updated_at
  BEFORE UPDATE ON public.cards
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- collection_cards: Ordered album slots inside each collection
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.collection_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  collection_id UUID NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  slot_number INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_collection_cards_pair UNIQUE (collection_id, card_id),
  CONSTRAINT uq_collection_cards_slot UNIQUE (collection_id, slot_number),
  CONSTRAINT chk_collection_cards_slot_positive CHECK (slot_number > 0)
);

CREATE INDEX IF NOT EXISTS idx_collection_cards_card_id
  ON public.collection_cards (card_id);
