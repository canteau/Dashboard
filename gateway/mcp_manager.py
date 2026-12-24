"""Ajout d'un MCP par l'utilisateur : validation (le MCP répond vraiment), copie dans le projet, intégration à chaud.

Tout MCP ajouté vit dans `mcp-one4all/Add-on-Mcp-Rag/<nom>/` (un dossier + `mcp.json`) : l'agrégateur le monte tout seul
(watchdog), et chaque appel du Dashboard relance l'agrégateur, donc le MCP est pris en compte sans redémarrage.
Un fichier `.dashboard-added.json` marque les MCP ajoutés (eux seuls sont supprimables et sauvegardés).

Trois sortes de MCP :
  - local   : un dossier du disque, COPIÉ dans le projet (intégration définitive), lancé en stdio ;
  - command : une commande stdio déjà installée (npx, uvx, binaire…), rien à copier ;
  - url     : un serveur distant ou local à l'écoute sur IP:port (streamable-http ou SSE), rien à copier.
Venv (MCP Python local) : « shared » = venv partagé de l'agrégateur (commande `python3`), « own » = venv propre au MCP
(`<dossier>/.venv`, créé ici, requirements.txt installé), « none » = ni l'un ni l'autre (node, binaire…).
"""
import asyncio
import json
import os
import re
import shlex
import shutil
import subprocess
import sys
import tempfile
import threading
from datetime import datetime, timezone
from pathlib import Path

from mcp import ClientSession, StdioServerParameters
from mcp.client.sse import sse_client
from mcp.client.stdio import stdio_client
from mcp.client.streamable_http import streamablehttp_client

import mcp_catalog
from mcp_paths import ADD_ON

MARK = ".dashboard-added.json"
DEPS_OK = ".deps-installed"          # local à la machine : pas sauvegardé, recréé par repair()
SKIP = {".git", ".venv", "venv", "node_modules", "__pycache__", DEPS_OK}
SLUG = re.compile(r"^[a-z0-9][a-z0-9_-]{1,39}$")
ENTRIES = ("server.py", "main.py", "mcp_server.py", "app.py", "index.js", "server.js")
MAX_COPY = 200 * 1024 * 1024
VALIDATE_TIMEOUT = 45
IS_WIN = sys.platform == "win32"
SHARED_PY = ADD_ON / ".venv" / ("Scripts/python.exe" if IS_WIN else "bin/python3")


class McpAddError(Exception):
    pass


# ---------- Lecture : liste documentée des MCP (transport, venv, origine) ----------
def _venv_kind(cfg: dict) -> str:
    if cfg.get("url"):
        return "remote"
    cmd = str(cfg.get("command", ""))
    if cmd in ("python", "python3"):
        return "shared"
    parts = cmd.replace("\\", "/").split("/")
    if ".venv" in parts or "venv" in parts:
        return "own"
    return "none"


