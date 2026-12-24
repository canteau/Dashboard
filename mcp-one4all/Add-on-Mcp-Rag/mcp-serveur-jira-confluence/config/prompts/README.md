# Configuration des Prompts

Ce répertoire contient tous les prompts externalisés utilisés par les agents MCP.

## Structure

```
config/prompts/
├── __init__.py              # Module Python
├── gradio_prompts.py        # Prompts pour Gradio Unified Agent
├── copilot_prompts.py       # Prompts pour Copilot Local Agent
└── README.md                # Cette documentation
```

## Fichiers de prompts

### `gradio_prompts.py`

Contient 3 prompts pour l'agent Gradio:

1. **SYSTEM_PROMPT_TEMPLATE**: Prompt système complet (~250 lignes)
   - Contexte Confluence et Jira dynamique
   - Règles CQL critiques
   - Exemples d'utilisation
   - Documentation complète

2. **SUMMARY_PROMPT_TEMPLATE**: Prompt pour résumer les résultats MCP
   - Explique les résultats trouvés
   - Structure la réponse

3. **SUMMARY_SYSTEM_PROMPT**: Instruction système courte pour résumés

### `copilot_prompts.py`

Contient 1 prompt pour l'agent Copilot:

1. **CONTEXT_PROMPT_TEMPLATE**: Prompt minimaliste
   - Liste des outils MCP
   - Format JSON attendu
   - Question utilisateur

## Variables d'interpolation

### Variables pour `gradio_prompts.py`

#### SYSTEM_PROMPT_TEMPLATE

| Variable | Type | Description | Exemple |
|----------|------|-------------|---------|
| `current_date` | str | Date actuelle (YYYY-MM-DD) | `"2026-03-01"` |
| `current_year` | str | Année actuelle | `"2026"` |
| `total_spaces` | int | Nombre d'espaces Confluence | `15` |
| `spaces_list` | str | Liste des espaces (virgules) | `"DEV, PROD, IT"` |
| `example_space` | str | Premier espace (exemple) | `"DEV"` |
| `projects_list` | str | Liste des projets Jira | `"PROJ1, PROJ2"` |
| `example_project` | str | Premier projet (exemple) | `"PROJ1"` |
| `default_limit` | int | Limite de résultats par défaut | `25` |
| `cache_context` | str | Contexte du cache (peut être vide) | `"=== CACHE ==="` |
| `tools_description` | str | Description des outils MCP | `"tool1: ..."` |

#### SUMMARY_PROMPT_TEMPLATE

| Variable | Type | Description | Exemple |
|----------|------|-------------|---------|
| `tool_name` | str | Nom de l'outil exécuté | `"confluence_search"` |
| `mcp_result` | str | Résultat JSON (formaté) | `"{\"results\": [...]}"` |

### Variables pour `copilot_prompts.py`

#### CONTEXT_PROMPT_TEMPLATE

| Variable | Type | Description | Exemple |
|----------|------|-------------|---------|
| `tools_list` | str | Liste formatée des outils | `"tool1\\ntool2"` |
| `user_question` | str | Question de l'utilisateur | `"Cherche les pages"` |

## Comment modifier les prompts

### 1. Éditer directement les fichiers Python

Les prompts sont des chaînes Python multilignes. Éditez-les comme du code Python:

```python
# config/prompts/gradio_prompts.py

SYSTEM_PROMPT_TEMPLATE = """Nouveau texte...

Variables: {current_date}, {spaces_list}
...
"""
```

### 2. Utiliser les variables

Les variables sont interpolées avec `.format()`:
- Syntaxe: `{variable_name}`
- Double accolades pour littéral: `{{` → `{` dans le résultat

**Exemple:**
```python
# Dans le prompt:
"Date: {current_date}, Exemple: {{\"tool\": \"search\"}}"

# Après interpolation avec current_date="2026-03-01":
"Date: 2026-03-01, Exemple: {\"tool\": \"search\"}"
```

### 3. Ajouter des commentaires

Python supporte les commentaires:

```python
SYSTEM_PROMPT_TEMPLATE = """
=== SECTION 1 ===

# Ce commentaire NE SERA PAS dans le prompt final
Texte du prompt...

{variable}  # Les commentaires inline fonctionnent aussi
"""
```

