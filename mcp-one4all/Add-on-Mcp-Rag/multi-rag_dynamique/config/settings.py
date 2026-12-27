"""
Configuration centralisée du système Multi-RAG.
Charge depuis settings.json si présent, sinon utilise les valeurs par défaut.
"""

from __future__ import annotations

import json
import os
import tempfile
from pathlib import Path
from dataclasses import dataclass, field


CONFIG_FILE = Path(__file__).parent / "settings.json"


@dataclass
class Settings:
    # Projet à analyser
    project_root: str = "."

    # Dossiers à indexer (vide = tous)
    index_folders: list[str] = field(default_factory=list)

    # Dossiers à exclure en plus des défauts
    extra_skip_dirs: list[str] = field(default_factory=list)

    # Extensions à indexer en plus des défauts
    extra_extensions: list[str] = field(default_factory=list)

    # Taille max d'un fichier indexé (Ko)
    max_file_kb: int = 512

    # Claude
    model: str = "claude-sonnet-4-6"
    max_tokens: int = 4096

    # Cache des index sur disque
    cache_dir: str = ".multi-rag-cache"
    use_cache: bool = True

    # Affichage
    verbose: bool = False

    @classmethod
    def load(cls) -> "Settings":
        s = cls()
        if CONFIG_FILE.exists():
            data = json.loads(CONFIG_FILE.read_text(encoding="utf-8"))
            for k, v in data.items():
                if hasattr(s, k):
                    setattr(s, k, v)
        # Surcharge par variables d'environnement
        if root := os.getenv("MULTIRAG_ROOT"):
            s.project_root = root
        if model := os.getenv("MULTIRAG_MODEL"):
            s.model = model
        return s

    def save(self) -> None:
        CONFIG_FILE.write_text(
            json.dumps(self.__dict__, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )


# ---------------------------------------------------------------------------
# Exemple de settings.json pour le projet Alliance Software
# ---------------------------------------------------------------------------
ALLIANCE_PRESET = {
    "project_root": "/chemin/vers/alliance",
    "index_folders": [
        "src_java",
        "sources",
        "interne",
        "scripts",
        "docker",
        "docs",
        "doc",
        "specifique",
        "templates",
        "tables",
    ],
    "extra_skip_dirs": [".github", "images", "lib", "packaging"],
    "extra_extensions": [".s", ".ovl", ".ext", ".dcl", ".cst", ".var", ".wid"],
    "max_file_kb": 256,
    "model": "claude-sonnet-4-6",
    "verbose": True,
    "cache_dir": str(Path(tempfile.gettempdir()) / "multi-rag-alliance-cache"),
}
