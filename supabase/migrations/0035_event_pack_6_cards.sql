-- Migration 0035: Set EVENT_PACK (Pack Ascenso GutaCrew) to 6 cards

UPDATE public.packs
SET cards_count = 6,
    description = REPLACE(description, '5 cartas', '6 cartas'),
    updated_at = NOW()
WHERE code = 'EVENT_PACK';
