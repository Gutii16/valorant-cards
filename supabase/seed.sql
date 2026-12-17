-- ============================================================================
-- Seed Data: Initial Categories, Rarities, Collections, Cards, Packs & Settings
-- Safe to re-run (idempotent via ON CONFLICT DO NOTHING / DO UPDATE)
-- All card names & assets are 100% original GutaCrew tactical placeholders.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. System Settings
-- ----------------------------------------------------------------------------
INSERT INTO public.system_settings (key, value, description)
VALUES
  ('allow_trade_last_copy', 'false'::JSONB, 'Whether users can offer their final remaining copy of a card in P2P trades'),
  ('trade_ttl_hours', '72'::JSONB, 'Hours before a PENDING trade automatically expires'),
  ('welcome_bonus_gutocoins', '500'::JSONB, 'Initial Gutocoins credited on first Twitch login'),
  ('daily_claim_gutocoins', '150'::JSONB, 'Gutocoins awarded by the 24h daily claim'),
  ('eventsub_rewards_live_enabled', 'false'::JSONB, 'Master switch to enable live Twitch EventSub rewards once credentials/subscriptions are configured')
ON CONFLICT (key) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 2. Card Categories (9 initial categories)
-- ----------------------------------------------------------------------------
INSERT INTO public.card_categories (code, name, description, icon, sort_order)
VALUES
  ('AGENTS', 'Agentes', 'Operadores tácticos con roles y habilidades únicas.', 'user-check', 1),
  ('WEAPONS', 'Armas', 'Arsenal estándar de combate táctico.', 'crosshair', 2),
  ('WEAPON_SKINS', 'Skins de Armas', 'Acabados especiales y variantes visuales de armamento.', 'sparkles', 3),
  ('MAPS', 'Mapas', 'Escenarios tácticos y zonas de despliegue.', 'map', 4),
  ('PLAYER_CARDS', 'Tarjetas de Jugador', 'Ilustraciones coleccionables de perfil táctico.', 'id-card', 5),
  ('SPRAYS', 'Sprays', 'Emblemas e iconos gráficos de comunidad.', 'spray-can', 6),
  ('GUN_BUDDIES', 'Gun Buddies', 'Amuletos y colgantes coleccionables.', 'gem', 7),
  ('RANKS', 'Rangos', 'Insignias de progresión competitiva.', 'shield', 8),
  ('SPECIAL', 'Especiales', 'Ediciones limitadas, conmemorativas y exclusivas GutaCrew.', 'crown', 9)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 3. Rarities (Sum = 10000 bps = 100.00%)
-- ----------------------------------------------------------------------------
INSERT INTO public.rarities (code, name, rank_order, default_weight_bps, color_hex, effect_style, xp_new_card, xp_duplicate)
VALUES
  ('COMMON', 'Común', 1, 5000, '#94A3B8', 'matte', 20, 5),
  ('UNCOMMON', 'Poco Común', 2, 2500, '#22C55E', 'sheen', 40, 10),
  ('RARE', 'Rara', 3, 1500, '#38BDF8', 'foil', 80, 20),
  ('EPIC', 'Épica', 4, 800, '#C084FC', 'prismatic', 150, 40),
  ('LEGENDARY', 'Legendaria', 5, 200, '#FF2E4C', 'crimson-holo', 350, 100)
ON CONFLICT (code) DO NOTHING;

SELECT public.assert_global_rarity_weights_sum_10000();

-- ----------------------------------------------------------------------------
-- 4. Collections (Main Season 01 + GutaCrew Founders Special)
-- ----------------------------------------------------------------------------
INSERT INTO public.collections (slug, name, description, season, cover_image_url, counts_for_main_album)
VALUES
  (
    'protocolo-genesis-s01',
    'Protocolo Génesis — Temporada 01',
    'Colección principal fundacional de VALORANT COLLECTION para la comunidad GutaCrew. Reúne las 9 categorías tácticas con recursos originales reemplazables.',
    'S01',
    '/placeholders/card-emblem.svg',
    TRUE
  ),
  (
    'fundadores-gutacrew',
    'Edición Fundadores GutaCrew',
    'Colección conmemorativa de lanzamiento dedicada a los primeros miembros de la comunidad en Twitch.',
    'S01',
    '/placeholders/card-emblem.svg',
    FALSE
  )
