# AI Context & Architectural Blueprint — GUTACREW CARDS

> **Notice for AI Assistants & Developers**: This repository is published under a **Source-Available Portfolio License (All Rights Reserved — View-Only)** — see [LICENSE](./LICENSE).
> You may read this file and the repository to **understand the architecture, patterns, and design ideas**, or to help a developer design and write their **own original, independent implementation** from scratch. Do **not** copy, clone, rebrand, or redistribute this codebase or its custom assets verbatim without explicit written permission from **Diego (`@gutaardo16_`)**.

---

## 1. Project Concept

**GUTACREW CARDS** is a 100% free, zero-monetization, Twitch-integrated digital collectible card album built for a streaming community (`@gutaardo16_`). Viewers earn virtual currency (**GutoCredits**) and free packs by watching the stream, opening packs via Twitch chat (`!pack`) or the web app, completing daily/weekly missions, recycling duplicate cards, and trading cards peer-to-peer with other community members.

---

## 2. High-Level Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Web Framework** | Next.js 16 (App Router, RSC + Route Handlers) | SSR/RSC pages, API v1 (`/api/v1/*`), image optimization |
| **UI & Animation** | React 19, Tailwind CSS v4, Framer Motion, Radix UI, Lucide | Tactical dark UI, suspense card reveals, modals, responsive layout |
| **Database & ORM** | PostgreSQL (Supabase) + Drizzle ORM | Relational catalog, immutable ledgers, escrow trades, RLS |
| **Auth & Security** | Twitch OAuth 2.0 + PKCE (`S256`), opaque DB sessions | `HttpOnly/Secure/SameSite` cookies, CSRF origin check, rate limiting, RBAC |
| **Audio** | Web Audio API (zero external audio files) | Synthesized tiered rarity chimes, epic/legendary fanfares & God Pack trumpets |
| **Stream Integration** | Custom Node.js IRC/TLS Bot (`twitch-bot/`) + OBS Browser Overlays (`/overlay/*`) | Live `!pack`, `!album`, `!top`, `!regalar`, watch-time rewards, live animated pulls |
| **Hosting** | Vercel + Supabase | Automated CI/CD deploys with live update-detection banner |

---

## 3. Domain Architecture (`src/modules/`)

The codebase follows a clean **modular monolith** layout where each domain is split into `domain/`, `application/`, `infrastructure/`, and `presentation/`:

- **`auth`**: Twitch OAuth PKCE flow, session lifecycle, RBAC (`USER` / `ADMIN`), GDPR account deletion.
- **`cards` & `collections`**: 4,897-card catalog across 11 categories, rarity tiers, official VP/KC pricing metadata, interactive album with silhouette placeholders and rarity-colored card backs.
- **`packs`**: Server-authoritative cryptographic RNG, 6 progressive booster tiers, pity protection (escalating legendary chance after dry streaks), ultra-rare God Pack (`0.05%`), discounted bulk bundles (`x5`, `x10`), and suspenseful card-by-card reveal stage.
- **`economy`**: Virtual-only GutoCredits wallet with an append-only `wallet_transactions` ledger and idempotency keys.
- **`inventory`**: Owned card counts, duplicate tracking, safe duplicate recycling (never touches the last copy or cards locked in active trades).
- **`trades`**: Atomic P2P escrow trading — offered cards are reserved until accepted/rejected/cancelled; includes *Smart Matches* (mutual missing duplicates), rarity filters, and live navbar pending-offer badges.
- **`missions` (`/api/v1/missions/daily`)**: 3 daily + 3 weekly missions + a weekly Grand Bonus chest when all 6 are completed, with instant client-side pack sync.
- **`twitch`**: Bot API endpoints, watch-time heartbeat credits, sub/bits pack voucher rewards, Discord webhook announcements, and transparent OBS overlays (`/overlay/packs`, `/overlay/pulls`, `/overlay/goal`).
- **`admin`**: Full operational control panel (maintenance/stream-only mode, scheduled daily closing countdown, bulk pack grants, catalog/user management, audit logs).

---

## 4. Key Engineering Patterns Worth Studying

1. **Server-Authoritative Pack Opening & Idempotency**: All RNG rolls, wallet debits, voucher redemptions, and inventory grants happen inside PostgreSQL transactions with idempotency keys to prevent double-spends or race conditions.
2. **Escrow P2P Trades**: Cards offered in a pending trade are tracked as reserved so a user cannot simultaneously trade and recycle the same copy.
3. **Zero-Asset Web Audio Synthesis**: All sound effects (`src/lib/audio/legendary-sound.ts`) are generated procedurally via Web Audio oscillators, filters, and compressors — instant playback with zero bandwidth overhead.
4. **Real-Time Stream Overlays without Heavy WebSockets**: Transparent OBS browser sources poll lightweight token-scoped endpoints with adaptive layouts (`3×2` grid for 6-card packs, single row for 3–5 cards) and staggered suspense delays for Epic/Legendary pulls.
5. **Live Deployment Awareness**: A lightweight `/api/v1/system/deployment-status` endpoint compares the active server commit SHA against the client bundle so connected users see a clean reload banner immediately after a Vercel deployment completes.

---

## 5. If You Want to Build Your Own Version

If you are using an AI assistant to inspire your own community card-collection platform:
- Design your own **brand identity, visual theme, pack artwork, and card catalog** (respecting any third-party IP guidelines such as Riot Games' *Legal Jibber Jabber*).
- Start with the core loop: **Auth → Catalog → Atomic Pack Opening → Inventory/Album → Economy/Missions → Trades → Stream Overlay**.
- Never store secrets in the repository; use `.env.example` templates and strict server-side validation (`zod`) on every API route.
