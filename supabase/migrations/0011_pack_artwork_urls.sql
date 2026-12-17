-- 0011_pack_artwork_urls.sql
-- Wire custom 3D foil booster pack renders stored in /public/packs/ into the packs catalog.

UPDATE public.packs
SET image_url = CASE code
  WHEN 'BASIC_PACK' THEN '/packs/basic-pack.jpg'
  WHEN 'PREMIUM_PACK' THEN '/packs/premium-pack.jpg'
  WHEN 'SPECIAL_PACK' THEN '/packs/special-pack.jpg'
  WHEN 'LEGENDARY_PACK' THEN '/packs/legendary-pack.jpg'
  WHEN 'EVENT_PACK' THEN '/packs/event-pack.jpg'
  ELSE image_url
END,
updated_at = NOW()
WHERE code IN ('BASIC_PACK', 'PREMIUM_PACK', 'SPECIAL_PACK', 'LEGENDARY_PACK', 'EVENT_PACK');
