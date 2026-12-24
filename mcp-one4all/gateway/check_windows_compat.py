#!/usr/bin/env python3
"""Audit de compatibilite Windows + completude fonctionnelle des MCP.

Parcourt chaque sous-dossier de Add-on-Mcp-Rag/ (localise par structure, comme
gateway_server.py, jamais par nom en dur) et verifie pour chacun :

1. Pret pour le gateway mcp-one4all : point d'entree FastMCP(...).run()
   detectable, dependances declarees/deductibles, mcp.json present ou
   generable par onboarding.py.
2. Utilisable en MCP independant (hors gateway) : README present, et si le
   dossier fournit ses propres scripts d'installation/lancement (*.sh),
   un equivalent Windows (*.ps1/*.bat) existe aussi.
3. Compatibilite native Windows du code Python du dossier : imports stdlib
   unix-only, appels os.fork/setsid/killpg, signal.SIGKILL/SIGHUP non
   proteges, os.symlink, chemins absolus unix en dur, commande "python3"
   codee en dur (au lieu de sys.executable / resolution gateway).
4. Dependances (requirements.txt/pyproject.toml) connues pour etre
   specifiques Linux sans marqueur d'environnement (sys_platform).

Ce script est purement en lecture (aucune modification de fichier). Ecrit en
stdlib pur (pas de fcntl/os.fork/etc.) pour pouvoir tourner sur Windows.

Usage:
    python3 gateway/check_windows_compat.py [--json] [nom_dossier ...]

Code de sortie: 0 si aucun dossier "bloquant" (ni pret-gateway ni
utilisable en standalone), 1 sinon. Les risques Windows detectes dans le
code sont informatifs et ne changent pas le code de sortie (ce sont des
signaux a verifier manuellement, pas des certitudes).
"""

from __future__ import annotations

import argparse
import ast
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import onboarding  # noqa: E402  (reutilise find_entrypoint/find_declared_requirements/scan_imports)

GATEWAY_ROOT = Path(__file__).resolve().parent

EXCLUDED_DIR_PARTS = {
    ".venv", "venv", "__pycache__", "node_modules", "python_embed",
    "site-packages", ".git",
}

UNIX_ONLY_STDLIB = {
    "fcntl", "termios", "tty", "pty", "grp", "pwd", "resource",
    "curses", "syslog", "posix", "readline",
}

# Paquets pip connus pour etre specifiques Linux (backend D-Bus/ALSA/systemd/X11
# direct) quand ils sont declares sans marqueur d'environnement (sys_platform).
LINUX_ONLY_PACKAGES = {
    "secretstorage", "dbus-python", "dbus", "pyalsaaudio", "evdev",
    "systemd-python", "python-xlib", "pygobject",
}

UNIX_ABS_PATH_RE = re.compile(r"""["'](/(?:tmp|home|usr|var|etc|mnt|root)/[^"']*)["']""")
PY3_LITERAL_RE = re.compile(r"""["']python3["']""")


def log(msg: str) -> None:
    print(msg, file=sys.stderr)


def find_add_on_dir() -> Path:
    """Meme logique de decouverte que gateway_server.py::_find_add_on_dir."""
    parent = GATEWAY_ROOT.parent
    candidates = [
        d for d in parent.iterdir()
        if d.is_dir() and d != GATEWAY_ROOT and (d / ".venv").is_dir()
    ]
    if len(candidates) == 1:
        return candidates[0]
    if len(candidates) > 1:
        raise RuntimeError(
            f"plusieurs dossiers avec un .venv trouves sous {parent}: "
            f"{[c.name for c in candidates]} - impossible de choisir"
        )
    manifest_dirs = [
        d for d in parent.iterdir()
        if d.is_dir() and d != GATEWAY_ROOT and any(d.glob("*/mcp.json"))
    ]
    if len(manifest_dirs) == 1:
        return manifest_dirs[0]
    raise RuntimeError(
        f"impossible de localiser automatiquement le dossier des add-ons MCP sous {parent}"
    )


def iter_python_files(child_dir: Path):
    for py_file in child_dir.rglob("*.py"):
        if any(part in EXCLUDED_DIR_PARTS for part in py_file.parts):
            continue
        yield py_file


