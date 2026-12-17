import type { Metadata } from "next";
import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { Footer } from "@/components/layout/footer";
import { AppMotionProvider } from "@/components/providers/motion-provider";
import { publicEnv } from "@/lib/env";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: `${publicEnv.NEXT_PUBLIC_APP_NAME} | ${publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}`,
    template: `%s | ${publicEnv.NEXT_PUBLIC_APP_NAME}`,
  },
  description:
    "Álbum digital de cartas coleccionables tácticas para la comunidad GutaCrew en Twitch. Abre sobres, completa colecciones, intercambia cartas y compite en el ranking.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="flex min-h-screen flex-col">
        <AppMotionProvider>
          <SiteHeader />
          <main className="flex-1">{children}</main>
          <Footer />
        </AppMotionProvider>
      </body>
    </html>
  );
}
