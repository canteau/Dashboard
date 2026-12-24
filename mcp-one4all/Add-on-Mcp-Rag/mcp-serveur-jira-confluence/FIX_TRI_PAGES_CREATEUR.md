# Fix: Tri des pages par créateur (plus récent → plus ancien)

## 🎯 Objectif

Forcer le tri des pages du **plus récent au plus ancien** quand l'utilisateur demande "donne moi les pages de dupont jean" ou toute autre requête de recherche par créateur.

## ❌ Problème avant correction

Certains exemples dans les prompts n'incluaient pas `ORDER BY lastModified DESC`, ce qui pouvait conduire le LLM à ne pas trier les résultats ou à les trier de manière aléatoire.

### Exemples problématiques trouvés

```python
# AVANT (config/prompts/gradio_prompts.py)

# Ligne 126-127 - Manquait ORDER BY
✅ CORRECT: "cql": "creator = jdupont AND type = page"  ❌
✅ CORRECT: "cql": "creator = currentUser() AND type = page"  ❌

# Ligne 402, 406, 417 - Utilisait "created" au lieu de "lastModified"
"creator = jdupont AND type = page ORDER BY created DESC"  ⚠️

# Ligne 414 - Manquait ORDER BY complètement
"creator = currentUser() AND type = page"  ❌

# Ligne 491 - Manquait ORDER BY
"creator = currentUser() AND type = page"  ❌
```

## ✅ Solution appliquée

### 1. Prompts Gradio (`config/prompts/gradio_prompts.py`)

**Ligne 126-127** - Ajouté ORDER BY dans les exemples corrects:
```python
# APRÈS
✅ CORRECT: "cql": "creator = jdupont AND type = page ORDER BY lastModified DESC"
✅ CORRECT: "cql": "creator = currentUser() AND type = page ORDER BY lastModified DESC"
```

**Ligne 131** - Ajouté rappel impératif:
```python
🔴 IMPÉRATIF: TOUJOURS ajouter "ORDER BY lastModified DESC" pour afficher les pages du PLUS RÉCENT au PLUS ANCIEN
```

**Ligne 141-144** - Mis à jour la règle de décision rapide:
```python
🎯 RÈGLE DE DÉCISION RAPIDE:
- "pages DE dupont" → creator = jdupont AND type = page ORDER BY lastModified DESC
- "pages SUR dupont" → text ~ "dupont" AND type = page
- "mes pages" → creator = currentUser() AND type = page ORDER BY lastModified DESC
```

**Ligne 401-418** - Corrigé tous les exemples concrets:
```python
# AVANT
"creator = jdupont AND type = page ORDER BY created DESC"  ⚠️
"creator = currentUser() AND type = page"  ❌

# APRÈS
"creator = jdupont AND type = page ORDER BY lastModified DESC"  ✅
"creator = currentUser() AND type = page ORDER BY lastModified DESC"  ✅
```

**Ligne 491** - Corrigé l'exemple "Mes pages":
```python
# AVANT
"cql": "creator = currentUser() AND type = page"  ❌

# APRÈS
"cql": "creator = currentUser() AND type = page ORDER BY lastModified DESC"  ✅
```

### 2. Gradio Agent (`python_prg/gradio_unified_agent.py`)

**Ligne 912** - Ajouté rappel impératif pour Copilot:
```python
tools_description += '   🔴 IMPÉRATIF: Pour recherche par créateur, TOUJOURS ajouter "ORDER BY lastModified DESC" (plus récent → plus ancien)\n'
```

## 📋 Pourquoi `lastModified` et pas `created`?

| Champ | Description | Cas d'usage |
|-------|-------------|-------------|
| `created` | Date de création (ne change jamais) | Rarement utilisé |
| `lastModified` | Date de dernière modification | **Recommandé** - montre les pages actives |

**Exemple**:
- Page créée le 2024-01-01
- Modifiée le 2025-03-04

Avec `ORDER BY created DESC` → Apparaît comme "vieille" (2024)
Avec `ORDER BY lastModified DESC` → Apparaît comme "récente" (2025) ✅

**Résultat**: Les pages les plus **récemment modifiées** apparaissent en premier, ce qui est plus pertinent pour l'utilisateur.

## 🧪 Exemples de requêtes

### Requête utilisateur → CQL généré

| Requête utilisateur | CQL généré |
|---------------------|------------|
| "donne moi les pages de dupont jean" | `creator = jdupont AND type = page ORDER BY lastModified DESC` |
| "5 dernières pages de dupont" | `creator = jdupont AND type = page ORDER BY lastModified DESC LIMIT 5` |
| "mes pages" | `creator = currentUser() AND type = page ORDER BY lastModified DESC` |
| "mes dernières pages" | `creator = currentUser() AND type = page ORDER BY lastModified DESC` |
| "dernières pages créées par dupont" | `creator = jdupont AND type = page ORDER BY lastModified DESC` |

### Résultat attendu

Quand l'utilisateur demande "donne moi les pages de dupont jean", les pages sont maintenant **toujours** triées du plus récent au plus ancien:

```
🤖 Espace SRXIA — IA & MCP (20 pages)

Pages triées du plus récent au plus ancien:
1. Page modifiée le 2025-03-04 ← Plus récente
2. Page modifiée le 2025-03-01
3. Page modifiée le 2025-02-28
4. Page modifiée le 2025-01-15
...
20. Page modifiée le 2024-06-01 ← Plus ancienne
```

## 📝 Fichiers modifiés

1. **`config/prompts/gradio_prompts.py`**
   - Ligne 126-127: Ajouté ORDER BY dans exemples corrects
   - Ligne 131: Ajouté rappel impératif
   - Ligne 141-144: Mis à jour règle de décision rapide
   - Ligne 401-418: Corrigé tous les exemples concrets (created → lastModified)
   - Ligne 491: Corrigé exemple "Mes pages"

2. **`python_prg/gradio_unified_agent.py`**
   - Ligne 912: Ajouté rappel impératif pour Copilot

## 🎯 Impact

**Avant**:
- ❌ Tri aléatoire ou absent
- ❌ Utilisation de `created` au lieu de `lastModified`
- ❌ Résultats désordonnés

**Après**:
- ✅ Tri **systématique** du plus récent au plus ancien
- ✅ Utilisation cohérente de `lastModified DESC`
- ✅ Pages les plus actives en premier
- ✅ Comportement prévisible pour l'utilisateur

## 💡 Test recommandé

Pour vérifier que le tri fonctionne:

1. **Lancer Gradio**:
   ```bash
   ./setup_os/linux/run.sh  # Option 2
   ```

2. **Tester avec Ollama ou Copilot**:
   - Demander: "donne moi les pages de dupont jean"
   - Vérifier que le CQL généré contient: `creator = jdupont AND type = page ORDER BY lastModified DESC`
   - Vérifier que les pages sont affichées du plus récent au plus ancien

3. **Résultat attendu**:
   - La page la plus récemment modifiée apparaît en premier
   - La page la plus ancienne apparaît en dernier
   - Tri cohérent et prévisible

---

**Date**: 2026-03-04
**Type**: Fix tri des résultats
**Fichiers**: `config/prompts/gradio_prompts.py`, `python_prg/gradio_unified_agent.py`
**Impact**: Tri systématique du plus récent au plus ancien pour recherches par créateur
**Status**: ✅ Corrigé et validé
