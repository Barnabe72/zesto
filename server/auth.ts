// Connexion ZESTO : e-mail + mot de passe.
// - Mot de passe oublié : lien envoyé par e-mail (30 min, usage unique) pour définir le mot de passe.
// - Invitation par un administrateur (page Comptes) ou à la création d'une fiche : même lien, valable 30 jours.
// - Sans SMTP, le lien est écrit dans le champ « Lien magic Zesto » et une automatisation Airtable l'envoie (Gmail).
// - Changement depuis « Mon compte » (mot de passe actuel requis).
// - Un changement de mot de passe déconnecte les autres appareils.
// Le jour du passage à Supabase, ce module est remplacé par Supabase Auth.

import type { Request, Response, NextFunction } from "express";
import { SignJWT, jwtVerify } from "jose";
import nodemailer from "nodemailer";
import { config, SERVICES_BACK_OFFICE } from "./config.js";
import { repo } from "./data/index.js";
import { aUnMotDePasse, changeLe, definirMotDePasse, noterConnexion, verifierMotDePasse, verifierRegle } from "./credentials.js";
import type { Role, SessionUser } from "../shared/types.js";

const key = new TextEncoder().encode(config.sessionSecret);
const COOKIE = "zesto_session";
const liensUtilises = new Map<string, number>(); // jti -> expiration (usage unique des liens)
const essais = new Map<string, number[]>(); // anti-force brute / anti-spam

const norm = (s: string | null | undefined) => (s ?? "").trim().toLocaleLowerCase("fr");
const normEmail = (v: unknown) => String(v ?? "").trim().toLowerCase();
const emailValide = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

/** Limite : `max` tentatives par `cle` sur 15 minutes. Renvoie false si dépassé. */
function limiter(cle: string, max: number): boolean {
  const now = Date.now();
  const recents = (essais.get(cle) ?? []).filter((t) => now - t < 15 * 60_000);
  if (recents.length >= max) return false;
  essais.set(cle, [...recents, now]);
  return true;
}

export async function buildSessionUser(email: string): Promise<SessionUser | null> {
  const e = normEmail(email);
  const roles: Role[] = [];
  if (config.tablette1.includes(e)) roles.push("tablette1");
  if (config.tablette2.includes(e)) roles.push("tablette2");
  if (config.admins.includes(e)) roles.push("admin");

  const emp = await repo.findEmployeeByEmail(e);
  const actif = emp && norm(emp.statut) === "actif";
  if (!actif && roles.length === 0) return null;

  if (emp && actif) {
    const service = norm(emp.service);
    if (SERVICES_BACK_OFFICE.some((s) => norm(s) === service)) roles.push("backOffice");
    if (service === "commercial" || emp.pointageDistance) roles.push("distance");
    if (service === "direction") roles.push("direction");
  }
  // Un compte tablette reste une pointeuse partagée, même s'il a une fiche dans Salarié(e)s :
  // pas de pages personnelles (planning, congés, profil…), comme dans Softr.
  const tablette = roles.includes("tablette1") || roles.includes("tablette2");
  const salarie = actif && !tablette;
  return {
    email: e,
    employeeId: salarie ? emp!.id : null,
    nom: salarie ? emp!.nom : "",
    prenom: salarie ? emp!.prenom : tablette ? emp?.prenom || "Tablette" : "Administrateur",
    service: salarie ? emp!.service?.trim() ?? null : null,
    roles,
  };
}

// --- Compte administrateur local « admin » ---
// Identifiant « admin » (sans e-mail), activé par ADMIN_EMAILS=admin.
// Hors production uniquement : créé au démarrage avec le mot de passe « admin », à changer dans « Votre compte ».
// En production, aucun mot de passe par défaut n'est créé.
export const COMPTE_ADMIN = "admin";
const MDP_PAR_DEFAUT = "admin";
export async function initialiserCompteAdmin() {
  if (config.isProd || !config.admins.includes(COMPTE_ADMIN) || aUnMotDePasse(COMPTE_ADMIN)) return;
  await definirMotDePasse(COMPTE_ADMIN, MDP_PAR_DEFAUT);
  console.log(`[admin] Compte « ${COMPTE_ADMIN} » créé avec le mot de passe par défaut : changez-le dans « Votre compte ».`);
}
/** Vrai tant que le compte « admin » garde le mot de passe par défaut. */
export async function motDePasseParDefaut(email: string) {
  return email === COMPTE_ADMIN && (await verifierMotDePasse(COMPTE_ADMIN, MDP_PAR_DEFAUT));
}

