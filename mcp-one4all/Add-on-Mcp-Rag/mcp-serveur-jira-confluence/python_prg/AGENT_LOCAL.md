# Agent Local Copilot + MCP

Intégration **locale** de Copilot CLI avec les outils MCP Confluence et Jira, similaire à Claude Desktop mais sans serveur HTTP.

Source : `copilot_local_agent.py`

---

## Concept

Au lieu de passer par un serveur HTTP, l'agent local :
- ✅ Charge directement les outils MCP dans le même processus Python
- ✅ Lance Copilot avec le contexte MCP intégré
- ✅ Fonctionne entièrement en local (comme Claude Desktop)
- ✅ Pas besoin de démarrer/arrêter un serveur

---

## Architecture

```
┌──────────────────────────────┐
│   ../../setup_os/...         │
│   copilot_mcp_wrapper.sh     │
│   (interface CLI)            │
└──────────────┬───────────────┘
               │
               ▼
┌──────────────────────────────┐
│  copilot_local_agent.py      │
│  (agent Python local)        │
│                              │
│  ┌────────────────────────┐  │
│  │  Outils MCP :          │  │
│  │  - Confluence (24)     │  │
│  │  - Jira (2)            │  │
│  └────────────────────────┘  │
│         +                     │
│  ┌────────────────────────┐  │
│  │  Copilot CLI           │  │
│  │  (subprocess)          │  │
│  └────────────────────────┘  │
└──────────────┬───────────────┘
               │
         ┌─────┴─────┐
         │           │
         ▼           ▼
    ┌──────┐    ┌──────┐
    │ Conf │    │ Jira │
    └──────┘    └──────┘
```

**Comparaison avec Claude Desktop :**
- Claude Desktop : `claude_desktop_config.json` → MCP via stdio
- Copilot + Agent : `copilot_local_agent.py` → MCP intégré localement

---

## Utilisation

### Mode Interactif (Recommandé)

Lancez une session chat avec Copilot et les outils MCP :

```bash
python3 copilot_local_agent.py -i
```

**Interface interactive :**
```
============================================================
Agent Local Copilot + MCP Confluence & Jira
============================================================

Configuration Confluence : https://confluence.example.com
Outils MCP disponibles : Confluence (24) + Jira (2)

Commandes spéciales :
  /tools    - Liste les outils MCP disponibles
  /test     - Teste la connexion Confluence & Jira
  /help     - Affiche cette aide
  /quit     - Quitter

Posez votre question (Copilot aura accès aux outils MCP) :

💬 Vous: Recherche les pages dans l'espace DEV

🤖 Copilot (avec outils MCP) :
[Réponse de Copilot avec accès aux outils...]
```

### Mode Question Unique

Posez une question directe sans session interactive :

```bash
python3 copilot_local_agent.py -q "Liste les espaces Confluence disponibles"
```

### Lister les outils MCP

Voir tous les outils disponibles :

```bash
python3 copilot_local_agent.py --list-tools
```

### Tester la connexion

Vérifier que Confluence et Jira sont accessibles :

```bash
python3 copilot_local_agent.py --test
```

---

## Arguments en ligne de commande

| Argument | Description |
|----------|-------------|
| `-i` / `--interactive` | Session interactive Copilot + MCP |
| `-q "question"` / `--question` | Question unique à Copilot |
| `--list-tools` | Liste les outils MCP disponibles |
| `--test` | Teste les connexions Confluence et Jira |
| `-h` / `--help` | Affiche l'aide |

---

## Exemples d'utilisation

### Exemple 1 : Rechercher dans Confluence

```bash
python3 copilot_local_agent.py -q "Recherche toutes les pages modifiées cette semaine dans l'espace DEV"
```

### Exemple 2 : Créer une page

```bash
python3 copilot_local_agent.py -q "Crée une page dans l'espace TEST avec le titre 'Notes'"
```

### Exemple 5 : Créer une page avec une image

```bash
python3 copilot_local_agent.py -q "Crée une page 'Rapport visuel' dans l'espace DEV avec l'image /tmp/schema.png intégrée"
```

### Exemple 3 : Lister les espaces

```bash
python3 copilot_local_agent.py -q "Quels sont les espaces Confluence disponibles ?"
```

### Exemple 4 : Recherche Jira

```bash
python3 copilot_local_agent.py -q "Recherche les tickets Jira du projet ABC"
```

---

## Avantages vs Serveur HTTP

| Critère | Agent Local | Serveur HTTP |
|---------|-------------|--------------|
| **Installation** | Aucune dépendance Flask | Nécessite Flask |
| **Démarrage** | Instantané | Faut lancer le serveur |
| **Latence** | Très faible (local) | Réseau local (faible) |
| **Sécurité** | Aucun port ouvert | Port 5000 exposé |
| **Usage** | Copilot uniquement | Tous agents (Gradio, etc.) |
| **Complexité** | Simple | Configuration réseau |
| **Outils** | Confluence (24) + Jira (2) | Confluence (24) + Jira (2) + files |

**Recommandation :** Utilisez l'agent local pour Copilot, et le serveur HTTP pour Gradio/Ollama/autres agents.

---

## Configuration

L'agent utilise la même configuration que le serveur MCP :

```bash
nano ../config/confluence_config.json
nano ../config/jira_config.json
```

**confluence_config.json** :
```json
{
  "base_url": "https://confluence.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API",
  "default_limit": 25
}
```

**jira_config.json** :
```json
{
  "base_url": "https://votre-jira.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API_JIRA",
  "default_limit": 50
}
```

---

## Dépannage

### L'agent ne trouve pas les outils MCP

```bash
# Vérifier que les fichiers MCP existent
ls -la ../mcp/confluence_mcp_server.py
ls -la ../mcp/jira_mcp_server.py

# Vérifier la configuration
cat ../config/confluence_config.json
cat ../config/jira_config.json
```

### Copilot ne répond pas

```bash
# Vérifier que le binaire existe
which copilot
copilot --version

# Tester copilot directement
copilot -p "test"
```

### Erreur d'importation Python

```bash
# Activer le venv
source ../venv/bin/activate

# Vérifier les dépendances
pip list | grep -E "mcp|fastmcp|requests"
```

---

## Comparaison avec Claude Desktop

| Fonctionnalité | Claude Desktop | Copilot + Agent Local |
|----------------|----------------|----------------------|
| **Configuration** | `claude_desktop_config.json` | `copilot_local_agent.py` |
| **Protocol** | MCP stdio natif | MCP intégré Python |
| **Outils** | Confluence (24) + Jira (2) | Confluence (24) + Jira (2) |
| **Interface** | GUI native | CLI interactive |
| **Plateforme** | Desktop app | Terminal |
| **Latence** | Très faible | Très faible |
| **Setup** | Automatique via setup.sh | Automatique via setup.sh |

**Les deux approches fonctionnent localement sans serveur HTTP !**

---

## Ressources

- **Code source** : `copilot_local_agent.py`
- **Wrapper CLI** : `../../setup_os/.../copilot_mcp_wrapper.sh`
- **Config Confluence** : `../config/confluence_config.json`
- **Config Jira** : `../config/jira_config.json`
- **Outils MCP Confluence** : `../mcp/confluence_mcp_server.py`
- **Outils MCP Jira** : `../mcp/jira_mcp_server.py`

---

**Note :** Cet agent local est spécifique à Copilot CLI. Pour Claude Desktop, utilisez la configuration MCP native.
