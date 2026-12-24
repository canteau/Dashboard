#!/usr/bin/env python3
"""Wrapper MCP minimal pour Multi-RAG Dynamique.

Ce module n'existait pas a l'origine: le projet n'expose qu'un CLI (main.py,
via click) et un ToolExecutor (tools/rag_tools.py) pense pour etre pilote par
l'API Anthropic (tool_use), pas par le protocole MCP.

Ce wrapper se contente d'exposer les briques deja existantes
(`core.registry.DynamicIndexRegistry`, `tools.rag_tools.ToolExecutor`) comme
des `@mcp.tool` FastMCP, sans dupliquer leur logique.

Comme chaque projet a indexer est designe par un chemin `root` fourni par
l'appelant (identique au `--root` du CLI), les index BM25 construits sont
gardes en cache en memoire (par racine resolue) pour la duree de vie du
processus serveur: `build_index` doit etre appele une premiere fois pour un
`root` donne avant les autres outils.
"""

from __future__ import annotations

import sys
from pathlib import Path
from typing import Optional

# Meme logique que main.py: rendre les modules internes (core/, tools/,
# config/) importables quel que soit le cwd depuis lequel ce script est
# lance (le gateway peut le lancer avec un cwd different de ce dossier).
sys.path.insert(0, str(Path(__file__).resolve().parent))

from fastmcp import FastMCP

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28), dossier cache .shared.
# Tolerant : si le MCP est utilise hors de ce depot, on emet simplement sans hint.
try:
    import sys as _sys
    from pathlib import Path as _Path
    _sys.path.insert(0, str(_Path(__file__).resolve().parents[1] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

from core.registry import DynamicIndexRegistry, DEFAULT_EXTENSIONS, DEFAULT_SKIP_DIRS
from tools.rag_tools import ToolExecutor
from config.settings import Settings

mcp = FastMCP("multi-rag-dynamique", **cache_kwargs())
install_error_semantics(mcp)  # echecs d\'outils -> isError (spec 2026-07-28)

# Cache des executeurs deja construits, cle = racine de projet resolue.
_executors: dict[str, ToolExecutor] = {}


def _resolve_root(root: str) -> str:
    return str(Path(root).resolve())


def _get_executor(root: str) -> ToolExecutor:
    key = _resolve_root(root)
    executor = _executors.get(key)
    if executor is None:
        raise ValueError(
            f"Aucun index construit pour '{key}'. Appelle build_index(root=...) d'abord."
        )
    return executor


@mcp.tool
def build_index(root: str, folders: Optional[list[str]] = None) -> dict:
    """Construit (ou reconstruit) les index BM25 pour le projet situe a `root`.

    A appeler une premiere fois pour un `root` donne avant list_indexes,
    search_index, read_file, multi_search ou grep_in_index.

    `folders`: sous-dossiers specifiques a indexer (optionnel, tous par
    defaut, ou ceux configures dans config/settings.json).
    """
    settings = Settings.load()
    extensions = DEFAULT_EXTENSIONS | {e for e in settings.extra_extensions}
    skip_dirs = DEFAULT_SKIP_DIRS | set(settings.extra_skip_dirs)

    registry = DynamicIndexRegistry(
        root_path=root,
        extensions=extensions,
        skip_dirs=skip_dirs,
        max_file_kb=settings.max_file_kb,
        verbose=False,
    )
    registry.build(folders=folders or settings.index_folders or None)

    key = _resolve_root(root)
    _executors[key] = ToolExecutor(registry)

    return {
        "root": key,
        "index_count": len(registry.catalog),
        "total_docs": sum(e.doc_count for e in registry.catalog.values()),
        "indexes": sorted(registry.catalog.keys()),
    }


@mcp.tool
def list_indexes(root: str) -> str:
    """Liste les index BM25 disponibles pour `root` (deja construits via build_index)."""
    return _get_executor(root).execute("list_indexes", {})


@mcp.tool
def search_index(
    root: str,
    query: str,
    folders: Optional[list[str]] = None,
    top_k: int = 5,
) -> str:
    """Recherche BM25 dans un ou plusieurs index de `root` via une requete textuelle."""
    return _get_executor(root).execute(
        "search_index", {"query": query, "folders": folders, "top_k": top_k}
    )


@mcp.tool
def read_file(root: str, abs_path: str, max_chars: int = 8000) -> str:
    """Lit le contenu d'un fichier indexe (chemin absolu issu de search_index)."""
    return _get_executor(root).execute(
        "read_file", {"abs_path": abs_path, "max_chars": max_chars}
    )


@mcp.tool
def multi_search(root: str, searches: list[dict]) -> str:
    """Effectue plusieurs recherches BM25 en parallele sur des index differents de `root`."""
    return _get_executor(root).execute("multi_search", {"searches": searches})


@mcp.tool
def grep_in_index(
    root: str,
    pattern: str,
    folder: str,
    case_sensitive: bool = False,
    max_results: int = 10,
) -> str:
    """Recherche une chaine exacte/regex dans les fichiers d'un index de `root`."""
    return _get_executor(root).execute(
        "grep_in_index",
        {
            "pattern": pattern,
            "folder": folder,
            "case_sensitive": case_sensitive,
            "max_results": max_results,
        },
    )


if __name__ == "__main__":
    mcp.run()
