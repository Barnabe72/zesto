# Contexte pour les agents

ZESTO : portail salarié(e)s de L'atelier du ferment (PWA). Remplace l'app Softr `latelierduferment.softr.app` (id `bf119d34-1e31-478e-baca-e2bf864b55b6`), qui tourne en parallèle tant que la bascule n'est pas faite.

## Stack
- Front : React 19 + Vite + Tailwind 3 (`web/`), routes en français, textes en français.
- API : Express + TypeScript exécuté par `tsx` (`server/`).
- Types partagés : `shared/types.ts` (ne jamais y mettre de nom de champ Airtable).
- Données : Airtable aujourd'hui (`server/data/airtable.ts`), Supabase prévu. Tout passe par `server/data/repository.ts`.

## Connexion
E-mail + mot de passe (`server/auth.ts`, `server/credentials.ts`). Premier accès et oubli : lien par e-mail. Accès accordé si la fiche Salarié(e)s est « Actif » (E-mail ou E-mail 2) ou si l'adresse est un compte tablette.

## Règles
- Commentaires de code en français.
- Le navigateur ne parle jamais à Airtable : la clé reste côté serveur.
- Toute règle d'accès est vérifiée dans `server/routes.ts`, jamais seulement dans le front.
- Dates « du jour » toujours calculées à l'heure de Paris (`server/time.ts`).
- **Reproduction à l'identique de Softr** (design « Nuit et ambre ») : ne rien inventer, s'aligner sur le code des blocs Softr. Ne jamais modifier l'app Softr (lecture seule).
- Charte (`tailwind.config.js`) : barre latérale `nuit` (#1E2340), fond `creme` (#FBF7F0), principal `accent` (ambre #B35A14), police Inter, classe `.carte` (blanc, bordure #ECE3D6, rayon 16 px). Composants communs dans `web/src/components/ui.tsx`.
- Calculs repris de Softr dans `shared/calculs.ts` (semaine WEEKNUM d'Airtable, cumul Cadre si poste « responsable », anniversaires).
- Ne jamais écrire dans Airtable pendant les tests sans l'accord de Barnabé : utiliser `DATA_PROVIDER=mock` ou `LECTURE_SEULE=1`.
- Nouveau champ Airtable : l'ajouter au mapping de `airtable.ts`, au type dans `shared/types.ts` et au jeu `mock.ts`.

## Bases Airtable
- RH `appzds7YSv2oGZiKM` : Salarié(e)s, Pointeuse, Récapitulatif semaine, Demande de congés, Contrat.
- Communication `app5CcPDLZ0u9dC3t` : Communications entreprise.
- Stock `appxfXvrTahNcLa3x` : Stock, Mouvement.

## Rôles (repris des groupes Softr)
- `backOffice` : service ∈ Export, R&D, Production, Fonctions supports, Supply, Qualité, Direction, Logistique, Communication, Marketing.
- `distance` : service Commercial ou « Pointage distance = Oui » → pointe lui-même.
- `tablette1` / `tablette2` : comptes partagés (variables `TABLETTE1_EMAILS` / `TABLETTE2_EMAILS`).
- `direction` : service Direction → envoi de notifications manuelles.

## Vérifier
`npm run typecheck && npm run build`, puis `DATA_PROVIDER=mock npm run dev`. Démo hors-ligne : `npm run build:demo`.
