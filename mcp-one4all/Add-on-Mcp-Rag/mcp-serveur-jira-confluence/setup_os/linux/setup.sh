#!/bin/bash
# Installation/Désinstallation simplifiee - Confluence (Linux)

# Detecter le repertoire racine du projet (2 niveaux au-dessus)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

# Se placer dans le repertoire racine du projet
cd "$PROJECT_ROOT"

# ===========================================================
#  Menu principal : Installation ou Désinstallation
# ===========================================================

clear
echo "=========================================================="
echo "   Confluence Multi-Agents - Setup"
echo "=========================================================="
echo ""
echo "[INFO] Repertoire du projet: $PROJECT_ROOT"
echo ""
echo "Que voulez-vous faire ?"
echo ""
echo "  1. Installation complete"
echo "  2. Desinstallation et nettoyage"
echo ""
read -p "Choix (1-2) : " setup_choice

if [ "$setup_choice" == "2" ]; then
    # ===========================================================
    #  DESINSTALLATION
    # ===========================================================

    clear
    echo "=========================================================="
    echo "   Desinstallation Confluence"
    echo "=========================================================="
    echo ""
    echo "[ATTENTION] Cette operation va:"
    echo "  - Supprimer l'environnement virtuel Python (venv/)"
    echo "  - Nettoyer la configuration Claude Desktop"
    echo "  - Supprimer les wrappers Copilot"
    echo "  - Desinstaller Ollama (optionnel)"
    echo ""
    read -p "Etes-vous sur de vouloir continuer ? (o/N) : " confirm

    if [[ ! "$confirm" =~ ^[Oo]$ ]]; then
        echo ""
        echo "[INFO] Desinstallation annulee"
        exit 0
    fi

    echo ""
    echo "=========================================================="
    echo "   Nettoyage en cours..."
    echo "=========================================================="
    echo ""

    # Supprimer l'environnement virtuel
    if [ -d "venv" ]; then
        echo "[INFO] Suppression de l'environnement virtuel Python..."
        rm -rf venv
        echo "[OK] Environnement virtuel supprime"
    fi

    # Supprimer activate.sh
    if [ -f "activate.sh" ]; then
        rm -f activate.sh
        echo "[OK] Script activate.sh supprime"
    fi

    # Nettoyer configuration Claude Desktop
    if [[ "$OSTYPE" == "darwin"* ]]; then
        CLAUDE_CONFIG_DIR="$HOME/Library/Application Support/Claude"
    else
        CLAUDE_CONFIG_DIR="$HOME/.config/Claude"
    fi

    CLAUDE_CONFIG_FILE="$CLAUDE_CONFIG_DIR/claude_desktop_config.json"

    if [ -f "$CLAUDE_CONFIG_FILE" ]; then
        echo "[INFO] Nettoyage configuration Claude Desktop..."

        # Utiliser jq si disponible pour manipuler le JSON proprement
        if command -v jq &> /dev/null; then
            if jq -e '.mcpServers."confluence-entreprise"' "$CLAUDE_CONFIG_FILE" > /dev/null 2>&1; then
                # Supprimer l'entrée confluence-entreprise
                jq 'del(.mcpServers."confluence-entreprise")' "$CLAUDE_CONFIG_FILE" > "$CLAUDE_CONFIG_FILE.tmp"

                # Vérifier si mcpServers est vide
                if jq -e '.mcpServers | length == 0' "$CLAUDE_CONFIG_FILE.tmp" > /dev/null 2>&1; then
                    rm -f "$CLAUDE_CONFIG_FILE"
                    rm -f "$CLAUDE_CONFIG_FILE.tmp"
                    echo "[OK] Fichier de configuration Claude supprime (vide)"
                else
                    mv "$CLAUDE_CONFIG_FILE.tmp" "$CLAUDE_CONFIG_FILE"
                    echo "[OK] Configuration Claude nettoyee (autres serveurs conserves)"
                fi
            else
                echo "[INFO] Aucune configuration Confluence trouvee dans Claude"
            fi
        else
            # Méthode manuelle si jq n'est pas disponible
            if grep -q "confluence-entreprise" "$CLAUDE_CONFIG_FILE" 2>/dev/null; then
                rm -f "$CLAUDE_CONFIG_FILE"
                echo "[OK] Configuration Claude Desktop supprimee"
                echo "[INFO] Reconfigurez vos autres serveurs MCP si necessaire"
            else
                echo "[INFO] Aucune configuration Confluence trouvee dans Claude"
            fi
        fi
    fi

    # Supprimer les anciens scripts Copilot (obsolètes)
    if [ -f "copilot_mcp_wrapper.sh" ]; then
        echo "[INFO] Suppression ancien wrapper Copilot (obsolète)..."
        rm -f copilot_mcp_wrapper.sh
        echo "[OK] Ancien wrapper supprimé"
    fi

    # Nettoyer configuration Copilot CLI
    COPILOT_CONFIG_DIR="$HOME/.config/github-copilot"
    COPILOT_CONFIG_FILE="$COPILOT_CONFIG_DIR/mcp_servers.json"

    if [ -f "$COPILOT_CONFIG_FILE" ]; then
        echo "[INFO] Nettoyage configuration Copilot CLI..."

        # Utiliser jq si disponible pour manipuler le JSON proprement
        if command -v jq &> /dev/null; then
            if jq -e '.mcpServers."confluence-entreprise"' "$COPILOT_CONFIG_FILE" > /dev/null 2>&1 || \
               jq -e '.mcpServers."jira"' "$COPILOT_CONFIG_FILE" > /dev/null 2>&1; then
                # Supprimer les entrées confluence-entreprise et jira
                jq 'del(.mcpServers."confluence-entreprise") | del(.mcpServers."jira")' "$COPILOT_CONFIG_FILE" > "$COPILOT_CONFIG_FILE.tmp"

                # Vérifier si mcpServers est vide
                if jq -e '.mcpServers | length == 0' "$COPILOT_CONFIG_FILE.tmp" > /dev/null 2>&1; then
                    rm -f "$COPILOT_CONFIG_FILE"
                    rm -f "$COPILOT_CONFIG_FILE.tmp"
                    echo "[OK] Fichier de configuration Copilot supprime (vide)"
                else
                    mv "$COPILOT_CONFIG_FILE.tmp" "$COPILOT_CONFIG_FILE"
                    echo "[OK] Configuration Copilot nettoyee (autres serveurs conserves)"
                fi
            else
                echo "[INFO] Aucune configuration Confluence trouvee dans Copilot"
            fi
        else
            # Méthode manuelle si jq n'est pas disponible
            if grep -q "confluence-entreprise\|jira" "$COPILOT_CONFIG_FILE" 2>/dev/null; then
                rm -f "$COPILOT_CONFIG_FILE"
                echo "[OK] Configuration Copilot CLI supprimee"
                echo "[INFO] Reconfigurez vos autres serveurs MCP si necessaire"
            else
                echo "[INFO] Aucune configuration Confluence trouvee dans Copilot"
            fi
        fi
    fi

    # Désinstaller Ollama (optionnel)
    echo ""
    read -p "Desinstaller Ollama ? (o/N) : " uninstall_ollama

    if [[ "$uninstall_ollama" =~ ^[Oo]$ ]]; then
        if command -v ollama &> /dev/null; then
            echo "[INFO] Desinstallation d'Ollama..."

            # Arrêter Ollama
            pkill -9 ollama 2>/dev/null
            echo "[OK] Processus Ollama arrete"

            # Supprimer le service systemd si présent
            if [ -f "/etc/systemd/system/ollama.service" ]; then
                sudo systemctl stop ollama 2>/dev/null
                sudo systemctl disable ollama 2>/dev/null
                sudo rm -f /etc/systemd/system/ollama.service
                sudo systemctl daemon-reload
                echo "[OK] Service systemd Ollama supprime"
            fi

            # Supprimer le binaire
            OLLAMA_BIN=$(which ollama 2>/dev/null)
            if [ -n "$OLLAMA_BIN" ]; then
                sudo rm -f "$OLLAMA_BIN"
                echo "[OK] Binaire Ollama supprime"
            fi

            # Supprimer les données Ollama
            if [ -d "$HOME/.ollama" ]; then
                echo "[INFO] Suppression donnees Ollama..."
                rm -rf "$HOME/.ollama"
                echo "[OK] Donnees Ollama supprimees"
            fi

            echo "[OK] Ollama desinstalle completement"
        else
            echo "[INFO] Ollama n'est pas installe"
        fi
    else
        echo "[INFO] Ollama conserve"
    fi

    echo ""
    echo "=========================================================="
    echo "            Desinstallation terminee"
    echo "=========================================================="
    echo ""
    echo "[OK] Le projet a ete nettoye"
    echo "[INFO] Les fichiers de configuration (config/) ont ete conserves"
    echo ""
    echo "[!] Pensez a redemarrer Claude Desktop si vous l'utilisez"
    echo ""
    exit 0
