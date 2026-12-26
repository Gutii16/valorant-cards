-- 0036_radiant_pack_50pct_legendary.sql
-- RADIANT_PACK (Pack Top 1 Radiante):
--   - Raise Legendary drop rate to 50% (50% Legendary / 20% Epic / 15% Rare / 10% Uncommon / 5% Common)

UPDATE public.packs
SET description = 'El pack definitivo de alto riesgo y alta recompensa: 3 cartas con 50% de probabilidad de Legendaria y 20% Épica en cada carta, sin rareza garantizada.',
    updated_at = NOW()
WHERE code = 'RADIANT_PACK';

UPDATE public.pack_rarity_weights w
SET weight_bps = v.weight_bps
FROM (
  VALUES
    -- RADIANT_PACK = 10000
    ('RADIANT_PACK', 'COMMON', 500),
    ('RADIANT_PACK', 'UNCOMMON', 1000),
    ('RADIANT_PACK', 'RARE', 1500),
    ('RADIANT_PACK', 'EPIC', 2000),
    ('RADIANT_PACK', 'LEGENDARY', 5000)
) AS v(pack_code, rarity_code, weight_bps)
JOIN public.packs p ON p.code = v.pack_code
JOIN public.rarities r ON r.code = v.rarity_code
WHERE w.pack_id = p.id AND w.rarity_id = r.id;
