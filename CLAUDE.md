# Contexte pour les agents

ZESTO : portail salarié(e)s de L'atelier du ferment (PWA). **Reproduction à l'identique** de l'app Softr `latelierduferment.softr.app` (id `bf119d34-1e31-478e-baca-e2bf864b55b6`), qui tourne en parallèle tant que la bascule n'est pas faite. Dépôt : `Barnabe72/zesto`.

## Stack
- Front : React + Vite + Tailwind 3 (`web/`), routes en français, textes en français.
- API : Express + TypeScript exécuté par `tsx` (`server/`).
- Types partagés : `shared/types.ts` (ne jamais y mettre de nom de champ Airtable). Calculs repris de Softr : `shared/calculs.ts`.
- Données : Airtable aujourd'hui (`server/data/airtable.ts`), Supabase prévu. Tout passe par `server/data/repository.ts`.
- Jeu de test : `DATA_PROVIDER=mock` (`server/data/mock.ts`). Démo publique : `npm run build:demo` (API simulée dans le navigateur).
- Vraies données sans risque : `LECTURE_SEULE=1` (toute écriture Airtable est refusée).
- Déploiement : Infomaniak Hébergement Web + Node.js (`docs/deploiement-infomaniak.md`, `npm run configurer`) ; alternative VPS : Docker + Caddy, `installer.sh`.
- Production : serveur compilé (`npm run build` → `build/`, lancé par `npm start` = `node build/server/index.js`). Contrôle : `/api/sante`.

## Connexion
E-mail + mot de passe (`server/auth.ts`, `server/credentials.ts`, empreintes scrypt dans `data/credentials.json`). Lien magique « Choisir mon mot de passe » (usage unique, y compris après redémarrage). Pas de « mot de passe oublié » en libre-service : l'écran de connexion renvoie vers l'administrateur (page Comptes : nouveau lien ou mot de passe provisoire). Transmission (`transmettreLien`, `server/auth.ts`) : par e-mail si SMTP configuré (30 jours), sinon écrit dans le champ Salarié(e)s « Lien magic Zesto » et envoyé par l'automatisation Airtable Gmail. Mode Airtable (`server/invitations.ts`, toutes les 5 min de 6 h à 21 h) : chaque fiche « Actif » avec un e-mail (tablettes comprises, mot de passe déjà choisi ou non : le lien sert alors à le réinitialiser) a son lien, changé chaque jour sans relancer l'automatisation (valable 24 h) et réécrit après un changement de mot de passe ; la page Comptes (« Inviter », « Relancer », envoi groupé) écrit un nouveau lien et coche « Envoyé l'invitation » : l'automatisation Airtable envoie l'e-mail (Gmail) puis décoche la case. Notifications obligatoires (`web/src/components/NotificationsObligatoires.tsx`) : dans l'app installée, un(e) salarié(e) est bloqué(e) tant que les notifications ne sont pas autorisées sur l'appareil (pas les tablettes ni l'admin ; `VITE_NOTIFS_OBLIGATOIRES=0` pour couper). Accès accordé si la fiche Salarié(e)s est « Actif » (E-mail ou E-mail 2) ou si l'adresse est un compte tablette. Un changement de mot de passe déconnecte les autres appareils.

## Règles
- Reproduire Softr à l'identique (design « Nuit et ambre ») : s'aligner sur le code des blocs Softr, ne rien inventer. Ne jamais modifier l'app Softr (lecture seule).
- Commentaires de code en français.
- Le navigateur ne parle jamais à Airtable : la clé reste côté serveur.
- Toute règle d'accès est vérifiée dans `server/routes.ts`, jamais seulement dans le front.
- Dates « du jour » toujours calculées à l'heure de Paris (`server/time.ts`).
- Charte (`tailwind.config.js`) : barre latérale `nuit` (#1E2340), fond `creme` (#FBF7F0), principal `accent` (ambre #B35A14), police Inter, classe `.carte` (blanc, bordure #ECE3D6, rayon 16 px). Composants communs dans `web/src/components/ui.tsx`. Logo officiel : `web/public/brand/`, icônes régénérées par `node scripts/icons.mjs`.
- Nouveau champ Airtable : l'ajouter au mapping de `airtable.ts`, au type dans `shared/types.ts`, au jeu `mock.ts` et au contrôle `scripts/check-airtable.ts`.
- Ne jamais écrire dans Airtable pendant un test sans accord explicite.

## Bases Airtable
- RH `appzds7YSv2oGZiKM` : Salarié(e)s, Pointeuse, Récapitulatif semaine, Demande de congés, Contrat.
  - Attention : « Récapitulatif semaine » contient des semaines pré-générées jusqu'en 2029 (à −35h) → toujours filtrer sur les semaines déjà commencées. « Date 1er jour de la semaine » est le vendredi ; « Semaine » est au format WEEKNUM « 48-2026 ».
- Communication `app5CcPDLZ0u9dC3t` : Communications entreprise (« Résumé TOP 15 » est un champ IA : valeur dans `.value`).
- Stock `appxfXvrTahNcLa3x` : Stock, Mouvement, Salarié(e)s actif communication (lien du demandeur sur un Mouvement).

## Rôles (repris des groupes Softr)
- `backOffice` : service ∈ Export, R&D, Production, Fonctions supports, Supply, Qualité, Direction, Logistique, Communication, Marketing.
- `distance` : service Commercial ou « Pointage distance = Oui » → pointe lui-même depuis la page Pointage.
- `tablette1` / `tablette2` : pointeuses partagées dans l'entreprise. Connexion avec l'identifiant `tablette1` / `tablette2` (sans e-mail, comme `admin` ; mot de passe défini depuis la page Comptes). Les anciennes adresses des fiches « Tablette 1 » admin@latelierduferment.com et « Tablette 2 » b.romagne@gmail.com (et `TABLETTE1_EMAILS` / `TABLETTE2_EMAILS`) restent des comptes tablette, mais n'apparaissent dans Comptes que si elles ont encore un mot de passe. Un compte tablette ne voit que l'Accueil.
- Pages Pointage, Planning, Mes congés, Communication, Informations : groupes Back-office et Distance uniquement (comme Softr).
- `direction` : service Direction → envoi de notifications manuelles.

## Vérifier
`npm test` (calculs), `npm run typecheck && npm run build`, puis `DATA_PROVIDER=mock npm run dev`. Connexion Airtable : `npm run check:airtable` (lecture seule).
