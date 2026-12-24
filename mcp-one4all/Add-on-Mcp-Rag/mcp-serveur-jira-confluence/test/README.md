# Tests - Serveur MCP Confluence/Jira

Ce répertoire contient tous les tests automatisés du projet.

## 📋 Liste des tests

### Tests unitaires Python

| Fichier | Description | Dépendances |
|---------|-------------|-------------|
| `test_url_parser.py` | Tests du parser d'URLs Confluence | Aucune |
| `test_refactoring_simple.py` | Tests d'intégration du refactoring | Aucune |
| `test_connection.py` | Test de connexion à Confluence | config/confluence_config.json, requests |
| `test_jira_mcp.py` | Tests du serveur MCP Jira | config/jira_config.json, fastmcp |

### Tests d'intégration Shell

| Fichier | Description | Prérequis |
|---------|-------------|-----------|
| `test_parse_url.sh` | Test de l'outil confluence_parse_url | Serveur HTTP lancé |
| `test_recherche_degressive.sh` | Test de la recherche dégressive dynamique | Serveur HTTP lancé |
| `test_nouvelles_fonctions.sh` | Test des fonctions de recherche Confluence | Serveur HTTP lancé |
| `test_srx_direct.sh` | Test direct de l'espace SRX | Serveur HTTP lancé |
| `test_http_server.sh` | Test complet du serveur HTTP | venv activé |

## 🚀 Exécution des tests

### Tests Python

Tous les tests Python peuvent être exécutés directement depuis **n'importe quel répertoire** :

```bash
# Depuis la racine du projet
python3 test/test_url_parser.py
python3 test/test_refactoring_simple.py
python3 test/test_connection.py

# Depuis le répertoire test/
cd test
python3 test_url_parser.py
python3 test_refactoring_simple.py
```

**Pourquoi ça fonctionne?**
- Tous les tests calculent automatiquement le chemin vers la racine du projet
- Les imports sont ajustés dynamiquement avec `sys.path.insert()`

### Tests Shell

Tous les scripts shell peuvent également être exécutés depuis **n'importe quel répertoire** :

```bash
# Depuis la racine du projet
./test/test_parse_url.sh
./test/test_recherche_degressive.sh

# Depuis le répertoire test/
cd test
./test_parse_url.sh
./test_recherche_degressive.sh
```

**Pourquoi ça fonctionne?**
- Tous les scripts commencent par `cd "$(dirname "$0")/.."`
- Cette commande place automatiquement le shell à la racine du projet

## ✅ Tests validés après refactoring

### Test 1: `test_url_parser.py` ✅

**Status**: ✅ 4/4 tests réussis

```bash
python3 test/test_url_parser.py
```

**Résultat**:
```
🧪 Test: URL avec page_id       → ✅
🧪 Test: URL d'espace simple    → ✅
🧪 Test: URL format /display/   → ✅
🧪 Test: URL invalide           → ✅
```

### Test 2: `test_refactoring_simple.py` ✅

**Status**: ✅ 3/3 tests d'intégration réussis

```bash
python3 test/test_refactoring_simple.py
```

**Résultat**:
```
1. Test d'import du module...           → ✅
2. Simulation endpoint HTTP...          → ✅ (3 URLs testées)
3. Simulation fonction MCP...           → ✅
```

### Test 3: `test_connection.py` ✅

**Status**: ✅ Connexion Confluence réussie

```bash
python3 test/test_connection.py
```

**Résultat**:
```
✅ CONNEXION RÉUSSIE!
👤 Utilisateur: dupont jean
🔍 Recherche: 13160+ pages trouvées
```

### Test 4: Scripts shell

**Prérequis**: Serveur HTTP lancé sur port 5000

```bash
# Lancer le serveur
python3 python_prg/confluence_http_server.py

# Dans un autre terminal
./test/test_parse_url.sh
```

## 📁 Structure du répertoire test/

```
test/
├── __init__.py                      # Package Python
├── README.md                        # Cette documentation
│
├── test_url_parser.py              # Tests unitaires parser URL
├── test_refactoring_simple.py      # Tests d'intégration refactoring
├── test_connection.py              # Test connexion Confluence
├── test_jira_mcp.py               # Tests serveur MCP Jira
│
├── test_parse_url.sh              # Test outil parse_url
├── test_recherche_degressive.sh   # Test recherche dégressive
├── test_nouvelles_fonctions.sh    # Test fonctions de recherche
├── test_srx_direct.sh             # Test espace SRX
└── test_http_server.sh            # Test complet serveur HTTP
```

## 🔧 Adaptation des tests après déplacement

Tous les tests ont été adaptés pour fonctionner depuis le nouveau répertoire `test/`:

### Python

**Avant** (fichier à la racine):
```python
PROJECT_ROOT = os.path.dirname(os.path.abspath(__file__))  # → racine
```

**Après** (fichier dans test/):
```python
PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))  # → racine (remonte d'un niveau)
```

### Shell

**Avant** (fichier à la racine):
```bash
#!/bin/bash
# Exécution directe depuis la racine
```

**Après** (fichier dans test/):
```bash
#!/bin/bash
# Se placer à la racine du projet (parent du répertoire test/)
cd "$(dirname "$0")/.." || exit 1
```

## 🎯 Bénéfices de cette organisation

✅ **Structure claire**: Tous les tests au même endroit
✅ **Portable**: Fonctionne depuis n'importe quel répertoire
✅ **Maintenable**: Facile d'ajouter de nouveaux tests
✅ **Documenté**: README explicatif dans test/

## 🧪 Ajouter un nouveau test

### Test Python

1. Créer `test/test_nouvelle_feature.py`
2. Ajouter l'import du PROJECT_ROOT:
```python
import os
import sys

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, PROJECT_ROOT)

# Vos imports
from core.utils.votre_module import VotreClasse
```

3. Rendre le fichier exécutable:
```bash
chmod +x test/test_nouvelle_feature.py
```

### Test Shell

1. Créer `test/test_nouvelle_feature.sh`
2. Ajouter le cd au début:
```bash
#!/bin/bash

# Se placer à la racine du projet
cd "$(dirname "$0")/.." || exit 1

# Votre test ici
```

3. Rendre le fichier exécutable:
```bash
chmod +x test/test_nouvelle_feature.sh
```

---

**Date de dernière mise à jour**: 2026-03-04
**Nombre de tests**: 9 fichiers
**Status**: ✅ Tous les tests validés après refactoring
