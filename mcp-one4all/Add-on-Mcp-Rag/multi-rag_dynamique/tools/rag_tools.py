"""
Catalogue de Skills (Tools) que Claude peut appeler via l'API tool_use.
Chaque fonction correspond à un outil Anthropic.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from core.registry import DynamicIndexRegistry


# ---------------------------------------------------------------------------
# Définitions des outils pour l'API Anthropic
# ---------------------------------------------------------------------------

TOOL_DEFINITIONS = [
    {
        "name": "list_indexes",
        "description": (
            "Liste tous les index BM25 disponibles avec leurs métadonnées "
            "(dossier, nombre de fichiers, extensions). "
            "À appeler en PREMIER pour comprendre la structure du projet "
            "avant toute recherche."
        ),
        "input_schema": {
            "type": "object",
            "properties": {},
            "required": [],
        },
    },
    {
        "name": "search_index",
        "description": (
            "Recherche des fichiers pertinents dans un ou plusieurs index BM25 "
            "via une requête textuelle. "
            "Retourne les meilleurs fichiers avec leur score de pertinence. "
            "Utilise cet outil pour localiser les fichiers avant de les lire."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "La requête de recherche (mots-clés, nom de fonction, concept)",
                },
                "folders": {
                    "type": "array",
                    "items": {"type": "string"},
                    "description": (
                        "Liste des noms d'index à interroger. "
                        "Si vide ou absent, interroge tous les index."
                    ),
                },
                "top_k": {
                    "type": "integer",
                    "description": "Nombre maximum de résultats (défaut: 5, max: 20)",
                    "default": 5,
                },
            },
            "required": ["query"],
        },
    },
    {
        "name": "read_file",
        "description": (
            "Lit le contenu d'un fichier identifié par son chemin absolu. "
            "Utilise les chemins `abs_path` retournés par search_index. "
            "Le contenu est tronqué à 8000 caractères pour les gros fichiers."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "abs_path": {
                    "type": "string",
                    "description": "Chemin absolu du fichier à lire",
                },
                "max_chars": {
                    "type": "integer",
                    "description": "Limite de caractères à retourner (défaut: 8000)",
                    "default": 8000,
                },
            },
            "required": ["abs_path"],
        },
    },
    {
        "name": "multi_search",
        "description": (
            "Effectue plusieurs recherches en parallèle sur des index différents "
            "avec des requêtes potentiellement différentes. "
            "Idéal quand la question couvre plusieurs domaines du projet "
            "(ex: chercher à la fois dans le code ET dans la doc)."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "searches": {
                    "type": "array",
                    "description": "Liste de recherches à effectuer simultanément",
                    "items": {
                        "type": "object",
                        "properties": {
                            "query": {"type": "string"},
                            "folders": {
                                "type": "array",
                                "items": {"type": "string"},
                            },
                            "top_k": {"type": "integer", "default": 3},
                        },
                        "required": ["query"],
                    },
                }
            },
            "required": ["searches"],
        },
    },
    {
        "name": "grep_in_index",
        "description": (
            "Recherche une chaîne exacte (ou regex simple) dans tous les fichiers "
            "d'un index donné. Utile pour trouver des usages précis : "
            "nom de variable, constante, pattern de code."
        ),
        "input_schema": {
            "type": "object",
            "properties": {
                "pattern": {
                    "type": "string",
                    "description": "Chaîne de caractères ou pattern regex à rechercher",
                },
                "folder": {
                    "type": "string",
                    "description": "Nom de l'index (dossier) où chercher",
                },
                "case_sensitive": {
                    "type": "boolean",
                    "description": "Sensible à la casse (défaut: false)",
                    "default": False,
                },
                "max_results": {
                    "type": "integer",
                    "description": "Nombre max de fichiers retournés (défaut: 10)",
                    "default": 10,
                },
            },
            "required": ["pattern", "folder"],
        },
    },
]


# ---------------------------------------------------------------------------
# Exécuteur des outils
# ---------------------------------------------------------------------------

class ToolExecutor:
    """Exécute les appels d'outils reçus de Claude."""

    def __init__(self, registry: DynamicIndexRegistry):
        self.registry = registry

    def execute(self, tool_name: str, tool_input: dict[str, Any]) -> str:
        """Dispatch vers la bonne fonction et retourne un résultat JSON/texte."""
        handlers = {
            "list_indexes": self._list_indexes,
            "search_index": self._search_index,
            "read_file": self._read_file,
            "multi_search": self._multi_search,
            "grep_in_index": self._grep_in_index,
        }
        handler = handlers.get(tool_name)
        if handler is None:
            return json.dumps({"error": f"Outil inconnu : {tool_name}"})
        try:
            return handler(**tool_input)
        except Exception as exc:
            return json.dumps({"error": str(exc)})

    # ------------------------------------------------------------------

    def _list_indexes(self) -> str:
        catalog = self.registry.catalog
        if not catalog:
            return json.dumps({"message": "Aucun index disponible. Lancez build() d'abord."})
        result = []
        for name, entry in catalog.items():
            result.append({
                "index_name": name,
                "folder_path": entry.folder_path,
                "doc_count": entry.doc_count,
                "extensions": entry.file_extensions,
                "description": entry.description or "(aucune description)",
            })
        return json.dumps(result, ensure_ascii=False, indent=2)

    def _search_index(
        self,
        query: str,
        folders: list[str] | None = None,
        top_k: int = 5,
    ) -> str:
        top_k = min(top_k, 20)
        results = self.registry.search(query, folder_names=folders, top_k=top_k)
        if not results:
            return json.dumps({
                "message": f"Aucun résultat pour '{query}' dans {folders or 'tous les index'}",
                "results": [],
            })
        return json.dumps({
            "query": query,
            "searched_folders": folders or list(self.registry.catalog.keys()),
            "results": results,
        }, ensure_ascii=False, indent=2)

    def _read_file(self, abs_path: str, max_chars: int = 8000) -> str:
        content = self.registry.get_file_content(abs_path, max_chars=max_chars)
        rel = str(Path(abs_path).relative_to(self.registry.root)) if Path(abs_path).exists() else abs_path
        return json.dumps({
            "file": rel,
            "abs_path": abs_path,
            "content": content,
        }, ensure_ascii=False)

    def _multi_search(self, searches: list[dict]) -> str:
        all_results = []
        for s in searches:
            query = s.get("query", "")
            folders = s.get("folders")
            top_k = min(s.get("top_k", 3), 10)
            results = self.registry.search(query, folder_names=folders, top_k=top_k)
            all_results.append({
                "query": query,
                "folders": folders,
                "results": results,
            })
        return json.dumps(all_results, ensure_ascii=False, indent=2)

    def _grep_in_index(
        self,
        pattern: str,
        folder: str,
        case_sensitive: bool = False,
        max_results: int = 10,
    ) -> str:
        import re

        docs = self.registry._docs.get(folder)
        if docs is None:
            return json.dumps({"error": f"Index '{folder}' introuvable"})

        flags = 0 if case_sensitive else re.IGNORECASE
        try:
            regex = re.compile(pattern, flags)
        except re.error as e:
            return json.dumps({"error": f"Regex invalide : {e}"})

        matches = []
        for doc in docs:
            content = self.registry.get_file_content(doc.path, max_chars=200_000)
            if regex.search(content):
                # Extraire quelques lignes de contexte
                lines = content.splitlines()
                ctx_lines = [
                    {"line_no": i + 1, "content": ln.strip()}
                    for i, ln in enumerate(lines)
                    if regex.search(ln)
                ][:5]
                matches.append({
                    "rel_path": doc.rel_path,
                    "abs_path": doc.path,
                    "match_count": len(ctx_lines),
                    "context": ctx_lines,
                })
                if len(matches) >= max_results:
                    break

        return json.dumps({
            "pattern": pattern,
            "folder": folder,
            "match_count": len(matches),
            "files": matches,
        }, ensure_ascii=False, indent=2)
