# MCP CLI - Interface de ligne de commande

## Vue d'ensemble

Les scripts `mcp_cli` permettent de configurer et utiliser les serveurs MCP (Model Context Protocol) Confluence et Jira avec **Claude Desktop** ou **GitHub Copilot CLI**.

## Scripts disponibles

### Linux / macOS
```bash
./setup_os/linux/mcp_cli.sh
```

### Windows
```powershell
.\setup_os\windows\mcp_cli.ps1
```

---

## Fonctionnalités

- ✅ Configuration automatique de l'environnement Python (venv)
- ✅ Installation automatique des dépendances
- ✅ Support de **Claude Desktop** (mode stdio)
- ✅ Support de **GitHub Copilot CLI** (mode HTTP)
- ✅ Détection automatique des agents disponibles
- ✅ Mode interactif ou commande directe
- ✅ Gestion automatique du serveur MCP HTTP pour Copilot
- ✅ Support **Confluence** et **Jira** simultanément

---

## Prérequis

### Linux / macOS
- Python 3.8+
- `python3-venv` et `python3-pip`

### Windows
- Python 3.8+ (installé automatiquement par `setup.ps1` si absent)
- PowerShell 5.1+

---

## Modes d'utilisation

### 1. Configuration de Claude Desktop

Le script configure automatiquement Claude Desktop pour utiliser les serveurs MCP en mode **stdio** (communication directe via stdin/stdout).

#### Linux / macOS
```bash
./setup_os/linux/mcp_cli.sh
# Sélectionnez "claude" dans le menu
```

#### Windows
```powershell
.\setup_os\windows\mcp_cli.ps1
# Sélectionnez "claude" dans le menu
```

**Fichier de configuration créé** :
- Linux/macOS : `~/.config/Claude/claude_desktop_config.json`
- Windows : `%APPDATA%\Claude\claude_desktop_config.json`

**Contenu généré** :
```json
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "/chemin/vers/python",
      "args": ["/chemin/vers/mcp/confluence_mcp_server.py"]
    },
    "jira": {
      "command": "/chemin/vers/python",
      "args": ["/chemin/vers/mcp/jira_mcp_server.py"]
    }
  }
}
```

**Résultat** : Claude Desktop charge automatiquement les 8 outils MCP (6 Confluence + 2 Jira) au démarrage.

---

### 2. Configuration de GitHub Copilot CLI

Le script démarre un serveur HTTP MCP sur le port **5000** et guide l'utilisateur pour configurer Copilot CLI.

#### Linux / macOS
```bash
./setup_os/linux/mcp_cli.sh
# Sélectionnez "copilot" dans le menu
```

#### Windows
```powershell
.\setup_os\windows\mcp_cli.ps1
# Sélectionnez "copilot" dans le menu
```

**Serveur HTTP démarré** :
- Port : `5000`
- URL : `http://localhost:5000`

**Configuration Copilot requise** :
```bash
# Ajouter le serveur MCP à Copilot
gh copilot config add-mcp-server confluence-entreprise http://localhost:5000
```

**Résultat** : Copilot CLI peut appeler les 24 outils MCP via l'API REST.

---

## Utilisation interactive

### Mode interactif
Lancez le script sans arguments pour entrer en mode interactif :

```bash
# Linux/macOS
./setup_os/linux/mcp_cli.sh

# Windows
.\setup_os\windows\mcp_cli.ps1
```

**Exemple de session** :
```
=========================================================
   MCP Confluence CLI - Claude + Copilot
=========================================================

[INFO] Vérification de l'environnement Python...
[OK] Python 3.11.8
[OK] Venv activé
[OK] Dépendances déjà installées

Agents LLM disponibles :
  1) claude    (Claude CLI)
  2) copilot   (Copilot CLI)

Sélectionnez un agent [1-2]: 1

[INFO] Configuration de Claude CLI avec MCP natif...

=========================================================
   Configuration Claude CLI terminée
=========================================================

[OK] Fichier de configuration créé :
     /home/user/.config/Claude/claude_desktop_config.json

[OK] Claude CLI peut maintenant utiliser le serveur MCP Confluence

Utilisation :
  claude
```

---

## Utilisation en ligne de commande

### Commande directe

Vous pouvez passer une question directement en argument :

```bash
# Linux/macOS
./setup_os/linux/mcp_cli.sh "Liste les espaces Confluence"

# Windows
.\setup_os\windows\mcp_cli.ps1 "Liste les espaces Confluence"
```

