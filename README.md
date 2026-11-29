# ZESTO – portail salarié(e)s de L'atelier du ferment

Réplique autonome de l'app Softr `latelierduferment.softr.app`, installable en PWA avec notifications push.
Les données restent dans Airtable (lues et écrites par le serveur via l'API) ; la couche d'accès est prévue pour basculer sur Supabase.

## Démarrer en local (données de test)

```bash
npm install
cp .env.example .env        # laisser DATA_PROVIDER=mock pour commencer
npm run dev                 # front : http://localhost:5173 · API : http://localhost:3000
```

En mode `mock`, cliquer sur « Première connexion ou mot de passe oublié ? » affiche directement le lien pour choisir un mot de passe. Comptes de test :

| E-mail | Profil |
|---|---|
| `lea@exemple.fr` | Production (back-office) |
| `hugo@exemple.fr` | Commercial → pointe lui-même (« distance ») |
| `ines@exemple.fr` | Communication |
| `b.romagne@gmail.com` | Tablette 2 (pointeuse partagée) |

## Travailler sur son ordinateur portable

1. Installer [Node.js 22 LTS](https://nodejs.org), [Git](https://git-scm.com) et [VS Code](https://code.visualstudio.com) (avec l'extension Claude Code pour corriger avec Claude).
2. Récupérer le code : `git clone https://github.com/Barnabe72/zesto.git` puis `cd zesto && npm install`.
3. Créer le fichier `.env` à partir de `.env.example` :
   - pour développer sans risque : `DATA_PROVIDER=mock` (données fictives) ;
   - pour comparer avec Softr sur les vraies données : `DATA_PROVIDER=airtable`, `AIRTABLE_TOKEN=…` et **`LECTURE_SEULE=1`** (les boutons Pointer, Envoyer la demande… répondent « Mode lecture seule » et rien n'est écrit dans Airtable).
4. `npm run dev` puis ouvrir http://localhost:5173 — ou, sous Windows, **double-cliquer sur `lancer.bat`** (il installe tout au premier lancement, crée un `.env` avec les données fictives et ouvre le navigateur). Pour les vraies données en lecture seule : **`lancer-vraies-donnees.bat`** (demande le jeton Airtable au premier lancement, vérifie la connexion puis démarre).
5. Après une correction : `git add -A && git commit -m "…" && git push`. Avant de reprendre : `git pull`.

Le fichier `.env` (jeton Airtable) reste sur l'ordinateur : il n'est jamais envoyé sur GitHub.

En mode Airtable sans SMTP, le lien pour choisir son mot de passe s'affiche dans le terminal où tourne `npm run dev`.

## Brancher Airtable

1. Créer un jeton personnel Airtable avec les scopes `data.records:read` et `data.records:write`, et l'accès aux 3 bases :
   RH `appzds7YSv2oGZiKM`, Communication `app5CcPDLZ0u9dC3t`, Stock `appxfXvrTahNcLa3x`.
2. Dans `.env` : `DATA_PROVIDER=airtable`, `AIRTABLE_TOKEN=…`.
3. Vérifier la connexion : `npm run check:airtable` (contrôle chaque base, table, champ et formule de filtre, sans rien écrire).
4. Renseigner le SMTP, indispensable pour les liens de création et de réinitialisation de mot de passe (sans SMTP, ils s'affichent seulement dans les logs du serveur).

## Mise en production

```bash
npx web-push generate-vapid-keys      # une seule fois, reporter les clés dans .env
openssl rand -hex 32                  # SESSION_SECRET
npm run build && npm start            # ou : docker build -t portail . && docker run --env-file .env -v portail-data:/app/data -p 3000:3000 portail
```

- HTTPS obligatoire (service worker et push ne fonctionnent qu'en HTTPS) : placer derrière Caddy/Nginx.
- Sauvegarder le dossier `data/` (abonnements push).
- Ne jamais régénérer les clés VAPID après la mise en service : tous les abonnements seraient perdus.

## Ce qui a été repris de Softr

| Page | Contenu | Visibilité |
|---|---|---|
| Accueil | Anniversaires du jour et du lendemain · pointeuse partagée · accès rapides | Pointeuse : comptes tablettes · Accès rapides : back-office et distance |
| Pointage | Mon pointage du jour · total heures majorées · ma semaine · récapitulatifs | Mon pointage : groupe « distance » (Commercial ou « Pointage distance = Oui ») |
| Mon planning | Calendrier mensuel des journées (table Pointeuse) | Salarié(e)s |
| Mes congés | Formulaire de demande + suivi | Salarié(e)s |
| Mon matériel | Page vide (comme dans Softr) | Salarié(e)s |
| Informations | Profil, responsable, autorisations, compteurs, contrats et horaires | Salarié(e)s |
| Communication interne | Publications groupées par mois, pièces jointes | Tous |
| Commande communication | Stock, demande de mouvement, liste des mouvements | Tous |

Règles de pointage (contrôlées côté serveur) : uniquement le pointage du jour (heure de Paris), arrivée → pause → sortie, heure posée par le serveur, une tablette ne voit que les services qui lui sont attribués.

## Différences assumées

- **Connexion** : e-mail + mot de passe. Les mots de passe Softr ne sont pas récupérables : au premier accès, chaque salarié clique sur « Première connexion ou mot de passe oublié ? », reçoit un lien (30 min, usage unique) et choisit son mot de passe (8 caractères minimum, une lettre et un chiffre). Le changement de mot de passe se fait dans « Mon compte » et déconnecte les autres appareils. Empreintes scrypt stockées dans `data/credentials.json` (à sauvegarder avec le reste du dossier `data/`).
- **Signature** du formulaire de congés : non reprise (pièce jointe), à ajouter si nécessaire.
- **Accès** : toutes les pages demandent d'être connecté (Commande communication était publique dans Softr).

## Notifications push

- Rappel d'arrivée (`RAPPEL_ARRIVEE`) si la journée de travail n'est pas badgée, rappel de sortie (`RAPPEL_SORTIE`).
- Demande de congés passée à « Validé » ou « Refusé ».
- Nouvelle communication interne.
- Envoi manuel à toute l'équipe depuis « Mon compte » (service Direction).

Sur iPhone : iOS 16.4 minimum, et l'app doit être ajoutée à l'écran d'accueil avant d'activer les notifications.

## Logo et icônes

Le logo officiel (`web/public/brand/logo-512.png`) et la typographie (`web/public/brand/typo.webp`) viennent de latelierduferment.com. Après un changement de logo, régénérer les icônes de l'app : `node scripts/icons.mjs`.

## Passage à Supabase

Toutes les routes passent par l'interface `server/data/repository.ts`. Pour migrer : écrire `server/data/supabase.ts` qui l'implémente, l'ajouter dans `server/data/index.ts`, puis `DATA_PROVIDER=supabase`. Le front ne change pas. Prévoir aussi une table pour les abonnements push (aujourd'hui `data/push-subscriptions.json`) et, si souhaité, Supabase Auth à la place de `server/auth.ts`.
