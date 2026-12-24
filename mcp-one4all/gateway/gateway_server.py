#!/usr/bin/env python3
"""Gateway MCP dynamique.

Agrege tous les serveurs MCP declares par un mcp.json dans chaque
sous-dossier de Add-on-Mcp/, derriere une seule connexion stdio.
Un client (Claude Desktop, VS Code Copilot, ...) n'a besoin de
configurer QUE ce gateway ; les outils des serveurs enfants
apparaissent namespaces (ex: jira_search_issues, outlook_list_folders).

Format d'un mcp.json enfant (Add-on-Mcp/<projet>/mcp.json):
{
  "servers": {
    "<nom>": {
      "command": "python3",           # "python3"/"python" -> resolu vers Add-on-Mcp/.venv
      "args": ["relatif/au/dossier.py"],
      "cwd": ".",                      # optionnel, defaut = dossier du manifest
      "env": {"JIRA_TOKEN": "${JIRA_TOKEN}"}  # optionnel, ${VAR} = pris dans l'env du gateway
    },
    "<nom_distant>": {                 # MCP distant (HTTP) au lieu d'un programme local
      "url": "https://hote/mcp",       # "transport": "sse" ou URL en /sse -> SSE, sinon HTTP streamable
      "headers": {"Authorization": "Bearer ${MON_TOKEN}"}   # ${VAR} lu dans l'env du gateway
    }
  }
}
Un MCP distant n'a ni processus a lancer, ni mise en sommeil, ni instantane des outils.

Ajouter un nouveau MCP = deposer un dossier + mcp.json dans Add-on-Mcp/.
Le gateway le detecte et le monte automatiquement, sans redemarrage.
Exposition (optionnelle, a chaud) : "enabled", "enabled_tools", "disabled_tools" par serveur
dans mcp.json ; retirer un mcp.json le masque. Changer command/args/env d'un serveur deja
monte exige toujours un redemarrage du gateway.
"""

import fnmatch
import inspect
import json
import os
import platform
import re
import sys
import threading
import time
from pathlib import Path

from fastmcp import FastMCP
from fastmcp.client import Client
from fastmcp.client.transports import StdioTransport
from fastmcp.server import create_proxy

sys.path.insert(0, str(Path(__file__).resolve().parent))
import onboarding
from exposure_gate import ExposureGate, UsageLog

GATEWAY_ROOT = Path(__file__).resolve().parent


def _find_add_on_dir() -> Path:
    """Localise le dossier des add-ons MCP par structure, pas par nom.

    C'est le dossier frere de gateway/ qui contient un venv partage
    (.venv). Ainsi renommer ce dossier (Add-on-Mcp, Add-on-Mcp-Rag, ...)
    ne casse jamais rien ici.
    """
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
    # fallback: dossier contenant au moins un mcp.json dans un sous-dossier
    manifest_dirs = [
        d for d in parent.iterdir()
        if d.is_dir() and d != GATEWAY_ROOT and any(d.glob("*/mcp.json"))
    ]
    if len(manifest_dirs) == 1:
        return manifest_dirs[0]
    raise RuntimeError(
        f"impossible de localiser automatiquement le dossier des add-ons MCP sous {parent} "
        "(aucun sous-dossier avec .venv/ ou */mcp.json)"
    )


ADD_ON_DIR = _find_add_on_dir()


def _shared_venv_python() -> Path:
    """Chemin du python du venv partage, selon l'OS (aucun chemin en dur)."""
    if platform.system() == "Windows":
        return ADD_ON_DIR / ".venv" / "Scripts" / "python.exe"
    return ADD_ON_DIR / ".venv" / "bin" / "python3"


SHARED_VENV_PYTHON = _shared_venv_python()

