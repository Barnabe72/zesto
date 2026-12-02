// Lien magique automatique dans Airtable : pour chaque fiche Salarié(e)s « Actif » avec un e-mail (tablettes comprises,
// mot de passe déjà choisi ou non), le lien « Choisir mon mot de passe » est écrit dans le champ « Lien magic Zesto »
// (toutes les 5 minutes, de 6 h à 21 h). Pour un compte qui a déjà un mot de passe, le lien sert à le réinitialiser.
// L'automatisation Airtable (Gmail) décide ensuite quand l'envoyer.
// Sécurité : le lien est changé une fois par jour (valable 24 h), sans relancer l'automatisation, et réécrit aussitôt
// après un changement de mot de passe (l'ancien ne marche plus). Un lien qui traîne dans Airtable ne sert pas longtemps.
// Avec un SMTP configuré, rien n'est fait ici : les invitations partent depuis la page « Comptes ».

import { config } from "./config.js";
import { repo } from "./data/index.js";
import { modeEnvoi, transmettreLien } from "./auth.js";
import { infosCompte, lienEcritLe, noterInvitation } from "./credentials.js";
import { parisHour, parisToday } from "./time.js";
import type { Employee } from "../shared/types.js";

const INTERVALLE = 5 * 60_000;

const adressesDe = (emp: Employee) => [emp.email, emp.email2].map((e) => e?.trim().toLowerCase() ?? "").filter(Boolean);
/** Dernière erreur d'écriture du lien par adresse (affichée dans la page « Comptes »). */
export const erreursLien = new Map<string, string>();

const exclus = () => new Set([...config.tablette1, ...config.tablette2, ...config.admins]);

/** Salarié(e)s actifs à inviter : un e-mail, ni mot de passe ni invitation sur aucune de leurs adresses (hors tablettes et admins). */
export async function aInviter(): Promise<Employee[]> {
  const ex = exclus();
  return (await repo.listActiveEmployees()).filter((emp) => {
    const adresses = adressesDe(emp);
    if (!adresses.length || adresses.some((e) => ex.has(e))) return false;
    return !adresses.some((e) => infosCompte(e).motDePasseLe || infosCompte(e).invitationLe);
  });
}

async function tour() {
  // Hors des heures de bureau étendues, on ne sollicite pas Airtable
  const heure = parisHour();
  if (heure < 6 || heure >= 21 || modeEnvoi() !== "airtable") return;
  for (const emp of await repo.listActiveEmployees()) {
    const adresses = adressesDe(emp);
    if (!adresses.length) continue;
    const invite = adresses.map((e) => lienEcritLe(e)).find(Boolean);
    // Déjà écrit aujourd'hui (heure de Paris) : rien à faire
    if (invite && parisToday(new Date(invite)) === parisToday()) continue;
    try {
      // Premier lien : écrit normalement ; renouvellement : remplacé sans relancer l'automatisation
      const r = await transmettreLien(adresses[0], false);
      if (!r) continue;
      erreursLien.delete(adresses[0]);
      noterInvitation(r.email);
      console.log(`[invitation] Lien magique ${invite ? "renouvelé" : "écrit"} pour ${r.email}.`);
    } catch (e) {
      console.error(`[invitation] ${adresses[0]} :`, (e as Error).message);
      erreursLien.set(adresses[0], (e as Error).message.slice(0, 300));
    }
  }
}

export function demarrerInvitationsAuto() {
  const lancer = () => tour().catch((e) => console.error("[invitation]", (e as Error).message));
  setTimeout(lancer, 20_000);
  setInterval(lancer, INTERVALLE);
}
