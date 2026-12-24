"""Garde d'approbation du gateway : outils/serveurs en mode "ask".

Un outil "ask" reste visible et trouvable (zero cout en mode recherche), mais son EXECUTION
demande une approbation dans une boite native : une fois / cette session / toujours / refuser.
Sans affichage ou sans reponse, l'appel est REFUSE avec un message explicite (jamais autorise
par defaut). "Toujours" est memorise dans gateway/exposure_grants.json (revocable : retirer
l'entree). Un refus n'est pas redemande avant `cooldown` secondes (evite le harcelement par
un modele qui insiste). L'apercu des arguments masque les valeurs de cles sensibles.
"""
import asyncio
import contextvars
import fnmatch
import json
import os
import re
import threading
import time
from pathlib import Path

from fastmcp.exceptions import ToolError
from fastmcp.server.middleware import Middleware

_SENSITIVE = re.compile(r"pass|pwd|secret|token|key|credential", re.I)
_passed: contextvars.ContextVar[bool] = contextvars.ContextVar("exposure_gate_passed", default=False)
_logged: contextvars.ContextVar[bool] = contextvars.ContextVar("usage_log_active", default=False)


def describe_args(args: dict, limit: int = 400) -> str:
    """Apercu lisible des arguments, valeurs sensibles masquees, tronque."""
    lines = []
    for k, v in (args or {}).items():
        text = "***" if _SENSITIVE.search(str(k)) else (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False, default=str))
        text = str(text)
        lines.append(f"{k}: {text[:limit]}{'...' if len(text) > limit else ''}")
    return "\n".join(lines) or "(aucun argument)"


class ExposureGate(Middleware):
    def __init__(self, get_rules, server_names, confirm, grants_path: Path, log=lambda m: None,
                 cooldown: float = 60.0):
        self._get_rules = get_rules          # server -> {"enabled","ask","ask_tools",...} | None
        self._server_names = server_names    # () -> iterable de noms de serveurs
        self._confirm = confirm              # (title, message) -> "once"|"session"|"always"|None ; leve en l'absence d'UI
        self._grants_path = Path(grants_path)
        self._log = log
        self._cooldown = cooldown
        self._session: set[str] = set()
        self._denied: dict[str, float] = {}
        self._lock = asyncio.Lock()
        self._file_lock = threading.Lock()

    # --- identification -------------------------------------------------
    def split(self, full: str):
        best = None
        for s in self._server_names():
            if full.startswith(s + "_") and (best is None or len(s) > len(best)):
                best = s
        return (best, full[len(best) + 1:]) if best else (None, full)

    def _scope(self, server: str, tool: str):
        rule = self._get_rules(server)
        if not rule or not rule.get("enabled"):
            return None
        if rule.get("ask"):
            return "server"
        if any(fnmatch.fnmatchcase(tool, p) for p in rule.get("ask_tools", [])):
            return "tool"
        return None

    # --- autorisations --------------------------------------------------
    def _load_always(self) -> set[str]:
        try:
            d = json.loads(self._grants_path.read_text())
            return {f"server:{s}" for s in d.get("servers", [])} | {f"tool:{t}" for t in d.get("tools", [])}
        except Exception:
            return set()

    def _granted(self, server: str, full: str) -> bool:
        keys = {f"server:{server}", f"tool:{full}"}
        return bool(keys & self._session) or bool(keys & self._load_always())

    def _save_always(self, key: str) -> None:
        kind, _, value = key.partition(":")
        with self._file_lock:
            try:
                d = json.loads(self._grants_path.read_text())
            except Exception:
                d = {}
            field = "servers" if kind == "server" else "tools"
            if value not in d.setdefault(field, []):
                d[field].append(value)
            d.setdefault("servers", [])
            d.setdefault("tools", [])
            tmp = self._grants_path.with_name(self._grants_path.name + ".tmp")
            tmp.write_text(json.dumps(d, indent=2))
            try:
                tmp.chmod(0o600)
            except OSError:
                pass
            tmp.replace(self._grants_path)

    async def _decide(self, server, tool, full, scope, args) -> bool:
        """True = autorise. Leve ToolError sinon (message destine au modele ET a l'utilisateur)."""
        async with self._lock:
            if self._granted(server, full):
                return True
            until = self._denied.get(full, 0)
            if time.monotonic() < until:
                raise ToolError(f"Acces a '{full}' refuse par l'utilisateur (nouvelle demande possible dans "
                                f"{int(until - time.monotonic())} s).")
            target = f"le serveur « {server} »" if scope == "server" else f"l'outil « {full} »"
            message = (f"Un assistant demande a utiliser {tool} ({server}).\n\nArguments :\n"
                       f"{describe_args(args)}\n\n\"Une fois\" = cet appel seulement ; \"session\" / \"toujours\" "
                       f"autorisent {target} sans nouvelle question.")
            try:
                decision = await asyncio.to_thread(self._confirm, f"Autoriser {full} ?", message)
            except Exception as e:
                self._log(f"approbation impossible pour {full}: {e}")
                raise ToolError(
                    f"Approbation requise pour '{full}' mais aucune boite de dialogue disponible ({e}). "
                    f"Autoriser durablement : ajouter \"{server if scope == 'server' else full}\" dans "
                    f"gateway/exposure_grants.json (champ {'servers' if scope == 'server' else 'tools'}).")
            if decision is None:
                self._denied[full] = time.monotonic() + self._cooldown
                self._log(f"refuse par l'utilisateur: {full}")
                raise ToolError(f"Acces a '{full}' refuse par l'utilisateur.")
            key = f"server:{server}" if scope == "server" else f"tool:{full}"
            if decision == "session":
                self._session.add(key)
            elif decision == "always":
                self._session.add(key)
                self._save_always(key)
            self._log(f"autorise ({decision}): {full}")
            return True

    # --- middleware -----------------------------------------------------
    async def on_call_tool(self, context, call_next):
        if _passed.get():
            return await call_next(context)
        name = context.message.name
        args = context.message.arguments or {}
        if name == "call_tool" and isinstance(args.get("name"), str):  # mode recherche d'outils
            name, args = args["name"], args.get("arguments") or {}
        server, tool = self.split(name)
        if server:
            scope = self._scope(server, tool)
            if scope:
                await self._decide(server, tool, name, scope, args)
        token = _passed.set(True)
        try:
            return await call_next(context)
        finally:
            _passed.reset(token)


