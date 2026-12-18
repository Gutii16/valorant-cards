-- 0019_presence_visits_titles_flex.sql
-- 1) Live presence (online viewers + logged-in Twitch users) and site visit/click counters
-- 2) New TITLES and FLEX categories + collections linked to all 6 packs

BEGIN;

CREATE TABLE IF NOT EXISTS public.site_presence (
  visitor_id      TEXT PRIMARY KEY,
  user_id         UUID REFERENCES public.users(id) ON DELETE SET NULL,
  twitch_username TEXT,
  display_name    TEXT,
  current_path    TEXT NOT NULL DEFAULT '/',
  last_seen_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_presence_last_seen
  ON public.site_presence (last_seen_at DESC);

ALTER TABLE public.site_presence ENABLE ROW LEVEL SECURITY;

CREATE TABLE IF NOT EXISTS public.site_metrics (
  key           TEXT PRIMARY KEY,
  value_bigint  BIGINT NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.site_metrics ENABLE ROW LEVEL SECURITY;

INSERT INTO public.site_metrics (key, value_bigint)
VALUES
  ('total_page_views', 0),
  ('total_clicks', 0)
ON CONFLICT (key) DO NOTHING;

-- New Categories: TITLES (Títulos) and FLEX (Flex / Vaciles)
INSERT INTO public.card_categories (code, name, icon, sort_order, is_active)
VALUES
  ('TITLES', 'Títulos', 'tag', 10, TRUE),
  ('FLEX', 'Flex', 'sparkles', 11, TRUE)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    icon = EXCLUDED.icon,
    sort_order = EXCLUDED.sort_order,
    is_active = TRUE;

-- New Collections for Titles and Flex
INSERT INTO public.collections (slug, name, description, season, cover_image_url, counts_for_main_album, is_active)
VALUES
  (
    'titulos-valorant',
    'Títulos de Jugador — Colección Completa',
    'Todos los títulos oficiales de jugador de VALORANT desde la Beta Cerrada y Episodio 1 hasta hoy.',
    'HISTÓRICO',
    'https://media.valorant-api.com/playercards/2950e0cb-414f-09b6-0dbe-45b3595d82e0/wideart.png',
    TRUE,
    TRUE
  ),
  (
    'flex-valorant',
    'Flex y Vaciles de VALORANT',
    'Todos los cosméticos Flex (Vaciles) oficiales de VALORANT en alta definición.',
    'HISTÓRICO',
    'https://media.valorant-api.com/playercards/5e86e82b-443c-e969-ae13-f4be9e085f95/wideart.png',
    TRUE,
    TRUE
  )
ON CONFLICT (slug) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    cover_image_url = EXCLUDED.cover_image_url,
    is_active = TRUE,
    deleted_at = NULL,
    updated_at = NOW();

-- Link both new collections to all 6 packs
INSERT INTO public.pack_card_pools (pack_id, collection_id, card_id, weight_multiplier)
SELECT p.id, col.id, NULL, 100
FROM public.packs p
CROSS JOIN public.collections col
WHERE col.slug IN ('titulos-valorant', 'flex-valorant')
  AND p.is_active = TRUE
  AND p.deleted_at IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM public.pack_card_pools existing
    WHERE existing.pack_id = p.id AND existing.collection_id = col.id
  );

COMMIT;