def scan_windows_risks(child_dir: Path) -> list[dict]:
    """Analyse statique du code Python du dossier pour des motifs unix-only."""
    risks: list[dict] = []
    for py_file in iter_python_files(child_dir):
        try:
            text = py_file.read_text(errors="ignore")
        except OSError:
            continue
        rel = str(py_file.relative_to(child_dir))

        try:
            tree = ast.parse(text)
        except SyntaxError:
            tree = None

        if tree is not None:
            for node in ast.walk(tree):
                if isinstance(node, ast.Import):
                    for alias in node.names:
                        top = alias.name.split(".")[0]
                        if top in UNIX_ONLY_STDLIB:
                            risks.append({
                                "file": rel, "line": node.lineno,
                                "kind": "import_unix_only",
                                "detail": f"import '{top}' (module stdlib absent sur Windows)",
                            })
                elif isinstance(node, ast.ImportFrom) and node.module:
                    top = node.module.split(".")[0]
                    if top in UNIX_ONLY_STDLIB:
                        risks.append({
                            "file": rel, "line": node.lineno,
                            "kind": "import_unix_only",
                            "detail": f"from '{top}' import ... (module stdlib absent sur Windows)",
                        })
                elif isinstance(node, ast.Attribute):
                    owner = getattr(node.value, "id", None)
                    if owner == "os" and node.attr in ("fork", "setsid", "killpg"):
                        risks.append({
                            "file": rel, "line": node.lineno,
                            "kind": "os_call_unix_only",
                            "detail": f"os.{node.attr}(...) inexistant sur Windows",
                        })
                    elif owner == "os" and node.attr == "symlink":
                        risks.append({
                            "file": rel, "line": node.lineno,
                            "kind": "symlink",
                            "detail": "os.symlink(...) requiert des privileges admin sur Windows",
                        })
                    elif owner == "signal" and node.attr in ("SIGKILL", "SIGHUP"):
                        risks.append({
                            "file": rel, "line": node.lineno,
                            "kind": "signal_unix_only",
                            "detail": f"signal.{node.attr} n'existe pas sur Windows (utiliser getattr(signal, '{node.attr}', None))",
                        })

        for i, line in enumerate(text.splitlines(), start=1):
            if UNIX_ABS_PATH_RE.search(line) and not line.strip().startswith(("#", '"""', "'''")):
                m = UNIX_ABS_PATH_RE.search(line)
                risks.append({
                    "file": rel, "line": i,
                    "kind": "hardcoded_unix_path",
                    "detail": f"chemin absolu unix en dur: {m.group(1)} (utiliser tempfile/Path.home()/config)",
                })
            if PY3_LITERAL_RE.search(line) and ("subprocess" in text or "Popen" in text):
                risks.append({
                    "file": rel, "line": i,
                    "kind": "hardcoded_python3_command",
                    "detail": "commande 'python3' en dur (absente par defaut sur Windows) - preferer sys.executable",
                })
    return risks


def scan_dependency_risks(child_dir: Path) -> list[dict]:
    risks: list[dict] = []
    for name in ("requirements.txt", "requirements.in"):
        req = child_dir / name
        if not req.is_file():
            continue
        for i, line in enumerate(req.read_text().splitlines(), start=1):
            raw = line.strip()
            if not raw or raw.startswith("#"):
                continue
            pkg = re.split(r"[=<>!~\[; ]", raw, 1)[0].lower()
            has_marker = ";" in raw and "sys_platform" in raw
            if pkg in LINUX_ONLY_PACKAGES and not has_marker:
                risks.append({
                    "file": name, "line": i,
                    "kind": "linux_only_dependency",
                    "detail": f"'{pkg}' est specifique Linux et declare sans marqueur "
                              f"d'environnement (ex: '{pkg} ; sys_platform == \"linux\"')",
                })
    return risks


