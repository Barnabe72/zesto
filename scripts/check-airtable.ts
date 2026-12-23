// Test de connexion Airtable : à lancer sur le serveur après avoir rempli .env
//   npm run check:airtable
// Vérifie le jeton, l'accès aux 3 bases, chaque table et chaque champ utilisé par ZESTO,
// puis exécute les formules de filtre de l'app (sans rien écrire dans la base).

export {};
process.env.DATA_PROVIDER = "airtable";
const { config } = await import("../server/config.js");
const { selectAll, str } = await import("../server/airtable/client.js");

const { baseRh: RH, baseCommunication: COM, baseStock: STOCK } = config.airtable;

const CHAMPS: [string, string, string[]][] = [
  [RH, "Salarié(e)s", ["Prénom", "Nom", "E-mail", "E-mail 2", "Service", "Statut", "Poste ", "Ancienneté", "Pointage distance", "Photo de profil", "Date de naissance", "Téléphone perso", "Adresse postale", "Responsable", "E-mail responsable", "Autorisé(e) à fermer seul(e) le soir", "Prioritaire pour l'ouverture (7h)", " Remplaçant d'ouverture", "Ne doit jamais être seul(e) (Sécurité stricte)", "Cumul de Compteur d'heure majoré", "Cumul de Compteur d'heure majoré Cadre", "Contrat", "Lien magic Zesto", "Envoyé l'invitation"]],
  [RH, "Pointeuse", ["Salarié(e)s", "Date", "Arrivé", "Sortie", "Pause", "Service", "Etiquette", "Photo de profil (à partir de Salarié(e)s)", "Commentaire salarié(e)", "Commentaire manager", "Validation du manager", "E-mail"]],
  [RH, "Récapitulatif semaine", ["Semaine", "Date 1er jour de la semaine", "Temps travaillé", "Heure hebdomadaire théorique", "Compteur d'heure", "Compteur d'heure marjoré", "Cumul de Heure de nuit réalisé (à partir de Pointeuse)", "Majoration heure supplémentaire par tranche", "Commentaire", "E-mail"]],
  [RH, "Demande de congés", ["Date de début", "Date de fin", "Salarié(e)s", "E-mail salarié(e)s", "Nature des congés", "Statut responsable", "Commentaire", "Commentaire manager", "Nombre de jours posé", "Date de création"]],
  [RH, "Contrat", ["Référence contrat", "Type de contrat", "Statut du contrat", "Temps de travaille hebdomadaire", "Date d'embauche", "Date de sortie", "Lundi Arrivé", "Lundi départ", "Mardi arrivé", "Mardi départ", "Mercredi arrivé", "mercredi départ", "Jeudi arrivé", "Jeudi départ", "Vendredi arrivé", "Vendredi départ", "Samedi arrivé", "Samedi départ", "Dimanche arrivé", "Dimanche départ"]],
  [COM, "Communications entreprise", ["Nom", "Type", "Date de publication", "Résumé TOP 15", "Message", "PJ"]],
  [STOCK, "Stock", ["Nom", "Notes", "Pièces jointes", "Stock Actuel", "Seuil Critique", "Statut Commande"]],
  [STOCK, "Mouvement", ["Nom du mouvement", "Inventaire", "Statut", "Nombre", "Date de création", "Salarié(e)s actif communication"]],
  [STOCK, "Salarié(e)s actif communication", ["E-mail"]],
];

const e = str("test@exemple.fr");
const FORMULES: [string, string, string][] = [
  [RH, "Salarié(e)s", `OR(LOWER({E-mail})=${e}, LOWER({E-mail 2})=${e})`],
  [RH, "Pointeuse", `AND(DATETIME_FORMAT({Date},'YYYY-MM-DD')="2026-11-12", FIND(${e}, LOWER(ARRAYJOIN({E-mail}, ","))))`],
  [RH, "Pointeuse", `AND(NOT(IS_BEFORE({Date}, "2026-11-01")), NOT(IS_AFTER({Date}, "2026-11-30")), FIND(${e}, LOWER(ARRAYJOIN({E-mail}, ","))))`],
  [RH, "Récapitulatif semaine", `AND(FIND(${e}, LOWER(ARRAYJOIN({E-mail}, ","))), {Date 1er jour de la semaine}, NOT(IS_AFTER({Date 1er jour de la semaine}, TODAY())))`],
  [RH, "Demande de congés", `FIND(${e}, LOWER(ARRAYJOIN({E-mail salarié(e)s}, ",")))`],
  [RH, "Demande de congés", `AND(OR({Statut responsable}="Validé",{Statut responsable}="Refusé"), IS_AFTER(LAST_MODIFIED_TIME({Statut responsable}), "2026-11-01T00:00:00Z"))`],
  [COM, "Communications entreprise", `IS_AFTER(CREATED_TIME(), "2026-11-01T00:00:00Z")`],
  [STOCK, "Salarié(e)s actif communication", `LOWER({E-mail})=${e}`],
];

let erreurs = 0;
const ok = (m: string) => console.log("  ✓", m);
const ko = (m: string) => (erreurs++, console.log("  ✗", m));

console.log("\n1. Tables et champs");
for (const [base, table, champs] of CHAMPS) {
  try {
    await selectAll(base, table, { fields: champs, maxRecords: 1 });
    ok(`${table} (${champs.length} champs)`);
  } catch (err) {
    ko(`${table} : ${(err as Error).message}`);
  }
}

console.log("\n2. Formules de filtre");
for (const [base, table, formule] of FORMULES) {
  try {
    await selectAll(base, table, { filterByFormula: formule, maxRecords: 1 });
    ok(`${table} : ${formule.slice(0, 70)}…`);
  } catch (err) {
    ko(`${table} : ${(err as Error).message}`);
  }
}

console.log(erreurs ? `\n${erreurs} problème(s) détecté(s).` : "\nConnexion Airtable opérationnelle.");
process.exit(erreurs ? 1 : 0);
