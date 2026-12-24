#!/usr/bin/env python3
"""Installe/repare la config MCP (Claude Desktop, VS Code, GitHub Copilot)
pour qu'elle pointe vers ce gateway.

Aucun chemin ni nom d'utilisateur n'est tape en dur : tout est detecte
au moment de l'execution (emplacement de ce script, OS, dossiers de
config standards de chaque plateforme). A relancer sans risque si le
projet (dossier Mcp-One4All) est deplace ou copie sur une autre machine.
"""

import json
import os
import platform
import shutil
import stat
import sys
from pathlib import Path

GATEWAY_DIR = Path(__file__).resolve().parent
PROJECT_ROOT = GATEWAY_DIR.parent
LAUNCHER_SOURCE = GATEWAY_DIR / "launcher_source.py"

LAUNCHER_COMMAND_NAME = "mcp-one4all"


def user_bin_dir() -> Path:
    """Dossier utilisateur pour executables perso (sur le PATH en general)."""
    return Path.home() / ".local" / "bin"


def install_launcher() -> str:
    """Deploie le lanceur autolocalisant sur le PATH et renvoie la commande a utiliser."""
    bin_dir = user_bin_dir()
    bin_dir.mkdir(parents=True, exist_ok=True)

    if platform.system() == "Windows":
        py_target = bin_dir / f"{LAUNCHER_COMMAND_NAME}.py"
        py_target.write_text(LAUNCHER_SOURCE.read_text())
        cmd_target = bin_dir / f"{LAUNCHER_COMMAND_NAME}.cmd"
        cmd_target.write_text(f'@py "%~dp0{LAUNCHER_COMMAND_NAME}.py" %*\n')
        command = f"{LAUNCHER_COMMAND_NAME}.cmd"
    else:
        target = bin_dir / LAUNCHER_COMMAND_NAME
        target.write_text(LAUNCHER_SOURCE.read_text())
        target.chmod(target.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
        command = LAUNCHER_COMMAND_NAME

    if shutil.which(command) is None:
        print(
            f"[install] ATTENTION: {bin_dir} n'est pas sur le PATH. "
            f"Ajoutez-le pour que la commande '{command}' soit trouvee.",
            file=sys.stderr,
        )
    return command


def user_config_dir() -> Path:
    """Dossier de config utilisateur standard, selon l'OS."""
    system = platform.system()
    if system == "Windows":
        return Path(os.environ["APPDATA"])
    if system == "Darwin":
        return Path.home() / "Library" / "Application Support"
    return Path(os.environ.get("XDG_CONFIG_HOME") or (Path.home() / ".config"))


def targets():
    """Liste (chemin_config, style) des configs MCP a maintenir a jour."""
    base = user_config_dir()
    system = platform.system()
    entries = [
        (base / "Claude" / "claude_desktop_config.json", "flat"),
        (base / "Code" / "User" / "mcp.json", "vscode"),
    ]
    if system == "Windows":
        entries.append((base / "GitHub Copilot" / "mcp_servers.json", "flat"))
    else:
        entries.append((base / "github-copilot" / "mcp_servers.json", "flat"))
    return entries


def gateway_entry(style: str, command: str) -> dict:
    entry = {
        "command": command,
        "args": [],
        "env": {},
    }
    if style == "vscode":
        entry = {"type": "stdio", **entry}
    return entry


def merge(path: Path, style: str, command: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        try:
            data = json.loads(path.read_text() or "{}")
        except json.JSONDecodeError:
            print(f"[install] {path}: JSON invalide, fichier ignore", file=sys.stderr)
            return
        backup = path.with_name(path.name + ".bak-gateway-install")
        backup.write_text(json.dumps(data, indent=2, ensure_ascii=False))
    else:
        data = {}

    key = "servers" if style == "vscode" else "mcpServers"
    servers = data.setdefault(key, {})
    servers["mcp-one4all"] = gateway_entry(style, command)
    if style == "vscode":
        data.setdefault("inputs", [])

    path.write_text(json.dumps(data, indent="\t" if style == "vscode" else 2, ensure_ascii=False) + "\n")
    print(f"[install] {path} -> mcp-one4all configure (command={command!r})")


def main() -> None:
    command = install_launcher()
    for path, style in targets():
        merge(path, style, command)


if __name__ == "__main__":
    main()
