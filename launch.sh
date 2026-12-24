#!/usr/bin/env bash
# Lance le Dashboard (Linux). Premier lancement : installe tout (venv, dépendances, modèle LLM, front).
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -x gateway/.venv/bin/python ]; then
  echo "[launch] création du venv Python..."
  python3 -m venv gateway/.venv
  gateway/.venv/bin/pip install -q -r gateway/requirements.txt
fi

ADDON=mcp-one4all/Add-on-Mcp-Rag
if [ ! -x $ADDON/.venv/bin/python3 ]; then
  echo "[launch] venv du MCP (mcp-one4all)..."
  python3 -m venv $ADDON/.venv
  $ADDON/.venv/bin/pip install -q -r $ADDON/requirements-fastmcp4.lock.txt
fi

if [ ! -f gateway/models/qwen2.5-3b-instruct-q4_k_m.gguf ]; then
  echo "[launch] téléchargement du modèle LLM (~2 Go)..."
  gateway/.venv/bin/python gateway/download_model.py
fi

cd frontend
[ -d node_modules ] || { echo "[launch] npm install..."; npm install --silent; }
[ -d dist ] || npm run build --silent

echo "[launch] démarrage..."
exec npx electron . "$@"
