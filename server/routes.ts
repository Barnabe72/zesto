import { Router, type Request, type Response, type NextFunction } from "express";
import { repo } from "./data/index.js";
import type { PointageInterne } from "./data/repository.js";
import { config, SERVICES_BACK_OFFICE, SERVICES_TABLETTE1, SERVICES_TABLETTE2 } from "./config.js";
import {
  buildSessionUser,
  changerMotDePasse,
  creerLienMotDePasse,
  definirDepuisLien,
  DUREES_LIEN,
  modeEnvoi,
  transmettreLien,
  verifierLien,
  login,
  logout,
  motDePasseParDefaut,
  oublierSession,
  requireRole,
  requireUser,
  smtpConfigure,
} from "./auth.js";
import { aUnMotDePasse, definirMotDePasse, infosCompte, noterInvitation, retirerMotDePasse, verifierRegle } from "./credentials.js";
import { isIsoDate, parisToday } from "./time.js";
import {
  NATURES_CONGES,
  PAUSE_OPTIONS,
  SERVICES_PLANNING_PRODUCTION,
  STATUTS_MOUVEMENT,
  type CompteAdmin,
  type PlanningProduction,
  type Pointage,
  type Role,
} from "../shared/types.js";
import { calculerHeures, weekKey } from "../shared/calculs.js";
import { LectureSeuleError } from "./airtable/client.js";
import * as push from "./push.js";
import { aInviter, erreursLien } from "./invitations.js";

const DEMARRAGE = new Date().toISOString();

export const api = Router();

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const norm = (s: string | null | undefined) => (s ?? "").trim().toLocaleLowerCase("fr");
const strip = ({ emails: _e, ...p }: PointageInterne): Pointage => p;

// --- Authentification ---
// Adresse de contrôle pour la surveillance (UptimeRobot, Infomaniak…) : ne lit pas Airtable, ne révèle rien
api.get("/sante", (_req, res) => res.json({ ok: true, demarre: DEMARRAGE }));

api.post("/auth/login", wrap(login));
api.post("/auth/mot-de-passe", wrap(definirDepuisLien));
api.post("/auth/lien/verifier", wrap(verifierLien));
api.post("/auth/logout", logout);

api.use(requireUser);

api.post("/auth/changer-mot-de-passe", wrap(changerMotDePasse));

api.get(
  "/me",
  wrap(async (req, res) =>
    res.json({ ...req.user, push: push.isSubscribed(req.user!.email), mdpParDefaut: await motDePasseParDefaut(req.user!.email) }),
  ),
);

// --- Accueil ---
api.get(
  "/anniversaires",
  wrap(async (_req, res) => res.json(await repo.listBirthdays(parisToday()))),
);

// --- Pointeuse ---
/** Services qu'un compte tablette a le droit de pointer. */
function tabletServices(roles: string[]): string[] {
  const s = new Set<string>();
  if (roles.includes("tablette1")) SERVICES_TABLETTE1.forEach((x) => s.add(norm(x)));
  if (roles.includes("tablette2")) SERVICES_TABLETTE2.forEach((x) => s.add(norm(x)));
  return [...s];
}

api.get(
  "/pointeuse/tablette",
  requireRole("tablette1", "tablette2"),
  wrap(async (req, res) => {
    const allowed = tabletServices(req.user!.roles);
    const day = await repo.listPointagesForDay(parisToday());
    const people = day.filter(
      (p) =>
        norm(p.etiquette) === "journée de travail" &&
        (p.service ?? "").split(",").some((s) => allowed.includes(norm(s))),
    );
    people.sort((a, b) => a.salarie.localeCompare(b.salarie, "fr"));
    res.json(people.map(strip));
  }),
);

api.get(
  "/pointeuse/moi",
  requireRole("distance"),
  wrap(async (req, res) => res.json(await repo.listMyPointagesForDay(req.user!.email, parisToday()))),
);

/** Vérifie que l'utilisateur peut agir sur ce pointage, et qu'il est bien du jour. */
async function loadOwnPointage(req: Request): Promise<PointageInterne> {
  const p = await repo.getPointage(String(req.params.id));
  if (!p) throw httpError(404, "Pointage introuvable");
  if (p.date !== parisToday()) throw httpError(409, "Ce pointage n'est pas celui d'aujourd'hui");
  const u = req.user!;
  const own = u.roles.includes("distance") && p.emails.includes(u.email);
  const tablet =
    tabletServices(u.roles).length > 0 &&
    (p.service ?? "").split(",").some((s) => tabletServices(u.roles).includes(norm(s)));
  if (!own && !tablet) throw httpError(403, "Accès non autorisé à ce pointage");
  return p;
}

