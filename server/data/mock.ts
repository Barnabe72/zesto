// Jeu de données fictif, en mémoire, pour développer et tester l'interface sans toucher à Airtable.
// Activé avec DATA_PROVIDER=mock. Comptes de test : voir MOCK_ACCOUNTS dans le README.

import type { Repository } from "./repository.js";
import type { DemandeConge, Employee, JourPlanningProduction, LignePlanningProduction, Mouvement, Pointage } from "../../shared/types.js";
import { parisToday } from "../time.js";
import { grouperAnniversaires, moisJourNaissance, weekKey } from "../../shared/calculs.js";

const base = (over: Partial<Employee>): Employee => ({
  id: "",
  prenom: "",
  nom: "",
  email: null,
  email2: null,
  service: null,
  statut: "Actif",
  poste: null,
  anciennete: "🌳",
  pointageDistance: false,
  photoUrl: null,
  dateNaissance: null,
  telephone: "06 00 00 00 00",
  adresse: "12 rue des Tonneaux, 72000 Le Mans",
  responsable: "Claire Martin",
  emailResponsable: "direction@exemple.fr",
  fermerSeul: false,
  prioritaireOuverture: false,
  remplacantOuverture: false,
  securiteStricte: false,
  cumulHeuresMajorees: 4 * 3600 + 30 * 60,
  cumulHeuresMajoreesCadre: null,
  ...over,
});

const today = parisToday();
const md = (offset: number) => {
  const [y, m, d] = today.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + offset));
  return `${String(t.getUTCDate()).padStart(2, "0")}/${String(t.getUTCMonth() + 1).padStart(2, "0")}/1990`;
};

const employees: Employee[] = [
  base({ id: "emp1", prenom: "Léa", nom: "Bernard", email: "lea@exemple.fr", service: "Production", poste: "Agent ", dateNaissance: md(0), prioritaireOuverture: true }),
  base({ id: "emp2", prenom: "Hugo", nom: "Petit", email: "hugo@exemple.fr", service: "Commercial", poste: "Commercial", pointageDistance: true, dateNaissance: md(1) }),
  base({ id: "emp3", prenom: "Inès", nom: "Moreau", email: "ines@exemple.fr", service: "Communication", poste: "Responsable ", fermerSeul: true }),
  base({ id: "emp4", prenom: "Tom", nom: "Garnier", email: "tom@exemple.fr", service: "Logistique", poste: "Agent ", securiteStricte: true }),
  base({ id: "emp5", prenom: "Nora", nom: "Lefèvre", email: "nora@exemple.fr", email2: "nora.perso@exemple.fr", service: "Commercial", poste: "Commercial" }),
  base({ id: "emp6", prenom: "Paul", nom: "Girard", email: "paul@exemple.fr", service: "Production", poste: "Agent " }),
  base({ id: "emp7", prenom: "Sofia", nom: "Marchand", email: "sofia@exemple.fr", service: "Qualité", poste: "Responsable " }),
];

const iso = (h: number, m: number, date = today) => new Date(`${date}T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+01:00`).toISOString();

let n = 0;
function recapFictif(i: number) {
  const [y, m, d] = today.split("-").map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  // vendredi de la semaine WEEKNUM (dimanche -> samedi) contenant aujourd'hui, moins i semaines
  const vendredi = new Date(Date.UTC(y, m - 1, d - dow + 5 - 7 * i)).toISOString().slice(0, 10);
  const ecart = [0, 2.5, -1, 1.25, 0, 3, -0.5, 1, 0][i] * 3600;
  return {
    id: `rc${i}`,
    semaine: weekKey(vendredi),
    premierJour: vendredi,
    tempsTravaille: 35 * 3600 + ecart,
    heuresTheoriques: 35 * 3600,
    compteurHeures: ecart,
    compteurMajore: ecart > 0 ? ecart * 1.25 : ecart,
    heuresNuit: 0,
    majorationParTranche: null,
    commentaire: "",
  };
}

