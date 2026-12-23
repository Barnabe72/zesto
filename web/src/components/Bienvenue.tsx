// Accueil des nouveaux arrivants : bandeau « Bienvenue sur ZESTO » avec des bulles qui remontent (clin d'œil à la
// fermentation et au logo) et repère d'avancement. Utilisé par « Choisir mon mot de passe » puis par l'installation.

import { CalendarDays, Check, Clock, Megaphone, Palmtree } from "lucide-react";
import { fichier } from "../api";

// Position (%), taille (px), durée et départ (s) : valeurs fixes, le rendu est toujours le même
const BULLES = [
  [6, 14, 9, 0], [14, 7, 7, -3], [23, 20, 12, -6], [33, 9, 8, -1], [42, 6, 6, -4], [55, 12, 10, -8],
  [64, 8, 7, -2], [73, 22, 13, -5], [82, 10, 9, -7], [90, 6, 6, -1], [95, 16, 11, -9],
];

export function BandeauBienvenue({ titre, sousTitre, atouts }: { titre: string; sousTitre: string; atouts?: boolean }) {
  return (
    <header className="relative overflow-hidden rounded-t-carte bg-nuit px-6 pb-7 pt-8 text-center text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {BULLES.map(([x, taille, duree, depart]) => (
          <span
            key={x}
            className="bulle"
            style={{ left: `${x}%`, width: taille, height: taille, animationDuration: `${duree}s`, animationDelay: `${depart}s` }}
          />
        ))}
      </div>
      <div className="relative">
        <img src={fichier("brand/logo-512.png")} alt="L'atelier du ferment" className="mx-auto h-24 w-24 brightness-0 invert" />
        <h1 className="m-0 mt-4 text-balance text-[26px] font-bold leading-tight tracking-[-0.02em] text-white">{titre}</h1>
        <p className="m-0 mt-2 text-balance text-[15px] leading-relaxed text-nuit-texte">{sousTitre}</p>
        {atouts && (
          <ul className="m-0 mt-5 grid list-none grid-cols-4 gap-2 p-0 text-xs font-medium text-nuit-texte">
            {[
              { Icone: Clock, texte: "Pointage" },
              { Icone: CalendarDays, texte: "Planning" },
              { Icone: Palmtree, texte: "Congés" },
              { Icone: Megaphone, texte: "Actus" },
            ].map(({ Icone, texte }) => (
              <li key={texte} className="flex flex-col items-center gap-1.5">
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/10 text-accent-300">
                  <Icone size={20} aria-hidden />
                </span>
                {texte}
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}

const ETAPES = ["Mot de passe", "Installation", "C'est parti"];

/** Repère « 1 · 2 · 3 » : `actuelle` commence à 1. */
export function EtapesBienvenue({ actuelle }: { actuelle: 1 | 2 | 3 }) {
  return (
    <ol className="m-0 flex list-none justify-between gap-1 whitespace-nowrap border-b border-creme-200 px-4 py-4 text-xs font-semibold sm:px-6" aria-label="Étapes">
      {ETAPES.map((texte, i) => {
        const n = i + 1;
        const faite = n < actuelle;
        const enCours = n === actuelle;
        return (
          <li key={texte} aria-current={enCours ? "step" : undefined} className={`flex items-center gap-1.5 ${enCours ? "text-accent-700" : faite ? "text-vert-700" : "text-encre-douce"}`}>
            <span className={`flex h-6 w-6 flex-none items-center justify-center rounded-full ${enCours ? "bg-accent-600 text-white" : faite ? "bg-vert-50" : "bg-creme-200"}`}>
              {faite ? <Check size={14} aria-label="fait" /> : n}
            </span>
            {texte}
          </li>
        );
      })}
    </ol>
  );
}
