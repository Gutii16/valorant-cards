-- 0012_amuletos_cover_hd.sql
-- Replace low-res 128x128 gun buddy collection cover with custom HD 16:9 studio cover.

UPDATE public.collections
SET cover_image_url = '/collections/amuletos-cover.jpg',
    updated_at = NOW()
WHERE slug = 'amuletos-valorant';