api.post(
  "/pointeuse/:id/arrivee",
  wrap(async (req, res) => {
    const p = await loadOwnPointage(req);
    if (p.arrivee || p.sortie) throw httpError(409, "Arrivée déjà enregistrée");
    res.json(await repo.setArrivee(p.id, new Date().toISOString()));
  }),
);

api.post(
  "/pointeuse/:id/pause",
  wrap(async (req, res) => {
    const p = await loadOwnPointage(req);
    const pause = String(req.body?.pause ?? "");
    if (!PAUSE_OPTIONS.includes(pause)) throw httpError(400, "Durée de pause invalide");
    if (!p.arrivee || p.sortie) throw httpError(409, "La pause se renseigne entre l'arrivée et la sortie");
    const commentaire = String(req.body?.commentaire ?? "").slice(0, 2000);
    res.json(await repo.setPause(p.id, pause, commentaire));
  }),
);

api.post(
  "/pointeuse/:id/sortie",
  wrap(async (req, res) => {
    const p = await loadOwnPointage(req);
    if (!p.arrivee) throw httpError(409, "Arrivée non enregistrée");
    if (!p.pause) throw httpError(409, "Renseignez d'abord la pause déjeuner");
    if (p.sortie) throw httpError(409, "Sortie déjà enregistrée");
    res.json(await repo.setSortie(p.id, new Date().toISOString()));
  }),
);

api.get(
  "/pointeuse/periode",
  wrap(async (req, res) => {
    const { from, to } = req.query;
    if (!isIsoDate(from) || !isIsoDate(to) || from > to) throw httpError(400, "Période invalide");
    if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > 62) throw httpError(400, "Période trop longue");
    res.json(await repo.listMyPointagesBetween(req.user!.email, from, to));
  }),
);

// --- Planning de production (lecture seule) ---
// Réservé aux services Production et Logistique. Chacun ne reçoit QUE sa propre ligne (horaires prévus et pointés,
// contrat, heures majorées) : rien de ce qui concerne les collègues ne sort du serveur.
api.get(
  "/planning-production",
  wrap(async (req, res) => {
    const me = req.user!;
    if (!me.employeeId || !SERVICES_PLANNING_PRODUCTION.includes(norm(me.service))) throw httpError(403, "Accès non autorisé");
    const { from, to } = req.query;
    if (!isIsoDate(from)) throw httpError(400, "Période invalide");
    let du = from;
    let au: string;
    if (to !== undefined) {
      // Période libre (calendrier du mois)
      if (!isIsoDate(to) || from > to) throw httpError(400, "Période invalide");
      if ((Date.parse(to) - Date.parse(from)) / 86_400_000 > 62) throw httpError(400, "Période trop longue");
      au = to;
    } else {
      // Sans « to » : la semaine (lundi -> dimanche) contenant la date
      const [y, m, d] = from.split("-").map(Number);
      const jour = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
      du = new Date(Date.UTC(y, m - 1, d - jour)).toISOString().slice(0, 10);
      au = new Date(Date.UTC(y, m - 1, d - jour + 6)).toISOString().slice(0, 10);
    }
    const lignes = (await repo.listPlanningProduction(du, au, me.email)).filter((l) => l.id === me.employeeId).map((l) => ({ ...l, moi: true }));
    const reponse: PlanningProduction = { du, au, lignes };
    res.json(reponse);
  }),
);

api.get(
  "/recaps",
  wrap(async (req, res) => res.json(await repo.listMyRecaps(req.user!.email))),
);

// Heures de la semaine en cours + cumul des heures majorées (tableau de bord, page Pointage)
api.get(
  "/heures",
  wrap(async (req, res) => {
    const today = parisToday();
    const id = req.user!.employeeId;
    const [employee, recaps] = await Promise.all([
      id ? repo.getEmployee(id) : Promise.resolve(null),
      repo.listMyRecapsForWeek(req.user!.email, weekKey(today)),
    ]);
    res.json(calculerHeures(today, employee, recaps));
  }),
);

// --- Profil, contrats, heures majorées ---
api.get(
  "/profil",
  wrap(async (req, res) => {
    const id = req.user!.employeeId;
    if (!id) return res.json({ employee: null, contrats: [] });
    const [employee, contrats] = await Promise.all([repo.getEmployee(id), repo.listMyContrats(id)]);
    res.json({ employee, contrats });
  }),
);

// --- Congés ---
api.get(
  "/conges",
  wrap(async (req, res) => res.json(await repo.listMyConges(req.user!.email))),
);

