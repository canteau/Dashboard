# Guide de Déploiement MCP - Confluence & Jira

Guide complet pour déployer les serveurs MCP Confluence et/ou Jira avec **Claude Desktop** ou **Copilot CLI** sur serveur.

---

## 📋 Table des matières

- [Prérequis](#prérequis)
- [Ce qu'il faut récupérer](#ce-quil-faut-récupérer)
- [Choix de configuration](#choix-de-configuration)
- [Installation sur serveur](#installation-sur-serveur)
- [Déploiement pour Claude Desktop](#déploiement-pour-claude-desktop)
- [Déploiement pour Copilot CLI](#déploiement-pour-copilot-cli)
- [Utilisation via mcp_cli](#utilisation-via-mcp_cli)
- [Vérification de l'intégration](#vérification-de-lintégration)
- [Scripts disponibles](#scripts-disponibles)
- [Configuration manuelle](#configuration-manuelle)
- [Dépannage](#dépannage)

---

## 🎯 Prérequis

### Logiciels requis

- **Python 3.8+** installé sur le serveur
- **Git** pour cloner le projet
- Au choix :
  - **Claude Desktop** (pour utiliser avec Claude)
  - **Copilot CLI** (pour utiliser avec GitHub Copilot)
  - Les deux si vous voulez tester les deux options

### Comptes et accès

- **Confluence** : Compte entreprise avec accès à `https://confluence.example.com`
- **Jira** : Compte entreprise avec accès à `https://jira.example.com`
- **GitHub Copilot** : Licence active (si vous utilisez Copilot CLI)

---

## 📦 Ce qu'il faut récupérer

### 1. Cloner le projet sur le serveur

```bash
git clone <url-du-repo>
cd mcp-serveur
```

### 2. Récupérer les tokens API

#### Token Confluence

1. Connectez-vous à Confluence : https://confluence.example.com
2. Allez dans **Paramètres** → **Sécurité** → **Jetons d'API**
3. Cliquez sur **Créer un nouveau token**
4. Donnez un nom (ex: "MCP Server")
5. **Copiez le token** (vous ne pourrez plus le voir après)

#### Token Jira

1. Connectez-vous à Jira : https://jira.example.com
2. Allez dans **Profil** → **Paramètres** → **Sécurité**
3. Section **Jetons d'API** → **Créer un jeton**
4. Donnez un nom (ex: "MCP Server Jira")
5. **Copiez le token**

> **⚠️ Sécurité** : Les tokens sont secrets. Ne les partagez jamais et ne les commitez pas dans Git.

### 3. Votre email entreprise

Vous aurez besoin de votre email entreprise (ex: `prenom.nom@example.com`)

---

## 🔧 Choix de configuration

Vous pouvez choisir d'intégrer :

| Option | Description | Outils MCP disponibles |
|--------|-------------|------------------------|
| **Confluence seul** | Uniquement Confluence | 6 outils Confluence |
| **Jira seul** | Uniquement Jira | 2 outils Jira |
| **Confluence + Jira** | Les deux services | 8 outils au total |

---

## 🖥️ Installation sur serveur

### Installation automatique

```bash
./setup.sh
```

Le script va :
1. Créer un environnement virtuel Python
2. Installer toutes les dépendances nécessaires
3. Vous demander de configurer Confluence et/ou Jira
4. Configurer automatiquement les serveurs MCP

### Configuration des tokens

Lors de l'installation, vous devrez fournir :

**Pour Confluence :**
```
URL Confluence : https://confluence.example.com
Email : votre.email@example.com
Token API : [collez votre token Confluence]
```

**Pour Jira (optionnel) :**
```
URL Jira : https://jira.example.com
Email : votre.email@example.com
Token API : [collez votre token Jira]
```

### Vérification de l'installation

```bash
# Tester la connexion Confluence
python3 python_prg/test_connection.py

# Tester la connexion Jira
python3 python_prg/test_jira_connection.py
```

**Résultat attendu :**
```
✅ Connexion Confluence réussie
Utilisateur: Votre Nom
Email: votre.email@example.com
```

---

## 🖥️ Déploiement pour Claude Desktop

### Étape 1 : Configuration automatique

Le script `./setup.sh` configure automatiquement Claude Desktop lors de l'installation.

### Étape 2 : Vérification de la configuration

Le fichier de configuration Claude Desktop sera modifié :

**Linux :**
```bash
cat ~/.config/Claude/claude_desktop_config.json
```

**macOS :**
```bash
cat ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

**Windows :**
```powershell
type %APPDATA%\Claude\claude_desktop_config.json
```

**Contenu attendu :**

```json
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "/chemin/absolu/vers/venv/bin/python3",
      "args": ["/chemin/absolu/vers/mcp/confluence_mcp_server.py"],
      "env": {}
    },
    "jira-example": {
      "command": "/chemin/absolu/vers/venv/bin/python3",
      "args": ["/chemin/absolu/vers/mcp/jira_mcp_server.py"],
      "env": {}
    }
  }
}
```

> **Note** : Si vous n'avez configuré que Confluence, seule la section `confluence-entreprise` apparaîtra.

### Étape 3 : Redémarrer Claude Desktop

1. **Fermez complètement** Claude Desktop
2. **Relancez** Claude Desktop
3. Les outils MCP devraient maintenant être disponibles

### Étape 4 : Test dans Claude Desktop

Ouvrez une conversation et demandez :

```
Quels outils MCP as-tu disponibles ?
```

Vous devriez voir :
- **Confluence** : `confluence_search`, `confluence_get_page`, `confluence_list_spaces`, etc.
- **Jira** : `jira_search_issues`, `jira_test_connection`

---

## 🤖 Déploiement pour Copilot CLI

### Étape 1 : Vérifier Copilot CLI

```bash
copilot --version
```

Si non installé, suivez la [documentation officielle GitHub Copilot CLI](https://docs.github.com/en/copilot/using-github-copilot/using-github-copilot-in-the-command-line).

### Étape 2 : Installation automatique

```bash
./setup.sh
```

Lors de l'installation :
1. Le script détecte automatiquement Copilot CLI
2. Configure Confluence et/ou Jira selon vos réponses
3. Crée le wrapper MCP pour Copilot

### Étape 3 : Configuration des tokens

Même processus que pour Claude Desktop (voir ci-dessus).

### Étape 4 : Mode Agent Local (recommandé)

Le mode agent local charge les outils MCP directement, sans serveur HTTP :

```bash
# Lister les outils disponibles
./copilot_local.sh tools

# Mode interactif
./copilot_local.sh chat

# Question unique
./copilot_local.sh ask "Liste les espaces Confluence"
```

### Étape 5 : Mode HTTP (alternative)

Si nécessaire, vous pouvez utiliser le mode HTTP :

```bash
# Terminal 1 : Démarrer le serveur MCP HTTP
./run.sh  # Choisir option 1

# Terminal 2 : Utiliser le wrapper
./copilot_mcp_wrapper.sh ask "Recherche dans Confluence"
```

---

## 💻 Utilisation via mcp_cli

**mcp_cli** est l'interface CLI unifiée pour utiliser Claude ou Copilot avec les outils MCP.

### Lancement

```bash
./mcp_cli.sh
```

**Menu interactif :**
```
=== Interface CLI MCP - Confluence & Jira ===

Choisissez votre agent LLM:
1. Claude (API Anthropic)
2. Copilot (GitHub CLI)
3. Quitter

Choix: 1
```

### Utilisation interactive

Après avoir choisi votre agent, posez vos questions en langage naturel :

**Pour Confluence :**
```
> Recherche les pages modifiées cette semaine dans l'espace DEV
> Liste tous les espaces Confluence disponibles
> Donne-moi le contenu de la page avec l'ID 12345
> Trouve toutes les pages contenant "API" dans l'espace TECH
```

**Pour Jira :**
```
> Recherche les tickets assignés à moi
> Trouve tous les bugs du projet PROJ1
> Liste les tickets en statut "In Progress"
> Combien de tickets sont dans le sprint actuel ?
```

**Pour Confluence + Jira :**
```
> Liste les espaces Confluence et compte les tickets Jira
> Cherche dans Confluence les pages sur le projet X et liste les tickets Jira associés
```

### Mode direct (ligne de commande)

Vous pouvez aussi exécuter une question unique sans passer par le menu :

```bash
# Avec Claude
./mcp_cli.sh claude "Recherche dans Confluence les pages de cette semaine"

# Avec Copilot
./mcp_cli.sh copilot "Liste les projets Jira"
```

### Mode non-interactif (pour scripts)

Pour automatiser dans des scripts :

```bash
# Utiliser echo pour passer la question
echo "Liste les espaces Confluence" | ./mcp_cli.sh claude

# Ou avec heredoc
./mcp_cli.sh copilot << EOF
Recherche les tickets Jira créés aujourd'hui
EOF
```

---

## ✅ Vérification de l'intégration

### Test Confluence

#### Avec Claude Desktop

Dans une conversation Claude :
```
Utilise l'outil confluence_list_spaces pour lister tous les espaces
```

#### Avec Copilot CLI

```bash
./copilot_local.sh ask "Liste les espaces Confluence"
```

#### Avec mcp_cli

```bash
./mcp_cli.sh claude "Liste les espaces Confluence"
```

**Résultat attendu :** Une liste des espaces Confluence disponibles.

---

### Test Jira

#### Avec Claude Desktop

Dans une conversation Claude :
```
Utilise l'outil jira_test_connection pour tester la connexion Jira
```

#### Avec Copilot CLI

```bash
./copilot_local.sh ask "Teste la connexion Jira"
```

#### Avec mcp_cli

```bash
./mcp_cli.sh copilot "Recherche 5 tickets Jira"
```

**Résultat attendu :** Confirmation de connexion + quelques tickets Jira.

---

### Test Confluence + Jira

Si vous avez configuré les deux :

```bash
./mcp_cli.sh claude "Liste les espaces Confluence et compte les tickets Jira"
```

**Résultat attendu :** Utilisation des deux outils MCP dans une même réponse.

---

## 📜 Scripts disponibles

### Scripts d'installation

| Script | Description |
|--------|-------------|
| `./setup.sh` | Installation complète (détecte l'OS, installe dépendances, configure MCP) |
| `./setup_os/linux/setup.sh` | Installation Linux spécifique |
| `./setup_os/windows/setup.ps1` | Installation Windows spécifique |

### Scripts de lancement

| Script | Description | Usage |
|--------|-------------|-------|
| `./mcp_cli.sh` | Interface CLI pour Claude ou Copilot | **Principal** |
| `./copilot_local.sh` | Agent local Copilot (sans serveur HTTP) | Copilot uniquement |
| `./run.sh` | Menu de lancement (serveur MCP HTTP, tests) | Serveur HTTP |

### Scripts de test

| Script | Description |
|--------|-------------|
| `python3 python_prg/test_connection.py` | Test connexion Confluence |
| `python3 python_prg/test_jira_connection.py` | Test connexion Jira |

### Scripts MCP directs

| Script | Description | Usage |
|--------|-------------|-------|
| `python3 mcp/confluence_mcp_server.py` | Serveur MCP Confluence (stdio) | Claude Desktop |
| `python3 mcp/jira_mcp_server.py` | Serveur MCP Jira (stdio) | Claude Desktop |
| `python3 python_prg/confluence_http_server.py` | Serveur MCP HTTP (port 5000) | Mode HTTP |

---

## 🔧 Configuration manuelle

### Fichiers de configuration

Les fichiers de configuration se trouvent dans `config/`.

#### Confluence : `config/confluence_config.json`

```json
{
  "base_url": "https://confluence.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_CONFLUENCE",
  "default_limit": 25
}
```

#### Jira : `config/jira_config.json`

```json
{
  "base_url": "https://jira.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_JIRA",
  "default_limit": 50
}
```

### Création manuelle des fichiers

Si vous souhaitez créer les fichiers manuellement :

```bash
# Copier les exemples
cp config/confluence_config.example.json config/confluence_config.json
cp config/jira_config.example.json config/jira_config.json

# Éditer avec vos credentials
nano config/confluence_config.json
nano config/jira_config.json
```

### Configuration Claude Desktop manuelle

Si le setup automatique échoue, vous pouvez configurer manuellement :

**Linux :**
```bash
nano ~/.config/Claude/claude_desktop_config.json
```

**macOS :**
```bash
nano ~/Library/Application\ Support/Claude/claude_desktop_config.json
```

**Windows :**
```powershell
notepad %APPDATA%\Claude\claude_desktop_config.json
```

**Contenu à ajouter :**

```json
{
  "mcpServers": {
    "confluence-entreprise": {
      "command": "/chemin/absolu/vers/venv/bin/python3",
      "args": ["/chemin/absolu/vers/mcp/confluence_mcp_server.py"],
      "env": {}
    },
    "jira-example": {
      "command": "/chemin/absolu/vers/venv/bin/python3",
      "args": ["/chemin/absolu/vers/mcp/jira_mcp_server.py"],
      "env": {}
    }
  }
}
```

**⚠️ Important** : Les chemins doivent être **absolus** (ex: `/home/user/mcp-serveur/venv/bin/python3`)

---

## 🛠️ Dépannage

### Claude Desktop ne voit pas les outils MCP

**Cause** : Configuration incorrecte ou Claude Desktop pas redémarré.

**Solutions** :

1. **Vérifiez le fichier de configuration** :
   ```bash
   # Linux
   cat ~/.config/Claude/claude_desktop_config.json

   # macOS
   cat ~/Library/Application\ Support/Claude/claude_desktop_config.json
   ```

2. **Vérifiez les chemins** (doivent être absolus) :
   ```bash
   # Le chemin doit pointer vers le bon fichier
   ls -l /chemin/absolu/vers/mcp/confluence_mcp_server.py
   ls -l /chemin/absolu/vers/venv/bin/python3
   ```

3. **Redémarrez complètement Claude Desktop** :
   - Linux : `killall claude-desktop` puis relancez
   - macOS : Cmd+Q puis relancez
   - Windows : Fermez depuis le gestionnaire des tâches

4. **Vérifiez les logs de Claude Desktop** :
   - Linux : `~/.config/Claude/logs/`
   - macOS : `~/Library/Logs/Claude/`
   - Windows : `%APPDATA%\Claude\logs\`

---

### Copilot CLI ne trouve pas les outils

**Cause** : Configuration incorrecte.

**Solutions mode local** :

1. **Vérifiez la configuration Confluence/Jira** :
   ```bash
   cat config/confluence_config.json
   cat config/jira_config.json
   ```

2. **Testez directement la connexion** :
   ```bash
   python3 python_prg/test_connection.py
   python3 python_prg/test_jira_connection.py
   ```

3. **Vérifiez que les fichiers de configuration existent** :
   ```bash
   ls -l config/*.json
   ```

**Solutions mode HTTP** :

1. **Démarrez le serveur MCP HTTP** :
   ```bash
   ./run.sh  # Choisir option 1
   ```

2. **Vérifiez que le serveur répond** :
   ```bash
   curl http://localhost:5000/health
   curl http://localhost:5000/api/tools
   ```

---

### Erreur "Invalid token" ou "Unauthorized"

**Cause** : Token API invalide ou expiré.

**Solutions** :

1. **Générez un nouveau token** (voir [Ce qu'il faut récupérer](#ce-quil-faut-récupérer))

2. **Mettez à jour la configuration** :
   ```bash
   nano config/confluence_config.json
   nano config/jira_config.json
   ```

3. **Testez la connexion** :
   ```bash
   python3 python_prg/test_connection.py
   python3 python_prg/test_jira_connection.py
   ```

4. **Vérifiez le format du token** :
   - Le token ne doit pas contenir d'espaces
   - Le token ne doit pas être entre guillemets dans le JSON (sauf guillemets du JSON)
   - Le token doit être le token complet (pas tronqué)

---

### Les outils MCP sont lents

**Cause** : Réseau lent, timeout trop court, ou serveur Confluence/Jira surchargé.

**Solutions** :

1. **Vérifiez votre connexion réseau** :
   ```bash
   ping confluence.example.com
   ping jira.example.com
   ```

2. **Augmentez les timeouts dans la configuration** :
   ```json
   {
     "base_url": "...",
     "email": "...",
     "api_token": "...",
     "default_limit": 25,
     "timeout": 60
   }
   ```

3. **Réduisez le nombre de résultats** :
   ```json
   {
     "default_limit": 10
   }
   ```

---

### Erreur "Module not found"

**Cause** : Dépendances Python non installées ou environnement virtuel non activé.

**Solutions** :

1. **Activez l'environnement virtuel** :
   ```bash
   source venv/bin/activate
   ```

2. **Réinstallez les dépendances** :
   ```bash
   pip install -r python_prg/deps/requirements.txt
   ```

3. **Vérifiez l'installation** :
   ```bash
   pip list | grep -E "mcp|fastmcp|anthropic"
   ```

---

## 📊 Récapitulatif des outils MCP

### Outils Confluence (6)

| Outil | Description | Paramètres requis |
|-------|-------------|-------------------|
| `confluence_search` | Recherche CQL dans Confluence | `cql`, `limit` (optionnel) |
| `confluence_get_page` | Récupérer une page par ID | `page_id` |
| `confluence_list_spaces` | Lister les espaces Confluence | `limit` (optionnel) |
| `confluence_create_page` | Créer une nouvelle page | `space_key`, `title`, `content` |
| `file_read` | Lire un fichier local | `filepath` |
| `file_create` | Créer un fichier local | `filepath`, `content` |

### Outils Jira (2)

| Outil | Description | Paramètres requis |
|-------|-------------|-------------------|
| `jira_search_issues` | Recherche JQL dans Jira | `jql`, `maxResults` (optionnel), `fields` (optionnel) |
| `jira_test_connection` | Tester la connexion Jira | Aucun |

---

## 📖 Exemples d'utilisation

### Confluence

```bash
# Lister les espaces
./mcp_cli.sh claude "Liste tous les espaces Confluence"

# Rechercher des pages
./mcp_cli.sh copilot "Recherche les pages contenant 'API' dans l'espace DEV"

# Obtenir une page spécifique
./mcp_cli.sh claude "Donne-moi le contenu de la page Confluence avec l'ID 123456"

# Recherche par date
./mcp_cli.sh copilot "Trouve les pages modifiées cette semaine"
```

### Jira

```bash
# Tester la connexion
./mcp_cli.sh claude "Teste la connexion à Jira"

# Rechercher des tickets
./mcp_cli.sh copilot "Trouve les tickets assignés à moi"

# Recherche par projet
./mcp_cli.sh claude "Liste tous les bugs du projet PROJ1"

# Recherche par statut
./mcp_cli.sh copilot "Combien de tickets sont en statut 'In Progress' ?"
```

### Confluence + Jira

```bash
# Combinaison des deux
./mcp_cli.sh claude "Liste les espaces Confluence et compte les tickets Jira ouverts"

# Recherche croisée
./mcp_cli.sh copilot "Trouve les pages Confluence mentionnant le projet PROJ1 et liste les tickets associés"
```

---

## 📝 Documentation complémentaire

- **Installation détaillée** : [setup_os/INSTALL.md](setup_os/INSTALL.md)
- **Agent Local Copilot** : [python_prg/AGENT_LOCAL.md](python_prg/AGENT_LOCAL.md)
- **Interface CLI** : [MCP_CLI_README.md](MCP_CLI_README.md)
- **README principal** : [README.md](README.md)

---

## ✨ Quick Start (TL;DR)

Pour les développeurs pressés :

```bash
# 1. Cloner et installer
git clone <url-du-repo>
cd mcp-serveur
./setup.sh

# 2. Tester
./mcp_cli.sh

# 3. Utiliser
# Choisir Claude (1) ou Copilot (2)
# Poser vos questions en français

# 4. Avec Claude Desktop
# Redémarrez Claude Desktop, les outils sont automatiquement disponibles

# 5. Avec Copilot CLI
./copilot_local.sh chat
```

**Tokens requis** :
- Token Confluence : https://confluence.example.com → Paramètres → Sécurité → Jetons d'API
- Token Jira : https://jira.example.com → Profil → Sécurité → Jetons d'API

---

## 🔒 Sécurité

### Bonnes pratiques

1. **Ne jamais commiter les tokens** :
   ```bash
   # Les fichiers de config sont dans .gitignore
   git status  # Vérifiez que config/*.json n'apparaît pas
   ```

2. **Permissions des fichiers de configuration** :
   ```bash
   chmod 600 config/confluence_config.json
   chmod 600 config/jira_config.json
   ```

3. **Rotation des tokens** :
   - Changez les tokens régulièrement (tous les 3-6 mois)
   - Révoquez les anciens tokens après rotation

4. **Variables d'environnement (alternative)** :
   ```bash
   export CONFLUENCE_TOKEN="votre_token"
   export JIRA_TOKEN="votre_token"
   ```

---

**Besoin d'aide ?** Consultez la section [Dépannage](#dépannage) ou la [documentation complète](README.md).
