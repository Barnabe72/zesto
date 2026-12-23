// Implémentation Airtable du Repository.
// Les noms de tables et de champs sont ceux de la base, relevés depuis l'app Softr (nov. 2026).

import { config } from "../config.js";
import {
  attachments,
  bool,
  create,
  dateOnly,
  find,
  firstImage,
  num,
  selectAll,
  str,
  text,
  textOrNull,
  update,
  type AirtableRecord,
} from "../airtable/client.js";
import { grouperAnniversaires, moisJourNaissance } from "../../shared/calculs.js";
import type { Repository } from "./repository.js";
import type {
  ArticleStock,
  Communication,
  Contrat,
  DemandeConge,
  Employee,
  JourPlanningProduction,
  LignePlanningProduction,
  Mouvement,
  Pointage,
  RecapSemaine,
} from "../../shared/types.js";

const RH = () => config.airtable.baseRh;
const COM = () => config.airtable.baseCommunication;
const STOCK = () => config.airtable.baseStock;

const T = {
  salaries: "Salarié(e)s",
  pointeuse: "Pointeuse",
  recap: "Récapitulatif semaine",
  conges: "Demande de congés",
  contrat: "Contrat",
  communications: "Communications entreprise",
  stock: "Stock",
  mouvement: "Mouvement",
  salariesCom: "Salarié(e)s actif communication",
};

// --- Cache court des salarié(e)s (id -> nom) : l'API renvoie des ids pour les champs liés ---
let employeeCache: { at: number; records: AirtableRecord[] } | null = null;
async function allEmployees(): Promise<AirtableRecord[]> {
  if (employeeCache && Date.now() - employeeCache.at < 5 * 60_000) return employeeCache.records;
  const records = await selectAll(RH(), T.salaries);
  employeeCache = { at: Date.now(), records };
  return records;
}
async function employeeNames(): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  for (const r of await allEmployees()) {
    map.set(r.id, [text(r.fields["Prénom"]), text(r.fields["Nom"])].filter(Boolean).join(" "));
  }
  return map;
}

function toEmployee(r: AirtableRecord, responsableName: string | null = null): Employee {
  const f = r.fields;
  return {
    id: r.id,
    prenom: text(f["Prénom"]),
    nom: text(f["Nom"]),
    email: textOrNull(f["E-mail"]),
    email2: textOrNull(f["E-mail 2"]),
    service: textOrNull(f["Service"]),
    statut: textOrNull(f["Statut"]),
    poste: textOrNull(f["Poste "]),
    anciennete: textOrNull(f["Ancienneté"]),
    pointageDistance: text(f["Pointage distance"]) === "Oui",
    photoUrl: firstImage(f["Photo de profil"]),
    dateNaissance: textOrNull(f["Date de naissance"]),
    telephone: textOrNull(f["Téléphone perso"]),
    adresse: textOrNull(f["Adresse postale"]),
    responsable: responsableName,
    emailResponsable: textOrNull(f["E-mail responsable"]),
    fermerSeul: bool(f["Autorisé(e) à fermer seul(e) le soir"]),
    prioritaireOuverture: bool(f["Prioritaire pour l'ouverture (7h)"]),
    remplacantOuverture: bool(f[" Remplaçant d'ouverture"]),
    securiteStricte: bool(f["Ne doit jamais être seul(e) (Sécurité stricte)"]),
    cumulHeuresMajorees: num(f["Cumul de Compteur d'heure majoré"]),
    cumulHeuresMajoreesCadre: num(f["Cumul de Compteur d'heure majoré Cadre"]),
    envoiEnAttente: bool(f[CHAMP_ENVOI_INVITATION]),
    creeLe: r.createdTime ?? null,
  };
}

// Champ de la fiche Salarié(e)s lu par l'automatisation Airtable « lien magique » (envoi Gmail)
const CHAMP_LIEN_MAGIQUE = "Lien magic Zesto";
// Case qui déclenche l'envoi ; l'automatisation la décoche une fois l'e-mail parti
const CHAMP_ENVOI_INVITATION = "Envoyé l'invitation";

