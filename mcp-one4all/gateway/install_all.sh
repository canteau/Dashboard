#!/usr/bin/env bash
# Installe le gateway MCP (mcp-one4all) pour Claude Code, Claude Desktop
# et GitHub Copilot CLI. Idempotent: relancable sans risque.
#
# Ne code aucun chemin en dur: le lanceur et les chemins de config sont
# derives a l'execution (gateway/install_config.py fait deja Claude
# Desktop + VS Code + fichier legacy Copilot; ce script complete avec
# Claude Code CLI et Copilot CLI natif).

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SERVER_NAME="mcp-one4all"
LAUNCHER="$HOME/.local/bin/${SERVER_NAME}"

log() { printf '[install] %s\n' "$1"; }

# 1. Lanceur + config Claude Desktop / VS Code / Copilot (fichier JSON legacy)
log "installation du lanceur et des configs Claude Desktop / VS Code..."
python3 "$SCRIPT_DIR/install_config.py"

if [ ! -x "$LAUNCHER" ]; then
    echo "[install] ERREUR: lanceur introuvable ou non executable: $LAUNCHER" >&2
    exit 1
fi

if [[ ":$PATH:" != *":$HOME/.local/bin:"* ]]; then
    log "ATTENTION: $HOME/.local/bin n'est pas sur le PATH de ce shell."
fi

# 2. Claude Code CLI
if command -v claude >/dev/null 2>&1; then
    if claude mcp get "$SERVER_NAME" >/dev/null 2>&1; then
        log "Claude Code: '$SERVER_NAME' deja enregistre (user scope), rien a faire."
    else
        log "Claude Code: enregistrement de '$SERVER_NAME'..."
        claude mcp add "$SERVER_NAME" -s user -- "$LAUNCHER"
    fi
else
    log "Claude Code CLI ('claude') introuvable sur le PATH, etape ignoree."
fi

# 3. GitHub Copilot CLI
if command -v copilot >/dev/null 2>&1; then
    if copilot mcp get "$SERVER_NAME" >/dev/null 2>&1; then
        log "Copilot CLI: '$SERVER_NAME' deja enregistre, rien a faire."
    else
        log "Copilot CLI: enregistrement de '$SERVER_NAME'..."
        copilot mcp add "$SERVER_NAME" -- "$LAUNCHER"
    fi
else
    log "Copilot CLI ('copilot') introuvable sur le PATH, etape ignoree."
fi

log "termine."
