#!/usr/bin/env python3
"""Rend le venv partage deplacable : reecrit les chemins absolus qu'il contient.

Un venv Python garde le chemin de sa creation dans les shebangs de `bin/*` (pip, fastmcp, ...) et
dans `pyvenv.cfg`. Apres un deplacement du projet, `bin/pip` etc. pointent dans le vide ; `python -m`
et le gateway continuent de marcher, pas les scripts. Ce module corrige, de facon idempotente :
  - les shebangs de `.venv/bin/*` (Linux/macOS) : `#!<ancien>/.venv/bin/python*` -> chemin courant ;
  - la ligne `command` de `pyvenv.cfg` (simple metadonnee).

Le dossier du venv est decouvert par structure (dossier frere de `gateway/` qui contient `.venv/`),
jamais par nom. Stdlib pure. Sous Windows, `Scripts/*.exe` embarque le chemin dans le binaire :
non reecrit. `rebuild_venv.py --ensure` detecte alors l'environnement incompatible et le recree
depuis le lock et les dependances declarees par les MCP.

    python3 gateway/relocate_venv.py            # corrige
    python3 gateway/relocate_venv.py --check    # lecture seule, code retour 1 si a corriger
"""
import os
import re
import sys
from pathlib import Path

GATEWAY_ROOT = Path(__file__).resolve().parent
_SHEBANG = re.compile(rb"^#!(?P<path>[^\r\n]*?[/\\]\.venv[/\\]bin[/\\](?P<exe>python[0-9.]*))(?P<rest>[ \t][^\r\n]*)?\r?\n")


def find_venv(root: Path = GATEWAY_ROOT) -> Path | None:
    """`<projet>/<dossier>/.venv`, le dossier etant celui qui contient un `.venv` (comme le gateway)."""
    for d in sorted(root.parent.iterdir()):
        if d.is_dir() and (d / ".venv").is_dir() and (d / ".venv" / "pyvenv.cfg").is_file():
            return d / ".venv"
    return None


def _wanted(venv: Path, exe: bytes) -> bytes:
    return os.fsencode(str(venv / "bin" / exe.decode()))


def stale_scripts(venv: Path) -> list[Path]:
    """Scripts de `bin/` dont le shebang ne pointe pas vers CE venv."""
    bin_dir = venv / "bin"
    if not bin_dir.is_dir():
        return []
    out = []
    for f in sorted(bin_dir.iterdir()):
        if f.is_symlink() or not f.is_file():
            continue
        try:
            with open(f, "rb") as fh:
                head = fh.readline(4096)
        except OSError:
            continue
        m = _SHEBANG.match(head)
        if m and m.group("path") != _wanted(venv, m.group("exe")):
            out.append(f)
    return out


def fix_scripts(venv: Path) -> int:
    n = 0
    for f in stale_scripts(venv):
        data = f.read_bytes()
        m = _SHEBANG.match(data)
        if not m:
            continue
        new_line = b"#!" + _wanted(venv, m.group("exe")) + (m.group("rest") or b"") + b"\n"
        mode = f.stat().st_mode
        tmp = f.with_name(f.name + ".relocate-tmp")
        tmp.write_bytes(new_line + data[m.end():])
        os.chmod(tmp, mode)
        os.replace(tmp, f)
        n += 1
    return n


def fix_cfg(venv: Path) -> bool:
    cfg = venv / "pyvenv.cfg"
    try:
        lines = cfg.read_text(encoding="utf-8").splitlines()
    except OSError:
        return False
    changed = False
    for i, line in enumerate(lines):
        if line.startswith("command") and "-m venv" in line:
            head = line.split("-m venv", 1)[0]
            new = f"{head}-m venv {venv}"
            if new != line:
                lines[i] = new
                changed = True
    if changed:
        cfg.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return changed


def python_usable(venv: Path) -> bool:
    py = venv / ("Scripts/python.exe" if os.name == "nt" else "bin/python3")
    return py.exists() and os.access(py, os.X_OK)


def relocate(check_only: bool = False, log=lambda m: None) -> dict:
    venv = find_venv()
    if venv is None:
        return {"venv": None, "ok": False, "stale": 0, "fixed": 0}
    if os.name == "nt":
        # Les lanceurs .exe de Scripts/ embarquent le chemin : seul un venv recree les repare.
        return {"venv": str(venv), "ok": python_usable(venv), "stale": 0, "fixed": 0, "windows": True}
    stale = len(stale_scripts(venv))
    fixed = 0
    if stale and not check_only:
        fixed = fix_scripts(venv)
        fix_cfg(venv)
        log(f"venv deplace : {fixed} script(s) de {venv.name}/bin reecrit(s)")
    return {"venv": str(venv), "ok": python_usable(venv), "stale": stale, "fixed": fixed}


def main(argv: list[str]) -> int:
    check = "--check" in argv
    r = relocate(check_only=check, log=print)
    if r["venv"] is None:
        print("aucun .venv trouve a cote de gateway/", file=sys.stderr)
        return 1
    if not r["ok"]:
        print(f"python du venv inutilisable ({r['venv']}) : lancer `python3 gateway/rebuild_venv.py --rebuild`", file=sys.stderr)
        return 1
    if check:
        print(f"{r['stale']} script(s) a corriger" if r["stale"] else "venv portable : OK")
        return 1 if r["stale"] else 0
    print(f"{r['fixed']} script(s) corrige(s)" if r["fixed"] else "venv deja portable : rien a faire")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
