-- Migration 0020: Fix user deletion with immutable ledgers, reclassify weapon skins by VP/exclusivity,
-- empty SPECIAL collection for future invented GutaCrew cards, update collection covers,
-- and make pack probabilities strictly progressive by Gutocoins cost.

-- 1. Allow immutable ledger cleanup ONLY inside explicit transactional user erasure
CREATE OR REPLACE FUNCTION public.prevent_ledger_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF current_setting('app.allow_user_erasure', true) = 'on' THEN
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'Table % is append-only and cannot be modified or deleted', TG_TABLE_NAME;
END;
$$;

-- 2. Reclassify WEAPON_SKINS by real VALORANT VP tier & obtainability:
--    - Exclusivas / No obtenibles, Ultra (2.475 VP) y Exclusivas de pago (2.175 VP / cuchillos 4.350 VP) -> LEGENDARY
--    - Edición Prémium de pago (1.775 VP) -> EPIC
--    - Edición de Lujo (1.275 VP) -> UNCOMMON
--    - Edición Selecta (875 VP) y Pase de Batalla -> COMMON
WITH r AS (
  SELECT id, code FROM public.rarities
),
cat AS (
  SELECT id FROM public.card_categories WHERE code = 'WEAPON_SKINS'
)
UPDATE public.cards c
SET rarity_id = CASE
    WHEN COALESCE((c.metadata->>'unobtainable')::boolean, FALSE) = TRUE THEN (SELECT id FROM r WHERE code = 'LEGENDARY')
    WHEN COALESCE((c.metadata->>'costVp')::int, 0) >= 2175 THEN (SELECT id FROM r WHERE code = 'LEGENDARY')
    WHEN COALESCE((c.metadata->>'costVp')::int, 0) >= 1775 THEN (SELECT id FROM r WHERE code = 'EPIC')
    WHEN COALESCE((c.metadata->>'costVp')::int, 0) >= 1275 THEN (SELECT id FROM r WHERE code = 'UNCOMMON')
    ELSE (SELECT id FROM r WHERE code = 'COMMON')
  END,
  updated_at = NOW()
WHERE c.category_id = (SELECT id FROM cat)
  AND c.is_active = TRUE
  AND c.deleted_at IS NULL;

-- 3. Empty SPECIAL / edicion-radiante-gutacrew (reserved for future invented GutaCrew cards)
--    and relocate its 5 existing player-card artwork cards to tarjetas-de-agente (PLAYER_CARDS)
WITH special_cat AS (
  SELECT id FROM public.card_categories WHERE code = 'SPECIAL'
),
pc_cat AS (
  SELECT id FROM public.card_categories WHERE code = 'PLAYER_CARDS'
),
src_col AS (
  SELECT id FROM public.collections WHERE slug = 'edicion-radiante-gutacrew'
),
dst_col AS (
  SELECT id FROM public.collections WHERE slug = 'tarjetas-de-agente'
),
moved_cards AS (
  SELECT c.id, ROW_NUMBER() OVER (ORDER BY c.code) AS rn
  FROM public.cards c
  WHERE c.category_id = (SELECT id FROM special_cat)
    AND c.deleted_at IS NULL
),
max_slot AS (
  SELECT COALESCE(MAX(slot_number), 0) AS mx
  FROM public.collection_cards
  WHERE collection_id = (SELECT id FROM dst_col)
),
ins_dst AS (
  INSERT INTO public.collection_cards (collection_id, card_id, slot_number)
  SELECT (SELECT id FROM dst_col), mc.id, (SELECT mx FROM max_slot) + mc.rn
  FROM moved_cards mc
  ON CONFLICT (collection_id, card_id) DO NOTHING
),
del_src AS (
  DELETE FROM public.collection_cards
  WHERE collection_id = (SELECT id FROM src_col)
    AND card_id IN (SELECT id FROM moved_cards)
)
UPDATE public.cards
SET category_id = (SELECT id FROM pc_cat),
    updated_at = NOW()
WHERE id IN (SELECT id FROM moved_cards);

-- 4. Update collection covers & descriptions so every collection matches its exact category
UPDATE public.collections
SET cover_image_url = '/collections/especiales-cover.svg',
    description = 'Espacio reservado para cartas especiales inventadas exclusivamente para la comunidad GutaCrew (@gutaardo16_). Próximamente.',
    updated_at = NOW()
WHERE slug = 'edicion-radiante-gutacrew';

UPDATE public.collections
SET cover_image_url = 'https://media.valorant-api.com/flex/38dafc48-4668-6f70-1e8c-bf939841cf7e/displayicon.png',
    updated_at = NOW()
WHERE slug = 'flex-valorant';

UPDATE public.collections
SET cover_image_url = '/collections/titulos-cover.svg',
    updated_at = NOW()
WHERE slug = 'titulos-valorant';

