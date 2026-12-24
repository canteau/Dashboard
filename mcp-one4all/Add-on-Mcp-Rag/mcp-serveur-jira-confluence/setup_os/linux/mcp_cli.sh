#!/bin/bash
# Configuration MCP pour Claude CLI et Copilot CLI
# Configure automatiquement l'environnement Python et crée les fichiers de configuration MCP

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$PROJECT_ROOT"

# Couleurs
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Variables globales
PYTHON_CMD=""
VENV_ACTIVATED=false

# ===========================================================
#  Fonctions utilitaires
# ===========================================================

function print_header() {
    echo ""
    echo -e "${BLUE}=========================================================${NC}"
    echo -e "${BLUE}   MCP Confluence CLI - Configuration Claude + Copilot${NC}"
    echo -e "${BLUE}=========================================================${NC}"
    echo ""
}

# ===========================================================
#  Configuration de l'environnement Python
# ===========================================================

function setup_environment() {
    echo -e "${BLUE}[INFO]${NC} Vérification de l'environnement Python..."

    # Vérifier Python
    if ! command -v python3 &> /dev/null; then
        echo -e "${RED}[ERREUR]${NC} Python 3 requis"
        echo "Installez Python 3 : sudo apt install python3 python3-venv python3-pip"
        exit 1
    fi

    echo -e "${GREEN}[OK]${NC} Python $(python3 --version | awk '{print $2}')"

    # Vérifier ou créer venv
    if [ ! -d "venv" ]; then
        echo -e "${YELLOW}[INFO]${NC} Création de l'environnement virtuel..."
        python3 -m venv venv
        echo -e "${GREEN}[OK]${NC} Venv créé"
    fi

    # Activer venv
    source venv/bin/activate 2>/dev/null || . venv/bin/activate
    PYTHON_CMD="$PROJECT_ROOT/venv/bin/python3"
    VENV_ACTIVATED=true
    echo -e "${GREEN}[OK]${NC} Venv activé"

    # Vérifier/installer dépendances
    if [ -f "python_prg/deps/req_python_deps.txt" ]; then
        echo -e "${YELLOW}[INFO]${NC} Vérification des dépendances Python..."

        # Vérifier si les packages principaux sont installés
        if ! $PYTHON_CMD -c "import requests, atlassian, flask" &> /dev/null; then
            echo -e "${YELLOW}[INFO]${NC} Installation des dépendances..."
            $PYTHON_CMD -m pip install -r python_prg/deps/req_python_deps.txt --quiet
            echo -e "${GREEN}[OK]${NC} Dépendances installées"
        else
            echo -e "${GREEN}[OK]${NC} Dépendances déjà installées"
        fi
    fi

    echo ""
}

# ===========================================================
#  Détection des agents LLM
# ===========================================================

