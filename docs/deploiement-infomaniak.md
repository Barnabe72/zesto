# Mettre ZESTO en ligne chez Infomaniak (Hébergement Web + Node.js)

Hébergement : `4s52ru.ftp.infomaniak.com`, utilisateur `4s52ru_bromagne`. Adresse : https://zesto.latelierduferment.com (en ligne depuis le 2 déc. 2026, certificat Let's Encrypt renouvelé automatiquement).

## 1. Créer le site Node.js (Manager Infomaniak)
1. Manager → Hébergement Web → l'hébergement → **Ajouter** → **Projet avec technologies avancées** → **Node.js**.
2. Domaine : `zesto.latelierduferment.com`.
3. Laisser les réglages par défaut ; on remplit les commandes à l'étape 4.

## DNS (zone chez Shopify)
Le domaine `latelierduferment.com` est géré chez Shopify (Paramètres → Domaines → Paramètres DNS).
- Enregistrement **A** : Nom `zesto` (et pas le nom complet : Shopify ajoute `.latelierduferment.com` tout seul) → **185.125.27.89** (IPv4 de l'hébergement, visible dans le tableau de bord de l'hébergement Infomaniak).
- Pas d'AAAA (Shopify le refuse, inutile).
- Ne pas utiliser la section « Sous-domaines » de Shopify (elle pointe vers des services Shopify).
- Vérifier : https://dns.google/resolve?name=zesto.latelierduferment.com&type=A doit renvoyer 185.125.27.89.
- Symptômes d'une mauvaise IP : « The web host … does not exist » en http et Let's Encrypt « aucune réponse ».
- Ensuite : site → SSL → **Installer un certificat** → **Let's Encrypt**.

## 2. Se connecter en SSH
Depuis PowerShell (Windows 10/11 a SSH intégré) :
```
ssh 4s52ru_bromagne@4s52ru.ftp.infomaniak.com
```
(mot de passe : celui de l'utilisateur FTP/SSH créé dans le Manager)

## 3. Récupérer le code depuis GitHub (dépôt privé)
Sur le serveur, créer une clé de déploiement (lecture seule) :
```
ssh-keygen -t ed25519 -f ~/.ssh/zesto_github -N "" -C "zesto infomaniak"
cat ~/.ssh/zesto_github.pub
```
Coller la ligne affichée dans GitHub → dépôt `Barnabe72/zesto` → **Settings → Deploy keys → Add deploy key** (ne pas cocher « Allow write access »).

Puis, dans le dossier du site Node.js :
```
GIT_SSH_COMMAND="ssh -i ~/.ssh/zesto_github -o StrictHostKeyChecking=accept-new" git clone git@github.com:Barnabe72/zesto.git .
git config core.sshCommand "ssh -i ~/.ssh/zesto_github"
```

## 4. Commandes du site (Manager → site Node.js → Gérer les paramètres avancés → Node.js)
- Dossier d'exécution : le dossier où se trouve `package.json`
- Version de Node.js : **22**
- Commande de construction : `npm ci && npm run build`
- Commande de lancement : `npm start`
- Port : celui proposé par le Manager (ZESTO lit la variable `PORT`)

## 5. Configurer (une seule fois, en SSH dans le dossier du site)
```
npm ci
npm run configurer
```
Le script demande l'adresse du portail, le jeton Airtable, la lecture seule et le mot de passe du compte `admin`, puis génère les clés secrètes (session, notifications) dans `.env`. Aucun mot de passe par défaut n'existe en ligne.

Redémarrer ensuite le site depuis le Manager.

## 6. Vérifier
- https://zesto.latelierduferment.com/api/sante → `{"ok":true,…}`
- Ouvrir le portail : l'écran « Installez l'application » s'affiche dans le navigateur (normal).
- Se connecter avec `admin` dans l'application installée, puis page **Comptes**.

## Mettre à jour ZESTO
En SSH dans le dossier du site : `git pull`, puis **Redémarrer** dans le Manager (la commande de construction recompile).

## Lien magique via Airtable (mode actuel, sans SMTP)
Tant qu'aucun SMTP n'est configuré, ZESTO écrit le lien « Choisir mon mot de passe » dans le champ **Lien magic Zesto** de la fiche Salarié(e)s (base RH), et une automatisation Airtable l'envoie avec Gmail (compte admin@latelierduferment.com déjà connecté à Airtable).
- Automatisation : déclencheur **« Lorsqu'une entrée correspond aux conditions »**, table Salarié(e)s, conditions **case « Envoyé l'invitation » cochée** et **Lien magic Zesto n'est pas vide** ; action **Gmail → Envoyer un e-mail** à {E-mail} avec {Lien magic Zesto} ; puis décocher la case. La page **Comptes** de ZESTO coche la case elle-même (« Inviter », « Relancer », envoi groupé) ; la cocher à la main dans Airtable marche aussi. Une case qui reste cochée = e-mail non parti.
- Mot de passe oublié : pas de libre-service. Le salarié contacte l'administrateur, qui fait « Gérer » puis « Envoyer un lien par e-mail » dans la page Comptes (ou définit un mot de passe provisoire).
- Chaque fiche « Actif » avec un e-mail (tablettes comprises ; si la personne a déjà un mot de passe, le lien sert à le réinitialiser) : lien rempli automatiquement dans les 5 minutes (6 h - 21 h), puis **changé chaque jour** (valable 24 h) sans relancer l'automatisation.
- Le déclencheur doit être « correspond aux conditions » (et pas « mise à jour de l'entrée »), sinon le changement quotidien renverrait un mail chaque jour.
- Nécessite l'écriture Airtable activée (LECTURE_SEULE=0). Pour couper : `LIEN_MAGIQUE_AIRTABLE=0` dans `.env`.

## Envoi des e-mails par SMTP (option)
Si un SMTP est configuré, il remplace l'automatisation Airtable (e-mails envoyés directement par ZESTO).
La messagerie de L'atelier du ferment est chez **Google Workspace** ; ZESTO envoie depuis `admin@latelierduferment.com`.
1. Se connecter à Google avec `admin@latelierduferment.com`. La validation en deux étapes doit être activée sur ce compte.
2. Ouvrir https://myaccount.google.com/apppasswords → nom « ZESTO » → **Créer** : noter le mot de passe de 16 lettres.
3. En SSH dans le dossier du site : `npm run configurer`, Entrée pour garder les valeurs déjà en place, répondre **o** à « Configurer l'envoi des e-mails », puis : serveur `smtp.gmail.com`, port `587`, adresse `admin@latelierduferment.com`, le mot de passe de 16 lettres. Répondre **N** au changement du mot de passe admin.
4. **Redémarrer** le site. Sur la page **Comptes**, le bandeau jaune disparaît et les boutons deviennent **Inviter**.

Invitations : bouton **Inviter** (une personne) ou **Inviter les salarié(e)s sans mot de passe** (tous ceux jamais invités, une adresse par fiche). Lien valable 7 jours, utilisable une seule fois ; ensuite « Mot de passe oublié » (lien 30 min).

## À sauvegarder
Le dossier `data/` (mots de passe, abonnements aux notifications) et le fichier `.env`.
