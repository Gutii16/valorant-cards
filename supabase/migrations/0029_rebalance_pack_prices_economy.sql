-- 0029_rebalance_pack_prices_economy.sql
-- Rebalance pack Gutocoins prices for 5-card BASIC_PACK + duplicate bias so
-- buying packs & recycling duplicates can never be a positive-EV money loop:
--   BASIC_PACK:     100 -> 160 GC
--   PREMIUM_PACK:   220 -> 260 GC
--   SPECIAL_PACK:   380 -> 420 GC
--   EVENT_PACK:     500 -> 580 GC
--   LEGENDARY_PACK: 750 -> 900 GC
--   RADIANT_PACK:  1500 -> 1600 GC

UPDATE public.packs
SET cost_gutocoins = CASE code
      WHEN 'BASIC_PACK' THEN 160
      WHEN 'PREMIUM_PACK' THEN 260
      WHEN 'SPECIAL_PACK' THEN 420
      WHEN 'EVENT_PACK' THEN 580
      WHEN 'LEGENDARY_PACK' THEN 900
      WHEN 'RADIANT_PACK' THEN 1600
      ELSE cost_gutocoins
    END,
    updated_at = NOW()
WHERE code IN (
  'BASIC_PACK',
  'PREMIUM_PACK',
  'SPECIAL_PACK',
  'EVENT_PACK',
  'LEGENDARY_PACK',
  'RADIANT_PACK'
);
