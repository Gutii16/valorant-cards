import { CalendarClock, Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { Badge } from "@/components/ui/badge";
import { getCurrentAuthContext } from "@/modules/auth/application/guards";
import { listEventsService } from "@/modules/events/application/events.service";
import type { EventOverviewDto } from "@/modules/events/domain/types";
import { EventsClient } from "@/modules/events/presentation/events-client";

type EventsLoadResult =
  | { status: "ok"; events: EventOverviewDto[]; isAuthenticated: boolean }
  | { status: "unavailable" };

async function loadEvents(): Promise<EventsLoadResult> {
  const auth = await getCurrentAuthContext();
  try {
    const events = await listEventsService(auth?.user.id ?? null);
    return { status: "ok", events, isAuthenticated: Boolean(auth) };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function EventsPage() {
  const result = await loadEvents();

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-6">
        <Badge variant="crimson">
          <CalendarClock className="h-3 w-3" />
          Campañas Temporales
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white sm:text-4xl">
          Eventos de la Comunidad
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Participa en operaciones por tiempo limitado para conseguir cartas exclusivas, packs
          especiales y GutoCredits.
        </p>
      </div>

      {result.status === "unavailable" ? (
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Eventos no disponibles sin base de datos"
          description="Conecta PostgreSQL/Supabase y ejecuta el seed inicial para ver el evento de lanzamiento."
        />
      ) : result.events.length === 0 ? (
        <EmptyState
          icon={<CalendarClock className="h-6 w-6" />}
          title="No hay eventos activos actualmente"
          description="Mantente atento a los directos de GutaCrew en Twitch para el próximo evento temporal."
        />
      ) : (
        <EventsClient events={result.events} isAuthenticated={result.isAuthenticated} />
      )}
    </div>
  );
}
