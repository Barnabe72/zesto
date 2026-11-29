import { Router, type Request, type Response, type NextFunction } from "express";
import { repo } from "./data/index.js";
import type { PointageInterne } from "./data/repository.js";
import { config, SERVICES_TABLETTE1, SERVICES_TABLETTE2 } from "./config.js";
import { changerMotDePasse, definirDepuisLien, demanderLien, login, logout, requireRole, requireUser } from "./auth.js";
import { isIsoDate, parisToday } from "./time.js";
import { NATURES_CONGES, PAUSE_OPTIONS, STATUTS_MOUVEMENT, type Pointage } from "../shared/types.js";
import { calculerHeures, weekKey } from "../shared/calculs.js";
import { LectureSeuleError } from "./airtable/client.js";
import * as push from "./push.js";

export const api = Router();

const wrap =
  (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) =>
    fn(req, res).catch(next);

const norm = (s: string | null | undefined) => (s ?? "").trim().toLocaleLowerCase("fr");
const strip = ({ emails: _e, ...p }: PointageInterne): Pointage => p;

// --- Authentification ---
api.post("/auth/login", wrap(login));
api.post("/auth/lien-mot-de-passe", wrap(demanderLien));
api.post("/auth/mot-de-passe", wrap(definirDepuisLien));
api.post("/auth/logout", logout);

api.use(requireUser);

api.post("/auth/changer-mot-de-passe", wrap(changerMotDePasse));

api.get("/me", (req, res) => res.json({ ...req.user, push: push.isSubscribed(req.user!.email) }));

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
