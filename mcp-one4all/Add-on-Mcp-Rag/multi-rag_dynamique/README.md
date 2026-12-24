# Multi-RAG Dynamique et Autonome

Système de recherche sémantique multi-index orchestré par Claude (Anthropic API).  
Chaque dossier du projet devient un index BM25 indépendant.  
Claude joue le rôle de routeur/orchestrateur intelligent via des Tool Calls.

## Architecture

```
multi-rag_dynamique/
├── core/
│   ├── registry.py       ← Scanne les dossiers, construit les index BM25
│   └── orchestrator.py   ← Boucle ReAct Claude (Reason → Act → Observe)
├── tools/
│   └── rag_tools.py      ← Définitions des outils + exécuteur
├── config/
│   └── settings.py       ← Configuration + preset Alliance Software
├── main.py               ← CLI (build / ask / chat / info)
└── requirements.txt
```

## Installation

```bash
cd multi-rag_dynamique
python -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

## Configuration

```bash
# Générer settings.json avec le preset Alliance Software
python main.py init-config --preset alliance

# Ou définir la clé API via variable d'environnement
export ANTHROPIC_API_KEY="sk-ant-..."
```

## Utilisation

### 1. Construire les index

```bash
# Indexer tout le projet Alliance
python main.py build --root /chemin/vers/votre/projet --verbose

# Seulement certains dossiers
python main.py build --root /chemin/vers/votre/projet \
    -f sources -f interne -f scripts -f docker
```

### 2. Poser une question (one-shot)

```bash
python main.py ask --root /chemin/vers/votre/projet \
    "Comment fonctionne la gestion des erreurs ERFICH dans les overlays ?"

python main.py ask --root /chemin/vers/votre/projet \
    "Où est configuré le docker-compose pour l'environnement de prod ?"
```

### 3. Mode chat interactif

```bash
python main.py chat --root /chemin/vers/votre/projet
```

### 4. Afficher le catalogue des index

```bash
python main.py info --root /chemin/vers/votre/projet
```

## Outils disponibles pour Claude

| Outil | Description |
|-------|-------------|
| `list_indexes` | Liste tous les index et leurs métadonnées |
| `search_index` | Recherche BM25 dans un ou plusieurs index |
| `read_file` | Lit le contenu d'un fichier (chemin issu de search_index) |
| `multi_search` | Recherches parallèles multi-index avec requêtes différentes |
| `grep_in_index` | Recherche de pattern exact/regex dans un index |

## Flux ReAct

```
Question utilisateur
       │
       ▼
   Claude (system prompt + catalogue)
       │
       ├─ Tool: list_indexes      → catalogue JSON
       ├─ Tool: search_index      → top-K fichiers scorés
       ├─ Tool: read_file         → contenu fichier
       ├─ Tool: multi_search      → recherches parallèles
       └─ Tool: grep_in_index     → occurrences exactes
       │
       ▼ (stop_reason: end_turn)
   Réponse finale citant les sources
```

## Personnalisation

### Ajouter des extensions

Dans `config/settings.json` :
```json
{
  "extra_extensions": [".s", ".ovl", ".ext", ".dcl"]
}
```

### Exclure des dossiers

```json
{
  "extra_skip_dirs": [".github", "images", "lib", "node_modules"]
}
```

### Changer de modèle

```bash
python main.py ask --model claude-opus-4-8 "..."
# ou
export MULTIRAG_MODEL=claude-opus-4-8
```