# Mode de protocole des liens gateway -> enfants (FastMCP >= 4, spec MCP 2026-07-28 sans session) :
# "auto" (defaut : negocie 2026-07-28 si l'enfant le supporte, sinon handshake), "legacy" ou
# "2026-07-28". Surchargeable via MCP_ONE4ALL_CHILD_MODE. Ignore sous FastMCP 3 (pas de `mode`).
# Cote clients (Claude Code, Desktop, Copilot...), le gateway sert les deux eres.
CHILD_MODE = os.environ.get("MCP_ONE4ALL_CHILD_MODE", "auto")
_CHILD_CLIENT_KW = {"mode": CHILD_MODE} if "mode" in inspect.signature(Client.__init__).parameters else {}

# Indications de cache ttlMs/cacheScope (spec MCP 2026-07-28). TTL court (60 s) : des MCP
# peuvent etre montes a chaud (dossier depose dans Add-on-Mcp-Rag). Surchargeable : MCP_CACHE_TTL.
sys.path.insert(0, str(ADD_ON_DIR / ".shared"))
try:
    from mcp_compat import cache_kwargs
except ImportError:  # .shared absent : pas de hint, comportement inchange
    def cache_kwargs(*_a, **_k):
        return {}

gateway = FastMCP("mcp-one4all", **cache_kwargs(default_ttl_seconds=60))
_mounted: set[str] = set()
_transports: dict = {}   # serveur -> StdioTransport (pour la mise en sommeil)
# Regles d'exposition par serveur, relues a chaque rescan (voir _exposure_rules).
_rules: dict[str, dict] = {}


def _csv(name: str) -> list[str]:
    return [x.strip() for x in os.environ.get(name, "").split(",") if x.strip()]


def _hit(name: str, patterns) -> bool:
    return any(fnmatch.fnmatchcase(name, p) for p in patterns)


try:
    from fastmcp.server.transforms.visibility import Visibility

    class _LiveVisibility(Visibility):
        """Masque un composant selon les regles COURANTES du serveur (modifiables a chaud).

        Marque `disabled` ce qui est hors regles ; le filtrage final est fait par FastMCP.
        Un composant masque reste invisible ET non appelable.
        """

        def __init__(self, server: str) -> None:
            super().__init__(False)
            self._server = server

        def _matches(self, component) -> bool:  # type: ignore[override]
            rule = _rules.get(self._server)
            if rule is None:
                return False
            if not rule["enabled"]:
                return True
            if component.key.split(":")[0] != "tool":
                return False  # les regles d'outils ne portent que sur les outils
            name = component.name
            allow, deny = rule["enabled_tools"], rule["disabled_tools"]
            if allow and not _hit(name, allow):
                return True
            return _hit(name, deny)
except ImportError:  # FastMCP sans transform Visibility : pas de filtrage, comportement inchange
    _LiveVisibility = None
_lock = threading.Lock()

_ENV_VAR_RE = re.compile(r"^\$\{(\w+)\}$")


def log(msg: str) -> None:
    print(f"[gateway] {msg}", file=sys.stderr, flush=True)


def resolve_command(cmd: str, base: Path | None = None) -> str:
    if cmd in ("python", "python3"):
        return str(SHARED_VENV_PYTHON)
    # chemin relatif au dossier du MCP (ex. ".venv/bin/python" = venv propre) ; pas de resolve() : un venv est un lien symbolique
    if base is not None and not os.path.isabs(cmd) and ("/" in cmd or "\\" in cmd):
        return os.path.abspath(base / cmd)
    return cmd


_ENV_INLINE_RE = re.compile(r"\$\{(\w+)\}")


def resolve_headers(raw_headers: dict) -> dict:
    """En-tetes d'un MCP distant. "${VAR}" (y compris au milieu d'une valeur, ex : "Bearer ${TOKEN}")
    est lu dans l'environnement du gateway : aucun secret n'est ecrit dans mcp.json."""
    out = {}
    for key, value in (raw_headers or {}).items():
        def _sub(m, key=key):
            if m.group(1) not in os.environ:
                log(f"variable {m.group(1)} demandee par headers.{key} absente de l'environnement du gateway")
                return ""
            return os.environ[m.group(1)]
        out[str(key)] = _ENV_INLINE_RE.sub(_sub, str(value))
    return out