// --- Cache des sessions (évite de relire Airtable à chaque requête) ---
const userCache = new Map<string, { at: number; user: SessionUser | null }>();
async function cachedUser(email: string) {
  const hit = userCache.get(email);
  // 10 minutes : un compte retiré ou un mot de passe changé vide ce cache immédiatement (oublierSession)
  if (hit && Date.now() - hit.at < 10 * 60_000) return hit.user;
  const user = await buildSessionUser(email);
  userCache.set(email, { at: Date.now(), user });
  return user;
}

declare module "express-serve-static-core" {
  interface Request {
    user?: SessionUser;
  }
}

async function ouvrirSession(res: Response, email: string) {
  const session = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(email)
    .setAudience("session")
    .setIssuedAt()
    .setExpirationTime(`${config.sessionDays}d`)
    .sign(key);
  res.cookie(COOKIE, session, {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProd,
    maxAge: config.sessionDays * 86_400_000,
    path: "/",
  });
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  try {
    const token = req.cookies?.[COOKIE];
    if (!token) return res.status(401).json({ error: "Non connecté" });
    const { payload } = await jwtVerify(token, key, { audience: "session" });
    const email = String(payload.sub);
    // Session ouverte avant le dernier changement de mot de passe : refusée
    if ((payload.iat ?? 0) * 1000 < changeLe(email) - 1000) return res.status(401).json({ error: "Session expirée" });
    const user = await cachedUser(email);
    if (!user) return res.status(401).json({ error: "Accès retiré" });
    req.user = user;
    next();
  } catch {
    res.status(401).json({ error: "Session expirée" });
  }
}

export function requireRole(...roles: Role[]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (req.user && roles.some((r) => req.user!.roles.includes(r))) return next();
    res.status(403).json({ error: "Accès non autorisé" });
  };
}

// --- Connexion ---
export async function login(req: Request, res: Response) {
  const email = normEmail(req.body?.email);
  const motDePasse = String(req.body?.motDePasse ?? "");
  // « admin » : identifiant du compte administrateur local (sans adresse e-mail)
  if (!(emailValide(email) || email === COMPTE_ADMIN) || !motDePasse) return res.status(400).json({ error: "E-mail et mot de passe obligatoires" });
  if (!limiter(`login:${email}`, 8) || !limiter(`login-ip:${req.ip}`, 30)) {
    return res.status(429).json({ error: "Trop de tentatives. Réessayez dans 15 minutes ou réinitialisez votre mot de passe." });
  }
  const ok = await verifierMotDePasse(email, motDePasse);
  const user = ok ? await buildSessionUser(email) : null;
  if (!ok || !user) return res.status(401).json({ error: "E-mail ou mot de passe incorrect" });
  essais.delete(`login:${email}`);
  noterConnexion(email);
  await ouvrirSession(res, email);
  res.json({ ok: true });
}

// --- Premier accès / mot de passe oublié ---
const transport = config.smtp.host
  ? nodemailer.createTransport({
      host: config.smtp.host,
      port: config.smtp.port,
      secure: config.smtp.port === 465,
      auth: config.smtp.user ? { user: config.smtp.user, pass: config.smtp.pass } : undefined,
    })
  : null;

/**
 * Crée un lien « Choisir mon mot de passe » (le « lien magique »), à usage unique.
 * Invitation : 30 jours par e-mail ; dans Airtable, lien changé chaque jour et valable 48 h (le lien de la veille marche encore le matin).
 * Mot de passe oublié : 30 minutes par e-mail, 2 heures via Airtable.
 */
export const DUREES_LIEN = { invitation: "30d", invitationAirtable: "48h", oubliEmail: "30m", oubliAirtable: "2h" } as const;
export async function creerLienMotDePasse(email: string, duree: string = DUREES_LIEN.oubliEmail) {
  const token = await new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(email)
    .setAudience("mot-de-passe")
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime(duree)
    .sign(key);
  return `${config.appUrl}/mot-de-passe?token=${encodeURIComponent(token)}`;
}

export const smtpConfigure = () => !!transport;

