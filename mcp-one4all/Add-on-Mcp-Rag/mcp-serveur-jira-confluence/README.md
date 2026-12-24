Documentations reorganisée

**Table des matières**

- [Installation & Lancement](#installation--lancement)
- [Agents & Interfaces](#agents--interfaces)
- [Guides spécialisés](#guides-sp%C3%A9cialis%C3%A9s)
- [Documentation complète](#documentation-compl%C3%A8te)
- [Organisation](#organisation)
- [Configuration](#configuration)
  - [Confluence (obligatoire)](#confluence-obligatoire)

La documentation a été restructurée pour correspondre à l'organisation du code :

## Installation & Lancement

- **Installation** → [setup_os/INSTALL.md](setup_os/INSTALL.md)
- **Lancement** → [setup_os/RUN.md](setup_os/RUN.md)

## Agents & Interfaces

- **Gradio** → [python_prg/GRADIO.md](python_prg/GRADIO.md)
- **Agent Local Copilot** → [python_prg/AGENT_LOCAL.md](python_prg/AGENT_LOCAL.md)
- **Warnings** → [python_prg/WARNINGS.md](python_prg/WARNINGS.md)

## Guides spécialisés

- **Ollama** → [setup_os/OLLAMA.md](setup_os/OLLAMA.md)
- **Copilot CLI** → [setup_os/COPILOT.md](setup_os/COPILOT.md)
- **Quickstart** → [setup_os/QUICKSTART.md](setup_os/QUICKSTART.md)

## Documentation complète

- **Commandes** → [setup_os/COMMANDES.md](setup_os/COMMANDES.md)
- **CLI Interface** → [setup_os/mcp_cli.md](setup_os/mcp_cli.md)
- **Déploiement MCP** → [DEPLOIEMENT_MCP.md](DEPLOIEMENT_MCP.md)

---

👉 **Commencez par** : [setup_os/INSTALL.md](setup_os/INSTALL.md)

```

**Organisation** :
- **Lanceurs racine** : `setup.sh`, `run.sh` détectent l'OS et appellent les scripts correspondants dans `setup_os/`
- **Scripts OS** : Tous les scripts spécifiques (bash/batch) sont dans `setup_os/linux/` ou `setup_os/windows/`
- **Scripts Python** : Tous dans `python_prg/` (indépendants de l'OS, utilisent des chemins relatifs)

---

## Configuration

### Confluence (obligatoire)

Fichier: `config/confluence_config.json`

```json
{
  "base_url": "https://confluence.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API",
  "default_limit": 25
}
```

**Comment obtenir un token :**
1. Connectez-vous à Confluence
2. Paramètres → Sécurité → Jetons d'API
3. Créer un nouveau token
4. Copiez-le dans `confluence_config.json`

### Agent LLM Ollama (recommandé)

Ollama est l'agent LLM utilisé par l'interface Gradio. Il fonctionne localement et ne nécessite aucune clé API.

```bash
# Installation et configuration
./ollama.sh install
./ollama.sh start

# Télécharger un modèle
./ollama.sh pull llama3.2:latest
```

Consultez [setup_os/OLLAMA.md](setup_os/OLLAMA.md) pour plus de détails sur la gestion d'Ollama.

### Copilot CLI (optionnel)

Le wrapper `copilot_mcp_wrapper.sh` permet d'utiliser le serveur MCP avec GitHub Copilot CLI.

Consultez [setup_os/COPILOT.md](setup_os/COPILOT.md) pour plus de détails.

---

## Outils disponibles

### Serveur MCP (Claude Desktop)

```bash
python3 mcp/confluence_mcp_server.py
```

Fournit 24 outils MCP pour Claude Desktop :
- Recherche et navigation Confluence
- Création/modification de pages
- Gestion des espaces
- Upload et insertion d'images
- Opérations fichiers locaux

### Serveur HTTP REST

```bash
python3 confluence_http_server.py
```

API REST sur port 5000 pour agents externes :
- Compatible Ollama, Claude API, Copilot
- Endpoints documentés : GET /api/tools

### Interface Gradio

```bash
python3 gradio_unified_agent.py
```

Interface web sur port 7860 avec :
- Chat interactif
- Support Ollama (local, gratuit)
- Sélection du modèle Ollama
- Historique des conversations

---

## Agent LLM supporté

### Ollama (local, gratuit)

```bash
# Installation
./ollama.sh install

# Démarrage
./ollama.sh start

# Télécharger un modèle
./ollama.sh pull llama3.2:latest

# Utiliser dans Gradio
python3 gradio_unified_agent.py
```

**Modèles recommandés :**
- `llama3.2:latest` (3B) - Léger et rapide
- `qwen2.5:latest` (7B) - Équilibré
- `mistral:7b-instruct` (7B) - Rapide et précis

### GitHub Copilot CLI (Agent Local - Recommandé)

**Mode LOCAL** : Les outils MCP sont chargés directement, sans serveur HTTP (comme Claude Desktop).

```bash
# Vérifier que le binaire 'copilot' est installé
which copilot

# Configurer l'intégration MCP
./setup.sh
# Répondre "O" à la configuration Copilot CLI

# Mode interactif (recommandé) - Agent local
./copilot_local.sh chat

# Question unique
./copilot_local.sh ask "Recherche les pages modifiées dans DEV"

# Voir tous les outils disponibles
./copilot_local.sh tools

# Tester la connexion Confluence
./copilot_local.sh test
```

📖 **Guides** : [setup_os/QUICKSTART.md](setup_os/QUICKSTART.md) (rapide) | [python_prg/AGENT_LOCAL.md](python_prg/AGENT_LOCAL.md) (complet)

**Mode HTTP** : Pour utiliser avec Gradio ou d'autres agents, consultez [setup_os/COPILOT.md](setup_os/COPILOT.md)

### Claude Desktop (natif)

Configuration automatique via `setup.sh` ou manuelle :

**macOS :**
```bash
nano ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

**Linux :**
```bash
nano ~/.config/Claude/claude_desktop_config.json
```

Configuration :
```json
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "/chemin/vers/venv/bin/python3",
      "args": ["/chemin/vers/mcp/confluence_mcp_server.py"],
      "env": {}
    }
  }
}
```

Redémarrez Claude Desktop pour activer les outils.

---

## Démarrage rapide avec Copilot CLI

Si vous avez déjà Copilot CLI installé, utilisez l'**agent local** (recommandé) :

```bash
# 1. Lancer le setup (détecte automatiquement Copilot)
./setup.sh

# 2. Mode interactif (les outils MCP sont intégrés localement)
./copilot_local.sh chat

# Ou question directe
./copilot_local.sh ask "Recherche les pages dans l'espace DEV"
```

✨ **Avantage** : Fonctionne comme Claude Desktop - pas besoin de serveur HTTP !

📖 **Guides :** [setup_os/QUICKSTART.md](setup_os/QUICKSTART.md) (rapide) | [python_prg/AGENT_LOCAL.md](python_prg/AGENT_LOCAL.md) (complet) | [setup_os/COPILOT.md](setup_os/COPILOT.md) (HTTP)

---

## Exemples d'utilisation

### Avec Claude Desktop

Après configuration MCP, utilisez les outils directement :

```
Recherche les pages modifiées cette semaine dans l'espace DEV
```

Claude utilisera automatiquement l'outil `confluence_search`.

### Avec Gradio + Ollama

```bash
# Démarrer le serveur MCP HTTP
./run.sh  # Choisir 1

# Dans un autre terminal, démarrer Gradio
./run.sh  # Choisir 2

# Ouvrir http://localhost:7860
# Sélectionner un modèle Ollama
# Poser vos questions en français
```

---

## Dépendances

Installées automatiquement par `setup.sh` :

```
mcp>=1.0.0              # Protocol MCP
fastmcp>=0.1.0          # Framework MCP
requests>=2.31.0        # Client HTTP
gradio>=4.0.0           # Interface web
markdown>=3.5.0         # Conversion Markdown
flask>=3.0.0            # Serveur HTTP
flask-cors>=4.0.0       # Support CORS
anthropic>=0.18.0       # Claude API (optionnel)
```

---

## Dépannage

### Erreur de connexion Confluence

```bash
# Tester la connexion
./run.sh  # Choisir 3

# Vérifier la configuration
cat config/confluence_config.json
```

### Ollama ne démarre pas

```bash
# Vérifier le statut
./ollama.sh status

# Démarrer manuellement
./ollama.sh start

# Voir les logs
journalctl -u ollama -f
```

### Interface Gradio ne charge pas

```bash
# Vérifier que le serveur MCP HTTP est démarré
curl http://localhost:5000/health

# Démarrer le serveur MCP HTTP
./run.sh  # Choisir 1
```

---

## Architecture

```
┌─────────────────┐
│  Claude Desktop │ ──┐
└─────────────────┘   │
                      │ stdio
┌─────────────────┐   │
│  Copilot CLI    │   │    ┌──────────────────────┐
│  (via wrapper)  │ ──┼───>│ confluence_mcp_server│
└─────────────────┘   │    │     (stdio/HTTP)     │
                      │    └──────────────────────┘
┌─────────────────┐   │              │
│  Interface      │   │              │
│  Gradio         │ ──┤              │
│  (port 7860)    │   │              │
│  + Ollama       │   │              │
└─────────────────┘   │              │
                      │              ▼
┌─────────────────┐   │      ┌──────────────┐
│  Ollama         │ ──┘      │  Confluence  │
│  (local LLM)    │          │     API      │
└─────────────────┘          └──────────────┘
```

---

## Contribuer

Ce projet est maintenu en interne pour entreprise.

Pour toute question ou amélioration :
1. Consultez la documentation
2. Testez localement avec `./run.sh`
3. Vérifiez les logs

---

## Licence

Usage interne entreprise uniquement.