### 4. Valider la syntaxe

Python valide automatiquement la syntaxe à l'import:

```bash
python3 -c "from config.prompts import gradio_prompts"
# Si erreur: SyntaxError ou IndentationError
# Si succès: pas de sortie
```

## Fonctionnement technique

### Chargement des prompts

Les prompts sont chargés au démarrage de l'agent:

1. Import du module Python: `from prompts import gradio_prompts`
2. Extraction des constantes: `gradio_prompts.SYSTEM_PROMPT_TEMPLATE`
3. Stockage dans `self.prompts`
4. En cas d'erreur: fallback vers `DEFAULT_PROMPTS` hardcodés

### Fallback automatique

Si les fichiers sont manquants ou corrompus:

```
[WARNING] Impossible d'importer gradio_prompts: No module named 'prompts'
[WARNING] Utilisation des prompts par défaut (hardcodés)
```

L'agent continue de fonctionner avec les prompts hardcodés en Python.

### Validation des variables

Avant l'interpolation, les variables sont validées:

```python
validate_template_variables(template, variables)
# Vérifie que toutes les {variables} du template sont fournies
# Lance KeyError si variable manquante
```

## Exemples d'utilisation

### Exemple 1: Modifier le comportement de Gradio

```python
# config/prompts/gradio_prompts.py

# Changer la limite par défaut expliquée
SYSTEM_PROMPT_TEMPLATE = """...
⚠️ IMPORTANT LIMIT (Configuration actuelle: {default_limit} résultats):
- Modifié: nouvelle explication ici
...
"""
```

### Exemple 2: Ajouter une instruction

```python
SYSTEM_PROMPT_TEMPLATE = """...

=== NOUVELLE RÈGLE ===

🚨 RÈGLE 5: Ne jamais chercher dans l'espace ARCHIVE
   ❌ INTERDIT: "cql": "space = ARCHIVE"
   ✅ CORRECT: Ignorer les demandes pour ARCHIVE

...
"""
```

### Exemple 3: Changer le ton

```python
SUMMARY_PROMPT_TEMPLATE = """Résume les résultats de manière TRÈS concise.

Résultat:
{mcp_result}

INSTRUCTIONS:
- Maximum 3 lignes
- Pas de détails
- Juste l'essentiel
"""
```

## Dépannage

### Erreur: Module not found

```
[WARNING] Impossible d'importer gradio_prompts: No module named 'prompts'
```

**Solution:** Vérifier que:
- Le répertoire `config/prompts/` existe
- Le fichier `__init__.py` est présent
- Le chemin PROJECT_ROOT est correct

### Erreur: Variable manquante

```
[ERREUR] Validation du prompt: Variables manquantes dans le template: {'new_variable'}
```

**Solution:** Ajouter la variable manquante dans le code Python qui appelle `.format()`:

```python
variables = {
    # ...variables existantes...
    'new_variable': valeur,  # Ajouter ici
}
```

### Erreur: SyntaxError

```python
SyntaxError: invalid syntax
```

**Solution:** Vérifier:
- Les guillemets triples `"""` sont bien fermés
- Pas de guillemets non échappés dans le prompt
- Indentation correcte

### Prompts non rechargés

Les prompts sont chargés une fois au démarrage. Pour recharger:

```bash
# Redémarrer l'application
./run.sh  # ou ./mcp_cli.sh
```

## Bonnes pratiques

1. **Toujours tester après modification**
   ```bash
   python3 -c "from config.prompts import gradio_prompts; print('OK')"
   ```

2. **Documenter les changements majeurs**
   - Ajouter des commentaires dans le prompt
   - Mettre à jour cette documentation si nécessaire

3. **Versionner les prompts**
   - Les prompts sont du code, les versionner dans Git
   - Faire des commits séparés pour les changements de prompts

4. **Garder la synchronisation**
   - Si vous modifiez les variables dans le code Python
   - Mettez à jour les prompts correspondants

5. **Tester le fallback**
   - Renommer temporairement le fichier de prompts
   - Vérifier que l'application continue de fonctionner
   - L'application doit afficher le warning et utiliser le fallback

## Support

Pour toute question ou problème:
1. Vérifier cette documentation
2. Consulter les logs de l'application
3. Tester avec le fallback (renommer les fichiers de prompts)
