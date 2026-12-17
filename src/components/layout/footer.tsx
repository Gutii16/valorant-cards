import Link from "next/link";
import { Heart } from "lucide-react";
import { SocialLinksRow } from "@/components/shared/social-links";
import { publicEnv } from "@/lib/env";
import { getCreatorCommunityConfig } from "@/lib/site-config";

export async function Footer() {
  const creatorConfig = await getCreatorCommunityConfig();
  const showPaypal = creatorConfig.paypalEnabled && Boolean(creatorConfig.paypalUrl);

  return (
    <footer className="mt-auto border-t border-white/10 bg-graphite-950/90">
      <div className="mx-auto flex max-w-7xl flex-col gap-5 px-4 py-8 sm:px-6 lg:px-8">
        {showPaypal ? (
          <div className="flex flex-col justify-between gap-3 rounded-lg border border-sky-400/20 bg-sky-500/[0.06] px-4 py-3 sm:flex-row sm:items-center">
            <p className="flex items-center gap-2 text-xs text-slate-200">
              <Heart className="h-3.5 w-3.5 shrink-0 text-sky-400" />
              <span>{creatorConfig.paypalMessage}</span>
            </p>
            <a
              href={creatorConfig.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center rounded-md border border-sky-400/40 bg-sky-500/15 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-sky-200 transition-colors hover:bg-sky-500/25"
            >
              PayPal →
            </a>
          </div>
        ) : null}

        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-[0.18em] text-white">
              {publicEnv.NEXT_PUBLIC_APP_NAME}{" "}
              <span className="text-crimson-400">
                {"//"} {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}
              </span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Álbum digital de cartas coleccionables de VALORANT conectado con Twitch. 100% gratuito
              y sin dinero real.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            <SocialLinksRow config={creatorConfig} compact />
            <div className="flex flex-wrap gap-4 text-xs font-medium uppercase tracking-wider text-slate-400">
              <Link href="/album" className="hover:text-white">
                Álbum
              </Link>
              <Link href="/collection" className="hover:text-white">
                Colecciones
              </Link>
              <Link href="/packs" className="hover:text-white">
                Sobres
              </Link>
              <Link href="/leaderboard" className="hover:text-white">
                Ranking
              </Link>
              <Link href="/events" className="hover:text-white">
                Eventos
              </Link>
              <Link href="/legal" className="hover:text-white">
                Legal &amp; Licencia
              </Link>
              <Link href="/admin" className="hover:text-crimson-300">
                Admin
              </Link>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-1.5 border-t border-white/8 pt-4 text-[11px] leading-relaxed text-slate-500">
          <p>
            Creado por <strong className="text-slate-300">@gutaardo16_</strong> ({publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}) · Código abierto bajo{" "}
            <Link href="/legal" className="text-slate-300 underline hover:text-white">
              Licencia MIT
            </Link>
            . Las donaciones voluntarias por PayPal se destinan exclusivamente al dominio y hosting
            y no otorgan cartas ni ventajas.
          </p>
          <p>
            VALORANT COLLECTION isn&apos;t endorsed by Riot Games and doesn&apos;t reflect the views
            or opinions of Riot Games or anyone officially involved in producing or managing Riot
            Games properties. Riot Games, and all associated properties are trademarks or registered
            trademarks of Riot Games, Inc. Not affiliated with Twitch Interactive, Inc.
          </p>
        </div>
      </div>
    </footer>
  );
}
