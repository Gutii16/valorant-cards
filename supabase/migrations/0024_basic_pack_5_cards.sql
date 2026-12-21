-- 0024_basic_pack_5_cards.sql
-- Adjust BASIC_PACK cards_count from 6 to 5 cards.

UPDATE public.packs
SET cards_count = 5,
    description = REPLACE(REPLACE(description, '6 cartas', '5 cartas'), '3 cartas', '5 cartas'),
    updated_at = NOW()
WHERE code = 'BASIC_PACK';