const pointages: (Pointage & { emails: string[] })[] = [];
function addPointage(e: Employee, date: string, over: Partial<Pointage> = {}) {
  pointages.push({
    id: `pt${++n}`,
    salarie: `${e.prenom} ${e.nom}`,
    date,
    arrivee: null,
    sortie: null,
    pause: null,
    service: e.service,
    etiquette: "Journée de travail",
    photoUrl: null,
    commentaireSalarie: "",
    commentaireManager: "",
    validationManager: false,
    emails: [e.email!.toLowerCase()],
    ...over,
  });
}
// Aujourd'hui
addPointage(employees[0], today, { arrivee: iso(8, 2) });
addPointage(employees[1], today);
addPointage(employees[2], today, { arrivee: iso(8, 55), pause: "45" });
addPointage(employees[3], today, { arrivee: iso(7, 58), pause: "30", sortie: iso(15, 50) });
// 5 semaines d'historique pour chaque salarié(e)
for (const e of employees) {
  for (let i = 1; i <= 35; i++) {
    const [y, m, d] = today.split("-").map(Number);
    const day = new Date(Date.UTC(y, m - 1, d - i));
    const dow = day.getUTCDay();
    const date = day.toISOString().slice(0, 10);
    if (dow === 0 || dow === 6) continue;
    const etiquette = i % 17 === 0 ? "CP" : i % 11 === 0 ? "Télétravail" : "Journée de travail";
    addPointage(e, date, {
      etiquette,
      arrivee: etiquette === "CP" ? null : iso(8, (i * 7) % 20, date),
      sortie: etiquette === "CP" ? null : iso(17, (i * 5) % 30, date),
      pause: etiquette === "CP" ? null : "45",
      validationManager: i > 7,
      commentaireManager: i === 3 ? "Merci de penser à badger la pause." : "",
    });
  }
}

const conges: (DemandeConge & { email: string })[] = [
  { id: "cg1", email: "lea@exemple.fr", dateDebut: "2026-12-22", dateFin: "2026-12-31", nature: "Congés payés", statut: "En attente", commentaire: "Fêtes de fin d'année", commentaireManager: "", nombreJours: 6, dateCreation: "2026-11-02T09:00:00Z" },
  { id: "cg2", email: "lea@exemple.fr", dateDebut: "2026-08-03", dateFin: "2026-08-21", nature: "Congés payés", statut: "Validé", commentaire: "", commentaireManager: "Bonnes vacances !", nombreJours: 15, dateCreation: "2026-05-10T09:00:00Z" },
  { id: "cg3", email: "lea@exemple.fr", dateDebut: "2026-06-05", dateFin: "2026-06-05", nature: "RTT", statut: "Refusé", commentaire: "", commentaireManager: "Inventaire ce jour-là.", nombreJours: 1, dateCreation: "2026-05-28T09:00:00Z" },
];

const articles = [
  { id: "art1", nom: "Flyers kombucha A5", notes: "Lot de 500", imageUrl: null, stockActuel: 120, seuilCritique: 200, statutCommande: "A commander" },
  { id: "art2", nom: "Cartes de visite", notes: "Boîte de 250", imageUrl: null, stockActuel: 900, seuilCritique: 250, statutCommande: "OK" },
  { id: "art3", nom: "Kakémono salon", notes: "", imageUrl: null, stockActuel: 2, seuilCritique: 1, statutCommande: "OK" },
  { id: "art4", nom: "Étiquettes dégustation", notes: "Rouleau", imageUrl: null, stockActuel: 0, seuilCritique: 2, statutCommande: "En livraison" },
];
const mouvements: Mouvement[] = [
  { id: "mv1", nom: "Flyers kombucha A5 - A commander", article: "Flyers kombucha A5", statut: "A commander", nombre: 500, dateCreation: "2026-11-10T10:00:00Z" },
  { id: "mv2", nom: "Étiquettes dégustation - En livraison", article: "Étiquettes dégustation", statut: "En livraison", nombre: 4, dateCreation: "2026-11-05T10:00:00Z" },
];

const strip = ({ emails: _e, ...p }: Pointage & { emails: string[] }): Pointage => p;
const between = (d: string, from: string, to: string) => d >= from && d <= to;

// Jeu de test : fiches créées le 1er janvier 2026 ; liens magiques gardés en mémoire
for (const e of employees) e.creeLe ??= "2026-01-01T08:00:00.000Z";
export const liensMagiquesMock = new Map<string, string>();

