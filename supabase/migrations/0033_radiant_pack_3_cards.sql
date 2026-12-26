-- Migration 0033: Set RADIANT_PACK (Pack Top 1 Radiante) to 3 cards

UPDATE public.packs
SET cards_count = 3,
    description = REPLACE(description, '4 cartas', '3 cartas'),
    updated_at = NOW()
WHERE code = 'RADIANT_PACK';
