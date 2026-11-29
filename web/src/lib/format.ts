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

// Couleurs des étiquettes de journée, harmonisées avec la charte (tons doux sur fond crème)
export const COULEURS_ETIQUETTE: Record<string, { fond: string; texte: string }> = {
  "Journée de travail": { fond: "#E7EFE3", texte: "#3D5439" },
  "Télétravail": { fond: "#F6E6EC", texte: "#8A3E5A" },
  "Férié": { fond: "#EFE8F6", texte: "#5D4A80" },
  "Férié (travaillé)": { fond: "#F4E9F0", texte: "#7A3F63" },
  CP: { fond: "#E1ECF7", texte: "#2F5C86" },
  Maladie: { fond: "#E6EEF7", texte: "#3B5B7E" },
  Formation: { fond: "#E1F1F2", texte: "#2E6A6E" },
  "Ecole (alternant)": { fond: "#F8F0D9", texte: "#7A5D18" },
  "Absence exceptionnelle": { fond: "#E1F2EC", texte: "#2D6A55" },
  "Congé sans solde": { fond: "#F9E9DA", texte: "#87501F" },
  "Récupération d'heure": { fond: "#F7E3DE", texte: "#8F3F2F" },
  RTT: { fond: "#EEECE7", texte: "#55524A" },
  "Journée solidarité": { fond: "#E3EAF5", texte: "#3A4F78" },
};
export const couleurEtiquette = (e: string | null | undefined) =>
  (e && COULEURS_ETIQUETTE[e]) || { fond: "#F2EBDD", texte: "#6B675E" };
