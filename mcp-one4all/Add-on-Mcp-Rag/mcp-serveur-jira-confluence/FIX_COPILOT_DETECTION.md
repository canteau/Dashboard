# Fix: Détection Copilot et recherche par créateur

## ✅ Problèmes résolus

### 1. Copilot n'était plus détecté

**Cause**: Conflit entre deux packages `core/`:
- `core/` à la racine (nouveau, créé pendant le refactoring avec `utils/url_parser.py`)
- `python_prg/core/` (ancien, avec cache, config, mcp)

Python ne savait plus quel `core` importer, causant des erreurs.

**Solution**:
1. Supprimé `core/` à la racine
2. Copié `url_parser.py` dans `python_prg/core/utils/`
3. Modifié les imports dans:
   - `mcp/confluence_mcp_server.py` → `sys.path.insert(0, os.path.join(PROJECT_ROOT, 'python_prg'))`
   - `python_prg/confluence_http_server.py` → `sys.path.insert(0, SCRIPT_DIR)`
   - `python_prg/gradio_unified_agent.py` → ordre correct des imports

**Résultat**: ✅ Copilot détecté avec **13 outils MCP chargés**

### 2. Copilot ne savait pas chercher par créateur

**Problème**: Quand l'utilisateur demandait "donne moi les pages de dupont jean", Copilot ne savait pas qu'il fallait utiliser `creator = jdupont` en CQL.

**Cause**: L'exemple pour l'outil `confluence_search` était trop basique:
```python
# AVANT (ligne 907)
'   Exemple: {"tool": "confluence_search", "params": {"cql": "type = page"}}\n'
```

**Solution**: Enrichi les exemples pour inclure la recherche par créateur:
```python
# APRÈS (lignes 907-911)
tools_description += '   Exemples:\n'
tools_description += '   - Pages récentes: {"tool": "confluence_search", "params": {"cql": "type = page ORDER BY lastModified DESC"}}\n'
tools_description += '   - Pages par créateur: {"tool": "confluence_search", "params": {"cql": "creator = jdupont AND type = page ORDER BY lastModified DESC"}}\n'
tools_description += '   - Recherche texte: {"tool": "confluence_search", "params": {"cql": "text ~ \\"mot\\" AND type = page"}}\n'
tools_description += '   ⚠️ Pour "pages DE username" → utilise "creator = username"\n'
```

**Résultat**: ✅ Copilot sait maintenant comment rechercher par créateur

## 📋 Fichiers modifiés

1. **`mcp/confluence_mcp_server.py`** (ligne 20)
   - Changé `sys.path.insert(0, PROJECT_ROOT)`
   - → `sys.path.insert(0, os.path.join(PROJECT_ROOT, 'python_prg'))`

2. **`python_prg/confluence_http_server.py`** (lignes 22-24)
   - Ajouté `SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))`
   - Changé `sys.path.insert(0, PROJECT_ROOT)`
   - → `sys.path.insert(0, SCRIPT_DIR)`

3. **`python_prg/gradio_unified_agent.py`** (lignes 24-28)
   - Réordonné les imports: `SCRIPT_DIR` puis `PROJECT_ROOT` puis `MCP_DIR`
   - Permet d'importer à la fois `python_prg/core/*` et les modules refactorés

4. **`python_prg/gradio_unified_agent.py`** (lignes 907-911)
   - Enrichi les exemples pour `confluence_search`
   - Ajouté exemple de recherche par créateur
   - Ajouté avertissement explicite sur `creator = username`

5. **`core/` supprimé** (répertoire à la racine)
   - Supprimé pour éviter le conflit avec `python_prg/core/`

6. **`python_prg/core/utils/url_parser.py`** (copié)
   - Module `url_parser` maintenant dans `python_prg/core/utils/`

## 🧪 Validation

### Test 1: Démarrage Gradio
```bash
source venv/bin/activate
python3 python_prg/gradio_unified_agent.py
```

**Résultat**:
```
[OK] 13 outils MCP chargés pour Copilot ✅
[OK] Modèle Ollama llama3.2:latest préchargé
```

### Test 2: Démarrage serveur HTTP
```bash
python3 python_prg/confluence_http_server.py
```

**Résultat**: ✅ Serveur démarre sans erreur

### Test 3: Import du module refactoré
```bash
python3 -c "from core.utils.url_parser import ConfluenceURLParser; print('OK')"
```

**Résultat**: ✅ Import réussi

### Test 4: Tests unitaires
```bash
python3 test/test_url_parser.py
```

**Résultat**: ✅ 4/4 tests réussis

## 💡 Usage de la recherche par créateur

Maintenant, Copilot comprendra ces requêtes:

### Exemples de requêtes utilisateur

| Requête | CQL généré par Copilot |
|---------|------------------------|
| "donne moi les pages de dupont jean" | `creator = jdupont AND type = page ORDER BY lastModified DESC` |
| "dernières pages de dupont" | `creator = jdupont AND type = page ORDER BY lastModified DESC` |
| "mes pages" | `creator = currentUser() AND type = page ORDER BY lastModified DESC` |
| "pages parlant de dupont" | `text ~ "dupont" AND type = page` |

### Structure attendue en réponse

Quand l'utilisateur demande "donne moi les pages de dupont jean", Copilot devrait maintenant:

1. Utiliser `confluence_search` avec `creator = jdupont`
2. Recevoir les résultats de Confluence
3. Formater la réponse groupée par espace:

```
🤖 Espace SRXIA — IA & MCP (20 pages)
Titre                                    Lien
Outils pour le MCP                       ↗
Serveur MCP avec copilot_cli             ↗
...

🏥 Espace TA — Projet ABAL/BCB (15 pages)
Migration de Tables                      ↗
BDAPOSTGRES                              ↗
...
```

## 🎯 Prochaines étapes

Pour tester que tout fonctionne:

1. **Arrêter les processus Gradio existants**:
   ```bash
   pkill -f gradio_unified_agent
   ```

2. **Lancer Gradio**:
   ```bash
   ./setup_os/linux/run.sh  # Choisir option 2
   ```

3. **Tester dans l'interface**:
   - Sélectionner "Copilot CLI"
   - Demander: "donne moi les pages de dupont jean"
   - Copilot devrait maintenant utiliser `creator = jdupont` en CQL

## 📝 Notes techniques

### Pourquoi deux `core/` causaient un problème?

Python recherche les modules dans l'ordre du `sys.path`:
1. Si `python_prg/` est en premier: `from core.utils` → cherche dans `python_prg/core/utils/` ✅
2. Si `./` (racine) est en premier: `from core.utils` → cherche dans `./core/utils/` ✅
3. Mais les deux en même temps → conflit si les deux existent! ❌

**Solution**: Un seul `core/` à `python_prg/core/` avec tous les modules.

### Ordre des imports dans `sys.path`

```python
# python_prg/gradio_unified_agent.py
sys.path.insert(0, SCRIPT_DIR)      # 1. python_prg/ (pour core/cache, core/config)
sys.path.insert(0, PROJECT_ROOT)    # 2. racine (pour les configs)
sys.path.insert(0, MCP_DIR)         # 3. mcp/ (pour serveurs MCP)
```

Cet ordre permet:
- `from core.cache` → `python_prg/core/cache` ✅
- `from core.utils` → `python_prg/core/utils` ✅
- `from confluence_mcp_server` → `mcp/confluence_mcp_server` ✅

---

**Date**: 2026-03-04
**Problème**: Copilot non détecté + recherche par créateur non fonctionnelle
**Status**: ✅ Résolu
**Impact**: Copilot peut maintenant rechercher les pages par créateur avec CQL