ON CONFLICT (slug) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 5. Cards Catalog (27 original tactical placeholder cards across all 9 categories & 5 rarities)
-- ----------------------------------------------------------------------------
WITH card_seed(
  code, name, description, category_code, subcategory, rarity_code,
  season, counts_for_main_album, metadata, collection_slug, slot_number
) AS (
  VALUES
    -- AGENTS (4)
    ('GC-S01-001', 'Vanguard Alpha', 'Operador de primera línea especializado en ruptura táctica de posiciones fortificadas.', 'AGENTS', 'Duelista', 'LEGENDARY', 'S01', TRUE, '{"rol":"Duelista","sector":"Norte","edicion":"Génesis"}'::JSONB, 'protocolo-genesis-s01', 1),
    ('GC-S01-002', 'Sentinel Rook', 'Especialista en control perimetral y despliegue de escudos reactivos.', 'AGENTS', 'Centinela', 'EPIC', 'S01', TRUE, '{"rol":"Centinela","sector":"Bastión","edicion":"Génesis"}'::JSONB, 'protocolo-genesis-s01', 2),
    ('GC-S01-003', 'Echo Recon', 'Unidad de reconocimiento electrónico capaz de revelar objetivos tras cobertura.', 'AGENTS', 'Iniciador', 'RARE', 'S01', TRUE, '{"rol":"Iniciador","sector":"Órbita","edicion":"Génesis"}'::JSONB, 'protocolo-genesis-s01', 3),
    ('GC-S01-004', 'Nebula Smoke', 'Controlador táctico experto en cortinas térmicas y negación de visión.', 'AGENTS', 'Controlador', 'UNCOMMON', 'S01', TRUE, '{"rol":"Controlador","sector":"Bruma","edicion":"Génesis"}'::JSONB, 'protocolo-genesis-s01', 4),

    -- WEAPONS (3)
    ('GC-S01-005', 'Rifle V-17 Pulse', 'Fusil táctico de alta precisión con cadencia equilibrada a media distancia.', 'WEAPONS', 'Rifle', 'UNCOMMON', 'S01', TRUE, '{"calibre":"7.62mm","cadencia":"Media","alcance":"Largo"}'::JSONB, 'protocolo-genesis-s01', 5),
    ('GC-S01-006', 'Carabina Spectre-X', 'Subfusil compacto silenciado diseñado para incursiones rápidas.', 'WEAPONS', 'SMG', 'COMMON', 'S01', TRUE, '{"calibre":"9mm","silenciado":true,"movilidad":"Alta"}'::JSONB, 'protocolo-genesis-s01', 6),
    ('GC-S01-007', 'Francotirador Apex-09', 'Rifle antimaterial de cerrojo de alto impacto para control de líneas largas.', 'WEAPONS', 'Sniper', 'RARE', 'S01', TRUE, '{"calibre":".50","zoom":"Dual","impacto":"Crítico"}'::JSONB, 'protocolo-genesis-s01', 7),

    -- WEAPON_SKINS (3)
    ('GC-S01-008', 'Acabado Carmesí Protocolo', 'Edición reactiva forjada en grafito y núcleo carmesí con estela holográfica.', 'WEAPON_SKINS', 'Reactiva', 'LEGENDARY', 'S01', TRUE, '{"acabado":"Carmesí Holo","variantes":4,"efecto":"Finalizador"}'::JSONB, 'protocolo-genesis-s01', 8),
    ('GC-S01-009', 'Acabado Obsidiana Carbono', 'Chasis mate de fibra táctica con líneas de telemetría blanca.', 'WEAPON_SKINS', 'Táctica', 'EPIC', 'S01', TRUE, '{"acabado":"Carbono Mate","variantes":3}'::JSONB, 'protocolo-genesis-s01', 9),
    ('GC-S01-010', 'Acabado Titanio Urbano', 'Pintura industrial de campaña resistente a climas extremos.', 'WEAPON_SKINS', 'Estándar', 'COMMON', 'S01', TRUE, '{"acabado":"Industrial","variantes":1}'::JSONB, 'protocolo-genesis-s01', 10),

    -- MAPS (3)
    ('GC-S01-011', 'Sector Obsidiana', 'Complejo subterráneo de comunicaciones con tres rutas de flanqueo.', 'MAPS', 'Complejo', 'RARE', 'S01', TRUE, '{"sitios":2,"bioma":"Nocturno","coordenadas":"40.4N"}'::JSONB, 'protocolo-genesis-s01', 11),
    ('GC-S01-012', 'Puerto Aegis', 'Terminal portuaria de contenedores con líneas verticales abiertas.', 'MAPS', 'Costero', 'UNCOMMON', 'S01', TRUE, '{"sitios":2,"bioma":"Puerto","clima":"Niebla"}'::JSONB, 'protocolo-genesis-s01', 12),
    ('GC-S01-013', 'Base Heliópolis', 'Estación solar en desierto árido con pasillos cerrados y rotación veloz.', 'MAPS', 'Árido', 'COMMON', 'S01', TRUE, '{"sitios":3,"bioma":"Desierto"}'::JSONB, 'protocolo-genesis-s01', 13),

    -- PLAYER_CARDS (3)
    ('GC-S01-014', 'Estandarte Horizonte Rojo', 'Tarjeta panorámica conmemorativa de la primera operación de temporada.', 'PLAYER_CARDS', 'Temporada', 'EPIC', 'S01', TRUE, '{"formato":"Panorámica","artista":"GutaCrew Studio"}'::JSONB, 'protocolo-genesis-s01', 14),
    ('GC-S01-015', 'Silueta Nocturna', 'Tarjeta táctica minimalista en blanco y grafito.', 'PLAYER_CARDS', 'Minimal', 'UNCOMMON', 'S01', TRUE, '{"formato":"Estándar","artista":"GutaCrew Studio"}'::JSONB, 'protocolo-genesis-s01', 15),
    ('GC-S01-016', 'Identificador Recluta S01', 'Credencial básica de entrada al archivo de coleccionistas.', 'PLAYER_CARDS', 'Básica', 'COMMON', 'S01', TRUE, '{"formato":"Credencial"}'::JSONB, 'protocolo-genesis-s01', 16),

    -- SPRAYS (2)
    ('GC-S01-017', 'Spray Clutch Imposible', 'Emblema gráfico para celebrar rondas ganadas 1 contra 5 en directo.', 'SPRAYS', 'Comunidad', 'RARE', 'S01', TRUE, '{"animado":false,"tema":"Clutch"}'::JSONB, 'protocolo-genesis-s01', 17),
    ('GC-S01-018', 'Spray Señal Táctica', 'Marca rápida de coordinación en mapa.', 'SPRAYS', 'Táctico', 'COMMON', 'S01', TRUE, '{"animado":false,"tema":"Señal"}'::JSONB, 'protocolo-genesis-s01', 18),

    -- GUN_BUDDIES (2)
    ('GC-S01-019', 'Amuleto Núcleo Carmesí', 'Colgante cristalizado que vibra con energía táctica.', 'GUN_BUDDIES', 'Cristal', 'EPIC', 'S01', TRUE, '{"material":"Cristal Carmesí"}'::JSONB, 'protocolo-genesis-s01', 19),
    ('GC-S01-020', 'Amuleto Placa Guta', 'Chapa metálica grabada con el código de escuadrón.', 'GUN_BUDDIES', 'Metálico', 'COMMON', 'S01', TRUE, '{"material":"Acero Grafito"}'::JSONB, 'protocolo-genesis-s01', 20),

    -- RANKS (2)
    ('GC-S01-021', 'Insignia Apex Carmesí', 'Máxima distinción competitiva del circuito táctico.', 'RANKS', 'Élite', 'LEGENDARY', 'S01', TRUE, '{"division":"Máxima","temporada":"S01"}'::JSONB, 'protocolo-genesis-s01', 21),
    ('GC-S01-022', 'Insignia Vanguardia Plata', 'Distintivo de ascenso en partidas clasificatorias.', 'RANKS', 'Intermedia', 'COMMON', 'S01', TRUE, '{"division":"Media","temporada":"S01"}'::JSONB, 'protocolo-genesis-s01', 22),

    -- SPECIAL (2 main + 3 founders collection)
    ('GC-S01-023', 'Protocolo 00 — Reliquia', 'Carta especial holográfica que cierra el archivo principal de Temporada 01.', 'SPECIAL', 'Reliquia', 'RARE', 'S01', TRUE, '{"numerada":true,"serie":"Génesis"}'::JSONB, 'protocolo-genesis-s01', 23),
    ('GC-S01-024', 'Emblema GutaCrew S01', 'Sello oficial de la comunidad para coleccionistas del archivo Génesis.', 'SPECIAL', 'Comunidad', 'UNCOMMON', 'S01', TRUE, '{"comunidad":"GutaCrew"}'::JSONB, 'protocolo-genesis-s01', 24),

    -- Founders Special Collection (non-main album)
    ('GC-FND-001', 'Fundador Carmesí #01', 'Carta exclusiva de la edición fundadores para la comunidad GutaCrew.', 'SPECIAL', 'Fundador', 'LEGENDARY', 'S01', FALSE, '{"exclusiva":true,"edicion":"Fundadores"}'::JSONB, 'fundadores-gutacrew', 1),
    ('GC-FND-002', 'Escudo del Directo', 'Insignia conmemorativa de las noches de stream en Twitch.', 'PLAYER_CARDS', 'Fundador', 'EPIC', 'S01', FALSE, '{"exclusiva":true,"edicion":"Fundadores"}'::JSONB, 'fundadores-gutacrew', 2),
    ('GC-FND-003', 'Insignia Raid GutaCrew', 'Recuerdo coleccionable de los primeros raids comunitarios.', 'SPRAYS', 'Fundador', 'RARE', 'S01', FALSE, '{"exclusiva":true,"edicion":"Fundadores"}'::JSONB, 'fundadores-gutacrew', 3)
)
INSERT INTO public.cards (
  code, name, description, category_id, subcategory, rarity_id,
  front_image_url, back_image_url, season, counts_for_main_album, metadata
)
SELECT
  s.code,
  s.name,
  s.description,
  cat.id,
  s.subcategory,
  rar.id,
  '/placeholders/card-emblem.svg',
  '/placeholders/card-back.svg',
  s.season,
  s.counts_for_main_album,
  s.metadata
