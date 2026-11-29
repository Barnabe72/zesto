import { useState, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Home,
  Clock3,
  CalendarDays,
  Palmtree,
  Package,
  UserRound,
  Megaphone,
  ShoppingBag,
  MoreHorizontal,
  X,
  Settings,
} from "lucide-react";
import { useSession } from "../session";
import { DEMO, fichier } from "../api";
import type { SessionUser } from "@shared/types";

export interface Lien {
  to: string;
  label: string;
  court?: string; // libellé de la barre d'onglets mobile
  icone: ReactNode;
  visible?: (me: SessionUser) => boolean;
}

const salarie = (me: SessionUser) => !!me.employeeId;

export const LIENS: Lien[] = [
  { to: "/", label: "Accueil", icone: <Home className="h-5 w-5" /> },
  { to: "/pointage", label: "Pointage", icone: <Clock3 className="h-5 w-5" />, visible: salarie },
  { to: "/planning", label: "Mon planning", court: "Planning", icone: <CalendarDays className="h-5 w-5" />, visible: salarie },
  { to: "/conges", label: "Mes congés", court: "Congés", icone: <Palmtree className="h-5 w-5" />, visible: salarie },
  { to: "/materiel", label: "Mon matériel", icone: <Package className="h-5 w-5" />, visible: salarie },
  { to: "/informations", label: "Informations", icone: <UserRound className="h-5 w-5" />, visible: salarie },
  { to: "/communication", label: "Communication interne", icone: <Megaphone className="h-5 w-5" /> },
  { to: "/commande-communication", label: "Commande communication", icone: <ShoppingBag className="h-5 w-5" /> },
  { to: "/compte", label: "Mon compte", icone: <Settings className="h-5 w-5" /> },
];

function Logo() {
  return (
    <div className="flex items-center gap-2.5">
      <img src={fichier("brand/logo-512.png")} alt="L'Atelier du Ferment" className="h-11 w-11" />
      <div className="leading-tight">
        <div className="font-titre text-[19px] font-semibold tracking-wide">ZESTO</div>
        <div className="text-xs text-encre-douce">L'atelier du ferment</div>
      </div>
    </div>
  );
}

const lienClasse = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-[15px] transition-colors ${
    isActive ? "bg-sauge-50 font-medium text-sauge-700" : "text-encre-douce hover:bg-creme-200/60 hover:text-encre"
  }`;

export function Layout({ children }: { children: ReactNode }) {
  const { me } = useSession();
  const [plus, setPlus] = useState(false);
  const location = useLocation();
  const liens = LIENS.filter((l) => !l.visible || (me && l.visible(me)));
  const principaux = liens.filter((l) => ["/", "/pointage", "/conges", "/planning"].includes(l.to)).slice(0, 4);
  const autres = liens.filter((l) => !principaux.includes(l));

  return (
    <div className="min-h-dvh lg:flex">
      {/* Barre latérale (ordinateur) */}
      <aside className="sticky top-0 hidden h-dvh w-72 shrink-0 flex-col border-r border-creme-300/70 bg-creme-50 px-4 py-6 lg:flex">
        <Logo />
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Navigation principale">
          {liens.map((l) => (
            <NavLink key={l.to} to={l.to} end={l.to === "/"} className={lienClasse}>
              {l.icone}
              {l.label}
            </NavLink>
          ))}
        </nav>
        {me && (
          <div className="rounded-xl bg-creme-200/60 px-3 py-2.5 text-sm">
            <div className="font-medium">{[me.prenom, me.nom].filter(Boolean).join(" ")}</div>
            <div className="truncate text-encre-douce">{me.email}</div>
          </div>
        )}
      </aside>

      {/* En-tête (mobile) */}
      <header className="sticky top-0 z-30 border-b border-creme-300/70 bg-creme/90 px-4 py-3 backdrop-blur lg:hidden">
        <Logo />
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:px-10 lg:pb-12 lg:pt-10">
        {DEMO && (
          <div className="mb-5 rounded-xl border border-ambre-500/30 bg-ambre-50 px-4 py-2.5 text-sm text-ambre-600">
            Démo avec des données fictives : rien n'est enregistré dans Airtable. Installation et notifications : version hébergée uniquement.
          </div>
        )}
        {children}
      </main>

      {/* Barre d'onglets (mobile) */}
      <nav
        className="pb-safe fixed inset-x-0 bottom-0 z-40 grid border-t border-creme-300/70 bg-white/95 pt-1.5 backdrop-blur lg:hidden"
        style={{ gridTemplateColumns: `repeat(${principaux.length + (autres.length ? 1 : 0)}, minmax(0, 1fr))` }}
        aria-label="Navigation"
      >
        {principaux.map((l) => (
          <NavLink
            key={l.to}
            to={l.to}
            end={l.to === "/"}
            className={({ isActive }) =>
              `flex flex-col items-center gap-0.5 py-1.5 text-[11px] ${isActive ? "font-medium text-sauge-700" : "text-encre-douce"}`
            }
          >
            {l.icone}
            {l.court ?? l.label}
          </NavLink>
        ))}
        {autres.length > 0 && (
          <button
            onClick={() => setPlus(true)}
            className={`flex flex-col items-center gap-0.5 py-1.5 text-[11px] ${
              autres.some((l) => l.to === location.pathname) ? "font-medium text-sauge-700" : "text-encre-douce"
            }`}
          >
            <MoreHorizontal className="h-5 w-5" />
            Plus
          </button>
        )}
      </nav>

      {/* Menu « Plus » (mobile) */}
      {plus && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Plus de pages">
          <div className="absolute inset-0 bg-encre/30" onClick={() => setPlus(false)} />
          <div className="pb-safe absolute inset-x-0 bottom-0 rounded-t-3xl bg-white px-4 pt-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-titre text-lg font-semibold">Plus</span>
              <button onClick={() => setPlus(false)} className="rounded-lg p-2 text-encre-douce" aria-label="Fermer">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex flex-col gap-1 pb-3">
              {autres.map((l) => (
                <NavLink key={l.to} to={l.to} onClick={() => setPlus(false)} className={lienClasse}>
                  {l.icone}
                  {l.label}
                </NavLink>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
