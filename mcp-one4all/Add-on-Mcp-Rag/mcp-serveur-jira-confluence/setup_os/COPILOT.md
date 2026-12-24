# GitHub Copilot CLI avec MCP (Confluence & Jira)

Ce guide explique comment utiliser GitHub Copilot CLI avec vos serveurs MCP Confluence **et** Jira.

---

## Installation

### Prérequis

1. Le binaire `copilot` doit être installé et accessible dans le PATH :
```bash
# Vérifier si copilot est installé
which copilot
copilot --version

# Le binaire doit être accessible (exemple)
# /home/votre-user/.local/bin/copilot
```

2. Si le binaire n'est pas trouvé, vérifiez votre installation GitHub Copilot CLI ou ajoutez-le au PATH :
```bash
# Ajouter au PATH si nécessaire
export PATH="$HOME/.local/bin:$PATH"
```

---

## Configuration automatique

Le script `setup.sh` détecte automatiquement Copilot CLI et propose la configuration :

```bash
./setup.sh
```

Répondez **"O"** (Oui) à la question :
```
Créer un wrapper MCP pour Copilot CLI ? (O/n) :
```

Cela créera le fichier `copilot_mcp_wrapper.sh` qui gère l'intégration et prend désormais en charge
les deux serveurs (Confluence + Jira).

---

## Utilisation

### 1. Démarrer le serveur MCP HTTP

Le wrapper gère automatiquement le serveur MCP :

```bash
./copilot_mcp_wrapper.sh start
```

**Sortie attendue :**
```
[INFO] Démarrage du serveur MCP HTTP...
[OK] Serveur MCP HTTP actif (PID: 12345)
[INFO] URL: http://localhost:5000
[INFO] Logs: /tmp/mcp_server.log
```

### 2. Vérifier les outils disponibles

```bash
./copilot_mcp_wrapper.sh tools
```

**Exemple de sortie :**
```json
{
  "tools": [
    {
      "name": "confluence_search",
      "description": "Recherche du contenu dans Confluence avec CQL"
    },
    {
      "name": "jira_search",
      "description": "Recherche de tickets Jira avec JQL"
    },
    ...
  ]
}
```

### 3. Poser des questions avec contexte MCP

```bash
./copilot_mcp_wrapper.sh ask "Recherche les pages modifiées cette semaine dans l'espace DEV"
```

Le wrapper :
1. Informe Copilot CLI des outils MCP disponibles (Confluence + Jira)
2. Passe votre question avec le contexte
3. Copilot peut suggérer d'utiliser les API MCP

### 4. Arrêter le serveur MCP

```bash
./copilot_mcp_wrapper.sh stop
```

---

## Commandes disponibles

| Commande | Description |
|----------|-------------|
| `./copilot_mcp_wrapper.sh start` | Démarre le serveur MCP HTTP sur port 5000 |
| `./copilot_mcp_wrapper.sh stop` | Arrête le serveur MCP HTTP |
| `./copilot_mcp_wrapper.sh restart` | Redémarre le serveur MCP HTTP |
| `./copilot_mcp_wrapper.sh tools` | Affiche tous les outils MCP disponibles |
| `./copilot_mcp_wrapper.sh ask "..."` | Pose une question à Copilot avec contexte MCP |
| `./copilot_mcp_wrapper.sh` | Affiche le menu d'aide |

---

## Exemples d'utilisation

### Rechercher dans Confluence

```bash
./copilot_mcp_wrapper.sh ask "Comment rechercher les pages Confluence contenant 'API' dans l'espace TECH ?"
```

### Rechercher dans Jira

```bash
./copilot_mcp_wrapper.sh ask "Comment trouver les tickets Jira du projet ABC qui sont ouverts depuis plus de 30 jours ?"
```

### Créer une page Confluence

```bash
./copilot_mcp_wrapper.sh ask "Comment créer une page Confluence dans l'espace DEV avec le titre 'Notes de réunion' ?"
```

### Lister les espaces Confluence

```bash
./copilot_mcp_wrapper.sh ask "Comment voir tous les espaces Confluence disponibles ?"
```

---

## Utilisation directe avec Copilot CLI

Si vous préférez utiliser Copilot CLI directement sans le wrapper :

```bash
# 1. Démarrer le serveur MCP manuellement
python3 confluence_http_server.py &

# 2. Utiliser Copilot CLI
gh copilot suggest "Recherche Confluence avec API HTTP sur localhost:5000"

# 3. Consulter les outils disponibles
curl http://localhost:5000/api/tools
```

---

## Appels API directs

Vous pouvez aussi appeler directement l'API MCP HTTP :

### Exemple : Rechercher dans Confluence

```bash
curl -X POST http://localhost:5000/api/confluence/search \
  -H "Content-Type: application/json" \
  -d '{
    "cql": "type=page AND space=DEV",
    "limit": 10
  }'
```

### Exemple : Rechercher dans Jira

```bash
curl -X POST http://localhost:5000/api/jira/search \
  -H "Content-Type: application/json" \
  -d '{
    "jql": "project = ABC AND status = \"To Do\"",
    "limit": 5
  }'
```

### Exemple : Tester la connexion Confluence

```bash
curl http://localhost:5000/api/confluence/test_connection
```

### Exemple : Tester la connexion Jira

```bash
curl http://localhost:5000/api/jira/test
```

---

## Architecture

```
┌─────────────────────┐
│  Copilot CLI (gh)   │
│  (via wrapper)      │
```
