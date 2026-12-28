# Guía de Arquitectura y Funcionamiento — GUTACREW CARDS | VALORANT FAN COLLECTION (`BETA`)

Documento diseñado para entender y explicar con claridad **qué está montado, cómo funciona por dentro y por qué se tomaron las decisiones técnicas** de **GUTACREW CARDS | VALORANT FAN COLLECTION** (`https://gutacrew.valorantcards.com`).

---

## 1. Explicación en 30 segundos (Resumen Ejecutivo)

**GUTACREW CARDS | VALORANT FAN COLLECTION** es una plataforma web full-stack de cartas coleccionables digitales de VALORANT creada para una comunidad de Twitch (`@gutaardo16_`).

- **100% gratuita y sin dinero real**: utiliza una moneda virtual (**GutoCredits**) y un catálogo real de **4.897 cartas HD** (agentes, armas, skins con su precio oficial en VP, tarjetas de pases de batalla desde Ep. 1 hasta hoy, sprays, amuletos, mapas, rangos, títulos y flex).
- **Conectada en tiempo real con Twitch**: los usuarios entran con su cuenta de Twitch, abren packs gratis de **5 cartas cada 10 minutos** desde la web o con `!pack` en el chat (tras 30 min viendo el directo), ven alertas en directo en OBS cuando salen cartas Épicas/Legendarias, `!pack` o recompensas, ganan monedas viendo el stream y pueden intercambiar cualquier carta de forma visual y segura.
- **Arquitectura de producción 24/7**: desplegada en **Vercel** con dominio propio gestionado en **IONOS** (`gutacrew.valorantcards.com`), base de datos **PostgreSQL** en **Supabase (UE)** con 32 tablas protegidas por RLS, y un bot autónomo de Twitch en Node.js sin dependencias externas.

---

## 2. Diagrama de Arquitectura General

```mermaid
flowchart LR
  subgraph Usuarios["Usuarios y Directo"]
    WebUser["Navegador Web\n(Desktop / Móvil)"]
    TwitchChat["Chat de Twitch\n(!pack, !album, !top, !regalar)"]
    OBS["OBS Studio\n(/overlay?token=...)"]
  end

  subgraph DNS["DNS y Dominio"]
    IONOS["IONOS\ngutacrew.valorantcards.com\n(CNAME -> Vercel)"]
  end

  subgraph Cloud["Vercel (Producción 24/7)"]
    Proxy["src/proxy.ts\nRedirección 308 · Auth · CSP/HSTS"]
    NextApp["Next.js 16 App Router\n(SSR + React 19 + Framer Motion)"]
    APIRoutes["API REST /api/v1/*\n(Zod + Rate Limit + Idempotency)"]
  end

  subgraph Bot["Bot Twitch (Local o Cloud)"]
    TwitchBot["bot_gutacrew (Node.js 22)\nWebSocket IRCv3/TLS\nZero-dependency"]
  end

  subgraph Data["Supabase (UE · eu-west-3)"]
    Postgres["PostgreSQL + Drizzle ORM\n32 tablas · RLS · Triggers inmutables"]
    Storage["Supabase Storage\nImágenes subidas desde /admin"]
  end

  subgraph External["Servicios Externos"]
    TwitchOAuth["Twitch OAuth 2.0 + PKCE"]
    Discord["Discord Webhook\n(Alertas Legendarias)"]
  end

  WebUser --> IONOS --> Proxy --> NextApp
  NextApp --> APIRoutes
  OBS --> NextApp
  TwitchChat <--> TwitchBot
  TwitchBot -->|Bearer TWITCH_BOT_API_KEY| APIRoutes
  APIRoutes --> Postgres
  APIRoutes --> Storage
  APIRoutes --> TwitchOAuth
  APIRoutes --> Discord
```

---

## 3. Stack Tecnológico (Qué se usa y por qué)