-- 5. Make ALL 6 pack probabilities strictly progressive by Gutocoins cost (every pack sums to 10000 bps):
--    BASIC_PACK     (100 GC, 3 cards): 50% C / 25% U / 15% R /  8% E /  2% L
--    PREMIUM_PACK   (220 GC, 5 cards): 40% C / 26% U / 18% R / 12% E /  4% L
--    SPECIAL_PACK   (380 GC, 5 cards): 30% C / 25% U / 22% R / 16% E /  7% L (1 Rare+)
--    EVENT_PACK     (500 GC, 5 cards): 22% C / 23% U / 25% R / 20% E / 10% L (1 Rare+)
--    LEGENDARY_PACK (750 GC, 5 cards): 12% C / 18% U / 25% R / 28% E / 17% L (1 Epic+)
--    RADIANT_PACK  (1500 GC, 5 cards):  4% C / 10% U / 21% R / 35% E / 30% L (1 Epic+)
UPDATE public.packs
SET use_global_rarity_weights = FALSE,
    description = CASE code
      WHEN 'PREMIUM_PACK' THEN 'Sobre ampliado de 5 cartas con probabilidades mejoradas (12% Épica · 4% Legendaria). Ideal para acelerar tu álbum.'
      WHEN 'SPECIAL_PACK' THEN 'Sobre táctico de 5 cartas (16% Épica · 7% Legendaria) + 1 Rara o superior garantizada. También gratis al lanzar 500+ Bits en Twitch.'
      WHEN 'EVENT_PACK' THEN 'Sobre especial GutaCrew de 5 cartas (20% Épica · 10% Legendaria) + 1 Rara o superior garantizada.'
      WHEN 'LEGENDARY_PACK' THEN 'Sobre de alta gama de 5 cartas (28% Épica · 17% Legendaria) + 1 Épica o Legendaria garantizada.'
      WHEN 'RADIANT_PACK' THEN 'El sobre definitivo por encima de Legendario: 5 cartas con 30% Legendaria (15x sobre básico), 35% Épica y 1 Épica o Legendaria garantizada.'
      ELSE description
    END,
    updated_at = NOW()
WHERE code IN ('PREMIUM_PACK', 'SPECIAL_PACK', 'EVENT_PACK', 'LEGENDARY_PACK', 'RADIANT_PACK');

WITH desired(pack_code, rarity_code, weight_bps) AS (
  VALUES
    -- PREMIUM_PACK (220 GC) = 10000
    ('PREMIUM_PACK', 'COMMON', 4000),
    ('PREMIUM_PACK', 'UNCOMMON', 2600),
    ('PREMIUM_PACK', 'RARE', 1800),
    ('PREMIUM_PACK', 'EPIC', 1200),
    ('PREMIUM_PACK', 'LEGENDARY', 400),
    -- SPECIAL_PACK (380 GC) = 10000
    ('SPECIAL_PACK', 'COMMON', 3000),
    ('SPECIAL_PACK', 'UNCOMMON', 2500),
    ('SPECIAL_PACK', 'RARE', 2200),
    ('SPECIAL_PACK', 'EPIC', 1600),
    ('SPECIAL_PACK', 'LEGENDARY', 700),
    -- EVENT_PACK (500 GC) = 10000
    ('EVENT_PACK', 'COMMON', 2200),
    ('EVENT_PACK', 'UNCOMMON', 2300),
    ('EVENT_PACK', 'RARE', 2500),
    ('EVENT_PACK', 'EPIC', 2000),
    ('EVENT_PACK', 'LEGENDARY', 1000),
    -- LEGENDARY_PACK (750 GC) = 10000
    ('LEGENDARY_PACK', 'COMMON', 1200),
    ('LEGENDARY_PACK', 'UNCOMMON', 1800),
    ('LEGENDARY_PACK', 'RARE', 2500),
    ('LEGENDARY_PACK', 'EPIC', 2800),
    ('LEGENDARY_PACK', 'LEGENDARY', 1700),
    -- RADIANT_PACK (1500 GC) = 10000
    ('RADIANT_PACK', 'COMMON', 400),
    ('RADIANT_PACK', 'UNCOMMON', 1000),
    ('RADIANT_PACK', 'RARE', 2100),
    ('RADIANT_PACK', 'EPIC', 3500),
    ('RADIANT_PACK', 'LEGENDARY', 3000)
)
INSERT INTO public.pack_rarity_weights (pack_id, rarity_id, weight_bps)
SELECT p.id, r.id, d.weight_bps
FROM desired d
INNER JOIN public.packs p ON p.code = d.pack_code
INNER JOIN public.rarities r ON r.code = d.rarity_code
ON CONFLICT (pack_id, rarity_id) DO UPDATE
SET weight_bps = EXCLUDED.weight_bps;
