#!/bin/bash
# Script de lancement - Confluence & Jira MCP + Gradio

# Se placer à la racine du projet (2 niveaux au-dessus)
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
cd "$PROJECT_ROOT" || exit 1

# ===========================================================
#  Activation automatique du venv (si présent)
# ===========================================================

PYTHON_CMD="python3"

# Vérifier si le venv est déjà actif
if [ -n "$VIRTUAL_ENV" ]; then
    echo "[INFO] Environnement virtuel deja actif: $VIRTUAL_ENV"
    PYTHON_CMD="$(which python3)"
    echo "[OK] Python du venv: $PYTHON_CMD"
    echo ""
elif [ -d "venv" ] && [ -f "venv/bin/activate" ]; then
    echo "[INFO] Environnement virtuel detecte, activation en cours..."

    # Activer le venv
    source venv/bin/activate 2>/dev/null || . venv/bin/activate

    # Vérifier que l'activation a fonctionné
    if [ -n "$VIRTUAL_ENV" ]; then
        echo "[OK] Environnement virtuel active: $VIRTUAL_ENV"

        # Vérifier que le Python du venv est bien utilisé
        PYTHON_CMD="$(which python3)"
        if [[ "$PYTHON_CMD" == "$PROJECT_ROOT/venv"* ]]; then
            echo "[OK] Python du venv: $PYTHON_CMD"
        else
            echo "[ATTENTION] Le Python utilise n'est pas celui du venv"
            echo "            Attendu: $PROJECT_ROOT/venv/bin/python3"
            echo "            Trouve: $PYTHON_CMD"
            read -p "Continuer quand meme ? (o/N) : " continue_anyway
            if [[ ! "$continue_anyway" =~ ^[Oo]$ ]]; then
                exit 1
            fi
        fi
    else
        echo "[ERREUR] L'activation du venv a echoue"
        echo "         Essayez manuellement: source venv/bin/activate"
        exit 1
    fi
    echo ""
elif [ -d "venv" ]; then
    echo "[ATTENTION] Repertoire venv/ existe mais venv/bin/activate introuvable"
    echo "            Reinstallez le venv avec: ./setup_os/linux/setup.sh"
    exit 1
else
    echo "[INFO] Aucun environnement virtuel detecte, utilisation de Python systeme"
    echo ""
fi

clear
echo "=========================================================="
echo "      Confluence & Jira - Serveur MCP + Gradio"
echo "=========================================================="
echo ""
echo "Que voulez-vous lancer ?"
echo ""
echo "  1.  Serveur MCP HTTP uniquement"
echo "     --> Port 5000 | API REST pour agents externes"
echo ""
echo "  2.  MCP + Gradio (recommande)"
echo "     --> Lance automatiquement MCP HTTP + Interface Gradio"
echo "     --> Port 5000 (MCP) + Port 7860 (Gradio)"
echo ""
echo "  3.  Gradio uniquement (mode debug)"
echo "     --> Port 7860 | Sans demarrage automatique du MCP"
echo "     --> Utile pour deboguer Gradio independamment"
echo ""
echo "  4.  Test de connexion Confluence"
echo ""
echo "  5.  Test de connexion Jira"
echo ""
echo "  6.  Purger les processus Python MCP en cours"
echo "     --> Tue tous les processus Python lies aux serveurs MCP"
echo "     --> Utile si des processus sont restes actifs"
echo ""
read -p "Choix (1-6) : " choice