fi

# ===========================================================
#  INSTALLATION
# ===========================================================

echo ""
echo "=========================================================="
echo "   Installation Confluence Multi-Agents"
echo "=========================================================="
echo ""

# Verifier Python
if ! command -v python3 &> /dev/null; then
    echo "[ERREUR] Python 3 requis"
    exit 1
fi

echo "[OK] Python $(python3 --version | awk '{print $2}')"
echo ""

# Demander si on veut un venv
echo "=========================================================="
echo "   Environnement virtuel Python (venv)"
echo "=========================================================="
echo ""

# Vérifier si un venv existe déjà
if [ -d "venv" ]; then
    echo "[INFO] Un environnement virtuel existe déjà"
    echo ""
    read -p "Voulez-vous le réinstaller (supprime l'ancien) ? (o/N) : " reinstall_venv

    if [[ "$reinstall_venv" =~ ^[Oo]$ ]]; then
        echo "[INFO] Suppression de l'ancien venv..."
        rm -rf venv
        echo "[OK] Ancien venv supprimé"
        echo ""
        echo "[INFO] Creation du nouveau venv..."
        python3 -m venv venv
        source venv/bin/activate 2>/dev/null || . venv/bin/activate
        echo "[OK] Nouveau venv créé et activé"
        use_venv="o"
    else
        echo "[INFO] Utilisation du venv existant"
        source venv/bin/activate 2>/dev/null || . venv/bin/activate
        echo "[OK] Venv existant activé"
        use_venv="o"
    fi
