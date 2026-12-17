// Navigation reprise de l'app Softr (barre latérale « Nuit et ambre » + barre d'onglets mobile).
// Principal : Accueil, Pointage, Planning, Mes congés, Communication (Commande communication, Notes internes).
// Secondaire : Informations. Menu utilisateur : Votre compte, Déconnexion.
// Comme dans Softr, les pages autres que l'Accueil sont réservées aux groupes Back-office et Distance :
// les tablettes ne voient que l'Accueil.
// Tablettes (pointeuses partagées) : ni barre latérale ni barre d'onglets, seulement un bandeau en haut
// avec le logo et une déconnexion à confirmer (pour éviter qu'un salarié déconnecte la tablette par erreur).

import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  Clock3,
  CalendarDays,
  Sun,
  Megaphone,
  FileText,
  MessageSquare,
  Info,
  ChevronDown,
  MoreHorizontal,
  X,
  UserRound,
  LogOut,
  KeyRound,
} from "lucide-react";
import { aRole, useSession } from "../session";
import { allerConnexion, api, DEMO, fichier } from "../api";
import type { SessionUser } from "@shared/types";

export interface Lien {
  to: string;
  label: string;
  court?: string; // libellé de la barre d'onglets mobile
  icone: ReactNode;
  visible?: (me: SessionUser) => boolean;
  enfants?: Lien[];
}

const equipe = (me: SessionUser) => aRole(me, "backOffice", "distance");
const ic = "h-5 w-5 shrink-0";

export const LIENS: Lien[] = [
  { to: "/", label: "Accueil", icone: <Home className={ic} /> },
  { to: "/pointage", label: "Pointage", icone: <Clock3 className={ic} />, visible: equipe },
  { to: "/planning", label: "Planning", icone: <CalendarDays className={ic} />, visible: equipe },
  { to: "/conges", label: "Mes congés", court: "Congés", icone: <Sun className={ic} />, visible: equipe },
  {
    to: "/communication",
    label: "Communication",
    icone: <Megaphone className={ic} />,
    visible: equipe,
    enfants: [
      { to: "/commande-communication", label: "Commande communication", icone: <FileText className={ic} /> },
      { to: "/communication", label: "Notes internes", icone: <MessageSquare className={ic} /> },
    ],
  },
];
export const LIENS_SECONDAIRES: Lien[] = [
  { to: "/informations", label: "Informations", icone: <Info className={ic} />, visible: equipe },
  // Hors Softr, demandé par Barnabé : gestion des comptes et des mots de passe
  { to: "/admin", label: "Comptes", icone: <KeyRound className={ic} />, visible: (me) => aRole(me, "admin") },
];

const visibles = (liens: Lien[], me: SessionUser | null) => liens.filter((l) => !l.visible || (me && l.visible(me)));

async function deconnexion() {
  try {
    await api("/auth/logout", { json: {} });
  } finally {
    allerConnexion();
  }
}

function Logo({ clair = true }: { clair?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <img src={fichier("brand/logo-512.png")} alt="" className={`h-10 w-10 ${clair ? "brightness-0 invert" : ""}`} />
      <div className="leading-tight">
        <div className={`text-[17px] font-bold tracking-wide ${clair ? "text-white" : "text-nuit"}`}>ZESTO</div>
        <div className={`text-xs ${clair ? "text-nuit-doux" : "text-encre-douce"}`}>L'atelier du ferment</div>
      </div>
    </div>
  );
}

// Élément de la barre latérale : survol 8 % de blanc, actif 12 % + liseré ambre à gauche
const lienLateral = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-[15px] font-medium text-nuit-texte transition-colors hover:bg-white/[0.08] ${
    isActive ? "bg-white/[0.12] text-white shadow-[inset_3px_0_0_#E0913A]" : ""
  }`;

function GroupeLateral({ lien }: { lien: Lien }) {
  const location = useLocation();
  const actif = lien.enfants!.some((e) => e.to === location.pathname);
  const [ouvert, setOuvert] = useState(actif);
  useEffect(() => {
    if (actif) setOuvert(true);
  }, [actif]);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOuvert(!ouvert)}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left text-[15px] font-medium text-nuit-texte transition-colors hover:bg-white/[0.08]"
      >
        {lien.icone}
        <span className="flex-1">{lien.label}</span>
        <ChevronDown className={`h-4 w-4 transition-transform ${ouvert ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {ouvert && (
        <div className="mt-1 flex flex-col gap-1 pl-4">
          {lien.enfants!.map((e) => (
            <NavLink key={e.label} to={e.to} end className={lienLateral}>
              {e.icone}
              {e.label}
            </NavLink>
          ))}
        </div>
      )}
    </div>
  );
}

