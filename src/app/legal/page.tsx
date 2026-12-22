import type { Metadata } from "next";
import Link from "next/link";
import { Cookie, FileText, Scale, ShieldCheck } from "lucide-react";
import { ManageCookiesButton } from "@/components/legal/cookie-consent";
import { Badge } from "@/components/ui/badge";
import { TacticalPanel, TacticalPanelContent } from "@/components/ui/tactical-panel";

export const metadata: Metadata = {
  title: "Aviso Legal, Privacidad, Cookies y Condiciones de Uso",
  description:
    "Aviso Legal (LSSI-CE), Política de Privacidad (RGPD / LOPDGDD), Política de Cookies y Condiciones de Uso de VALORANT COLLECTION | GUTACREW (valorantcards.com).",
};

export default function LegalPage() {
  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="border-b border-white/10 pb-6">
        <Badge variant="crimson">
          <Scale className="h-3 w-3" />
          Marco Legal · España / UE
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
          Información Legal
        </h1>

        <nav
          aria-label="Secciones legales"
          className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wider"
        >
          <a
            href="#aviso-legal"
            className="rounded-md border border-white/15 bg-graphite-900 px-3 py-1.5 text-slate-200 transition-colors hover:border-crimson-500/60 hover:text-white"
          >
            1. Aviso Legal
          </a>
          <a
            href="#privacidad"
            className="rounded-md border border-white/15 bg-graphite-900 px-3 py-1.5 text-slate-200 transition-colors hover:border-crimson-500/60 hover:text-white"
          >
            2. Privacidad
          </a>
          <a
            href="#cookies"
            className="rounded-md border border-white/15 bg-graphite-900 px-3 py-1.5 text-slate-200 transition-colors hover:border-crimson-500/60 hover:text-white"
          >
            3. Cookies
          </a>
          <a
            href="#condiciones"
            className="rounded-md border border-white/15 bg-graphite-900 px-3 py-1.5 text-slate-200 transition-colors hover:border-crimson-500/60 hover:text-white"
          >
            4. Condiciones de Uso
          </a>
        </nav>
      </div>

      {/* 1. AVISO LEGAL */}
      <TacticalPanel id="aviso-legal" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <Scale className="h-5 w-5 text-crimson-400" />
            1. Aviso Legal
          </h2>
          <p className="text-sm leading-relaxed text-slate-300">
            Conforme a la normativa vigente en materia de servicios de la sociedad de la información
            y comercio electrónico (LSSI-CE), se detallan los datos identificativos del responsable de
            esta plataforma:
          </p>
          <ul className="space-y-1.5 rounded-xl border border-white/10 bg-obsidian/70 p-4 text-sm text-slate-300">
            <li>
              <strong className="text-white">Titular:</strong> Diego Gutiérrez Toledo (alias:{" "}
              <span className="text-crimson-300">gutaardo16_</span>).
            </li>
            <li>
              <strong className="text-white">Ubicación y jurisdicción:</strong> Madrid, España.
            </li>
            <li>
              <strong className="text-white">Correo de contacto:</strong>{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-crimson-300 underline hover:text-crimson-200"
              >
                gutiigames2020@gmail.com
              </a>
            </li>
            <li>
              <strong className="text-white">Dominio:</strong>{" "}
              <code className="text-slate-200">https://gutacrew.valorantcards.com</code>
            </li>
          </ul>
          <p className="text-xs leading-relaxed text-slate-400">
            Software privado © 2026 Diego Gutiérrez Toledo (todos los derechos reservados).{" "}
            <strong className="text-slate-300">
              VALORANT COLLECTION | GUTACREW was created under Riot Games&apos; &ldquo;Legal Jibber
              Jabber&rdquo; policy using assets owned by Riot Games. Riot Games does not endorse or
              sponsor this project.
            </strong>{" "}
            Tampoco está afiliado ni respaldado por Twitch Interactive, Inc.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 2. POLÍTICA DE PRIVACIDAD */}
      <TacticalPanel id="privacidad" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-4 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            2. Política de Privacidad (RGPD / LOPDGDD)
          </h2>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Responsable del tratamiento
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Diego Gutiérrez Toledo (Madrid, España), disponible a través del correo electrónico{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-crimson-300 underline hover:text-crimson-200"
              >
                gutiigames2020@gmail.com
              </a>
              , es el responsable de los datos personales gestionados en este sitio web.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Datos tratados y finalidad
            </h3>
            <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-slate-300">
              <li>
                <strong className="text-white">Acceso mediante Twitch (OAuth):</strong> se guardan
                únicamente los datos públicos esenciales de tu cuenta de Twitch (identificador,
                nombre de usuario, nombre visible y avatar) para vincular tu álbum, saldo de
                GutoCredits y packs disponibles.
              </li>
              <li>
                <strong className="text-white">Progreso y colección:</strong> se registra tu
                inventario de cartas, packs abiertos o pendientes, logros, intercambios, posición en
                el ranking y actividad con los comandos del chat para ofrecer la experiencia
                interactiva.
              </li>
              <li>
                <strong className="text-white">Contribuciones vía PayPal:</strong> cualquier apoyo
                económico voluntario se procesa íntegramente fuera de esta web, en la plataforma de
                PayPal y sujeto a sus propios términos y política de privacidad.
              </li>
            </ul>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Proveedores tecnológicos (encargados del tratamiento)
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              Para el funcionamiento técnico de la plataforma se utilizan servicios de terceros con
              garantías adecuadas conforme al RGPD: <strong className="text-white">Vercel Inc.</strong>{" "}
              (alojamiento web y analítica opcional), <strong className="text-white">Supabase Inc.</strong>{" "}
              (base de datos PostgreSQL alojada en la Unión Europea — región París) y{" "}
              <strong className="text-white">Twitch Interactive, Inc.</strong> (autenticación OAuth e
              integración con el chat del directo). No se venden ni ceden datos personales a terceros
              con fines publicitarios.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="text-sm font-bold uppercase tracking-wide text-white">
              Base legal, conservación y derechos
            </h3>
            <p className="text-sm leading-relaxed text-slate-300">
              El tratamiento se fundamenta en tu consentimiento al conectarte y utilizar la
              plataforma. La información se mantendrá mientras tu cuenta o el proyecto sigan activos,
              o hasta que decidas solicitar su borrado.
            </p>
            <p className="text-sm leading-relaxed text-slate-300">
              Puedes ejercer tus derechos de acceso, rectificación, supresión, oposición, limitación
              y portabilidad escribiendo a{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-crimson-300 underline hover:text-crimson-200"
              >
                gutiigames2020@gmail.com
              </a>{" "}
              o eliminar tu perfil directamente desde{" "}
              <Link href="/profile" className="text-crimson-300 underline hover:text-crimson-200">
                tu perfil
              </Link>
              .
            </p>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 3. POLÍTICA DE COOKIES */}
      <TacticalPanel id="cookies" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
              <Cookie className="h-5 w-5 text-amber-400" />
              3. Política de Cookies
            </h2>
            <ManageCookiesButton />
          </div>

          <p className="text-sm leading-relaxed text-slate-300">
            Esta plataforma emplea únicamente cookies técnicas propias e imprescindibles para
            conservar tu sesión iniciada y asegurar el funcionamiento estable y seguro del servicio.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            La medición analítica opcional permanece desactivada hasta que la aceptes desde el aviso
            de entrada, y puedes cambiar tu decisión en cualquier momento mediante{" "}
            <strong className="text-white">Gestionar cookies</strong> en el pie de página.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            También puedes restringir o eliminar cookies desde los ajustes de tu navegador, teniendo
            en cuenta que desactivar las cookies técnicas impedirá mantener tu sesión iniciada.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 4. CONDICIONES DE USO */}
      <TacticalPanel id="condiciones" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-3 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <FileText className="h-5 w-5 text-sky-400" />
            4. Condiciones de Uso
          </h2>

          <p className="text-sm leading-relaxed text-slate-300">
            Los <strong className="text-white">GutoCredits</strong>, packs y cartas coleccionables
            del álbum tienen una finalidad estrictamente lúdica y comunitaria: carecen de valor
            económico real, no son canjeables por dinero y no representan ningún tipo de apuesta ni
            servicio financiero.{" "}
            <strong className="text-white">
              Todos los packs y cartas de la plataforma son 100% accesibles de forma gratuita
            </strong>{" "}
            jugando y participando en la comunidad sin necesidad de pagar.
          </p>
          <p className="text-sm leading-relaxed text-slate-300">
            Los packs de agradecimiento vinculados a suscripciones o bits en Twitch son un gesto
            comunitario voluntario por apoyar el canal del creador y no constituyen la venta de
            objetos digitales ni de propiedad intelectual de Riot Games. Las aportaciones mediante
            PayPal son completamente voluntarias y se destinan exclusivamente al mantenimiento
            técnico y alojamiento de la web. Queda prohibido el uso abusivo de automatizaciones, el
            aprovechamiento de errores técnicos o cualquier conducta que perjudique el
            funcionamiento de la plataforma o del chat de Twitch.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
