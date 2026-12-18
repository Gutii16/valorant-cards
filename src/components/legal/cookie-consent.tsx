"use client";

import * as React from "react";
import Link from "next/link";
import { Cookie, Settings2, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export const COOKIE_CONSENT_STORAGE_KEY = "vc_cookie_consent_v1";
export const OPEN_COOKIE_MODAL_EVENT = "vc:open-cookie-settings";

export interface CookieConsentState {
  necessary: true;
  analytics: boolean;
  updatedAt: string;
}

export function openCookieSettings() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(OPEN_COOKIE_MODAL_EVENT));
  }
}

function readStoredConsent(): CookieConsentState | null {
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentState>;
    if (typeof parsed.analytics === "boolean") {
      return {
        necessary: true,
        analytics: parsed.analytics,
        updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : new Date().toISOString(),
      };
    }
    return null;
  } catch {
    return null;
  }
}

const CONSENT_CHANGED_EVENT = "vc:cookie-consent-changed";

function saveConsent(analytics: boolean): CookieConsentState {
  const next: CookieConsentState = {
    necessary: true,
    analytics,
    updatedAt: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(COOKIE_CONSENT_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors
  }
  window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT));
  return next;
}

function subscribeConsentStore(callback: () => void) {
  window.addEventListener(CONSENT_CHANGED_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(CONSENT_CHANGED_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getClientConsentRaw(): string {
  try {
    return window.localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY) ?? "UNSET";
  } catch {
    return "UNSET";
  }
}

function getServerConsentRaw(): string {
  return "SSR";
}

export function ManageCookiesButton({
  className,
  label = "Gestionar cookies",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={openCookieSettings}
      className={
        className ??
        "inline-flex items-center gap-1.5 rounded-md border border-white/15 bg-graphite-800/90 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-crimson-500/60 hover:text-white cursor-pointer"
      }
    >
      <Settings2 className="h-3.5 w-3.5 text-crimson-400" />
      {label}
    </button>
  );
}

export function CookieConsentManager() {
  const rawStore = React.useSyncExternalStore(
    subscribeConsentStore,
    getClientConsentRaw,
    getServerConsentRaw,
  );
  const consent = React.useMemo<CookieConsentState | null>(() => {
    if (rawStore === "SSR" || rawStore === "UNSET") return null;
    return readStoredConsent();
  }, [rawStore]);

  const [modalOpen, setModalOpen] = React.useState(false);
  const [analyticsDraft, setAnalyticsDraft] = React.useState(true);

  React.useEffect(() => {
    const onOpen = () => {
      const current = readStoredConsent();
      setAnalyticsDraft(current ? current.analytics : true);
      setModalOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_COOKIE_MODAL_EVENT, onOpen);
  }, []);

  if (rawStore === "SSR") return null;

  function acceptAll() {
    saveConsent(true);
    setAnalyticsDraft(true);
    setModalOpen(false);
  }

  function acceptNecessaryOnly() {
    saveConsent(false);
    setAnalyticsDraft(false);
    setModalOpen(false);
  }

  function saveCustom() {
    saveConsent(analyticsDraft);
    setModalOpen(false);
  }

  return (
    <>
      {/* First-visit sleek bottom banner */}
      {!consent && !modalOpen ? (
        <div
          role="dialog"
          aria-label="Aviso de cookies"
          className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-4xl rounded-xl border border-white/15 bg-graphite-950/95 p-4 shadow-[0_18px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl sm:p-5"
        >
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-crimson-500/40 bg-crimson-500/15 text-crimson-300">
                <Cookie className="h-4 w-4" />
              </div>
              <div className="text-xs leading-relaxed text-slate-300">
                <p className="font-semibold text-white">Uso de cookies y almacenamiento técnico</p>
                <p className="mt-0.5 text-slate-400">
                  Utilizamos cookies técnicas imprescindibles para tu sesión de Twitch y medición
                  técnica opcional (sin publicidad ni rastreadores de terceros). Consulta la{" "}
                  <Link href="/legal#cookies" className="text-crimson-300 underline hover:text-crimson-200">
                    Política de Cookies
                  </Link>
                  .
                </p>
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="ghost" onClick={() => setModalOpen(true)}>
                Configurar
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={acceptNecessaryOnly}>
                Solo necesarias
              </Button>
              <Button type="button" size="sm" variant="primary" onClick={acceptAll}>
                Aceptar todas
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Preferences Modal */}
      {modalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configuración de cookies"
          className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-graphite-900 p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-4">
              <div className="flex items-center gap-2.5">
                <Cookie className="h-5 w-5 text-crimson-400" />
                <h2 className="font-display text-lg font-black uppercase tracking-wide text-white">
                  Gestionar Cookies
                </h2>
              </div>
              <button
                type="button"
                aria-label="Cerrar configuración de cookies"
                onClick={() => setModalOpen(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-white/5 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-col gap-3 text-xs">
              {/* Strictly necessary */}
              <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-1.5 font-semibold text-white">
                    <ShieldCheck className="h-4 w-4 text-emerald-400" />
                    Cookies técnicas y de sesión (Necesarias)
                  </span>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                    Siempre activas
                  </span>
                </div>
                <p className="mt-1.5 leading-relaxed text-slate-400">
                  Imprescindibles para iniciar sesión con Twitch (<code>vc_session</code>, PKCE
                  OAuth), proteger contra CSRF y guardar tus preferencias de cookies. No recogen
                  datos publicitarios.
                </p>
              </div>

              {/* Optional technical analytics */}
              <label className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-white/12 bg-obsidian/60 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">
                    Analítica agregada y telemetría de rendimiento
                  </span>
                  <input
                    type="checkbox"
                    checked={analyticsDraft}
                    onChange={(e) => setAnalyticsDraft(e.target.checked)}
                    className="h-4 w-4 accent-crimson-500 cursor-pointer"
                  />
                </div>
                <p className="leading-relaxed text-slate-400">
                  Ayuda a medir el rendimiento técnico y la estabilidad de la web de forma agregada
                  y anónima (sin perfiles comerciales ni cookies publicitarias).
                </p>
              </label>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-4">
              <Link
                href="/legal#cookies"
                onClick={() => setModalOpen(false)}
                className="text-xs text-slate-400 underline hover:text-white"
              >
                Ver Política de Cookies completa
              </Link>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="sm" variant="secondary" onClick={acceptNecessaryOnly}>
                  Solo necesarias
                </Button>
                <Button type="button" size="sm" variant="primary" onClick={saveCustom}>
                  Guardar preferencias
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
