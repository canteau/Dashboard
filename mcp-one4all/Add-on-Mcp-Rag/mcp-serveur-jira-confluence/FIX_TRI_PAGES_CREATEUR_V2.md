# Fix tri pages créateur v2 - Correction des exemples contradictoires

**Date**: 2026-03-04
**Problème**: Quand l'utilisateur demande "donne moi les pages de dupont jean", les pages ne sont pas triées par date (du plus récent au plus ancien).

## 🔴 Cause racine identifiée

Le prompt contenait des **exemples contradictoires** qui confondaient l'agent :

### ❌ Exemples INCORRECTS (avant correction)
```python
# Ligne 358-359
Utilisateur: "liste moi les pages de dupont pierre"
Tu réponds: {"cql": "text ~ \"dupont\" AND text ~ \"pierre\" AND type = page"}
# ❌ Utilise text ~ au lieu de creator =
# ❌ Pas de tri ORDER BY lastModified DESC

# Ligne 367-368
Utilisateur: "pages de martin jean"
Tu réponds: {"cql": "text ~ \"martin\" AND text ~ \"jean\" AND type = page"}
# ❌ Utilise text ~ au lieu de creator =
# ❌ Pas de tri
```

Ces exemples disaient à l'agent d'utiliser `text ~` pour "pages DE [nom]", ce qui fait une recherche textuelle (pages PARLANT de la personne) au lieu d'une recherche par créateur (pages CRÉÉES PAR la personne).

### ❌ Règle de tri contradictoire (ligne 200)
```
- Si AUCUN mot-clé de tri → PAS de ORDER BY
```

Cette règle contredisait la règle pour les créateurs qui doit TOUJOURS trier par date.

## ✅ Corrections appliquées

### 1. **Correction des exemples (lignes 354-398)**

Changement de section : **"EXEMPLES DE RECHERCHE PAR NOM/PRÉNOM"** → **"EXEMPLES DE RECHERCHE PAR CRÉATEUR"**

Tous les exemples "pages DE [nom]" utilisent maintenant :
- `creator = username` au lieu de `text ~ "nom"`
- `ORDER BY lastModified DESC` **OBLIGATOIRE**

```python
# ✅ Exemple corrigé principal
Utilisateur: "donne moi les pages de dupont jean"
Tu réponds: {"cql": "creator = jdupont AND type = page ORDER BY lastModified DESC"}

# ✅ Exemple corrigé sans "dernières"
Utilisateur: "pages de dupont jean"
Tu réponds: {"cql": "creator = jdupont AND type = page ORDER BY lastModified DESC"}

# ✅ Exemple avec autre nom
Utilisateur: "liste moi les pages de dupont pierre"
Tu réponds: {"cql": "creator = pdupont AND type = page ORDER BY lastModified DESC"}
```

### 2. **Nouvelle section pour recherche textuelle (lignes 386-398)**

Séparation claire entre :
- **"pages DE [nom]"** → créateur (`creator =`)
- **"pages SUR [nom]"** ou **"cherche [nom]"** → recherche textuelle (`text ~`)

```python
# ✅ Recherche textuelle (pages PARLANT de quelqu'un)
Utilisateur: "cherche bernard julie"
Tu réponds: {"cql": "text ~ \"bernard\" AND text ~ \"julie\" AND type = page"}

Utilisateur: "trouve pages SUR sophie lambert"
Tu réponds: {"cql": "text ~ \"sophie\" AND text ~ \"lambert\" AND type = page"}
```

### 3. **Renforcement de la règle IMPÉRATIF ABSOLU (lignes 132-141)**

```
🔴🔴🔴 IMPÉRATIF ABSOLU 🔴🔴🔴
Pour TOUTES les recherches par créateur (creator = ...), tu DOIS OBLIGATOIREMENT ajouter:
"ORDER BY lastModified DESC"

MÊME SI l'utilisateur ne dit PAS "dernières" ou "récentes" !
TOUJOURS trier du PLUS RÉCENT au PLUS ANCIEN pour les recherches par créateur !

✅ "pages de dupont" → "creator = jdupont AND type = page ORDER BY lastModified DESC"
✅ "donne moi les pages de dupont jean" → "creator = jdupont AND type = page ORDER BY lastModified DESC"
✅ "liste les pages de dupont" → "creator = dupont AND type = page ORDER BY lastModified DESC"
```

### 4. **Règle de décision rapide enrichie (lignes 151-160)**