| Capa | Tecnología | Por qué se eligió |
| --- | --- | --- |
| **Framework Full-Stack** | **Next.js 16 (App Router)** + **React 19** | Permite renderizado en servidor (SSR) rápido para SEO y seguridad, junto con API Routes (`/api/v1/*`) en el mismo proyecto. |
| **Lenguaje** | **TypeScript (modo estricto)** | Evita errores en tiempo de ejecución y garantiza contratos tipados entre BD, backend y frontend. |
| **Estilos y Animaciones** | **Tailwind CSS** + **Framer Motion** + **Lucide Icons** | Estética táctica oscura (negro/grafito/carmesí) responsive mobile-first, con animaciones fluidas al abrir packs y voltear cartas. |
| **Base de Datos y ORM** | **PostgreSQL (Supabase UE)** + **Drizzle ORM** | Integridad relacional estricta, transacciones ACID (`FOR UPDATE`), triggers inmutables y consultas tipadas rápidas sobre Supavisor (puerto 6543). |
| **Validación** | **Zod** | Valida todas las entradas del cliente y del bot en servidor antes de tocar la base de datos. |
| **Bot de Twitch** | **Node.js 22 nativo (`twitch-bot/`)** | Cliente IRCv3 por WebSocket TLS escrito desde cero (**0 dependencias npm**), ligero, estable y fácil de ejecutar con 1 clic (`iniciar-bot.bat`) o Docker. |
| **Hosting y Analíticas** | **Vercel** + **Vercel Web Analytics** + **IONOS DNS** | Despliegue automático con cada `git push` a GitHub, SSL HTTPS automático, CDN global y analíticas de tráfico. |
| **Calidad y Testing** | **Vitest** (72 tests unitarios) + **Playwright** + **ESLint** | Verifica lógica crítica (probabilidades, pity, economía, seguridad, filtro de palabrotas, bot) antes de publicar. |

---

## 4. Cómo está Organizado el Código (Arquitectura Modular por Dominios)

En lugar de mezclar todo en una sola carpeta, el proyecto separa responsabilidades en **13 módulos de negocio independientes** dentro de `src/modules/`:

```text
src/modules/
├── auth/          → Twitch OAuth 2.0 + PKCE, sesiones HttpOnly, RBAC (USER/ADMIN)
├── users/         → Perfiles públicos/privados, etiquetas Twitch, borrado atómico GDPR
├── cards/         → Catálogo de 4.897 cartas HD, rarezas, precios VP / Kingdom Credits
├── collections/   → 10 colecciones, progreso del álbum personal y álbumes públicos
├── inventory/     → Cartas propias, duplicados, historial y reciclaje por GutoCredits
├── packs/         → Motor RNG criptográfico, Pity, lotes x5/x10, venta y vales
├── economy/       → Moneda virtual GutoCredits y ledger inmutable de transacciones
├── trades/        → Intercambios P2P con reserva (escrow) y estados atómicos
├── leaderboard/   → 5 rankings comunitarios en tiempo real
├── achievements/  → Motor automático de 27 logros con recompensas en GC y XP
├── events/        → Eventos temporales comunitarios y reclamación de premios
├── twitch/        → Integración bot (!pack, !regalar, watch-time), EventSub y Overlay OBS
└── admin/         → Centro de comando /admin, CRUD, modo mantenimiento y auditoría
```

Cada módulo sigue 4 capas limpias:
- **`domain/`**: reglas puras de negocio y validaciones (sin depender de BD ni React; muy fácil de testear).
- **`application/`**: casos de uso y guardias de autorización.
- **`infrastructure/`**: repositorios PostgreSQL/Drizzle y llamadas externas.
- **`presentation/`**: componentes React interactivos.

---

## 5. Cómo Funcionan los Sistemas Críticos por Dentro

