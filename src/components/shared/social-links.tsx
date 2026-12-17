import { Heart } from "lucide-react";
import type { CreatorCommunityConfig } from "@/lib/site-config";
import { cn } from "@/lib/utils";

function TwitchIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M4.265 3 3 6.236v13.223h4.502V22l2.531-2.541h3.94l5.344-5.344V3H4.265zm13.45 10.273-2.953 2.953h-4.782L7.448 18.758v-2.532H4.916V4.688h12.8v8.585zm-2.953-5.203v4.36h-1.688v-4.36h1.688zm-4.5 0v4.36H8.574v-4.36h1.688z" />
    </svg>
  );
}

function InstagramIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function TikTokIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-2.88 2.5 2.89 2.89 0 0 1-2.89-2.89 2.89 2.89 0 0 1 2.89-2.89c.28 0 .54.04.79.1v-3.5a6.37 6.37 0 0 0-.79-.05A6.34 6.34 0 0 0 3.15 15a6.34 6.34 0 0 0 6.34 6.34 6.34 6.34 0 0 0 6.34-6.34V8.7a8.18 8.18 0 0 0 4.76 1.52V6.77a4.83 4.83 0 0 1-1-.08z" />
    </svg>
  );
}

function XTwitterIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

export function SocialLinksRow({
  config,
  compact = false,
  className,
}: {
  config: CreatorCommunityConfig;
  compact?: boolean;
  className?: string;
}) {
  const items = [
    {
      name: "Twitch",
      href: config.twitchUrl,
      icon: TwitchIcon,
      hoverClass: "hover:border-purple-400/50 hover:text-purple-300",
    },
    {
      name: "Instagram",
      href: config.instagramUrl,
      icon: InstagramIcon,
      hoverClass: "hover:border-pink-400/50 hover:text-pink-300",
    },
    {
      name: "TikTok",
      href: config.tiktokUrl,
      icon: TikTokIcon,
      hoverClass: "hover:border-cyan-400/50 hover:text-cyan-300",
    },
    {
      name: "X",
      href: config.twitterUrl,
      icon: XTwitterIcon,
      hoverClass: "hover:border-white/40 hover:text-white",
    },
  ].filter((item) => Boolean(item.href));

  if (items.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-2", className)}>
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <a
            key={item.name}
            href={item.href}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Seguir en ${item.name}`}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] text-slate-300 transition-colors",
              compact ? "px-2.5 py-1.5 text-xs" : "px-3 py-2 text-xs font-medium",
              item.hoverClass,
            )}
          >
            <Icon className="h-3.5 w-3.5 shrink-0" />
            <span>{item.name}</span>
          </a>
        );
      })}
    </div>
  );
}

export function HostingSupportCard({ config }: { config: CreatorCommunityConfig }) {
  const showPaypal = config.paypalEnabled && Boolean(config.paypalUrl);
  const hasAnySocial = Boolean(
    config.twitchUrl || config.instagramUrl || config.tiktokUrl || config.twitterUrl,
  );

  if (!showPaypal && !hasAnySocial) return null;

  return (
    <section className="rounded-xl border border-white/10 bg-graphite-900/75 p-5 sm:p-6">
      <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
        {showPaypal ? (
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10 text-sky-300">
              <Heart className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-100">{config.paypalMessage}</p>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Apoyo 100% voluntario para el hosting y dominio. No vende cartas, sobres ni ventajas.
              </p>
            </div>
            <a
              href={config.paypalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md border border-sky-400/45 bg-sky-500/15 px-4 py-2 text-xs font-bold uppercase tracking-wider text-sky-200 transition-colors hover:bg-sky-500/25"
            >
              Apoyar por PayPal →
            </a>
          </div>
        ) : (
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-[0.14em] text-white">
              Sigue a @gutaardo16_
            </p>
            <p className="mt-0.5 text-xs text-slate-400">
              Directos, sorteos de sobres y novedades de la comunidad GutaCrew.
            </p>
          </div>
        )}

        {hasAnySocial ? (
          <div className="flex flex-col gap-1.5 lg:items-end">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Redes de @gutaardo16_
            </span>
            <SocialLinksRow config={config} compact />
          </div>
        ) : null}
      </div>
    </section>
  );
}
