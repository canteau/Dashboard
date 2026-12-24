#!/usr/bin/env python3
"""Génère les annexes de rebuild_ia : le code source COMPLET du projet, en Markdown, par zone.

    python3 rebuild_ia/build_sources_bundle.py          # écrit rebuild_ia/sources/*.md + MANIFEST.json
    python3 rebuild_ia/build_sources_bundle.py --check  # compare sans écrire (code 1 si périmé)

Chaque fichier source est inclus tel quel, précédé d'un marqueur `<!-- FILE: chemin sha256=... -->` et placé dans un bloc de
code. `restore_from_bundle.py` relit ces annexes et recrée l'arborescence à l'identique (vérification du hash).

JAMAIS inclus : identifiants et configs réelles (config/*.json hors *.example.json, config.json, ssh-config.json, known_hosts),
gateway/data/, modèles, venv, node_modules, dist, captures et images binaires, python_embed, .git.
"""
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = Path(__file__).resolve().parent / "sources"

SKIP_DIRS = {".git", ".venv", "venv", "node_modules", "dist", "dist-deb", "__pycache__", "models", "data", "python_embed", ".idea",
             "egg-info", "tutorial", "rebuild_ia", ".pytest_cache", "cache"}
SKIP_SUFFIX = {".jpg", ".jpeg", ".png", ".gif", ".ico", ".gguf", ".docx", ".odt", ".pyc", ".enc", ".lock", ".tmp", ".zip", ".deb"}
TEXT_SUFFIX = {".py", ".js", ".jsx", ".mjs", ".cjs", ".css", ".html", ".json", ".md", ".sh", ".ps1", ".bat", ".txt", ".svg", ".desktop",
               ".in", ".toml", ".yml", ".yaml", ".example", ".wxs", ".cmd", ""}
LANG = {".py": "python", ".js": "javascript", ".jsx": "jsx", ".mjs": "javascript", ".cjs": "javascript", ".css": "css", ".html": "html",
        ".json": "json", ".md": "markdown", ".sh": "bash", ".ps1": "powershell", ".bat": "bat", ".svg": "xml", ".wxs": "xml", ".cmd": "bat", ".toml": "toml"}


def secret(rel: Path) -> bool:
    """Fichiers d'identifiants / d'état local à ne jamais exporter."""
    n, parts = rel.name, rel.parts
    if n in {"config.json", "ssh-config.json", "known_hosts", ".onboarding_status.json", ".env", "vault.enc", "llm.json"}:
        return True
    if "config" in parts and rel.suffix == ".json" and not n.endswith(".example.json"):
        return True
    if ".tools_snapshot" in parts or n in {"usage.log.jsonl", "exposure_grants.json", "exposure.json.bak", "exposure.json.paused"}:
        return True
    if n.endswith(".lock") or n.startswith(".~lock"):
        return True
    return False


AGENT_FILES = {"claude.md", "agents.md", "gemini.md", "copilot-instructions.md"}


def wanted(rel: Path) -> bool:
    # fichiers de consignes pour assistants IA : jamais dans les annexes ni dans le dépôt publié
    if rel.name.lower() in AGENT_FILES or any(p in {".claude", ".cursor"} or p == ".github" and "skills" in rel.parts for p in rel.parts[:-1]):
        return False
    if any(p in SKIP_DIRS or p.endswith(".egg-info") for p in rel.parts[:-1]):
        return False
    if rel.suffix.lower() in SKIP_SUFFIX or secret(rel):
        return False
    # données de l'utilisateur : MCP ajoutés (.dashboard-added.json) et skills générés (.generated) ne font pas partie du code source
    if any((ROOT / par / m).exists() for par in rel.parents if par != Path(".") for m in (".dashboard-added.json", ".generated")):
        return False
    if rel.name in {"package-lock.json"}:
        return False
    if any(p in {"test", "tests"} for p in rel.parts[:-1]) or rel.name.startswith("test_"):
        return False
    if rel.name.lower().startswith("readme") and "mcp-one4all" in rel.parts and "Add-on-Mcp-Rag" in rel.parts:
        return False  # READMEs des MCP enfants : la spec les remplace
    return rel.suffix.lower() in TEXT_SUFFIX or rel.name in {"dashboard", "Dockerfile"}


