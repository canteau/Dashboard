#!/usr/bin/env python3
"""Onboarding automatique d'un nouveau MCP depose dans Add-on-Mcp-Rag/.

Quand un dossier sans mcp.json apparait dans le repertoire des add-ons,
ce module tente de le rendre utilisable sans intervention humaine :

1. Trouve le point d'entree (fichier .py qui construit un FastMCP et
   l'execute).
2. Trouve ses dependances (requirements.txt / pyproject.toml / a defaut
   scan des imports du fichier).
3. Installe les dependances manquantes dans le venv partage.
4. Ecrit un mcp.json genere.
5. Le lance reellement en stdio et verifie qu'il repond (list_tools).
6. Si echec, tente une correction (installer le module manquant signale
   par l'exception) et retente une fois.
7. Ecrit le resultat dans <dossier>/.onboarding_status.json.

Ce module ne modifie jamais un dossier qui a deja un mcp.json : un
manifeste existant est considere gere a la main / deja valide.

Limitation honnete: ceci garantit la compatibilite technique (le
serveur demarre, repond au protocole MCP). Ca ne peut pas garantir
qu'un MCP necessitant de vrais identifiants/tokens fonctionnera cote
metier sans que quelqu'un fournisse ces identifiants.
"""

import ast
import json
import re
import subprocess
import sys
import time
from pathlib import Path

STATUS_FILENAME = ".onboarding_status.json"

# Modules dont le nom d'import differe du nom du paquet pip.
IMPORT_TO_PIP = {
    "yaml": "pyyaml",
    "bs4": "beautifulsoup4",
    "PIL": "pillow",
    "dotenv": "python-dotenv",
    "jwt": "pyjwt",
    "OpenSSL": "pyopenssl",
}

# Modules stdlib ou deja garantis presents (fastmcp/mcp) - jamais a pip-installer seuls.
SKIP_MODULES = {
    "os", "sys", "re", "json", "time", "asyncio", "typing", "pathlib",
    "subprocess", "threading", "logging", "argparse", "dataclasses",
    "collections", "itertools", "functools", "datetime", "enum", "io",
    "shutil", "traceback", "inspect", "base64", "hashlib", "uuid",
    "core",  # modules internes du projet, pas des paquets pip
}


def log(msg: str) -> None:
    print(f"[onboarding] {msg}", file=sys.stderr, flush=True)


def find_entrypoint(child_dir: Path) -> Path | None:
    """Cherche le script qui demarre un serveur FastMCP/MCP dans ce dossier."""
    candidates = []
    for py_file in child_dir.rglob("*.py"):
        if any(part in {".venv", "venv", "__pycache__", "node_modules"} for part in py_file.parts):
            continue
        try:
            text = py_file.read_text(errors="ignore")
        except OSError:
            continue
        if ("FastMCP" in text or "mcp.server" in text) and re.search(r"\.run\s*\(", text):
            depth = len(py_file.relative_to(child_dir).parts)
            candidates.append((depth, py_file))
    if not candidates:
        return None
    candidates.sort(key=lambda t: t[0])
    return candidates[0][1]


def find_declared_requirements(child_dir: Path) -> list[str] | None:
    for name in ("requirements.txt", "requirements.in"):
        req = child_dir / name
        if req.is_file():
            pkgs = []
            for line in req.read_text().splitlines():
                line = line.strip()
                if not line or line.startswith("#"):
                    continue
                pkgs.append(re.split(r"[=<>!~\[; ]", line, 1)[0])
            return pkgs
    pyproject = child_dir / "pyproject.toml"
    if pyproject.is_file():
        try:
            import tomllib
            data = tomllib.loads(pyproject.read_text())
            deps = data.get("project", {}).get("dependencies", [])
            return [re.split(r"[=<>!~\[; ]", d, 1)[0] for d in deps]
        except Exception:
            pass
    return None


def scan_imports(entrypoint: Path) -> list[str]:
    """Deduit les paquets pip probables en analysant les imports du script."""
    found: set[str] = set()
    try:
        tree = ast.parse(entrypoint.read_text(errors="ignore"))
    except SyntaxError:
        return []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            for alias in node.names:
                found.add(alias.name.split(".")[0])
        elif isinstance(node, ast.ImportFrom) and node.module and node.level == 0:
            found.add(node.module.split(".")[0])
    packages = []
    for mod in sorted(found):
        if mod in SKIP_MODULES:
            continue
        packages.append(IMPORT_TO_PIP.get(mod, mod))
    return packages


def pip_install(venv_python: Path, packages: list[str], timeout: int = 180) -> tuple[bool, str]:
    if not packages:
        return True, "rien a installer"
    cmd = [str(venv_python), "-m", "pip", "install", "-q", *packages]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
    except subprocess.TimeoutExpired:
        return False, f"pip install timeout ({timeout}s) pour {packages}"
    if proc.returncode != 0:
        return False, proc.stderr[-2000:]
    return True, proc.stdout[-500:]


