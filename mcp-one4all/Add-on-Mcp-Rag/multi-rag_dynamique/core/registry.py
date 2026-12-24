"""
Dynamic Index Registry
Scanne un répertoire racine, crée un index BM25 par sous-dossier,
et maintient un catalogue de métadonnées.
"""

from __future__ import annotations

import json
import os
import re
import time
from dataclasses import dataclass, field, asdict
from pathlib import Path
from typing import Optional

import pathspec
from rank_bm25 import BM25Okapi
from nltk.tokenize import word_tokenize
import nltk

# Téléchargement silencieux du tokenizer
try:
    nltk.data.find("tokenizers/punkt_tab")
except LookupError:
    nltk.download("punkt_tab", quiet=True)
try:
    nltk.data.find("tokenizers/punkt")
except LookupError:
    nltk.download("punkt", quiet=True)


# ---------------------------------------------------------------------------
# Configuration par défaut des extensions à indexer
# ---------------------------------------------------------------------------
DEFAULT_EXTENSIONS = {
    # Code
    ".py", ".js", ".ts", ".java", ".c", ".cpp", ".h", ".cs", ".go",
    ".rb", ".php", ".sh", ".bash", ".zsh",
    # ABAL / Alliance Software
    ".s", ".ovl", ".ext", ".dcl", ".cst", ".var", ".wid",
    # Config / données
    ".json", ".yaml", ".yml", ".toml", ".ini", ".conf", ".env",
    # Docs
    ".md", ".txt", ".rst", ".adoc",
    # Web
    ".html", ".css", ".xml",
    # Dockerfile
    ".dockerfile",
}

# Dossiers à ignorer toujours
DEFAULT_SKIP_DIRS = {
    ".git", ".idea", "__pycache__", "node_modules", ".venv", "venv",
    "dist", "build", "target", ".cache", ".tox",
}


# ---------------------------------------------------------------------------
# Structures de données
# ---------------------------------------------------------------------------

@dataclass
class IndexedDoc:
    """Un document indexé avec ses métadonnées."""
    doc_id: int
    path: str           # Chemin absolu
    rel_path: str       # Chemin relatif à la racine du projet
    folder: str         # Nom du dossier (label de l'index)
    extension: str
    size_bytes: int
    tokens: list[str]   # Tokens BM25
    # Le contenu brut n'est pas stocké ici (trop lourd)


@dataclass
class IndexEntry:
    """Entrée du catalogue pour un index BM25 (un dossier)."""
    folder_name: str          # ex: "src_java", "docker", "docs"
    folder_path: str          # Chemin absolu du dossier
    doc_count: int
    file_extensions: list[str]
    total_tokens: int
    built_at: float           # timestamp
    description: str = ""     # Résumé généré automatiquement

    def to_tool_description(self) -> str:
        exts = ", ".join(sorted(self.file_extensions)[:8])
        return (
            f"Index '{self.folder_name}' — {self.doc_count} fichiers "
            f"({exts}) dans {self.folder_path}"
        )


# ---------------------------------------------------------------------------
# Tokenizer
# ---------------------------------------------------------------------------

def tokenize(text: str) -> list[str]:
    """Tokenize et normalise un texte pour BM25."""
    text = text.lower()
    # Garder chiffres + lettres, retirer ponctuation sauf _ et .
    text = re.sub(r"[^\w\s._]", " ", text)
    tokens = word_tokenize(text)
    # Filtrer les tokens trop courts
    return [t for t in tokens if len(t) > 1]


# ---------------------------------------------------------------------------
# Lecteur de .gitignore
# ---------------------------------------------------------------------------

def _load_gitignore(root: Path) -> Optional[pathspec.PathSpec]:
    gi = root / ".gitignore"
    if gi.exists():
        return pathspec.PathSpec.from_lines("gitwildmatch", gi.read_text().splitlines())
    return None


# ---------------------------------------------------------------------------
# Registry principal
# ---------------------------------------------------------------------------

