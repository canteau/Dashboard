#!/usr/bin/env python3
"""Verifie la compatibilite MCP 2026-07-28 (sans session) du gateway et de chaque MCP enfant.

Pour chaque enfant (stdio direct) puis pour le gateway (cote client), teste :
  - mode "auto"       : doit negocier 2026-07-28 et fournir ttlMs/cacheScope sur tools/list
  - mode "legacy"     : doit rester utilisable (clients a handshake : Claude Code, Desktop...)
Aucun chemin en dur : les dossiers sont localises par gateway_server (structure).

Usage (python du venv partage, FastMCP >= 4 requis) :
    Add-on-Mcp-Rag/.venv/bin/python3 gateway/check_protocol.py      (Windows : .venv\\Scripts\\python.exe)
Code retour 0 si tout est conforme, 1 sinon.
"""

import asyncio
import json
import os
import sys
from pathlib import Path

os.environ.setdefault("FASTMCP_SHOW_SERVER_BANNER", "false")
sys.path.insert(0, str(Path(__file__).resolve().parent))

import gateway_server as gw  # noqa: E402
from fastmcp.client import Client  # noqa: E402
from fastmcp.client.transports import StdioTransport  # noqa: E402

TIMEOUT = 90


async def probe(transport: StdioTransport, mode: str) -> tuple[bool, str]:
    try:
        async with Client(transport, mode=mode, timeout=TIMEOUT) as client:
            raw = (await client.list_tools_mcp()).model_dump(by_alias=True, exclude_none=True)
            names = [t["name"] for t in raw["tools"]]
            return True, (f"{len(names)} outils, protocole {getattr(client, 'protocol_version', '?')}, "
                          f"ttlMs={raw.get('ttlMs')} cacheScope={raw.get('cacheScope')}")
    except Exception as e:  # noqa: BLE001 - on rapporte tout echec
        return False, f"{type(e).__name__}: {str(e)[:120]}"


def child_transport(folder: Path, cfg: dict) -> StdioTransport:
    return StdioTransport(
        command=gw.resolve_command(cfg["command"]),
        args=[str((folder / a).resolve()) if not os.path.isabs(a) else a for a in cfg.get("args", [])],
        cwd=str((folder / cfg.get("cwd", ".")).resolve()),
        env=gw.resolve_env(cfg.get("env") or {}),
    )


async def main() -> int:
    failures = 0

    def report(label: str, mode: str, ok: bool, detail: str, expect_modern: bool) -> None:
        nonlocal failures
        # en mode moderne : protocole 2026-07-28 ET indications de cache presentes (spec : MUST)
        modern = "2026-07-28" in detail and "ttlMs=None" not in detail
        good = ok and (modern if expect_modern else True)
        failures += 0 if good else 1
        print(f"{'OK ' if good else 'KO '} {label:28} {mode:7} {detail}", flush=True)

    for folder in sorted(gw.ADD_ON_DIR.iterdir()):
        manifest = folder / "mcp.json"
        if folder.name.startswith(".") or not manifest.is_file():
            continue
        for name, cfg in json.loads(manifest.read_text(encoding="utf-8")).get("servers", {}).items():
            for mode in ("auto", "legacy"):
                ok, detail = await probe(child_transport(folder, cfg), mode)
                report(f"enfant {name}", mode, ok, detail, expect_modern=(mode == "auto"))

    for mode in ("auto", "legacy"):
        # transport neuf par mode : un processus reutilise garderait la version deja negociee
        gateway_cmd = StdioTransport(command=sys.executable, args=[str(Path(gw.__file__).resolve())],
                                     env=dict(os.environ), keep_alive=False)
        ok, detail = await probe(gateway_cmd, mode)
        report("gateway (cote client)", mode, ok, detail, expect_modern=(mode == "auto"))
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