def resolve_env(raw_env: dict) -> dict:
    """Fusionne l'env du gateway avec les tokens declares par le manifest.

    Une valeur "${VAR}" est remplacee par os.environ["VAR"] du gateway
    (donc par ce qui a ete mis dans le "env" de la config Claude/Copilot).
    """
    env = dict(os.environ)
    for key, value in (raw_env or {}).items():
        m = _ENV_VAR_RE.match(value) if isinstance(value, str) else None
        if m:
            source_var = m.group(1)
            if source_var in os.environ:
                env[key] = os.environ[source_var]
            else:
                log(f"variable {source_var} demandee par env.{key} absente de l'environnement du gateway")
        else:
            env[key] = value
    return env


# Source de verite unique de la politique d'exposition, identique pour tous les clients.
# MCP_ONE4ALL_EXPOSURE_FILE la deplace (mesures, tests) ; les variables MCP_ONE4ALL_* priment/s'ajoutent.
EXPOSURE_FILE = Path(os.environ.get("MCP_ONE4ALL_EXPOSURE_FILE") or GATEWAY_ROOT / "exposure.json")


def _global_exposure() -> dict:
    """Regles globales a chaud : gateway/exposure.json (optionnel, relu a chaque rescan).

    {"disable_servers": ["McpUI"], "disable_tools": ["*delete*"]}. S'additionne aux variables
    d'env MCP_ONE4ALL_DISABLE_*. Fichier absent ou invalide : ignore (invalide : journalise).
    """
    if not EXPOSURE_FILE.is_file():
        return {}
    try:
        data = json.loads(EXPOSURE_FILE.read_text())
        return data if isinstance(data, dict) else {}
    except Exception as e:
        log(f"exposure.json invalide, ignore: {e}")
        return {}


def _glob_list(value) -> list[str]:
    if isinstance(value, str):
        return [value]
    return [str(x) for x in value] if isinstance(value, (list, tuple)) else []


def _exposure_rules(name: str, cfg: dict) -> dict:
    """Regles d'exposition d'un serveur. Tout est optionnel : sans rien, tout est expose.

    Dans mcp.json (par serveur) : "enabled": false, "enabled_tools": ["jira_get_*"] (liste
    blanche), "disabled_tools": ["*_delete_*"] (liste noire ; motifs fnmatch sur le nom
    d'outil de l'enfant, avant prefixe). Cote gateway (env) : MCP_ONE4ALL_DISABLE_SERVERS=a,b
    et MCP_ONE4ALL_DISABLE_TOOLS=motifs (nom enfant ou nom complet `<serveur>_<outil>`).
    """
    def _list(key):
        v = cfg.get(key) or []
        return [v] if isinstance(v, str) else [str(x) for x in v]

    g = _global_exposure()
    off_servers = _csv("MCP_ONE4ALL_DISABLE_SERVERS") + _glob_list(g.get("disable_servers"))
    raw_enabled = cfg.get("enabled", True)
    enabled = raw_enabled not in (False, 0, "false", "off", "no") and name not in off_servers
    ask_servers = _csv("MCP_ONE4ALL_ASK_SERVERS") + _glob_list(g.get("ask_servers"))
    ask = enabled and (raw_enabled == "ask" or name in ask_servers)
    prefix = f"{name}_"
    extra = []
    for pat in _csv("MCP_ONE4ALL_DISABLE_TOOLS") + _glob_list(g.get("disable_tools")):
        extra.append(pat[len(prefix):] if pat.startswith(prefix) else pat)
    ask_extra = []
    for pat in _csv("MCP_ONE4ALL_ASK_TOOLS") + _glob_list(g.get("ask_tools")):
        ask_extra.append(pat[len(prefix):] if pat.startswith(prefix) else pat)
    return {
        "enabled": enabled,
        "ask": ask,
        "enabled_tools": _list("enabled_tools"),
        "disabled_tools": _list("disabled_tools") + extra,
        "ask_tools": _list("ask_tools") + ask_extra,
    }


