"""Emplacement du MCP (copie de mcp-one4all dans ce projet). Aucun chemin hors du projet."""
import sys
from pathlib import Path

from mcp import StdioServerParameters

ROOT = Path(__file__).resolve().parent.parent / "mcp-one4all"
ADD_ON = ROOT / "Add-on-Mcp-Rag"  # contient .venv et un dossier par MCP enfant (voir mcp-one4all/CLAUDE.md)


def one4all_params(env: dict | None = None) -> StdioServerParameters:
    """Lance l'agrégateur copié dans le projet, avec SON venv (dépendances différentes de la Gateway : fastmcp 4)."""
    python = ADD_ON / ".venv" / ("Scripts/python.exe" if sys.platform == "win32" else "bin/python3")
    if not python.is_file():
        raise FileNotFoundError(f"venv du MCP absent : {python} (lancer launch.sh / launch.bat)")
    import mcp_runtime  # secrets du coffre : dossier de config d'exécution, ou MCP à ne pas monter si le coffre est verrouillé
    full = {**mcp_runtime.prepare(), **(env or {})}
    return StdioServerParameters(command=str(python), args=[str(ROOT / "gateway" / "gateway_server.py")], env=full)

