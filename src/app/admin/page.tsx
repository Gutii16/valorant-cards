import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { getAdminOverviewSnapshot } from "@/modules/admin/infrastructure/admin.repository";
import { AdminConsoleClient } from "@/modules/admin/presentation/admin-console-client";
import { requireAdminPage } from "@/modules/auth/application/guards";

type AdminSnapshot = Awaited<ReturnType<typeof getAdminOverviewSnapshot>>;
type AdminLoadResult =
  | { status: "ok"; snapshot: AdminSnapshot }
  | { status: "unavailable" };

async function loadAdminSnapshot(): Promise<AdminLoadResult> {
  try {
    const snapshot = await getAdminOverviewSnapshot();
    return { status: "ok", snapshot };
  } catch {
    return { status: "unavailable" };
  }
}

export default async function AdminPage() {
  const auth = await requireAdminPage();
  const result = await loadAdminSnapshot();

  if (result.status === "unavailable") {
    return (
      <div className="mx-auto max-w-4xl px-4 py-16">
        <EmptyState
          icon={<Database className="h-6 w-6" />}
          title="Panel administrativo no disponible"
          description="No se pudo conectar con PostgreSQL/Supabase para cargar los datos del backoffice."
        />
      </div>
    );
  }

  return <AdminConsoleClient adminName={auth.user.displayName} snapshot={result.snapshot} />;
}