else
    read -p "Creer un environnement virtuel ? (o/N) : " use_venv

    if [[ "$use_venv" =~ ^[Oo]$ ]]; then
        echo "[INFO] Creation venv dans: $PROJECT_ROOT/venv"
        python3 -m venv venv
        source venv/bin/activate 2>/dev/null || . venv/bin/activate
        echo "[OK] Venv créé et activé"
    else
        echo "[INFO] Installation dans l'environnement Python systeme"
    fi
fi

# Creer script d'activation si venv est utilisé
if [[ "$use_venv" =~ ^[Oo]$ ]]; then
    cat > activate.sh <<'EOF'
#!/bin/bash
source venv/bin/activate 2>/dev/null || . venv/bin/activate
echo "[OK] Venv active"
EOF
    chmod +x activate.sh
fi

# Installer dependances
echo ""
echo "=========================================================="
echo "   Installation des dependances Python"
echo "=========================================================="
echo ""

read -p "Installer les dependances Python requises ? (O/n) : " install_deps

if [[ ! "$install_deps" =~ ^[Nn]$ ]]; then
    echo "[INFO] Installation des dependances..."
    pip install -r python_prg/deps/req_python_deps.txt --quiet

    if [ $? -eq 0 ]; then
        echo "[OK] Dependances installees"
    else
        echo "[ERREUR] Erreur d'installation"
        exit 1
    fi
else
    echo "[ATTENTION] Dependances non installees"
    echo "            Le serveur MCP ne pourra pas fonctionner sans elles"
    echo "            Installez-les plus tard avec: pip install -r python_prg/deps/req_python_deps.txt"
fi

# Installer Ollama
echo ""
echo "=========================================================="
echo "   Installation Ollama (Agent LLM local)"
echo "=========================================================="
echo ""

if command -v ollama &> /dev/null; then
    echo "[OK] Ollama déjà installé ($(ollama --version 2>/dev/null || echo 'version inconnue'))"