function detect_agents() {
    local agents_available=()

    # Messages vers stderr pour ne pas polluer la sortie
    echo -e "${BLUE}[INFO]${NC} Détection des agents LLM..." >&2

    # Vérifier Claude CLI
    if command -v claude &> /dev/null; then
        agents_available+=("claude")
        echo -e "${GREEN}[OK]${NC} Claude CLI détecté" >&2
    fi

    # Vérifier Copilot CLI
    if command -v copilot &> /dev/null; then
        agents_available+=("copilot")
        echo -e "${GREEN}[OK]${NC} Copilot CLI détecté" >&2
    fi

    if [ ${#agents_available[@]} -eq 0 ]; then
        echo -e "${RED}[ERREUR]${NC} Aucun agent LLM trouvé" >&2
        echo "" >&2
        echo "Installez au moins un agent :" >&2
        echo "  - Claude CLI: https://www.anthropic.com/claude/cli" >&2
        echo "  - Copilot CLI: npm install -g @githubnext/github-copilot-cli" >&2
        echo "" >&2
        exit 1
    fi

    # Retourner uniquement la liste des agents (vers stdout)
    echo "${agents_available[@]}"
}

# ===========================================================
#  Choix de l'agent
# ===========================================================

function select_agent() {
    local available_agents=("$@")
    local selected_agent=""
    local has_claude=false
    local has_copilot=false

    # Vérifier quels agents sont disponibles
    for agent in "${available_agents[@]}"; do
        if [ "$agent" == "claude" ]; then
            has_claude=true
        elif [ "$agent" == "copilot" ]; then
            has_copilot=true
        fi
    done

    echo "" >&2
    echo -e "${BLUE}[INFO]${NC} Sélection de l'agent LLM :" >&2
    echo "" >&2

    # Afficher toujours les 2 options
    if [ "$has_claude" == true ]; then
        echo -e "  ${GREEN}1${NC}. Claude CLI" >&2
    else
        echo -e "  ${YELLOW}1${NC}. Claude CLI (non disponible)" >&2
    fi

    if [ "$has_copilot" == true ]; then
        echo -e "  ${GREEN}2${NC}. Copilot CLI" >&2
    else
        echo -e "  ${YELLOW}2${NC}. Copilot CLI (non disponible)" >&2
    fi

    echo "" >&2

    # Si un seul agent disponible, sélection automatique
    if [ ${#available_agents[@]} -eq 1 ]; then
        selected_agent="${available_agents[0]}"
        if [ "$selected_agent" == "claude" ]; then
            echo -e "${GREEN}[OK]${NC} Agent sélectionné : Claude CLI (seul disponible)" >&2
        else
            echo -e "${GREEN}[OK]${NC} Agent sélectionné : Copilot CLI (seul disponible)" >&2
        fi
    else
        # Les deux sont disponibles, demander le choix
        read -p "Tapez 1 pour Claude CLI, 2 pour Copilot CLI : " choice

        case "$choice" in
            1)
                if [ "$has_claude" == true ]; then
                    selected_agent="claude"
                    echo -e "${GREEN}[OK]${NC} Agent sélectionné : Claude CLI" >&2
                else
                    echo -e "${RED}[ERREUR]${NC} Claude CLI n'est pas disponible" >&2
                    echo "" >&2
                    echo "Pour installer Claude CLI :" >&2
                    echo "  https://www.anthropic.com/claude/cli" >&2
                    exit 1
                fi
                ;;
            2)
                if [ "$has_copilot" == true ]; then
                    selected_agent="copilot"
                    echo -e "${GREEN}[OK]${NC} Agent sélectionné : Copilot CLI" >&2
                else
                    echo -e "${RED}[ERREUR]${NC} Copilot CLI n'est pas disponible" >&2
                    echo "" >&2
                    echo "Pour installer Copilot CLI :" >&2
                    echo "  npm install -g @githubnext/github-copilot-cli" >&2
                    exit 1
                fi
                ;;
            *)
                echo -e "${RED}[ERREUR]${NC} Choix invalide. Veuillez choisir 1 ou 2" >&2
                exit 1
                ;;
        esac
    fi

    echo "$selected_agent"
}

# ===========================================================
#  Main
# ===========================================================

print_header

# Configuration de l'environnement
setup_environment

echo ""

# Détecter les agents disponibles
available_agents=($(detect_agents))

# Sélectionner un agent
selected_agent=$(select_agent "${available_agents[@]}")

echo ""

# Configuration spécifique selon l'agent
if [ "$selected_agent" == "claude" ]; then
    # Claude CLI utilise MCP natif (stdio), pas besoin de serveur HTTP
    echo -e "${BLUE}[INFO]${NC} Configuration de Claude CLI avec MCP natif..."
    echo ""

    # Créer le fichier de configuration Claude
    CLAUDE_CONFIG_DIR="$HOME/.config/Claude"
    CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"

    mkdir -p "$CLAUDE_CONFIG_DIR"

    # Créer la configuration si elle n'existe pas ou la mettre à jour
    cat > "$CLAUDE_CONFIG_FILE" <<EOF
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "$PYTHON_CMD",
      "args": [
        "$PROJECT_ROOT/mcp/confluence_mcp_server.py"
      ],
      "env": {}
    },
    "jira": {
      "command": "$PYTHON_CMD",
      "args": [
        "$PROJECT_ROOT/mcp/jira_mcp_server.py"
      ],
      "env": {}
    }
  }
}
EOF

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}=========================================================${NC}"
        echo -e "${GREEN}   Configuration Claude CLI terminée${NC}"
        echo -e "${GREEN}=========================================================${NC}"
        echo ""
        echo -e "${GREEN}[OK]${NC} Fichier de configuration créé :"
        echo -e "     ${BLUE}$CLAUDE_CONFIG_FILE${NC}"
        echo ""
        echo -e "${BLUE}[INFO]${NC} Contenu de la configuration :"
        echo ""
        cat "$CLAUDE_CONFIG_FILE" | sed 's/^/     /'
        echo ""
        echo -e "${GREEN}[OK]${NC} Claude CLI peut maintenant utiliser le serveur MCP Confluence"
        echo ""
        echo -e "${YELLOW}Utilisation :${NC}"
        echo "  claude"
        echo ""
        echo -e "${BLUE}[INFO]${NC} Claude CLI chargera automatiquement les outils MCP depuis ce fichier"
        echo -e "${BLUE}[INFO]${NC} Le serveur MCP communiquera en mode stdio (pas de serveur HTTP)"
        echo ""
    else
        echo -e "${RED}[ERREUR]${NC} Impossible de créer la configuration Claude"
        exit 1
    fi

    # Quitter - Claude n'a pas besoin du script pour fonctionner
    exit 0