def remote_transport(cfg: dict):
    """Transport d'un MCP distant : HTTP streamable par defaut, SSE si "transport": "sse"
    ou si l'URL se termine par /sse."""
    from fastmcp.client.transports import SSETransport, StreamableHttpTransport
    url, headers = cfg["url"], cfg.get("headers") or None
    if cfg.get("transport") == "sse" or (not cfg.get("transport") and url.rstrip("/").endswith("/sse")):
        return SSETransport(url, headers=headers)
    return StreamableHttpTransport(url, headers=headers)


def discover_manifests() -> dict[str, dict]:
    found: dict[str, dict] = {}
    skip = _csv("DASHBOARD_SKIP_MCPS")  # coffre de secrets verrouille : ces MCP ne sont pas montes
    if not ADD_ON_DIR.is_dir():
        return found
    for child_dir in sorted(ADD_ON_DIR.iterdir()):
        if not child_dir.is_dir() or child_dir.name.startswith(".") or child_dir.name == ".venv":
            continue
        manifest_path = child_dir / "mcp.json"
        if not manifest_path.is_file():
            if onboarding.should_attempt(child_dir):
                log(f"nouveau dossier sans mcp.json detecte: {child_dir.name} - onboarding automatique")
                onboarding.try_onboard(child_dir, SHARED_VENV_PYTHON)
            if not manifest_path.is_file():
                continue
        try:
            data = json.loads(manifest_path.read_text())
        except Exception as e:
            log(f"mcp.json invalide dans {child_dir.name}: {e}")
            continue
        for name, cfg in data.get("servers", {}).items():
            if name in skip:
                log(f"'{name}' non monte : coffre de secrets verrouille")
                continue
            if name in found:
                log(f"conflit de nom '{name}' (deja defini) - ignore pour {child_dir.name}")
                continue
            if cfg.get("url"):
                # MCP distant (HTTP) : rien a lancer ici, donc ni sommeil ni instantane.
                found[name] = {
                    "url": str(cfg["url"]),
                    "transport": str(cfg.get("transport") or "").lower(),
                    "headers": resolve_headers(cfg.get("headers") or {}),
                    "_rules": _exposure_rules(name, cfg),
                    "_source": child_dir.name,
                }
                continue
            if not cfg.get("command"):
                log(f"serveur '{name}' ({child_dir.name}) : ni 'command' ni 'url' - ignore")
                continue
            args = [
                str((child_dir / a).resolve()) if not os.path.isabs(a) else a
                for a in cfg.get("args", [])
            ]
            found[name] = {
                "command": resolve_command(cfg["command"], child_dir),
                "args": args,
                "cwd": str((child_dir / cfg.get("cwd", ".")).resolve()),
                "env": resolve_env(cfg.get("env") or {}),
                "_rules": _exposure_rules(name, cfg),
                "_source": child_dir.name,
            }
    return found