else
    read -p "Installer Ollama (LLM local gratuit) ? (O/n) : " install_ollama

    if [[ ! "$install_ollama" =~ ^[Nn]$ ]]; then
        echo "[INFO] Installation d'Ollama..."
        curl -fsSL https://ollama.ai/install.sh | sh

        if [ $? -eq 0 ]; then
            echo "[OK] Ollama installé"
        else
            echo "[ATTENTION] Erreur d'installation Ollama (vous pouvez continuer sans)"
        fi
    else
        echo "[INFO] Ollama non installé (vous pouvez utiliser Claude CLI ou Copilot)"
    fi
fi

# Télécharger un modèle LLM léger
if command -v ollama &> /dev/null; then
    echo ""
    echo "=========================================================="
    echo "   Téléchargement modèle LLM pour Ollama"
    echo "=========================================================="
    echo ""

    if ollama list 2>/dev/null | grep -q "llama3.2\|mistral\|qwen"; then
        echo "[OK] Un modèle est déjà disponible"
    else
        echo "Modèles disponibles :"
        echo "  1. llama3.2 (2GB) - Recommandé, rapide et léger"
        echo "  2. mistral (4GB) - Plus puissant"
        echo "  3. qwen2.5 (1.5GB) - Très léger"
        echo ""
        read -p "Télécharger un modèle ? (1/2/3 ou 'n' pour ignorer) : " model_choice

        case $model_choice in
            1)
                echo "[INFO] Téléchargement de llama3.2 (2GB)..."
                ollama pull llama3.2
                echo "[OK] Modèle llama3.2 prêt"
                ;;
            2)
                echo "[INFO] Téléchargement de mistral (4GB)..."
                ollama pull mistral
                echo "[OK] Modèle mistral prêt"
                ;;
            3)
                echo "[INFO] Téléchargement de qwen2.5 (1.5GB)..."
                ollama pull qwen2.5
                echo "[OK] Modèle qwen2.5 prêt"
                ;;
            *)
                echo "[INFO] Aucun modèle téléchargé"
                echo "       Vous pouvez le faire plus tard avec: ollama pull llama3.2"
                ;;
        esac
    fi

    # Démarrer Ollama en arrière-plan
    echo ""
    if pgrep -x "ollama" > /dev/null; then
        echo "[OK] Ollama déjà en cours d'exécution"
    else
        read -p "Démarrer Ollama maintenant ? (O/n) : " start_ollama

        if [[ ! "$start_ollama" =~ ^[Nn]$ ]]; then
            echo "[INFO] Démarrage d'Ollama..."
            ollama serve > /dev/null 2>&1 &
            sleep 2
            if curl -s http://localhost:11434/api/tags > /dev/null 2>&1; then
                echo "[OK] Ollama actif sur port 11434"
            else
                echo "[ATTENTION] Ollama n'a pas démarré automatiquement"
                echo "            Démarrez-le manuellement avec: ollama serve"
            fi
        else
            echo "[INFO] Ollama non démarré"
            echo "       Démarrez-le plus tard avec: ollama serve"
        fi
    fi
fi

# Configuration GitHub Copilot CLI
echo ""
echo "=========================================================="
echo "   Configuration GitHub Copilot CLI (optionnel)"
echo "=========================================================="
echo ""

