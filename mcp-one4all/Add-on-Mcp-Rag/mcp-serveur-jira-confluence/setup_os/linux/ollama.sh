#!/bin/bash
# Script de gestion Ollama pour Confluence MCP
# Toutes les opérations liées à Ollama sont centralisées ici

set -e

OLLAMA_URL="http://localhost:11434"
DEFAULT_MODEL="llama3.2:latest"

# Couleurs pour l'affichage
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Fonction d'aide
show_help() {
    cat << EOF
Usage: ./ollama.sh [COMMANDE] [OPTIONS]

Commandes disponibles:
  install              Installe Ollama sur le système
  status               Vérifie si Ollama est disponible (exit 0 si OK)
  start                Démarre le service Ollama
  stop                 Arrête le service Ollama
  config               Affiche la configuration actuelle
  edit-config          Ouvre l'éditeur pour modifier la configuration
  preload MODEL        Précharge un modèle en mémoire
  pull MODEL           Télécharge un modèle
  list                 Liste les modèles installés
  test MODEL           Teste un modèle avec une requête simple
  info MODEL           Affiche les infos d'un modèle
  check-model MODEL    Vérifie si un modèle est installé (exit 0 si OK)

Exemples:
  ./ollama.sh status
  ./ollama.sh config
  ./ollama.sh edit-config
  ./ollama.sh preload qwen2.5:1.5b
  ./ollama.sh pull llama3.2:3b
  ./ollama.sh test qwen2.5:1.5b

Fichier de configuration:
  config/ollama_config.txt     Configuration au format cle=valeur
EOF
}