FROM card_seed s
JOIN public.card_categories cat ON cat.code = s.category_code
JOIN public.rarities rar ON rar.code = s.rarity_code
ON CONFLICT (code) DO NOTHING;

-- Assign cards into their ordered collection slots
WITH slot_seed(card_code, collection_slug, slot_number) AS (
  VALUES
    ('GC-S01-001', 'protocolo-genesis-s01', 1),
    ('GC-S01-002', 'protocolo-genesis-s01', 2),
    ('GC-S01-003', 'protocolo-genesis-s01', 3),
    ('GC-S01-004', 'protocolo-genesis-s01', 4),
    ('GC-S01-005', 'protocolo-genesis-s01', 5),
    ('GC-S01-006', 'protocolo-genesis-s01', 6),
    ('GC-S01-007', 'protocolo-genesis-s01', 7),
    ('GC-S01-008', 'protocolo-genesis-s01', 8),
    ('GC-S01-009', 'protocolo-genesis-s01', 9),
    ('GC-S01-010', 'protocolo-genesis-s01', 10),
    ('GC-S01-011', 'protocolo-genesis-s01', 11),
    ('GC-S01-012', 'protocolo-genesis-s01', 12),
    ('GC-S01-013', 'protocolo-genesis-s01', 13),
    ('GC-S01-014', 'protocolo-genesis-s01', 14),
    ('GC-S01-015', 'protocolo-genesis-s01', 15),
    ('GC-S01-016', 'protocolo-genesis-s01', 16),
    ('GC-S01-017', 'protocolo-genesis-s01', 17),
    ('GC-S01-018', 'protocolo-genesis-s01', 18),
    ('GC-S01-019', 'protocolo-genesis-s01', 19),
    ('GC-S01-020', 'protocolo-genesis-s01', 20),
    ('GC-S01-021', 'protocolo-genesis-s01', 21),
    ('GC-S01-022', 'protocolo-genesis-s01', 22),
    ('GC-S01-023', 'protocolo-genesis-s01', 23),
    ('GC-S01-024', 'protocolo-genesis-s01', 24),
    ('GC-FND-001', 'fundadores-gutacrew', 1),
    ('GC-FND-002', 'fundadores-gutacrew', 2),
    ('GC-FND-003', 'fundadores-gutacrew', 3)
)
INSERT INTO public.collection_cards (collection_id, card_id, slot_number)
SELECT col.id, c.id, ss.slot_number
FROM slot_seed ss
JOIN public.collections col ON col.slug = ss.collection_slug
JOIN public.cards c ON c.code = ss.card_code
ON CONFLICT (collection_id, card_id) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 6. Base Packs (5 initial pack types) & Default Pools
-- ----------------------------------------------------------------------------
INSERT INTO public.packs (
  code, pack_type, name, description, cards_count, cost_gutocoins,
  use_global_rarity_weights, guaranteed_min_rarity_id, guaranteed_slots
)
VALUES
  (
    'BASIC_PACK', 'BASIC_PACK', 'Sobre Táctico Básico',
    '3 cartas del catálogo estándar con distribución base de rarezas.',
    3, 100, TRUE, NULL, 0
  ),
  (
    'PREMIUM_PACK', 'PREMIUM_PACK', 'Sobre Operativo Premium',
    '5 cartas del catálogo estándar ideales para acelerar tu álbum.',
    5, 220, TRUE, NULL, 0
  ),
  (
    'SPECIAL_PACK', 'SPECIAL_PACK', 'Sobre Protocolo Especial',
    '5 cartas con al menos 1 carta Rara o superior garantizada.',
    5, 380, TRUE, (SELECT id FROM public.rarities WHERE code = 'RARE'), 1
  ),
  (
    'LEGENDARY_PACK', 'LEGENDARY_PACK', 'Sobre Carmesí Legendario',
    '5 cartas con probabilidades mejoradas para Épicas y Legendarias.',
    5, 750, FALSE, (SELECT id FROM public.rarities WHERE code = 'EPIC'), 1
  ),
  (
    'EVENT_PACK', 'EVENT_PACK', 'Sobre de Evento GutaCrew',
    'Sobre conmemorativo reservado para campañas y eventos temporales.',
    5, 500, TRUE, (SELECT id FROM public.rarities WHERE code = 'RARE'), 1
  )
