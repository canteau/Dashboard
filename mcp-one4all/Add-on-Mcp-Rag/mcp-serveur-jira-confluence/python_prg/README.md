# Scripts Python - Confluence MCP

Ce répertoire contient tous les scripts Python du projet Confluence MCP.

## 📁 Contenu

### Serveurs MCP

- **`mcp/confluence_mcp_server.py`** - Serveur MCP stdio pour Claude Desktop
  - Fournit 24 outils MCP via stdio
  - Utilisé par Claude Desktop (configuration dans `~/.config/Claude/claude_desktop_config.json`)
  
- **`confluence_http_server.py`** - Serveur MCP HTTP
  - API REST sur le port 5000
  - Utilisé par les agents externes (Ollama, Copilot CLI, etc.)
  - Endpoints: `/api/tools`, `/api/confluence/*`

### Interfaces utilisateur

- **`gradio_unified_agent.py`** - Interface web Gradio
  - Port 7860
  - Support Ollama (local) + Copilot CLI
  - Utilise le serveur MCP HTTP en arrière-plan

- **`copilot_local_agent.py`** - Agent Python pour Copilot
  - Intègre directement les outils MCP
  - Mode interactif et mode question/réponse
  - Wrapper: `setup_os/linux/copilot_local.sh`

### Utilitaires

- **`test_connection.py`** - Test de connexion Confluence
  - Vérifie l'authentification
  - Teste les appels API
  - Lance via: `./run.sh` (Option 3)

## ⚙️ Configuration

Tous les scripts utilisent `config/confluence_config.json` à la racine du projet.

Les chemins sont calculés dynamiquement :
```python
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG_FILE = os.path.join(PROJECT_ROOT, "config", "confluence_config.json")
```

## 🚀 Utilisation

**Ne lancez PAS directement ces scripts !**

Utilisez les lanceurs à la racine :
```bash
./run.sh          # Menu principal (Linux)
run.bat           # Menu principal (Windows)
```

Les scripts shell/batch dans `setup_os/` appellent ces Python avec les bons chemins.

## 📝 Notes

- Les scripts sont indépendants de l'OS (pas de chemins en dur)
- Les imports entre scripts fonctionnent (même répertoire)
- La configuration est partagée entre tous les scripts
- Les logs sont dans `/tmp/` (Linux) ou temp Windows
