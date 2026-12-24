# Aide-mémoire - Commandes Copilot + MCP

Ce document récapitule les commandes utiles pour travailler avec Copilot, MCP Confluence et Jira.

## 🎯 Mode LOCAL (Recommandé pour Copilot)

### Wrapper : `./copilot_local.sh`

```bash
# Mode interactif (session chat)
./copilot_local.sh chat

# Question unique
./copilot_local.sh ask "votre question ici"

# Liste des outils MCP
./copilot_local.sh tools

# Test connexion Confluence & Jira
./copilot_local.sh test

# Afficher le menu d'aide
./copilot_local.sh
```

### Agent Python direct : `python3 copilot_local_agent.py`

```bash
# Mode interactif
python3 copilot_local_agent.py -i

# Question unique
python3 copilot_local_agent.py -q "votre question"

# Liste des outils
python3 copilot_local_agent.py --list-tools

# Test connexion
python3 copilot_local_agent.py --test
```

---

## 🌐 Mode HTTP (Pour Gradio, Ollama, etc.)

### Wrapper : `./copilot_mcp_wrapper.sh`

```bash
# Démarrer le serveur HTTP (port 5000)
./copilot_mcp_wrapper.sh start

# Arrêter le serveur HTTP
./copilot_mcp_wrapper.sh stop

# Redémarrer le serveur HTTP
./copilot_mcp_wrapper.sh restart

# Question via HTTP
./copilot_mcp_wrapper.sh ask "votre question"

# Liste des outils (via serveur HTTP)
./copilot_mcp_wrapper.sh tools
```

### Serveur HTTP direct

```bash
# Démarrer le serveur
python3 confluence_http_server.py

# Endpoints disponibles :
# - http://localhost:5000/health
# - http://localhost:5000/api/tools
# - http://localhost:5000/api/tools/{tool_name}
```

---

## 📚 Menu principal

```bash
# Menu avec toutes les options
./run.sh
```

Choix :
- **1** - Serveur MCP HTTP (port 5000)
- **2** - Interface Gradio (port 7860)
- **3** - Test connexion Confluence

---

## 🔧 Configuration

```bash
# Éditer la config Confluence
nano config/confluence_config.json

# Éditer la config Jira
nano config/jira_config.json

# Créer/éditer les variables d'environnement
cp config/.env.example config/.env
nano config/.env
```

---

## 🚀 Setup initial

```bash
# Installation complète
./setup.sh

# Activer le venv
source venv/bin/activate
# ou
./activate.sh
```

---

## 🔍 Outils MCP disponibles

Les outils accessibles pour Confluence **et** Jira :

1. `confluence_test_connection` - Test connexion Confluence
2. `confluence_search` - Recherche avec CQL
3. `confluence_get_page` - Récupérer une page
4. `confluence_list_spaces` - Lister les espaces
5. `confluence_get_space` - Infos d'un espace
6. `confluence_create_page` - Créer une page
7. `confluence_update_page` - Modifier une page
8. `confluence_get_page_children` - Pages enfants
9. `confluence_create_page_from_file` - Page depuis fichier
10. `jira_test` - Test connexion Jira
11. `jira_search` - Recherche Jira (JQL)
12. `jira_search_issues` - Recherche issues Jira
13. `file_create` - Créer fichier local
14. `file_read` - Lire fichier local
15. `file_list` - Lister fichiers

---

## 💡 Exemples rapides

```bash
# Mode local interactif
./copilot_local.sh chat

# Rechercher dans Confluence
./copilot_local.sh ask "Recherche pages modifiées cette semaine dans DEV"

# Rechercher dans Jira
./copilot_local.sh ask "Recherche tickets Jira du projet ABC ouverts depuis 1 mois"

# Lister espaces
./copilot_local.sh ask "Liste tous les espaces Confluence disponibles"

# Créer une page
./copilot_local.sh ask "Crée une page dans TEST avec titre Notes"

# Test rapide
./copilot_local.sh test
```

---

## 🆚 Comparaison rapide

| Besoin | Commande |
|--------|----------|
| Copilot seul | `./copilot_local.sh chat` |
| Gradio/Interface web | `./run.sh` → choix 2 |
| API REST externe | `./copilot_mcp_wrapper.sh start` |
| Test Confluence/Jira | `./copilot_local.sh test` |

---

## 📖 Documentation

- `QUICKSTART.md` - Démarrage rapide ⭐
- `AGENT_LOCAL.md` - Guide complet agent local
- `COPILOT.md` - Mode HTTP
- `OLLAMA.md` - Documentation Ollama
- `RUN.md` - Guide run.sh détaillé
- `INSTALL.md` - Installation complète

---

## 🛟 Aide

```bash
# Menu de chaque wrapper
./copilot_local.sh
./copilot_mcp_wrapper.sh
./run.sh

# Vérifier Copilot
which copilot
copilot --version

# Logs serveur HTTP
tail -f /tmp/mcp_server.log
```