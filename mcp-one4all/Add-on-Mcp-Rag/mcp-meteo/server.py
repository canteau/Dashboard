#!/usr/bin/env python3
"""MCP météo (lecture seule) : recherche de ville et météo actuelle + prévisions, via Open-Meteo (gratuit, sans clé ni compte).

Aucun identifiant : rien à configurer. Unités au choix : celsius | fahrenheit (la vitesse du vent suit : km/h | mph).
La logique est dans meteo_core.py (partagée avec la Gateway du Dashboard).
"""
import sys
from pathlib import Path
from typing import Any

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parent))
import meteo_core

try:
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
    from mcp_compat import cache_kwargs, install_error_semantics
except ImportError:  # MCP utilisé hors de ce dépôt
    def cache_kwargs(*_a, **_k):
        return {}

    def install_error_semantics(_mcp):
        pass

mcp = FastMCP("meteo", **cache_kwargs())
install_error_semantics(mcp)


@mcp.tool()
def search_city(query: str, count: int = 5) -> list[dict[str, Any]]:
    """Search cities by name (any language). Returns name, country, region, latitude, longitude, timezone."""
    return meteo_core.search_city(query, count)


@mcp.tool()
def get_weather(latitude: float, longitude: float, unit: str = "celsius", days: int = 5) -> dict[str, Any]:
    """Current weather and daily forecast for a position. unit: celsius | fahrenheit (wind follows: km/h | mph)."""
    return meteo_core.get_weather(latitude, longitude, unit, days)


if __name__ == "__main__":
    mcp.run()