def _meta(folder: Path) -> dict | None:
    try:
        return json.loads((folder / MARK).read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def info() -> list[dict]:
    out = []
    for manifest in sorted(ADD_ON.glob("*/mcp.json")):
        folder = manifest.parent
        try:
            servers = json.loads(manifest.read_text(encoding="utf-8")).get("servers", {})
        except (OSError, json.JSONDecodeError):
            continue
        meta = _meta(folder)
        for name, cfg in servers.items():
            url = cfg.get("url")
            transport = (cfg.get("transport") or ("sse" if str(url).rstrip("/").endswith("/sse") else "http")) if url else "stdio"
            out.append({
                "name": name, "folder": folder.name, "added": bool(meta),
                "transport": transport, "venv": _venv_kind(cfg),
                "command": "" if url else " ".join([str(cfg.get("command", "")), *map(str, cfg.get("args", []))]).strip(),
                "url": url or "", "date": (meta or {}).get("date", ""),
            })
    return out


# ---------- Spécification : nettoyage et construction de la config du serveur ----------
def _clean(spec: dict) -> dict:
    kind = spec.get("kind")
    if kind not in ("local", "command", "url"):
        raise McpAddError("type de MCP inconnu (local, command ou url)")
    name = str(spec.get("name", "")).strip().lower()
    if not SLUG.match(name):
        raise McpAddError("nom invalide : 2 à 40 caractères, a-z 0-9 tiret ou souligné")
    s = {"kind": kind, "name": name, "env": {}, "venv": spec.get("venv") or "shared", "install": bool(spec.get("install"))}
    for k, v in (spec.get("env") or {}).items():
        if not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", str(k)):
            raise McpAddError(f"nom de variable d'environnement invalide : {k}")
        s["env"][str(k)] = str(v)
    if s["venv"] not in ("shared", "own", "none"):
        raise McpAddError("venv inconnu (shared, own ou none)")
    if kind == "url":
        url = str(spec.get("url", "")).strip()
        if not re.match(r"^https?://[^\s/]+", url):
            raise McpAddError("URL invalide : http://hôte:port/chemin attendu")
        s["url"] = url
        s["transport"] = spec.get("transport") if spec.get("transport") in ("http", "sse") else ("sse" if url.rstrip("/").endswith("/sse") else "http")
        s["headers"] = {str(k): str(v) for k, v in (spec.get("headers") or {}).items()}
    else:
        try:
            args = shlex.split(str(spec.get("args", "")), posix=not IS_WIN)
        except ValueError as e:
            raise McpAddError(f"arguments illisibles : {e}")
        s["args"] = args
        if kind == "command":
            cmd = str(spec.get("command", "")).strip()
            if not cmd or re.search(r"[\0\n\r]", cmd):
                raise McpAddError("commande vide ou invalide")
            if not os.path.isabs(cmd) and shutil.which(cmd) is None:
                raise McpAddError(f"commande introuvable dans le PATH : {cmd}")
            s["command"] = cmd
            s["venv"] = "none"
        else:
            path = Path(str(spec.get("path", "")).strip()).expanduser()
            if not path.is_dir():
                raise McpAddError(f"dossier introuvable : {path}")
            s["path"] = path.resolve()
            addon = ADD_ON.resolve()
            if s["path"] == addon or addon in s["path"].parents:
                raise McpAddError("ce dossier est déjà dans le projet")
            entry = str(spec.get("entry", "")).strip() or next((e for e in ENTRIES if (s["path"] / e).is_file()), "")
            if not entry:
                raise McpAddError("fichier de démarrage introuvable : indique-le (ex. server.py)")
            if os.path.isabs(entry) or ".." in Path(entry).parts or not (s["path"] / entry).is_file():
                raise McpAddError(f"fichier de démarrage introuvable dans le dossier : {entry}")
            s["args"] = [entry, *s["args"]]
            s["runtime"] = "node" if entry.endswith((".js", ".mjs", ".cjs")) else "python"
            if s["runtime"] == "node":
                s["venv"] = "none"
    if (ADD_ON / name).exists() or name in {i["name"] for i in info()}:
        raise McpAddError(f"un MCP « {name} » existe déjà (aucun écrasement)")
    return s


def _server_config(s: dict) -> dict:
    """Entrée `servers.<nom>` du mcp.json (format lu par l'agrégateur)."""
    if s["kind"] == "url":
        cfg = {"url": s["url"], "transport": s["transport"]}
        if s["headers"]:
            cfg["headers"] = s["headers"]
    elif s["kind"] == "command":
        cfg = {"command": s["command"], "args": s["args"], "cwd": "."}
    else:
        if s["runtime"] == "node":
            command = "node"
        elif s["venv"] == "own":
            command = ".venv/Scripts/python.exe" if IS_WIN else ".venv/bin/python"
        else:
            command = "python3"
        cfg = {"command": command, "args": s["args"], "cwd": "."}
    if s["env"]:
        cfg["env"] = s["env"]
    return cfg


# ---------- Validation : lancer le MCP pour de vrai et lister ses outils ----------
def _unwrap(e: BaseException) -> BaseException:
    while isinstance(e, BaseExceptionGroup):
        e = e.exceptions[0]
    return e


async def _list_tools(open_cm) -> list[dict]:
    async with open_cm as streams:
        async with ClientSession(streams[0], streams[1]) as session:
            await session.initialize()
            tools = (await session.list_tools()).tools
    return [{"name": t.name, "description": (t.description or "")[:300]} for t in tools]


async def _probe(s: dict, cwd: Path | None, python: str | None) -> list[dict]:
    """Démarre le MCP (stdio ou réseau), initialise la session MCP et renvoie ses outils. Lève McpAddError sinon."""
    with tempfile.TemporaryFile(mode="w+") as err:
        try:
            if s["kind"] == "url":
                cm = (sse_client if s["transport"] == "sse" else streamablehttp_client)(s["url"], headers=s["headers"] or None)
            else:
                command = s.get("command") or ("node" if s.get("runtime") == "node" else python or str(SHARED_PY))
                params = StdioServerParameters(command=command, args=s["args"], env={**os.environ, **s["env"]}, cwd=str(cwd) if cwd else None)
                cm = stdio_client(params, errlog=err)
            return await asyncio.wait_for(_list_tools(cm), VALIDATE_TIMEOUT)
        except asyncio.TimeoutError:
            detail = f"pas de réponse MCP en {VALIDATE_TIMEOUT} s"
        except Exception as e:  # noqa: BLE001 - on renvoie la cause lisible, pas la pile
            leaf = _unwrap(e)
            detail = f"{type(leaf).__name__}: {leaf}".strip(": ")
        err.seek(0)
        tail = "\n".join(err.read().strip().splitlines()[-6:])
        raise McpAddError(detail + (f"\n{tail}" if tail else ""))


async def validate(spec: dict) -> dict:
    """Essai sans effet de bord : rien n'est copié ni écrit. Un MCP local est lancé depuis son dossier d'origine."""
    s = _clean(spec)
    tools = await _probe(s, s.get("path"), None)
    return {"ok": True, "tools": tools, "transport": s["transport"] if s["kind"] == "url" else "stdio",
            "venv": "remote" if s["kind"] == "url" else s["venv"]}


# ---------- Ajout définitif ----------
def _copy_tree(src: Path, dst: Path) -> None:
    total = 0
    for root, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d not in SKIP]
        for f in files:
            total += (Path(root) / f).stat().st_size
            if total > MAX_COPY:
                raise McpAddError("dossier trop volumineux (> 200 Mo) : retire les données ou les binaires")
    shutil.copytree(src, dst, ignore=lambda d, names: [n for n in names if n in SKIP])


