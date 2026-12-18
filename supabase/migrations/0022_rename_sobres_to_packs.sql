-- Migration 0022: Rename "Sobre" / "Sobres" to "Pack" / "Packs" in public.packs and active vouchers

UPDATE public.packs
SET name = REPLACE(name, 'Sobre ', 'Pack '),
    description = REPLACE(
      REPLACE(
        REPLACE(
          REPLACE(description, 'Sobres', 'Packs'),
          'sobres', 'packs'
        ),
        'Sobre ', 'Pack '
      ),
      'sobre ', 'pack '
    ),
    updated_at = NOW();

UPDATE public.user_pack_vouchers
SET label = REPLACE(
      REPLACE(
        REPLACE(label, 'Sobres', 'Packs'),
        'sobres', 'packs'
      ),
      'Sobre', 'Pack'
    )
WHERE redeemed_at IS NULL;
