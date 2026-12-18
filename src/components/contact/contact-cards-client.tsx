"use client";

import * as React from "react";
import { Check, Copy, ExternalLink, Globe, Mail, MessageSquare, Tv } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";

export function ContactChannelsGrid() {
  const [copiedKey, setCopiedKey] = React.useState<"email" | "discord" | null>(null);

  async function copyText(key: "email" | "discord", value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === key ? null : curr));
      }, 2200);
    } catch {
      // Clipboard fallback ignored
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {/* Email */}
      <TacticalPanel className="border-crimson-500/35 bg-gradient-to-br from-crimson-500/[0.06] via-graphite-900 to-graphite-950">
        <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-crimson-500/45 bg-crimson-500/15 text-crimson-300">
              <Mail className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-crimson-300">
                Correo Electrónico
              </p>
              <h2 className="mt-1 truncate font-display text-lg font-bold text-white">
                gutiigames2020@gmail.com
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Canal recomendado para colaboraciones, propuestas comerciales, soporte técnico o
                solicitudes de privacidad.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="primary">
              <a href="mailto:gutiigames2020@gmail.com?subject=Contacto%20VALORANT%20COLLECTION%20%7C%20GutaCrew">
                <Mail className="h-3.5 w-3.5" />
                Enviar correo
              </a>
            </Button>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => copyText("email", "gutiigames2020@gmail.com")}
            >
              {copiedKey === "email" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar dirección
                </>
              )}
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Discord */}
      <TacticalPanel className="border-indigo-400/35 bg-gradient-to-br from-indigo-500/[0.07] via-graphite-900 to-graphite-950">
        <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-indigo-400/45 bg-indigo-500/15 text-indigo-300">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-indigo-300">
                Discord Directo
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-white">gutaardo16_</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Contacto rápido para ayuda extra, incidencias con la web, sugerencias de cartas o
                coordinación de eventos en directo.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => copyText("discord", "gutaardo16_")}
            >
              {copiedKey === "discord" ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Usuario copiado
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copiar @gutaardo16_
                </>
              )}
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Twitch */}
      <TacticalPanel className="border-purple-400/35 bg-gradient-to-br from-purple-500/[0.07] via-graphite-900 to-graphite-950">
        <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-purple-400/45 bg-purple-500/15 text-purple-300">
              <Tv className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-purple-300">
                Twitch Oficial
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-white">
                twitch.tv/gutaardo16_
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Únete a los directos de GutaCrew, abre packs en vivo con <code>!pack</code> y habla
                directamente con el equipo y moderadores.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <a
                href="https://www.twitch.tv/gutaardo16_"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Ir al canal de Twitch
              </a>
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Linktree & All Socials */}
      <TacticalPanel className="border-emerald-400/35 bg-gradient-to-br from-emerald-500/[0.07] via-graphite-900 to-graphite-950">
        <TacticalPanelContent className="flex h-full flex-col justify-between gap-5 p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-400/45 bg-emerald-500/15 text-emerald-300">
              <Globe className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                Linktree &amp; Redes Sociales
              </p>
              <h2 className="mt-1 font-display text-lg font-bold text-white">
                linktr.ee/gutaardo16_
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Accede a todas mis redes oficiales (Twitch, Instagram, TikTok, X/Twitter y enlaces
                de la comunidad GutaCrew) en un solo lugar.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="secondary">
              <a
                href="https://linktr.ee/gutaardo16_"
                target="_blank"
                rel="noopener noreferrer"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Abrir Linktree
              </a>
            </Button>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
