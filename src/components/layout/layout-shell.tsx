"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { LivePresenceBar } from "./presence-bar";

export function LayoutShell({
  header,
  footer,
  children,
}: {
  header: React.ReactNode;
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const isOverlay = pathname === "/overlay" || pathname.startsWith("/overlay/");

  React.useEffect(() => {
    if (!isOverlay) return;
    const prevHtmlBg = document.documentElement.style.background;
    const prevBodyBg = document.body.style.background;
    const prevBodyImg = document.body.style.backgroundImage;
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
    document.body.style.backgroundImage = "none";

    return () => {
      document.documentElement.style.background = prevHtmlBg;
      document.body.style.background = prevBodyBg;
      document.body.style.backgroundImage = prevBodyImg;
    };
  }, [isOverlay]);

  if (isOverlay) {
    return <main className="min-h-screen w-full bg-transparent">{children}</main>;
  }

  return (
    <>
      {header}
      <main className="flex-1">{children}</main>
      <LivePresenceBar />
      {footer}
    </>
  );
}
