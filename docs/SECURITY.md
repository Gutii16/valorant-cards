# Seguridad y Modelo de Amenazas — VALORANT COLLECTION (GutaCrew)

## Controles Implementados por Vector de Ataque

| Vector de Amenaza | Control Implementado | Ubicación |
|---|---|---|
| **Manipulación de probabilidades / RNG** | RNG criptográfico `node:crypto.randomInt` exclusivamente en servidor; pesos enteros en puntos básicos (`10000` bps = `100.00%`); validación SQL + snapshot guardado en `pack_openings`. | `src/modules/packs/domain/pack-engine.ts`, `supabase/migrations/0006_*.sql` |
| **Doble gasto / Double-click en sobres y claims** | `SELECT ... FOR UPDATE` en `wallet_accounts`, verificación de `Idempotency-Key` post-lock, índice `UNIQUE(user_id, idempotency_key)` y `CHECK (balance >= 0)`. | `src/modules/economy/infrastructure/economy.repository.ts`, `src/modules/packs/infrastructure/packs.repository.ts` |
| **Duplicación / Deadlock en intercambios** | Reserva escrow `locked_quantity` con `CHECK (locked_quantity <= quantity)` y bloqueo determinístico ordenado por `(userId, cardId)` en `acceptTradeAtomically`. | `src/modules/trades/domain/validation.ts`, `src/modules/trades/infrastructure/trades.repository.ts` |
| **IDOR y Escalación de Privilegios** | Identidad siempre derivada de sesión en BD (`requireApiAuth` / `requireApiAdmin`), verificación de ownership en sesiones/trades/perfiles privados, prevención de auto-suspensión/auto-degradación en `/admin`. | `src/modules/auth/application/guards.ts`, `src/modules/users/domain/profile.ts` |
| **OAuth CSRF / Open Redirect / Robo de sesión** | PKCE `S256` + `state` firmado HMAC en cookie `HttpOnly`, sanitización estricta de `next`, tokens de sesión de 256 bits almacenados solo como hash SHA-256 en `user_sessions`, cookies `HttpOnly; Secure; SameSite=Lax`. | `src/lib/security/oauth.ts`, `src/modules/auth/application/auth.service.ts` |
| **CSRF en mutaciones** | Validación de cabeceras `Origin`, `Referer` y `Sec-Fetch-Site` en todos los endpoints mutantes autenticados. | `src/lib/security/csrf.ts` |
| **Spoofing / Replay de Webhooks Twitch EventSub** | Lectura de raw body antes de JSON.parse, verificación HMAC-SHA256 con `crypto.timingSafeEqual`, ventana temporal máxima de 10 minutos, deduplicación por `UNIQUE(twitch_message_id)` y modo `DRY_RUN` por defecto. | `src/modules/twitch/domain/eventsub.ts`, `src/app/api/v1/webhooks/twitch/eventsub/route.ts` |
| **Subida de archivos maliciosos (SVG/XSS)** | Whitelist estricta PNG/JPEG/WebP, verificación de **magic bytes** binarios, límite 4 MB y renombrado a UUID en Supabase Storage. | `src/lib/security/file-upload.ts`, `src/app/api/v1/admin/uploads/image/route.ts` |
| **Exposición directa de Supabase / Secretos** | `src/lib/env.ts` prohíbe leer secretos en navegador; RLS habilitado con denegación por defecto para `anon`/`authenticated` en las 29 tablas. | `src/lib/env.ts`, `supabase/migrations/0005_twitch_audit_rls.sql` |
| **Cabeceras de seguridad HTTP** | CSP (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Request-Id` y `poweredByHeader: false`. | `src/proxy.ts`, `next.config.ts` |
| **Auditoría e Inmutabilidad** | Triggers `BEFORE UPDATE OR DELETE` que impiden alterar `wallet_transactions`, `inventory_movements`, `pack_openings`, `pack_opening_items` y `audit_logs`. | `supabase/migrations/0006_atomic_functions_triggers.sql` |
