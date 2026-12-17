"use client";

import * as React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

const SIZE_CLASSES = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-9 w-9 text-xs",
  md: "h-12 w-12 text-base",
  lg: "h-16 w-16 text-2xl",
  xl: "h-20 w-20 text-3xl",
} as const;

const SIZE_PX = {
  xs: 24,
  sm: 36,
  md: 48,
  lg: 64,
  xl: 80,
} as const;

export function TwitchAvatar({
  avatarUrl,
  displayName,
  size = "lg",
  className,
}: {
  avatarUrl: string | null | undefined;
  displayName: string;
  size?: keyof typeof SIZE_CLASSES;
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const validUrl =
    !failed &&
    typeof avatarUrl === "string" &&
    (avatarUrl.startsWith("https://") || avatarUrl.startsWith("http://"));

  return (
    <div
      className={cn(
        "relative shrink-0 overflow-hidden rounded-xl border border-purple-500/45 bg-gradient-to-br from-crimson-500 to-crimson-600 shadow-[0_0_20px_rgba(168,85,247,0.22)]",
        SIZE_CLASSES[size],
        className,
      )}
    >
      {validUrl ? (
        <Image
          src={avatarUrl}
          alt={`Avatar de Twitch de ${displayName}`}
          width={SIZE_PX[size]}
          height={SIZE_PX[size]}
          unoptimized
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full items-center justify-center font-display font-black text-white">
          {displayName.slice(0, 2).toUpperCase()}
        </div>
      )}
    </div>
  );
}
