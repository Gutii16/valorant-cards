-- 0026_allow_trade_any_card.sql
-- Allow users to trade any owned card (whether duplicate or single copy).

INSERT INTO public.system_settings (key, value, description, updated_at)
VALUES (
  'allow_trade_last_copy',
  'true'::jsonb,
  'Permite intercambiar cualquier carta del inventario (sea duplicada o última copia)',
  NOW()
)
ON CONFLICT (key) DO UPDATE
SET value = 'true'::jsonb,
    description = EXCLUDED.description,
    updated_at = NOW();