ZONES = {
    "01-racine-et-packaging": ["launch.sh", "launch.bat", "install.sh", "install.ps1", "VERSION", ".gitignore", ".dockerignore", "Dockerfile", "README.md", "docs", "packaging"],
    "02-gateway": ["gateway"],
    "03-frontend-electron": ["frontend/electron", "frontend/index.html", "frontend/package.json", "frontend/vite.config.js", "frontend/scripts"],
    "04-frontend-src-code": [],  # rempli ci-dessous (src hors CSS)
    "05-frontend-src-css": [],
    "06-mcp-one4all": ["mcp-one4all"],
}


def files_of(entry: str):
    p = ROOT / entry
    if p.is_file():
        yield p
    elif p.is_dir():
        for f in sorted(p.rglob("*")):
            if f.is_file():
                yield f


def collect():
    zones = {}
    for zone, entries in ZONES.items():
        got = []
        for e in entries:
            got += [f for f in files_of(e) if wanted(f.relative_to(ROOT))]
        zones[zone] = got
    src = [f for f in files_of("frontend/src") if wanted(f.relative_to(ROOT))]
    zones["04-frontend-src-code"] = [f for f in src if f.suffix != ".css"]
    zones["05-frontend-src-css"] = [f for f in src if f.suffix == ".css"]
    return zones


def fence_for(text: str) -> str:
    longest = max([len(m) for m in re.findall(r"`+", text)] + [2])
    return "`" * (longest + 1)


def check() -> int:
    """--check : compare les fichiers actuels au MANIFEST.json des annexes (rien n'est écrit). Code 1 si les annexes sont périmées."""
    old = json.loads((OUT / "MANIFEST.json").read_text(encoding="utf-8")) if (OUT / "MANIFEST.json").is_file() else {}
    now = {}
    for files in collect().values():
        for f in files:
            try:
                now[f.relative_to(ROOT).as_posix()] = hashlib.sha256(f.read_text(encoding="utf-8").encode("utf-8")).hexdigest()
            except UnicodeDecodeError:
                continue
    changed = sorted(k for k in now if k in old and old[k]["sha256"] != now[k])
    added, removed = sorted(set(now) - set(old)), sorted(set(old) - set(now))
    for label, lst in (("modifiés", changed), ("nouveaux", added), ("supprimés", removed)):
        if lst:
            print(f"annexes périmées, fichiers {label} ({len(lst)}) : " + ", ".join(lst[:15]) + (" …" if len(lst) > 15 else ""))
    if not (changed or added or removed):
        print("annexes à jour")
    return 1 if (changed or added or removed) else 0


def main():
    if "--check" in sys.argv:
        return check()
    OUT.mkdir(exist_ok=True)
    manifest = {}
    for zone, files in collect().items():
        parts = [f"# Sources — {zone}\n\nGénéré par `build_sources_bundle.py`. Chaque bloc = un fichier, à recréer à l'identique au chemin indiqué (relatif à la racine du projet).\n"]
        for f in files:
            rel = f.relative_to(ROOT).as_posix()
            try:
                text = f.read_text(encoding="utf-8")
            except UnicodeDecodeError:
                continue
            h = hashlib.sha256(text.encode("utf-8")).hexdigest()
            fence = fence_for(text)
            parts.append(f"\n<!-- FILE: {rel} sha256={h} -->\n{fence}{LANG.get(f.suffix.lower(), '')}\n{text}\n{fence}\n")
            manifest[rel] = {"zone": zone, "bytes": len(text.encode("utf-8")), "sha256": h}
        (OUT / f"{zone}.md").write_text("".join(parts), encoding="utf-8")
        print(f"{zone}: {len(files)} fichiers")
    (OUT / "MANIFEST.json").write_text(json.dumps(manifest, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"total : {len(manifest)} fichiers, {sum(m['bytes'] for m in manifest.values()) // 1024} Ko")


if __name__ == "__main__":
    sys.exit(main())
