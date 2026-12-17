import type { Metadata } from "next";
import Link from "next/link";
import { Heart, Lock, Scale, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";

export const metadata: Metadata = {
  title: "Aviso Legal, Licencia Privada y Privacidad",
  description:
    "Software privado con todos los derechos reservados de @gutaardo16_, aviso legal de Riot Games (Legal Jibber Jabber), cumplimiento con Twitch y política de donaciones voluntarias.",
};

export default function LegalPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div>
        <Badge variant="crimson">
          <Scale className="h-3 w-3" />
          Propiedad y Cumplimiento
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
          Aviso Legal, Licencia y Privacidad
        </h1>
        <p className="mt-1 text-sm text-slate-400">
          Información oficial sobre la propiedad privada del software, las normas de Riot Games y
          Twitch, y el uso de datos en VALORANT COLLECTION | GUTACREW (@gutaardo16_).
        </p>
      </div>

      <TacticalPanel>
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
            <Lock className="h-5 w-5 text-crimson-400" />
            1. Software Privado — Todos los Derechos Reservados (@gutaardo16_)
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            El código fuente, arquitectura, diseño, lógica, base de datos y artes propios de{" "}
            <strong>VALORANT COLLECTION | GUTACREW</strong> son propiedad privada y exclusiva de{" "}
            <strong className="text-white">Diego (@gutaardo16_ / GutaCrew)</strong>.{" "}
            <strong className="text-crimson-300">Todos los derechos reservados (© 2026).</strong>
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            Queda estrictamente prohibida la copia, reproducción, distribución, modificación,
            despliegue, ingeniería inversa o uso total o parcial del código fuente o de sus
            recursos originales sin autorización previa y por escrito de su propietario.
          </p>
          <p className="text-xs text-slate-400">
            Esta reserva de derechos aplica exclusivamente al software y artes originales creados
            para la plataforma. Las imágenes, nombres y recursos del universo de VALORANT pertenecen
            exclusivamente a Riot Games, Inc.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>

      <TacticalPanel className="border-crimson-500/35">
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
            <ShieldCheck className="h-5 w-5 text-crimson-400" />
            2. Aviso Oficial de Riot Games (Legal Jibber Jabber)
          </h2>
          <blockquote className="rounded-lg border border-white/10 bg-obsidian/80 p-4 text-xs leading-relaxed text-slate-200">
            VALORANT COLLECTION was created under Riot Games&apos; &ldquo;Legal Jibber Jabber&rdquo;
            policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this
            project. VALORANT COLLECTION isn&apos;t endorsed by Riot Games and doesn&apos;t reflect
            the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, and all associated properties are trademarks
            or registered trademarks of Riot Games, Inc.
          </blockquote>
          <p className="text-xs leading-relaxed text-slate-400">
            Este álbum digital es un proyecto fan <strong>100% gratuito y sin muros de pago</strong>
            . Todas las cartas y sobres son obtenibles gratuitamente jugando en la web o participando
            en el chat de Twitch (<code className="text-slate-200">!pack</code>). No existe venta de
            cartas, apuestas, dinero real ni mercado secundario con valor monetario.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>

      <TacticalPanel>
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-lg font-bold uppercase tracking-wider text-white">
            <Heart className="h-5 w-5 text-sky-400" />
            3. Twitch y Donaciones Voluntarias de Hosting (PayPal)
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              <strong>Independencia de Twitch:</strong> VALORANT COLLECTION utiliza la API oficial
              de Twitch únicamente para iniciar sesión de forma segura (OAuth 2.0) e integrar la
              participación comunitaria del canal{" "}
              <strong className="text-white">@gutaardo16_</strong>. No está afiliado ni patrocinado
              por Twitch Interactive, Inc.
            </li>
            <li>
              <strong>Donaciones Voluntarias (PayPal):</strong> Si decides apoyar voluntariamente el
              coste del dominio y hosting mediante el enlace de PayPal, tu aportación es una
              donación sin contraprestación.{" "}
              <strong>No otorga cartas, sobres, Gutocoins ni ventajas</strong> en el álbum ni en el
              ranking.
            </li>
            <li>
              <strong>Privacidad y Eliminación de Cuenta:</strong> Solo almacenamos tu identificador
              numérico de Twitch, tu nombre de usuario y tu avatar público para asociar tu álbum.
              Puedes cerrar sesiones o eliminar definitivamente tu perfil y tus datos en cualquier
              momento desde{" "}
              <Link href="/profile" className="text-crimson-300 underline hover:text-crimson-200">
                tu perfil
              </Link>
              .
            </li>
          </ul>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