def mount_new_servers() -> None:
    servers = discover_manifests()
    with _lock:
        # Regles relues a chaque rescan : activer/desactiver un serveur ou un outil
        # dans mcp.json est pris en compte sans redemarrage (au prochain tools/list).
        for name, cfg in servers.items():
            old = _rules.get(name)
            _rules[name] = cfg["_rules"]
            if old is not None and old != cfg["_rules"]:
                log(f"regles d'exposition mises a jour: {name} {cfg['_rules']}")
        for name in _mounted - set(servers):
            _rules[name] = {"enabled": False, "ask": False, "enabled_tools": [], "disabled_tools": [],
                            "ask_tools": []}

        for name, cfg in servers.items():
            if name in _mounted:
                continue
            if not cfg["_rules"]["enabled"]:
                log(f"desactive (non monte): {name} - passer enabled a true pour l'activer a chaud")
                continue
            remote = bool(cfg.get("url"))
            if remote:
                transport = remote_transport(cfg)
            else:
                transport = StdioTransport(
                    command=cfg["command"],
                    args=cfg["args"],
                    env=cfg["env"],
                    cwd=cfg["cwd"],
                )
            try:
                client = Client(transport, **_CHILD_CLIENT_KW)
                proxy = create_proxy(client, name=name)
                if _LiveVisibility is not None:
                    proxy.add_transform(_LiveVisibility(name))
                try:
                    if remote:
                        raise RuntimeError("MCP distant : pas de sommeil ni d'instantane")
                    import child_sleep
                    from fastmcp.server.providers.proxy import ProxyProvider
                    prov = next((x for x in proxy.providers if isinstance(x, ProxyProvider)), None)
                    if prov is not None:
                        child_sleep.install_snapshot(
                            prov, transport, GATEWAY_ROOT / ".tools_snapshot" / f"{name}.json",
                            child_sleep.fingerprint(ADD_ON_DIR / cfg["_source"],
                                                    child_sleep.portable_command(cfg["command"], cfg["args"], ADD_ON_DIR / cfg["_source"])),
                            enabled=lambda: bool(child_sleep.read_settings(_global_exposure())[0]), log=log)
                except Exception as e:  # noqa: BLE001
                    if not remote:
                        log(f"instantane indisponible pour {name}: {e}")
                gateway.mount(proxy, namespace=name)
                _mounted.add(name)
                if remote:
                    log(f"monte: {name} (depuis {cfg['_source']}) -> MCP distant {cfg['url']}")
                else:
                    _transports[name] = transport
                    log(f"monte: {name} (depuis {cfg['_source']}) -> {cfg['command']} {' '.join(cfg['args'])}")
            except Exception as e:
                log(f"echec montage '{name}': {e}")

        for name in _mounted - set(servers):
            log(f"'{name}' n'a plus de mcp.json - masque a chaud (redemarrer le gateway pour le detacher)")


def watch_loop() -> None:
    try:
        from watchdog.events import FileSystemEventHandler
        from watchdog.observers import Observer
    except ImportError:
        log("watchdog absent - fallback polling toutes les 10s")
        while True:
            time.sleep(10)
            mount_new_servers()
        return

    class Handler(FileSystemEventHandler):
        def on_any_event(self, event):
            # Seulement les vraies modifications : lire mcp.json (discover_manifests)
            # declenche aussi des evenements "opened"/"closed_no_write" (watchdog >= 5),
            # ce qui bouclait indefiniment sur un rescan.
            if event.event_type not in ("created", "modified", "moved", "deleted"):
                return
            paths = (event.src_path, getattr(event, "dest_path", "") or "")
            if any(str(p).endswith(("mcp.json", "exposure.json")) for p in paths):
                log(f"changement detecte: {event.src_path}")
                mount_new_servers()

    observer = Observer()
    observer.schedule(Handler(), str(ADD_ON_DIR), recursive=True)
    observer.schedule(Handler(), str(GATEWAY_ROOT), recursive=False)  # exposure.json
    observer.start()
    log(f"surveillance active sur {ADD_ON_DIR}")
    while True:
        time.sleep(3600)


_OFF = ("", "off", "false", "0", "none")


def _client_name() -> str:
    """Nom (minuscule) du client MCP qui fait la requete, '' si inconnu : pas de contexte actif, ou
    client sans `clientInfo` (facultatif en 2026-07-28)."""
    try:
        from fastmcp.server.dependencies import get_context
        cp = get_context().session.client_params
        info = getattr(cp, "clientInfo", None) or getattr(cp, "client_info", None)
        return str(getattr(info, "name", "") or "").lower()
    except Exception:  # noqa: BLE001
        return ""


def _estimate_tokens(tools) -> int:
    """Taille du catalogue en tokens, estimee a 4 caracteres par token (nom, description, schema)."""
    n = 0
    for t in tools:
        n += len(json.dumps({"n": t.name, "d": t.description, "p": getattr(t, "parameters", None)},
                            default=str, ensure_ascii=False))
    return n // 4


