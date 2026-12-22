"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ExternalLink, Heart } from "lucide-react";
import { openCookieSettings } from "@/components/legal/cookie-consent";
import { SocialLinksRow } from "@/components/shared/social-links";
import type { CreatorCommunityConfig } from "@/lib/site-config";
import { APP_VERSION } from "@/lib/version";

function PayPalIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M7.076 21.337H2.47a.641.641 0 0 1-.633-.74L4.944.901C5.026.382 5.474 0 5.998 0h7.46c2.57 0 4.578.543 5.69 1.81 1.01 1.15 1.304 2.42 1.012 4.287-.023.143-.047.288-.077.437-.983 5.05-4.349 6.797-8.647 6.797h-2.19c-.524 0-.968.382-1.05.9l-1.12 7.106zm14.146-14.42a3.35 3.35 0 0 0-.607-.541c-.013.076-.026.175-.041.254-.93 4.778-4.005 7.201-9.138 7.201h-2.19a.563.563 0 0 0-.556.479l-1.187 7.527h-.506l-.24 1.516a.56.56 0 0 0 .554.647h3.882c.46 0 .85-.334.922-.788.06-.26.76-4.852.816-5.09a.932.932 0 0 1 .923-.788h.58c3.76 0 6.705-1.528 7.565-5.946.36-1.847.174-3.388-.777-4.471z" />
    </svg>
  );
}

export function FooterClient({ creatorConfig }: { creatorConfig: CreatorCommunityConfig }) {
  const pathname = usePathname();
  const isContactPage = pathname === "/contact" || pathname.startsWith("/contact/");
  const showPaypal = creatorConfig.paypalEnabled && Boolean(creatorConfig.paypalUrl);

  return (
    <footer className="mt-auto border-t border-white/10 bg-graphite-950/95">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-6 sm:px-6 lg:px-8">
        {/* Voluntary Hosting Support (PayPal) Strip — shown everywhere except /contact */}
        {showPaypal && !isContactPage ? (
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-sky-400/25 bg-gradient-to-r from-sky-500/[0.08] via-graphite-900/90 to-graphite-900/90 px-5 py-3.5 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 sm:items-center">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-300">
                <Heart className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-100 sm:text-sm">
                  {creatorConfig.paypalMessage}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Apoyo 100% voluntario para el dominio y hosting. No vende cartas, packs ni
                  ventajas.
                </p>
              </div>
            </div>
            <a
              href={creatorConfig.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-sky-400/50 bg-sky-500/15 px-4 py-2 text-xs font-bold uppercase tracking-wider text-sky-200 transition-colors hover:bg-sky-500/25"
            >
              Apoyar por PayPal →
            </a>
          </div>
        ) : null}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="font-display text-xs font-black uppercase tracking-[0.18em] text-white">
                VALORANT COLLECTION <span className="text-crimson-400">| GUTACREW</span>
              </span>
              <span
                title="Esta aplicación se encuentra actualmente en fase BETA"
                className="rounded border border-amber-400/45 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300"
              >
                {APP_VERSION}
              </span>
              <span className="text-[11px] text-slate-500">·</span>
              <span className="text-xs text-slate-400">© 2026 @gutaardo16_</span>
            </div>
            <div className="flex items-center gap-2">
              <SocialLinksRow config={creatorConfig} iconsOnly />
              {showPaypal && isContactPage ? (
                <a
                  href={creatorConfig.paypalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Apoyar por PayPal"
                  title="Apoyar hosting por PayPal (voluntario)"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-sky-400/35 bg-sky-500/10 text-sky-300 transition-colors hover:border-sky-300/60 hover:bg-sky-500/20 hover:text-sky-200"
                >
                  <PayPalIcon className="h-4 w-4 shrink-0" />
                </a>
              ) : null}
            </div>
          </div>

          <nav
            aria-label="Enlaces del pie de página"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-400"
          >
            <Link
              href="/contact"
              className="font-semibold text-slate-200 transition-colors hover:text-crimson-300"
            >
              Contacto
            </Link>
            <Link href="/legal#aviso-legal" className="transition-colors hover:text-white">
              Aviso Legal
            </Link>
            <Link href="/legal#privacidad" className="transition-colors hover:text-white">
              Privacidad
            </Link>
            <Link href="/legal#cookies" className="transition-colors hover:text-white">
              Cookies
            </Link>
            <button
              type="button"
              onClick={openCookieSettings}
              className="transition-colors hover:text-white cursor-pointer"
            >
              Gestionar cookies
            </button>
            <a
              href="https://linktr.ee/gutaardo16_"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-300 transition-colors hover:text-emerald-200"
            >
              Linktree
              <ExternalLink className="h-3 w-3" />
            </a>
          </nav>
        </div>

        <p className="border-t border-white/8 pt-3 text-[10px] leading-relaxed text-slate-500">
          Software privado © 2026 @gutaardo16_. VALORANT COLLECTION isn&apos;t endorsed by Riot
          Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games and VALORANT are
          trademarks of Riot Games, Inc. Not affiliated with Twitch Interactive, Inc.
        </p>
        <p className="border-t border-white/8 pt-4 text-center text-[11px] leading-relaxed text-slate-500">
          VALORANT COLLECTION | GUTACREW was created under Riot Games&apos; &ldquo;Legal Jibber
          Jabber&rdquo; policy using assets owned by Riot Games. Riot Games does not endorse or
          sponsor this project. Proyecto fan comunitario 100% gratuito.
        </p>
      </div>
    </footer>
  );
}