Le script :
1. Configure l'environnement
2. Sélectionne automatiquement l'agent
3. Envoie la question
4. Affiche la réponse
5. Se termine

---

## Mode non-interactif (pipes)

Utilisable dans des scripts automatisés :

```bash
# Linux/macOS
echo "Recherche les pages contenant 'API'" | ./setup_os/linux/mcp_cli.sh

# Windows
echo "Recherche les pages contenant 'API'" | .\setup_os\windows\mcp_cli.ps1
```

---

## Gestion du serveur HTTP

### Démarrage automatique
Le serveur HTTP MCP est démarré automatiquement quand vous sélectionnez **Copilot** :

```
[INFO] Démarrage du serveur MCP HTTP...
[OK] Serveur MCP démarré sur http://localhost:5000 (PID: 12345)
```

### Vérification manuelle
```bash
# Linux/macOS
lsof -i :5000

# Windows
netstat -ano | findstr :5000
```

### Arrêt manuel
Le script nettoie automatiquement à la sortie (Ctrl+C), mais vous pouvez arrêter manuellement :

```bash
# Linux/macOS
kill $(lsof -t -i:5000)

# Windows
Get-Process -Id (Get-NetTCPConnection -LocalPort 5000).OwningProcess | Stop-Process
```

---

## Outils MCP disponibles

### Confluence (6 outils)
1. `confluence_search` - Recherche de contenu
2. `confluence_get_spaces` - Liste des espaces
3. `confluence_get_page` - Récupération d'une page
4. `confluence_create_page` - Création de page
5. `confluence_update_page` - Mise à jour de page
6. `confluence_get_attachments` - Liste des pièces jointes

### Jira (2 outils)
1. `jira_test` - Test de connexion Jira
2. `jira_search` - Recherche de tickets avec JQL

**Total : 8 outils**

---

## Fichiers de configuration requis

Les scripts utilisent les fichiers de configuration suivants :

### `config/confluence_config.json`
```json
{
  "base_url": "https://confluence.example.com",
  "email": "user@example.com",
  "api_token": "VOTRE_TOKEN_CONFLUENCE",
  "default_limit": 25
}
```

### `config/jira_config.json`
```json
{
  "base_url": "https://jira.example.com",
  "email": "user@example.com",
  "api_token": "VOTRE_TOKEN_JIRA",
  "default_limit": 50
}
```

**Important** : Ces fichiers doivent être créés et configurés avant d'utiliser `mcp_cli`. Utilisez les scripts `setup.sh` ou `setup.ps1` pour les générer automatiquement.

---

## Dépannage

### Erreur : Python introuvable

**Linux/macOS** :
```bash
sudo apt install python3 python3-venv python3-pip
# ou
brew install python3
```

**Windows** :
Exécutez d'abord le script de setup qui installe Python automatiquement :
```powershell
.\setup_os\windows\setup.ps1
```

### Erreur : Port 5000 déjà utilisé

```bash
# Trouver le processus
lsof -i :5000  # Linux/macOS
netstat -ano | findstr :5000  # Windows

# Arrêter le processus
kill -9 <PID>  # Linux/macOS
taskkill /PID <PID> /F  # Windows
```

### Erreur : Dépendances manquantes

Les dépendances sont installées automatiquement, mais vous pouvez les réinstaller :

```bash
# Linux/macOS
source venv/bin/activate
pip install -r python_prg/deps/req_python_deps.txt

# Windows
.\venv\Scripts\Activate.ps1
pip install -r python_prg/deps/req_python_deps.txt
```

### Erreur : Configuration Claude Desktop non chargée

1. Redémarrez Claude Desktop complètement
2. Vérifiez que le fichier de configuration existe :
   ```bash
   # Linux/macOS
   cat ~/.config/Claude/claude_desktop_config.json

   # Windows
   type "%APPDATA%\Claude\claude_desktop_config.json"
   ```
3. Vérifiez les logs Claude Desktop :
   ```bash
   # Linux/macOS
   tail -f ~/.config/Claude/logs/mcp*.log

   # Windows
   Get-Content "$env:APPDATA\Claude\logs\mcp*.log" -Tail 50 -Wait
   ```

### Erreur : Connexion Confluence/Jira échoue

