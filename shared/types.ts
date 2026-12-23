// Types métier partagés entre le front et l'API.
// Ils ne dépendent pas d'Airtable : la future implémentation Supabase renverra les mêmes objets.

export type Role = "backOffice" | "distance" | "tablette1" | "tablette2" | "direction" | "admin";

export interface SessionUser {
  email: string;
  employeeId: string | null; // null pour les comptes tablettes qui ne sont pas des salarié(e)s
  nom: string;
  prenom: string;
  service: string | null;
  roles: Role[];
}

export interface Employee {
  id: string;
  prenom: string;
  nom: string;
  email: string | null;
  email2: string | null;
  service: string | null;
  statut: string | null;
  poste: string | null;
  anciennete: string | null;
  pointageDistance: boolean;
  photoUrl: string | null;
  dateNaissance: string | null;
  telephone: string | null;
  adresse: string | null;
  responsable: string | null;
  emailResponsable: string | null;
  fermerSeul: boolean;
  prioritaireOuverture: boolean;
  remplacantOuverture: boolean;
  securiteStricte: boolean;
  envoiEnAttente?: boolean; // case « Envoyé l'invitation » cochée : l'automatisation Airtable n'a pas encore envoyé l'e-mail
  creeLe?: string | null; // ISO, création de la fiche (sert au lien magique automatique)
  cumulHeuresMajorees: number | null; // en secondes
  cumulHeuresMajoreesCadre: number | null; // en secondes
}

export interface Birthday {
  id: string;
  name: string;
}

export interface Anniversaires {
  today: Birthday[];
  tomorrow: Birthday[];
  /** Prochain anniversaire (seulement s'il n'y en a ni aujourd'hui ni demain). */
  prochain: { date: string; noms: string[] } | null;
}

/** Heures de la semaine en cours et cumul des heures majorées (tableau de bord et page Pointage). */
export interface Heures {
  semaine: string; // numéro de semaine façon WEEKNUM() d'Airtable
  objectif: number | null; // secondes prévues
  effectue: number | null; // secondes travaillées
  cumul: number | null; // secondes, cumul Cadre si le poste contient « responsable »
  comptee: { numero: string; annee: number; du: string; au: string };
}

export interface Pointage {
  id: string;
  salarie: string; // nom affiché
  date: string; // AAAA-MM-JJ
  arrivee: string | null; // ISO
  sortie: string | null; // ISO
  pause: string | null; // minutes, "0" à "160"
  service: string | null;
  etiquette: string | null;
  photoUrl: string | null;
  commentaireSalarie: string;
  commentaireManager: string;
  validationManager: boolean;
  tempsTravaille?: number | null; // secondes (« Temps travaillé (h:mm) » d'Airtable)
}

export interface RecapSemaine {
  id: string;
  semaine: string;
  premierJour: string | null;
  tempsTravaille: number | null; // secondes
  heuresTheoriques: number | null; // secondes
  compteurHeures: number | null; // secondes
  compteurMajore: number | null; // secondes
  heuresNuit: number | null; // secondes
  majorationParTranche: string | null;
  commentaire: string;
}

export const NATURES_CONGES = [
  "Congés payés",
  "RTT",
  "Récupération",
  "Congés sans solde",
  "Congés exceptionnelle ",
] as const;

export interface DemandeConge {
  id: string;
  dateDebut: string | null;
  dateFin: string | null;
  nature: string | null;
  statut: string | null; // Validé / En attente / Refusé
  commentaire: string;
  commentaireManager: string;
  nombreJours: number | null;
  dateCreation: string | null;
}

export interface NouvelleDemandeConge {
  dateDebut: string;
  dateFin: string;
  nature: string;
  commentaire?: string;
  nombreJours?: number;
}

export interface Contrat {
  id: string;
  reference: string;
  type: string | null;
  statut: string | null;
  tempsHebdo: string | null;
  dateEmbauche: string | null;
  dateSortie: string | null;
  // Horaires contractuels par jour (secondes depuis minuit), lundi -> dimanche
  horaires: { arrivee: number | null; depart: number | null }[];
}

export interface Communication {
  id: string;
  nom: string;
  type: string | null;
  datePublication: string | null;
  resume: string;
  message: string;
  pieces: { url: string; filename: string; size?: number | null }[];
}

export interface ArticleStock {
  id: string;
  nom: string;
  notes: string;
  imageUrl: string | null;
  stockActuel: number | null;
  seuilCritique: number | null;
  statutCommande: string | null;
}

export const STATUTS_MOUVEMENT = ["A commander", "En livraison", "Entré", "Sortie"] as const;

export interface Mouvement {
  id: string;
  nom: string;
  article: string | null;
  statut: string | null;
  nombre: number | null;
  dateCreation: string | null;
}

export interface NouveauMouvement {
  articleId: string;
  nombre: number;
  statut: string;
}

/** Une journée du planning de production (table Pointeuse : prévu + pointé). */
export interface JourPlanningProduction {
  date: string; // AAAA-MM-JJ
  existe: boolean; // une ligne existe pour ce jour
  etiquette: string | null;
  prevuArrivee: string | null; // ISO
  prevuSortie: string | null; // ISO
  pausePrevue: number; // minutes, déduites du temps prévu
  activite: string | null; // Production, Conditionnement, Logistique
  arrivee: string | null; // ISO, pointé
  sortie: string | null; // ISO, pointé
  commentaire: string;
}

/** Une ligne (un·e salarié·e) du planning de production. */
export interface LignePlanningProduction {
  id: string;
  prenom: string;
  nom: string;
  service: string | null;
  photoUrl: string | null;
  contratHeures: number | null; // heures hebdomadaires du contrat couvrant la semaine
  majore: number | null; // secondes
  moi: boolean;
  jours: JourPlanningProduction[]; // une journée par date de la période demandée
}

export interface PlanningProduction {
  du: string; // premier jour de la période
  au: string; // dernier jour
  lignes: LignePlanningProduction[]; // uniquement la ligne de la personne connectée (0 ou 1)
}

/** Services qui figurent dans le planning de production (et qui y ont accès). */
export const SERVICES_PLANNING_PRODUCTION = ["production", "logistique"];

export const PAUSE_OPTIONS = ["0", ...Array.from({ length: 30 }, (_, i) => String(15 + i * 5))];

/** Ligne de la page « Comptes » (administrateurs). */
export interface CompteAdmin {
  email: string;
  ficheId: string | null; // fiche Salarié(e)s : une personne peut avoir deux adresses, donc deux comptes
  principal: boolean; // adresse « E-mail » de la fiche, celle qui reçoit les invitations
  prenom: string;
  nom: string;
  service: string | null;
  type: "salarie" | "tablette" | "admin";
  roles: Role[];
  motDePasseLe: string | null; // ISO, date de création / dernier changement ; null = pas de mot de passe
  derniereConnexion: string | null; // ISO
  invitationLe: string | null; // ISO, dernière invitation / lien magique écrit (seulement tant qu'il n'y a pas de mot de passe)
  envoiLe: string | null; // ISO, dernier e-mail d'invitation demandé depuis ZESTO
  envoiEnAttente: boolean; // e-mail demandé mais pas encore parti (automatisation Airtable)
  vuLe: string | null; // ISO, dernière utilisation de ZESTO (à une heure près)
  notifications: boolean; // au moins un appareil abonné aux notifications
  lienErreur?: string | null; // dernière erreur d'écriture du lien magique dans Airtable
}
