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

function DiscordIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994.021-.041.001-.09-.041-.106a13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.028zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z" />
    </svg>
  );
}

export function SocialLinksRow({
  config,
  compact = false,
  iconsOnly = false,
  includeDiscord = false,
  className,
}: {
  config: CreatorCommunityConfig;
  compact?: boolean;
  iconsOnly?: boolean;
  includeDiscord?: boolean;
  className?: string;
}) {
  const items = [
    {
      name: "Twitch",
      title: "Twitch — @gutaardo16_",
      href: config.twitchUrl || "https://www.twitch.tv/gutaardo16_",
      external: true,
      icon: TwitchIcon,
      hoverClass: "hover:border-purple-400/50 hover:text-purple-300",
    },
    {
      name: "Instagram",
      title: "Instagram — @gutaardo16_",
      href: config.instagramUrl || "https://www.instagram.com/gutaardo16_",
      external: true,
      icon: InstagramIcon,
      hoverClass: "hover:border-pink-400/50 hover:text-pink-300",
    },
    {
      name: "X",
      title: "Twitter / X — @gutaardo16_",
      href: config.twitterUrl || "https://x.com/gutaardo16_",
      external: true,
      icon: XTwitterIcon,
      hoverClass: "hover:border-white/40 hover:text-white",
    },
    {
      name: "TikTok",
      title: "TikTok — @gutaardo16_",
      href: config.tiktokUrl || "https://www.tiktok.com/@gutaardo16_",
      external: true,
      icon: TikTokIcon,
      hoverClass: "hover:border-cyan-400/50 hover:text-cyan-300",
    },
    ...(includeDiscord
      ? [
          {
            name: "Discord",
            title: "Discord — gutaardo16_ (Contacto)",
            href: "/contact",
            external: false,
            icon: DiscordIcon,
            hoverClass: "hover:border-indigo-400/50 hover:text-indigo-300",
          },
        ]
      : []),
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
            target={item.external ? "_blank" : undefined}
            rel={item.external ? "noopener noreferrer" : undefined}
            aria-label={item.title}
            title={item.title}
            className={cn(
              "inline-flex items-center justify-center gap-1.5 rounded-md border border-white/10 bg-white/[0.03] text-slate-300 transition-colors",
              iconsOnly
                ? "h-8 w-8 p-0"
                : compact
                  ? "px-2.5 py-1.5 text-xs"
                  : "px-3 py-2 text-xs font-medium",
              item.hoverClass,
            )}
          >
            <Icon className={cn("shrink-0", iconsOnly ? "h-4 w-4" : "h-3.5 w-3.5")} />
            {!iconsOnly ? <span>{item.name}</span> : null}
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
                Apoyo 100% voluntario para el hosting y dominio. No vende cartas, packs ni ventajas.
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
              Directos, sorteos de packs y novedades de la comunidad GutaCrew.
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