ON CONFLICT (code) DO NOTHING;

-- Custom improved weights for LEGENDARY_PACK (sum = 10000 bps)
INSERT INTO public.pack_rarity_weights (pack_id, rarity_id, weight_bps)
SELECT p.id, r.id, w.weight_bps
FROM public.packs p
CROSS JOIN (
  VALUES
    ('COMMON', 1500),
    ('UNCOMMON', 2500),
    ('RARE', 3000),
    ('EPIC', 2000),
    ('LEGENDARY', 1000)
) AS w(rarity_code, weight_bps)
JOIN public.rarities r ON r.code = w.rarity_code
WHERE p.code = 'LEGENDARY_PACK'
ON CONFLICT (pack_id, rarity_id) DO NOTHING;

-- Connect base packs to Protocolo Génesis S01 collection pool (idempotent)
INSERT INTO public.pack_card_pools (pack_id, collection_id, weight_multiplier)
SELECT p.id, col.id, 100
FROM public.packs p
JOIN public.collections col ON col.slug = 'protocolo-genesis-s01'
WHERE p.code IN ('BASIC_PACK', 'PREMIUM_PACK', 'SPECIAL_PACK', 'LEGENDARY_PACK')
  AND NOT EXISTS (
    SELECT 1 FROM public.pack_card_pools existing
    WHERE existing.pack_id = p.id AND existing.collection_id = col.id
  );