case $choice in
    1)
        echo ""
        echo "=========================================================="
        echo "    Lancement Serveur MCP HTTP"
        echo "=========================================================="
        echo ""
        echo " URL: http://localhost:5000"
        echo " Endpoints disponibles:"
        echo "   - POST /api/confluence/search"
        echo "   - GET  /api/confluence/spaces"
        echo "   - POST /api/confluence/page"
        echo "   - GET  /api/jira/test"
        echo "   - POST /api/jira/search"
        echo "   - POST /api/file/create"
        echo "   - POST /api/file/read"
        echo ""
        echo " Utilisez Ctrl+C pour arreter"
        echo ""

        PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/python_prg/confluence_http_server.py"
        ;;

    2)
        echo ""
        echo "=========================================================="
        echo "    Lancement MCP + Gradio"
        echo "=========================================================="
        echo ""

        # Charger le .env s'il existe
        if [ -f config/.env ]; then
            echo "[INFO] Chargement de la configuration config/.env..."
            export $(cat config/.env | grep -v '^#' | xargs)
            echo " Configuration chargée"
            echo ""
        elif [ -f .env ]; then
            # Fallback vers l'ancien emplacement pour rétrocompatibilité
            echo "[INFO] Chargement de la configuration .env..."
            export $(cat .env | grep -v '^#' | xargs)
            echo " Configuration chargée (ancien emplacement)"
            echo ""
        fi

        # Vérifier et démarrer Ollama si disponible
        echo "[INFO] Vérification d'Ollama..."
        if ./setup_os/linux/ollama.sh status > /dev/null 2>&1; then
            echo " Ollama actif"
        else
            if command -v ollama &> /dev/null; then
                echo "  Ollama installé mais pas actif"
                echo "[INFO] Démarrage d'Ollama..."
                if ./setup_os/linux/ollama.sh start > /dev/null 2>&1; then
                    echo " Ollama démarré"
                else
                    echo "  Ollama n'a pas pu démarrer"
                fi
            else
                echo "  Ollama non installé"
                echo "   Pour l'installer: ./setup_os/linux/ollama.sh install"
            fi
        fi

        echo ""

        # Créer le répertoire logs/ si nécessaire
        LOGS_DIR="$PROJECT_ROOT/logs"
        mkdir -p "$LOGS_DIR"

        # Vérifier et démarrer le serveur MCP HTTP si nécessaire
        echo "[INFO] Vérification du serveur MCP HTTP..."
        if curl -s http://localhost:5000/health > /dev/null 2>&1; then
            echo "✓ Serveur MCP HTTP déjà actif (port 5000)"
            MCP_STARTED_BY_SCRIPT=false
        else
            echo "⚠ Serveur MCP HTTP non actif"
            echo "[INFO] Démarrage automatique du serveur MCP HTTP..."

            # Démarrer le serveur en arrière-plan (supprimer les warnings)
            MCP_LOG_FILE="$LOGS_DIR/mcp_server_gradio.log"
            PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/python_prg/confluence_http_server.py" > "$MCP_LOG_FILE" 2>&1 &
            MCP_PID=$!
            MCP_STARTED_BY_SCRIPT=true

            # Attendre que le serveur démarre (max 10 secondes)
            echo -n "    Attente du démarrage"
            for i in {1..10}; do
                sleep 1
                echo -n "."
                if curl -s http://localhost:5000/health > /dev/null 2>&1; then
                    echo ""
                    echo "✓ Serveur MCP HTTP démarré (PID: $MCP_PID, port 5000)"
                    echo "  Logs: $MCP_LOG_FILE"
                    break
                fi
            done

            # Vérifier que le serveur est bien démarré
            if ! curl -s http://localhost:5000/health > /dev/null 2>&1; then
                echo ""
                echo "✗ ERREUR: Le serveur MCP n'a pas démarré"
                echo "  Vérifiez les logs: tail -f $MCP_LOG_FILE"
                if [ ! -z "$MCP_PID" ]; then
                    kill $MCP_PID 2>/dev/null
                fi
                exit 1
            fi
        fi

        echo ""
        echo "=========================================================="
        echo "    Lancement de l'Interface Gradio"
        echo "=========================================================="
        echo ""
        echo " Interface web: http://localhost:7860"
        echo " Logs et fichiers: logs/"
        echo ""
        echo " Agents disponibles:"
        if ./setup_os/linux/ollama.sh status > /dev/null 2>&1; then
            echo "    Ollama (local, gratuit)"
        else
            echo "     Ollama (non disponible)"
        fi

        if [ -n "$GITHUB_TOKEN" ]; then
            echo "    GitHub Models (GHE)"
        else
            echo "     GitHub Models (configurez GITHUB_TOKEN dans .env)"
        fi

        if [ -n "$ANTHROPIC_API_KEY" ]; then
            echo "    Claude CLI (API Anthropic)"
        else
            echo "     Claude CLI (configurez ANTHROPIC_API_KEY)"
        fi

        echo ""
        echo " Appuyez sur Ctrl+C pour arrêter"
        echo ""

        # Lancer l'interface Gradio (supprimer tous les warnings Python)
        PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/python_prg/gradio_unified_agent.py"

        # Cleanup (arrêter le serveur MCP seulement si on l'a démarré)
        echo ""
        echo "[INFO] Nettoyage..."
        if [ "$MCP_STARTED_BY_SCRIPT" = true ] && [ ! -z "$MCP_PID" ]; then
            kill $MCP_PID 2>/dev/null
            echo "✓ Serveur MCP HTTP arrêté (démarré automatiquement)"
        fi

        echo "👋 Au revoir"
        ;;

    3)
        echo ""
        echo "=========================================================="
        echo "    Lancement Gradio uniquement (mode debug)"
        echo "=========================================================="
        echo ""

        # Charger le .env s'il existe
        if [ -f config/.env ]; then
            echo "[INFO] Chargement de la configuration config/.env..."
            export $(cat config/.env | grep -v '^#' | xargs)
            echo " Configuration chargee"
            echo ""
        elif [ -f .env ]; then
            echo "[INFO] Chargement de la configuration .env..."
            export $(cat .env | grep -v '^#' | xargs)
            echo " Configuration chargee (ancien emplacement)"
            echo ""
        fi

        # Vérifier Ollama
        echo "[INFO] Verification d'Ollama..."
        if ./setup_os/linux/ollama.sh status > /dev/null 2>&1; then
            echo " Ollama actif"
        else
            echo "  Ollama non actif"
        fi

        # Vérifier le serveur MCP HTTP
        echo "[INFO] Verification du serveur MCP HTTP..."
        if curl -s http://localhost:5000/health > /dev/null 2>&1; then
            echo " Serveur MCP HTTP actif (port 5000)"
        else
            echo " ATTENTION: Serveur MCP HTTP non actif"
            echo "  L'interface Gradio necessite le serveur MCP"
            echo "  Lancez-le avec l'option 1 dans une autre fenetre"
        fi

        echo ""
        echo "=========================================================="
        echo "    Lancement de l'Interface Gradio (mode debug)"
        echo "=========================================================="
        echo ""
        echo " Interface web: http://localhost:7860"
        echo " Mode: Debug (sans demarrage auto du MCP)"
        echo ""
        echo " Appuyez sur Ctrl+C pour arreter"
        echo ""

        # Lancer l'interface Gradio
        PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/python_prg/gradio_unified_agent.py"
        ;;

    4)
        echo ""
        echo "=========================================================="
        echo "    Test de connexion Confluence"
        echo "=========================================================="
        echo ""
        PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/test/test_connection.py"
        ;;

    5)
        echo ""
        echo "=========================================================="
        echo "    Test de connexion Jira"
        echo "=========================================================="
        echo ""
        PYTHONWARNINGS=ignore "$PYTHON_CMD" "$PROJECT_ROOT/test/test_jira_mcp.py"
        ;;

    6)
        echo ""
        echo "=========================================================="
        echo "    Purge des processus Python MCP"
        echo "=========================================================="
        echo ""
        echo "[INFO] Recherche des processus Python MCP actifs..."
        echo ""

        # Rechercher les processus Python liés aux serveurs MCP
        # On cherche: confluence_http_server.py, gradio_unified_agent.py, jira_mcp_server.py, confluence_mcp_server.py
        MCP_PROCESSES=$(ps aux | grep -E "python3?.*(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)" | grep -v grep)

        if [ -z "$MCP_PROCESSES" ]; then
            echo "✓ Aucun processus Python MCP en cours d'execution"
            echo ""
            echo "Ports réseau utilisés:"
            echo ""
            if netstat -tuln 2>/dev/null | grep -q ":5000 "; then
                echo "  ⚠  Port 5000 (MCP HTTP) OCCUPE"
                echo "     Processus: $(lsof -ti:5000 2>/dev/null || echo 'inconnu')"
            else
                echo "  ✓  Port 5000 (MCP HTTP) libre"
            fi
            if netstat -tuln 2>/dev/null | grep -q ":7860 "; then
                echo "  ⚠  Port 7860 (Gradio) OCCUPE"
                echo "     Processus: $(lsof -ti:7860 2>/dev/null || echo 'inconnu')"
            else
                echo "  ✓  Port 7860 (Gradio) libre"
            fi
            echo ""
            read -p "Appuyez sur Entrée pour continuer..."
            exit 0
        fi

        echo "Processus Python MCP trouvés:"
        echo ""
        echo "$MCP_PROCESSES" | awk '{
            printf "  [PID %5s] %s", $2, $11
            for (i=12; i<=NF; i++) printf " %s", $i
            print ""
        }'
        echo ""

        # Compter le nombre de processus
        PROCESS_COUNT=$(echo "$MCP_PROCESSES" | wc -l)
        echo "Total: $PROCESS_COUNT processus"
        echo ""

        # Demander confirmation
        read -p "⚠  Voulez-vous tuer ces processus ? (o/N) : " confirm

        if [[ "$confirm" =~ ^[Oo]$ ]]; then
            echo ""
            echo "[INFO] Arrêt des processus en cours..."

            # Extraire les PIDs et les tuer
            PIDS=$(echo "$MCP_PROCESSES" | awk '{print $2}')
            KILLED_COUNT=0
            FAILED_COUNT=0

            for pid in $PIDS; do
                if kill "$pid" 2>/dev/null; then
                    echo "  ✓ Processus $pid tué"
                    KILLED_COUNT=$((KILLED_COUNT + 1))
                else
                    echo "  ✗ Impossible de tuer le processus $pid"
                    FAILED_COUNT=$((FAILED_COUNT + 1))
                fi
            done

            # Attendre un peu pour que les processus se terminent
            sleep 2

            # Vérifier s'il reste des processus récalcitrants
            REMAINING=$(ps aux | grep -E "python3?.*(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)" | grep -v grep)

            if [ -n "$REMAINING" ]; then
                echo ""
                echo "⚠  Certains processus n'ont pas pu être tués avec SIGTERM"
                echo "   Tentative avec SIGKILL (kill -9)..."
                echo ""

                REMAINING_PIDS=$(echo "$REMAINING" | awk '{print $2}')
                for pid in $REMAINING_PIDS; do
                    if kill -9 "$pid" 2>/dev/null; then
                        echo "  ✓ Processus $pid tué (SIGKILL)"
                        KILLED_COUNT=$((KILLED_COUNT + 1))
                    else
                        echo "  ✗ Impossible de tuer le processus $pid même avec SIGKILL"
                        FAILED_COUNT=$((FAILED_COUNT + 1))
                    fi
                done
            fi

            echo ""
            echo "=========================================================="
            echo "  Résumé"
            echo "=========================================================="
            echo "  Processus tués: $KILLED_COUNT"
            if [ $FAILED_COUNT -gt 0 ]; then
                echo "  Échecs: $FAILED_COUNT"
            fi
            echo ""

            # Vérifier les ports
            echo "État des ports:"
            if lsof -ti:5000 >/dev/null 2>&1; then
                echo "  ⚠  Port 5000 (MCP HTTP) toujours occupé"
            else
                echo "  ✓  Port 5000 (MCP HTTP) libre"
            fi
            if lsof -ti:7860 >/dev/null 2>&1; then
                echo "  ⚠  Port 7860 (Gradio) toujours occupé"
            else
                echo "  ✓  Port 7860 (Gradio) libre"
            fi
            echo ""
        else
            echo ""
            echo "✗ Opération annulée"
            echo ""
        fi

        read -p "Appuyez sur Entrée pour continuer..."
        ;;

    *)
        echo ""
        echo " Choix invalide. Veuillez choisir 1, 2, 3, 4, 5 ou 6."
        exit 1
        ;;
esac
