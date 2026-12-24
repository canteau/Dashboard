# Guide run.sh / run.ps1

Guide d'utilisation du script de lancement principal.

---

## 🎯 Objectif

Le script `run.sh` (Linux) ou `run.ps1` (Windows) est le **point d'entrée unique** pour démarrer les services du projet Confluence MCP.

---

## 🚀 Utilisation

### Linux
```bash
./run.sh
```

### Windows
```powershell
.\run.ps1
```

**Menu interactif** :
```
==========================================================
      Confluence & Jira - Serveur MCP + Gradio
==========================================================

Que voulez-vous lancer ?

  1.  Serveur MCP HTTP uniquement (Confluence + Jira)
     └─> Port 5000 | API REST pour agents externes

  2.  Interface Gradio Unifiée
     └─> Port 7860 | Interface web avec agents LLM
     └─> Démarre automatiquement le serveur MCP si nécessaire

  3.  Gradio uniquement (mode debug)
     └─> Sans démarrage automatique du MCP

  4.  Test de connexion Confluence

Choix (1-4) :
```

---

## 📋 Options détaillées

### Option 1 : Serveur MCP HTTP (Confluence + Jira)

**Démarre** :
- ✅ Serveur MCP HTTP sur port 5000
- ✅ API REST pour tous les agents externes (Ollama, Copilot wrapper, etc.)
- ✅ Support Confluence et Jira

**Endpoints disponibles** :
- `POST /api/confluence/search` - Recherche CQL
- `GET /api/confluence/spaces` - Liste des espaces
- `POST /api/confluence/page` - Créer une page
- `GET /api/jira/test` - Test de connexion Jira
- `POST /api/jira/search` - Recherche Jira (JQL)
- `POST /api/file/create` - Créer un fichier local
- Et plus encore...

**Logs** :
- Affichés directement dans le terminal
- Appuyez sur `Ctrl+C` pour arrêter

---

### Option 2 : Interface Gradio (Recommandé) ⭐

**Démarre automatiquement** :
1. ✅ **Serveur MCP HTTP** (si pas déjà actif)
   - Démarré en arrière-plan
   - Logs sauvegardés
   - Arrêté automatiquement à la fin de Gradio

2. ✅ **Ollama** (si installé et pas actif)
   - Tentative de démarrage automatique
   - Si échec, continuer sans Ollama

3. ✅ **Interface Gradio**
   - Port 7860
   - Agents disponibles : Ollama + Copilot CLI
   - Outils MCP : Confluence + Jira

**Comportement intelligent** :

| Situation | Action |
|-----------|--------|
| Serveur MCP déjà actif | ✅ Réutilise le serveur existant (pas d'arrêt à la fin) |
| Serveur MCP non actif | ✅ Démarre automatiquement en arrière-plan |
| Ollama déjà actif | ✅ Utilise Ollama directement |
| Ollama installé mais pas actif | ✅ Tente de démarrer Ollama |
| Ollama non installé | ⚠️ Continue sans Ollama (Copilot reste disponible) |

**Arrêt propre** :
- `Ctrl+C` arrête Gradio
- Si le serveur MCP a été démarré par le script, il est arrêté aussi
- Si le serveur MCP était déjà actif, il reste actif

---

### Option 3 : Gradio uniquement (mode debug)

Demos Gradio sans démarrage automatique du serveur MCP.

**Utilité** :
- Déboguer Gradio indépendamment
- Serveur MCP géré ailleurs
- Tests isolés

---

### Option 4 : Test de connexion Confluence

**Teste** :
- ✅ Configuration Confluence (`config/confluence_config.json`)
- ✅ Connexion API
- ✅ Authentification
- ✅ Récupération d'une page de test

---

## 🔧 Démarrage automatique détaillé

### Processus pour Option 2 (Gradio)

```
1. Charger .env (si existe)
   └─> Variables d'environnement

2. Vérifier Ollama
   ├─> Actif? → OK
   ├─> Installé mais pas actif? → Démarrer
   └─> Non installé? → Continuer sans

3. Vérifier Serveur MCP HTTP
   ├─> Actif sur port 5000? → Réutiliser
   └─> Non actif?
       ├─> Démarrer en arrière-plan
       ├─> Attendre démarrage (max 10 secondes)
       ├─> Vérifier santé
       └─> Mémoriser que c'est nous qui l'avons lancé

4. Lancer Gradio
   └─> Interface web (port 7860)

5. Cleanup (Ctrl+C)
   └─> Si c'est nous qui l'avons lancé → Arrêter serveur MCP
```

---

## 📊 Scénarios d'utilisation

### Scénario 1 : Première utilisation

```bash
$ ./run.sh  # ou run.ps1 sur Windows
# Choix: 2

# Tout est démarré automatiquement !
🌐 Interface web: http://localhost:7860
```

**Résultat** : Tout fonctionne sans configuration manuelle.

---

### Scénario 2 : Serveur MCP persistent

```bash
# Terminal 1
$ ./run.sh
# Choix: 1 (Serveur MCP uniquement)
# Serveur reste actif...

# Terminal 2 (pendant ce temps)
$ ./run.sh
# Choix: 2 (Gradio)

# Résultat : Gradio réutilise le serveur existant
```

---

### Scénario 3 : Utilisation CLI

```bash
# Terminal 1
$ ./run.sh  # Choix: 2 (Gradio)

# Terminal 2 (pendant ce temps)
$ ./mcp_cli.sh "Recherche...""
```

**Résultat** : Tous utilisent le même serveur MCP.

---

## 🛠️ Logs et dépannage

### Port 5000 déjà occupé

```bash
# Linux : identifier le processus
lsof -i :5000

# Windows : identifier le processus
netstat -ano | findstr :5000

# Arrêter le processus
kill <PID>  # Linux
taskkill /PID <PID> /F  # Windows
```

### Serveur MCP ne démarre pas

Vérifier configuration Confluence :
```bash
cat config/confluence_config.json
```

Tester la connexion :
```bash
./run.sh  # Choix: 4
```

### Ollama ne démarre pas

```bash
# Linux
./setup_os/linux/ollama.sh status
./setup_os/linux/ollama.sh start

# Windows : service automatique
# Vérifier via Paramètres → Services
```

---

## 🎯 Bonnes pratiques

### Pour développement

```bash
# Terminal 1 : Serveur MCP persistant
./run.sh  # Choix: 1

# Terminal 2 : Gradio
./run.sh  # Choix: 2

# Terminal 3 : CLI
./mcp_cli.sh "..."
```

**Avantage** : Serveur stable, redémarrage Gradio facile.

### Pour utilisation simple

```bash
# Un seul terminal, tout automatique
./run.sh  # Choix: 2
```

**Avantage** : Le plus rapide et simple !

---

## 📚 Voir aussi

- `python_prg/GRADIO.md` - Guide complet Gradio
- `../MCP_CLI_README.md` - Interface CLI
- `INSTALL.md` - Installation complète
- `OLLAMA.md` - Configuration Ollama

---

**TL;DR** : Tapez `./run.sh` (ou `run.ps1`), choisissez 2, Gradio démarre ! 🚀
