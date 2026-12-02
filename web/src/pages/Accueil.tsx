// Accueil, repris de l'app Softr :
// - salarié(e)s (Back-office, Distance) : bloc « Tableau de bord salarié » ;
// - tablettes : « Anniversaires (tablettes) » puis la pointeuse partagée.

import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { Clock, CalendarDays, Sun, MessageSquare, FileText, User, TrendingUp, ChevronRight, LogIn, RefreshCw } from "lucide-react";
import { api } from "../api";
import { aRole, useSession } from "../session";
import { Anniversaires } from "../components/Anniversaires";
import { EncartApp } from "../components/AppMobile";
import { CadranSemaine, formatHeures, MontantCumul, useHeures } from "../components/Heures";
import { CartePointage, Horloge } from "../components/Pointeuse";
import { Bouton, Chargement, Erreur, useDonnees, Vide } from "../components/ui";
import type { Pointage } from "@shared/types";

const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const dateLongue = (d: Date) => majuscule(new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "long", day: "numeric", month: "long" }).format(d));
const heureMinute = (d: Date) => new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", hour: "2-digit", minute: "2-digit" }).format(d);

const ACCES = [
  { to: "/pointage", label: "Pointage", desc: "Pointer et suivre ma semaine", Icon: Clock },
  { to: "/planning", label: "Mon planning", desc: "Mes horaires prévus", Icon: CalendarDays },
  { to: "/conges", label: "Mes congés", desc: "Poser une demande, suivre l'état", Icon: Sun },
  { to: "/communication", label: "Notes internes", desc: "Les infos de l'équipe", Icon: MessageSquare },
  { to: "/commande-communication", label: "Commande communication", desc: "Demander un support", Icon: FileText },
  { to: "/informations", label: "Informations", desc: "Mon profil et mon contrat", Icon: User },
];

function TitreCarte({ children, droite }: { children: string; droite?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-2">
      <h2 className="m-0 text-base font-semibold text-nuit">{children}</h2>
      {droite}
    </div>
  );
}