api.post(
  "/conges",
  wrap(async (req, res) => {
    const id = req.user!.employeeId;
    if (!id) throw httpError(403, "Réservé aux salarié(e)s");
    const { dateDebut, dateFin, nature, commentaire, nombreJours } = req.body ?? {};
    if (!isIsoDate(dateDebut) || !isIsoDate(dateFin) || dateFin < dateDebut) throw httpError(400, "Dates invalides");
    if (!(NATURES_CONGES as readonly string[]).includes(nature)) throw httpError(400, "Nature de congés invalide");
    const jours = nombreJours === "" || nombreJours == null ? undefined : Number(nombreJours);
    if (jours !== undefined && (!Number.isFinite(jours) || jours < 0 || jours > 366)) throw httpError(400, "Nombre de jours invalide");
    res.status(201).json(
      await repo.createConge(id, { dateDebut, dateFin, nature, commentaire: String(commentaire ?? "").slice(0, 2000), nombreJours: jours }),
    );
  }),
);

// --- Communication interne ---
api.get(
  "/communications",
  wrap(async (_req, res) => res.json(await repo.listCommunications())),
);

// --- Commande communication (stock) ---
api.get(
  "/stock/articles",
  wrap(async (_req, res) => res.json(await repo.listArticles())),
);
api.get(
  "/stock/mouvements",
  wrap(async (_req, res) => res.json(await repo.listMouvements())),
);
api.post(
  "/stock/mouvements",
  wrap(async (req, res) => {
    const { articleId, nombre, statut } = req.body ?? {};
    const n = Number(nombre);
    if (typeof articleId !== "string" || !articleId) throw httpError(400, "Article manquant");
    if (!Number.isInteger(n) || n <= 0 || n > 100_000) throw httpError(400, "Quantité invalide");
    if (!(STATUTS_MOUVEMENT as readonly string[]).includes(statut)) throw httpError(400, "Statut invalide");
    res.status(201).json(await repo.createMouvement({ articleId, nombre: n, statut }, req.user!.email));
  }),
);

// --- Notifications push ---
api.get("/push/public-key", (_req, res) => res.json({ key: push.vapidPublicKey }));
api.post("/push/subscribe", (req, res) => {
  const sub = req.body?.subscription;
  if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return res.status(400).json({ error: "Abonnement invalide" });
  push.subscribe(req.user!.email, sub);
  res.json({ ok: true });
});
api.post("/push/unsubscribe", (req, res) => {
  if (typeof req.body?.endpoint === "string") push.unsubscribe(req.body.endpoint);
  res.json({ ok: true });
});
api.post(
  "/push/test",
  wrap(async (req, res) => {
    const sent = await push.sendToEmail(req.user!.email, {
      title: "Notifications activées",
      body: "Vous recevrez ici les rappels de pointage et le suivi de vos congés.",
      url: "/",
    });
    res.json({ sent });
  }),
);
api.post(
  "/push/broadcast",
  requireRole("direction"),
  wrap(async (req, res) => {
    const title = String(req.body?.title ?? "").trim().slice(0, 80);
    const body = String(req.body?.body ?? "").trim().slice(0, 300);
    if (!title || !body) throw httpError(400, "Titre et message obligatoires");
    res.json({ sent: await push.sendToAll({ title, body, url: "/" }) });
  }),
);

// --- Administration des comptes (rôle « admin ») ---
// Liste des comptes qui ont accès à ZESTO et gestion de leurs mots de passe.
// Les mots de passe vivent dans data/credentials.json (jamais dans Airtable) : rien n'est écrit dans Airtable ici.

async function compteAutorise(email: unknown) {
  const e = String(email ?? "").trim().toLowerCase();
  if (!e || !(await buildSessionUser(e))) throw httpError(404, "Ce compte n'a pas accès à ZESTO (fiche non « Actif » ?)");
  return e;
}