```
🎯 RÈGLE DE DÉCISION RAPIDE (à appliquer AVANT tout autre traitement):
- "pages DE dupont" → creator = jdupont AND type = page ORDER BY lastModified DESC
- "donne moi les pages de dupont" → creator = jdupont AND type = page ORDER BY lastModified DESC
- "liste les pages de dupont" → creator = jdupont AND type = page ORDER BY lastModified DESC
- "dernières pages DE dupont" → creator = jdupont AND type = page ORDER BY lastModified DESC
- "pages SUR dupont" → text ~ "dupont" AND type = page (recherche textuelle)
- "trouve dupont" → text ~ "dupont" AND type = page (recherche textuelle)
- "mes pages" → creator = currentUser() AND type = page ORDER BY lastModified DESC

🚨 Le mot-clé "DE" dans "pages DE [nom]" indique TOUJOURS le créateur, PAS une recherche textuelle !
```

### 5. **Règles de tri avec PRIORITÉS (lignes 191-209)**

```
🔍 MOTS-CLÉS ET RÈGLES DE TRI (RÈGLE ABSOLUE):

🚨 PRIORITÉ 1 - Recherches par CRÉATEUR:
   Si la requête utilise "creator = ..." → TOUJOURS "ORDER BY lastModified DESC"
   PEU IMPORTE les mots-clés utilisés !

   ✅ "pages de dupont" → TOUJOURS ORDER BY lastModified DESC
   ✅ "liste les pages de martin" → TOUJOURS ORDER BY lastModified DESC
   ✅ "mes pages" → TOUJOURS ORDER BY lastModified DESC

🚨 PRIORITÉ 2 - Mots-clés de tri pour les AUTRES requêtes:
   SI l'utilisateur dit "dernières", "derniers", "récentes", "récents"
   → TU DOIS ajouter "ORDER BY lastModified DESC"

- Si AUCUN mot-clé de tri ET pas de "creator =" → PAS de ORDER BY
```

## 📊 Récapitulatif des changements

| Problème | Avant | Après |
|----------|-------|-------|
| **Exemple "pages de [nom]"** | `text ~ "nom"` | `creator = username ORDER BY lastModified DESC` |
| **Tri obligatoire** | Seulement avec "dernières" | TOUJOURS pour créateurs |
| **Règle de tri** | "Si aucun mot-clé → pas de tri" | "Si creator → TOUJOURS trier" |
| **Distinction clair/flou** | Exemples mélangés | Sections séparées (créateur vs textuel) |
| **Mot-clé "DE"** | Ambigu | "DE" = créateur UNIQUEMENT |

## 🧪 Tests à effectuer

Pour valider le fix, tester ces requêtes dans Gradio avec Copilot :

1. **"donne moi les pages de dupont jean"**
   - ✅ Doit utiliser : `creator = jdupont AND type = page ORDER BY lastModified DESC`
   - ✅ Pages triées du plus récent au plus ancien

2. **"pages de martin jean"**
   - ✅ Doit utiliser : `creator = jmartin AND type = page ORDER BY lastModified DESC`
   - ✅ Pages triées du plus récent au plus ancien

3. **"liste les pages de dupont"**
   - ✅ Doit utiliser : `creator = dupont AND type = page ORDER BY lastModified DESC`
   - ✅ Pages triées du plus récent au plus ancien

4. **"cherche sophie lambert"** (recherche textuelle)
   - ✅ Doit utiliser : `text ~ "sophie" AND text ~ "lambert" AND type = page`
   - ❌ PAS de tri (car pas créateur)

5. **"pages SUR dupont"** (recherche textuelle)
   - ✅ Doit utiliser : `text ~ "dupont" AND type = page`
   - ❌ PAS de tri (car pas créateur)

6. **"mes pages"**
   - ✅ Doit utiliser : `creator = currentUser() AND type = page ORDER BY lastModified DESC`
   - ✅ Pages triées du plus récent au plus ancien

## 📁 Fichiers modifiés

- `config/prompts/gradio_prompts.py` :
  - Lignes 132-141 : Règle IMPÉRATIF ABSOLU renforcée
  - Lignes 151-160 : Règle de décision rapide enrichie
  - Lignes 191-209 : Règles de tri avec priorités
  - Lignes 354-398 : Exemples corrigés et séparés (créateur vs textuel)

## ✅ Validation

Après ces corrections :
- ✅ "pages DE [nom]" utilise TOUJOURS `creator = username ORDER BY lastModified DESC`
- ✅ Pas de conflit entre exemples
- ✅ Règle de tri cohérente avec priorités claires
- ✅ Distinction claire entre créateur et recherche textuelle

**Le tri par date devrait maintenant fonctionner pour toutes les requêtes "pages de [nom]" !**
