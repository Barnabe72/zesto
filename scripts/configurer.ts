// Configuration de ZESTO sur le serveur (Infomaniak ou autre) : « npm run configurer ».
// Crée ou complète le fichier .env, génère les clés secrètes et définit le mot de passe du compte « admin ».
// Peut être relancé sans risque : les valeurs déjà présentes sont gardées (Entrée = garder).

import fs from "node:fs";
import crypto from "node:crypto";
import readline from "node:readline";
import { parse } from "dotenv";
import * as webpush from "web-push";

const FICHIER = ".env";
const env: Record<string, string> = fs.existsSync(FICHIER) ? parse(fs.readFileSync(FICHIER)) : {};

const tty = !!process.stdin.isTTY;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: tty });
const lignes = rl[Symbol.asyncIterator]();
let masque = false;
// Masque la saisie des secrets (jeton, mots de passe) : chaque caractère tapé s'affiche « * »
(rl as unknown as { _writeToOutput: (s: string) => void })._writeToOutput = (s: string) => {
  if (!masque || s.includes("\n") || s.includes("\r")) process.stdout.write(s);
  else process.stdout.write("*".repeat(s.length));
};
async function demander(question: string, secret = false) {
  process.stdout.write(question);
  masque = secret && tty;
  const r = await lignes.next();
  masque = false;
  if (!tty) process.stdout.write("\n");
  return String(r.value ?? "").trim();
}

async function valeur(cle: string, question: string, defaut = "", secret = false) {
  const actuelle = env[cle] ?? "";
  const affichee = actuelle ? (secret ? "déjà renseigné" : actuelle) : defaut;
  const r = await demander(`${question}${affichee ? ` [${affichee}]` : ""} : `, secret);
  env[cle] = r || actuelle || defaut;
}

console.log("\n=== Configuration de ZESTO ===\nEntrée = garder la valeur proposée entre crochets.\n");

await valeur("APP_URL", "Adresse du portail", "https://zesto.latelierduferment.com");
while (!/^pat/.test(env.AIRTABLE_TOKEN ?? "")) {
  await valeur("AIRTABLE_TOKEN", "Jeton Airtable (commence par pat)", "", true);
  if (!/^pat/.test(env.AIRTABLE_TOKEN)) console.log("  Le jeton doit commencer par « pat ».");
}
await valeur("LECTURE_SEULE", "Lecture seule, rien n'est écrit dans Airtable (1 = oui, 0 = non)", "1");
await valeur("ADMIN_EMAILS", "Comptes administrateurs", "admin");

env.DATA_PROVIDER ||= "airtable";
env.SESSION_SECRET ||= crypto.randomBytes(48).toString("hex");
env.SESSION_DAYS ||= "90";
env.DATA_DIR ||= "./data";
if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) {
  const cles = webpush.generateVAPIDKeys();
  env.VAPID_PUBLIC_KEY = cles.publicKey;
  env.VAPID_PRIVATE_KEY = cles.privateKey;
}
env.VAPID_SUBJECT ||= "mailto:contact@latelierduferment.com";

if ((await demander("\nConfigurer l'envoi des e-mails (SMTP) maintenant ? (o/N) : ")).toLowerCase() === "o") {
  // Messagerie de L'atelier du ferment : Google Workspace (smtp.gmail.com).
  // Le mot de passe est un « mot de passe d'application » Google (16 lettres), pas celui de la boîte.
  console.log("  Google Workspace : créez un mot de passe d'application sur https://myaccount.google.com/apppasswords (compte expéditeur).");
  await valeur("SMTP_HOST", "Serveur SMTP", "smtp.gmail.com");
  await valeur("SMTP_PORT", "Port SMTP", "587");
  await valeur("SMTP_USER", "Adresse qui envoie les e-mails", "admin@latelierduferment.com");
  await valeur("SMTP_PASS", "Mot de passe d'application (16 lettres, espaces ignorés)", "", true);
  env.SMTP_PASS = env.SMTP_PASS.replace(/\s+/g, "");
  await valeur("SMTP_FROM", "Expéditeur affiché", `ZESTO · L'atelier du ferment <${env.SMTP_USER}>`);
}

// Écriture du .env (lisible uniquement par le compte du serveur)
const contenu = Object.entries(env).map(([k, v]) => `${k}=${/[\s"'#<>]/.test(v) ? JSON.stringify(v) : v}`);
fs.writeFileSync(FICHIER, contenu.join("\n") + "\n", { mode: 0o600 });
console.log("\n.env enregistré.");

// Mot de passe du compte « admin » (jamais de mot de passe par défaut en ligne)
if (env.ADMIN_EMAILS.split(",").map((s) => s.trim()).includes("admin")) {
  process.env.DATA_DIR = env.DATA_DIR;
  const { aUnMotDePasse, definirMotDePasse, verifierRegle } = await import("../server/credentials.js");
  const existe = aUnMotDePasse("admin");
  const changer = existe ? (await demander("Changer le mot de passe du compte admin ? (o/N) : ")).toLowerCase() === "o" : true;
  while (changer) {
    const mdp = await demander("Mot de passe du compte admin (8 caractères min, une lettre et un chiffre) : ", true);
    const erreur = verifierRegle(mdp);
    if (erreur) {
      console.log(`  ${erreur}`);
      continue;
    }
    if ((await demander("Confirmez le mot de passe : ", true)) !== mdp) {
      console.log("  Les deux saisies sont différentes.");
      continue;
    }
    await definirMotDePasse("admin", mdp);
    console.log("Mot de passe du compte admin enregistré.");
    break;
  }
}

rl.close();
console.log("\nTerminé. Redémarrez l'application pour prendre en compte la configuration.\n");