function TableauDeBord() {
  const { me } = useSession();
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 15_000);
    return () => clearInterval(t);
  }, []);
  const { data: heures, chargement } = useHeures();

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-encre-douce">{dateLongue(now)}</span>
          <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">Bonjour{me?.prenom ? " " + me.prenom : ""}</h1>
        </div>
        <Link to="/pointage" className="inline-flex h-11 items-center gap-2 rounded-xl bg-accent-600 px-[18px] text-sm font-semibold text-white hover:bg-accent-700">
          <Clock size={16} aria-hidden /> Ma pointeuse
        </Link>
      </header>

      <div className="grid gap-5" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))" }}>
        {/* Pointeuse */}
        <div className="carte flex flex-col gap-4 p-6">
          <TitreCarte>Pointeuse</TitreCarte>
          <div className="flex flex-wrap items-baseline gap-2.5">
            <span className="text-[48px] font-bold tracking-[-0.03em] tabular-nums">{heureMinute(now)}</span>
            <span className="text-sm text-encre-douce">{dateLongue(now)}</span>
          </div>
          <p className="m-0 text-[13px] leading-normal text-encre-douce">
            Arrivée, pause et sortie se pointent depuis la page Pointage. Pensez à renseigner votre pause déjeuner.
          </p>
          <Link to="/pointage" className="mt-auto inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-accent-600 text-[15px] font-semibold text-white hover:bg-accent-700">
            <LogIn size={18} aria-hidden /> Pointer
          </Link>
        </div>

        {/* Heures restantes */}
        <div className="carte flex flex-col gap-3 p-6">
          <TitreCarte droite={heures && <span className="text-xs text-encre-douce">Semaine {heures.semaine}</span>}>Heures restantes</TitreCarte>
          <div className="flex flex-1 items-center justify-center">
            <CadranSemaine heures={heures} chargement={chargement} />
          </div>
          {heures && (heures.objectif ?? 0) > 0 && (
            <div className="flex justify-between gap-2 text-[13px] text-encre-moyen">
              <span>
                <b className="font-semibold text-nuit">{formatHeures(heures.effectue ?? 0)}</b> effectuées
              </span>
              <span>
                <b className="font-semibold text-nuit">{formatHeures(heures.objectif ?? 0)}</b> prévues
              </span>
            </div>
          )}
        </div>

        {/* Heures majorées */}
        <div className="carte flex flex-col gap-3 p-6">
          <TitreCarte
            droite={
              <span className="flex h-8 w-8 items-center justify-center rounded-[10px] bg-accent-50 text-accent-600">
                <TrendingUp size={16} aria-hidden />
              </span>
            }
          >
            Heures majorées
          </TitreCarte>
          {!heures ? (
            <span className="text-sm text-encre-douce">Chargement…</span>
          ) : heures.cumul == null ? (
            <span className="text-sm text-encre-douce">Aucune fiche salarié(e) associée à ce compte.</span>
          ) : (
            <MontantCumul cumul={heures.cumul} />
          )}
          {heures && (
            <span className="text-[13px] leading-normal text-encre-douce">
              Cumul arrêté à la semaine {heures.comptee.numero} (du {heures.comptee.du} au {heures.comptee.au}). La semaine en cours n'est pas comptée.
            </span>
          )}
          <Link to="/pointage" className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-accent-700">
            Voir le détail <ChevronRight size={16} aria-hidden />
          </Link>
        </div>
      </div>

      {/* Accès rapides */}
      <div className="flex flex-col gap-3">
        <h2 className="m-0 text-base font-semibold">Accès rapides</h2>
        <div className="grid gap-3" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))" }}>
          {ACCES.map(({ to, label, desc, Icon }) => (
            <Link key={label} to={to} className="carte flex items-center gap-3 p-4 text-nuit">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent-50 text-accent-600">
                <Icon size={20} aria-hidden />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-sm font-semibold">{label}</span>
                <span className="text-xs text-encre-douce">{desc}</span>
              </span>
            </Link>
          ))}
        </div>
      </div>

      <EncartApp />
    </div>
  );
}

function PointeuseTablette() {
  const { data, erreur, chargement, recharger, setData } = useDonnees(() => api<Pointage[]>("/pointeuse/tablette"));
  // Rafraîchissement automatique (toutes les minutes et au retour sur l'onglet)
  useEffect(() => {
    const t = setInterval(recharger, 60_000);
    const f = () => document.visibilityState === "visible" && recharger();
    document.addEventListener("visibilitychange", f);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", f);
    };
  }, [recharger]);

  return (
    <section className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-[13px] font-medium text-encre-douce">Pointeuse back-office</span>
          <h1 className="m-0 text-[28px] font-bold leading-[1.2] tracking-[-0.02em]">Pointage</h1>
        </div>
        <Bouton variant="secondaire" taille="sm" icone={<RefreshCw size={16} />} onClick={recharger}>
          Actualiser
        </Bouton>
      </header>
      <div className="carte p-6">
        <Horloge />
      </div>
      {chargement && <Chargement texte="Chargement des pointages…" />}
      {erreur && <Erreur texte={erreur} />}
      {data && data.length === 0 && <Vide texte="Aucun pointage prévu aujourd’hui." />}
      {data && data.length > 0 && (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
          {data.map((p) => (
            <CartePointage key={p.id} p={p} compacte onMaj={(np) => setData((list) => list?.map((x) => (x.id === np.id ? { ...np, salarie: x.salarie } : x)) ?? null)} />
          ))}
        </div>
      )}
    </section>
  );
}

export default function Accueil() {
  const { me } = useSession();
  const tablette = aRole(me, "tablette1", "tablette2");
  // Compte administrateur sans fiche salarié(e) : directement sur la page « Comptes »
  if (!tablette && !me?.employeeId && aRole(me, "admin")) return <Navigate to="/admin" replace />;
  if (tablette)
    return (
      <>
        <Anniversaires variante="tablette" />
        <PointeuseTablette />
      </>
    );
  return <TableauDeBord />;
}