def _run(cmd: list[str], cwd: Path, timeout: int = 900) -> None:
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=timeout)
    if r.returncode:
        raise McpAddError("installation des dépendances échouée :\n" + "\n".join((r.stderr or r.stdout).strip().splitlines()[-8:]))


def _clone_embedded(dest: Path) -> None:
    """Venv propre sous Windows avec le Python embarqué : copie de l'interpréteur (Scripts/) sans les paquets du venv partagé, sauf pip."""
    import shutil
    src = SHARED_PY.parent
    keep = lambda d, names: [n for n in names if Path(d).name == "site-packages" and not n.lower().startswith("pip")]
    shutil.copytree(src, dest / "Scripts", ignore=keep)
    (dest / ".embedded").write_text("")


def _install_deps(folder: Path, venv: str) -> str | None:
    """Crée le venv propre si demandé et installe requirements.txt. Renvoie le python du venv utilisé, ou None."""
    req = folder / "requirements.txt"
    if venv == "own":
        if IS_WIN and (SHARED_PY.parent / ".." / ".embedded").resolve().exists():
            _clone_embedded(folder / ".venv")  # Python embarqué (MSI) : pas de module venv, on clone l'interpréteur + pip
        else:
            _run([str(SHARED_PY), "-m", "venv", str(folder / ".venv")], folder, 300)
        py = folder / ".venv" / ("Scripts/python.exe" if IS_WIN else "bin/python")
        if req.is_file():
            _run([str(py), "-m", "pip", "install", "-q", "-r", str(req)], folder)
        (folder / DEPS_OK).write_text("ok")
        return str(py)
    if venv == "shared" and req.is_file():
        _run([str(SHARED_PY), "-m", "pip", "install", "-q", "-r", str(req)], folder)
        (folder / DEPS_OK).write_text("ok")
    return None


