#!/usr/bin/env python3
"""Lanceur autolocalisant du gateway MCP Add-on.

Aucun chemin en dur: ce script ne connait pas l'emplacement du projet.
Il le cherche sous le dossier personnel de l'utilisateur courant
(detecte a l'execution), met le resultat en cache pour les lancements
suivants, et l'invalide automatiquement si le cache pointe vers un
fichier qui n'existe plus (projet deplace/renomme).
"""

import json
import os
import sys
from pathlib import Path

CACHE_FILE = Path.home() / ".cache" / "add-on-mcp" / "gateway_location.json"
SKIP_DIR_NAMES = {
    ".git", "node_modules", ".venv", "venv", "env", "site-packages",
    "__pycache__", ".cache", ".local", ".config", ".npm", ".cargo",
    ".rustup", "AppData", "Library", ".mozilla", ".vscode",
}


def _candidates(root: Path, max_depth: int):
    root = root.resolve()
    base_depth = len(root.parts)
    stack = [root]
    while stack:
        current = stack.pop()
        try:
            entries = list(current.iterdir())
        except (PermissionError, OSError):
            continue
        for entry in entries:
            if not entry.is_dir() or entry.name.startswith(".") or entry.name in SKIP_DIR_NAMES:
                continue
            if entry.name == "gateway":
                script = entry / "gateway_server.py"
                if script.is_file():
                    yield script
                    continue
            if len(entry.parts) - base_depth < max_depth:
                stack.append(entry)


def find_gateway_script() -> Path:
    override = os.environ.get("MCP_ONE4ALL")
    if override and Path(override).is_file():
        return Path(override)

    if CACHE_FILE.is_file():
        try:
            cached = Path(json.loads(CACHE_FILE.read_text())["script"])
            if cached.is_file():
                return cached
        except Exception:
            pass

    for hit in _candidates(Path.home(), max_depth=8):
        CACHE_FILE.parent.mkdir(parents=True, exist_ok=True)
        CACHE_FILE.write_text(json.dumps({"script": str(hit)}))
        return hit

    raise FileNotFoundError(
        "gateway_server.py introuvable sous le dossier personnel. "
        "Definissez la variable d'environnement MCP_ONE4ALL si le "
        "projet est stocke hors de $HOME."
    )


def find_python(gateway_script: Path) -> str:
    add_on_dir_candidates = [
        d for d in gateway_script.parent.parent.iterdir()
        if d.is_dir() and (d / ".venv").is_dir()
    ]
    if len(add_on_dir_candidates) == 1:
        venv = add_on_dir_candidates[0] / ".venv"
        candidate = (venv / "Scripts" / "python.exe") if os.name == "nt" else (venv / "bin" / "python3")
        if candidate.is_file():
            return str(candidate)
    return sys.executable


def main() -> None:
    script = find_gateway_script()
    python = find_python(script)
    os.execv(python, [python, str(script)])


if __name__ == "__main__":
    main()