# Charge la configuration depuis ollama_config.txt
load_ollama_config() {
    local config_file=""

    # Chercher le fichier de config dans plusieurs emplacements
    if [ -f "$(dirname "$0")/../../config/ollama_config.txt" ]; then
        config_file="$(dirname "$0")/../../config/ollama_config.txt"
    elif [ -f "config/ollama_config.txt" ]; then
        config_file="config/ollama_config.txt"
    else
        echo -e "${YELLOW}[INFO] Fichier de configuration ollama_config.txt non trouvé, utilisation des valeurs par défaut${NC}"
        return 0
    fi

    echo -e "${YELLOW}[INFO] Chargement de la configuration depuis: ${config_file}${NC}"

    # Lire le fichier ligne par ligne
    while IFS='=' read -r key value; do
        # Ignorer les lignes vides et les commentaires
        [[ -z "$key" || "$key" =~ ^#.* ]] && continue

        # Supprimer les espaces autour de la clé et de la valeur
        key=$(echo "$key" | xargs)
        value=$(echo "$value" | xargs)

        # Gestion spéciale pour OLLAMA_NUM_THREADS=auto
        if [ "$key" = "OLLAMA_NUM_THREADS" ] && [ "$value" = "auto" ]; then
            value=$(expr $(nproc) - 2)
            echo "  - ${key}: auto → ${value} (CPU cores - 2)"
        else
            echo "  - ${key}: ${value}"
        fi

        # Exporter la variable
        export "$key=$value"
    done < "$config_file"

    echo -e "${GREEN}[OK] Configuration Ollama chargée${NC}"
}

# Vérifie si Ollama est installé
is_installed() {
    command -v ollama &> /dev/null
}

# Vérifie si le serveur Ollama est actif
is_running() {
    curl -s "${OLLAMA_URL}/api/tags" > /dev/null 2>&1
}

# Installe Ollama
install_ollama() {
    echo -e "${YELLOW}[INFO] Installation d'Ollama...${NC}"

    if is_installed; then
        echo -e "${GREEN}[OK] Ollama est déjà installé${NC}"
        ollama --version
        return 0
    fi

    echo "[INFO] Téléchargement et installation..."
    curl -fsSL https://ollama.ai/install.sh | sh

    if is_installed; then
        echo -e "${GREEN}[OK] Ollama installé avec succès${NC}"
        ollama --version
    else
        echo -e "${RED}[ERREUR] L'installation a échoué${NC}"
        return 1
    fi
}

# Vérifie le statut d'Ollama
check_status() {
    if ! is_installed; then
        echo -e "${RED}[ERREUR] Ollama n'est pas installé${NC}"
        return 1
    fi

    if ! is_running; then
        echo -e "${YELLOW}[ATTENTION] Ollama est installé mais pas actif${NC}"
        return 2
    fi

    echo -e "${GREEN}[OK] Ollama est actif${NC}"
    return 0
}

# Démarre le service Ollama
start_ollama() {
    if is_running; then
        echo -e "${GREEN}[OK] Ollama est déjà actif${NC}"
        return 0
    fi

    if ! is_installed; then
        echo -e "${RED}[ERREUR] Ollama n'est pas installé. Utilisez: ./ollama.sh install${NC}"
        return 1
    fi

    # Charger la configuration depuis ollama_config.txt
    load_ollama_config

    echo -e "${YELLOW}[INFO] Démarrage d'Ollama...${NC}"
    ollama serve > /dev/null 2>&1 &

    # Attendre que le service démarre
    for i in {1..10}; do
        sleep 1
        if is_running; then
            echo -e "${GREEN}[OK] Ollama démarré avec succès${NC}"
            return 0
        fi
    done

    echo -e "${RED}[ERREUR] Ollama n'a pas pu démarrer${NC}"
    return 1
}

# Arrête le service Ollama
stop_ollama() {
    if ! is_running; then
        echo -e "${YELLOW}[INFO] Ollama n'est pas actif${NC}"
        return 0
    fi

    echo -e "${YELLOW}[INFO] Arrêt d'Ollama...${NC}"
    pkill -f "ollama serve" || true

    sleep 2

    if ! is_running; then
        echo -e "${GREEN}[OK] Ollama arrêté${NC}"
    else
        echo -e "${RED}[ERREUR] Impossible d'arrêter Ollama${NC}"
        return 1
    fi
}

# Liste les modèles installés
list_models() {
    if ! is_running; then
        echo -e "${RED}[ERREUR] Ollama n'est pas actif${NC}"
        return 1
    fi

    echo -e "${YELLOW}[INFO] Modèles installés:${NC}"
    ollama list
}

# Télécharge un modèle
pull_model() {
    local model="${1:-$DEFAULT_MODEL}"

    if ! is_running; then
        echo -e "${RED}[ERREUR] Ollama n'est pas actif. Utilisez: ./ollama.sh start${NC}"
        return 1
    fi

    echo -e "${YELLOW}[INFO] Téléchargement du modèle ${model}...${NC}"
    ollama pull "$model"

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}[OK] Modèle ${model} téléchargé avec succès${NC}"
    else
        echo -e "${RED}[ERREUR] Échec du téléchargement de ${model}${NC}"
        return 1
    fi
}

# Vérifie si un modèle est installé
check_model() {
    local model="${1:-$DEFAULT_MODEL}"

    if ! is_running; then
        return 1
    fi

    ollama list | grep -q "^${model}" && return 0 || return 1
}

# Précharge un modèle en mémoire
preload_model() {
    local model="${1:-$DEFAULT_MODEL}"

    if ! is_running; then
        echo -e "${RED}[ERREUR] Ollama n'est pas actif${NC}"
        return 1
    fi

    if ! check_model "$model"; then
        echo -e "${YELLOW}[ATTENTION] Modèle ${model} non installé. Téléchargement...${NC}"
        pull_model "$model" || return 1
    fi

    echo -e "${YELLOW}[INFO] Préchargement du modèle ${model} en mémoire (6 threads CPU)...${NC}"

    # Envoyer une requête simple pour charger le modèle
    curl -s "${OLLAMA_URL}/api/chat" \
        -d '{
            "model": "'"${model}"'",
            "messages": [{"role": "user", "content": "test"}],
            "stream": false,
            "options": {
                "num_thread": 6
            }
        }' > /dev/null 2>&1

    if [ $? -eq 0 ]; then
        echo -e "${GREEN}[OK] Modèle ${model} chargé en mémoire${NC}"
    else
        echo -e "${RED}[ERREUR] Échec du préchargement de ${model}${NC}"
        return 1
    fi
}

# Teste un modèle
test_model() {
    local model="${1:-$DEFAULT_MODEL}"

    if ! is_running; then
        echo -e "${RED}[ERREUR] Ollama n'est pas actif${NC}"
        return 1
    fi

    echo -e "${YELLOW}[INFO] Test du modèle ${model} (6 threads CPU)...${NC}"

    response=$(curl -s "${OLLAMA_URL}/api/chat" \
        -d '{
            "model": "'"${model}"'",
            "messages": [{"role": "user", "content": "Réponds juste: OK"}],
            "stream": false,
            "options": {
                "num_thread": 6
            }
        }')

    if [ $? -eq 0 ] && echo "$response" | grep -q "OK"; then
        echo -e "${GREEN}[OK] Le modèle ${model} fonctionne correctement${NC}"
        echo "Réponse: $(echo "$response" | jq -r '.message.content' 2>/dev/null || echo "$response")"
    else
        echo -e "${RED}[ERREUR] Le modèle ${model} ne répond pas correctement${NC}"
        return 1
    fi
}

