import Link from "next/link";
import { ArrowLeft, Construction } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/feedback/states";

export function PhaseRouteShell({
  route,
  title,
  description,
  targetPhase,
}: {
  route: string;
  title: string;
  description: string;
  targetPhase: string;
}) {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="crimson">{targetPhase}</Badge>
            <span className="font-mono text-xs text-slate-400">{route}</span>
          </div>
          <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
            {title}
          </h1>
        </div>
        <Button asChild variant="secondary" size="sm">
          <Link href="/">
            <ArrowLeft className="h-4 w-4" />
            Volver al inicio
          </Link>
        </Button>
      </div>

      <EmptyState
        icon={<Construction className="h-6 w-6" />}
        title="Módulo preparado en arquitectura base"
        description={description}
      />
    </div>
  );
}
