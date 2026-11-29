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
  sel: string; // base64
  empreinte: string; // base64
  modifieLe: string; // ISO : les sessions ouvertes avant cette date sont refusées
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
  store[cle(email)] = { sel: sel.toString("base64"), empreinte: empreinte.toString("base64"), modifieLe: new Date().toISOString() };
  sauver();
}

// Empreinte factice : le temps de réponse est le même que le compte existe ou non
const FACTICE = { sel: randomBytes(16).toString("base64"), empreinte: randomBytes(KEYLEN).toString("base64") };

export async function verifierMotDePasse(email: string, motDePasse: string): Promise<boolean> {
  const e = store[cle(email)] ?? FACTICE;
  const calcule = await scrypt(String(motDePasse ?? ""), Buffer.from(e.sel, "base64"), KEYLEN, PARAMS);
  const attendu = Buffer.from(e.empreinte, "base64");
  return attendu.length === calcule.length && timingSafeEqual(attendu, calcule) && e !== FACTICE;
}

export const aUnMotDePasse = (email: string) => !!store[cle(email)];

/** Date (ms) du dernier changement de mot de passe, ou 0. */
export const changeLe = (email: string) => (store[cle(email)] ? Date.parse(store[cle(email)].modifieLe) : 0);
