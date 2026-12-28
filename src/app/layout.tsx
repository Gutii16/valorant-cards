import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Analytics } from "@vercel/analytics/next";
import { SiteHeader } from "@/components/layout/site-header";
import { Footer } from "@/components/layout/footer";
import { LayoutShell } from "@/components/layout/layout-shell";
import { AppMotionProvider } from "@/components/providers/motion-provider";
import { publicEnv } from "@/lib/env";
import { getMaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { isAdmin } from "@/modules/auth/domain/types";
import "./globals.css";

export const viewport: Viewport = {
  colorScheme: "dark",
  themeColor: "#090a0f",
};

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "GUTACREW CARDS | TACTICAL FAN COLLECTION",
    template: "%s | GUTACREW CARDS",
  },
  description:
    "GUTACREW CARDS | TACTICAL FAN COLLECTION — Álbum digital fan de cartas coleccionables creado por @gutaardo16_ para Twitch. Abre packs gratis cada 10 min con !pack o en la web.",
  openGraph: {
    title: "GUTACREW CARDS | TACTICAL FAN COLLECTION",
    description:
      "Miles de cartas coleccionables tácticas (agentes, skins, mapas, tarjetas, sprays, amuletos, títulos, flex y rangos). Pack gratis cada 10 min con !pack en Twitch.",
    siteName: "GUTACREW CARDS | TACTICAL FAN COLLECTION",
    locale: "es_ES",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "GUTACREW CARDS | TACTICAL FAN COLLECTION",
    description:
      "Álbum digital de cartas coleccionables para la comunidad GutaCrew (@gutaardo16_) en Twitch. Usa !pack gratis cada 10 min.",
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [maintenance, auth] = await Promise.all([
    getMaintenanceModeConfig(),
    getCurrentAuthContext().catch(() => null),
  ]);
  const isAdminUser = Boolean(auth && isAdmin(auth.user));

  return (
    <html lang="es" className="dark" style={{ colorScheme: "dark" }}>
      <head>
        <link rel="preconnect" href="https://media.valorant-api.com" crossOrigin="anonymous" />
        <link rel="preconnect" href="https://static-cdn.jtvnw.net" crossOrigin="anonymous" />
      </head>
      <body className="flex min-h-screen flex-col">
        <AppMotionProvider>
          <LayoutShell
            header={<SiteHeader />}
            footer={<Footer />}
            maintenance={maintenance}
            isAdminUser={isAdminUser}
          >
            {children}
          </LayoutShell>
        </AppMotionProvider>
        <Analytics />
      </body>
    </html>
  );
}
