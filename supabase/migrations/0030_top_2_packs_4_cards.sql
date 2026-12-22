-- 0030_top_2_packs_4_cards.sql
-- Set LEGENDARY_PACK and RADIANT_PACK to 4 concentrated high-rarity cards each.

UPDATE public.packs
SET cards_count = 4,
    description = REPLACE(description, '5 cartas', '4 cartas'),
    updated_at = NOW()
WHERE code IN ('LEGENDARY_PACK', 'RADIANT_PACK');
