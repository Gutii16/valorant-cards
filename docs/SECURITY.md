# Seguridad, Licencia y Modelo de Amenazas — GUTACREW CARDS | VALORANT FAN COLLECTION

## Propiedad Intelectual y Cumplimiento

- **Software Privado**: Todo el código fuente, arquitectura y artes propios están protegidos bajo licencia propietaria (*Todos los derechos reservados © 2026 Diego / `@gutaardo16_`*, ver [LICENSE](../LICENSE)). El repositorio GitHub se mantiene en visibilidad **Private**.
- **Riot Games Legal Jibber Jabber**: Proyecto 100% gratuito sin venta de cartas ni muros de pago; todas las cartas y sobres son obtenibles sin coste.
- **PayPal**: Apoyo estrictamente voluntario destinado al dominio y hosting, sin contraprestación en el álbum ni en el ranking.

## Controles Implementados por Vector de Ataque

| Vector de Amenaza | Control Implementado | Ubicación |
|---|---|---|
| **Manipulación de probabilidades / RNG / Pity** | RNG criptográfico `node:crypto.randomInt` exclusivamente en servidor; pesos enteros en puntos básicos (`10000` bps = `100.00%`); contador Pity y snapshot persistidos en BD. | `src/modules/packs/domain/pack-engine.ts`, `supabase/migrations/0006_*.sql`, `0010_*.sql` |
| **Doble gasto / Double-click en sobres, reciclaje y claims** | `SELECT ... FOR UPDATE` en `wallet_accounts` / `user_inventory`, verificación de `Idempotency-Key` post-lock, `UNIQUE(user_id, idempotency_key)` y `CHECK (balance >= 0)`. | `src/modules/economy/infrastructure/economy.repository.ts`, `src/modules/packs/infrastructure/packs.repository.ts`, `src/modules/inventory/infrastructure/inventory.repository.ts` |
| **Duplicación / Deadlock en intercambios** | Reserva escrow `locked_quantity` con `CHECK (locked_quantity <= quantity)` y bloqueo determinístico ordenado por `(userId, cardId)` en `acceptTradeAtomically`. | `src/modules/trades/domain/validation.ts`, `src/modules/trades/infrastructure/trades.repository.ts` |
| **IDOR y Escalación de Privilegios** | Identidad siempre derivada de sesión en BD (`requireApiAuth` / `requireApiAdmin`), verificación de ownership en sesiones/trades/vouchers/perfiles, prevención de auto-suspensión o auto-eliminación de cuentas `ADMIN`. | `src/modules/auth/application/guards.ts`, `src/modules/users/infrastructure/delete-user.repository.ts` |
| **OAuth CSRF / Open Redirect / Robo de sesión** | PKCE `S256` + `state` firmado HMAC en cookie `HttpOnly`, sanitización estricta de `next`, tokens de sesión de 256 bits almacenados solo como hash SHA-256 en `user_sessions`, cookies `HttpOnly; Secure; SameSite=Lax`. | `src/lib/security/oauth.ts`, `src/modules/auth/application/auth.service.ts` |
| **CSRF en mutaciones** | Validación de cabeceras `Origin`, `Referer` y `Sec-Fetch-Site` en todos los endpoints mutantes autenticados. | `src/lib/security/csrf.ts` |
| **Acceso no autorizado a API del Bot o OBS Overlay** | Comparación en tiempo constante (`crypto.timingSafeEqual`) para `Authorization: Bearer <TWITCH_BOT_API_KEY>` y para el token rotativo `obs_overlay_token` en `/api/v1/overlay/events`. | `src/modules/twitch/application/bot-auth.ts`, `src/app/api/v1/overlay/events/route.ts` |
| **Spoofing / Replay de Webhooks Twitch EventSub** | Raw body HMAC-SHA256 con `timingSafeEqual`, ventana temporal <= 10 min, deduplicación por `UNIQUE(twitch_message_id)` y modo `DRY_RUN` por defecto. | `src/modules/twitch/domain/eventsub.ts`, `src/app/api/v1/webhooks/twitch/eventsub/route.ts` |
| **Subida de archivos maliciosos (SVG/XSS)** | Whitelist estricta PNG/JPEG/WebP, verificación de **magic bytes** binarios, límite 4 MB y renombrado a UUID en Supabase Storage. | `src/lib/security/file-upload.ts`, `src/app/api/v1/admin/uploads/image/route.ts` |
| **Exposición de secretos / Supabase directo** | `src/lib/env.ts` prohíbe leer secretos en cliente; RLS con denegación por defecto en todas las tablas; `.gitignore` bloquea `.env` y `**/.env` en todo el repositorio. | `src/lib/env.ts`, `supabase/migrations/0005_*.sql`, `0009_*.sql` |
| **Cabeceras de seguridad HTTP** | CSP (`frame-ancestors 'none'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-Request-Id` y `poweredByHeader: false`. | `src/proxy.ts`, `next.config.ts` |
| **Auditoría e Inmutabilidad** | Triggers `BEFORE UPDATE OR DELETE` que impiden alterar `wallet_transactions`, `inventory_movements`, `pack_openings`, `pack_opening_items` y `audit_logs`. | `supabase/migrations/0006_atomic_functions_triggers.sql` |