async def add(spec: dict) -> dict:
    s = _clean(spec)
    dest = ADD_ON / s["name"]
    tools: list[dict] = []
    if s["kind"] != "local":
        tools = await _probe(s, None, None)  # command / url : on valide avant d'écrire quoi que ce soit
    created = False
    try:
        dest.parent.mkdir(exist_ok=True)
        if s["kind"] == "local":
            await asyncio.to_thread(_copy_tree, s["path"], dest)
        else:
            dest.mkdir()
        created = True
        py = None
        if s["kind"] == "local":
            if s["install"]:
                py = await asyncio.to_thread(_install_deps, dest, s["venv"])
            tools = await _probe(s, dest, py)  # validation finale DANS le dossier définitif (copie + dépendances)
        mf = dest / "mcp.json"
        mf.write_text(json.dumps({"servers": {s["name"]: _server_config(s)}}, indent=2, ensure_ascii=False), encoding="utf-8")
        if s["env"] or s.get("headers"):
            mf.chmod(0o600)
            import mcp_runtime
            from vault import vault
            if not vault.is_unlocked():
                raise McpAddError("coffre verrouillé : déverrouille-le pour enregistrer les jetons / en-têtes de ce MCP")
            mcp_runtime.externalize_manifest(mf)  # jetons et en-têtes secrets -> coffre, jamais en clair dans mcp.json
        (dest / MARK).write_text(json.dumps({
            "kind": s["kind"], "date": datetime.now(timezone.utc).isoformat(timespec="seconds"),
            "venv": s["venv"], "install": s["install"], "source": str(s.get("path") or s.get("url") or s.get("command", "")),
        }, indent=2), encoding="utf-8")
    except BaseException:
        if created:
            shutil.rmtree(dest, ignore_errors=True)  # jamais de dossier à moitié intégré
        raise
    mcp_catalog._cache.update(at=0.0, data=None)
    # Le MCP a répondu dans son dossier définitif : il est intégré. L'agrégateur (qui relance TOUS les MCP, parfois très lent ou
    # bloqué par une demande d'identifiants) revérifie l'état en arrière-plan ; l'interface n'attend jamais cette étape.
    threading.Thread(target=lambda: _refresh_catalog(), daemon=True).start()
    return {"ok": True, "name": s["name"], "integrated": True, "tools": tools, "info": next((i for i in info() if i["name"] == s["name"]), None)}


def _refresh_catalog() -> None:
    try:
        asyncio.run(asyncio.wait_for(mcp_catalog.get_mcps(True), 120))
    except Exception:  # noqa: BLE001 - simple préchauffage du cache d'état
        pass


def remove(name: str) -> dict:
    if not SLUG.match(name or ""):
        raise McpAddError("nom invalide")
    folder = ADD_ON / name
    if not folder.is_dir() or not (folder / MARK).is_file() or folder.resolve().parent != ADD_ON.resolve():
        raise McpAddError("seuls les MCP ajoutés depuis le Dashboard sont supprimables")
    shutil.rmtree(folder)
    import mcp_runtime
    idx = mcp_runtime._index()
    for var in idx["mcpx"].pop(name, []):
        mcp_runtime.delete(f"mcpx:{var}")
    mcp_runtime._write_index({**idx, "ids": [i for i in idx["ids"] if not i.startswith("mcpx:") or i[5:] in [v for vs in idx["mcpx"].values() for v in vs]]})
    mcp_catalog._cache.update(at=0.0, data=None)
    return {"ok": True}


def repair() -> dict:
    """Après une restauration (autre machine) : recrée les venv propres et réinstalle les dépendances des MCP ajoutés."""
    done = []
    for folder in sorted(ADD_ON.iterdir()):
        meta = _meta(folder) if folder.is_dir() else None
        if not meta or meta.get("kind") != "local" or not meta.get("install") or (folder / DEPS_OK).exists():
            continue
        try:
            _install_deps(folder, meta.get("venv", "shared"))
            done.append(folder.name)
        except (McpAddError, subprocess.SubprocessError, OSError):
            continue
    mcp_catalog._cache.update(at=0.0, data=None)
    return {"repaired": done}


def added_folders() -> list[str]:
    """Dossiers de MCP ajoutés (pour la sauvegarde)."""
    return [f.name for f in sorted(ADD_ON.iterdir()) if f.is_dir() and (f / MARK).is_file()]
