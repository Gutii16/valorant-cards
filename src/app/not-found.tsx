import Link from "next/link";
import { Compass } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { Button } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-20">
      <EmptyState
        icon={<Compass className="h-6 w-6" />}
        title="404 — Sector no encontrado"
        description="La ruta solicitada no existe en VALORANT COLLECTION o fue reubicada."
        action={
          <Button asChild>
            <Link href="/">Volver a la base</Link>
          </Button>
        }
      />
    </div>
  );
}
