import { config } from "../config.js";
import type { Repository } from "./repository.js";
import { airtableRepository } from "./airtable.js";
import { mockRepository } from "./mock.js";

// Point unique de choix de la source de données.
// Pour Supabase : ajouter `supabase: supabaseRepository` et DATA_PROVIDER=supabase.
const providers: Record<string, Repository> = {
  airtable: airtableRepository,
  mock: mockRepository,
};

export const repo: Repository = providers[config.provider] ?? mockRepository;
