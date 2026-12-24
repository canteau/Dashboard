# Configuration du projet Confluence MCP

Ce répertoire contient tous les fichiers de configuration pour le projet.

## Fichiers de configuration

### `confluence_config.json`
Configuration pour se connecter à l'API Confluence.

```json
{
  "base_url": "https://confluence.example.com",
  "email": "votre.email@example.com",
  "api_token": "VOTRE_TOKEN_API_ICI",
  "default_limit": 25
}
```

**Comment obtenir un token API Confluence :**
1. Connectez-vous à Confluence
2. Allez dans Paramètres → Sécurité → Jetons d'API
3. Créez un nouveau token
4. Copiez-le dans `confluence_config.json`

### `ollama_config.sh`
Configuration des paramètres d'optimisation pour Ollama (modèle LLM local).

Variables configurables :
- `OLLAMA_NUM_THREADS` : Nombre de threads CPU à utiliser
- `OLLAMA_NUM_PARALLEL` : Nombre de requêtes parallèles
- `OLLAMA_MAX_LOADED_MODELS` : Nombre de modèles à garder en mémoire
- `OLLAMA_KEEP_ALIVE` : Durée de conservation du modèle en mémoire

### `.env`
Variables d'environnement pour les agents LLM (Claude, GitHub Copilot).

**Important :** Créez un fichier `.env` à partir de `.env.example` et ajoutez vos clés API.

```bash
cp config/.env.example config/.env
nano config/.env
```

### `claude_desktop_config.json`
Configuration pour Claude Desktop (application native).

Ce fichier est généré automatiquement par `setup.sh` et copié dans :
- **macOS** : `~/Library/Application Support/Claude/`
- **Linux** : `~/.config/Claude/`

## Structure du projet

```
mcp serveur/
├── config/                          # Tous les fichiers de configuration
│   ├── confluence_config.json       # Config Confluence (à ne pas commiter)
│   ├── confluence_config.example.json  # Template pour Confluence
│   ├── jira_config.example.json         # Template pour Jira (nouveau)
│   ├── jira_config.json                 # Config Jira (à ne pas commiter)
│   ├── ollama_config.sh             # Optimisation Ollama
│   ├── claude_desktop_config.json   # Config Claude Desktop
│   ├── .env                         # Variables d'environnement (à ne pas commiter)
│   ├── .env.example                 # Template pour .env
│   └── README.md                    # Ce fichier
├── mcp/confluence_mcp_server.py         # Serveur MCP
├── confluence_http_server.py        # API REST
├── gradio_unified_agent.py          # Interface web
├── ollama.sh                        # Gestion Ollama
├── setup.sh                         # Installation
└── run.sh                           # Lancement
```

## Sécurité

⚠️ **IMPORTANT** : Ne commitez **jamais** ces fichiers dans git :
- `config/confluence_config.json` (contient votre token API)
- `config/.env` (contient vos clés API)

Ces fichiers sont automatiquement exclus par `.gitignore`.

## Démarrage rapide

1. **Première installation**
   ```bash
   ./setup.sh
   ```

2. **Configuration Confluence**
   ```bash
   nano config/confluence_config.json
   # Ajoutez vos credentials
   ```

3. **Configuration des agents LLM (optionnel)**
   ```bash
   cp config/.env.example config/.env
   nano config/.env
   # Ajoutez vos clés API
   ```

4. **Lancement**
   ```bash
   ./run.sh
   ```

## Support

Pour plus d'informations, consultez le README principal du projet.