-- Connect EVENT_PACK to Founders collection
INSERT INTO public.pack_card_pools (pack_id, collection_id, weight_multiplier)
SELECT p.id, col.id, 100
FROM public.packs p
JOIN public.collections col ON col.slug = 'fundadores-gutacrew'
WHERE p.code = 'EVENT_PACK'
  AND NOT EXISTS (
    SELECT 1 FROM public.pack_card_pools existing
    WHERE existing.pack_id = p.id AND existing.collection_id = col.id
  );

-- ----------------------------------------------------------------------------
-- 7. Initial Achievements (6 core achievements)
-- ----------------------------------------------------------------------------
INSERT INTO public.achievements (code, name, description, icon, rule_type, rule_config, reward_gutocoins, reward_xp)
VALUES
  ('FIRST_CARD', 'Primer Despliegue', 'Descubre tu primera carta coleccionable.', 'sparkles', 'UNIQUE_CARDS_COUNT', '{"threshold": 1}'::JSONB, 100, 50),
  ('FIRST_LEGENDARY', 'Protocolo Carmesí', 'Consigue tu primera carta de rareza Legendaria.', 'crown', 'LEGENDARY_CARDS_COUNT', '{"threshold": 1}'::JSONB, 300, 200),
  ('FIRST_ALBUM_COMPLETED', 'Coleccionista Maestro', 'Completa el 100% de tu primera colección principal.', 'trophy', 'COMPLETED_COLLECTIONS_COUNT', '{"threshold": 1}'::JSONB, 1000, 500),
  ('CARDS_100', 'Centurión Táctico', 'Descubre 100 cartas únicas en tu álbum.', 'award', 'UNIQUE_CARDS_COUNT', '{"threshold": 100}'::JSONB, 500, 300),
  ('CARDS_500', 'Archivo Definitivo', 'Descubre 500 cartas únicas en tu álbum.', 'medal', 'UNIQUE_CARDS_COUNT', '{"threshold": 500}'::JSONB, 2000, 1000),
  ('COMPLETE_AGENTS', 'Escuadrón Completo', 'Completa todas las cartas activas de la categoría Agentes.', 'users', 'COMPLETE_CATEGORY', '{"categoryCode": "AGENTS"}'::JSONB, 600, 350)