def check_standalone_readiness(child_dir: Path) -> dict:
    has_readme = any((child_dir / n).is_file() for n in ("README.md", "README.rst", "README.txt"))
    sh_scripts = [p for p in child_dir.glob("*.sh")] + [p for p in child_dir.glob("setup_os/*/*.sh")]
    win_scripts = (
        list(child_dir.glob("*.ps1")) + list(child_dir.glob("*.bat"))
        + list(child_dir.glob("setup_os/*/*.ps1")) + list(child_dir.glob("setup_os/*/*.bat"))
    )
    missing_windows_launcher = bool(sh_scripts) and not win_scripts
    return {
        "has_readme": has_readme,
        "own_launch_scripts_unix": [str(p.relative_to(child_dir)) for p in sh_scripts],
        "own_launch_scripts_windows": [str(p.relative_to(child_dir)) for p in win_scripts],
        "missing_windows_launcher": missing_windows_launcher,
        "ready": has_readme and not missing_windows_launcher,
    }


def check_gateway_readiness(child_dir: Path) -> dict:
    manifest_path = child_dir / "mcp.json"
    if manifest_path.is_file():
        try:
            json.loads(manifest_path.read_text())
            return {"mcp_json": "present", "entrypoint": None, "ready": True}
        except Exception as e:
            return {"mcp_json": f"invalide: {e}", "entrypoint": None, "ready": False}

    entrypoint = onboarding.find_entrypoint(child_dir)
    if entrypoint is None:
        return {
            "mcp_json": "absent",
            "entrypoint": None,
            "ready": False,
            "reason": "aucun FastMCP(...).run() detecte - pas montable tel quel par le gateway",
        }
    packages = onboarding.find_declared_requirements(child_dir)
    source = "requirements declares"
    if packages is None:
        packages = onboarding.scan_imports(entrypoint)
        source = "imports scannes (best-effort)"
    return {
        "mcp_json": "absent (generable automatiquement par onboarding.py)",
        "entrypoint": str(entrypoint.relative_to(child_dir)),
        "dependencies_source": source,
        "dependencies": [p for p in packages if p not in ("fastmcp", "mcp")],
        "ready": True,
    }


def audit_folder(child_dir: Path) -> dict:
    gateway_info = check_gateway_readiness(child_dir)
    standalone_info = check_standalone_readiness(child_dir)
    windows_risks = scan_windows_risks(child_dir)
    dependency_risks = scan_dependency_risks(child_dir)

    blocking = not (gateway_info["ready"] or standalone_info["ready"])

    return {
        "name": child_dir.name,
        "gateway": gateway_info,
        "standalone": standalone_info,
        "windows_risks": windows_risks,
        "dependency_risks": dependency_risks,
        "blocking": blocking,
    }


def print_human(report: list[dict]) -> None:
    for entry in report:
        name = entry["name"]
        gw = "OK" if entry["gateway"]["ready"] else "NON"
        sa = "OK" if entry["standalone"]["ready"] else "NON"
        status = "BLOQUANT" if entry["blocking"] else "OK"
        print(f"\n=== {name} [{status}] ===")
        print(f"  gateway mcp-one4all : {gw}  ({entry['gateway']})")
        print(f"  usage independant   : {sa}  ({entry['standalone']})")
        risks = entry["windows_risks"] + entry["dependency_risks"]
        if not risks:
            print("  compat Windows      : aucun signal detecte")
        else:
            print(f"  compat Windows      : {len(risks)} signal(aux) a verifier")
            for r in risks:
                print(f"    - {r['file']}:{r['line']} [{r['kind']}] {r['detail']}")


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("folders", nargs="*", help="noms de sous-dossiers a auditer (defaut: tous)")
    parser.add_argument("--json", action="store_true", help="sortie JSON brute")
    args = parser.parse_args()

    add_on_dir = find_add_on_dir()

    if args.folders:
        targets = [add_on_dir / name for name in args.folders]
        for t in targets:
            if not t.is_dir():
                log(f"dossier introuvable: {t}")
                return 2
    else:
        targets = [
            d for d in sorted(add_on_dir.iterdir())
            if d.is_dir() and not d.name.startswith(".") and d.name != ".venv"
        ]

    report = [audit_folder(t) for t in targets]

    if args.json:
        print(json.dumps(report, indent=2, ensure_ascii=False))
    else:
        print_human(report)

    return 1 if any(e["blocking"] for e in report) else 0


if __name__ == "__main__":
    sys.exit(main())
