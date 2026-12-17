-- ============================================================================
-- Migration 0003: Economy (Gutocoins Ledger), Packs, Openings & Inventory
-- ============================================================================

-- ----------------------------------------------------------------------------
-- wallet_accounts: Protected virtual currency account (GUTOCOINS)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallet_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  balance BIGINT NOT NULL DEFAULT 0,
  lifetime_earned BIGINT NOT NULL DEFAULT 0,
  lifetime_spent BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_wallet_accounts_user UNIQUE (user_id),
  CONSTRAINT chk_wallet_balance_non_neg CHECK (balance >= 0),
  CONSTRAINT chk_wallet_earned_non_neg CHECK (lifetime_earned >= 0),
  CONSTRAINT chk_wallet_spent_non_neg CHECK (lifetime_spent >= 0)
);

CREATE TRIGGER trg_wallet_accounts_updated_at
  BEFORE UPDATE ON public.wallet_accounts
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- wallet_transactions: Append-only immutable Gutocoins ledger
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_account_id UUID NOT NULL REFERENCES public.wallet_accounts(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  amount BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  tx_type TEXT NOT NULL,
  reason TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  idempotency_key TEXT,
  created_by UUID REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_wallet_tx_amount_non_zero CHECK (amount <> 0),
  CONSTRAINT chk_wallet_tx_balance_after_non_neg CHECK (balance_after >= 0),
  CONSTRAINT chk_wallet_tx_type_valid CHECK (
    tx_type IN (
      'WELCOME_BONUS',
      'DAILY_BONUS',
      'PACK_PURCHASE',
      'ACHIEVEMENT_REWARD',
      'EVENT_REWARD',
      'TWITCH_REWARD',
      'ADMIN_CREDIT',
      'ADMIN_DEBIT'
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_wallet_tx_user_idempotency
  ON public.wallet_transactions (user_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_wallet_tx_user_created
  ON public.wallet_transactions (user_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- packs: Configurable booster packs
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.packs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL,
  pack_type TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  cards_count INTEGER NOT NULL,
  cost_gutocoins BIGINT NOT NULL DEFAULT 0,
  use_global_rarity_weights BOOLEAN NOT NULL DEFAULT TRUE,
  guaranteed_min_rarity_id UUID REFERENCES public.rarities(id) ON DELETE RESTRICT,
  guaranteed_slots INTEGER NOT NULL DEFAULT 0,
  event_id UUID,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  deleted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_packs_code UNIQUE (code),
  CONSTRAINT chk_packs_type_valid CHECK (
    pack_type IN ('BASIC_PACK', 'PREMIUM_PACK', 'SPECIAL_PACK', 'LEGENDARY_PACK', 'EVENT_PACK')
  ),
  CONSTRAINT chk_packs_cards_count CHECK (cards_count BETWEEN 1 AND 20),
  CONSTRAINT chk_packs_cost_non_neg CHECK (cost_gutocoins >= 0),
  CONSTRAINT chk_packs_guaranteed_slots CHECK (guaranteed_slots BETWEEN 0 AND cards_count),
  CONSTRAINT chk_packs_dates CHECK (ends_at IS NULL OR starts_at IS NULL OR ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS idx_packs_active
  ON public.packs (is_active, starts_at, ends_at)
  WHERE deleted_at IS NULL;

CREATE TRIGGER trg_packs_updated_at
  BEFORE UPDATE ON public.packs
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- pack_rarity_weights: Optional per-pack probability override (sum = 10000 bps)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pack_rarity_weights (
  pack_id UUID NOT NULL REFERENCES public.packs(id) ON DELETE CASCADE,
  rarity_id UUID NOT NULL REFERENCES public.rarities(id) ON DELETE RESTRICT,
  weight_bps INTEGER NOT NULL,
  PRIMARY KEY (pack_id, rarity_id),
  CONSTRAINT chk_pack_rarity_weight_bps CHECK (weight_bps BETWEEN 0 AND 10000)
);

-- ----------------------------------------------------------------------------
-- pack_card_pools: Eligible collections/categories/cards per pack
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pack_card_pools (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pack_id UUID NOT NULL REFERENCES public.packs(id) ON DELETE CASCADE,
  collection_id UUID REFERENCES public.collections(id) ON DELETE RESTRICT,
  category_id UUID REFERENCES public.card_categories(id) ON DELETE RESTRICT,
  card_id UUID REFERENCES public.cards(id) ON DELETE RESTRICT,
  weight_multiplier INTEGER NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_pack_pool_target CHECK (num_nonnulls(collection_id, category_id, card_id) >= 1),
  CONSTRAINT chk_pack_pool_weight CHECK (weight_multiplier > 0)
);

CREATE INDEX IF NOT EXISTS idx_pack_card_pools_pack
  ON public.pack_card_pools (pack_id);

-- ----------------------------------------------------------------------------
-- pack_openings: Immutable, idempotent record of every pack opening
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pack_openings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  pack_id UUID NOT NULL REFERENCES public.packs(id) ON DELETE RESTRICT,
  idempotency_key TEXT NOT NULL,
  cost_paid BIGINT NOT NULL DEFAULT 0,
  wallet_transaction_id UUID REFERENCES public.wallet_transactions(id) ON DELETE RESTRICT,
  source TEXT NOT NULL DEFAULT 'PURCHASE',
  rarity_weights_snapshot JSONB NOT NULL,
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_pack_openings_user_idempotency UNIQUE (user_id, idempotency_key),
  CONSTRAINT chk_pack_openings_cost_non_neg CHECK (cost_paid >= 0),
  CONSTRAINT chk_pack_openings_source CHECK (
    source IN ('PURCHASE', 'EVENT_REWARD', 'ADMIN_GRANT', 'TWITCH_REWARD')
  )
);

CREATE INDEX IF NOT EXISTS idx_pack_openings_user_opened
  ON public.pack_openings (user_id, opened_at DESC);

-- ----------------------------------------------------------------------------
-- pack_opening_items: Auditable card-by-card results
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.pack_opening_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  pack_opening_id UUID NOT NULL REFERENCES public.pack_openings(id) ON DELETE RESTRICT,
  slot_index INTEGER NOT NULL,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  rarity_id UUID NOT NULL REFERENCES public.rarities(id) ON DELETE RESTRICT,
  was_new_discovery BOOLEAN NOT NULL DEFAULT FALSE,
  rolled_bps INTEGER NOT NULL,
  was_guaranteed_slot BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_pack_opening_items_slot UNIQUE (pack_opening_id, slot_index),
  CONSTRAINT chk_pack_opening_items_slot_non_neg CHECK (slot_index >= 0),
  CONSTRAINT chk_pack_opening_items_rolled_bps CHECK (rolled_bps BETWEEN 0 AND 9999)
);

CREATE INDEX IF NOT EXISTS idx_pack_opening_items_card
  ON public.pack_opening_items (card_id);

-- ----------------------------------------------------------------------------
-- user_inventory: Authoritative card ownership with trade escrow lock
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.user_inventory (
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  quantity INTEGER NOT NULL DEFAULT 0,
  locked_quantity INTEGER NOT NULL DEFAULT 0,
  first_acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, card_id),
  CONSTRAINT chk_inventory_quantity_non_neg CHECK (quantity >= 0),
  CONSTRAINT chk_inventory_locked_non_neg CHECK (locked_quantity >= 0),
  CONSTRAINT chk_inventory_locked_lte_qty CHECK (locked_quantity <= quantity)
);

CREATE INDEX IF NOT EXISTS idx_user_inventory_owned
  ON public.user_inventory (user_id, quantity)
  WHERE quantity > 0;

CREATE TRIGGER trg_user_inventory_updated_at
  BEFORE UPDATE ON public.user_inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- inventory_movements: Append-only card acquisition/transfer history
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.inventory_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE RESTRICT,
  card_id UUID NOT NULL REFERENCES public.cards(id) ON DELETE RESTRICT,
  delta INTEGER NOT NULL,
  balance_after INTEGER NOT NULL,
  movement_type TEXT NOT NULL,
  reference_type TEXT,
  reference_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_inventory_mov_delta_non_zero CHECK (delta <> 0),
  CONSTRAINT chk_inventory_mov_balance_non_neg CHECK (balance_after >= 0),
  CONSTRAINT chk_inventory_mov_type CHECK (
    movement_type IN (
      'PACK_OPEN',
      'TRADE_IN',
      'TRADE_OUT',
      'EVENT_REWARD',
      'ADMIN_GRANT',
      'ADMIN_REVOKE'
    )
  )
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_user_created
  ON public.inventory_movements (user_id, created_at DESC);