api.get(
  "/admin/comptes",
  requireRole("admin"),
  wrap(async (_req, res) => {
    const comptes = new Map<string, CompteAdmin>();
    const ajouter = (email: string | null, c: Omit<CompteAdmin, "email" | "motDePasseLe" | "derniereConnexion" | "invitationLe" | "lienErreur">) => {
      const e = email?.trim().toLowerCase();
      if (!e || comptes.has(e)) return;
      comptes.set(e, { email: e, ...c, ...infosCompte(e), lienErreur: erreursLien.get(e) ?? null });
    };
    for (const emp of await repo.listActiveEmployees()) {
      const service = emp.service?.trim() || null;
      const roles: Role[] = [];
      if (SERVICES_BACK_OFFICE.some((x) => norm(x) === norm(service))) roles.push("backOffice");
      if (norm(service) === "commercial" || emp.pointageDistance) roles.push("distance");
      if (norm(service) === "direction") roles.push("direction");
      const nom = [emp.prenom, emp.nom].filter(Boolean).join(" ");
      for (const email of [emp.email, emp.email2]) {
        const e = email?.trim().toLowerCase() ?? "";
        const tablette = config.tablette1.includes(e) || config.tablette2.includes(e);
        // Tablettes : on se connecte avec « tablette1 » / « tablette2 ». Une ancienne adresse e-mail de tablette
        // n'est listée que si elle a encore un mot de passe (pour pouvoir le retirer), sinon elle ferait doublon.
        if (tablette && !aUnMotDePasse(e)) continue;
        const r: Role[] = [...(tablette ? [] : roles)];
        if (config.tablette1.includes(e)) r.push("tablette1");
        if (config.tablette2.includes(e)) r.push("tablette2");
        if (config.admins.includes(e)) r.push("admin");
        ajouter(email, { nom, service, type: tablette ? "tablette" : "salarie", roles: r });
      }
    }
    const tabletteVisible = (e: string) => !e.includes("@") || aUnMotDePasse(e);
    config.tablette1.filter(tabletteVisible).forEach((e) => ajouter(e, { nom: "Tablette 1", service: null, type: "tablette", roles: ["tablette1"] }));
    config.tablette2.filter(tabletteVisible).forEach((e) => ajouter(e, { nom: "Tablette 2", service: null, type: "tablette", roles: ["tablette2"] }));
    config.admins.forEach((e) => ajouter(e, { nom: "Administrateur", service: null, type: "admin", roles: ["admin"] }));
    const liste = [...comptes.values()].sort((a, b) => a.nom.localeCompare(b.nom, "fr"));
    res.json({ smtp: smtpConfigure(), envoi: modeEnvoi(), comptes: liste });
  }),
);

// Invitation (lien magique 30 jours) : transmise par e-mail ou via Airtable, ou renvoyée à l'administrateur pour qu'il la copie
api.post(
  "/admin/comptes/lien",
  requireRole("admin"),
  wrap(async (req, res) => {
    const email = await compteAutorise(req.body?.email);
    if (req.body?.envoyer) {
      const r = await transmettreLien(email);
      if (r) {
        noterInvitation(r.email);
        return res.json({ envoye: true, via: r.via, email: r.email, ...infosCompte(r.email) });
      }
    }
    res.json({ envoye: false, lien: await creerLienMotDePasse(email, DUREES_LIEN.invitation) });
  }),
);

// Invitation groupée : tous les salarié(e)s actifs sans mot de passe et jamais invités (une seule adresse par fiche)
api.post(
  "/admin/comptes/inviter",
  requireRole("admin"),
  wrap(async (_req, res) => {
    if (!modeEnvoi()) throw httpError(400, "Aucun envoi n'est possible : configurez l'e-mail ou désactivez la lecture seule.");
    const envoyes: { email: string; invitationLe: string | null }[] = [];
    const echecs: string[] = [];
    for (const emp of await aInviter()) {
      const email = (emp.email ?? emp.email2)!.trim().toLowerCase();
      try {
        const r = await transmettreLien(email);
        if (!r) throw new Error("rien n'a pu être transmis");
        noterInvitation(r.email);
        envoyes.push({ email: r.email, invitationLe: infosCompte(r.email).invitationLe });
      } catch (e) {
        console.error(`[invitation] ${email} :`, (e as Error).message);
        echecs.push(email);
      }
    }
    res.json({ envoyes, echecs });
  }),
);

// Mot de passe provisoire choisi par l'administrateur (ferme les sessions ouvertes du compte)
api.post(
  "/admin/comptes/mot-de-passe",
  requireRole("admin"),
  wrap(async (req, res) => {
    const email = await compteAutorise(req.body?.email);
    const erreur = verifierRegle(req.body?.motDePasse);
    if (erreur) throw httpError(400, erreur);
    await definirMotDePasse(email, String(req.body.motDePasse));
    oublierSession(email);
    res.json({ ok: true, ...infosCompte(email) });
  }),
);

// Retirer l'accès : supprime le mot de passe et déconnecte tous les appareils du compte
api.post(
  "/admin/comptes/retirer",
  requireRole("admin"),
  wrap(async (req, res) => {
    const email = String(req.body?.email ?? "").trim().toLowerCase();
    if (!email) throw httpError(400, "E-mail manquant");
    if (email === req.user!.email) throw httpError(400, "Vous ne pouvez pas retirer votre propre accès.");
    retirerMotDePasse(email);
    oublierSession(email);
    res.json({ ok: true, ...infosCompte(email) });
  }),
);

// --- Erreurs ---
class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}
function httpError(status: number, message: string) {
  return new HttpError(status, message);
}
api.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof HttpError || err instanceof LectureSeuleError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(502).json({ error: config.isProd ? "Erreur de communication avec la base de données" : String((err as Error).message) });
});
