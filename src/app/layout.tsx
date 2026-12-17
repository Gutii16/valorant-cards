import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { Footer } from "@/components/layout/footer";
import { LayoutShell } from "@/components/layout/layout-shell";
import { AppMotionProvider } from "@/components/providers/motion-provider";
import { publicEnv } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(publicEnv.NEXT_PUBLIC_APP_URL),
  title: {
    default: `${publicEnv.NEXT_PUBLIC_APP_NAME} por @gutaardo16_ | ${publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}`,
    template: `%s | ${publicEnv.NEXT_PUBLIC_APP_NAME}`,
  },
  description:
    "Álbum digital de cartas coleccionables de VALORANT en HD creado por @gutaardo16_ para la comunidad GutaCrew en Twitch. Abre sobres gratis cada 12 min con !pack o en la web.",
  openGraph: {
    title: `${publicEnv.NEXT_PUBLIC_APP_NAME} por @gutaardo16_`,
    description:
      "Más de 450 cartas HD de VALORANT (agentes, skins, mapas, tarjetas, sprays, amuletos y rangos). Sobre gratis cada 12 min con !pack en Twitch.",
    siteName: `${publicEnv.NEXT_PUBLIC_APP_NAME} // ${publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}`,
    locale: "es_ES",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${publicEnv.NEXT_PUBLIC_APP_NAME} por @gutaardo16_`,
    description:
      "Álbum digital de cartas HD de VALORANT para la comunidad GutaCrew en Twitch. Usa !pack cada 12 min.",
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="flex min-h-screen flex-col">
        <AppMotionProvider>
          <LayoutShell header={<SiteHeader />} footer={<Footer />}>
            {children}
          </LayoutShell>
        </AppMotionProvider>
      </body>
    </html>
  );
}
