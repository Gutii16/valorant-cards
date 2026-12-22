import { Database } from "lucide-react";
import { EmptyState } from "@/components/feedback/states";
import { getMaintenanceModeConfig } from "@/lib/site-config/maintenance";
import { getAdminOverviewSnapshot } from "@/modules/admin/infrastructure/admin.repository";
import { AdminConsoleClient } from "@/modules/admin/presentation/admin-console-client";
import { requireAdminPage } from "@/modules/auth/application/guards";

type AdminSnapshot = Awaited<ReturnType<typeof getAdminOverviewSnapshot>>;
type AdminLoadResult =
  | { status: "ok"; snapshot: AdminSnapshot }
  | { status: "unavailable" };

export const maxDuration = 30;

const ADMIN_SNAPSHOT_TIMEOUT_MS = 20_000;

async function loadAdminSnapshot(): Promise<AdminLoadResult> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const snapshot = await Promise.race([
      getAdminOverviewSnapshot(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error("admin_snapshot_timeout")), ADMIN_SNAPSHOT_TIMEOUT_MS);
      }),
    ]);
    return { status: "ok", snapshot };
  } catch (error) {
    console.error("[admin] snapshot failed", error instanceof Error ? error.message : error);
    return { status: "unavailable" };
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export default async function AdminPage() {
  const [auth, result, initialMaintenance] = await Promise.all([
    requireAdminPage(),
    loadAdminSnapshot(),
    getMaintenanceModeConfig(),
  ]);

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

  return (
    <AdminConsoleClient
      adminName={auth.user.displayName}
      snapshot={result.snapshot}
      initialMaintenance={initialMaintenance}
    />
  );
}
