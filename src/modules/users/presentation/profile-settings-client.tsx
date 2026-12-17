"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, Eye, EyeOff, Globe, Laptop, LogOut, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { TacticalPanel, TacticalPanelContent, TacticalPanelHeader } from "@/components/ui/tactical-panel";
import { Badge } from "@/components/ui/badge";
import { ErrorBanner } from "@/components/feedback/states";

interface SessionItem {
  id: string;
  userAgent: string | null;
  createdAt: string;
  lastSeenAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export function ProfileSettingsClient({
  initialIsPublic,
  initialBio,
  initialSessions,
}: {
  initialIsPublic: boolean;
  initialBio: string;
  initialSessions: SessionItem[];
}) {
  const router = useRouter();
  const [isProfilePublic, setIsProfilePublic] = React.useState(initialIsPublic);
  const [bio, setBio] = React.useState(initialBio);
  const [saving, setSaving] = React.useState(false);
  const [savedOk, setSavedOk] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [sessions, setSessions] = React.useState<SessionItem[]>(initialSessions);
  const [revokingId, setRevokingId] = React.useState<string | null>(null);
  const [revokingAll, setRevokingAll] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState("");
  const [deletingProfile, setDeletingProfile] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);

  async function handleDeleteOwnProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (deletingProfile || deleteConfirmText.trim().toUpperCase() !== "ELIMINAR") return;
    setDeletingProfile(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/v1/users/me", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmation: deleteConfirmText.trim() }),
      });
      const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
      if (!res.ok) {
        throw new Error(data?.error?.message ?? "No se pudo eliminar tu perfil.");
      }
      router.push("/");
      router.refresh();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Error al eliminar el perfil.");
      setDeletingProfile(false);
    }
  }

  async function handleSavePreferences(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setSavedOk(false);
    setError(null);

    try {
      const res = await fetch("/api/v1/users/me/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isProfilePublic, bio }),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
        throw new Error(data?.error?.message ?? "No se pudieron guardar las preferencias.");
      }

      setSavedOk(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error inesperado al guardar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleRevokeSession(sessionId: string) {
    setRevokingId(sessionId);
    setError(null);
    try {
      const res = await fetch(`/api/v1/auth/sessions/${sessionId}`, { method: "DELETE" });
      if (!res.ok) {
        throw new Error("No se pudo revocar la sesión.");
      }
      setSessions((prev) => prev.filter((item) => item.id !== sessionId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al revocar sesión.");
    } finally {
      setRevokingId(null);
    }
  }

  async function handleLogoutAll() {
    setRevokingAll(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/auth/logout-all", { method: "POST" });
      if (!res.ok) {
        throw new Error("No se pudieron cerrar todas las sesiones.");
      }
      router.push("/login");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al cerrar sesiones.");
      setRevokingAll(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <TacticalPanel className="lg:col-span-6">
        <TacticalPanelHeader>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
            Privacidad y Perfil Público
          </h2>
          <p className="text-xs text-slate-400">
            Controla si otros miembros de la comunidad pueden consultar tus estadísticas y perfil.
          </p>
        </TacticalPanelHeader>
        <TacticalPanelContent>
          <form onSubmit={handleSavePreferences} className="flex flex-col gap-5">
            {error ? <ErrorBanner message={error} /> : null}

            <div className="flex items-center justify-between gap-4 rounded-md border border-white/10 bg-obsidian/70 p-4">
              <div className="flex items-start gap-3">
                {isProfilePublic ? (
                  <Eye className="mt-0.5 h-5 w-5 text-emerald-400" />
                ) : (
                  <EyeOff className="mt-0.5 h-5 w-5 text-slate-400" />
                )}
                <div>
                  <p className="text-sm font-semibold text-white">
                    {isProfilePublic ? "Perfil Público Activo" : "Perfil Privado"}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-400">
                    {isProfilePublic
                      ? "Cualquier visitante puede ver tus estadísticas en tu enlace público."
                      : "Solo tú y la administración podéis acceder a tu página de perfil."}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant={isProfilePublic ? "secondary" : "outline"}
                onClick={() => setIsProfilePublic((prev) => !prev)}
              >
                <Globe className="h-3.5 w-3.5" />
                {isProfilePublic ? "Hacer privado" : "Hacer público"}
              </Button>
            </div>

            <div className="flex flex-col gap-2">
              <label
                htmlFor="profile-bio"
                className="text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Biografía de coleccionista ({bio.length}/300)
              </label>
              <textarea
                id="profile-bio"
                rows={3}
                maxLength={300}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ej. Buscando cartas Legendarias de la Temporada 01 en GutaCrew..."
                className="w-full rounded-md border border-white/15 bg-obsidian/80 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson-500/70"
              />
            </div>

            <div className="flex items-center gap-3">
              <Button type="submit" disabled={saving}>
                {saving ? "Guardando..." : "Guardar preferencias"}
              </Button>
              {savedOk ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                  <Check className="h-4 w-4" />
                  Cambios guardados
                </span>
              ) : null}
            </div>
          </form>
        </TacticalPanelContent>
      </TacticalPanel>

      <TacticalPanel className="lg:col-span-6">
        <TacticalPanelHeader className="flex-row items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-bold uppercase tracking-wider text-white">
              Sesiones Activas ({sessions.length})
            </h2>
            <p className="text-xs text-slate-400">
              Revoca cualquier dispositivo o cierra sesión globalmente.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant="destructive"
            disabled={revokingAll}
            onClick={handleLogoutAll}
          >
            <LogOut className="h-3.5 w-3.5" />
            Cerrar todas
          </Button>
        </TacticalPanelHeader>
        <TacticalPanelContent className="flex flex-col gap-3">
          {sessions.map((session) => (
            <div
              key={session.id}
              className="flex items-center justify-between gap-3 rounded-md border border-white/10 bg-obsidian/65 p-3.5"
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <Laptop className="h-4 w-4 shrink-0 text-crimson-400" />
                  <p className="truncate text-xs font-semibold text-white">
                    {session.userAgent ?? "Navegador web"}
                  </p>
                  {session.isCurrent ? <Badge variant="crimson">Actual</Badge> : null}
                </div>
                <p className="mt-1 font-mono text-[11px] text-slate-400">
                  Última actividad: {new Date(session.lastSeenAt).toLocaleString("es-ES")}
                </p>
              </div>
              {!session.isCurrent ? (
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Revocar sesión"
                  disabled={revokingId === session.id}
                  onClick={() => handleRevokeSession(session.id)}
                >
                  <Trash2 className="h-4 w-4 text-slate-400 hover:text-crimson-400" />
                </Button>
              ) : null}
            </div>
          ))}
        </TacticalPanelContent>
      </TacticalPanel>

      {/* Self-service account deletion (GDPR / Right to Erasure) */}
      <TacticalPanel className="border-crimson-500/40 bg-crimson-950/15 lg:col-span-12">
        <TacticalPanelHeader>
          <h2 className="font-display text-lg font-bold uppercase tracking-wider text-crimson-300">
            Eliminar Mi Perfil y Datos
          </h2>
          <p className="text-xs text-slate-400">
            Esta acción borra permanentemente tu perfil, álbum, inventario, Gutocoins e historial de
            VALORANT COLLECTION. No afecta a tu cuenta de Twitch.
          </p>
        </TacticalPanelHeader>
        <TacticalPanelContent>
          <form
            onSubmit={handleDeleteOwnProfile}
            className="flex flex-col gap-3 sm:flex-row sm:items-end"
          >
            <div className="flex-1">
              {deleteError ? <ErrorBanner message={deleteError} /> : null}
              <label
                htmlFor="delete-profile-confirm"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Escribe <strong className="text-crimson-300">ELIMINAR</strong> para confirmar
              </label>
              <input
                id="delete-profile-confirm"
                type="text"
                value={deleteConfirmText}
                onChange={(e) => setDeleteConfirmText(e.target.value)}
                placeholder="ELIMINAR"
                className="h-10 w-full rounded-md border border-crimson-500/35 bg-obsidian/80 px-3 text-sm text-white placeholder:text-slate-600"
              />
            </div>
            <Button
              type="submit"
              variant="destructive"
              disabled={
                deletingProfile || deleteConfirmText.trim().toUpperCase() !== "ELIMINAR"
              }
            >
              <Trash2 className="h-4 w-4" />
              {deletingProfile ? "Eliminando..." : "Eliminar mi perfil"}
            </Button>
          </form>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