function toPointage(r: AirtableRecord, names: Map<string, string>): Pointage {
  const f = r.fields;
  const ids = Array.isArray(f["Salarié(e)s"]) ? (f["Salarié(e)s"] as string[]) : [];
  return {
    id: r.id,
    salarie: ids.map((id) => names.get(id) ?? "").filter(Boolean).join(", "),
    date: dateOnly(f["Date"]) ?? "",
    arrivee: textOrNull(f["Arrivé"]),
    sortie: textOrNull(f["Sortie"]),
    pause: textOrNull(f["Pause"]),
    service: textOrNull(f["Service"]),
    etiquette: textOrNull(f["Etiquette"]),
    photoUrl: firstImage(f["Photo de profil (à partir de Salarié(e)s)"]),
    commentaireSalarie: text(f["Commentaire salarié(e)"]),
    commentaireManager: text(f["Commentaire manager"]),
    validationManager: bool(f["Validation du manager"]),
    tempsTravaille: num(f["Temps travaillé (h:mm)"]),
  };
}

const dayFormula = (date: string) => `DATETIME_FORMAT({Date},'YYYY-MM-DD')=${str(date)}`;
const emailFormula = (field: string, email: string) =>
  `FIND(${str(email.toLowerCase())}, LOWER(ARRAYJOIN({${field}}, ",")))`;
const emailsOf = (v: unknown) =>
  text(v)
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);



// --- Planning de production : champs lus par identifiant (les mêmes que l'interface Airtable « Planning Production ») ---
const PP = {
  salarie: "fldkew8FWYPlAuFOj", // Pointeuse : Salarié(e)s
  date: "fldSuLFJn8lEbiwSl",
  arrive: "flda8Z63HnPhe0S4a", // pointé
  sortie: "fld18UCF8oSv2ilUy", // pointé
  etiquette: "fldD8V8xm9IAGDEsz",
  prevuArrive: "fldzQwp3YgJQ8QoLv",
  prevuSortie: "fldSdafeimX1ueSyF",
  prevuPause: "fldk0ZYDhixE0v97S", // choix unique, en minutes
  activite: "fldvS63prySO10vkT",
  commentaire: "flduVucMng0WOzYgF",
};
const PS = {
  prenom: "fld0k22pw5TQKm5TR", // Salarié(e)s
  nom: "fldHqABH6ig446kux",
  photo: "fldFh40Y1cyvdnc6J",
  service: "fldB8hK1Rh0QQwSKL",
  poste: "fldavPNop9gnQGTdf",
  majore: "fldTW4aC8J4nroT3X",
  majoreCadre: "fldXjQNSKe5agzthu",
  ordre: "fldDz5rKEAQIefO4P",
};
const PC = {
  salarie: "fldxJWcN3FBcPqkIb", // Contrat
  debut: "fldMHrhr1UnJGDcZg",
  fin: "fldOPmLGgvWTOdFQZ",
  heures: "fldF3mQ5Qo1fFY00h",
};
const CACHE_PLANNING_MS = 60_000;
const planningsProduction = new Map<string, { at: number; data: LignePlanningProduction[] }>();
const ids = (v: unknown) => (Array.isArray(v) ? (v as unknown[]).filter((x): x is string => typeof x === "string") : []);
/** Toutes les dates de la période, bornes incluses. */
function joursDeLaPeriode(du: string, au: string): string[] {
  const [y, m, d] = du.split("-").map(Number);
  const jours: string[] = [];
  for (let i = 0; i < 400; i++) {
    const date = new Date(Date.UTC(y, m - 1, d + i)).toISOString().slice(0, 10);
    if (date > au) break;
    jours.push(date);
  }
  return jours;
}

