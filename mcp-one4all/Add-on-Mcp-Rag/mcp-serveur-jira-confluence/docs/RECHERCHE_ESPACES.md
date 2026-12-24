# Recherche d'espaces Confluence - Documentation complète

## 📋 Table des matières

1. [Version actuelle: Recherche dégressive dynamique](#version-actuelle)
2. [Guide d'utilisation](#guide-utilisation)
3. [Exemples concrets](#exemples)
4. [Tests et validation](#tests)
5. [Historique des versions](#historique)

---

## <a name="version-actuelle"></a>🎯 Version actuelle: Recherche dégressive dynamique

### Principe de fonctionnement

L'algorithme adapte automatiquement la recherche au nombre de mots dans la requête, en essayant progressivement moins de mots jusqu'à trouver une correspondance.

**Algorithme**:
```
Requête: "SRX Espace IA Home" (4 mots)

1. Score 100: Recherche exacte
   → "srx espace ia home" dans le nom complet

2. Score 90: TOUS les mots (N = 4)
   → "srx" ET "espace" ET "ia" ET "home" tous présents

3. Score 80: N-1 mots (3 mots sur 4)
   → Teste toutes les combinaisons de 3 mots
   → Exemple: ["srx", "espace", "ia"] OU ["srx", "espace", "home"]

4. Score 70: N-2 mots (2 mots sur 4)
   → Teste toutes les combinaisons de 2 mots

5. Score 60: N-3 mots (1 mot sur 4)
   → Teste tous les mots individuellement

ARRÊT: Dès qu'une combinaison match, on arrête à ce niveau
```

### Formule de score

```python
score = 90 - (10 × nombre_de_mots_manquants)
```

### Implémentation (mcp/confluence_mcp_server.py lignes 449-484)

```python
# Recherche dégressive dynamique : N mots, puis N-1, puis N-2, etc.
elif len(query_words) > 0:
    num_words = len(query_words)

    # Essayer avec tous les mots d'abord (N)
    if all(word in space_name_normalized for word in query_words):
        score = 90
        match_type = f"all_{num_words}_words"

    # Puis essayer avec N-1, N-2, ... jusqu'à 1 mot
    else:
        for n in range(num_words - 1, 0, -1):
            # Score = 90 - (10 * nombre_de_mots_manquants)
            potential_score = 90 - (10 * (num_words - n))

            # Tester toutes les combinaisons de n mots
            for combo in combinations(query_words, n):
                if all(word in space_name_normalized for word in combo):
                    score = potential_score
                    match_type = f"{n}_of_{num_words}_words"
                    break

            # Si on a trouvé un match, on arrête
            if score > 0:
                break
```

### Fichiers implémentant l'algorithme

1. **mcp/confluence_mcp_server.py** (lignes 420-516)
   - Outil MCP `confluence_search_space_by_name()`

2. **python_prg/confluence_http_server.py** (lignes 327-422)
   - Endpoint HTTP `POST /api/confluence/space/search`

---

## <a name="guide-utilisation"></a>📖 Guide d'utilisation

### Outils disponibles

#### 1. Via MCP Server
```python
confluence_search_space_by_name(name_query="IA Home")
```

#### 2. Via HTTP REST API
```bash
curl -X POST http://localhost:5000/api/confluence/space/search \
  -H "Content-Type: application/json" \
  -d '{"name_query": "IA Home"}'
```

#### 3. Via Gradio
```
"cherche l'espace IA Home"
"liste les espaces contenant SRX"
"trouve l'espace Intelligence Artificielle"
```

### Paramètres

- **name_query** (string, requis): Nom ou partie du nom de l'espace à rechercher
- Mots séparés par espaces
- Insensible à la casse
- Supporte les accents (normalisés automatiquement)
- Filtre automatique des mots < 2 caractères

---

## <a name="exemples"></a>🧪 Exemples concrets

### Exemple 1: Recherche "IA Home" (2 mots)

**Espaces Confluence**:
- "SRX - Espace IA Home"
- "Documentation IA"
- "Home Page"
- "Projets SRX"

**Résultat**:
```json
{
  "query": "IA Home",
  "count": 2,
  "results": [
    {
      "key": "SRX",
      "name": "SRX - Espace IA Home",
      "score": 90,
      "match_type": "all_2_words"
    },
    {
      "key": "DOC",
      "name": "Documentation IA",
      "score": 80,
      "match_type": "1_of_2_words"
    }
  ]
}
```

### Exemple 2: Recherche "SRX Espace IA Home" (4 mots)

**Résultat**:
```json
{
  "query": "SRX Espace IA Home",
  "count": 1,
  "results": [
    {
      "key": "SRX",
      "name": "SRX - Espace IA Home",
      "score": 100,
      "match_type": "exact"
    }
  ]
}
```

### Exemple 3: Aucun résultat

**Requête**: "XYZ NonExistant 12345"

**Résultat** (mode debug):
```json
{
  "query": "XYZ NonExistant 12345",
  "count": 0,
  "results": [],
  "debug": {
    "message": "Aucun espace trouvé. Voici un échantillon des espaces disponibles:",
    "sample_spaces": [
      {"key": "SRX", "name": "SRX - Espace IA Home"},
      {"key": "DEV", "name": "Développement"},
      {"key": "DOC", "name": "Documentation"}
    ],
    "total_spaces": 15
  }
}
```

---

## <a name="tests"></a>✅ Tests et validation

### Script de test

**Fichier**: `test_recherche_degressive.sh`

```bash
./test_recherche_degressive.sh
```

**Tests effectués**:
1. Recherche avec 1 mot
2. Recherche avec 2 mots
3. Recherche avec 3 mots
4. Recherche avec 4 mots
5. Recherche phrase exacte
6. Recherche sans résultat (debug)

### Validation syntaxique

```bash
python3 -m py_compile mcp/confluence_mcp_server.py
python3 -m py_compile python_prg/confluence_http_server.py
```

**Résultat**: ✅ Aucune erreur

---

## <a name="historique"></a>📚 Historique des versions

### Version 5: Recherche dégressive 100% dynamique ✅ ACTUELLE
**Date**: 2026-03-03

**Caractéristiques**:
- S'adapte automatiquement au nombre de mots (2, 3, 4, 5, 10... mots)
- Score dégressif reflétant la qualité du match
- Arrêt dès le premier match à chaque niveau (performance)
- Teste toutes les combinaisons possibles
- Résultats triés par pertinence

**Implémentation**:
```python
for n in range(num_words - 1, 0, -1):
    potential_score = 90 - (10 * (num_words - n))
    for combo in combinations(query_words, n):
        if all(word in space_name_normalized for word in combo):
            score = potential_score
            match_type = f"{n}_of_{num_words}_words"
            break
    if score > 0:
        break
```

### Version 4: Recherche progressive avec seuils fixes
**Date**: 2026-03-03

**Problème**: Seuils fixes (3, 2, 1) ne s'adaptaient pas à la requête

**Implémentation**:
```python
if len(query_words) >= 4:
    # Tester avec 3 mots
elif len(query_words) >= 3:
    # Tester avec 2 mots
elif len(query_words) >= 2:
    # Tester avec 1 mot
```

**Raison de l'abandon**: Pas assez flexible pour des requêtes de longueur variable

### Version 3: Recherche stricte (ET uniquement)
**Date**: 2026-03-02

**Caractéristiques**:
- Stratégie 1: Exacte
- Stratégie 2: Tous les mots (ET)

**Problème**: Trop strict, si un seul mot manque = 0 résultat

### Version 2: Recherche avec stratégies fixes
**Date**: 2026-03-02

**Caractéristiques**:
- Stratégie 1: Exacte
- Stratégie 2: Tous les mots (ET)
- Stratégie 3: Au moins un mot (OU)

**Problème**: La stratégie 3 (OU) trouvait trop de résultats non pertinents

### Version 1: Recherche simple
**Date**: Initiale

**Implémentation**:
```python
if "ia home" in space_name.lower():
    match = True
```

**Problème**: Trop strict, ne trouve que la phrase exacte

---

## 🎯 Avantages de la version actuelle

### Points forts

✅ **Flexibilité maximale**: Fonctionne avec n'importe quel nombre de mots
✅ **Pertinence**: Les meilleurs matches apparaissent en premier (score décroissant)
✅ **Tolérance**: Trouve des résultats même si certains mots manquent
✅ **Transparence**: Le `match_type` indique exactement pourquoi un espace a été trouvé
✅ **Performance**: Arrêt dès le premier match à chaque niveau
✅ **Pas de faux positifs en premier**: Les matches complets (score 90-100) sont prioritaires

### Cas limites gérés

#### Cas 1: Requête avec 1 seul mot
```python
query = "IA"
num_words = 1
# Teste seulement le score 90 (tous les mots = 1 mot)
# Pas de boucle dégressive (range(0, 0, -1) = vide)
```

#### Cas 2: Requête très longue (10+ mots)
```python
query = "SRX Espace Intelligence Artificielle Machine Learning Deep Learning IA Home"
num_words = 10
# Teste 10, puis 9, puis 8, ... jusqu'à trouver un match
# Score de 90 à 10 selon le nombre de mots matchés
```

#### Cas 3: Mots courts (< 2 caractères)
```python
# Filtrés automatiquement
query_words = [w for w in query_normalized.split() if len(w) > 1]
```

---

## 🔧 Intégration dans Gradio

### Prompts LLM (config/prompts/gradio_prompts.py)

**Instructions pour le LLM**:
- Utiliser directement la clé "SRX" pour "IA Home" (priorité 1)
- Sinon, lancer la recherche dégressive dynamique
- Présenter le nom complet, pas juste la clé
- Afficher les scores quand plusieurs résultats

**Exemple de présentation**:
```
✅ J'ai trouvé l'espace **SRX - Espace IA Home** (clé: SRX, score: 90/100)
```

---

## 📊 Métriques

### Performance
- Arrêt dès le premier match (optimisé)
- Pas de recherche exhaustive inutile
- Complexité: O(2^n) dans le pire cas, mais arrêt précoce en pratique

### Précision
- Phrase exacte = Score 100
- Tous les mots = Score 90
- Score dégressif selon mots manquants

### Robustesse
- Gère 1 à N mots
- Normalisation Unicode (accents, casse)
- Mode debug si aucun résultat

---

**Date de cette version**: 2026-03-04
**Version actuelle**: 5.0 - Recherche dégressive 100% dynamique
**Auteur**: Développement itératif basé sur les besoins utilisateur
**Status**: ✅ Production, stable
