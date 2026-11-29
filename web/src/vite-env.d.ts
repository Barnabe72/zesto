/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** « 0 » pour autoriser aussi l'usage dans le navigateur (par défaut : application installée uniquement). */
  readonly VITE_PWA_OBLIGATOIRE?: string;
}