if command -v copilot &> /dev/null; then
    echo "[OK] GitHub Copilot CLI détecté ($(copilot --version 2>&1 | head -1))"
    echo ""
    read -p "Créer la configuration MCP pour Copilot CLI ? (O/n) : " setup_copilot

    if [[ ! "$setup_copilot" =~ ^[Nn]$ ]]; then
        # Déterminer le chemin du Python à utiliser
        if [[ "$use_venv" =~ ^[Oo]$ ]]; then
            PYTHON_PATH="$PROJECT_ROOT/venv/bin/python3"
        else
            PYTHON_PATH="$(which python3)"
        fi

        # Créer le fichier de configuration JSON pour GitHub Copilot CLI
        COPILOT_CONFIG_DIR="$HOME/.config/github-copilot"
        mkdir -p "$COPILOT_CONFIG_DIR"

        cat > "$COPILOT_CONFIG_DIR/mcp_servers.json" <<COPILOT_CONFIG_EOF
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "$PYTHON_PATH",
      "args": [
        "${PROJECT_ROOT}/mcp/confluence_mcp_server.py"
      ],
      "env": {}    },
    "jira": {
      "command": "$PYTHON_PATH",
      "args": [
        "${PROJECT_ROOT}/mcp/jira_mcp_server.py"
      ],
      "env": {}    }
  }
}
COPILOT_CONFIG_EOF

        if [ $? -eq 0 ]; then
            echo "[OK] Configuration MCP pour GitHub Copilot créée"
            echo "     Fichier: $COPILOT_CONFIG_DIR/mcp_servers.json"
            echo ""
            echo "[INFO] Ce fichier sert d'exemple de configuration MCP"
            echo "[INFO] Pour usage CLI simple, utilisez: ./mcp_cli.sh"
            echo "[INFO] Pour usage web avec Gradio: ./run.sh"
            echo ""
        else
            echo "[ATTENTION] Impossible de créer la configuration GitHub Copilot"
        fi
    else
        echo "[INFO] Configuration Copilot CLI ignorée"
    fi
else
    echo "[INFO] GitHub Copilot CLI non détecté"
    echo "      Le binaire 'copilot' n'est pas trouvé dans le PATH"
    echo ""
fi

# Configuration Claude Desktop
echo ""
echo "=========================================================="
echo "   Configuration Claude Desktop (optionnel)"
echo "=========================================================="
echo ""

read -p "Configurer Claude Desktop pour utiliser le serveur MCP ? (O/n) : " setup_claude

if [[ ! "$setup_claude" =~ ^[Nn]$ ]]; then
    # Détection de l'OS
    if [[ "$OSTYPE" == "darwin"* ]]; then
        CLAUDE_CONFIG_DIR="$HOME/Library/Application Support/Claude"
    else
        CLAUDE_CONFIG_DIR="$HOME/.config/Claude"
    fi

    # Créer le répertoire de config
    mkdir -p "$CLAUDE_CONFIG_DIR"

    # Déterminer le chemin du Python à utiliser
    if [[ "$use_venv" =~ ^[Oo]$ ]]; then
        PYTHON_PATH="$PROJECT_ROOT/venv/bin/python3"
    else
        PYTHON_PATH="$(which python3)"
    fi

    # Créer la configuration Claude Desktop
    cat > "$CLAUDE_CONFIG_DIR/claude_desktop_config.json" <<EOF
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "$PYTHON_PATH",
      "args": [
        "$PROJECT_ROOT/mcp/confluence_mcp_server.py"
      ],
      "env": {}
    },
    "jira": {
      "command": "$PYTHON_PATH",
      "args": [
        "$PROJECT_ROOT/mcp/jira_mcp_server.py"
      ],
      "env": {}
    }
  }
}
EOF

    if [ $? -eq 0 ]; then
        echo "[OK] Configuration Claude Desktop créée"
        echo "     Fichier: $CLAUDE_CONFIG_DIR/claude_desktop_config.json"
        echo ""
        echo "[!] Redemarrez Claude Desktop pour activer les outils MCP"
        echo ""
    else
        echo "[ERREUR] Impossible de créer la configuration Claude Desktop"
    fi
else
    echo "[INFO] Configuration Claude Desktop ignorée"
    echo "     Vous pouvez la configurer manuellement plus tard"
fi

# Creer le repertoire config si absent
mkdir -p config

# Creer config si absent
if [ ! -f "config/confluence_config.json" ]; then
    echo ""
    echo "[INFO] Creation configuration Confluence..."
    cat > config/confluence_config.json <<EOF
{
  "base_url": "https://confluence.example.com",
  "email": "",
  "api_token": "",
  "default_limit": 25
}
EOF
    echo "[OK] config/confluence_config.json cree"
fi

# Creer config Jira si absent
if [ ! -f "config/jira_config.json" ]; then
    echo ""
    echo "[INFO] Creation configuration Jira..."
    cat > config/jira_config.json <<EOF
{
  "base_url": "",
  "email": "",
  "api_token": "",
  "default_limit": 50
}
EOF
    echo "[OK] config/jira_config.json cree"