class UsageLog(Middleware):
    """Journal local d'usage (JSONL) pour optimiser l'exposition : noms d'outils appeles et
    demandes de recherche (tronquees), JAMAIS les arguments ni les resultats. Rien ne quitte la
    machine. Desactivable : MCP_ONE4ALL_USAGE_LOG=off ou "usage_log": false dans exposure.json.
    Borne a `max_lines` lignes (les plus anciennes sont elaguees au demarrage)."""

    def __init__(self, path: Path, max_lines: int = 5000):
        self._path = Path(path)
        self._lock = threading.Lock()
        try:
            lines = self._path.read_text().splitlines()
            if len(lines) > max_lines:
                self._path.write_text("\n".join(lines[-max_lines:]) + "\n")
        except OSError:
            pass

    def _write(self, entry: dict) -> None:
        entry["ts"] = int(time.time())
        try:
            with self._lock, self._path.open("a", encoding="utf-8") as f:
                f.write(json.dumps(entry, ensure_ascii=False) + "\n")
        except OSError:
            pass  # le journal ne doit jamais casser un appel

    async def on_call_tool(self, context, call_next):
        if _logged.get():  # appel interne (call_tool -> outil reel) deja journalise
            return await call_next(context)
        name = context.message.name
        args = context.message.arguments or {}
        inner = args.get("name") if name == "call_tool" and isinstance(args.get("name"), str) else None
        token = _logged.set(True)
        try:
            result = await call_next(context)
        except Exception:
            self._write({"kind": "call", "tool": inner or name, "ok": False})
            raise
        finally:
            _logged.reset(token)
        if name == "browse_tools":
            self._write({"kind": "search", "q": str(args.get("server", ""))[:80]})
        elif name != "call_tool" or inner:
            self._write({"kind": "call", "tool": inner or name, "ok": not getattr(result, "is_error", False)})
        return result