### 5.1. Autenticación Segura (Twitch OAuth 2.0 + PKCE)
- Al pulsar **Entrar con Twitch**, el servidor genera un `state` aleatorio y un reto criptográfico **PKCE (`S256`)** guardados en cookies temporales.
- Cuando Twitch devuelve el código, el servidor lo canjea directamente con Twitch (el `TWITCH_CLIENT_SECRET` **nunca** llega al navegador), identifica al usuario por su **`twitch_id` numérico** (inmutable aunque cambie de nick) y crea una sesión opaca cuyo hash SHA-256 se guarda en `user_sessions`.
- El navegador solo recibe una cookie **`HttpOnly`, `Secure`, `SameSite=Lax`** (inaccesible desde JavaScript).

### 5.2. Apertura de Packs, RNG Criptográfico y Protección Pity
- **Nunca se confía en el cliente**: toda la selección aleatoria se ejecuta en el servidor usando `node:crypto.randomInt` (criptográficamente seguro).
- **Probabilidades verificadas**: cada uno de los 6 packs (`Básico`, `Premium`, `Especial`, `Evento`, `Legendario`, `Radiante Supremo`) tiene pesos en *basis points* que suman exactamente `10.000` (`100,00%`) y escalan progresivamente según su coste en GutoCredits (desde 2% hasta 30% de Legendaria).
- **Sistema Pity**: si pasan 10 packs sin Legendaria, sube +5% por pack hasta un tope de **67%** en el pack 15 (se reinicia a 0 al conseguir una Legendaria).
- **Atomicidad e Idempotencia**: cada apertura lleva una cabecera `Idempotency-Key`. Dentro de **una única transacción SQL**, se bloquea el monedero (`FOR UPDATE`), se cobra el coste, se tiran las cartas (1 pack o un lote completo de 15–50 cartas de golpe), se actualiza inventario, XP, estadísticas, logros y se registra el movimiento. Si haces doble clic, el servidor devuelve el mismo resultado sin cobrar dos veces.

### 5.3. Economía Inmutable (**GutoCredits**) y Auditoría
- El saldo nunca se modifica "a mano" sin rastro: cada ingreso o gasto inserta una fila en `wallet_transactions` y actualiza `wallet_accounts` en la misma transacción.
- **Triggers PostgreSQL (`prevent_ledger_mutation()`)** bloquean cualquier `UPDATE` o `DELETE` sobre los historiales (`wallet_transactions`, `inventory_movements`, `pack_openings`, `audit_logs`), salvo dentro de una transacción autorizada de borrado GDPR de usuario (`SET LOCAL app.allow_user_erasure = 'on'`).

### 5.4. Intercambios P2P con Escrow (Sin Duplicación ni Bloqueos)
- Al crear una oferta (manual o en 1 clic desde el álbum público de otro usuario), la carta ofrecida pasa a `locked_quantity` (**escrow**): no se puede reciclar ni ofrecer en otro intercambio mientras esté pendiente.
- Al aceptar, una transacción atómica ordena los locks de los usuarios por ID (previniendo *deadlocks* en PostgreSQL), verifica que ambas partes tienen las cartas, transfiere la propiedad y registra los movimientos en ambos inventarios.

### 5.5. Bot de Twitch (`bot_gutacrew`), OBS Overlay y Discord
- `twitch-bot/src/bot.ts` se conecta por WebSocket TLS (`wss://irc-ws.chat.twitch.tv:443`) usando la cuenta del bot y llama a los endpoints `/api/v1/bot/*` autenticados con `Authorization: Bearer <TWITCH_BOT_API_KEY>`.
- Gestiona `!pack` (sincronizado con el temporizador de **10 min** de la web, 5 cartas), `!album`, `!top`, `!ayuda`, `!regalar` (solo streamer y mods), recompensas por **1 Sub** (1 pack estándar a elegir) y **cada 5 Subs / 500 Bits** (2 packs Élite a elegir), anuncios en el chat de aperturas desde la web, heartbeat de visionado cada 5 min (requisito de 30 min + **+25 GC cada 30 min**) y sincronización automática de etiquetas (`Follower`, `Sub`, `VIP`, `Mod`, `Streamer`).
- **OBS Overlay (`/overlay?token=...`)**: página transparente protegida por token secreto rotativo que consulta aperturas `!pack`, cartas Épicas/Legendarias (web y Twitch) y recompensas de Subs/Bits recientes y lanza alertas animadas con sonido en el directo.
- **Discord Webhook**: anuncia automáticamente en un canal de Discord cada carta Legendaria abierta.

