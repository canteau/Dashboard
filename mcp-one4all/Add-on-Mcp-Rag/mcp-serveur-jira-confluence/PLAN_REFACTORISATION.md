# Plan de Refactorisation - Phase 2

## 🎯 Objectif

Éliminer ~800 lignes de code dupliqué identifiées lors de l'audit de code, en centralisant la logique commune dans des modules réutilisables.

## 📊 État des lieux

### Duplications majeures identifiées

| Duplication | Occurrences | Lignes dupliquées | Impact |
|-------------|-------------|-------------------|---------|
| `make_request()` | 4 fichiers | ~400 lignes | Gestion HTTP identique répétée |
| `load_config()` | 4 fichiers | ~100 lignes | Chargement JSON identique |
| Algorithme recherche espaces | 2 fichiers | ~400 lignes | Logique complexe dupliquée |
| Parser URL Confluence | 2 fichiers | ~240 lignes | Regex et logique identiques |
| Conversion HTML→Markdown | 2 fichiers | ~80 lignes | Logique BeautifulSoup dupliquée |
| Prompts hardcodés | 2 fichiers | ~200 lignes | Malgré externalisation |

**Total estimé**: ~1420 lignes dupliquées (estimation conservatrice: ~800 lignes éliminables)

### Fichiers concernés

**Serveurs**:
- `python_prg/confluence_http_server.py` (2019 lignes) - ⚠️ Très volumineux
- `mcp/confluence_mcp_server.py` (763 lignes)
- `mcp/jira_mcp_server.py` (400+ lignes)

**Agents**:
- `python_prg/gradio_unified_agent.py` (2019 lignes) - ⚠️ Très volumineux
- `python_prg/copilot_local_agent.py` (800+ lignes)

**Clients**:
- `python_prg/core/mcp/mcp_client.py` (300+ lignes)

---

## 🏗️ Architecture proposée

### Nouvelle structure

```
core/
├── http/
│   ├── __init__.py
│   └── http_client.py          # Centralisation make_request()
├── search/
│   ├── __init__.py
│   └── space_search.py         # Algorithme recherche dégressive
├── utils/
│   ├── __init__.py
│   ├── url_parser.py           # Parser URL Confluence
│   ├── markdown_utils.py       # Conversion HTML→Markdown
│   └── config_loader.py        # Centralisation load_config()
└── config/
    ├── __init__.py
    └── config_manager.py       # Gestionnaire de configuration unifié
```

### Avantages

