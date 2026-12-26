-- Migration 0032: Rename packs to Option 2 competitive rank-themed names
-- and switch pack covers to original copyright-free rank-palette SVG artworks.

UPDATE public.packs
SET name = 'Pack Recluta de Plata',
    image_url = '/packs/basic-pack.svg',
    updated_at = NOW()
WHERE code = 'BASIC_PACK';

UPDATE public.packs
SET name = 'Pack División Oro',
    image_url = '/packs/premium-pack.svg',
    updated_at = NOW()
WHERE code = 'PREMIUM_PACK';

UPDATE public.packs
SET name = 'Pack Élite Diamante',
    image_url = '/packs/special-pack.svg',
    updated_at = NOW()
WHERE code = 'SPECIAL_PACK';

UPDATE public.packs
SET name = 'Pack Ascenso GutaCrew',
    image_url = '/packs/event-pack.svg',
    updated_at = NOW()
WHERE code = 'EVENT_PACK';

UPDATE public.packs
SET name = 'Pack Sangre Inmortal',
    image_url = '/packs/legendary-pack.svg',
    updated_at = NOW()
WHERE code = 'LEGENDARY_PACK';

UPDATE public.packs
SET name = 'Pack Top 1 Radiante',
    image_url = '/packs/radiant-pack.svg',
    updated_at = NOW()
WHERE code = 'RADIANT_PACK';
