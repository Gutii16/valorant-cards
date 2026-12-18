import type { Metadata } from "next";
import { Handshake, Heart, HelpCircle, LifeBuoy, Mail } from "lucide-react";
import { ContactChannelsGrid } from "@/components/contact/contact-cards-client";
import { Badge } from "@/components/ui/badge";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";
import { getCreatorCommunityConfig } from "@/lib/site-config";

export const metadata: Metadata = {
  title: "Contacto y Colaboraciones",
  description:
    "Ponte en contacto con @gutaardo16_ (GutaCrew) por correo, Discord, Twitch o Linktree para colaboraciones, soporte o ayuda extra.",
};

export default async function ContactPage() {
  const creatorConfig = await getCreatorCommunityConfig();
  const showPaypal = creatorConfig.paypalEnabled && Boolean(creatorConfig.paypalUrl);

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 px-4 py-12 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="border-b border-white/10 pb-6">
        <Badge variant="crimson">
          <Mail className="h-3 w-3" />
          Contacto Oficial · GutaCrew
        </Badge>
        <h1 className="mt-3 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
          Contacto, Colaboraciones y Soporte
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-300">
          ¿Quieres proponer una colaboración, reportar algún fallo en{" "}
          <strong className="text-white">VALORANT COLLECTION</strong> o necesitas ayuda con tu
          cuenta? Aquí tienes todos mis canales oficiales para escribirme directamente.
        </p>
      </div>

      {/* Interactive Contact Cards */}
      <ContactChannelsGrid />

      {/* How we can help */}
      <div className="grid gap-4 sm:grid-cols-3">
        {[
          {
            icon: Handshake,
            title: "Colaboraciones",
            desc: "Torneos comunitarios, eventos especiales, creadores de contenido o propuestas de marca.",
          },
          {
            icon: LifeBuoy,
            title: "Soporte y Bugs",
            desc: "Incidencias con packs, inventario, intercambios o cuenta de Twitch. Incluye tu @usuario.",
          },
          {
            icon: HelpCircle,
            title: "Ideas y Cartas",
            desc: "¿Ideas para nuevas cartas Especiales de GutaCrew o mejoras de la web? Escríbeme por Discord.",
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <TacticalPanel key={item.title} className="border-white/10 bg-graphite-900/70">
              <TacticalPanelContent className="p-5">
                <Icon className="h-5 w-5 text-crimson-400" />
                <h3 className="mt-3 font-display text-sm font-bold uppercase tracking-wide text-white">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-400">{item.desc}</p>
              </TacticalPanelContent>
            </TacticalPanel>
          );
        })}
      </div>

      {/* Voluntary Support */}
      {showPaypal ? (
        <div className="flex flex-col justify-between gap-4 rounded-xl border border-sky-400/25 bg-sky-500/[0.06] px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 sm:items-center">
            <Heart className="mt-0.5 h-5 w-5 shrink-0 text-sky-300 sm:mt-0" />
            <div>
              <p className="text-sm font-semibold text-white">
                Apoyo voluntario para dominio y hosting
              </p>
              <p className="text-xs text-slate-400">
                La plataforma es 100% gratuita. Si deseas ayudar con el mantenimiento del servidor,
                puedes hacerlo voluntariamente por PayPal (no otorga cartas ni ventajas).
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
    </div>
  );
}