1. Vérifiez vos tokens API :
   ```bash
   # Tester manuellement
   curl -u "email:token" https://confluence.example.com/rest/api/space
   ```

2. Vérifiez les fichiers de configuration :
   ```bash
   cat config/confluence_config.json
   cat config/jira_config.json
   ```

3. Testez avec l'outil `jira_test` ou `confluence_get_spaces` dans Claude

---

## Architecture

```
setup_os/
├── linux/
│   └── mcp_cli.sh          # Interface CLI Linux/macOS
└── windows/
    └── mcp_cli.ps1         # Interface CLI Windows

mcp/
├── confluence_mcp_server.py  # Serveur MCP Confluence (stdio)
└── jira_mcp_server.py        # Serveur MCP Jira (stdio)

python_prg/
└── confluence_http_server.py  # Serveur HTTP combiné (Copilot)

config/
├── confluence_config.json     # Configuration Confluence
└── jira_config.json          # Configuration Jira
```

**Flux de données** :

```
┌─────────────────┐
│  Claude Desktop │  ──stdio──> confluence_mcp_server.py
│                 │  ──stdio──> jira_mcp_server.py
└─────────────────┘

┌─────────────────┐
│  Copilot CLI    │  ──HTTP──> confluence_http_server.py:5000
└─────────────────┘            (combine Confluence + Jira)
```

---

## Exemples d'utilisation

### Exemple 1 : Configuration initiale pour Claude Desktop

```bash
# 1. Installer les dépendances
./setup_os/linux/setup.sh

# 2. Configurer Claude Desktop
./setup_os/linux/mcp_cli.sh
# Sélectionnez "1" pour Claude

# 3. Ouvrir Claude Desktop
# Les outils MCP sont automatiquement disponibles
```

### Exemple 2 : Configuration pour Copilot CLI

```bash
# 1. Démarrer le serveur MCP
./setup_os/linux/mcp_cli.sh
# Sélectionnez "2" pour Copilot

# 2. Dans un autre terminal, configurer Copilot
gh copilot config add-mcp-server confluence http://localhost:5000

# 3. Utiliser Copilot
gh copilot explain "Quels sont les espaces Confluence disponibles ?"
```

### Exemple 3 : Automatisation avec scripts

```bash
#!/bin/bash
# Script d'automatisation - recherche_confluence.sh

# Question à poser
QUESTION="Liste tous les espaces Confluence et trouve les pages récentes"

# Appel non-interactif
echo "$QUESTION" | ./setup_os/linux/mcp_cli.sh > resultat.txt

# Traiter le résultat
cat resultat.txt
```

---

## Différences Claude Desktop vs Copilot CLI

| Critère | Claude Desktop | Copilot CLI |
|---------|---------------|-------------|
| **Mode de communication** | stdio (stdin/stdout) | HTTP REST API |
| **Serveur requis** | Non (communication directe) | Oui (port 5000) |
| **Configuration** | `~/.config/Claude/claude_desktop_config.json` | `gh copilot config` |
| **Outils disponibles** | 8 outils (6 Confluence + 2 Jira) | 12 endpoints REST |
| **Performance** | Instantanée | Légère latence HTTP |
| **Utilisation réseau** | Aucune (local) | localhost:5000 |
| **Persistance** | Redémarre à chaque requête | Serveur persistant |

---

## Scripts de référence

| Script | Chemin | Description |
|--------|--------|-------------|
| **Setup Linux** | `setup_os/linux/setup.sh` | Installation complète + config Claude/Copilot |
| **Setup Windows** | `setup_os/windows/setup.ps1` | Installation complète + config Claude/Copilot |
| **MCP CLI Linux** | `setup_os/linux/mcp_cli.sh` | Interface CLI pour Linux/macOS |
| **MCP CLI Windows** | `setup_os/windows/mcp_cli.ps1` | Interface CLI pour Windows |
| **Run Linux** | `setup_os/linux/run.sh` | Lancement serveur HTTP + Gradio |
| **Run Windows** | `setup_os/windows/run.ps1` | Lancement serveur HTTP + Gradio |

---

## Support

Pour plus d'informations sur le déploiement en production, consultez :
- `DEPLOIEMENT_MCP.md` - Guide de déploiement complet
- `README.md` - Documentation générale du projet
- `config/README.md` - Configuration détaillée des tokens API

---

**Version** : 1.0
**Dernière mise à jour** : 2026-03-01
