// Calculs repris à l'identique des blocs Softr « Nuit et ambre » (tableau de bord, Mes heures, anniversaires).
// Partagés entre le serveur et la démo pour que les deux donnent exactement les mêmes résultats.

import type { Anniversaires, Employee, Heures, RecapSemaine } from "./types.js";

export function ajouterJoursIso(date: string, n: number): string {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

/** Même calcul que WEEKNUM() d'Airtable (semaine commençant le dimanche) -> « 48-2026 ». */
export function weekKey(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const jan1 = Date.UTC(y, 0, 1);
  return Math.floor((Math.round((ms - jan1) / 86400000) + new Date(jan1).getUTCDay()) / 7) + 1 + "-" + y;
}

/** Dernière semaine comptée dans le cumul : les rollups ne comptent que les semaines
 *  dont la « Date 1er jour de la semaine » (le vendredi) est strictement passée. */
export function derniereSemaineComptee(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const ms = Date.UTC(y, m - 1, d);
  const back = (new Date(ms).getUTCDay() - 5 + 7) % 7 || 7;
  const vendredi = ms - back * 86400000;
  const f = (t: number) => {
    const x = new Date(t);
    return String(x.getUTCDate()).padStart(2, "0") + "/" + String(x.getUTCMonth() + 1).padStart(2, "0");
  };
  return {
    numero: weekKey(new Date(vendredi).toISOString().slice(0, 10)).split("-")[0],
    annee: new Date(vendredi).getUTCFullYear(),
    du: f(vendredi - 4 * 86400000),
    au: f(vendredi + 2 * 86400000),
  };
}

/** Même règle que l'interface Airtable : un poste contenant « responsable » lit le cumul Cadre. */
export const estResponsable = (poste: string | null | undefined) => (poste ?? "").toLowerCase().includes("responsable");

export function calculerHeures(date: string, employee: Employee | null, recapsSemaine: RecapSemaine[]): Heures {
  const objectif = recapsSemaine.reduce((s, r) => Math.max(s, r.heuresTheoriques ?? 0), 0);
  const effectue = recapsSemaine.reduce((s, r) => s + (r.tempsTravaille ?? 0), 0);
  return {
    semaine: weekKey(date).split("-")[0],
    objectif: recapsSemaine.length ? objectif : null,
    effectue: recapsSemaine.length ? effectue : null,
    cumul: employee
      ? (estResponsable(employee.poste) ? employee.cumulHeuresMajoreesCadre : employee.cumulHeuresMajorees) ?? 0
      : null,
    comptee: derniereSemaineComptee(date),
  };
}

/** « AAAA-MM-JJ », « JJ/MM/AAAA » ou « JJ/MM » -> « MM-JJ » (date de naissance saisie en texte). */
export function moisJourNaissance(value: string): string | null {
  const t = value.trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:T.*)?$/);
  let day: number, month: number, year: number;
  if (m) {
    year = +m[1];
    month = +m[2];
    day = +m[3];
  } else {
    m = t.match(/^(\d{1,2})[/.\-](\d{1,2})(?:[/.\-](\d{4}|\d{2}))?$/);
    if (!m) return null;
    day = +m[1];
    month = +m[2];
    year = m[3]?.length === 4 ? +m[3] : 2000;
  }
  if (year < 100 || month < 1 || month > 12 || day < 1) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null;
  return String(month).padStart(2, "0") + "-" + String(day).padStart(2, "0");
}

/** Anniversaires du jour, du lendemain, sinon le prochain sur les 366 jours à venir. */
export function grouperAnniversaires(personnes: { id: string; name: string; md: string }[], today: string): Anniversaires {
  const demain = ajouterJoursIso(today, 1);
  const tri = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, "fr");
  const aujourdhui = personnes.filter((p) => p.md === today.slice(5)).map(({ id, name }) => ({ id, name })).sort(tri);
  const lendemain = personnes.filter((p) => p.md === demain.slice(5)).map(({ id, name }) => ({ id, name })).sort(tri);
  let prochain: Anniversaires["prochain"] = null;
  if (!aujourdhui.length && !lendemain.length) {
    for (let i = 2; i <= 366 && !prochain; i++) {
      const d = ajouterJoursIso(today, i);
      const hits = personnes.filter((p) => p.md === d.slice(5));
      if (hits.length) prochain = { date: d, noms: hits.map((h) => h.name).sort((a, b) => a.localeCompare(b, "fr")) };
    }
  }
  return { today: aujourdhui, tomorrow: lendemain, prochain };
}