def _configured_search() -> str:
    env_mode = os.environ.get("MCP_ONE4ALL_TOOL_SEARCH")
    return (env_mode if env_mode is not None else str(_global_exposure().get("tool_search") or "")).strip().lower()


def _profile_for(client: str) -> str:
    """Valeur du profil du client : cle de `client_profiles` contenue dans son nom (insensible a la casse),
    sinon la cle "default" (browse si absente)."""
    profiles = _global_exposure().get("client_profiles")
    if not isinstance(profiles, dict):
        return "browse"
    for key, val in profiles.items():
        if key.lower() != "default" and client and key.lower() in client:
            return str(val).strip().lower()
    return str(profiles.get("default", "browse")).strip().lower()


def _search_mode(listing_tokens: int | None = None) -> str:
    """Mode de la recherche d'outils POUR CE CLIENT : '' ou 'browse'. Relu a chaque listing,
    donc activable/desactivable a chaud (env MCP_ONE4ALL_TOOL_SEARCH prioritaire, sinon exposure.json).

    `auto` : le mode depend du client (`client_profiles`, ex. claude-code -> off car il differe deja
    les schemas) puis de la taille du catalogue (`auto_min_tokens`, 8000 par defaut : en dessous, la
    recherche coute plus qu'elle ne rapporte). Inconnu -> profil "default".

    Le seuil de taille ne s'applique qu'a la LISTE presentee au client (`listing_tokens`, mesure sur
    le catalogue du moment, sans memoire) : un appel direct a `browse_tools`/`call_tool` n'est jamais
    refuse a cause de la taille, seulement selon le profil du client."""
    mode = _configured_search()
    if mode == "auto":
        chosen = _profile_for(_client_name())
        if chosen in _OFF:
            return ""
        floor = _global_exposure().get("auto_min_tokens", 8000)
        if isinstance(floor, (int, float)) and not isinstance(floor, bool) and listing_tokens is not None \
                and listing_tokens < floor:
            return ""
        mode = chosen
    return mode if mode == "browse" else ""


def _short_desc(text: str, limit: int = 110) -> str:
    one = " ".join((text or "").split())
    first = re.split(r"(?<=[.!?])\s", one, maxsplit=1)[0]
    return first if len(first) <= limit else first[: limit - 1].rstrip() + "…"


def _signature(tool) -> str:
    """`nom(arg1*, arg2)` : `*` = obligatoire. Les types et descriptions restent dans le schema,
    que le client valide a l'appel."""
    schema = getattr(tool, "parameters", None) or {}
    props, req = schema.get("properties") or {}, set(schema.get("required") or [])
    return f"{tool.name}({', '.join(k + ('*' if k in req else '') for k in props)})"


