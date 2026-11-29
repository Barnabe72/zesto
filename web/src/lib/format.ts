const tz = "Europe/Paris";

export const heure = (iso: string | null | undefined) =>
  iso ? new Intl.DateTimeFormat("fr-FR", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).format(new Date(iso)) : "—";

export const dateCourte = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" }).format(new Date(d.slice(0, 10))) : "—";

export const dateLongue = (d: string | null | undefined) =>
  d ? new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "long", year: "numeric" }).format(new Date(d.slice(0, 10))) : "—";

export const moisAnnee = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", month: "long", year: "numeric" }).format(new Date(d.slice(0, 10)));

/** Durée en secondes -> « 4h 05 » (négatif accepté). */
export function duree(seconds: number | null | undefined): string {
  if (seconds == null) return "—";
  const sign = seconds < 0 ? "-" : "";
  const abs = Math.round(Math.abs(seconds) / 60);
  return `${sign}${Math.floor(abs / 60)}h ${String(abs % 60).padStart(2, "0")}`;
}

/** Heure contractuelle en secondes depuis minuit -> « 08:00 ». */
export const horaire = (s: number | null) =>
  s == null ? "—" : `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}`;

export function aujourdhuiParis(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function ajouterJours(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Lundi de la semaine ISO contenant la date. */
export function lundi(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const dow = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return ajouterJours(date, -dow);
}

export function numeroSemaine(date: string): number {
  const [y, m, dd] = date.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1, dd));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const start = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - start.getTime()) / 86400000 + 1) / 7);
}

export const JOURS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

// Couleurs des étiquettes de journée (fond / texte), reprises du bloc Softr « Ma semaine »
export const COULEURS_ETIQUETTE: Record<string, { fond: string; texte: string }> = {
  "Journée de travail": { fond: "#E6F4EA", texte: "#1E6B34" },
  "Télétravail": { fond: "#FCE7F3", texte: "#9D174D" },
  "Férié": { fond: "#F3E8FF", texte: "#6B21A8" },
  CP: { fond: "#DBEAFE", texte: "#1E40AF" },
  Maladie: { fond: "#E0F2FE", texte: "#075985" },
  Formation: { fond: "#CFFAFE", texte: "#155E75" },
  "Ecole (alternant)": { fond: "#FEF9C3", texte: "#854D0E" },
  "Absence exceptionnelle": { fond: "#CCFBF1", texte: "#115E59" },
  "Congé sans solde": { fond: "#FFEDD5", texte: "#9A3412" },
  "Récupération d'heure": { fond: "#FEE2E2", texte: "#991B1B" },
  RTT: { fond: "#F3F4F6", texte: "#374151" },
  "Férié (travaillé)": { fond: "#FDF2F8", texte: "#9D174D" },
  "Journée solidarité": { fond: "#E0E7FF", texte: "#3730A3" },
};
export const couleurEtiquette = (e: string | null | undefined) =>
  (e && COULEURS_ETIQUETTE[e]) || { fond: "#F4EEE4", texte: "#4A4458" };

// Couleur de toute la ligne du tableau « Ma semaine » selon l'étiquette
export const LIGNE_ETIQUETTE: Record<string, string> = {
  "Télétravail": "#fce7f3",
  "Férié": "#f3e8ff",
  CP: "#bfdbfe",
  Maladie: "#dbeafe",
  Formation: "#cffafe",
  "Ecole (alternant)": "#fef9c3",
  "Absence exceptionnelle": "#ccfbf1",
  "Journée de travail": "#dcfce7",
  "Congé sans solde": "#ffedd5",
  "Récupération d'heure": "#fee2e2",
  RTT: "#f3f4f6",
  "Férié (travaillé)": "#fdf2f8",
  "Journée solidarité": "#e0e7ff",
};

/** « 23 nov. » */
export const jourMoisCourt = (d: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "UTC", day: "numeric", month: "short" }).format(new Date(d.slice(0, 10) + "T12:00:00Z"));