def write_manifest(child_dir: Path, server_name: str, entrypoint: Path) -> None:
    manifest_path = child_dir / "mcp.json"
    rel_args = str(entrypoint.relative_to(child_dir))
    manifest = {
        "servers": {
            server_name: {
                "command": "python3",
                "args": [rel_args],
                "cwd": ".",
                "env": {},
            }
        },
        "_generated_by": "onboarding.py",
    }
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")


def smoke_test(venv_python: Path, entrypoint: Path, cwd: Path, timeout: int = 20) -> tuple[bool, str]:
    """Lance reellement le serveur en stdio et verifie qu'il repond a list_tools."""
    script = f"""
import asyncio, sys
from fastmcp.client import Client
from fastmcp.client.transports import StdioTransport

async def main():
    import os
    t = StdioTransport(command={str(venv_python)!r}, args=[{str(entrypoint)!r}], cwd={str(cwd)!r}, env=dict(os.environ))
    async with Client(t) as c:
        tools = await c.list_tools()
        print("SMOKE_OK", len(tools))

asyncio.run(main())
"""
    try:
        proc = subprocess.run(
            [str(venv_python), "-c", script],
            capture_output=True, text=True, timeout=timeout,
        )
    except subprocess.TimeoutExpired:
        return False, f"le serveur n'a pas repondu dans les {timeout}s (bloque au demarrage ?)"
    if "SMOKE_OK" in proc.stdout:
        return True, proc.stdout.strip().splitlines()[-1]
    return False, (proc.stderr or proc.stdout)[-2000:]


def extract_missing_module(error_text: str) -> str | None:
    m = re.search(r"No module named ['\"]([\w.]+)['\"]", error_text)
    if m:
        return m.group(1).split(".")[0]
    return None


def write_status(child_dir: Path, ok: bool, detail: dict) -> None:
    status = {"ok": ok, **detail}
    (child_dir / STATUS_FILENAME).write_text(json.dumps(status, indent=2, ensure_ascii=False) + "\n")


def try_onboard(child_dir: Path, venv_python: Path) -> bool:
    """Tente de rendre `child_dir` compatible avec le gateway. Renvoie True si mountable."""
    name = child_dir.name

    entrypoint = find_entrypoint(child_dir)
    if entrypoint is None:
        log(f"{name}: aucun point d'entree MCP detecte (pas de FastMCP(...).run())")
        write_status(child_dir, False, {
            "step": "find_entrypoint",
            "reason": "aucun script avec FastMCP(...) + .run() trouve",
        })
        return False

    packages = find_declared_requirements(child_dir)
    source = "requirements declares"
    if packages is None:
        packages = scan_imports(entrypoint)
        source = "imports scannes (best-effort)"
    packages = [p for p in packages if p not in ("fastmcp", "mcp")]  # deja dans le venv partage
    log(f"{name}: point d'entree {entrypoint.name}, dependances ({source}): {packages or 'aucune'}")

    ok, detail = pip_install(venv_python, packages)
    if not ok:
        log(f"{name}: echec installation dependances: {detail}")
        write_status(child_dir, False, {
            "step": "pip_install",
            "packages": packages,
            "reason": detail,
        })
        return False

    ok, detail = smoke_test(venv_python, entrypoint, child_dir)
    if not ok:
        missing = extract_missing_module(detail)
        if missing:
            pip_name = IMPORT_TO_PIP.get(missing, missing)
            log(f"{name}: module manquant '{pip_name}' detecte au smoke test, installation + nouvel essai")
            fix_ok, fix_detail = pip_install(venv_python, [pip_name])
            if fix_ok:
                ok, detail = smoke_test(venv_python, entrypoint, child_dir)

    if not ok:
        log(f"{name}: smoke test en echec: {detail[:300]}")
        write_status(child_dir, False, {
            "step": "smoke_test",
            "packages_installed": packages,
            "reason": detail,
        })
        return False

    write_manifest(child_dir, name, entrypoint)
    log(f"{name}: onboarding reussi ({detail}), mcp.json genere")
    write_status(child_dir, True, {
        "step": "done",
        "entrypoint": str(entrypoint.relative_to(child_dir)),
        "packages_installed": packages,
        "smoke_test": detail,
    })
    return True


def should_attempt(child_dir: Path) -> bool:
    """Evite de re-tenter en boucle un dossier qui vient d'echouer sans changement."""
    status_file = child_dir / STATUS_FILENAME
    if not status_file.is_file():
        return True
    try:
        status = json.loads(status_file.read_text())
    except Exception:
        return True
    if status.get("ok"):
        return False  # deja onboarde avec succes, mcp.json existe -> plus jamais appele
    last_attempt = status_file.stat().st_mtime
    newest_source = max(
        (p.stat().st_mtime for p in child_dir.rglob("*") if p.is_file() and p.name != STATUS_FILENAME),
        default=0,
    )
    return newest_source > last_attempt


if __name__ == "__main__":
    if len(sys.argv) != 3:
        print("usage: onboarding.py <dossier_mcp> <python_du_venv_partage>", file=sys.stderr)
        sys.exit(2)
    folder = Path(sys.argv[1]).resolve()
    vpy = Path(sys.argv[2])
    success = try_onboard(folder, vpy)
    sys.exit(0 if success else 1)
