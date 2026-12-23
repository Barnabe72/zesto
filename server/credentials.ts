// Stockage des mots de passe ZESTO.
// Seule une empreinte scrypt (avec sel aléatoire) est conservée, jamais le mot de passe.
// Fichier JSON dans DATA_DIR pour l'instant ; à remplacer par Supabase Auth lors de la migration.

import { randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import fs from "node:fs";
import path from "node:path";

const scrypt = promisify(scryptCb) as (pwd: string, salt: Buffer, keylen: number, opts: object) => Promise<Buffer>;
const PARAMS = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KEYLEN = 64;

const DATA_DIR = process.env.DATA_DIR ?? path.resolve("data");
const FICHIER = path.join(DATA_DIR, "credentials.json");
fs.mkdirSync(DATA_DIR, { recursive: true });

interface Entree {
  sel: string; // base64 ("" = accès retiré)
  empreinte: string; // base64 ("" = accès retiré)
  modifieLe: string; // ISO : les sessions ouvertes avant cette date sont refusées
  derniereConnexion?: string; // ISO
  vuLe?: string; // ISO : dernière utilisation de ZESTO (à une heure près)
  envoiLe?: string; // ISO : dernier e-mail d'invitation demandé depuis la page Comptes
  invitationLe?: string; // ISO : dernière invitation envoyée par e-mail (tant qu'aucun mot de passe n'est choisi)
}

let store: Record<string, Entree> = {};
try {
  store = JSON.parse(fs.readFileSync(FICHIER, "utf8"));
} catch {
  store = {};
}
function sauver() {
  const tmp = FICHIER + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(store, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, FICHIER);
}

const cle = (email: string) => email.trim().toLowerCase();

/** Règle volontairement simple : 8 caractères minimum, au moins une lettre et un chiffre. */
export function verifierRegle(motDePasse: string): string | null {
  if (typeof motDePasse !== "string" || motDePasse.length < 8) return "Le mot de passe doit faire au moins 8 caractères.";
  if (motDePasse.length > 200) return "Le mot de passe est trop long.";
  if (!/[A-Za-zÀ-ÿ]/.test(motDePasse) || !/\d/.test(motDePasse)) return "Le mot de passe doit contenir au moins une lettre et un chiffre.";
  return null;
}

export async function definirMotDePasse(email: string, motDePasse: string) {
  const sel = randomBytes(16);
  const empreinte = await scrypt(motDePasse, sel, KEYLEN, PARAMS);
  const avant = store[cle(email)];
  store[cle(email)] = {
    sel: sel.toString("base64"),
    empreinte: empreinte.toString("base64"),
    modifieLe: new Date().toISOString(),
    derniereConnexion: avant?.derniereConnexion,
    vuLe: avant?.vuLe,
  };
  sauver();
}

// Empreinte factice : le temps de réponse est le même que le compte existe ou non
const FACTICE = { sel: randomBytes(16).toString("base64"), empreinte: randomBytes(KEYLEN).toString("base64") };

export async function verifierMotDePasse(email: string, motDePasse: string): Promise<boolean> {
  const trouve = store[cle(email)];
  const e = trouve?.empreinte ? trouve : FACTICE;
  const calcule = await scrypt(String(motDePasse ?? ""), Buffer.from(e.sel, "base64"), KEYLEN, PARAMS);
  const attendu = Buffer.from(e.empreinte, "base64");
  return attendu.length === calcule.length && timingSafeEqual(attendu, calcule) && e !== FACTICE;
}

export const aUnMotDePasse = (email: string) => !!store[cle(email)]?.empreinte;

/** Retire le mot de passe : le compte devra refaire « Première connexion », toutes ses sessions sont fermées. */
export function retirerMotDePasse(email: string) {
  store[cle(email)] = { sel: "", empreinte: "", modifieLe: new Date().toISOString(), derniereConnexion: store[cle(email)]?.derniereConnexion, vuLe: store[cle(email)]?.vuLe };
  sauver();
}

export function noterConnexion(email: string) {
  const e = store[cle(email)];
  if (!e) return;
  e.derniereConnexion = e.vuLe = new Date().toISOString();
  sauver();
}

/** Note l'utilisation de ZESTO, au plus une fois par heure (une session reste ouverte des semaines sans nouvelle connexion). */
export function noterActivite(email: string) {
  const e = store[cle(email)];
  if (!e || (e.vuLe && Date.now() - Date.parse(e.vuLe) < 3_600_000)) return;
  e.vuLe = new Date().toISOString();
  sauver();
}

/** Note l'envoi d'une invitation (sans toucher à modifieLe : les liens déjà envoyés restent valables). */
export function noterInvitation(email: string) {
  const e = store[cle(email)];
  if (e) e.invitationLe = new Date().toISOString();
  else store[cle(email)] = { sel: "", empreinte: "", modifieLe: new Date(0).toISOString(), invitationLe: new Date().toISOString() };
  sauver();
}

/** Note l'e-mail d'invitation demandé par un administrateur (en plus du lien écrit). */
export function noterEnvoi(email: string) {
  noterInvitation(email);
  store[cle(email)].envoiLe = store[cle(email)].invitationLe;
  sauver();
}

/** Date (ISO) du dernier lien magique écrit pour ce compte, qu'il ait un mot de passe ou non. */
export const lienEcritLe = (email: string) => store[cle(email)]?.invitationLe ?? null;

/** Infos affichées aux administrateurs (jamais l'empreinte). */
export function infosCompte(email: string) {
  const e = store[cle(email)];
  return {
    motDePasseLe: e?.empreinte ? e.modifieLe : null,
    derniereConnexion: e?.derniereConnexion ?? null,
    vuLe: e?.vuLe ?? e?.derniereConnexion ?? null,
    envoiLe: e?.envoiLe ?? null,
    invitationLe: e && !e.empreinte ? e.invitationLe ?? null : null,
  };
}

/** Date (ms) du dernier changement de mot de passe, ou 0. */
export const changeLe = (email: string) => (store[cle(email)] ? Date.parse(store[cle(email)].modifieLe) : 0);