### 5.6. Seguridad, Privacidad y Cumplimiento Legal
- **Row Level Security (RLS)** activado en las **32 tablas** de Supabase (denegación por defecto desde el exterior; solo el backend autenticado accede a los datos).
- **Cabeceras HTTP estrictas** en `src/proxy.ts`: `Strict-Transport-Security` (HSTS), `Content-Security-Policy` (CSP), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff` y `Permissions-Policy`.
- **Protecciones activas**: verificación CSRF (`assertSameOrigin`), *rate limiting* por ventana deslizante, validación de subida de imágenes por *magic bytes*, filtro de palabrotas (español/inglés/*leetspeak*) en perfiles y notas, y botón 1-clic de **Modo Mantenimiento** en `/admin`.
- **Cumplimiento legal**: textos LSSI-CE, RGPD/LOPDGDD, Política de Cookies con gestor interactivo, Condiciones de Uso y cumplimiento *Legal Jibber Jabber* de Riot Games.

---

## 6. Infraestructura y Flujo de Despliegue (`v1.0.0`)

1. **Código fuente**: alojado en GitHub (`gutaardo/valorant-cards`, rama `main`, tag oficial `v1.0.0`). Ningún archivo `.env` ni secreto está subido a Git.
2. **Despliegue automático (CI/CD)**: cada `git push origin main` dispara automáticamente la compilación y despliegue en **Vercel** en ~45 segundos.
3. **Dominio y DNS**: `valorantcards.com` está registrado en **IONOS**. El subdominio **`gutacrew.valorantcards.com`** apunta mediante `CNAME` a Vercel (con SSL HTTPS automático), y `src/proxy.ts` redirige `308` automáticamente desde `valorantcards.com` hacia `gutacrew.valorantcards.com`.
4. **Base de datos y archivos**: alojados 24/7 en **Supabase (París, `eu-west-3`)** con 22 migraciones SQL versionadas (`supabase/migrations/0001`–`0022`).
5. **Monitorización**: panel propio **`/admin → En Vivo / Analíticas`** (quién está viendo qué página en tiempo real) + **Vercel Web Analytics** (países, dispositivos y gráficas históricas).

---

## 7. Respuestas Rápidas si te Preguntan por el Proyecto

- ***"¿Cuánto cuesta mantener esto encendido 24/7?"***
  > La web (Vercel) y la base de datos (Supabase) corren 24/7 en la nube en planes gratuitos escalables; solo se paga el dominio anual en IONOS, y el bot de Twitch corre en local gratis cuando hay directo (o en un contenedor Docker ligero si se quiere 24/7).
- ***"¿Cómo evitas que la gente haga trampas o cambie las probabilidades desde el navegador?"***
  > Todo ocurre en el servidor: el generador aleatorio es criptográfico (`crypto.randomInt`), los saldos e inventarios van en transacciones SQL con bloqueo de fila (`FOR UPDATE`), las tablas de historial son inmutables por triggers en PostgreSQL y cada petición usa `Idempotency-Key` para impedir duplicados por doble clic.
- ***"¿Es legal usar las imágenes de VALORANT?"***
  > Sí, cumple la política *Legal Jibber Jabber* de Riot Games: el proyecto es 100% gratuito, sin muros de pago, sin venta de cartas ni dinero real, con el aviso oficial de no afiliación visible en el footer y en `/legal`.
- ***"¿Por qué hiciste el bot de Twitch sin librerías externas?"***
  > Para que sea ultraligero, sin vulnerabilidades de dependencias de terceros, fácil de mantener y con reconexión automática sobre el protocolo estándar IRCv3 de Twitch.
