-- 0018_fix_collection_covers.sql
-- Replace 404 cover URL on edicion-radiante-gutacrew & pases-de-batalla with verified 200 OK HD wideArt banners.

UPDATE public.collections
SET cover_image_url = CASE slug
  WHEN 'edicion-radiante-gutacrew' THEN 'https://media.valorant-api.com/playercards/4b8e7084-4df0-5f39-8c02-0e8035849195/wideart.png'
  WHEN 'pases-de-batalla' THEN 'https://media.valorant-api.com/playercards/f0196638-47a9-c2da-7665-f599e3d930ad/wideart.png'
  WHEN 'tarjetas-de-agente' THEN 'https://media.valorant-api.com/playercards/3432dc3d-47da-4675-67ae-53adb1fdad5e/wideart.png'
  ELSE cover_image_url
END,
updated_at = NOW()
WHERE slug IN ('edicion-radiante-gutacrew', 'pases-de-batalla', 'tarjetas-de-agente');
