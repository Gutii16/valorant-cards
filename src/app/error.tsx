"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[Global Error Boundary]", error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-20 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-lg border border-crimson-500/40 bg-crimson-500/15 text-crimson-400">
        <AlertTriangle className="h-7 w-7" />
      </div>
      <h1 className="font-display text-2xl font-black uppercase tracking-wide text-white">
        Interrupción inesperada
      </h1>
      <p className="mt-2 text-sm text-slate-400">
        Ocurrió un error al cargar esta vista. Ninguna transacción económica o de inventario ha sido
        alterada.
      </p>
      <Button type="button" className="mt-6" onClick={() => reset()}>
        <RotateCcw className="h-4 w-4" />
        Reintentar
      </Button>
    </div>
  );
}
