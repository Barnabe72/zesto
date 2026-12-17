import "dotenv/config";

function list(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);
}

// Identifiants de connexion des tablettes (pointeuses partagées), sans adresse e-mail
export const IDENTIFIANT_TABLETTE1 = "tablette1";
export const IDENTIFIANT_TABLETTE2 = "tablette2";

export const config = {
  provider: (process.env.DATA_PROVIDER ?? "mock") as "airtable" | "mock",
  // LECTURE_SEULE=1 : aucune écriture dans Airtable (pour tester sur son ordinateur avec les vraies données)
  lectureSeule: process.env.LECTURE_SEULE === "1",
  port: Number(process.env.PORT ?? 3000),
  appUrl: (process.env.APP_URL ?? "http://localhost:5173").replace(/\/$/, ""),
  sessionSecret: process.env.SESSION_SECRET ?? "",
  sessionDays: Number(process.env.SESSION_DAYS ?? 90),
  airtable: {
    token: process.env.AIRTABLE_TOKEN ?? "",
    baseRh: process.env.AIRTABLE_BASE_RH ?? "appzds7YSv2oGZiKM",
    baseCommunication: process.env.AIRTABLE_BASE_COMMUNICATION ?? "app5CcPDLZ0u9dC3t",
    baseStock: process.env.AIRTABLE_BASE_STOCK ?? "appxfXvrTahNcLa3x",
  },
  // Chaque tablette se connecte avec un identifiant simple, sans e-mail (« tablette1 », « tablette2 »).
  // Les adresses e-mail historiques (fiches Softr) restent reconnues comme comptes tablette.
  tablette1: [...new Set([IDENTIFIANT_TABLETTE1, ...list(process.env.TABLETTE1_EMAILS ?? "admin@latelierduferment.com,admin@latelierduferment.fr")])],
  tablette2: [...new Set([IDENTIFIANT_TABLETTE2, ...list(process.env.TABLETTE2_EMAILS ?? "b.romagne@gmail.com")])],
  // Comptes administrateurs : gestion des comptes et des mots de passe (page « Comptes »)
  admins: list(process.env.ADMIN_EMAILS ?? ""),
  smtp: {
    host: process.env.SMTP_HOST ?? "",
    port: Number(process.env.SMTP_PORT ?? 587),
    user: process.env.SMTP_USER ?? "",
    pass: process.env.SMTP_PASS ?? "",
    from: process.env.SMTP_FROM ?? "L'atelier du ferment <portail@localhost>",
  },
  // Lien magique : sans SMTP, le lien « Choisir mon mot de passe » est écrit dans le champ « Lien magic Zesto »
  // de la fiche Salarié(e)s, et une automatisation Airtable (Gmail) l'envoie. LIEN_MAGIQUE_AIRTABLE=0 pour couper.
  lienMagiqueAirtable: process.env.LIEN_MAGIQUE_AIRTABLE !== "0",
  isProd: process.env.NODE_ENV === "production",
};

if (config.isProd && config.sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET doit faire au moins 32 caractères en production.");
}
if (!config.sessionSecret) {
  // En dev uniquement : secret éphémère, les sessions sautent à chaque redémarrage.
  config.sessionSecret = "dev-" + Math.random().toString(36).slice(2) + Date.now();
}
if (config.provider === "airtable" && !config.airtable.token) {
  throw new Error("AIRTABLE_TOKEN manquant (ou passer DATA_PROVIDER=mock).");
}

// Règles de visibilité reprises des groupes Softr
export const SERVICES_BACK_OFFICE = [
  "Export",
  "Recherche et Développement",
  "Production",
  "Fonctions supports",
  "Supply",
  "Qualité",
  "Direction",
  "Logistique",
  "Communication",
  "Marketing",
];
export const SERVICES_TABLETTE1 = [
  "Communication",
  "Marketing",
  "Commercial",
  "Fonctions supports",
  "Direction",
  "Recherche et Développement",
];
export const SERVICES_TABLETTE2 = [
  "Logistique",
  "Production",
  "Recherche et Développement",
  "Export",
  "Supply",
  "Qualité",
];
