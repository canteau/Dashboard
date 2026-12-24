# Installation et Configuration

Guide complet d'installation et de configuration du projet.

---

## 📋 Prérequis

### Linux/macOS
- Python 3.9+
- pip
- git
- curl (pour les tests)

### Windows
- Python 3.9+ ou Python embeddable
- pip
- git
- PowerShell 5.1+

---

## 🚀 Installation rapide

### Linux/macOS

```bash
# 1. Cloner ou télécharger le projet
cd mcp-serveur

# 2. Lancer l'installation
./setup.sh

# 3. Configurer Confluence
nano config/confluence_config.json
# Remplir : base_url, email, api_token

# 4. Lancer
./run.sh  # Choix : 2 (Gradio)
```

### Windows

```powershell
# 1. Ouvrir PowerShell en administrateur
# 2. Aller dans le répertoire du projet
cd C:\Users\VotreUtilisateur\Desktop\mcp-serveur

# 3. Lancer l'installation
.\setup.bat

# 4. Configurer Confluence
notepad config\confluence_config.json
# Remplir : base_url, email, api_token

# 5. Lancer
.\run.bat  # Choix : 2 (Gradio)
```

---

## ⚙️ Configuration

### Confluence

Éditer `config/confluence_config.json` :

```json
{
  "base_url": "https://confluence.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API",
  "default_limit": 25
}
```

**Comment obtenir un token API Confluence :**
1. Connectez-vous à votre instance Confluence
2. Allez dans **Paramètres → Sécurité → Jetons d'API**
3. Créez un nouveau token
4. Copiez-le dans le fichier de configuration

### Jira

Éditer `config/jira_config.json` :

```json
{
  "base_url": "https://votre-jira.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API_JIRA",
  "default_limit": 50
}
```

**Comment obtenir un token API Jira :**
1. Connectez-vous à votre instance Jira
2. Allez dans **Profil → Sécurité → Tokens API**
3. Créez un nouveau token
4. Copiez-le dans le fichier de configuration

### Variables d'environnement (optionnel)

Créer `config/.env` pour les agents LLM :

```bash
cp config/.env.example config/.env
nano config/.env
```

**Variables disponibles :**
- `ANTHROPIC_API_KEY` - Pour Claude API (Anthropic)
- `GITHUB_TOKEN` - Pour GitHub Copilot / GitHub Models
- `GITHUB_ENTERPRISE_URL` - URL GitHub Enterprise (optionnel)
- `OLLAMA_HOST` - Serveur Ollama (par défaut: http://localhost:11434)

---

## 🎯 Installation détaillée

### Étape 1 : Préparation

```bash
# Linux
./setup.sh  # Suivi automatiquement

# Windows
.\setup.ps1
```

Le script va :
- ✅ Créer un environnement virtuel Python (`venv/`)
- ✅ Installer les dépendances
- ✅ Créer les fichiers de configuration
- ✅ Configurer Ollama (optionnel)
- ✅ Tester la connexion

### Étape 2 : Configuration Confluence

```bash
# Linux
nano config/confluence_config.json

# Windows
notepad config\confluence_config.json
```

### Étape 3 : Configuration Jira

```bash
# Linux
nano config/jira_config.json

# Windows
notepad config\jira_config.json
```

### Étape 4 : Test de connexion

```bash
./run.sh  # Choix: 4 (Test connexion)
```

---

## 📍 Chemins importants

| Élément | Chemin |
|--------|--------|
| Scripts de lancement | `setup_os/linux/` ou `setup_os/windows/` |
| Configuration | `config/` |
| Scripts Python | `python_prg/` |
| Serveurs MCP | `mcp/` |
| Logs | `logs/` |
| Dépendances Python | Voir section Dépendances |

---

## 📦 Dépendances

### Fichier de dépendances : `python_prg/deps/req_python_deps.txt`

```txt
# Web API & Framework
flask>=3.0.0
flask-cors>=4.0.0
requests>=2.31.0

# MCP Server
fastmcp>=0.6.0

# Interface Gradio
gradio>=6.6.0

# Ollama & LLM
ollama>=0.1.0
python-dotenv>=1.0.0

# Data & Utils
markdown>=3.5.0
pyyaml>=6.0.0
```

### Installation manuelle

```bash
# Linux/macOS
pip install -r python_prg/deps/req_python_deps.txt

# Windows
pip install -r python_prg/deps/requirements.txt
```

---

## 🐳 Docker (optionnel)

Si vous utilisez Docker pour l'isolation :

```dockerfile
FROM python:3.11-slim

WORKDIR /app

COPY python_prg/deps/req_python_deps.txt .
RUN pip install -r req_python_deps.txt

COPY . .

EXPOSE 5000 7860

CMD ["./run.sh"]
```

Lancer :
```bash
docker build -t mcp-serveur .
docker run -p 5000:5000 -p 7860:7860 -v $(pwd)/config:/app/config mcp-serveur
```

---

## 🔧 Troubleshooting

### Python n'est pas trouvé

```bash
# Linux
python3 --version

# Windows
python --version

# Si introuvable : installer depuis https://python.org
```

### Le venv ne se crée pas

```bash
# Linux
python3 -m venv venv
source venv/bin/activate

# Windows
python -m venv venv
.\venv\Scripts\Activate.ps1
```

### Les dépendances ne s'installent pas

```bash
# Linux
pip install --upgrade pip setuptools wheel
pip install -r python_prg/deps/req_python_deps.txt

# Windows
python -m pip install --upgrade pip
pip install -r python_prg/deps/requirements.txt
```

### Port 5000 déjà utilisé

```bash
# Linux
lsof -i :5000
kill <PID>

# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F
```

---

## 🛠️ Maintenance

### Mettre à jour les dépendances

```bash
# Lister les versions
pip list

# Mettre à jour une dépendance
pip install --upgrade gradio

# Mettre à jour tout
pip install -r python_prg/deps/req_python_deps.txt --upgrade
```

### Nettoyer l'installation

```bash
# Supprimer le venv
rm -rf venv

# Supprimer les caches Python
find . -type d -name __pycache__ -exec rm -r {} +

# Réinstaller
./setup.sh
```

---

## 📚 Prochaines étapes

1. **Lire** : [RUN.md](RUN.md) - Guide de lancement
2. **Explorer** : [GRADIO.md](../python_prg/GRADIO.md) - Guide Gradio
3. **Configurer** : [OLLAMA.md](OLLAMA.md) - Ollama local
4. **Intégrer** : [AGENT_LOCAL.md](../python_prg/AGENT_LOCAL.md) - Agent Copilot

---

**Installation terminée ? Lancez `./run.sh` pour commencer !** 🚀
