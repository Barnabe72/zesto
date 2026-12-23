// Contrat d'accès aux données. Le front et les routes ne connaissent que cette interface.
// Aujourd'hui : implémentation Airtable (./airtable.ts) et jeu de test (./mock.ts).
// Demain : écrire ./supabase.ts qui implémente la même interface, puis DATA_PROVIDER=supabase.

import type {
  Anniversaires,
  ArticleStock,
  Communication,
  Contrat,
  DemandeConge,
  Employee,
  LignePlanningProduction,
  Mouvement,
  NouveauMouvement,
  NouvelleDemandeConge,
  Pointage,
  RecapSemaine,
} from "../../shared/types.js";

export interface Repository {
  // Salarié(e)s
  findEmployeeByEmail(email: string): Promise<Employee | null>;
  getEmployee(id: string): Promise<Employee | null>;
  /** Salarié(e)s au statut « Actif » (page « Comptes » des administrateurs). */
  /** `frais` : relit les fiches sans passer par le cache. */
  listActiveEmployees(frais?: boolean): Promise<Employee[]>;
  /**
   * Écrit le lien magique dans la fiche. `envoyer` : coche aussi « Envoyé l'invitation », l'automatisation Airtable
   * envoie l'e-mail puis décoche la case ; sans `envoyer`, simple remplacement (renouvellement silencieux du lien).
   */
  ecrireLienMagique(employeeId: string, lien: string, envoyer: boolean): Promise<void>;
  listBirthdays(today: string): Promise<Anniversaires>;

  // Pointeuse (les e-mails servent aux contrôles d'accès et aux notifications, jamais envoyés au front)
  listPointagesForDay(date: string): Promise<PointageInterne[]>;
  listMyPointagesForDay(email: string, date: string): Promise<Pointage[]>;
  listMyPointagesBetween(email: string, from: string, to: string): Promise<Pointage[]>;
  getPointage(id: string): Promise<PointageInterne | null>;
  setArrivee(id: string, iso: string): Promise<Pointage>;
  setSortie(id: string, iso: string): Promise<Pointage>;
  setPause(id: string, pause: string, commentaire: string): Promise<Pointage>;

  /**
   * Planning de production d'une période (du -> au inclus) : salarié(e)s actifs des services Production et
   * Logistique, dans l'ordre du planning, une journée par date. Avec `email`, seules les journées de cette personne
   * sont lues. La route ne garde de toute façon que la ligne de la personne connectée.
   */
  listPlanningProduction(du: string, au: string, email?: string): Promise<LignePlanningProduction[]>;

  // Récapitulatif semaine
  /** Semaines déjà commencées, de la plus récente à la plus ancienne. */
  listMyRecaps(email: string): Promise<RecapSemaine[]>;
  /** Lignes d'une semaine donnée (« 48-2026 », champ Semaine). */
  listMyRecapsForWeek(email: string, semaine: string): Promise<RecapSemaine[]>;

  // Congés
  listMyConges(email: string): Promise<DemandeConge[]>;
  createConge(employeeId: string, demande: NouvelleDemandeConge): Promise<DemandeConge>;

  // Contrats
  listMyContrats(employeeId: string): Promise<Contrat[]>;

  // Communication interne
  listCommunications(): Promise<Communication[]>;

  // Commande communication (base Stock)
  listArticles(): Promise<ArticleStock[]>;
  listMouvements(): Promise<Mouvement[]>;
  createMouvement(m: NouveauMouvement, emailDemandeur?: string): Promise<Mouvement>;

  // Notifications : changements à surveiller depuis une date (ISO)
  listCongeStatusChanges(sinceIso: string): Promise<CongeStatusChange[]>;
  listCommunicationsSince(sinceIso: string): Promise<Communication[]>;
}

export type PointageInterne = Pointage & { emails: string[] };

export interface CongeStatusChange {
  id: string;
  email: string;
  statut: string;
  dateDebut: string | null;
  dateFin: string | null;
  changedAt: string;
}
