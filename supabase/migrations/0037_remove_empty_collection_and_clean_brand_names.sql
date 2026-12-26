-- 0037_remove_empty_collection_and_clean_brand_names.sql
-- 1. Soft-delete empty collection 'edicion-radiante-gutacrew'
-- 2. Remove trademarked brand names from collection display names

UPDATE public.collections
SET is_active = FALSE,
    deleted_at = NOW(),
    updated_at = NOW()
WHERE slug = 'edicion-radiante-gutacrew';

UPDATE public.collections
SET name = 'Grafitis y Sprays',
    updated_at = NOW()
WHERE slug = 'grafitis-valorant';

UPDATE public.collections
SET name = 'Flex y Vaciles',
    updated_at = NOW()
WHERE slug = 'flex-valorant';
