// Lien magique automatique : quand une fiche Salarié(e)s est créée (statut « Actif », avec un e-mail),
// ZESTO crée le lien « Choisir mon mot de passe » et le transmet (champ « Lien magic Zesto » → automatisation
// Airtable Gmail, ou e-mail direct si le SMTP est configuré).
// Seules les fiches créées après la mise en service sont concernées : les salarié(e)s déjà présent(e)s
// s'invitent depuis la page « Comptes » (bouton Inviter ou invitation groupée).

import fs from "node:fs";
import path from "node:path";
import { config } from "./config.js";
import { repo } from "./data/index.js";
import { modeEnvoi, transmettreLien } from "./auth.js";
import { infosCompte, noterInvitation } from "./credentials.js";
import { parisHour } from "./time.js";
import type { Employee } from "../shared/types.js";

const FICHIER = path.join(process.env.DATA_DIR ?? path.resolve("data"), "invitations.json");
const INTERVALLE = 5 * 60_000;

/** Date de mise en service du lien automatique (enregistrée au premier démarrage). */
function depuis(): string {
  if (config.liensAutoDepuis) return config.liensAutoDepuis;
  try {
    return JSON.parse(fs.readFileSync(FICHIER, "utf8")).depuis;
  } catch {
    const d = new Date().toISOString();
    fs.writeFileSync(FICHIER, JSON.stringify({ depuis: d }, null, 2), { mode: 0o600 });
    return d;
  }
}

/** Salarié(e)s actifs à inviter : un e-mail, ni mot de passe ni invitation sur aucune de leurs adresses (hors tablettes et admins). */
export async function aInviter(): Promise<Employee[]> {
  const exclus = new Set([...config.tablette1, ...config.tablette2, ...config.admins]);
  return (await repo.listActiveEmployees()).filter((emp) => {
    const adresses = [emp.email, emp.email2].map((e) => e?.trim().toLowerCase() ?? "").filter(Boolean);
    if (!adresses.length || adresses.some((e) => exclus.has(e))) return false;
    return !adresses.some((e) => infosCompte(e).motDePasseLe || infosCompte(e).invitationLe);
  });
}

async function tour() {
  // Hors des heures de bureau étendues, on ne sollicite pas Airtable
  const heure = parisHour();
  if (heure < 6 || heure >= 21 || !modeEnvoi()) return;
  const limite = depuis();
  for (const emp of await aInviter()) {
    if (!emp.creeLe || emp.creeLe < limite) continue;
    const email = (emp.email ?? emp.email2)!.trim().toLowerCase();
    try {
      const r = await transmettreLien(email, "invitation");
      if (!r) continue;
      noterInvitation(r.email);
      console.log(`[invitation] Lien magique transmis à ${r.email} (${r.via}).`);
    } catch (e) {
      console.error(`[invitation] ${email} :`, (e as Error).message);
    }
  }
}

export function demarrerInvitationsAuto() {
  depuis();
  const lancer = () => tour().catch((e) => console.error("[invitation]", (e as Error).message));
  setTimeout(lancer, 20_000);
  setInterval(lancer, INTERVALLE);
}
