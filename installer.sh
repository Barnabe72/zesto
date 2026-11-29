#!/bin/sh
# Installation / mise à jour de ZESTO sur un serveur Linux avec Docker.
#   ./installer.sh            -> première installation ou mise à jour
# Au premier lancement : crée .env, génère les secrets (session + clés de notifications),
# puis s'arrête pour que tu remplisses le jeton Airtable, le domaine et le SMTP.
set -eu
cd "$(dirname "$0")"

command -v docker >/dev/null || { echo "Docker n'est pas installé : https://docs.docker.com/engine/install/"; exit 1; }

if [ ! -f .env ]; then
  cp .env.example .env
  chmod 600 .env
  SECRET=$(openssl rand -hex 32)
  sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=$SECRET|" .env
  echo "Génération des clés de notifications…"
  CLES=$(docker run --rm node:22-alpine npx --yes web-push generate-vapid-keys --json)
  PUB=$(echo "$CLES" | sed -n 's/.*"publicKey":"\([^"]*\)".*/\1/p')
  PRIV=$(echo "$CLES" | sed -n 's/.*"privateKey":"\([^"]*\)".*/\1/p')
  sed -i "s|^VAPID_PUBLIC_KEY=.*|VAPID_PUBLIC_KEY=$PUB|; s|^VAPID_PRIVATE_KEY=.*|VAPID_PRIVATE_KEY=$PRIV|" .env
  sed -i "s|^DATA_DIR=.*|DATA_DIR=/app/data|" .env
  echo ""
  echo "Fichier .env créé avec les secrets. Remplis maintenant dans .env :"
  echo "  DOMAINE, APP_URL, AIRTABLE_TOKEN, SMTP_HOST/PORT/USER/PASS/FROM"
  echo "puis relance : ./installer.sh"
  exit 0
fi

# Vérifications avant démarrage
. ./.env
for v in DOMAINE AIRTABLE_TOKEN SESSION_SECRET VAPID_PUBLIC_KEY VAPID_PRIVATE_KEY; do
  eval "val=\${$v:-}"
  [ -n "$val" ] || { echo "Variable $v vide dans .env"; exit 1; }
done
[ -n "${SMTP_HOST:-}" ] || echo "Attention : SMTP_HOST vide, les salariés ne pourront pas créer leur mot de passe."

mkdir -p data
# Le conteneur tourne avec l'utilisateur node (uid 1000) : il doit pouvoir écrire dans data/
chown -R 1000:1000 data 2>/dev/null || sudo chown -R 1000:1000 data
echo "Construction de l'image…"
docker compose build
echo "Test de la connexion Airtable…"
docker compose run --rm zesto npx tsx scripts/check-airtable.ts
echo "Démarrage…"
docker compose up -d
echo ""
echo "ZESTO est en ligne : https://$DOMAINE"
echo "Logs : docker compose logs -f zesto"
