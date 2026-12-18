import type { Metadata } from "next";
import Link from "next/link";
import { Cookie, FileText, Lock, Scale, ShieldCheck } from "lucide-react";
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
      {/* Header & Quick Section Anchors */}
      <div className="border-b border-white/10 pb-6">
        <Badge variant="crimson">
          <Scale className="h-3 w-3" />
          Marco Legal y Cumplimiento · España / UE
        </Badge>
        <h1 className="mt-2 font-display text-3xl font-black uppercase tracking-wide text-white">
          Información Legal y Privacidad
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Textos legales aplicables a{" "}
          <strong className="text-slate-200">VALORANT COLLECTION | GUTACREW</strong> (
          <code className="text-crimson-300">https://valorantcards.com</code>) conforme a la
          normativa española y europea vigente (LSSI-CE, RGPD y LOPDGDD).
        </p>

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
            2. Privacidad (RGPD)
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
        <TacticalPanelContent className="flex flex-col gap-4 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <Scale className="h-5 w-5 text-crimson-400" />
            1. Aviso Legal (LSSI-CE)
          </h2>

          <p className="text-sm leading-relaxed text-slate-300">
            En cumplimiento del deber de información previsto en el artículo 10 de la Ley 34/2002,
            de 11 de julio, de Servicios de la Sociedad de la Información y de Comercio Electrónico
            (LSSI-CE), se facilitan los datos identificativos del responsable de esta plataforma:
          </p>

          <div className="grid gap-2 rounded-xl border border-white/10 bg-obsidian/70 p-4 text-xs text-slate-300 sm:grid-cols-2">
            <p>
              <strong className="text-white">Titular:</strong> Diego Gutiérrez Toledo (alias{" "}
              <span className="text-crimson-300">@gutaardo16_</span>)
            </p>
            <p>
              <strong className="text-white">Ubicación y Jurisdicción:</strong> Madrid, España
            </p>
            <p>
              <strong className="text-white">Correo electrónico:</strong>{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-crimson-300 underline hover:text-crimson-200"
              >
                gutiigames2020@gmail.com
              </a>
            </p>
            <p>
              <strong className="text-white">Dominio oficial:</strong>{" "}
              <code className="text-slate-200">https://valorantcards.com</code>
            </p>
          </div>

          <div className="space-y-2.5 text-sm leading-relaxed text-slate-300">
            <p>
              <strong className="text-white">Naturaleza del proyecto:</strong>{" "}
              <strong>VALORANT COLLECTION | GUTACREW</strong> es una plataforma comunitaria y de
              entretenimiento <strong>100% gratuita</strong> y sin ánimo de lucro creada para los
              seguidores del canal de Twitch <strong>@gutaardo16_</strong>. Cualquier aportación
              voluntaria realizada a través de PayPal tiene carácter de donación libre destinada
              exclusivamente a cubrir costes de dominio y alojamiento, sin otorgar cartas, packs,
              Gutocoins ni ventaja alguna.
            </p>
            <p>
              <strong className="text-white">Propiedad intelectual del software:</strong> El código
              fuente, arquitectura, diseño, base de datos y artes originales de esta web son
              propiedad privada de <strong className="text-white">Diego Gutiérrez Toledo</strong>{" "}
              (© 2026 — Todos los derechos reservados). Queda prohibida su copia, distribución o
              explotación sin autorización previa y por escrito.
            </p>
          </div>

          <blockquote className="rounded-lg border border-crimson-500/30 bg-obsidian/80 p-4 text-xs leading-relaxed text-slate-300">
            <strong className="mb-1 block text-crimson-300">
              Aviso oficial de Riot Games (Legal Jibber Jabber) e independencia de Twitch:
            </strong>
            VALORANT COLLECTION was created under Riot Games&apos; &ldquo;Legal Jibber Jabber&rdquo;
            policy using assets owned by Riot Games. Riot Games does not endorse or sponsor this
            project. VALORANT COLLECTION isn&apos;t endorsed by Riot Games and doesn&apos;t reflect
            the views or opinions of Riot Games or anyone officially involved in producing or
            managing Riot Games properties. Riot Games, VALORANT, and all associated properties are
            trademarks or registered trademarks of Riot Games, Inc. Esta plataforma tampoco está
            afiliada, respaldada ni patrocinada por Twitch Interactive, Inc.
          </blockquote>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 2. POLÍTICA DE PRIVACIDAD (RGPD / LOPDGDD) */}
      <TacticalPanel id="privacidad" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-4 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            2. Política de Privacidad (RGPD / LOPDGDD)
          </h2>

          <p className="text-sm leading-relaxed text-slate-300">
            El tratamiento de datos personales realizado en{" "}
            <code className="text-slate-200">https://valorantcards.com</code> cumple íntegramente
            con el Reglamento (UE) 2016/679 General de Protección de Datos (<strong>RGPD</strong>) y
            la Ley Orgánica 3/2018 de Protección de Datos Personales y garantía de los derechos
            digitales (<strong>LOPDGDD</strong>).
          </p>

          <ul className="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">Responsable del tratamiento:</strong> Diego Gutiérrez
              Toledo (<code className="text-slate-200">gutiigames2020@gmail.com</code>, Madrid,
              España).
            </li>
            <li>
              <strong className="text-white">Datos recopilados (principio de minimización):</strong>{" "}
              Al iniciar sesión mediante Twitch OAuth 2.0 únicamente almacenamos tu identificador
              numérico de Twitch (<code>twitch_id</code>), nombre de usuario, nombre visible, avatar
              público de Twitch, etiqueta comunitaria del canal (Follower/Sub/VIP/Mod) y tu progreso
              dentro del juego (álbum, inventario, historial de packs, intercambios, logros y saldo
              virtual de Gutocoins). No solicitamos ni almacenamos tu contraseña de Twitch, correo
              personal ni datos bancarios.
            </li>
            <li>
              <strong className="text-white">Finalidad y base jurídica:</strong> Gestionar tu cuenta
              de coleccionista, sincronizar recompensas con el chat de Twitch (<code>!pack</code>),
              mostrar rankings públicos si tu perfil es público y prevenir fraudes o abusos técnicos.
              La base legal es tu consentimiento expreso al conectar tu cuenta de Twitch (art. 6.1.a
              RGPD), la prestación del servicio solicitado (art. 6.1.b) y el interés legítimo en la
              seguridad informática (art. 6.1.f).
            </li>
            <li>
              <strong className="text-white">Encargados de tratamiento e infraestructura:</strong>{" "}
              Los datos se alojan en infraestructura segura mediante <strong>Supabase</strong>{" "}
              (región Unión Europea <code>eu-west-3</code>, París) y <strong>Vercel</strong> para el
              alojamiento web, bajo sus respectivos acuerdos de protección de datos y cláusulas
              contractuales tipo. Nunca vendemos ni cedemos datos a terceros con fines comerciales.
            </li>
            <li>
              <strong className="text-white">Plazo de conservación:</strong> Tus datos se conservan
              mientras mantengas activa tu cuenta en la plataforma. Las sesiones inactivas y
              registros temporales de presencia online se purgan automáticamente.
            </li>
            <li>
              <strong className="text-white">Tus derechos (ARSOPOL):</strong> Puedes ejercer en
              cualquier momento tus derechos de acceso, rectificación, supresión, oposición,
              limitación del tratamiento y portabilidad escribiendo a{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-crimson-300 underline hover:text-crimson-200"
              >
                gutiigames2020@gmail.com
              </a>
              . Además, puedes <strong>eliminar definitivamente tu perfil y todos tus datos</strong>{" "}
              de forma inmediata y autónoma desde{" "}
              <Link href="/profile" className="text-crimson-300 underline hover:text-crimson-200">
                tu perfil
              </Link>
              . También tienes derecho a presentar una reclamación ante la Agencia Española de
              Protección de Datos (
              <a
                href="https://www.aepd.es"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-200 underline hover:text-white"
              >
                www.aepd.es
              </a>
              ).
            </li>
          </ul>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 3. POLÍTICA DE COOKIES */}
      <TacticalPanel id="cookies" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-4 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
              <Cookie className="h-5 w-5 text-amber-400" />
              3. Política de Cookies
            </h2>
            <ManageCookiesButton />
          </div>

          <p className="text-sm leading-relaxed text-slate-300">
            Esta web utiliza exclusivamente cookies técnicas necesarias para su funcionamiento
            seguro y almacenamiento local para recordar tus preferencias.{" "}
            <strong className="text-white">
              No utilizamos cookies publicitarias ni rastreadores de redes de anuncios.
            </strong>
          </p>

          <div className="overflow-x-auto rounded-xl border border-white/10">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-white/10 bg-obsidian/80 uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Nombre</th>
                  <th className="px-4 py-2.5">Tipo</th>
                  <th className="px-4 py-2.5">Finalidad</th>
                  <th className="px-4 py-2.5">Duración</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8 text-slate-300">
                <tr>
                  <td className="px-4 py-2.5 font-mono text-white">vc_session</td>
                  <td className="px-4 py-2.5">Técnica (HttpOnly / Secure)</td>
                  <td className="px-4 py-2.5">
                    Mantiene tu sesión autenticada con Twitch de forma segura.
                  </td>
                  <td className="px-4 py-2.5">Hasta 14 días o cierre de sesión</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-white">vc_oauth_state</td>
                  <td className="px-4 py-2.5">Técnica (Seguridad)</td>
                  <td className="px-4 py-2.5">
                    Verificación anti-CSRF y PKCE (S256) durante el inicio de sesión con Twitch.
                  </td>
                  <td className="px-4 py-2.5">10 minutos</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-white">vc_cookie_consent_v1</td>
                  <td className="px-4 py-2.5">LocalStorage (Preferencia)</td>
                  <td className="px-4 py-2.5">
                    Recuerda tu elección de configuración de cookies.
                  </td>
                  <td className="px-4 py-2.5">Persistente hasta borrado</td>
                </tr>
                <tr>
                  <td className="px-4 py-2.5 font-mono text-white">vc_gtd_visitor_id</td>
                  <td className="px-4 py-2.5">LocalStorage (Técnica)</td>
                  <td className="px-4 py-2.5">
                    Identificador aleatorio anónimo para contar personas conectadas en tiempo real.
                  </td>
                  <td className="px-4 py-2.5">Sesión activa (purga automática 10 min)</td>
                </tr>
              </tbody>
            </table>
          </div>

          <p className="text-xs leading-relaxed text-slate-400">
            Puedes modificar o revocar tu consentimiento en cualquier momento pulsando{" "}
            <strong>Gestionar cookies</strong> en esta sección o en el pie de página, así como
            configurar tu navegador (Chrome, Firefox, Edge, Safari) para bloquear o eliminar
            cookies. Ten en cuenta que deshabilitar las cookies técnicas impedirá iniciar sesión con
            Twitch.
          </p>
        </TacticalPanelContent>
      </TacticalPanel>

      {/* 4. CONDICIONES DE USO */}
      <TacticalPanel id="condiciones" className="scroll-mt-24">
        <TacticalPanelContent className="flex flex-col gap-4 p-6">
          <h2 className="flex items-center gap-2 font-display text-xl font-bold uppercase tracking-wider text-white">
            <FileText className="h-5 w-5 text-sky-400" />
            4. Condiciones de Uso
          </h2>

          <p className="text-sm leading-relaxed text-slate-300">
            El acceso y utilización de <strong className="text-white">valorantcards.com</strong>{" "}
            implica la aceptación de las presentes normas de convivencia y uso responsable:
          </p>

          <ul className="list-disc space-y-2.5 pl-5 text-sm leading-relaxed text-slate-300">
            <li>
              <strong className="text-white">Economía 100% virtual:</strong> Los{" "}
              <strong>Gutocoins</strong>, cartas y packs son activos puramente virtuales sin valor
              económico real. Queda estrictamente prohibida su compraventa por dinero real, apuestas
              o intercambio comercial fuera de la plataforma.
            </li>
            <li>
              <strong className="text-white">Juego limpio y conducta:</strong> No está permitido el
              uso de scripts automatizados, multicuentas abusivas, explotación de errores técnicos ni
              el uso de lenguaje ofensivo o discriminatorio en perfiles o notas de intercambio.
            </li>
            <li>
              <strong className="text-white">Moderación y disponibilidad:</strong> El titular se
              reserva el derecho de suspender cuentas que incumplan estas normas, ajustar
              probabilidades o activar el modo mantenimiento para realizar mejoras y actualizaciones
              en el servicio.
            </li>
            <li>
              <strong className="text-white">Legislación aplicable y jurisdicción:</strong> Estas
              condiciones se rigen por la legislación española. Para cualquier controversia que
              pudiera derivarse del acceso o uso de la web, las partes se someten a los Juzgados y
              Tribunales de <strong className="text-white">Madrid, España</strong>, salvo que la
              normativa imperativa de consumidores establezca otro fuero.
            </li>
          </ul>

          <div className="flex items-center gap-2 border-t border-white/10 pt-4 text-xs text-slate-400">
            <Lock className="h-3.5 w-3.5 text-crimson-400" />
            <span>
              Última actualización: diciembre de 2026 · Contacto legal:{" "}
              <a
                href="mailto:gutiigames2020@gmail.com"
                className="text-slate-200 underline hover:text-white"
              >
                gutiigames2020@gmail.com
              </a>
            </span>
          </div>
        </TacticalPanelContent>
      </TacticalPanel>
    </div>
  );
}