const echapper = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Gabarit commun des e-mails ZESTO (charte Nuit et ambre). */
function gabarit(paragraphes: string[], bouton: { texte: string; lien: string }, note: string) {
  const p = paragraphes.map((t) => `<p style="margin:0 0 12px">${t}</p>`).join("");
  return `<div style="font-family:Inter,system-ui,sans-serif;background:#FBF7F0;padding:32px"><div style="max-width:460px;margin:auto;background:#fff;border:1px solid #ECE3D6;border-radius:16px;padding:28px;color:#1E2340;font-size:15px;line-height:1.5"><h1 style="font-size:22px;margin:0 0 4px;letter-spacing:.04em">ZESTO</h1><p style="margin:0 0 20px;color:#6B6577;font-size:14px">L'atelier du ferment</p>${p}<p style="margin:24px 0"><a href="${bouton.lien}" style="background:#B35A14;color:#fff;text-decoration:none;padding:12px 20px;border-radius:12px;display:inline-block;font-weight:600">${bouton.texte}</a></p><p style="margin:0;font-size:13px;color:#6B6577">${note}</p></div></div>`;
}

/**
 * Envoie le lien par e-mail. Renvoie false si aucun SMTP n'est configuré (le lien est alors écrit dans les logs).
 * `invitation` : premier accès proposé par un administrateur (lien 30 jours, message de bienvenue).
 */
export async function envoyerLien(email: string, lien: string, invitation?: { prenom?: string }) {
  if (!transport) {
    console.log(`[mot de passe] Lien pour ${email} : ${lien}`);
    return false;
  }
  if (invitation) {
    const bonjour = invitation.prenom ? `Bonjour ${invitation.prenom},` : "Bonjour,";
    await transport.sendMail({
      from: config.smtp.from,
      to: email,
      subject: "Bienvenue sur ZESTO, votre portail salarié(e)s",
      text: `${bonjour}\n\nVotre accès à ZESTO, le portail salarié(e)s de L'atelier du ferment, est prêt.\n\nPour commencer, choisissez votre mot de passe avec ce lien (valable 30 jours, utilisable une seule fois) :\n${lien}\n\nEnsuite, installez l'application sur votre téléphone : la page vous guide.\nPour vous connecter : votre adresse e-mail (${email}) et le mot de passe choisi.\n\nÀ bientôt sur ZESTO !`,
      html: gabarit(
        [
          echapper(bonjour),
          "Votre accès à <b>ZESTO</b>, le portail salarié(e)s de L'atelier du ferment, est prêt : pointage, planning, congés et communication interne.",
          "Pour commencer, choisissez votre mot de passe. Ensuite, installez l'application sur votre téléphone : la page vous guide.",
          `Pour vous connecter : votre adresse e-mail (<b>${echapper(email)}</b>) et le mot de passe choisi.`,
        ],
        { texte: "Choisir mon mot de passe", lien },
        "Le lien est valable 30 jours et ne fonctionne qu'une fois. S'il a expiré, utilisez « Mot de passe oublié » sur la page de connexion.",
      ),
    });
    return true;
  }
  await transport.sendMail({
    from: config.smtp.from,
    to: email,
    subject: "Votre mot de passe ZESTO",
    text: `Bonjour,\n\nPour créer ou réinitialiser votre mot de passe ZESTO, ouvrez ce lien (valable 30 minutes, utilisable une seule fois) :\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.`,
    html: gabarit(
      ["Pour créer ou réinitialiser votre mot de passe, cliquez sur le bouton ci-dessous. Le lien est valable 30 minutes et ne fonctionne qu'une fois."],
      { texte: "Choisir mon mot de passe", lien },
      "Si vous n'êtes pas à l'origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.",
    ),
  });
  return true;
}

/** Mode d'envoi des liens : e-mail (SMTP), Airtable (champ « Lien magic Zesto » + automatisation Gmail), ou aucun. */
export function modeEnvoi(): "email" | "airtable" | null {
  if (transport) return "email";
  if (config.lienMagiqueAirtable && !config.lectureSeule) return "airtable";
  return null;
}

/**
 * Transmet un lien magique au salarié : par e-mail si le SMTP est configuré, sinon en l'écrivant dans sa fiche
 * Salarié(e)s (champ « Lien magic Zesto ») pour que l'automatisation Airtable l'envoie avec Gmail.
 * Le lien est créé pour l'adresse « E-mail » de la fiche (celle à qui l'automatisation écrit).
 * Renvoie l'adresse du compte concerné, ou null si rien n'a pu être transmis.
 */
