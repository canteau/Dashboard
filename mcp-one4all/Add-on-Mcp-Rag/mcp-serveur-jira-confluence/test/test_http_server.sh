#!/bin/bash

# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1

echo "Test du serveur HTTP avec le module refactoré"
echo "=============================================="

# Activer venv
source venv/bin/activate 2>/dev/null

# Lancer le serveur (PYTHONPATH relatif à la racine actuelle)
PYTHONPATH="$(pwd)" python3 python_prg/confluence_http_server.py > /tmp/http_server.log 2>&1 &
SERVER_PID=$!

echo "Serveur lancé (PID: $SERVER_PID)"
echo "Attente du démarrage..."
sleep 5

# Vérifier si le serveur tourne
if ps -p $SERVER_PID > /dev/null 2>&1; then
  echo "✅ Serveur actif"

  # Tester l'endpoint parse-url
  echo ""
  echo "Test de l'endpoint /api/confluence/parse-url:"
  curl -X POST http://localhost:5000/api/confluence/parse-url \
    -H "Content-Type: application/json" \
    -d '{
      "url": "https://confluence.example.com/spaces/SRXIA/pages/547956322/Test",
      "action": "parse_only"
    }' 2>/dev/null | python3 -m json.tool

  CURL_EXIT=$?

  # Arrêter le serveur
  echo ""
  echo "Arrêt du serveur..."
  kill $SERVER_PID 2>/dev/null

  if [ $CURL_EXIT -eq 0 ]; then
    echo "✅ Test réussi!"
    exit 0
  else
    echo "❌ Erreur lors du test curl"
    exit 1
  fi
else
  echo "❌ Serveur n'a pas démarré"
  echo "Logs:"
  cat /tmp/http_server.log
  exit 1
fi