✅ **DRY (Don't Repeat Yourself)**: Chaque logique existe une seule fois
✅ **Maintenabilité**: Bug fix à un seul endroit
✅ **Testabilité**: Tests unitaires centralisés
✅ **Évolutivité**: Ajout de fonctionnalités simplifié
✅ **Lisibilité**: Fichiers plus courts et focalisés

---

## 📋 Tâches détaillées

### Tâche 1: Créer `core/http/http_client.py`

**Objectif**: Centraliser la logique HTTP (authentification, retry, gestion erreurs)

**Contenu**:
```python
class ConfluenceHTTPClient:
    """Client HTTP centralisé pour Confluence REST API"""

    def __init__(self, base_url: str, username: str, api_token: str):
        self.base_url = base_url
        self.auth = (username, api_token)
        self.headers = {"Accept": "application/json"}

    def make_request(
        self,
        method: str,
        endpoint: str,
        params: dict = None,
        data: dict = None,
        max_retries: int = 3
    ) -> dict:
        """
        Effectue une requête HTTP avec gestion erreurs et retry.

        Returns:
            dict: Réponse JSON parsée

        Raises:
            requests.HTTPError: Si erreur HTTP
            requests.Timeout: Si timeout
        """
        # Logique make_request() centralisée
        pass
```

**Fichiers à modifier**:
- `python_prg/confluence_http_server.py` (ligne ~50-150)
- `mcp/confluence_mcp_server.py` (ligne ~50-120)
- `mcp/jira_mcp_server.py` (ligne ~40-100)
- `python_prg/copilot_local_agent.py` (ligne ~100-180)

**Impact**: Élimination de ~400 lignes dupliquées

**Risque**: ⚠️ Moyen - Nécessite tests approfondis

---

### Tâche 2: Créer `core/search/space_search.py`

**Objectif**: Centraliser l'algorithme de recherche dégressive dynamique

**Contenu**:
```python
from itertools import combinations
from typing import List, Dict

class SpaceSearchEngine:
    """Moteur de recherche d'espaces Confluence avec algorithme dégressif"""

    def search_space_by_name(
        self,
        spaces: List[Dict],
        query: str
    ) -> List[Dict]:
        """
        Recherche dégressive dynamique: N mots, puis N-1, N-2...

        Args:
            spaces: Liste des espaces Confluence
            query: Requête utilisateur (ex: "IA Home")

        Returns:
            Liste triée par score décroissant avec metadata:
            [
                {
                    "key": "SRX",
                    "name": "SRX - Espace IA Home",
                    "score": 90,
                    "match_type": "all_2_words"
                },
                ...
            ]
        """
        # Algorithme complet avec combinations()
        pass
```

**Fichiers à modifier**:
- `mcp/confluence_mcp_server.py` (lignes 420-516) - Fonction `confluence_search_space_by_name()`
- `python_prg/confluence_http_server.py` (lignes 327-422) - Endpoint `/api/confluence/space/search`

**Impact**: Élimination de ~400 lignes dupliquées

**Risque**: ✅ Faible - Logique bien testée et documentée

---

### Tâche 3: Créer `core/utils/url_parser.py`

**Objectif**: Centraliser le parsing d'URLs Confluence

**Contenu**:
```python
import re
from urllib.parse import urlparse
from typing import Dict, Optional

class ConfluenceURLParser:
    """Parser d'URLs Confluence avec support multi-formats"""

    # Patterns regex
    PATTERN_PAGE_WITH_ID = r'/spaces/([^/]+)/pages/(\d+)'
    PATTERN_SPACE = r'/spaces/([^/]+)'
    PATTERN_DISPLAY = r'/display/([^/]+)'

    @staticmethod
    def parse_url(url: str) -> Dict[str, Optional[str]]:
        """
        Parse une URL Confluence et extrait space_key et page_id.

        Args:
            url: URL Confluence complète

        Returns:
            {
                "url_type": "page" | "space" | "unknown",
                "space_key": str | None,
                "page_id": str | None,
                "base_url": str
            }

        Raises:
            ValueError: Si format d'URL non supporté
        """
        # Logique parsing complète
        pass
```

**Fichiers à modifier**:
- `mcp/confluence_mcp_server.py` (lignes 639-763) - Fonction `confluence_parse_url()`
- `python_prg/confluence_http_server.py` (lignes 488-612) - Endpoint `/api/confluence/parse-url`

**Impact**: Élimination de ~240 lignes dupliquées

**Risque**: ✅ Faible - Logique bien testée

---

### Tâche 4: Créer `core/utils/markdown_utils.py`

**Objectif**: Centraliser la conversion HTML → Markdown

**Contenu**:
```python
from bs4 import BeautifulSoup
from typing import Optional

class MarkdownConverter:
    """Convertisseur HTML → Markdown pour Confluence"""

    @staticmethod
    def html_to_markdown(
        html: str,
        preserve_formatting: bool = True
    ) -> str:
        """
        Convertit HTML Confluence en Markdown lisible.

        Args:
            html: Contenu HTML brut
            preserve_formatting: Conserver gras/italique/etc.

        Returns:
            str: Markdown formaté
        """
        # Logique BeautifulSoup centralisée
        pass

    @staticmethod
    def clean_confluence_macros(html: str) -> str:
        """Nettoie les macros Confluence spécifiques"""
        pass
```

**Fichiers à modifier**:
- `mcp/confluence_mcp_server.py` (lignes ~250-330)
- `python_prg/confluence_http_server.py` (lignes ~200-280)

**Impact**: Élimination de ~80 lignes dupliquées

**Risque**: ✅ Faible

---

### Tâche 5: Créer `core/utils/config_loader.py`

**Objectif**: Centraliser le chargement de fichiers de configuration JSON

**Contenu**:
```python
import json
from pathlib import Path
from typing import Dict, Optional

class ConfigLoader:
    """Chargeur centralisé de configurations JSON"""

    @staticmethod
    def load_json_config(
        file_path: str | Path,
        required_keys: Optional[List[str]] = None
    ) -> Dict:
        """
        Charge et valide un fichier JSON de configuration.

        Args:
            file_path: Chemin vers le fichier JSON
            required_keys: Clés obligatoires à vérifier

        Returns:
            dict: Configuration parsée

        Raises:
            FileNotFoundError: Si fichier introuvable
            ValueError: Si clé requise manquante
        """
        # Logique chargement + validation centralisée
        pass
```

**Fichiers à modifier**:
- `mcp/confluence_mcp_server.py` (lignes ~20-50)
- `mcp/jira_mcp_server.py` (lignes ~20-50)
- `python_prg/confluence_http_server.py` (lignes ~30-60)
- `python_prg/gradio_unified_agent.py` (lignes ~100-150)

**Impact**: Élimination de ~100 lignes dupliquées

**Risque**: ✅ Faible

---

### Tâche 6: Supprimer prompts hardcodés

**Objectif**: Utiliser uniquement `config/prompts/` au lieu de DEFAULT_PROMPTS hardcodés

**Fichiers concernés**:
- `python_prg/gradio_unified_agent.py` (lignes ~200-400) - ⚠️ DEFAULT_PROMPTS hardcodé
- `python_prg/copilot_local_agent.py` (lignes ~150-250) - ⚠️ DEFAULT_PROMPTS hardcodé

**Actions**:
1. Supprimer les dictionnaires DEFAULT_PROMPTS
2. Charger TOUJOURS depuis `config/prompts/gradio_prompts.py` et `config/prompts/copilot_prompts.py`
3. Lever une erreur claire si fichier introuvable (fail-fast)

**Impact**: Élimination de ~200 lignes + cohérence garantie

**Risque**: ✅ Faible - Prompts déjà externalisés

---

### Tâche 7: Refactoriser `gradio_unified_agent.py`

**Objectif**: Réduire de 2019 à ~1000 lignes en déléguant aux modules centralisés

**Actions**:
1. Utiliser `ConfluenceHTTPClient` au lieu de make_request() local
2. Utiliser `ConfigLoader` au lieu de load_config() local
3. Supprimer DEFAULT_PROMPTS hardcodé
4. Déplacer logique métier dans des helpers (`core/agents/gradio_helpers.py`)

**Impact**: Réduction de ~1000 lignes, lisibilité ++

**Risque**: ⚠️ Élevé - Fichier critique, nombreuses dépendances

**Stratégie**: Refactorisation incrémentale avec tests à chaque étape

---

## 🧪 Plan de test

### Tests unitaires à créer

```
tests/
├── test_http_client.py
│   ├── test_make_request_success
│   ├── test_make_request_retry
│   ├── test_make_request_error_handling
│   └── test_authentication
├── test_space_search.py
│   ├── test_exact_match
│   ├── test_all_words_match
│   ├── test_degressive_N_minus_1
│   ├── test_degressive_N_minus_2
│   └── test_no_match
├── test_url_parser.py
│   ├── test_parse_page_url
│   ├── test_parse_space_url
│   ├── test_parse_display_url
│   └── test_invalid_url
├── test_markdown_converter.py
│   ├── test_html_to_markdown_basic
│   ├── test_html_to_markdown_formatting
│   └── test_clean_macros
└── test_config_loader.py
    ├── test_load_valid_config
    ├── test_load_missing_file
    └── test_validate_required_keys
```

### Tests d'intégration

1. **Test serveur HTTP**: Vérifier que tous les endpoints fonctionnent après refactorisation
2. **Test MCP server**: Vérifier que tous les outils MCP fonctionnent
3. **Test Gradio**: Vérifier que l'interface reste fonctionnelle
4. **Test end-to-end**: Requête utilisateur → Réponse complète

---

## 📅 Ordre d'exécution recommandé

### Phase 2A - Modules utilitaires (Faible risque)

1. ✅ Créer `core/utils/config_loader.py` + tests
2. ✅ Créer `core/utils/markdown_utils.py` + tests
3. ✅ Créer `core/utils/url_parser.py` + tests
4. ✅ Intégrer dans `mcp/confluence_mcp_server.py` (parser URL)
5. ✅ Intégrer dans `python_prg/confluence_http_server.py` (parser URL)
6. ✅ Tests d'intégration

**Temps estimé**: 2-3 sessions
**Risque**: ✅ Faible

### Phase 2B - Moteur de recherche (Faible risque)

7. ✅ Créer `core/search/space_search.py` + tests
8. ✅ Intégrer dans `mcp/confluence_mcp_server.py` (search)
9. ✅ Intégrer dans `python_prg/confluence_http_server.py` (search)
10. ✅ Tests d'intégration

**Temps estimé**: 1-2 sessions
**Risque**: ✅ Faible (logique déjà bien testée)

### Phase 2C - Client HTTP (Risque moyen)

11. ⚠️ Créer `core/http/http_client.py` + tests
12. ⚠️ Intégrer dans `mcp/confluence_mcp_server.py`
13. ⚠️ Intégrer dans `mcp/jira_mcp_server.py`
14. ⚠️ Intégrer dans `python_prg/confluence_http_server.py`
15. ⚠️ Tests d'intégration complets

**Temps estimé**: 3-4 sessions
**Risque**: ⚠️ Moyen (touche tous les serveurs)

### Phase 2D - Agents (Risque élevé)

16. 🔴 Supprimer DEFAULT_PROMPTS de `gradio_unified_agent.py`
17. 🔴 Supprimer DEFAULT_PROMPTS de `copilot_local_agent.py`
18. 🔴 Refactoriser `gradio_unified_agent.py` (utiliser modules centralisés)
19. 🔴 Tests end-to-end complets

**Temps estimé**: 4-5 sessions
**Risque**: 🔴 Élevé (fichiers critiques)

---

## ⚠️ Précautions

### Backup avant modification

```bash
# Créer un backup avant Phase 2
git add .
git commit -m "Backup avant refactorisation Phase 2"
git tag backup-phase2
```

### Tests de non-régression

Avant chaque intégration:
1. ✅ Exécuter tous les tests unitaires
2. ✅ Tester manuellement dans Gradio
3. ✅ Vérifier que le serveur HTTP démarre
4. ✅ Vérifier que les outils MCP fonctionnent

### Rollback si problème

```bash
# En cas de problème majeur
git reset --hard backup-phase2
```

---

## 📈 Métriques de succès

### Quantitatives

- ✅ Élimination de ≥700 lignes de code dupliqué
- ✅ `gradio_unified_agent.py`: 2019 → ~1000 lignes
- ✅ `confluence_http_server.py`: 2019 → ~1200 lignes
- ✅ Tous les tests unitaires passent
- ✅ Tests d'intégration OK

### Qualitatives

- ✅ Aucune régression fonctionnelle
- ✅ Code plus maintenable
- ✅ Meilleure séparation des responsabilités
- ✅ Documentation à jour

---

## 💡 Bénéfices attendus

### Court terme

✅ Réduction immédiate de ~800 lignes dupliquées
✅ Corrections de bugs centralisées (1 fix → tous les fichiers)
✅ Tests unitaires complets

### Moyen terme

✅ Ajout de nouvelles fonctionnalités simplifié
✅ Onboarding nouveaux développeurs facilité
✅ Moins de bugs liés à la duplication

### Long terme

✅ Architecture scalable et évolutive
✅ Réutilisation possible dans d'autres projets
✅ Maintenance réduite

---

## 🚦 Validation avant démarrage

**Checklist**:
- [ ] Phase 1 (nettoyage documentation) complétée ✅
- [ ] Ce plan de refactorisation validé par l'utilisateur
- [ ] Backup Git créé
- [ ] Tests existants documentés
- [ ] Environnement de test prêt

**Prêt à démarrer**: ⏸️ En attente de validation utilisateur

---

**Date**: 2026-03-04
**Phase**: Phase 2 - Refactorisation code
**Status**: 📋 Planification complète
**Validation**: ⏸️ En attente

**Estimation totale**:
- Temps: 10-14 sessions
- Lignes éliminées: ~800
- Risque global: ⚠️ Moyen (avec phases progressives)