function MenuUtilisateur() {
  const { me } = useSession();
  const [ouvert, setOuvert] = useState(false);
  if (!me) return null;
  const nom = [me.prenom, me.nom].filter(Boolean).join(" ") || me.email;
  return (
    <div className="relative">
      {ouvert && (
        <div className="absolute inset-x-0 bottom-full mb-2 overflow-hidden rounded-xl bg-white py-1 text-sm text-nuit shadow-une">
          <NavLink to="/compte" onClick={() => setOuvert(false)} className="flex items-center gap-2.5 px-4 py-2.5 hover:bg-creme-100">
            <UserRound className="h-4 w-4" /> Votre compte
          </NavLink>
          <button onClick={deconnexion} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left hover:bg-creme-100">
            <LogOut className="h-4 w-4" /> Déconnexion
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={() => setOuvert(!ouvert)}
        aria-expanded={ouvert}
        className="flex w-full items-center gap-3 rounded-[10px] px-3 py-2.5 text-left transition-colors hover:bg-white/[0.08]"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-600 text-sm font-bold text-white">
          {(me.prenom || me.email).slice(0, 1).toUpperCase()}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-white">{nom}</span>
          <span className="block truncate text-xs text-nuit-doux">{me.email}</span>
        </span>
        <ChevronDown className={`h-4 w-4 text-nuit-texte transition-transform ${ouvert ? "" : "rotate-180"}`} aria-hidden />
      </button>
    </div>
  );
}

/** Déconnexion de la tablette : un premier appui demande confirmation pendant 5 secondes. */
function DeconnexionTablette() {
  const [confirmer, setConfirmer] = useState(false);
  useEffect(() => {
    if (!confirmer) return;
    const t = setTimeout(() => setConfirmer(false), 5000);
    return () => clearTimeout(t);
  }, [confirmer]);
  return (
    <button
      type="button"
      onClick={() => (confirmer ? deconnexion() : setConfirmer(true))}
      className={`flex items-center gap-2 rounded-[10px] px-3 py-2 text-sm font-medium transition-colors ${
        confirmer ? "bg-accent-600 text-white" : "text-nuit-texte hover:bg-white/[0.08]"
      }`}
    >
      <LogOut className="h-4 w-4" aria-hidden />
      {confirmer ? "Confirmer la déconnexion" : "Déconnexion"}
    </button>
  );
}

/** Mise en page des tablettes : bandeau en haut, pas de navigation (elles ne voient que l'Accueil). */
function LayoutTablette({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 bg-nuit px-4 py-3 sm:px-6">
        <Logo />
        <DeconnexionTablette />
      </header>
      <main className="mx-auto w-full min-w-0 max-w-[1120px] px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pt-8">{children}</main>
    </div>
  );
}

export function Layout({ children }: { children: ReactNode }) {
  const { me } = useSession();
  if (me && aRole(me, "tablette1", "tablette2")) return <LayoutTablette>{children}</LayoutTablette>;
  return <LayoutComplet>{children}</LayoutComplet>;
}

function LayoutComplet({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const [plus, setPlus] = useState(false);
  const location = useLocation();
  const principaux = visibles(LIENS, me);
  const secondaires = visibles(LIENS_SECONDAIRES, me);

  // Barre d'onglets mobile : Accueil, Pointage, Planning, Congés + « Plus »
  const onglets = principaux.filter((l) => !l.enfants).slice(0, 4);
  const dansPlus: Lien[] = [
    ...principaux.filter((l) => !onglets.includes(l)).flatMap((l) => l.enfants ?? [l]),
    ...secondaires,
    { to: "/compte", label: "Votre compte", icone: <UserRound className={ic} /> },
  ];
  useEffect(() => setPlus(false), [location.pathname]);

  return (
    <div className="min-h-dvh lg:flex">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col bg-nuit px-4 py-6 lg:flex">
        <div className="px-2">
          <Logo />
        </div>
        <nav className="mt-8 flex flex-1 flex-col gap-1 overflow-y-auto" aria-label="Navigation principale">
          {principaux.map((l) =>
            l.enfants ? (
              <GroupeLateral key={l.label} lien={l} />
            ) : (
              <NavLink key={l.to} to={l.to} end={l.to === "/"} className={lienLateral}>
                {l.icone}
                {l.label}
              </NavLink>
            ),
          )}
        </nav>
        {secondaires.length > 0 && (
          <div className="mb-2 flex flex-col gap-1 border-t border-white/[0.12] pt-3">
            {secondaires.map((l) => (
              <NavLink key={l.to} to={l.to} className={lienLateral}>
                {l.icone}
                {l.label}
              </NavLink>
            ))}
          </div>
        )}
        <div className="border-t border-white/[0.12] pt-3">
          <MenuUtilisateur />
        </div>
      </aside>

      {/* En-tête (mobile) */}
      <header className="sticky top-0 z-30 bg-nuit px-4 py-3 lg:hidden">
        <Logo />
      </header>

      <main className="mx-auto w-full min-w-0 max-w-[1120px] flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-8">
        {DEMO && (
          <div className="mb-5 rounded-xl border border-soleil-500/30 bg-soleil-50 px-4 py-2.5 text-sm text-soleil-600">
            Démo avec des données fictives : rien n'est enregistré dans Airtable. Installation et notifications : version hébergée uniquement.
          </div>
        )}
        {children}
      </main>

      {/* Barre d'onglets (mobile) : icône active dans une pastille ronde ambre */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid border-t border-creme-300 bg-white pt-1.5 lg:hidden"
        style={{ gridTemplateColumns: `repeat(${onglets.length + 1}, minmax(0, 1fr))` }}
        aria-label="Navigation"
      >
        {onglets.map((l) => (
          <NavLink key={l.to} to={l.to} end={l.to === "/"} className="group flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium text-encre-douce aria-[current=page]:text-accent-700">
            <span className="flex h-8 w-12 items-center justify-center rounded-full group-aria-[current=page]:bg-accent-50 group-aria-[current=page]:text-accent-600">
              {l.icone}
            </span>
            {l.court ?? l.label}
          </NavLink>
        ))}
        <button
          onClick={() => setPlus(true)}
          className={`flex flex-col items-center gap-0.5 py-1 text-[11px] font-medium ${
            dansPlus.some((l) => l.to === location.pathname) ? "text-accent-700" : "text-encre-douce"
          }`}
        >
          <span className={`flex h-8 w-12 items-center justify-center rounded-full ${dansPlus.some((l) => l.to === location.pathname) ? "bg-accent-50 text-accent-600" : ""}`}>
            <MoreHorizontal className={ic} />
          </span>
          Plus
        </button>
      </nav>

      {/* Menu « Plus » (mobile) */}
      {plus && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Plus de pages">
          <div className="absolute inset-0 bg-nuit/40" onClick={() => setPlus(false)} />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl bg-white px-4 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-lg font-bold">Plus</span>
              <button onClick={() => setPlus(false)} className="rounded-lg p-2 text-encre-douce" aria-label="Fermer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-1 pb-3">
              {dansPlus.map((l) => (
                <NavLink
                  key={l.label}
                  to={l.to}
                  end
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-medium ${isActive ? "bg-accent-50 text-accent-800" : "text-nuit hover:bg-creme-100"}`
                  }
                >
                  <span className={location.pathname === l.to ? "text-accent-600" : "text-encre-douce"}>{l.icone}</span>
                  {l.label}
                </NavLink>
              ))}
              <button onClick={deconnexion} className="flex items-center gap-3 rounded-xl px-3 py-3 text-left text-[15px] font-medium text-nuit hover:bg-creme-100">
                <LogOut className={`${ic} text-encre-douce`} />
                Déconnexion
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
