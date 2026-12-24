"""Mise en sommeil des MCP enfants inutilises (economie de memoire et de connexions).

Un enfant du gateway est un sous-processus (stdio). Sans ce module, le premier `tools/list` les
lance tous et ils restent vivants jusqu'a la fermeture du gateway. Ici, un enfant sans appel depuis
`sleep_after_s` secondes est arrete (`transport.close()`) ; le transport FastMCP le relance de
lui-meme au prochain appel (premier appel plus lent : ~1,5 s). La liste d'outils vue par le client
ne change JAMAIS : seul le processus s'endort, les outils restent visibles.

Reglages (gateway/exposure.json, relus a chaud) :
  "sleep_after_s": 600       delai d'inactivite en secondes ; 0 ou absent = desactive
  "sleep_exclude": ["ssh"]   serveurs jamais endormis (etat en memoire important)
Variable d'env MCP_ONE4ALL_SLEEP_AFTER (secondes) : prioritaire sur le fichier.

Un `tools/list` compte comme une activite de tous les serveurs (il les contacte tous). Un appel en
cours n'est jamais interrompu. Ce que l'enfant gardait en memoire (ex. un hote selectionne) est
perdu au sommeil : exclure ces serveurs.
"""
import asyncio
import hashlib
import json
import os
import time
from pathlib import Path

from fastmcp.server.middleware import Middleware


class ChildSleeper(Middleware):
    def __init__(self, get_transports, get_settings, split, log=lambda m: None, poll: float = 15.0):
        self._get_transports = get_transports   # () -> {serveur: transport}
        self._get_settings = get_settings       # () -> (sleep_after_s, exclusions)
        self._split = split                     # nom complet d'outil -> (serveur | None, outil)
        self._log = log
        self._poll = poll
        self._last: dict[str, float] = {}
        self._busy: dict[str, int] = {}
        self._task: asyncio.Task | None = None

    # --- suivi d'activite ---------------------------------------------------------
    def _ensure_monitor(self) -> None:
        if self._task is None or self._task.done():
            self._task = asyncio.get_running_loop().create_task(self._monitor())

    def touch(self, server: str) -> None:
        self._last[server] = time.monotonic()

    def _target(self, context):
        name = context.message.name
        args = context.message.arguments or {}
        if name == "call_tool" and isinstance(args.get("name"), str):
            name = args["name"]
        return self._split(name)[0]

    async def on_list_tools(self, context, call_next):
        self._ensure_monitor()
        result = await call_next(context)
        for s, tr in self._get_transports().items():
            if getattr(tr, "_connect_task", None) is not None:   # seuls les enfants reveilles comptent
                self.touch(s)
        return result

    async def on_call_tool(self, context, call_next):
        self._ensure_monitor()
        server = self._target(context)
        if server is None:
            return await call_next(context)
        self.touch(server)
        self._busy[server] = self._busy.get(server, 0) + 1
        try:
            return await call_next(context)
        finally:
            self._busy[server] -= 1
            self.touch(server)

    # --- sommeil ------------------------------------------------------------------
    async def sweep(self) -> list[str]:
        """Arrete les enfants inactifs ; renvoie les noms endormis (testable sans attente)."""
        after, exclude = self._get_settings()
        if not after or after <= 0:
            return []
        slept = []
        now = time.monotonic()
        for server, transport in list(self._get_transports().items()):
            if server in exclude or self._busy.get(server):
                continue
            last = self._last.get(server)
            if last is None or now - last < after:
                continue
            if getattr(transport, "_connect_task", None) is None:   # deja arrete
                continue
            try:
                await transport.close()
                slept.append(server)
                self._log(f"endormi: {server} (inactif depuis {int(now - last)} s) ; reveil au prochain appel")
            except Exception as e:  # noqa: BLE001
                self._log(f"sommeil de {server} impossible: {e}")
            self._last.pop(server, None)
        return slept

    async def _monitor(self) -> None:
        while True:
            after = self._get_settings()[0]
            await asyncio.sleep(min(self._poll, max(1.0, after / 4)) if after else self._poll)
            try:
                await self.sweep()
            except Exception as e:  # noqa: BLE001
                self._log(f"moniteur de sommeil: {e}")


