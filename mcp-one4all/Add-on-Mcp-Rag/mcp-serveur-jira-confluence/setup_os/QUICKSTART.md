# Démarrage Rapide - Copilot CLI + MCP

Guide ultra‑rapide pour utiliser Copilot CLI avec vos outils MCP Confluence **et** Jira en mode local.

---

## ⚡ Démarrage en 2 commandes

```bash
# 1. Installer les dépendances (si pas déjà fait)
./setup.sh

# 2. Lancer le mode interactif (agent local)
./copilot_local.sh chat
```

**C'est tout !** 🎉

---

## 🎯 Commandes essentielles

### Mode LOCAL (recommandé)

```bash
# Mode interactif (chat)
./copilot_local.sh chat

# Question unique
./copilot_local.sh ask "votre question"

# Liste les outils MCP
./copilot_local.sh tools

# Test Confluence & Jira
./copilot_local.sh test
```

### Mode HTTP (pour autres agents)

```bash
# Démarrer le serveur HTTP
./copilot_mcp_wrapper.sh start

# Utiliser Copilot via HTTP
./copilot_mcp_wrapper.sh ask "votre question"
```

---

## 💡 Exemples pratiques

### Rechercher dans Confluence

```bash
./copilot_local.sh ask "Recherche les pages modifiées cette semaine dans DEV"
```

### Recherche Jira

```bash
./copilot_local.sh ask "Liste les tickets Jira du projet ABC" 
```

### Lister les espaces

```bash
./copilot_local.sh ask "Liste tous les espaces Confluence disponibles"
```

### Créer une page

```bash
./copilot_local.sh ask "Crée une page dans l'espace TEST avec le titre Notes"
```

---

## 🔧 Configuration minimale

1. **Confluence** (obligatoire)
   ```bash
   nano config/confluence_config.json
   ```

   Ajoutez :
   - `base_url` : URL Confluence
   - `email` : Votre email
   - `api_token` : Token API Confluence

2. **Jira** (optionnel mais recommandé)
   ```bash
   nano config/jira_config.json
   ```

   Ajoutez :
   - `base_url` : URL Jira
   - `email` : Votre email
   - `api_token` : Token API Jira

3. **Copilot CLI** (obligatoire)
   ```bash
   which copilot  # Doit afficher le chemin
   ```

---

## 📚 Documentation complète

- **[AGENT_LOCAL.md](../python_prg/AGENT_LOCAL.md)** - Mode local détaillé ⭐
- **[COPILOT.md](./COPILOT.md)** - Mode HTTP
- **[COMMANDES.md](./COMMANDES.md)** - Aide‑mémoire des commandes

---

## 🆚 Local vs HTTP

| Mode | Wrapper | Commande | Usage |
|------|---------|----------|-------|
| **Local** (recommandé) | `copilot_local.sh` | `./copilot_local.sh chat` | Copilot uniquement |
| **HTTP** | `copilot_mcp_wrapper.sh` | `./copilot_mcp_wrapper.sh start` | Tous agents (Gradio, etc.) |

**Recommandation** : Utilisez le mode **local** (`copilot_local.sh`) pour Copilot (plus simple, plus rapide).

---

## ❓ Problèmes courants

### Copilot non trouvé
```bash
which copilot
# Si vide, vérifier votre installation
```

### Module fastmcp non trouvé
```bash
# Relancer le setup
./setup.sh
```

### Connexion Confluence/Jira échoue
```bash
# Tester la config
./copilot_mcp_wrapper.sh test
```

---

## 🎓 Mode interactif

Une fois dans le mode chat (`./copilot_local.sh chat`), vous avez accès à :

- `/tools` - Liste les outils MCP
- `/test` - Test connexion Confluence & Jira
- `/help` - Affiche l'aide
- `/quit` - Quitter

---

**Prêt à commencer ?** Lancez `./copilot_local.sh chat` ! 🚀
