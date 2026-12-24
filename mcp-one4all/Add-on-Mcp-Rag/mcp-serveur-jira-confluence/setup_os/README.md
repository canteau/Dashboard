# Scripts d'installation et lancement par OS

Ce répertoire contient les scripts spécifiques à chaque système d'exploitation.

## 📁 Structure

```
setup_os/
├── linux/          # Scripts Linux/Unix
│   ├── setup.sh                # Installation complète
│   ├── run.sh                  # Menu principal
│   ├── activate.sh             # Activation environnement virtuel
│   ├── ollama.sh               # Gestion Ollama (install, start, stop)
│   ├── copilot_local.sh        # Agent Copilot local
│   └── copilot_mcp_wrapper.sh  # Wrapper Copilot + MCP
│
└── windows/        # Scripts Windows
    ├── setup.bat               # Installation Windows
    ├── run.bat                 # Menu principal
    ├── activate.bat            # Activation environnement virtuel
    ├── setup.ps1               # Script PowerShell installation
    └── run.ps1                 # Script PowerShell lancement
```

## 🚀 Utilisation

**Ne lancez PAS directement ces scripts !**

Utilisez les lanceurs à la racine du projet :

### Linux
```bash
# Depuis la racine du projet
./setup.sh    # Installation
./run.sh      # Lancement
```

### Windows
```cmd
REM Depuis la racine du projet
setup.bat     REM Installation
run.bat       REM Lancement
```

## ⚙️ Fonctionnement

Les lanceurs à la racine (`setup.sh`, `run.sh`, etc.) :
1. Détectent automatiquement le système d'exploitation
2. Appellent le script correspondant dans `setup_os/linux/` ou `setup_os/windows/`
3. Gèrent les chemins relatifs automatiquement

**Avantages** :
- ✅ Organisation claire par OS
- ✅ Scripts Python restent à la racine (indépendants de l'OS)
- ✅ Pas de duplication de code
- ✅ Maintenance facilitée
- ✅ Interface utilisateur simple (lanceurs à la racine)

## 📝 Notes

- Les scripts dans `setup_os/linux/run.sh` se placent automatiquement à la racine du projet avant exécution
- Les chemins relatifs vers les scripts Python fonctionnent correctement
- Les références entre scripts Linux (ex: `ollama.sh`) sont adaptées automatiquement
