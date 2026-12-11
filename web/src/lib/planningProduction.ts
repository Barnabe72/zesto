// Calculs et couleurs du planning de production (repris de l'interface Airtable « Planning Production »).

import type { JourPlanningProduction, LignePlanningProduction } from "@shared/types";

export const JOURS_COURTS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];
export const JOURNEE_DE_TRAVAIL = "Journée de travail";

// Couleurs du champ « Activité production » (identiques à Airtable)
export const COULEURS_ACTIVITE: Record<string, { fond: string; texte: string }> = {
  Production: { fond: "rgb(4, 138, 14)", texte: "#ffffff" },
  Conditionnement: { fond: "rgb(57, 202, 255)", texte: "rgb(29, 31, 37)" },
  Logistique: { fond: "rgb(255, 186, 5)", texte: "rgb(29, 31, 37)" },
};
export const couleurActivite = (a: string | null | undefined) => (a ? COULEURS_ACTIVITE[a] : undefined);

// Couleur par service (liseré de la ligne, pastille)
export const COULEURS_SERVICE: Record<string, string> = { Production: "#16a34a", Logistique: "#d97706" };
export const couleurService = (s: string | null | undefined) => COULEURS_SERVICE[(s ?? "").trim()] ?? "#6B6577";

/** Toute étiquette autre que « Journée de travail » verrouille la journée (CP, RTT, maladie…). */
export const estVerrouille = (j: JourPlanningProduction) => !!j.etiquette && j.etiquette !== JOURNEE_DE_TRAVAIL;

/** Minutes prévues d'une journée, pause déduite ; 0 si l'horaire est incomplet ou la journée verrouillée. */
export function minutesPrevues(j: JourPlanningProduction): number {
  if (!j.existe || estVerrouille(j) || !j.prevuArrivee || !j.prevuSortie) return 0;
  const amplitude = Math.round((Date.parse(j.prevuSortie) - Date.parse(j.prevuArrivee)) / 60000);
  return amplitude > 0 ? Math.max(0, amplitude - j.pausePrevue) : 0;
}

export const aUnHorairePrevu = (j: JourPlanningProduction) => !!j.prevuArrivee || !!j.prevuSortie;
export const minutesSemaine = (l: LignePlanningProduction) => l.jours.reduce((total, j) => total + minutesPrevues(j), 0);

/** 2340 -> « 39h00 » */
export const formaterMinutes = (minutes: number) => (minutes ? `${Math.floor(minutes / 60)}h${String(minutes % 60).padStart(2, "0")}` : "0h");
/** 45 -> « 45 min », 60 -> « 1h00 » */
export const formaterPause = (minutes: number) => (minutes < 60 ? `${minutes} min` : formaterMinutes(minutes));
/** Secondes signées -> « +72h27 » / « -8h10 » */
export function formaterSecondesSignees(secondes: number): string {
  const abs = Math.abs(Math.round(secondes / 60));
  return `${secondes < 0 ? "-" : "+"}${Math.floor(abs / 60)}h${String(abs % 60).padStart(2, "0")}`;
}
/** 39 -> « 39h », 17.5 -> « 17,5h » */
export const formaterContrat = (heures: number | null) => (heures == null ? "—" : `${String(heures).replace(".", ",")}h`);
/** « 2026-12-07 » -> « 07/12 » */
export const jourMois = (d: string) => `${d.slice(8, 10)}/${d.slice(5, 7)}`;