elif [ "$selected_agent" == "copilot" ]; then
    # Copilot CLI utilise MCP natif (stdio), comme Claude CLI
    echo -e "${BLUE}[INFO]${NC} Configuration de Copilot CLI avec MCP natif..."
    echo ""

    # Créer le fichier de configuration Copilot
    COPILOT_CONFIG_DIR="$HOME/.config/github-copilot"
    COPILOT_CONFIG_FILE="$COPILOT_CONFIG_DIR/mcp_servers.json"

    mkdir -p "$COPILOT_CONFIG_DIR"

    # Créer la configuration si elle n'existe pas ou la mettre à jour
    cat > "$COPILOT_CONFIG_FILE" <<EOF
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "$PYTHON_CMD",
      "args": [
        "$PROJECT_ROOT/mcp/confluence_mcp_server.py"
      ],
      "env": {}
    },
    "jira": {
      "command": "$PYTHON_CMD",
      "args": [
        "$PROJECT_ROOT/mcp/jira_mcp_server.py"
      ],
      "env": {}
    }
  }
}
EOF

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}=========================================================${NC}"
        echo -e "${GREEN}   Configuration Copilot CLI terminée${NC}"
        echo -e "${GREEN}=========================================================${NC}"
        echo ""
        echo -e "${GREEN}[OK]${NC} Fichier de configuration créé :"
        echo -e "     ${BLUE}$COPILOT_CONFIG_FILE${NC}"
        echo ""
        echo -e "${BLUE}[INFO]${NC} Contenu de la configuration :"
        echo ""
        cat "$COPILOT_CONFIG_FILE" | sed 's/^/     /'
        echo ""
        echo -e "${GREEN}[OK]${NC} Copilot CLI peut maintenant utiliser le serveur MCP Confluence"
        echo ""
        echo -e "${YELLOW}Utilisation :${NC}"
        echo "  copilot"
        echo ""
        echo -e "${BLUE}[INFO]${NC} Copilot CLI chargera automatiquement les outils MCP depuis ce fichier"
        echo -e "${BLUE}[INFO]${NC} Le serveur MCP communiquera en mode stdio (pas de serveur HTTP)"
        echo ""
    else
        echo -e "${RED}[ERREUR]${NC} Impossible de créer la configuration Copilot"
        exit 1
    fi

    # Quitter - Copilot n'a pas besoin du script pour fonctionner
    exit 0
fi