def read_settings(global_exposure: dict):
    """(delai, exclusions) depuis l'env puis exposure.json ; delai 0 = desactive."""
    raw = os.environ.get("MCP_ONE4ALL_SLEEP_AFTER")
    try:
        after = float(raw) if raw not in (None, "") else float(global_exposure.get("sleep_after_s", 0) or 0)
    except (TypeError, ValueError):
        after = 0.0
    ex = global_exposure.get("sleep_exclude", [])
    return after, set(ex) if isinstance(ex, list) else set()


# --- instantane des outils : lister sans reveiller -------------------------------------------
def fingerprint(directory: Path, extra: str = "") -> str:
    """Empreinte du dossier d'un serveur : CONTENU de ses fichiers .py et de son mcp.json, chemins
    relatifs au dossier. Independante de l'emplacement du projet, de la machine et des dates de
    fichiers (copie, deplacement, archive) ; change des qu'on modifie le code ou le manifeste :
    l'instantane est alors ignore. `extra` ne doit contenir aucun chemin absolu."""
    h = hashlib.sha256(extra.encode())
    n = 0
    for p in sorted(Path(directory).rglob("*"), key=lambda q: q.relative_to(directory).as_posix()):
        if n > 4000:
            break
        if any(part in (".venv", "__pycache__", ".git", "node_modules") for part in p.parts):
            continue
        if p.is_file() and (p.suffix == ".py" or p.name == "mcp.json"):
            try:
                h.update(p.relative_to(directory).as_posix().encode())
                h.update(hashlib.sha256(p.read_bytes()).digest())
                n += 1
            except OSError:
                pass
    return h.hexdigest()


def portable_command(command: str, args, base: Path) -> str:
    """Commande + arguments sans chemin absolu (nom du programme, arguments relatifs a `base`)."""
    out = [Path(command).name]
    for a in args:
        try:
            out.append(Path(os.path.relpath(a, base)).as_posix() if os.path.isabs(a) else a)
        except ValueError:      # autre lecteur (Windows) : on garde le seul nom du fichier
            out.append(Path(a).name)
    return " ".join(out)


def install_snapshot(provider, transport, snap_file: Path, fp: str, enabled, log=lambda m: None) -> None:
    """Branche l'instantane sur le ProxyProvider d'un enfant : tant que l'enfant dort, `tools/list`
    est servi depuis la memoire (ou le fichier d'instantane) sans le relancer. Enfant eveille :
    liste reelle, qui rafraichit l'instantane. Sans instantane valide : liste reelle (premiere fois)."""
    from mcp import types as mcp_types
    from fastmcp.server.providers.proxy import ProxyTool

    state = {"tools": None}
    try:
        data = json.loads(Path(snap_file).read_text(encoding="utf-8"))
        if data.get("fingerprint") == fp:
            state["tools"] = [ProxyTool.from_mcp_tool(provider.client_factory, mcp_types.Tool.model_validate(t),
                                                      identity=provider.identity) for t in data["tools"]]
            log(f"instantane charge: {Path(snap_file).stem} ({len(state['tools'])} outils, serveur non lance)")
    except Exception:  # noqa: BLE001 - absent ou invalide : on repart d'une vraie liste
        state["tools"] = None

    orig = provider._list_tools

    async def lazy_list():
        asleep = getattr(transport, "_connect_task", None) is None
        if asleep and state["tools"] is not None and enabled():
            return state["tools"]
        tools = await orig()
        state["tools"] = tools
        try:
            Path(snap_file).parent.mkdir(parents=True, exist_ok=True)
            Path(snap_file).write_text(json.dumps({"fingerprint": fp, "tools": [
                t.to_mcp_tool().model_dump(mode="json", by_alias=True, exclude_none=True) for t in tools]},
                ensure_ascii=False), encoding="utf-8")
        except Exception as e:  # noqa: BLE001 - l'instantane est un confort, jamais bloquant
            log(f"instantane non ecrit: {e}")
        return tools

    provider._list_tools = lazy_list
