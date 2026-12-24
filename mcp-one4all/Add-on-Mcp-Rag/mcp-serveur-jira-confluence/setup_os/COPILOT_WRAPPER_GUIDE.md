# Guide Wrapper Copilot MCP

Guide d'utilisation du wrapper `copilot_mcp_wrapper.sh` pour utiliser GitHub Copilot CLI avec les outils MCP Confluence **et Jira**.

---

## 🎯 Objectif

Ce wrapper permet d'utiliser **GitHub Copilot CLI** avec les **outils MCP Confluence et Jira** en mode HTTP.

**Important** : Ce wrapper suppose que le serveur MCP HTTP est **déjà lancé** via `./run.sh`.

---

## 📋 Prérequis

### 1. Serveur MCP HTTP actif

Le serveur MCP doit être lancé sur le port 5000 :

```bash
# Dans un terminal
./run.sh
# Choisir: 1 - Serveur MCP HTTP (Confluence + Jira)
```

### 2. Copilot CLI installé

```bash
# Vérifier
copilot --version

# Si non installé, consultez la documentation GitHub Copilot CLI
```

---

## 🚀 Utilisation

### Afficher les outils MCP disponibles

```bash
./copilot_mcp_wrapper.sh tools
```

**Sortie exemple** :
```json
{
  "tools": [
    {
      "name": "confluence_search",
      "method": "GET",
      "endpoint": "/api/confluence/search",
      "description": "Recherche dans Confluence avec CQL"
    },
    {
      "name": "jira_search",
      "method": "POST",
      "endpoint": "/api/jira/search",
      "description": "Recherche dans Jira avec JQL"
    },
    ...
  ]
}
```

### Poser une question à Copilot avec contexte MCP

```bash
./copilot_mcp_wrapper.sh ask "Recherche les 5 dernières pages dans l'espace DEV"
```

Le wrapper :
1. ✅ Vérifie que le serveur MCP est actif
2. 📝 Ajoute le contexte MCP à la question (Confluence + Jira)
3. 🤖 Appelle Copilot CLI en mode interactif
4. 💬 Copilot peut utiliser les outils MCP via l'API HTTP

---

## ⚠️ Gestion des erreurs

### Serveur MCP non disponible

```bash
$ ./copilot_mcp_wrapper.sh ask "test"

[ERREUR] Serveur MCP HTTP non disponible
[INFO] Démarrez-le avec: ./run.sh (Choix 1)
```

**Solution** : Démarrez le serveur MCP dans un autre terminal :
```bash
./run.sh
# Choix 1
```

### Copilot CLI non trouvé

```bash
[ERREUR] GitHub Copilot CLI non trouvé
Le binaire 'copilot' n'est pas dans le PATH
```

**Solution** : Installez ou ajoutez Copilot CLI au PATH :
```bash
export PATH="$HOME/.local/bin:$PATH"
```

---

## 📊 Architecture

```
┌─────────────────┐
│  Terminal 1     │
│  ./run.sh       │ ──> Serveur MCP HTTP (port 5000)
└─────────────────┘

┌─────────────────┐
│  Terminal 2     │
│  wrapper.sh ask │ ──> Vérifie MCP ──> Copilot CLI ──> API MCP
└─────────────────┘
```

---

## 🔄 Workflow complet

### Étape 1 : Démarrer le serveur MCP

```bash
# Terminal 1
./run.sh
# Choisir: 1 - Serveur MCP HTTP
# Le serveur démarre sur http://localhost:5000
```

### Étape 2 : Vérifier les outils disponibles

```bash
# Terminal 2
./copilot_mcp_wrapper.sh tools
```

### Étape 3 : Utiliser Copilot avec MCP

```bash
# Terminal 2
./copilot_mcp_wrapper.sh ask "Liste les espaces Confluence"
```

---

## 💡 Différences avec les autres modes

| Mode | Serveur MCP | Outils | Commande |
|------|-------------|--------|----------|
| **Wrapper HTTP** | Requis (./run.sh) | Via API HTTP (Confluence + Jira) | `./copilot_mcp_wrapper.sh ask` |
| **Agent Local** | Non requis | Intégrés localement | `./copilot_local.sh chat` |
| **Gradio** | Requis pour Ollama, pas pour Copilot | Intégrés | Interface web |

---

## 📚 Commandes disponibles

```bash
# Menu d'aide
./copilot_mcp_wrapper.sh

# Afficher les outils MCP
./copilot_mcp_wrapper.sh tools

# Poser une question
./copilot_mcp_wrapper.sh ask "votre question"
```

---

## 🎨 Avantages

✅ **Simple** : Juste 2 commandes (tools, ask)
✅ **Léger** : Pas de gestion de serveur dans le wrapper
✅ **Source unique** : Le serveur est géré uniquement via `run.sh`
✅ **Sécurisé** : Vérifie que le serveur est actif avant d'appeler Copilot

---

## 🔗 Voir aussi

- [AGENT_LOCAL.md](../python_prg/AGENT_LOCAL.md) - Mode local Copilot (sans serveur HTTP)
- [COPILOT.md](./COPILOT.md) - Documentation complète Copilot CLI
- [GRADIO.md](../python_prg/GRADIO.md) - Interface web avec Copilot
- [README.md](../README.md) - Documentation générale

---

**Note** : Ce wrapper est conçu pour être **simple et sans redondance**. Le démarrage du serveur MCP se fait uniquement via `./run.sh`.
