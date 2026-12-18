import type { Metadata } from "next";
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

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: "VALORANT COLLECTION | GUTACREW",
    template: "%s | VALORANT COLLECTION | GUTACREW",
  },
  description:
    "VALORANT COLLECTION | GUTACREW — Álbum digital de cartas coleccionables de VALORANT en HD creado por @gutaardo16_ para Twitch. Abre sobres gratis cada 15 min con !pack o en la web.",
  openGraph: {
    title: "VALORANT COLLECTION | GUTACREW",
    description:
      "Más de 4.890 cartas HD de VALORANT (agentes, skins con VP, mapas, tarjetas, sprays, amuletos, títulos, flex y rangos). Sobre gratis cada 15 min con !pack en Twitch.",
    siteName: "VALORANT COLLECTION | GUTACREW",
    locale: "es_ES",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "VALORANT COLLECTION | GUTACREW",
    description:
      "Álbum digital de 4.897 cartas HD de VALORANT para la comunidad GutaCrew (@gutaardo16_) en Twitch. Usa !pack gratis cada 15 min.",
  },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [maintenance, auth] = await Promise.all([
    getMaintenanceModeConfig(),
    getCurrentAuthContext().catch(() => null),
  ]);
  const isAdminUser = Boolean(auth && isAdmin(auth.user));

  return (
    <html lang="es" className="dark">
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
