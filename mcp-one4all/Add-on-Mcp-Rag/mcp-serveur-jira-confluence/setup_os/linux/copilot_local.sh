#!/bin/bash
# Wrapper pour l'agent local Copilot + MCP
# Mode local : outils MCP intégrés directement (comme Claude Desktop)

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

# Couleurs
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

function activate_venv() {
    if [ -f "$SCRIPT_DIR/venv/bin/activate" ]; then
        source "$SCRIPT_DIR/venv/bin/activate"
    fi
}

function show_tools() {
    echo -e "${BLUE}[INFO]${NC} Outils MCP disponibles (intégrés localement):"
    echo ""
    activate_venv
    cd "$SCRIPT_DIR"
    python3 ../../python_prg/copilot_local_agent.py --list-tools
}

function test_connection() {
    echo -e "${BLUE}[INFO]${NC} Test de connexion Confluence:"
    echo ""
    activate_venv
    cd "$SCRIPT_DIR"
    python3 ../../python_prg/copilot_local_agent.py --test
}

function copilot_ask() {
    local question="$1"

    if [ -z "$question" ]; then
        echo -e "${YELLOW}[ERREUR]${NC} Veuillez fournir une question"
        echo "Usage: $0 ask \"votre question\""
        return 1
    fi

    echo -e "${BLUE}[INFO]${NC} Utilisation de l'agent local Copilot + MCP"
    echo -e "${GREEN}Question:${NC} $question"
    echo ""

    activate_venv
    cd "$SCRIPT_DIR"
    python3 ../../python_prg/copilot_local_agent.py -q "$question"
}

function copilot_interactive() {
    echo -e "${BLUE}[INFO]${NC} Lancement de la session interactive Copilot + MCP"
    echo ""

    activate_venv
    cd "$SCRIPT_DIR"
    python3 ../../python_prg/copilot_local_agent.py -i
}

# Menu principal
case "${1:-menu}" in
    chat|interactive)
        copilot_interactive
        ;;
    ask)
        shift
        copilot_ask "$*"
        ;;
    tools)
        show_tools
        ;;
    test)
        test_connection
        ;;
    menu)
        echo ""
        echo "=========================================================="
        echo "   Agent Local Copilot + MCP Confluence"
        echo "=========================================================="
        echo ""
        echo "Mode LOCAL (outils MCP intégrés, comme Claude Desktop) :"
        echo ""
        echo "  $0 chat       - Session interactive Copilot + MCP (recommandé)"
        echo "  $0 ask \"...\"  - Poser une question unique à Copilot"
        echo "  $0 tools      - Afficher les 24 outils MCP disponibles"
        echo "  $0 test       - Tester la connexion Confluence"
        echo ""
        echo "Exemples:"
        echo "  $0 chat                                      # Mode interactif"
        echo "  $0 ask \"Liste les espaces Confluence\"       # Question directe"
        echo "  $0 tools                                     # Liste les outils"
        echo ""
        echo "Avantages du mode local :"
        echo "  ✓ Pas de serveur HTTP à démarrer"
        echo "  ✓ Outils MCP chargés directement en mémoire"
        echo "  ✓ Latence très faible"
        echo "  ✓ Aucun port réseau ouvert"
        echo ""
        echo "Documentation: python_prg/AGENT_LOCAL.md"
        echo ""
        ;;
    *)
        echo -e "${YELLOW}[ERREUR]${NC} Commande inconnue: $1"
        echo "Utilisez '$0' sans argument pour voir le menu"
        exit 1
        ;;
esac
