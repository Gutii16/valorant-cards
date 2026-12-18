import Link from "next/link";
import { ExternalLink, Heart } from "lucide-react";
import { SocialLinksRow } from "@/components/shared/social-links";
import { getCreatorCommunityConfig } from "@/lib/site-config";
import { APP_RELEASE_STAGE, APP_VERSION } from "@/lib/version";

export async function Footer() {
  const creatorConfig = await getCreatorCommunityConfig();
  const showPaypal = creatorConfig.paypalEnabled && Boolean(creatorConfig.paypalUrl);

  return (
    <footer className="mt-auto border-t border-white/10 bg-graphite-950/95">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="font-display text-xs font-black uppercase tracking-[0.18em] text-white">
                VALORANT COLLECTION <span className="text-crimson-400">| GUTACREW</span>
              </span>
              <span
                title={APP_RELEASE_STAGE}
                className="rounded border border-crimson-500/35 bg-crimson-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-crimson-300"
              >
                {APP_VERSION}
              </span>
              <span className="text-[11px] text-slate-500">·</span>
              <span className="text-xs text-slate-400">
                © 2026 @gutaardo16_ · {APP_RELEASE_STAGE}
              </span>
            </div>
            <SocialLinksRow config={creatorConfig} iconsOnly includeDiscord />
          </div>

          <nav
            aria-label="Enlaces del pie de página"
            className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs font-medium text-slate-400"
          >
            <Link href="/collection" className="transition-colors hover:text-white">
              Colecciones
            </Link>
            <Link href="/packs" className="transition-colors hover:text-white">
              Packs
            </Link>
            <Link href="/leaderboard" className="transition-colors hover:text-white">
              Ranking
            </Link>
            <Link href="/contact" className="font-semibold text-slate-200 transition-colors hover:text-crimson-300">
              Contacto
            </Link>
            <Link href="/legal" className="transition-colors hover:text-white">
              Aviso Legal
            </Link>
            <a
              href="https://linktr.ee/gutaardo16_"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-emerald-300 transition-colors hover:text-emerald-200"
            >
              Linktree
              <ExternalLink className="h-3 w-3" />
            </a>
            {showPaypal ? (
              <a
                href={creatorConfig.paypalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-sky-200 transition-colors hover:bg-sky-500/20"
              >
                <Heart className="h-3 w-3" />
                Apoyar hosting
              </a>
            ) : null}
          </nav>
        </div>

        <p className="border-t border-white/8 pt-3 text-[10px] leading-relaxed text-slate-500">
          Software privado © 2026 @gutaardo16_. VALORANT COLLECTION isn&apos;t endorsed by Riot
          Games and doesn&apos;t reflect the views or opinions of Riot Games or anyone officially
          involved in producing or managing Riot Games properties. Riot Games and VALORANT are
          trademarks of Riot Games, Inc. Not affiliated with Twitch Interactive, Inc.
        </p>
      </div>
    </footer>
  );
}
