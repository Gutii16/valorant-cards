"use client";

import type { ReactNode } from "react";
import { domAnimation, LazyMotion, MotionConfig } from "framer-motion";

/**
 * Global motion provider enforcing `prefers-reduced-motion` accessibility
 * and restricting Framer Motion runtime features to lightweight DOM animations.
 */
export function AppMotionProvider({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <LazyMotion features={domAnimation}>{children}</LazyMotion>
    </MotionConfig>
  );
}