# Affiche les informations d'un modèle
show_model_info() {
    local model="${1:-$DEFAULT_MODEL}"

    if ! is_running; then
        echo -e "${RED}[ERREUR] Ollama n'est pas actif${NC}"
        return 1
    fi

    echo -e "${YELLOW}[INFO] Informations du modèle ${model}:${NC}"
    ollama show "$model"
}

# Affiche la configuration actuelle
show_config() {
    local config_file=""

    # Chercher le fichier de config
    if [ -f "$(dirname "$0")/../../config/ollama_config.txt" ]; then
        config_file="$(dirname "$0")/../../config/ollama_config.txt"
    elif [ -f "config/ollama_config.txt" ]; then
        config_file="config/ollama_config.txt"
    else
        echo -e "${RED}[ERREUR] Fichier de configuration non trouvé${NC}"
        return 1
    fi

    echo -e "${YELLOW}==============================================\n  Configuration Ollama\n==============================================${NC}"
    echo -e "Fichier: ${GREEN}${config_file}${NC}\n"

    # Lire et afficher avec calcul pour "auto"
    while IFS= read -r line; do
        # Ignorer les lignes vides
        if [[ -z "$line" ]]; then
            echo ""
            continue
        fi

        # Afficher les commentaires en entier
        if [[ "$line" =~ ^#.* ]]; then
            echo -e "${YELLOW}${line}${NC}"
            continue
        fi

        # Parser les lignes cle=valeur
        if [[ "$line" =~ ^([^=]+)=(.*)$ ]]; then
            key="${BASH_REMATCH[1]}"
            value="${BASH_REMATCH[2]}"

            # Supprimer les espaces
            key=$(echo "$key" | xargs)
            value=$(echo "$value" | xargs)

            # Afficher avec calcul pour auto
            if [ "$key" = "OLLAMA_NUM_THREADS" ] && [ "$value" = "auto" ]; then
                calculated=$(expr $(nproc) - 2)
                echo -e "${GREEN}${key}${NC}=${value} ${YELLOW}(→ ${calculated} threads)${NC}"
            else
                echo -e "${GREEN}${key}${NC}=${value}"
            fi
        fi
    done < "$config_file"

    echo ""
    echo -e "${YELLOW}==============================================\nPour modifier: ./ollama.sh edit-config\n==============================================${NC}"
}

# Édite la configuration
edit_config() {
    local config_file=""

    # Chercher le fichier de config
    if [ -f "$(dirname "$0")/../../config/ollama_config.txt" ]; then
        config_file="$(dirname "$0")/../../config/ollama_config.txt"
    elif [ -f "config/ollama_config.txt" ]; then
        config_file="config/ollama_config.txt"
    else
        echo -e "${RED}[ERREUR] Fichier de configuration non trouvé${NC}"
        return 1
    fi

    # Détecter l'éditeur
    local editor="${EDITOR:-nano}"

    echo -e "${YELLOW}[INFO] Ouverture de ${config_file} avec ${editor}${NC}"
    echo -e "${YELLOW}[INFO] Après modification, redémarrez Ollama pour appliquer les changements:${NC}"
    echo -e "       ${GREEN}./ollama.sh stop && ./ollama.sh start${NC}\n"

    $editor "$config_file"

    echo ""
    echo -e "${GREEN}[OK] Édition terminée${NC}"
    echo -e "${YELLOW}[INFO] N'oubliez pas de redémarrer Ollama si nécessaire${NC}"
}

# Fonction principale
main() {
    case "${1:-}" in
        install)
            install_ollama
            ;;
        status)
            check_status
            ;;
        start)
            start_ollama
            ;;
        stop)
            stop_ollama
            ;;
        config)
            show_config
            ;;
        edit-config)
            edit_config
            ;;
        preload)
            preload_model "$2"
            ;;
        pull)
            pull_model "$2"
            ;;
        list)
            list_models
            ;;
        test)
            test_model "$2"
            ;;
        info)
            show_model_info "$2"
            ;;
        check-model)
            check_model "$2"
            exit $?
            ;;
        help|--help|-h)
            show_help
            ;;
        *)
            echo -e "${RED}[ERREUR] Commande inconnue: $1${NC}"
            echo ""
            show_help
            exit 1
            ;;
    esac
}

# Exécution
main "$@"
