-- 0031_radiant_pack_no_guarantee_high_legendary.sql
-- RADIANT_PACK (Pack Radiante Supremo):
--   - Remove guaranteed rarity slot (guaranteed_min_rarity_id = NULL, guaranteed_slots = 0)
--   - High Legendary drop rate (25% Legendary / 30% Epic / 20% Rare / 15% Uncommon / 10% Common)

UPDATE public.packs
SET guaranteed_min_rarity_id = NULL,
    guaranteed_slots = 0,
    description = 'El pack definitivo de alto riesgo y alta recompensa: 4 cartas con 25% de probabilidad de Legendaria y 30% Épica en cada carta, sin rareza garantizada.',
    updated_at = NOW()
WHERE code = 'RADIANT_PACK';

UPDATE public.pack_rarity_weights w
SET weight_bps = v.weight_bps
FROM (
  VALUES
    -- RADIANT_PACK = 10000
    ('RADIANT_PACK', 'COMMON', 1000),
    ('RADIANT_PACK', 'UNCOMMON', 1500),
    ('RADIANT_PACK', 'RARE', 2000),
    ('RADIANT_PACK', 'EPIC', 3000),
    ('RADIANT_PACK', 'LEGENDARY', 2500)
) AS v(pack_code, rarity_code, weight_bps)
JOIN public.packs p ON p.code = v.pack_code
JOIN public.rarities r ON r.code = v.rarity_code
WHERE w.pack_id = p.id AND w.rarity_id = r.id;
