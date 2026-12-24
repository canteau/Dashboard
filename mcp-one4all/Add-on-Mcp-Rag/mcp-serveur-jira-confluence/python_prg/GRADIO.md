# Guide Gradio - Ollama + Copilot

Interface web unifiée pour interagir avec Confluence **et Jira** via Ollama ou Copilot CLI.

Source : `gradio_unified_agent.py`

---

## 🚀 Démarrage rapide

### Option 1 : Ollama (100% local, gratuit)

> Le serveur MCP HTTP gère désormais **Confluence et Jira** (port 5000).

```bash
# 1. Démarrer Ollama
../../setup_os/linux/ollama.sh start

# 2. Démarrer le serveur MCP HTTP (port 5000)
../../run.sh  # Choisir option 1

# 3. Dans un autre terminal, lancer Gradio
../../run.sh  # Choisir option 2

# 4. Ouvrir http://localhost:7860
# 5. Sélectionner "ollama" et choisir un modèle
```

### Option 2 : Copilot CLI (GitHub, rapide)

```bash
# 1. Vérifier que Copilot CLI est installé
copilot --version

# 2. Lancer Gradio (pas besoin de serveur MCP !)
../../run.sh  # Choisir option 2

# 3. Ouvrir http://localhost:7860
# 4. Sélectionner "copilot"
```

---

## 🎯 Fonctionnalités

### ✅ Auto-acceptation des outils Copilot

L'interface Gradio utilise le flag `--allow-all-tools` pour **automatiser l'acceptation** des outils MCP.

**Plus besoin de valider manuellement !** 🎉

### 🔧 Outils MCP disponibles

**Pour Ollama** (via serveur HTTP) :
- confluence_search, confluence_get_page
- confluence_list_spaces, confluence_get_space, confluence_get_space_content
- confluence_create_page, confluence_update_page, confluence_create_page_from_file
- confluence_create_page_with_images (création + upload images en une opération)
- confluence_upload_image, confluence_list_attachments, confluence_delete_attachment
- confluence_get_image_macro
- confluence_list_pages_in_space, confluence_get_page_children
- confluence_search_pages_in_space, confluence_search_space_by_name
- confluence_parse_url
- jira_test_connection, jira_search_issues
- file_create, file_read, file_list

**Pour Copilot** (découverte automatique — mêmes outils) :
- Tous les outils Confluence (24) chargés automatiquement depuis `confluence_mcp_server.py`
- Tous les outils Jira (2) chargés automatiquement depuis `jira_mcp_server.py`
- Toute nouvelle fonction ajoutée au serveur MCP est disponible sans configuration

---

## 📊 Comparaison Ollama vs Copilot

| Critère | Ollama | Copilot CLI |
|---------|--------|-------------|
| **Coût** | 100% gratuit | Nécessite licence GitHub Copilot |
| **Vitesse** | Lent (CPU) | Rapide (cloud) |
| **Confidentialité** | 100% local | Cloud GitHub |
| **Serveur MCP** | Requis (port 5000) | Non requis (intégré) |
| **Modèles** | Choix multiples (llama3.2, qwen2.5, mistral) | GPT-4 Turbo |
| **Auto-acceptation** | N/A | ✅ Automatique (`--allow-all-tools`) |

---

## 💡 Exemples d'utilisation

### Recherche Confluence

```
Recherche les 5 dernières pages modifiées dans l'espace DEV
```

### Création de fichier

```
Crée un fichier rapport.md avec un résumé de la semaine
```

### Publication Confluence

```
Génère un rapport des dernières pages et publie-le dans l'espace TECH
```

---

## 🔍 Dépannage

### Ollama ne répond pas

```bash
# Vérifier le statut
../../setup_os/linux/ollama.sh status

# Redémarrer
../../setup_os/linux/ollama.sh restart

# Vérifier les modèles installés
../../setup_os/linux/ollama.sh list

# Télécharger un modèle léger
../../setup_os/linux/ollama.sh pull llama3.2:latest
```

### Copilot ne fonctionne pas

```bash
# Vérifier l'installation
copilot --version

# Vérifier la licence GitHub Copilot
# (doit être active sur votre compte)

# Test manuel
copilot --allow-all-tools -p "Bonjour"
```

### Serveur MCP ne démarre pas (Ollama uniquement)

```bash
# Vérifier si le port 5000 est occupé
lsof -i :5000

# Tester la connexion Confluence
python3 test_connection.py

# Démarrer manuellement
python3 confluence_http_server.py
```

---

## 📝 Logs et suivi

Tous les appels aux outils MCP sont enregistrés dans :

```
../logs/mcp_log_YYYYMMDD.log
```

Le terminal affiche également les détails de chaque appel.

---

## 🎨 Interface Gradio

L'interface propose 3 onglets :

1. **💬 Chat Agent** - Conversation avec l'IA
2. **⚙️ Configuration** - Test des services et liste des outils
3. **📚 Documentation** - Guide d'utilisation

---

## 🔐 Sécurité

### Ollama
- 100% local
- Aucune donnée envoyée à l'extérieur
- Serveur HTTP sur localhost uniquement

### Copilot CLI
- Données envoyées à GitHub/OpenAI
- Utilisez `--allow-all-tools` en toute sécurité (environnement contrôlé)
- Outils MCP chargés localement

---

## 🛠️ Architecture

```
┌─────────────────┐
│  Interface      │
│  Gradio         │  ← Vous êtes ici (gradio_unified_agent.py)
│  (port 7860)    │
└────────┬────────┘
         │
    ┌────┴─────┐
    │          │
    v          v
┌────────┐  ┌──────────────┐
│ Ollama │  │ Copilot CLI  │
│ (local)│  │ + MCP local  │
└───┬────┘  └──────────────┘
    │
    v
┌──────────────────────┐
│ Serveur MCP HTTP     │
│ (port 5000)          │
└──────────┬───────────┘
           │
           v
    ┌──────────────┐
    │  Confluence  │
    │     API      │
    └──────────────┘
```

---

**🎉 Profitez de l'interface Gradio avec Ollama ou Copilot !**
