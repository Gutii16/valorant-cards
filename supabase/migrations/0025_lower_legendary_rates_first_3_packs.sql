-- 0025_lower_legendary_rates_first_3_packs.sql
-- Lower Legendary drop rate on the first 3 packs (BASIC_PACK, PREMIUM_PACK, SPECIAL_PACK)
-- while keeping the top 3 packs (EVENT_PACK 10%, LEGENDARY_PACK 17%, RADIANT_PACK 30%) unchanged:
--   BASIC_PACK:   2.0% -> 0.5% Legendary (COMMON 50.0% -> 51.5%)
--   PREMIUM_PACK: 4.0% -> 1.5% Legendary (COMMON 40.0% -> 42.5%)
--   SPECIAL_PACK: 7.0% -> 3.5% Legendary (COMMON 30.0% -> 33.5%)

UPDATE public.rarities
SET default_weight_bps = CASE code
      WHEN 'COMMON' THEN 5150
      WHEN 'LEGENDARY' THEN 50
      ELSE default_weight_bps
    END,
    updated_at = NOW()
WHERE code IN ('COMMON', 'LEGENDARY');

UPDATE public.pack_rarity_weights w
SET weight_bps = v.weight_bps
FROM (
  VALUES
    ('PREMIUM_PACK', 'COMMON', 4250),
    ('PREMIUM_PACK', 'LEGENDARY', 150),
    ('SPECIAL_PACK', 'COMMON', 3350),
    ('SPECIAL_PACK', 'LEGENDARY', 350)
) AS v(pack_code, rarity_code, weight_bps)
JOIN public.packs p ON p.code = v.pack_code
JOIN public.rarities r ON r.code = v.rarity_code
WHERE w.pack_id = p.id AND w.rarity_id = r.id;

UPDATE public.packs
SET description = CASE code
      WHEN 'PREMIUM_PACK' THEN 'Pack ampliado de 5 cartas con probabilidades mejoradas (12% Épica · 1.5% Legendaria). Ideal para acelerar tu álbum.'
      WHEN 'SPECIAL_PACK' THEN 'Pack táctico de 5 cartas (16% Épica · 3.5% Legendaria) + 1 Rara o superior garantizada.'
      ELSE description
    END,
    updated_at = NOW()
WHERE code IN ('PREMIUM_PACK', 'SPECIAL_PACK');