def _make_browse_class():
    """Navigation par serveur : `browse_tools()` liste les serveurs, `browse_tools("jira")` leurs outils
    (signature + une ligne), `call_tool(name, arguments)` appelle. Pas de classement ni d'index : le modele
    choisit le serveur par son nom, puis l'outil dans une liste complete (rappel 100 % une fois le bon
    serveur choisi). Meme mecanique que la recherche (classe de base FastMCP), autre outil de decouverte."""
    from typing import Annotated
    from fastmcp.server.context import Context
    from fastmcp.server.transforms.search.base import BaseSearchTransform
    from fastmcp.tools.base import Tool

    class _Browse(BaseSearchTransform):
        def _server_of(self, name: str) -> str:
            hits = [s for s in _rules if name.startswith(s + "_")]
            return max(hits, key=len) if hits else ""

        async def _search(self, tools, query):  # non utilise : navigation, pas recherche
            return []

        def _make_search_tool(self):
            me = self

            async def browse_tools(
                server: Annotated[str, "Nom du serveur dont lister les outils ; vide = liste des serveurs"] = "",
                ctx: Context = None,  # type: ignore[assignment]
            ) -> str:
                """Parcourir les outils disponibles : sans argument, les serveurs ; avec un serveur, ses outils
                (nom, parametres, resume). Appeler ensuite l'outil choisi avec call_tool."""
                tools = await me._get_visible_tools(ctx)
                groups: dict[str, list] = {}
                for t in tools:
                    groups.setdefault(me._server_of(t.name) or "autres", []).append(t)
                if not server.strip():
                    lines = [f"- {k} : {len(v)} outils" for k, v in sorted(groups.items())]
                    return "Serveurs :\n" + "\n".join(lines) + "\nbrowse_tools(server=<nom>) liste les outils d'un serveur ; call_tool(name, arguments) appelle."
                want = server.strip().lower()
                key = next((k for k in groups if k.lower() == want), None) or next(
                    (k for k in groups if want in k.lower()), None)
                if key is None:
                    return f"Serveur inconnu : {server!r}. Serveurs : " + ", ".join(sorted(groups))
                return f"{key} ({len(groups[key])} outils) ; * = parametre obligatoire\n" + "\n".join(
                    f"- {_signature(t)} : {_short_desc(t.description)}" for t in sorted(groups[key], key=lambda x: x.name))

            # Les noms de serveurs sont dans la description : le modele peut parcourir un serveur d'emblee,
            # sans appel prealable a browse_tools() (une etape de moins). Releve a chaque listing.
            names = ", ".join(sorted(k for k, r in _rules.items() if r.get("enabled")))
            desc = (f"Parcourir les outils par serveur. Serveurs : {names}. browse_tools(server=<nom>) liste les outils "
                    "du serveur (nom, parametres dont * = obligatoire, resume) ; sans argument, liste les serveurs. "
                    "Appeler ensuite l'outil choisi avec call_tool(name, arguments).")
            return Tool.from_function(fn=browse_tools, name=self._search_tool_name, description=desc)

    return _Browse


_SEEN_CLIENTS: set[tuple[str, str]] = set()


def _note_client(mode: str, n_tools: int) -> None:
    """Une ligne `{"kind": "client"}` par (client, mode) et par processus dans le journal d'usage : permet de
    verifier, sur un vrai client (Desktop, VS Code, Copilot), quel nom il envoie et ce qu'il recoit.
    Aucun contenu : nom du client, mode choisi, nombre d'outils presentes."""
    try:
        name = _client_name()
        if not name or (name, mode) in _SEEN_CLIENTS:   # sans contexte de requete : pas un client
            return
        _SEEN_CLIENTS.add((name, mode))
        if os.environ.get("MCP_ONE4ALL_USAGE_LOG", "").lower() in ("off", "0", "false") \
                or _global_exposure().get("usage_log", True) is False:
            return
        path = Path(os.environ.get("MCP_ONE4ALL_USAGE_FILE") or GATEWAY_ROOT / "usage.log.jsonl")
        with path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps({"t": time.strftime("%Y-%m-%dT%H:%M:%S"), "kind": "client", "client": name,
                                 "mode": mode or "catalogue", "tools": n_tools}, ensure_ascii=False) + "\n")
    except Exception:  # noqa: BLE001 - jamais bloquant
        pass