export async function transmettreLien(
  email: string,
  type: "invitation" | "oubli",
  relancer = true,
): Promise<{ via: "email" | "airtable"; email: string } | null> {
  const mode = modeEnvoi();
  if (mode === "email") {
    const user = await buildSessionUser(email);
    const lien = await creerLienMotDePasse(email, type === "invitation" ? DUREES_LIEN.invitation : DUREES_LIEN.oubliEmail);
    await envoyerLien(email, lien, type === "invitation" ? { prenom: user?.prenom } : undefined);
    return { via: "email", email };
  }
  if (mode === "airtable") {
    const emp = await repo.findEmployeeByEmail(email);
    if (!emp) return null;
    const compte = emp.email?.trim().toLowerCase() || email;
    const lien = await creerLienMotDePasse(compte, type === "invitation" ? DUREES_LIEN.invitationAirtable : DUREES_LIEN.oubliAirtable);
    await repo.ecrireLienMagique(emp.id, lien, relancer);
    return { via: "airtable", email: compte };
  }
  return null;
}

export async function demanderLien(req: Request, res: Response) {
  const email = normEmail(req.body?.email);
  if (!emailValide(email)) return res.status(400).json({ error: "Adresse e-mail invalide" });
  if (!limiter(`lien:${email}`, 5)) return res.status(429).json({ error: "Trop de demandes, réessayez dans quelques minutes." });

  let devLink: string | undefined;
  if (await buildSessionUser(email)) {
    const envoye = await transmettreLien(email, "oubli").catch((e) => {
      console.error("[mot de passe] Envoi du lien impossible :", (e as Error).message);
      return null;
    });
    if (!envoye) {
      const lien = await creerLienMotDePasse(email);
      console.log(`[mot de passe] Lien pour ${email} : ${lien}`);
      // Sur son ordinateur (hors production, sans envoi possible) : le lien s'affiche aussi à l'écran
      if (!config.isProd) devLink = lien;
    }
  }
  // Même réponse que l'e-mail soit connu ou non (on ne révèle pas qui est salarié).
  res.json({ ok: true, devLink });
}

/** Vide le cache de session d'un compte (après une action d'administration). */
export const oublierSession = (email: string) => userCache.delete(normEmail(email));

/** Définit le mot de passe à partir du lien reçu par e-mail, puis connecte le salarié. */
export async function definirDepuisLien(req: Request, res: Response) {
  let email: string;
  let jti: string;
  let exp: number;
  let emisLe: number;
  try {
    const { payload } = await jwtVerify(String(req.body?.token ?? ""), key, { audience: "mot-de-passe" });
    email = String(payload.sub);
    jti = String(payload.jti);
    exp = (payload.exp ?? 0) * 1000;
    emisLe = (payload.iat ?? 0) * 1000;
  } catch {
    return res.status(400).json({ error: "Ce lien a expiré. Demandez-en un nouveau." });
  }
  for (const [k, e] of liensUtilises) if (e < Date.now()) liensUtilises.delete(k);
  // Usage unique, même après un redémarrage : un lien émis avant le dernier changement de mot de passe ne sert plus
  if (liensUtilises.has(jti) || emisLe < changeLe(email) - 1000) return res.status(400).json({ error: "Ce lien a déjà été utilisé. Demandez-en un nouveau." });

  const erreur = verifierRegle(req.body?.motDePasse);
  if (erreur) return res.status(400).json({ error: erreur });
  if (!(await buildSessionUser(email))) return res.status(403).json({ error: "Ce compte n'a plus accès à ZESTO." });

  liensUtilises.set(jti, exp);
  await definirMotDePasse(email, req.body.motDePasse);
  userCache.delete(email);
  await ouvrirSession(res, email);
  res.json({ ok: true });
}

/** Changement depuis « Mon compte » : l'appareil courant reste connecté, les autres sont déconnectés. */
export async function changerMotDePasse(req: Request, res: Response) {
  const email = req.user!.email;
  if (!limiter(`change:${email}`, 8)) return res.status(429).json({ error: "Trop de tentatives, réessayez plus tard." });
  if (!(await verifierMotDePasse(email, String(req.body?.actuel ?? "")))) {
    return res.status(400).json({ error: "Mot de passe actuel incorrect" });
  }
  const erreur = verifierRegle(req.body?.nouveau);
  if (erreur) return res.status(400).json({ error: erreur });
  await definirMotDePasse(email, req.body.nouveau);
  await ouvrirSession(res, email);
  res.json({ ok: true });
}

export function logout(_req: Request, res: Response) {
  res.clearCookie(COOKIE, { path: "/" });
  res.json({ ok: true });
}
