-- 0016_watch_time_and_battle_pass_collection.sql
-- 1) Add watch-time stream reward settings (+25 GC every 30 min watching @gutaardo16_ LIVE)
-- 2) Create dedicated "Pases de Batalla y Tarjetas Históricas" collection and wire it into all 5 pack pools

BEGIN;

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES
  (
    'watch_time_reward_gc',
    '25'::jsonb,
    'Gutocoins otorgados por cada bloque de tiempo viendo el directo de @gutaardo16_ en Twitch.',
    NOW()
  ),
  (
    'watch_time_interval_minutes',
    '30'::jsonb,
    'Intervalo en minutos de visionado en directo para recibir la recompensa de Gutocoins.',
    NOW()
  )
ON CONFLICT (key) DO UPDATE
SET value = EXCLUDED.value,
    description = EXCLUDED.description,
    updated_at = NOW();

INSERT INTO public.collections (
  slug,
  name,
  description,
  season,
  cover_image_url,
  counts_for_main_album,
  is_active
)
VALUES (
  'pases-de-batalla',
  'Pases de Batalla — Ep. 1 hasta Hoy',
  'Todas las tarjetas históricas de Pases de Batalla, Epílogos, Actos y colecciones oficiales desde el Episodio 1 Acto 1 de VALORANT hasta la temporada actual.',
  'HISTÓRICO',
  'https://media.valorant-api.com/playercards/f66d1193-4e28-c915-7e2f-e9a014e577e0/largeart.png',
  TRUE,
  TRUE
)
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    is_active = TRUE,
    deleted_at = NULL,
    updated_at = NOW();

-- Link pases-de-batalla collection to all 5 active packs so every Battle Pass card is pullable
INSERT INTO public.pack_card_pools (pack_id, collection_id, card_id, weight_multiplier)
SELECT p.id, col.id, NULL, 100
FROM public.packs p
CROSS JOIN public.collections col
WHERE col.slug = 'pases-de-batalla'
  AND p.code IN ('BASIC_PACK', 'PREMIUM_PACK', 'SPECIAL_PACK', 'LEGENDARY_PACK', 'EVENT_PACK')
  AND NOT EXISTS (
    SELECT 1 FROM public.pack_card_pools existing
    WHERE existing.pack_id = p.id AND existing.collection_id = col.id
  );

COMMIT;