fi

# Creer .env.example si absent
if [ ! -f "config/.env.example" ]; then
    cat > config/.env.example <<EOF
# Configuration des agents LLM pour Gradio Unified Agent
# Copiez ce fichier en .env et remplissez vos clés API

# Claude API (Anthropic)
# Obtenez votre clé sur: https://console.anthropic.com/
ANTHROPIC_API_KEY=sk-ant-votre-cle-api-ici

# GitHub Copilot / GitHub Models
# Créez un token sur: https://github.com/settings/tokens (ou votre GitHub Enterprise)
GITHUB_TOKEN=ghp_votre_token_github_ici

# GitHub Enterprise URL (optionnel, par défaut: https://ghe.example.com)
GITHUB_ENTERPRISE_URL=https://ghe.example.com

# Configuration Ollama (optionnel)
# OLLAMA_HOST=http://localhost:11434
EOF
    echo "[OK] config/.env.example cree"
fi

# Rendre scripts executables
chmod +x run.sh 2>/dev/null
chmod +x launch_gradio.sh 2>/dev/null
chmod +x python_prg/test_connection.py 2>/dev/null
chmod +x python_prg/*.py 2>/dev/null

echo ""
echo "=========================================================="
echo "            Installation terminee"
echo "=========================================================="
echo ""
echo "Prochaines etapes :"
echo ""
echo "1. Configuration Confluence :"
echo "   nano config/confluence_config.json"
echo "   (Ajoutez vos credentials Confluence)"
echo ""
echo "2. Configuration des agents LLM (optionnel) :"
echo "   cp config/.env.example config/.env"
echo "   nano config/.env"
echo "   (Ajoutez vos clés API pour Claude/Copilot)"
echo ""

if [[ ! "$setup_claude" =~ ^[Nn]$ ]]; then
    echo "2. Claude Desktop :"
    echo "   [!] Redemarrez Claude Desktop"
    echo "   [!] Verifiez l'icone des outils MCP"
    echo "   [OK] 24 outils Confluence disponibles"
    echo ""
    echo "3. Interface Gradio (alternative) :"
else
    echo "2. Interface Gradio :"
fi
echo "   ./run.sh"
echo "   URL: http://localhost:7860"
echo ""

if [[ ! "$setup_claude" =~ ^[Nn]$ ]]; then
    echo "4. Agents disponibles :"
else
    echo "3. Agents disponibles :"
fi

if command -v ollama &> /dev/null && ollama list 2>/dev/null | grep -q "llama3.2\|mistral\|qwen"; then
    echo "   [OK] Ollama (local, gratuit) - PRET"
else
    echo "   [!] Ollama (installez avec: ollama pull llama3.2:latest)"
fi

if [[ ! "$setup_claude" =~ ^[Nn]$ ]]; then
    echo "   [OK] Claude Desktop - CONFIGURE"
fi

echo "   [ ] Claude CLI (configurez ANTHROPIC_API_KEY)"

if command -v copilot &> /dev/null; then
    if [[ ! "$setup_copilot" =~ ^[Nn]$ ]]; then
        echo "   [OK] Copilot CLI - CONFIGURE"
        echo "       Config MCP: ~/.config/github-copilot/mcp_servers.json"
        echo "       Usage CLI: ./mcp_cli.sh"
    else
        echo "   [ ] Copilot CLI (configurez avec: ./setup.sh)"
    fi
else
    echo "   [ ] Copilot CLI (binaire 'copilot' non trouvé)"
fi
echo ""

if [[ "$use_venv" =~ ^[Oo]$ ]]; then
    echo "[INFO] Pour reactiver le venv :"
    echo "   ./activate.sh"
    echo ""
fi

if command -v ollama &> /dev/null; then
    echo "=========================================================="
    echo "   Installation terminee - Vous etes pret !"
    echo "=========================================================="
    echo ""
    if [[ ! "$setup_claude" =~ ^[Nn]$ ]]; then
        echo "[!] Claude Desktop : Redemarrez l'application"
    fi
    echo "[INFO] Interface Gradio : ./run.sh"
    echo ""
fi
