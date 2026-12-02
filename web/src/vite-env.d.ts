/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** « 0 » pour autoriser aussi l'usage dans le navigateur (par défaut : application installée uniquement). */
  readonly VITE_PWA_OBLIGATOIRE?: string;
  /** « 0 » pour ne pas imposer les notifications ; « 1 » pour les imposer aussi en développement (tests). */
  readonly VITE_NOTIFS_OBLIGATOIRES?: string;
}
