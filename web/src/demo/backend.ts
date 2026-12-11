// Version démo (lien Claude) : l'API est simulée dans le navigateur avec le jeu de test.
// Mêmes règles que server/routes.ts, sans serveur, sans Airtable, sans e-mail ni push.

import { mockRepository as repo } from "../../../server/data/mock";
import { parisToday } from "../../../server/time";
import { PAUSE_OPTIONS, NATURES_CONGES, SERVICES_PLANNING_PRODUCTION, STATUTS_MOUVEMENT, type Role, type SessionUser } from "@shared/types";
import { calculerHeures, weekKey } from "@shared/calculs";

export const COMPTES_DEMO = [
  { email: "lea@exemple.fr", libelle: "Léa – Production", detail: "Salariée back-office" },
  { email: "hugo@exemple.fr", libelle: "Hugo – Commercial", detail: "Pointe lui-même à distance" },
  { email: "ines@exemple.fr", libelle: "Inès – Communication", detail: "Salariée back-office" },
  { email: "tablette@exemple.fr", libelle: "Tablette atelier", detail: "Pointeuse partagée" },
];

const BACK_OFFICE = ["export", "recherche et développement", "production", "fonctions supports", "supply", "qualité", "direction", "logistique", "communication", "marketing"];
const TABLETTE = ["logistique", "production", "recherche et développement", "export", "supply", "qualité", "communication", "marketing", "commercial", "fonctions supports", "direction"];
const norm = (s: string | null | undefined) => (s ?? "").trim().toLocaleLowerCase("fr");

let session: SessionUser | null = null;
try {
  const s = sessionStorage.getItem("demo-session");
  if (s) session = JSON.parse(s);
} catch {
  /* stockage indisponible */
}

async function construire(email: string): Promise<SessionUser | null> {
  if (email === "tablette@exemple.fr") return { email, employeeId: null, nom: "", prenom: "Tablette", service: null, roles: ["tablette1", "tablette2"] };
  const e = await repo.findEmployeeByEmail(email);
  if (!e) return null;
  const roles: Role[] = [];
  if (BACK_OFFICE.includes(norm(e.service))) roles.push("backOffice");
  if (norm(e.service) === "commercial" || e.pointageDistance) roles.push("distance");
  return { email, employeeId: e.id, nom: e.nom, prenom: e.prenom, service: e.service, roles };
}

export async function connexionDemo(email: string) {
  session = await construire(email);
  try {
    sessionStorage.setItem("demo-session", JSON.stringify(session));
  } catch {
    /* stockage indisponible */
  }
}

class Err extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function demoApi(path: string, method: string, body: any): Promise<unknown> {
  await new Promise((r) => setTimeout(r, 120)); // latence réaliste
  const url = new URL(path, "http://demo");
  const p = url.pathname;
  if (p === "/auth/logout") {
    session = null;
    try {
      sessionStorage.removeItem("demo-session");
    } catch {
      /* rien */
    }
    return { ok: true };
  }
  if (!session) throw new Err(401, "Non connecté");
  const u = session;
  const today = parisToday();

  if (p === "/me") return { ...u, push: false };
  if (p === "/anniversaires") return repo.listBirthdays(today);
  if (p === "/pointeuse/tablette") {
    if (!u.roles.some((r) => r.startsWith("tablette"))) throw new Err(403, "Accès non autorisé");
    const day = await repo.listPointagesForDay(today);
    return day
      .filter((x) => norm(x.etiquette) === "journée de travail" && TABLETTE.includes(norm(x.service)))
      .map(({ emails: _e, ...x }) => x);
  }
  if (p === "/pointeuse/moi") return repo.listMyPointagesForDay(u.email, today);
  const action = p.match(/^\/pointeuse\/([^/]+)\/(arrivee|sortie|pause)$/);
  if (action && method === "POST") {
    const pt = await repo.getPointage(action[1]);
    if (!pt) throw new Err(404, "Pointage introuvable");
    const autorise = (u.roles.includes("distance") && pt.emails.includes(u.email)) || u.roles.some((r) => r.startsWith("tablette"));
    if (!autorise) throw new Err(403, "Accès non autorisé à ce pointage");
    if (action[2] === "arrivee") {
      if (pt.arrivee || pt.sortie) throw new Err(409, "Arrivée déjà enregistrée");
      return repo.setArrivee(pt.id, new Date().toISOString());
    }
    if (action[2] === "pause") {
      if (!PAUSE_OPTIONS.includes(String(body?.pause))) throw new Err(400, "Durée de pause invalide");
      return repo.setPause(pt.id, String(body.pause), String(body?.commentaire ?? ""));
    }
    if (!pt.arrivee) throw new Err(409, "Arrivée non enregistrée");
    if (!pt.pause) throw new Err(409, "Renseignez d'abord la pause déjeuner");
    return repo.setSortie(pt.id, new Date().toISOString());
  }
  if (p === "/pointeuse/periode") return repo.listMyPointagesBetween(u.email, url.searchParams.get("from")!, url.searchParams.get("to")!);
  if (p === "/planning-production") {
    if (!u.employeeId || !SERVICES_PLANNING_PRODUCTION.includes(norm(u.service))) throw new Err(403, "Accès non autorisé");
    const from = url.searchParams.get("from")!;
    const to = url.searchParams.get("to");
    let du = from;
    let au = to ?? from;
    if (!to) {
      const [y, m, d] = from.split("-").map(Number);
      const jour = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
      du = new Date(Date.UTC(y, m - 1, d - jour)).toISOString().slice(0, 10);
      au = new Date(Date.UTC(y, m - 1, d - jour + 6)).toISOString().slice(0, 10);
    }
    const lignes = (await repo.listPlanningProduction(du, au, u.email)).filter((l) => l.id === u.employeeId).map((l) => ({ ...l, moi: true }));
    return { du, au, lignes };
  }
  if (p === "/recaps") return repo.listMyRecaps(u.email);
  if (p === "/heures") {
    const employee = u.employeeId ? await repo.getEmployee(u.employeeId) : null;
    return calculerHeures(today, employee, await repo.listMyRecapsForWeek(u.email, weekKey(today)));
  }
  if (p === "/profil") {
    if (!u.employeeId) return { employee: null, contrats: [] };
    return { employee: await repo.getEmployee(u.employeeId), contrats: await repo.listMyContrats(u.employeeId) };
  }
  if (p === "/conges" && method === "GET") return repo.listMyConges(u.email);
  if (p === "/conges") {
    if (!u.employeeId) throw new Err(403, "Réservé aux salarié(e)s");
    if (!body?.dateDebut || !body?.dateFin || body.dateFin < body.dateDebut) throw new Err(400, "Dates invalides");
    if (!(NATURES_CONGES as readonly string[]).includes(body.nature)) throw new Err(400, "Nature de congés invalide");
    return repo.createConge(u.employeeId, body);
  }
  if (p === "/communications") return repo.listCommunications();
  if (p === "/stock/articles") return repo.listArticles();
  if (p === "/stock/mouvements" && method === "GET") return repo.listMouvements();
  if (p === "/stock/mouvements") {
    if (!body?.articleId) throw new Err(400, "Article manquant");
    if (!(STATUTS_MOUVEMENT as readonly string[]).includes(body.statut)) throw new Err(400, "Statut invalide");
    return repo.createMouvement({ articleId: body.articleId, nombre: Number(body.nombre), statut: body.statut });
  }
  throw new Err(404, "Indisponible dans la démo");
}
