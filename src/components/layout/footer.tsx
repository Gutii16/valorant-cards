import Link from "next/link";
import { Heart } from "lucide-react";
import { SocialLinksRow } from "@/components/shared/social-links";
import { getCreatorCommunityConfig } from "@/lib/site-config";

export async function Footer() {
  const creatorConfig = await getCreatorCommunityConfig();
  const showPaypal = creatorConfig.paypalEnabled && Boolean(creatorConfig.paypalUrl);

  return (
    <footer className="mt-auto border-t border-white/10 bg-graphite-950/95">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        {/* Single, non-duplicated Voluntary Hosting Support (PayPal) Strip */}
        {showPaypal ? (
          <div className="flex flex-col justify-between gap-4 rounded-xl border border-sky-400/25 bg-gradient-to-r from-sky-500/[0.08] via-graphite-900/90 to-graphite-900/90 px-5 py-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3 sm:items-center">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-sky-400/35 bg-sky-500/15 text-sky-300">
                <Heart className="h-4 w-4" />
              </div>
              <div>
                <p className="text-xs font-medium text-slate-100 sm:text-sm">
                  {creatorConfig.paypalMessage}
                </p>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Apoyo 100% voluntario para el dominio y hosting. No vende cartas, sobres ni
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

        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-black uppercase tracking-[0.18em] text-white">
              VALORANT COLLECTION <span className="text-crimson-400">| GUTACREW</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Álbum digital de cartas HD de VALORANT creado por{" "}
              <strong className="text-slate-200">@gutaardo16_</strong>. 100% gratuito y conectado
              con Twitch.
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
            © 2026 <strong className="text-slate-300">@gutaardo16_</strong> (GutaCrew) · Software
            privado ·{" "}
            <Link href="/legal" className="text-slate-300 underline hover:text-white">
              Todos los derechos reservados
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
