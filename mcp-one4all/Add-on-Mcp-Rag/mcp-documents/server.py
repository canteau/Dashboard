#!/usr/bin/env python3
"""MCP documents (lecture seule) : interroge les bases de connaissances du Dashboard (tuile « Bases de connaissances »).

Les documents (texte, PDF, Office, images par OCR) sont indexés en BM25 par la Gateway dans gateway/data/knowledge/ ;
ce MCP ne fait que lire ces index (logique partagée : gateway/knowledge.py). Aucun identifiant, rien à configurer.
"""
import sys
from pathlib import Path
from typing import Any

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "gateway"))
import knowledge

try:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

mcp = FastMCP("documents", **cache_kwargs())
install_error_semantics(mcp)


@mcp.tool()
def list_bases() -> list[dict[str, Any]]:
    """List the knowledge bases (name, number of documents and passages). Call first to know which base to search."""
    return knowledge.list_bases()


@mcp.tool()
def search(base: str, query: str, top_k: int = 5) -> list[dict[str, Any]]:
    """BM25 keyword search in one knowledge base. Returns the best passages: file, chunk number, score and a snippet."""
    return knowledge.search(base, query, top_k)["results"]


@mcp.tool()
def read_passage(base: str, file: str, chunk: int = 0) -> dict[str, Any]:
    """Read the full text of one passage (file + chunk number returned by search)."""
    return knowledge.chunk(base, file, chunk)


if __name__ == "__main__":
    mcp.run()