class DynamicIndexRegistry:
    """
    Scanne `root_path`, construit un index BM25 par dossier de premier niveau,
    et expose un catalogue de métadonnées utilisable par l'orchestrateur.
    """

    def __init__(
        self,
        root_path: str | Path,
        extensions: set[str] | None = None,
        skip_dirs: set[str] | None = None,
        max_file_kb: int = 512,
        verbose: bool = False,
    ):
        self.root = Path(root_path).resolve()
        self.extensions = extensions or DEFAULT_EXTENSIONS
        self.skip_dirs = skip_dirs or DEFAULT_SKIP_DIRS
        self.max_file_bytes = max_file_kb * 1024
        self.verbose = verbose

        # folder_name -> BM25Okapi
        self._indexes: dict[str, BM25Okapi] = {}
        # folder_name -> list[IndexedDoc]
        self._docs: dict[str, list[IndexedDoc]] = {}
        # Catalogue
        self.catalog: dict[str, IndexEntry] = {}

        self._gitignore = _load_gitignore(self.root)
        self._doc_counter = 0

    # ------------------------------------------------------------------
    # Construction des index
    # ------------------------------------------------------------------

    def build(self, folders: list[str] | None = None) -> None:
        """
        Construit les index BM25.
        `folders` : liste de sous-dossiers à indexer. Si None → tous.
        """
        targets = self._discover_folders(folders)
        if self.verbose:
            print(f"[Registry] {len(targets)} dossiers à indexer sous {self.root}")

        for folder_path in targets:
            self._build_folder_index(folder_path)

    def _discover_folders(self, folders: list[str] | None) -> list[Path]:
        """Retourne la liste des dossiers à indexer."""
        if folders:
            return [self.root / f for f in folders if (self.root / f).is_dir()]

        result = []
        for item in sorted(self.root.iterdir()):
            if item.is_dir() and item.name not in self.skip_dirs:
                result.append(item)
        # Ajouter la racine elle-même (fichiers à la racine)
        result.append(self.root)
        return result

    def _build_folder_index(self, folder_path: Path) -> None:
        folder_name = folder_path.name if folder_path != self.root else "_root"
        files = list(self._walk_files(folder_path))

        if not files:
            return

        docs: list[IndexedDoc] = []
        corpus: list[list[str]] = []
        extensions_seen: set[str] = set()
        total_tokens = 0

        for fpath in files:
            content = self._read_file(fpath)
            if content is None:
                continue

            ext = fpath.suffix.lower()
            extensions_seen.add(ext)

            # Enrichir les tokens avec le chemin (aide pour les recherches structurelles)
            path_tokens = tokenize(str(fpath.relative_to(self.root)))
            content_tokens = tokenize(content)
            all_tokens = path_tokens + content_tokens

            if not all_tokens:
                continue

            doc = IndexedDoc(
                doc_id=self._doc_counter,
                path=str(fpath),
                rel_path=str(fpath.relative_to(self.root)),
                folder=folder_name,
                extension=ext,
                size_bytes=fpath.stat().st_size,
                tokens=all_tokens,
            )
            docs.append(doc)
            corpus.append(all_tokens)
            total_tokens += len(all_tokens)
            self._doc_counter += 1

        if not docs:
            return

        self._docs[folder_name] = docs
        self._indexes[folder_name] = BM25Okapi(corpus)

        entry = IndexEntry(
            folder_name=folder_name,
            folder_path=str(folder_path),
            doc_count=len(docs),
            file_extensions=sorted(extensions_seen),
            total_tokens=total_tokens,
            built_at=time.time(),
        )
        self.catalog[folder_name] = entry

        if self.verbose:
            print(f"  ✓ {folder_name:30s} {len(docs):4d} docs  {total_tokens:8d} tokens")

    def _walk_files(self, folder: Path):
        """Parcourt récursivement un dossier en respectant gitignore."""
        for dirpath, dirnames, filenames in os.walk(folder):
            dp = Path(dirpath)

            # Filtrer les sous-dossiers à ignorer
            dirnames[:] = [
                d for d in dirnames
                if d not in self.skip_dirs
                and not self._is_ignored(dp / d)
            ]

            for fname in filenames:
                fpath = dp / fname
                if fpath.suffix.lower() in self.extensions:
                    if not self._is_ignored(fpath):
                        if fpath.stat().st_size <= self.max_file_bytes:
                            yield fpath

    def _is_ignored(self, path: Path) -> bool:
        if self._gitignore is None:
            return False
        try:
            rel = path.relative_to(self.root)
            return self._gitignore.match_file(str(rel))
        except ValueError:
            return False

    @staticmethod
    def _read_file(path: Path) -> str | None:
        """Lit un fichier texte, retourne None si illisible."""
        for enc in ("utf-8", "latin-1", "cp1252"):
            try:
                return path.read_text(encoding=enc)
            except (UnicodeDecodeError, PermissionError):
                continue
        return None

    # ------------------------------------------------------------------
    # API de recherche
    # ------------------------------------------------------------------

    def search(
        self,
        query: str,
        folder_names: list[str] | None = None,
        top_k: int = 5,
    ) -> list[dict]:
        """
        Recherche dans un ou plusieurs index.
        Retourne les top_k résultats triés par score.
        """
        query_tokens = tokenize(query)
        if not query_tokens:
            return []

        targets = folder_names or list(self._indexes.keys())
        results: list[dict] = []

        for fname in targets:
            if fname not in self._indexes:
                continue
            bm25 = self._indexes[fname]
            docs = self._docs[fname]
            scores = bm25.get_scores(query_tokens)

            for i, score in enumerate(scores):
                if score > 0:
                    doc = docs[i]
                    results.append({
                        "score": float(score),
                        "folder": fname,
                        "rel_path": doc.rel_path,
                        "abs_path": doc.path,
                        "extension": doc.extension,
                        "size_bytes": doc.size_bytes,
                    })

        results.sort(key=lambda r: r["score"], reverse=True)
        return results[:top_k]

    def get_file_content(self, abs_path: str, max_chars: int = 8000) -> str:
        """Retourne le contenu d'un fichier (tronqué si nécessaire)."""
        path = Path(abs_path)
        if not path.exists():
            return f"[Fichier introuvable : {abs_path}]"
        content = self._read_file(path)
        if content is None:
            return f"[Impossible de lire : {abs_path}]"
        if len(content) > max_chars:
            return content[:max_chars] + f"\n... [tronqué — {len(content)} chars total]"
        return content

    # ------------------------------------------------------------------
    # Catalogue
    # ------------------------------------------------------------------

    def get_catalog_json(self) -> str:
        """Sérialise le catalogue en JSON compact pour le system prompt."""
        data = {
            k: {
                "doc_count": v.doc_count,
                "extensions": v.file_extensions,
                "path": v.folder_path,
                "description": v.description,
            }
            for k, v in self.catalog.items()
        }
        return json.dumps(data, ensure_ascii=False, indent=2)

    def save_catalog(self, path: str | Path) -> None:
        Path(path).write_text(
            json.dumps({k: asdict(v) for k, v in self.catalog.items()},
                       ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def __repr__(self) -> str:
        return (
            f"DynamicIndexRegistry(root={self.root}, "
            f"indexes={list(self.catalog.keys())})"
        )