export const mockRepository: Repository = {
  async ecrireLienMagique(employeeId, lien, envoyer) {
    // Comme l'automatisation Airtable : la case se décoche quelques secondes après l'envoi
    const emp = employees.find((e) => e.id === employeeId);
    if (emp && envoyer) {
      emp.envoiEnAttente = true;
      setTimeout(() => (emp.envoiEnAttente = false), 3000);
    }
    liensMagiquesMock.set(employeeId, lien);
    console.log(`[mock] Lien magic Zesto de ${employeeId}${envoyer ? " (e-mail demandé)" : " (renouvelé)"} : ${lien}`);
  },

  async findEmployeeByEmail(email) {
    const e = email.toLowerCase();
    return employees.find((x) => x.email?.toLowerCase() === e || x.email2?.toLowerCase() === e) ?? null;
  },
  async listActiveEmployees() {
    return employees.filter((e) => e.statut === "Actif");
  },
  async getEmployee(id) {
    return employees.find((e) => e.id === id) ?? null;
  },
  async listBirthdays(day) {
    const personnes = employees
      .filter((e) => e.statut === "Actif" && e.dateNaissance)
      .map((e) => ({ id: e.id, name: `${e.prenom} ${e.nom}`, md: moisJourNaissance(e.dateNaissance!) ?? "" }))
      .filter((p) => p.md);
    return grouperAnniversaires(personnes, day);
  },
  async listPointagesForDay(date) {
    return pointages.filter((p) => p.date === date).map((p) => ({ ...p }));
  },
  async listCongeStatusChanges() {
    return [];
  },
  async listCommunicationsSince() {
    return [];
  },
  async listMyPointagesForDay(email, date) {
    return pointages.filter((p) => p.date === date && p.emails.includes(email.toLowerCase())).map(strip);
  },
  async listMyPointagesBetween(email, from, to) {
    return pointages.filter((p) => between(p.date, from, to) && p.emails.includes(email.toLowerCase())).map(strip);
  },
  async listPlanningProduction(du, au) {
    const nbJours = Math.round((Date.parse(au) - Date.parse(du)) / 86_400_000) + 1;
    // Équipe fictive : les salarié(e)s Production / Logistique du jeu de test + quelques collègues inventés
    const equipe = [
      ...employees.filter((e) => ["Production", "Logistique"].includes((e.service ?? "").trim())).map((e) => ({ id: e.id, prenom: e.prenom, nom: e.nom, service: e.service })),
      { id: "pp1", prenom: "Manon", nom: "Leroy", service: "Production" },
      { id: "pp2", prenom: "Karim", nom: "Benali", service: "Production" },
      { id: "pp3", prenom: "Julie", nom: "Fontaine", service: "Logistique" },
      { id: "pp4", prenom: "Nicolas", nom: "Roux", service: "Production" },
    ];
    const activites = ["Production", "Conditionnement", "Logistique"];
    return equipe.map((e, i): LignePlanningProduction => ({
      id: e.id,
      prenom: e.prenom,
      nom: e.nom,
      service: e.service,
      photoUrl: null,
      contratHeures: i === 2 ? 35 : i === 4 ? 24 : 39,
      majore: (i % 2 === 0 ? 1 : -1) * (3 * 3600 + i * 25 * 60),
      moi: false,
      jours: Array.from({ length: nbJours }, (_, k): JourPlanningProduction => {
        const [y, m, d] = du.split("-").map(Number);
        const jour = new Date(Date.UTC(y, m - 1, d + k));
        const date = jour.toISOString().slice(0, 10);
        const j = (jour.getUTCDay() + 6) % 7; // 0 = lundi
        const vide = { date, existe: j < 6, etiquette: "Journée de travail", prevuArrivee: null, prevuSortie: null, pausePrevue: 0, activite: null, arrivee: null, sortie: null, commentaire: "" };
        if (j >= 5) return vide;
        if ((i + j) % 9 === 4) return { ...vide, etiquette: i % 2 ? "CP" : "RTT" };
        if (i === 4 && j > 2) return vide; // temps partiel : fin de semaine non prévue
        const debut = i === 3 ? 6 : 8;
        return {
          ...vide,
          prevuArrivee: iso(debut, 0, date),
          prevuSortie: iso(debut + 9, 45, date),
          pausePrevue: 60,
          activite: activites[(i + j) % 3],
          arrivee: date < today ? iso(debut, (i * 3 + j) % 10, date) : date === today ? iso(debut, 2, date) : null,
          sortie: date < today ? iso(debut + 9, 40 + ((i + j) % 15), date) : null,
          commentaire: i === 1 && j === 1 ? "Livraison bouteilles à 10h" : i === 0 && j === 3 ? "Nettoyage cuve 4" : "",
        };
      }),
    }));
  },

  async getPointage(id) {
    return pointages.find((p) => p.id === id) ?? null;
  },
  async setArrivee(id, value) {
    const p = pointages.find((x) => x.id === id)!;
    p.arrivee = value;
    return strip(p);
  },
  async setSortie(id, value) {
    const p = pointages.find((x) => x.id === id)!;
    p.sortie = value;
    return strip(p);
  },
  async setPause(id, pause, commentaire) {
    const p = pointages.find((x) => x.id === id)!;
    p.pause = pause;
    p.commentaireSalarie = commentaire;
    return strip(p);
  },
  async listMyRecaps() {
    // Comme Airtable : « Date 1er jour de la semaine » = le vendredi, semaine au format WEEKNUM « 47-2026 »
    return [1, 2, 3, 4, 5, 6, 7, 8].map((i) => recapFictif(i));
  },
  async listMyRecapsForWeek(_email, semaine) {
    const r = recapFictif(0);
    return r.semaine === semaine ? [{ ...r, tempsTravaille: 21 * 3600 + 30 * 60, compteurHeures: null, compteurMajore: null }] : [];
  },
  async listMyConges(email) {
    return conges.filter((c) => c.email === email.toLowerCase()).map(({ email: _e, ...c }) => c);
  },
  async createConge(employeeId, d) {
    const e = employees.find((x) => x.id === employeeId)!;
    const c = {
      id: `cg${conges.length + 1}`,
      email: e.email!.toLowerCase(),
      dateDebut: d.dateDebut,
      dateFin: d.dateFin,
      nature: d.nature,
      statut: "En attente",
      commentaire: d.commentaire ?? "",
      commentaireManager: "",
      nombreJours: d.nombreJours ?? null,
      dateCreation: new Date().toISOString(),
    };
    conges.unshift(c);
    const { email: _e, ...rest } = c;
    return rest;
  },
  async listMyContrats() {
    const h = (a: number, b: number) => ({ arrivee: a * 3600, depart: b * 3600 });
    return [
      {
        id: "ct1",
        reference: "CDI - 2024",
        type: "CDI",
        statut: "Actif ",
        tempsHebdo: "35",
        dateEmbauche: "2024-03-01",
        dateSortie: null,
        horaires: [h(8, 15.75), h(8, 15.75), h(8, 15.75), h(8, 15.75), h(8, 15.75), { arrivee: null, depart: null }, { arrivee: null, depart: null }],
      },
    ];
  },
  async listCommunications() {
    return [
      { id: "cm1", nom: "TOP 15 – Novembre", type: "TOP 15", datePublication: "2026-11-03", resume: "Lancement de la gamme d'hiver, point sécurité en production et planning des salons.", message: "", pieces: [{ url: "#", filename: "TOP15-novembre.pdf" }] },
      { id: "cm2", nom: "Note RH – Jours fériés", type: "Note RH", datePublication: "2026-10-20", resume: "Rappel des règles de pose pour les ponts de fin d'année.", message: "", pieces: [] },
      { id: "cm3", nom: "Newsletter octobre", type: "Newsletter", datePublication: "2026-10-01", resume: "Retour sur la fête des vendanges et nouveaux arrivants.", message: "", pieces: [] },
    ];
  },
  async listArticles() {
    return articles;
  },
  async listMouvements() {
    return mouvements;
  },
  async createMouvement(m) {
    const a = articles.find((x) => x.id === m.articleId);
    const mv: Mouvement = { id: `mv${mouvements.length + 1}`, nom: `${a?.nom ?? ""} - ${m.statut}`, article: a?.nom ?? null, statut: m.statut, nombre: m.nombre, dateCreation: new Date().toISOString() };
    mouvements.unshift(mv);
    return mv;
  },
};
