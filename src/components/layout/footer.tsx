import Link from "next/link";
import { publicEnv } from "@/lib/env";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-white/10 bg-graphite-950/90">
      <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="font-display text-sm font-bold uppercase tracking-[0.18em] text-white">
              {publicEnv.NEXT_PUBLIC_APP_NAME}{" "}
              <span className="text-crimson-400">{"//"} {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}</span>
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Álbum digital coleccionable táctico conectado con Twitch. Economía 100% virtual sin
              dinero real ni apuestas.
            </p>
          </div>
          <div className="flex flex-wrap gap-4 text-xs font-medium uppercase tracking-wider text-slate-400">
            <Link href="/collection" className="hover:text-white">
              Colecciones
            </Link>
            <Link href="/leaderboard" className="hover:text-white">
              Ranking
            </Link>
            <Link href="/events" className="hover:text-white">
              Eventos
            </Link>
            <Link href="/admin" className="hover:text-crimson-300">
              Admin
            </Link>
          </div>
        </div>
        <div className="border-t border-white/8 pt-4 text-[11px] leading-relaxed text-slate-500">
          Proyecto fan comunitario no oficial creado para la comunidad{" "}
          {publicEnv.NEXT_PUBLIC_COMMUNITY_NAME}. No está afiliado, patrocinado ni respaldado por
          Riot Games, Inc. ni Twitch Interactive, Inc. Todos los recursos iniciales son placeholders
          originales reemplazables.
        </div>
      </div>
    </footer>
  );
}
