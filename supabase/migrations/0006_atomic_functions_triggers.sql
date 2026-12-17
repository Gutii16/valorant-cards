-- ============================================================================
-- Migration 0006: Immutability Triggers, User Bootstrap & Integrity Functions
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Append-only enforcement for financial, inventory, pack and audit ledgers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table %.% is append-only; % operations are forbidden',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

CREATE TRIGGER trg_wallet_transactions_immutable
  BEFORE UPDATE OR DELETE ON public.wallet_transactions
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

CREATE TRIGGER trg_inventory_movements_immutable
  BEFORE UPDATE OR DELETE ON public.inventory_movements
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

CREATE TRIGGER trg_pack_openings_immutable
  BEFORE UPDATE OR DELETE ON public.pack_openings
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

CREATE TRIGGER trg_pack_opening_items_immutable
  BEFORE UPDATE OR DELETE ON public.pack_opening_items
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON public.audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION public.prevent_ledger_mutation();

-- ----------------------------------------------------------------------------
-- Automatic user provisioning (wallet_accounts, user_stats, base USER role)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.provision_new_user_records()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  INSERT INTO public.wallet_accounts (user_id, balance, lifetime_earned, lifetime_spent)
  VALUES (NEW.id, 0, 0, 0)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_stats (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'USER')
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_users_provision_defaults
  AFTER INSERT ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION public.provision_new_user_records();

-- ----------------------------------------------------------------------------
-- Rarity probability sum verification helpers (exact 10000 basis points)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assert_global_rarity_weights_sum_10000()
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  total_bps INTEGER;
BEGIN
  SELECT COALESCE(SUM(default_weight_bps), 0)
  INTO total_bps
  FROM public.rarities
  WHERE is_active = TRUE;

  IF total_bps <> 10000 THEN
    RAISE EXCEPTION 'Active rarities default_weight_bps must sum to 10000, got %', total_bps;
  END IF;

  RETURN TRUE;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_pack_rarity_weights_sum_10000(p_pack_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
AS $$
DECLARE
  v_use_global BOOLEAN;
  total_bps INTEGER;
BEGIN
  SELECT use_global_rarity_weights
  INTO v_use_global
  FROM public.packs
  WHERE id = p_pack_id;

  IF v_use_global IS NULL THEN
    RAISE EXCEPTION 'Pack % not found', p_pack_id;
  END IF;

  IF v_use_global THEN
    RETURN public.assert_global_rarity_weights_sum_10000();
  END IF;

  SELECT COALESCE(SUM(weight_bps), 0)
  INTO total_bps
  FROM public.pack_rarity_weights
  WHERE pack_id = p_pack_id;

  IF total_bps <> 10000 THEN
    RAISE EXCEPTION 'Custom pack % rarity weights must sum to 10000, got %', p_pack_id, total_bps;
  END IF;

  RETURN TRUE;
END;
$$;
