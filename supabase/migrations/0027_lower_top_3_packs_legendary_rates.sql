-- 0027_lower_top_3_packs_legendary_rates.sql
-- Lower Legendary drop rate on the top 3 packs (EVENT_PACK, LEGENDARY_PACK, RADIANT_PACK):
--   EVENT_PACK     (GutaCrew):   10% ->  6% Legendary (26% C / 23% U / 25% R / 20% E /  6% L)
--   LEGENDARY_PACK (Legendario): 17% -> 11% Legendary (16% C / 20% U / 25% R / 28% E / 11% L)
--   RADIANT_PACK   (Supremo):    30% -> 18% Legendary ( 8% C / 14% U / 25% R / 35% E / 18% L)

UPDATE public.pack_rarity_weights w
SET weight_bps = v.weight_bps
FROM (
  VALUES
    -- EVENT_PACK = 10000
    ('EVENT_PACK', 'COMMON', 2600),
    ('EVENT_PACK', 'UNCOMMON', 2300),
    ('EVENT_PACK', 'RARE', 2500),
    ('EVENT_PACK', 'EPIC', 2000),
    ('EVENT_PACK', 'LEGENDARY', 600),
    -- LEGENDARY_PACK = 10000
    ('LEGENDARY_PACK', 'COMMON', 1600),
    ('LEGENDARY_PACK', 'UNCOMMON', 2000),
    ('LEGENDARY_PACK', 'RARE', 2500),
    ('LEGENDARY_PACK', 'EPIC', 2800),
    ('LEGENDARY_PACK', 'LEGENDARY', 1100),
    -- RADIANT_PACK = 10000
    ('RADIANT_PACK', 'COMMON', 800),
    ('RADIANT_PACK', 'UNCOMMON', 1400),
    ('RADIANT_PACK', 'RARE', 2500),
    ('RADIANT_PACK', 'EPIC', 3500),
    ('RADIANT_PACK', 'LEGENDARY', 1800)
) AS v(pack_code, rarity_code, weight_bps)
JOIN public.packs p ON p.code = v.pack_code
JOIN public.rarities r ON r.code = v.rarity_code
WHERE w.pack_id = p.id AND w.rarity_id = r.id;

UPDATE public.packs
SET description = CASE code
      WHEN 'EVENT_PACK' THEN 'Pack especial GutaCrew de 5 cartas (20% Épica · 6% Legendaria) + 1 Rara o superior garantizada.'
      WHEN 'LEGENDARY_PACK' THEN 'Pack de alta gama de 5 cartas (28% Épica · 11% Legendaria) + 1 Épica o Legendaria garantizada.'
      WHEN 'RADIANT_PACK' THEN 'El pack definitivo por encima de Legendario: 5 cartas con 18% Legendaria, 35% Épica y 1 Épica o Legendaria garantizada.'
      ELSE description
    END,
    updated_at = NOW()
WHERE code IN ('EVENT_PACK', 'LEGENDARY_PACK', 'RADIANT_PACK');