def enable_tool_search() -> None:
    """Navigation par serveur (FastMCP >= 4) : le client ne voit que `browse_tools` + `call_tool` ;
    `browse_tools()` liste les serveurs, `browse_tools("jira")` les outils d'un serveur (nom, parametres,
    resume), `call_tool(name, arguments)` les appelle. La recherche BM25/regex a ete retiree (voir
    rapport/Rapport-Benchmark-Gateway-MCP) : moins bonne qualite et plus de tokens.

    Activation/desactivation A CHAUD : la transformation est toujours installee mais dormante
    tant que `tool_search` vaut off ; la changer (exposure.json ou MCP_ONE4ALL_TOOL_SEARCH) est
    pris en compte au prochain `tools/list` du client (reconnecter le client s'il garde la liste
    en cache). `always_visible` (noms d'outils gardes listes) est lu au demarrage.
    """
    try:
        cls = _make_browse_class()
    except ImportError:
        log("tool_search ignore : necessite FastMCP >= 4")
        return
    g = _global_exposure()
    conf = _configured_search()
    visible = _csv("MCP_ONE4ALL_ALWAYS_VISIBLE") + _glob_list(g.get("always_visible"))

    class _LiveSearch(cls):  # type: ignore[valid-type,misc]
        async def transform_tools(self, tools):
            mode = _search_mode(_estimate_tokens(tools))
            out = await super().transform_tools(tools) if mode else tools
            _note_client(mode, len(out))
            return out

        async def get_tool(self, name, call_next, *, version=None):
            if _search_mode():
                return await super().get_tool(name, call_next, version=version)
            return await call_next(name, version=version)

    gateway.add_transform(_LiveSearch(max_results=5, always_visible=visible, search_tool_name="browse_tools"))
    log(f"navigation d'outils {'AUTO (selon le client)' if conf == 'auto' else 'ACTIVE' if _search_mode() else 'installee, inactive'}"
        + (f" ; toujours visibles : {visible}" if visible else ""))


def enable_approval_gate() -> None:
    """Approbation a la demande (mode "ask") : voir exposure_gate.py. Sans popup importable,
    toute demande d'approbation est refusee (jamais autorisee par defaut)."""
    try:
        from confirm_popup import ask_approval as confirm
    except ImportError:
        def confirm(_title, _message):
            raise RuntimeError("confirm_popup introuvable (.shared absent)")
    if os.environ.get("MCP_ONE4ALL_USAGE_LOG", "").lower() not in ("off", "0", "false") \
            and _global_exposure().get("usage_log", True) is not False:
        gateway.add_middleware(UsageLog(Path(os.environ.get("MCP_ONE4ALL_USAGE_FILE") or GATEWAY_ROOT / "usage.log.jsonl")))
    try:
        import child_sleep
        gateway.add_middleware(child_sleep.ChildSleeper(
            get_transports=lambda: dict(_transports),
            get_settings=lambda: child_sleep.read_settings(_global_exposure()),
            split=lambda full: next(((s, full[len(s) + 1:]) for s in sorted(_rules, key=len, reverse=True)
                                     if full.startswith(s + "_")), (None, full)),
            log=log))
    except ImportError as e:
        log(f"sommeil des enfants indisponible: {e}")
    try:
        import injection_guard
        gateway.add_middleware(injection_guard.InjectionGuard(
            get_settings=lambda: injection_guard.read_settings(_global_exposure()),
            split=lambda full: next(((s, full[len(s) + 1:]) for s in sorted(_rules, key=len, reverse=True)
                                     if full.startswith(s + "_")), (None, full)),
            log=log))
    except ImportError as e:
        log(f"filtre anti-injection indisponible: {e}")
    gateway.add_middleware(ExposureGate(
        get_rules=_rules.get, server_names=lambda: list(_rules), confirm=confirm,
        grants_path=Path(os.environ.get("MCP_ONE4ALL_GRANTS_FILE") or GATEWAY_ROOT / "exposure_grants.json"), log=log))


def heal_venv() -> None:
    """Projet deplace : reecrit les chemins absolus du venv partage (idempotent, jamais bloquant)."""
    try:
        import relocate_venv
        relocate_venv.relocate(log=lambda m: print(f"[gateway] {m}", file=sys.stderr))
    except Exception as exc:  # noqa: BLE001
        print(f"[gateway] relocate_venv ignore : {exc}", file=sys.stderr)


def main() -> None:
    heal_venv()
    enable_approval_gate()
    enable_tool_search()
    mount_new_servers()
    threading.Thread(target=watch_loop, daemon=True).start()
    gateway.run()


if __name__ == "__main__":
    main()