ON CONFLICT (code) DO NOTHING;

-- ----------------------------------------------------------------------------
-- 8. Launch Temporal Community Event (GutaCrew Season 01)
-- ----------------------------------------------------------------------------
INSERT INTO public.events (slug, name, description, starts_at, ends_at, participation_rules, is_active)
VALUES (
  'operacion-genesis-gutacrew',
  'Operación Génesis — Lanzamiento GutaCrew',
  'Evento temporal de inauguración de VALORANT COLLECTION. Reclama Gutocoins extra y desbloquea la insignia conmemorativa de Fundadores.',
  NOW() - INTERVAL '1 day',
  NOW() + INTERVAL '60 days',
  '{"minLevel": 1}'::JSONB,
  TRUE
)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.event_rewards (event_id, reward_type, reward_config, max_claims_per_user, global_cap, is_active)
SELECT e.id, 'GUTOCOINS', '{"amount": 250, "label": "250 Gutocoins de Lanzamiento"}'::JSONB, 1, 5000, TRUE
FROM public.events e
WHERE e.slug = 'operacion-genesis-gutacrew'
  AND NOT EXISTS (
    SELECT 1 FROM public.event_rewards r
    WHERE r.event_id = e.id AND r.reward_type = 'GUTOCOINS'
  );

INSERT INTO public.event_rewards (event_id, reward_type, reward_config, max_claims_per_user, global_cap, is_active)
SELECT e.id, 'CARD', '{"cardCode": "GC-FND-003", "label": "Carta Exclusiva: Insignia Raid GutaCrew"}'::JSONB, 1, 5000, TRUE
FROM public.events e
WHERE e.slug = 'operacion-genesis-gutacrew'
  AND NOT EXISTS (
    SELECT 1 FROM public.event_rewards r
    WHERE r.event_id = e.id AND r.reward_type = 'CARD'
  );

-- ----------------------------------------------------------------------------
-- 9. Default Twitch EventSub Reward Rules (Disabled by default until setup)
-- ----------------------------------------------------------------------------
INSERT INTO public.twitch_reward_rules (
  event_type, name, is_enabled, conditions, reward_type, reward_config, cooldown_seconds
)
SELECT v.event_type, v.name, FALSE, v.conditions, v.reward_type, v.reward_config, v.cooldown_seconds
FROM (
  VALUES
    ('channel.follow', 'Nuevo Seguidor GutaCrew', '{}'::JSONB, 'GUTOCOINS', '{"amount": 100}'::JSONB, 86400),
    ('channel.subscribe', 'Nueva Suscripción al Canal', '{"minTier": 1000}'::JSONB, 'GUTOCOINS', '{"amount": 350}'::JSONB, 0),
    ('channel.subscription.message', 'Resuscripción con Mensaje', '{"minTier": 1000}'::JSONB, 'GUTOCOINS', '{"amount": 350}'::JSONB, 0),
    ('channel.raid', 'Raid Comunitario (mín. 5 viewers)', '{"minViewers": 5}'::JSONB, 'GUTOCOINS', '{"amount": 400}'::JSONB, 3600)
) AS v(event_type, name, conditions, reward_type, reward_config, cooldown_seconds)
WHERE NOT EXISTS (
  SELECT 1 FROM public.twitch_reward_rules r
  WHERE r.event_type = v.event_type AND r.name = v.name
);
