# Mettre ZESTO en ligne chez Infomaniak (Hébergement Web + Node.js)

Hébergement : `4s52ru.ftp.infomaniak.com`, utilisateur `4s52ru_bromagne`. Adresse prévue : https://zesto.latelierduferment.com

## 1. Créer le site Node.js (Manager Infomaniak)
1. Manager → Hébergement Web → l'hébergement → **Ajouter** → **Projet avec technologies avancées** → **Node.js**.
2. Domaine : `zesto.latelierduferment.com`.
3. Laisser les réglages par défaut ; on remplit les commandes à l'étape 4.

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

## À sauvegarder
Le dossier `data/` (mots de passe, abonnements aux notifications) et le fichier `.env`.