// Cache des pointages du jour (vidé à chaque arrivée, pause ou sortie)
const CACHE_POINTAGES_MS = 60_000;
const pointagesDuJour = new Map<string, { at: number; data: (Pointage & { emails: string[] })[] }>();

function toRecap(r: { id: string; fields: Record<string, unknown> }): RecapSemaine {
  const f = r.fields;
  return {
    id: r.id,
    semaine: text(f["Semaine"]),
    premierJour: dateOnly(f["Date 1er jour de la semaine"]),
    tempsTravaille: num(f["Temps travaillé"]),
    heuresTheoriques: num(f["Heure hebdomadaire théorique"]),
    compteurHeures: num(f["Compteur d'heure"]),
    compteurMajore: num(f["Compteur d'heure marjoré"]),
    heuresNuit: num(f["Cumul de Heure de nuit réalisé (à partir de Pointeuse)"]),
    majorationParTranche: textOrNull(f["Majoration heure supplémentaire par tranche"]),
    commentaire: text(f["Commentaire"]),
  };
}

export const airtableRepository: Repository = {
  async findEmployeeByEmail(email) {
    const e = email.toLowerCase();
    const records = await selectAll(RH(), T.salaries, {
      filterByFormula: `OR(LOWER({E-mail})=${str(e)}, LOWER({E-mail 2})=${str(e)})`,
      maxRecords: 1,
    });
    return records[0] ? toEmployee(records[0]) : null;
  },

  async listActiveEmployees(frais) {
    if (frais) employeeCache = null;
    return (await allEmployees()).filter((r) => text(r.fields["Statut"]).toLowerCase() === "actif").map((r) => toEmployee(r));
  },

  async ecrireLienMagique(employeeId, lien, envoyer) {
    if (envoyer && bool((await find(RH(), T.salaries, employeeId)).fields[CHAMP_ENVOI_INVITATION])) {
      // Case restée cochée (envoi précédent en échec) : la décocher pour que l'automatisation se déclenche à nouveau
      await update(RH(), T.salaries, employeeId, { [CHAMP_ENVOI_INVITATION]: false });
      await new Promise((r) => setTimeout(r, 1500));
    }
    await update(RH(), T.salaries, employeeId, { [CHAMP_LIEN_MAGIQUE]: lien, ...(envoyer ? { [CHAMP_ENVOI_INVITATION]: true } : {}) });
    employeeCache = null;
  },

  async getEmployee(id) {
    const r = await find(RH(), T.salaries, id).catch(() => null);
    if (!r) return null;
    const respIds = Array.isArray(r.fields["Responsable"]) ? (r.fields["Responsable"] as string[]) : [];
    const names = respIds.length ? await employeeNames() : new Map<string, string>();
    const responsable = respIds.map((i) => names.get(i)).filter(Boolean).join(", ") || null;
    return toEmployee(r, responsable);
  },

  async listBirthdays(today) {
    const personnes: { id: string; name: string; md: string }[] = [];
    for (const r of await allEmployees()) {
      if (text(r.fields["Statut"]).toLowerCase() !== "actif") continue;
      const name = [text(r.fields["Prénom"]), text(r.fields["Nom"])].filter(Boolean).join(" ");
      const md = moisJourNaissance(text(r.fields["Date de naissance"]));
      if (name && md) personnes.push({ id: r.id, name, md });
    }
    return grouperAnniversaires(personnes, today);
  },

  async listPointagesForDay(date) {
    // Lecture partagée (tablette 1, tablette 2, rappels) gardée 1 minute pour économiser les appels Airtable
    const enCache = pointagesDuJour.get(date);
    if (enCache && Date.now() - enCache.at < CACHE_POINTAGES_MS) return enCache.data;
    const [records, names] = await Promise.all([
      selectAll(RH(), T.pointeuse, { filterByFormula: dayFormula(date) }),
      employeeNames(),
    ]);
    const data = records.map((r) => ({ ...toPointage(r, names), emails: emailsOf(r.fields["E-mail"]) }));
    pointagesDuJour.clear();
    pointagesDuJour.set(date, { at: Date.now(), data });
    return data;
  },

  async listMyPointagesForDay(email, date) {
    const [records, names] = await Promise.all([
      selectAll(RH(), T.pointeuse, { filterByFormula: `AND(${dayFormula(date)}, ${emailFormula("E-mail", email)})` }),
      employeeNames(),
    ]);
    return records
      .filter((r) => emailsOf(r.fields["E-mail"]).includes(email.toLowerCase()))
      .map((r) => toPointage(r, names));
  },

  async listMyPointagesBetween(email, from, to) {
    const formula = `AND(NOT(IS_BEFORE({Date}, ${str(from)})), NOT(IS_AFTER({Date}, ${str(to)})), ${emailFormula("E-mail", email)})`;
    const [records, names] = await Promise.all([
      selectAll(RH(), T.pointeuse, { filterByFormula: formula, sort: [{ field: "Date", direction: "asc" }] }),
      employeeNames(),
    ]);
    return records
      .filter((r) => emailsOf(r.fields["E-mail"]).includes(email.toLowerCase()))
      .map((r) => toPointage(r, names));
  },

  async listPlanningProduction(du, au, email) {
    const cle = `${du}|${au}|${email?.toLowerCase() ?? ""}`;
    const enCache = planningsProduction.get(cle);
    if (enCache && Date.now() - enCache.at < CACHE_PLANNING_MS) return enCache.data;
    const [salaries, pointages, contrats] = await Promise.all([
      selectAll(RH(), T.salaries, {
        filterByFormula: `AND({Statut}="Actif", OR(TRIM({Service}&"")="Production", TRIM({Service}&"")="Logistique"))`,
        fields: Object.values(PS),
        parIdDeChamp: true,
      }),
      selectAll(RH(), T.pointeuse, {
        // Avec un e-mail : uniquement les journées de cette personne (même filtre que « Mon planning »)
        filterByFormula: `AND(NOT(IS_BEFORE({Date}, ${str(du)})), NOT(IS_AFTER({Date}, ${str(au)}))${email ? `, ${emailFormula("E-mail", email)}` : ""})`,
        fields: Object.values(PP),
        parIdDeChamp: true,
      }),
      selectAll(RH(), T.contrat, { fields: Object.values(PC), parIdDeChamp: true }),
    ]);

    // Heures hebdomadaires du contrat couvrant la semaine (le plus récent si plusieurs)
    const heuresContrat = new Map<string, number>();
    const debutRetenu = new Map<string, string>();
    for (const c of contrats) {
      const debut = dateOnly(c.fields[PC.debut]);
      const fin = dateOnly(c.fields[PC.fin]);
      if (!debut || debut > au || (fin && fin < du)) continue;
      const heures = Number(text(c.fields[PC.heures]).replace(",", "."));
      if (!Number.isFinite(heures) || heures <= 0) continue;
      for (const id of ids(c.fields[PC.salarie])) {
        const precedent = debutRetenu.get(id);
        if (!precedent || debut > precedent) {
          debutRetenu.set(id, debut);
          heuresContrat.set(id, heures);
        }
      }
    }

    // Journées par salarié(e) puis par date
    const parSalarie = new Map<string, Map<string, JourPlanningProduction>>();
    for (const p of pointages) {
      const salarieId = ids(p.fields[PP.salarie])[0];
      const arrivee = textOrNull(p.fields[PP.arrive]);
      // Le champ Date fait foi ; à défaut, le jour (heure de Paris) de l'arrivée pointée
      const date = dateOnly(p.fields[PP.date]) ?? (arrivee ? new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date(arrivee)) : null);
      if (!salarieId || !date) continue;
      const pause = parseInt(text(p.fields[PP.prevuPause]), 10);
      if (!parSalarie.has(salarieId)) parSalarie.set(salarieId, new Map());
      parSalarie.get(salarieId)!.set(date, {
        date,
        existe: true,
        etiquette: textOrNull(p.fields[PP.etiquette]),
        prevuArrivee: textOrNull(p.fields[PP.prevuArrive]),
        prevuSortie: textOrNull(p.fields[PP.prevuSortie]),
        pausePrevue: Number.isFinite(pause) && pause > 0 ? pause : 0,
        activite: textOrNull(p.fields[PP.activite]),
        arrivee,
        sortie: textOrNull(p.fields[PP.sortie]),
        commentaire: text(p.fields[PP.commentaire]),
      });
    }

    const semaine = joursDeLaPeriode(du, au);
    const data = salaries
      .map((s, index) => ({ s, index, ordre: num(s.fields[PS.ordre]) }))
      // Tri par « Ordre planning » (vides à la fin, dans l'ordre d'origine)
      .sort((a, b) => {
        if (a.ordre == null && b.ordre == null) return a.index - b.index;
        if (a.ordre == null) return 1;
        if (b.ordre == null) return -1;
        return a.ordre - b.ordre || a.index - b.index;
      })
      .map(({ s }): LignePlanningProduction => {
        const f = s.fields;
        // Même règle que la page « Heures majorées » : compteur Cadre pour les responsables
        const responsable = text(f[PS.poste]).toLowerCase().includes("responsable");
        const jours = parSalarie.get(s.id);
        return {
          id: s.id,
          prenom: text(f[PS.prenom]),
          nom: text(f[PS.nom]),
          service: textOrNull(f[PS.service]),
          photoUrl: firstImage(f[PS.photo]),
          contratHeures: heuresContrat.get(s.id) ?? null,
          majore: num(f[responsable ? PS.majoreCadre : PS.majore]),
          moi: false,
          jours: semaine.map(
            (date): JourPlanningProduction =>
              jours?.get(date) ?? { date, existe: false, etiquette: null, prevuArrivee: null, prevuSortie: null, pausePrevue: 0, activite: null, arrivee: null, sortie: null, commentaire: "" },
          ),
        };
      });
    if (planningsProduction.size > 200) planningsProduction.clear();
    planningsProduction.set(cle, { at: Date.now(), data });
    return data;
  },

  async getPointage(id) {
    const r = await find(RH(), T.pointeuse, id).catch(() => null);
    if (!r) return null;
    return { ...toPointage(r, await employeeNames()), emails: emailsOf(r.fields["E-mail"]) };
  },

  async setArrivee(id, iso) {
    pointagesDuJour.clear();
    return toPointage(await update(RH(), T.pointeuse, id, { "Arrivé": iso }), await employeeNames());
  },
  async setSortie(id, iso) {
    pointagesDuJour.clear();
    return toPointage(await update(RH(), T.pointeuse, id, { Sortie: iso }), await employeeNames());
  },
  async setPause(id, pause, commentaire) {
    pointagesDuJour.clear();
    const r = await update(RH(), T.pointeuse, id, { Pause: pause, "Commentaire salarié(e)": commentaire });
    return toPointage(r, await employeeNames());
  },

  async listMyRecaps(email) {
    const records = await selectAll(RH(), T.recap, {
      // Comme Softr : les 8 dernières semaines dont le 1er jour est passé
      // (la base contient des semaines pré-générées jusqu'en 2029).
      filterByFormula: `AND(${emailFormula("E-mail", email)}, {Date 1er jour de la semaine}, IS_BEFORE({Date 1er jour de la semaine}, TODAY()))`,
      sort: [{ field: "Date 1er jour de la semaine", direction: "desc" }],
      maxRecords: 8,
    });
    return records.filter((r) => emailsOf(r.fields["E-mail"]).includes(email.toLowerCase())).map(toRecap);
  },

  async listMyRecapsForWeek(email, semaine) {
    const records = await selectAll(RH(), T.recap, {
      filterByFormula: `AND(${emailFormula("E-mail", email)}, {Semaine} = ${str(semaine)})`,
      maxRecords: 20,
    });
    return records.filter((r) => emailsOf(r.fields["E-mail"]).includes(email.toLowerCase())).map(toRecap);
  },

  async listMyConges(email) {
    const records = await selectAll(RH(), T.conges, {
      filterByFormula: emailFormula("E-mail salarié(e)s", email),
      sort: [{ field: "Date de début", direction: "desc" }],
    });
    return records
      .filter((r) => emailsOf(r.fields["E-mail salarié(e)s"]).includes(email.toLowerCase()))
      .map(toConge);
  },

  async createConge(employeeId, d) {
    const fields: Record<string, unknown> = {
      "Date de début": d.dateDebut,
      "Date de fin": d.dateFin,
      "Salarié(e)s": [employeeId],
      "Nature des congés": d.nature,
      "Statut responsable": "En attente",
    };
    if (d.commentaire) fields["Commentaire"] = d.commentaire;
    if (d.nombreJours != null) fields["Nombre de jours posé"] = d.nombreJours;
    return toConge(await create(RH(), T.conges, fields));
  },

  async listMyContrats(employeeId) {
    const emp = await find(RH(), T.salaries, employeeId).catch(() => null);
    const ids = emp && Array.isArray(emp.fields["Contrat"]) ? (emp.fields["Contrat"] as string[]) : [];
    if (!ids.length) return [];
    const records = await selectAll(RH(), T.contrat, {
      filterByFormula: `OR(${ids.map((id) => `RECORD_ID()=${str(id)}`).join(",")})`,
      sort: [{ field: "Date d'embauche", direction: "desc" }],
    });
    const jours: [string, string][] = [
      ["Lundi Arrivé", "Lundi départ"],
      ["Mardi arrivé", "Mardi départ"],
      ["Mercredi arrivé", "mercredi départ"],
      ["Jeudi arrivé", "Jeudi départ"],
      ["Vendredi arrivé", "Vendredi départ"],
      ["Samedi arrivé", "Samedi départ"],
      ["Dimanche arrivé", "Dimanche départ"],
    ];
    return records.map((r): Contrat => ({
      id: r.id,
      reference: text(r.fields["Référence contrat"]) || "Contrat",
      type: textOrNull(r.fields["Type de contrat"]),
      statut: textOrNull(r.fields["Statut du contrat"]),
      tempsHebdo: textOrNull(r.fields["Temps de travaille hebdomadaire"]),
      dateEmbauche: dateOnly(r.fields["Date d'embauche"]),
      dateSortie: dateOnly(r.fields["Date de sortie"]),
      horaires: jours.map(([a, d]) => ({ arrivee: num(r.fields[a]), depart: num(r.fields[d]) })),
    }));
  },

  async listCommunications() {
    const records = await selectAll(COM(), T.communications, {
      sort: [{ field: "Date de publication", direction: "desc" }],
    });
    return records.map((r): Communication => ({
      id: r.id,
      nom: text(r.fields["Nom"]) || "Sans titre",
      type: textOrNull(r.fields["Type"]),
      datePublication: dateOnly(r.fields["Date de publication"]),
      resume: text(r.fields["Résumé TOP 15"]),
      message: text(r.fields["Message"]),
      pieces: attachments(r.fields["PJ"]).map(({ url, filename, size }) => ({ url, filename, size })),
    }));
  },

  async listArticles() {
    const records = await selectAll(STOCK(), T.stock, { sort: [{ field: "Nom", direction: "asc" }] });
    return records.map((r): ArticleStock => ({
      id: r.id,
      nom: text(r.fields["Nom"]),
      notes: text(r.fields["Notes"]),
      imageUrl: firstImage(r.fields["Pièces jointes"]),
      stockActuel: num(r.fields["Stock Actuel"]),
      seuilCritique: num(r.fields["Seuil Critique"]),
      statutCommande: textOrNull(r.fields["Statut Commande"]),
    }));
  },

  async listMouvements() {
    const [records, articles] = await Promise.all([
      selectAll(STOCK(), T.mouvement, { sort: [{ field: "Date de création", direction: "desc" }], maxRecords: 200 }),
      selectAll(STOCK(), T.stock, { fields: ["Nom"] }),
    ]);
    const names = new Map(articles.map((a) => [a.id, text(a.fields["Nom"])]));
    return records.map((r) => toMouvement(r, names));
  },

  async createMouvement(m, emailDemandeur) {
    const fields: Record<string, unknown> = { Inventaire: [m.articleId], Statut: m.statut, Nombre: m.nombre };
    if (emailDemandeur) {
      const [demandeur] = await selectAll(STOCK(), T.salariesCom, {
        filterByFormula: `LOWER({E-mail})=${str(emailDemandeur.toLowerCase())}`,
        maxRecords: 1,
        fields: ["E-mail"],
      });
      if (demandeur) fields["Salarié(e)s actif communication"] = [demandeur.id];
    }
    const r = await create(STOCK(), T.mouvement, fields);
    const article = await find(STOCK(), T.stock, m.articleId).catch(() => null);
    return toMouvement(r, new Map(article ? [[article.id, text(article.fields["Nom"])]] : []));
  },

  async listCongeStatusChanges(sinceIso) {
    const records = await selectAll(RH(), T.conges, {
      filterByFormula: `AND(OR({Statut responsable}="Validé",{Statut responsable}="Refusé"), IS_AFTER(LAST_MODIFIED_TIME({Statut responsable}), ${str(sinceIso)}))`,
      fields: ["Statut responsable", "E-mail salarié(e)s", "Date de début", "Date de fin"],
    });
    return records.flatMap((r) =>
      emailsOf(r.fields["E-mail salarié(e)s"]).map((email) => ({
        id: r.id,
        email,
        statut: text(r.fields["Statut responsable"]),
        dateDebut: dateOnly(r.fields["Date de début"]),
        dateFin: dateOnly(r.fields["Date de fin"]),
        changedAt: new Date().toISOString(),
      })),
    );
  },

  async listCommunicationsSince(sinceIso) {
    const records = await selectAll(COM(), T.communications, {
      filterByFormula: `IS_AFTER(CREATED_TIME(), ${str(sinceIso)})`,
    });
    return records.map((r): Communication => ({
      id: r.id,
      nom: text(r.fields["Nom"]) || "Nouvelle communication",
      type: textOrNull(r.fields["Type"]),
      datePublication: dateOnly(r.fields["Date de publication"]),
      resume: text(r.fields["Résumé TOP 15"]),
      message: text(r.fields["Message"]),
      pieces: [],
    }));
  },
};

function toConge(r: AirtableRecord): DemandeConge {
  const f = r.fields;
  return {
    id: r.id,
    dateDebut: dateOnly(f["Date de début"]),
    dateFin: dateOnly(f["Date de fin"]),
    nature: textOrNull(f["Nature des congés"]),
    statut: textOrNull(f["Statut responsable"]),
    commentaire: text(f["Commentaire"]),
    commentaireManager: text(f["Commentaire manager"]),
    nombreJours: num(f["Nombre de jours posé"]),
    dateCreation: textOrNull(f["Date de création"]) ?? r.createdTime,
  };
}

function toMouvement(r: AirtableRecord, articles: Map<string, string>): Mouvement {
  const ids = Array.isArray(r.fields["Inventaire"]) ? (r.fields["Inventaire"] as string[]) : [];
  return {
    id: r.id,
    nom: text(r.fields["Nom du mouvement"]),
    article: ids.map((i) => articles.get(i)).filter(Boolean).join(", ") || null,
    statut: textOrNull(r.fields["Statut"]),
    nombre: num(r.fields["Nombre"]),
    dateCreation: textOrNull(r.fields["Date de création"]) ?? r.createdTime,
  };
}
