import * as React from "react";
import { cn } from "@/lib/utils";

export function TacticalPanel({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-lg border border-white/10 bg-graphite-900/85 backdrop-blur-md transition-colors hover:border-white/20",
        className,
      )}
      {...props}
    />
  );
}

export function TacticalPanelHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("flex flex-col gap-1.5 border-b border-white/10 px-5 py-4", className)}
      {...props}
    />
  );
}

export function TacticalPanelContent({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("p-5", className)} {...props} />;
}
