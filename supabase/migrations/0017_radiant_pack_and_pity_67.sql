-- 0017_radiant_pack_and_pity_67.sql
-- Add RADIANT_PACK (Sobre Radiante Supremo — 20% Legendary, above LEGENDARY_PACK)
-- and link it to all active collections in pack_card_pools.

BEGIN;

ALTER TABLE public.packs DROP CONSTRAINT IF EXISTS chk_packs_type_valid;
ALTER TABLE public.packs
  ADD CONSTRAINT chk_packs_type_valid CHECK (
    pack_type IN (
      'BASIC_PACK',
      'PREMIUM_PACK',
      'SPECIAL_PACK',
      'LEGENDARY_PACK',
      'RADIANT_PACK',
      'EVENT_PACK'
    )
  );

INSERT INTO public.packs (
  code,
  pack_type,
  name,
  description,
  image_url,
  cards_count,
  cost_gutocoins,
  use_global_rarity_weights,
  guaranteed_min_rarity_id,
  guaranteed_slots,
  is_active
)
SELECT
  'RADIANT_PACK',
  'RADIANT_PACK',
  'Sobre Radiante Supremo',
  'El sobre definitivo por encima de Legendario: 5 cartas con 20% de probabilidad de Legendaria (10x sobre básico), 35% Épica y 1 carta Épica o Legendaria garantizada.',
  '/packs/radiant-pack.svg',
  5,
  1500,
  FALSE,
  (SELECT id FROM public.rarities WHERE code = 'EPIC' LIMIT 1),
  1,
  TRUE
ON CONFLICT (code) DO UPDATE
SET pack_type = EXCLUDED.pack_type,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url,
    cards_count = EXCLUDED.cards_count,
    cost_gutocoins = EXCLUDED.cost_gutocoins,
    use_global_rarity_weights = FALSE,
    guaranteed_min_rarity_id = EXCLUDED.guaranteed_min_rarity_id,
    guaranteed_slots = EXCLUDED.guaranteed_slots,
    is_active = TRUE,
    deleted_at = NULL,
    updated_at = NOW();

-- Custom rarity weights for RADIANT_PACK (sum = 10000 bps: 5% / 15% / 25% / 35% / 20%)
INSERT INTO public.pack_rarity_weights (pack_id, rarity_id, weight_bps)
SELECT p.id, r.id, w.bps
FROM public.packs p
CROSS JOIN (
  VALUES
    ('COMMON', 500),
    ('UNCOMMON', 1500),
    ('RARE', 2500),
    ('EPIC', 3500),
    ('LEGENDARY', 2000)
) AS w(code, bps)
INNER JOIN public.rarities r ON r.code = w.code
WHERE p.code = 'RADIANT_PACK'
ON CONFLICT (pack_id, rarity_id) DO UPDATE
SET weight_bps = EXCLUDED.weight_bps;

-- Link RADIANT_PACK to all active collections (all 2,689+ HD cards)
INSERT INTO public.pack_card_pools (pack_id, collection_id, card_id, weight_multiplier)
SELECT p.id, col.id, NULL, 100
FROM public.packs p
CROSS JOIN public.collections col
WHERE p.code = 'RADIANT_PACK'
  AND col.is_active = TRUE
  AND col.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.pack_card_pools existing
    WHERE existing.pack_id = p.id AND existing.collection_id = col.id
  );

COMMIT;
