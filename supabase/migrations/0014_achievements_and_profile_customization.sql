-- 0014_achievements_and_profile_customization.sql
-- 1) Editable collector profile customization fields (while avatar_url, username & display_name remain strictly synced with Twitch)
-- 2) Expanded catalog of 27 collector achievements with Gutocoins & XP rewards

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS favorite_agent TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS favorite_role TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS collector_title TEXT NOT NULL DEFAULT '';

-- Upsert 27 Collector Achievements with Gutocoins rewards
INSERT INTO public.achievements (code, name, description, icon, rule_type, rule_config, reward_gutocoins, reward_xp, is_active)
VALUES
  -- Descubrimiento de cartas únicas
  ('FIRST_CARD', 'Primer Despliegue', 'Descubre tu primera carta coleccionable en el álbum.', 'sparkles', 'UNIQUE_CARDS_COUNT', '{"threshold":1}'::jsonb, 100, 50, TRUE),
  ('CARDS_10', 'Recluta GutaCrew', 'Reúne 10 cartas únicas en tu álbum digital.', 'book-open', 'UNIQUE_CARDS_COUNT', '{"threshold":10}'::jsonb, 150, 80, TRUE),
  ('CARDS_25', 'Explorador Táctico', 'Descubre 25 cartas únicas del universo VALORANT.', 'compass', 'UNIQUE_CARDS_COUNT', '{"threshold":25}'::jsonb, 250, 120, TRUE),
  ('CARDS_50', 'Veterano del Protocolo', 'Alcanza 50 cartas únicas en tu colección personal.', 'shield', 'UNIQUE_CARDS_COUNT', '{"threshold":50}'::jsonb, 400, 200, TRUE),
  ('CARDS_100', 'Centurión Táctico', 'Descubre 100 cartas únicas en tu álbum.', 'award', 'UNIQUE_CARDS_COUNT', '{"threshold":100}'::jsonb, 600, 300, TRUE),
  ('CARDS_200', 'Archivista de Élite', 'Supera las 200 cartas únicas descubiertas.', 'layers', 'UNIQUE_CARDS_COUNT', '{"threshold":200}'::jsonb, 1000, 500, TRUE),
  ('CARDS_300', 'Leyenda del Álbum', 'Reúne 300 cartas únicas en tu colección.', 'star', 'UNIQUE_CARDS_COUNT', '{"threshold":300}'::jsonb, 1500, 750, TRUE),
  ('CARDS_400', 'Guardián Radiante', 'Alcanza 400 cartas únicas descubiertas.', 'flame', 'UNIQUE_CARDS_COUNT', '{"threshold":400}'::jsonb, 2500, 1000, TRUE),
  ('CARDS_500', 'Archivo Definitivo', 'Descubre 450 cartas únicas y domina casi todo el catálogo HD.', 'crown', 'UNIQUE_CARDS_COUNT', '{"threshold":450}'::jsonb, 3500, 1500, TRUE),

  -- Cartas Legendarias
  ('FIRST_LEGENDARY', 'Protocolo Carmesí', 'Consigue tu primera carta de rareza Legendaria.', 'crown', 'LEGENDARY_CARDS_COUNT', '{"threshold":1}'::jsonb, 300, 200, TRUE),
  ('LEGENDARY_5', 'Cazador de Reliquias', 'Consigue 5 cartas Legendarias diferentes.', 'gem', 'LEGENDARY_CARDS_COUNT', '{"threshold":5}'::jsonb, 750, 400, TRUE),
  ('LEGENDARY_15', 'Aura Inmortal', 'Reúne 15 cartas Legendarias en tu álbum.', 'zap', 'LEGENDARY_CARDS_COUNT', '{"threshold":15}'::jsonb, 1500, 750, TRUE),
  ('LEGENDARY_30', 'Emperador Radiante', 'Consigue 30 cartas Legendarias distintas.', 'trophy', 'LEGENDARY_CARDS_COUNT', '{"threshold":30}'::jsonb, 3000, 1200, TRUE),

  -- Sobres abiertos (Web + !pack)
  ('PACKS_5', 'Calentando Motores', 'Abre tus primeros 5 sobres en la web o con !pack.', 'package', 'PACKS_OPENED_COUNT', '{"threshold":5}'::jsonb, 150, 75, TRUE),
  ('PACKS_25', 'Adict@ al !pack', 'Abre un total de 25 sobres coleccionables.', 'package', 'PACKS_OPENED_COUNT', '{"threshold":25}'::jsonb, 400, 200, TRUE),
  ('PACKS_100', 'Maestro de Sobres', 'Abre 100 sobres en la comunidad GutaCrew.', 'package', 'PACKS_OPENED_COUNT', '{"threshold":100}'::jsonb, 1000, 500, TRUE),
  ('PACKS_250', 'Fiebre GutaCrew', 'Abre 250 sobres entre la web y el chat de Twitch.', 'package', 'PACKS_OPENED_COUNT', '{"threshold":250}'::jsonb, 2000, 900, TRUE),

  -- Categorías completas
  ('COMPLETE_AGENTS', 'Escuadrón Completo', 'Completa todas las cartas activas de Agentes.', 'users', 'COMPLETE_CATEGORY', '{"categoryCode":"AGENTS"}'::jsonb, 800, 400, TRUE),
  ('COMPLETE_WEAPONS', 'Armería al Completo', 'Reúne todas las armas base del arsenal de VALORANT.', 'crosshair', 'COMPLETE_CATEGORY', '{"categoryCode":"WEAPONS"}'::jsonb, 700, 350, TRUE),
  ('COMPLETE_MAPS', 'Estratega Global', 'Consigue todos los mapas activos del catálogo.', 'map', 'COMPLETE_CATEGORY', '{"categoryCode":"MAPS"}'::jsonb, 750, 350, TRUE),
  ('COMPLETE_RANKS', 'Camino a Radiante', 'Colecciona todos los rangos competitivos de Hierro a Radiante.', 'medal', 'COMPLETE_CATEGORY', '{"categoryCode":"RANKS"}'::jsonb, 900, 450, TRUE),
  ('COMPLETE_GUN_BUDDIES', 'Coleccionista de Amuletos', 'Consigue todos los amuletos de arma (Gun Buddies).', 'sparkles', 'COMPLETE_CATEGORY', '{"categoryCode":"GUN_BUDDIES"}'::jsonb, 1200, 600, TRUE),
  ('COMPLETE_SPRAYS', 'Artista Urbano', 'Desbloquea todos los grafitis y sprays del catálogo.', 'palette', 'COMPLETE_CATEGORY', '{"categoryCode":"SPRAYS"}'::jsonb, 1200, 600, TRUE),

  -- Colecciones completas y nivel
  ('FIRST_ALBUM_COMPLETED', 'Coleccionista Maestro', 'Completa el 100% de tu primera colección.', 'trophy', 'COMPLETED_COLLECTIONS_COUNT', '{"threshold":1}'::jsonb, 1000, 500, TRUE),
  ('COLLECTIONS_3', 'Dominio Total', 'Completa el 100% de 3 colecciones diferentes.', 'trophy', 'COMPLETED_COLLECTIONS_COUNT', '{"threshold":3}'::jsonb, 2000, 900, TRUE),
  ('LEVEL_10', 'Agente Experimentado', 'Alcanza el Nivel 10 como coleccionista de GutaCrew.', 'trending-up', 'LEVEL_REACHED', '{"threshold":10}'::jsonb, 500, 0, TRUE),
  ('LEVEL_25', 'Rango Inmortal GutaCrew', 'Alcanza el Nivel 25 como coleccionista de GutaCrew.', 'trending-up', 'LEVEL_REACHED', '{"threshold":25}'::jsonb, 1500, 0, TRUE)
ON CONFLICT (code) DO UPDATE
SET name = EXCLUDED.name,
    description = EXCLUDED.description,
    icon = EXCLUDED.icon,
    rule_type = EXCLUDED.rule_type,
    rule_config = EXCLUDED.rule_config,
    reward_gutocoins = EXCLUDED.reward_gutocoins,
    reward_xp = EXCLUDED.reward_xp,
    is_active = TRUE,
    deleted_at = NULL,
    updated_at = NOW();
