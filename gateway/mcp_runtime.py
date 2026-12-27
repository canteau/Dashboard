"""Secrets des MCP : jamais en clair dans le projet, uniquement dans le coffre chiffré (vault.enc).

- Sur disque, les fichiers de config des MCP (jira, confluence, gitlab, outlook) ne gardent que les champs non secrets ; les
  secrets (mot de passe, jeton) sont dans le coffre sous la clé `mcp:<mcp>:<champ>` (profil de tuile : `mcpt:<tuile>:<champ>`,
  en-têtes / variables d'un MCP ajouté : `mcpx:<VARIABLE>`). `data/secrets_index.json` liste seulement QUELS secrets existent
  (aucune valeur) pour afficher « enregistré » sans déverrouiller.
- Coffre verrouillé : les MCP qui ont un secret ne sont PAS montés par l'agrégateur (`DASHBOARD_SKIP_MCPS`). Les autres
  démarrent normalement.
- Coffre déverrouillé : les configs complètes sont écrites dans un dossier d'exécution (`DASHBOARD_CONFIG_DIR`, droits 0700,
  en mémoire /dev/shm ou XDG_RUNTIME_DIR sous Linux, %LOCALAPPDATA%/Dashboard/run sous Windows, sinon dossier temporaire ; écrasé puis supprimé) que les MCP lisent ET où ils écrivent (popup d'identifiants). Un thread relève toute
  modification : les secrets saisis partent dans le coffre, le reste dans le fichier du projet. Au verrouillage ou à l'arrêt,
  le dossier est effacé.
"""
import atexit
import json
import os
import re
import shutil
import sys
import tempfile
import threading
import time
from pathlib import Path

import network

from mcp_paths import ADD_ON
from vault import vault

DATA = Path(__file__).parent / "data"
INDEX = DATA / "secrets_index.json"
PROFILES = DATA / "mcp_profiles.json"
CFG = ADD_ON / "mcp-serveur-jira-confluence" / "config"
SECRET_PLACEHOLDER = re.compile(r"^(VOTRE|YOUR)_", re.I)
SECRET_KEY = re.compile(r"token|secret|pass|api[_-]?key|auth|bearer|cookie|credential", re.I)

# MCP -> (fichier du projet, nom dans le dossier d'exécution, champs protégés). Les champs protégés (secrets ET identifiants :
# serveur, URL, adresse mail, utilisateur) ne sont jamais écrits dans le projet : ils vivent dans le coffre.
CONFIGS = {
    "outlook": (ADD_ON / "mcp-outlook" / "config" / "exchange_mail_config.json", "outlook_config.json",
                ("server", "primary_smtp_address", "username", "password")),
    "jira": (CFG / "jira_config.json", "jira_config.json", ("base_url", "email", "api_token")),
    "confluence": (CFG / "confluence_config.json", "confluence_config.json", ("base_url", "email", "api_token")),
    "gitlab": (ADD_ON / "mcp-gitlab" / "config.json", "gitlab_config.json", ("url", "username", "token")),
    "opensearch": (ADD_ON / "mcp-opensearch" / "config.json", "opensearch_config.json", ("url", "username", "password")),
    "prometheus": (ADD_ON / "mcp-prometheus" / "config.json", "prometheus_config.json", ("url", "token")),
    "sql": (ADD_ON / "mcp-sql" / "config.json", "sql_config.json", ("dsn",)),
    "slack": (ADD_ON / "mcp-slack" / "config.json", "slack_config.json", ("token",)),
}

_lock = threading.RLock()
_rt: Path | None = None
_last: dict[str, dict] = {}  # contenu écrit pour chaque MCP dans le dossier d'exécution
_watcher: threading.Thread | None = None


# ---------- index (quels secrets existent) ----------
def _index() -> dict:
    try:
        d = json.loads(INDEX.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        d = {}
    d.setdefault("ids", [])
    d.setdefault("mcpx", {})
    return d


def _write_index(d: dict) -> None:
    DATA.mkdir(exist_ok=True)
    _write_json(INDEX, d)


def has(sid: str) -> bool:
    return sid in _index()["ids"]


_FIELD_FR = {"server": "serveur", "primary_smtp_address": "adresse", "email": "adresse", "username": "identifiant", "password": "mot de passe",
             "base_url": "URL", "url": "URL", "api_token": "jeton API", "token": "jeton", "dsn": "chaîne de connexion"}


def _label(sid: str) -> str:
    """Libellé lisible d'une entrée technique du coffre (la tuile Coffre l'affiche à la place de la clé)."""
    p = sid.split(":")
    f = lambda x: _FIELD_FR.get(x, x)  # noqa: E731
    if p[0] == "mcp" and len(p) == 3:
        return f"MCP {p[1]} · {f(p[2])}"
    if p[0] == "mcpt" and len(p) == 3:
        return f"MCP (tuile {p[1]}) · {f(p[2])}"
    if p[0] == "mcpx":
        return f"MCP · variable {':'.join(p[1:])}"
    if p[0] == "rpt" and len(p) == 3:
        return f"Rapport {p[1]} · en-tête {p[2]}"
    if p[0] == "llm" and len(p) == 2:
        return f"LLM · clé API {p[1]}"
    if p[0] == "llm" and p[1] == "url":
        return "LLM · adresse " + " ".join(p[2:])
    return sid


def put(sid: str, value: str, **meta) -> None:
    with _lock:
        vault.secret_put(sid, value, **({"label": _label(sid)} | meta))
        d = _index()
        if sid not in d["ids"]:
            d["ids"].append(sid)
            _write_index(d)


def ids(prefix: str) -> list[str]:
    """Identifiants des secrets existants qui commencent par `prefix` (sans déverrouiller)."""
    return [i for i in _index()["ids"] if i.startswith(prefix)]


def get(sid: str) -> str | None:
    return vault.secret_get(sid)


def delete(prefix: str) -> None:
    """Supprime les secrets `prefix` et `prefix:…`. Coffre verrouillé : rien (l'index doit rester fidèle au coffre)."""
    with _lock:
        if not vault.is_unlocked():
            return
        vault.secret_del(prefix)
        d = _index()
        keep = [i for i in d["ids"] if not (i == prefix or i.startswith(prefix + ":"))]
        if len(keep) != len(d["ids"]):
            d["ids"] = keep
            _write_index(d)


def _write_json(f: Path, data: dict) -> None:
    f.parent.mkdir(parents=True, exist_ok=True)
    tmp = f.with_suffix(f.suffix + ".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        out.write(json.dumps(data, ensure_ascii=False, indent=2))
    for i in range(5):  # Windows : le remplacement échoue si un MCP lit le fichier à cet instant
        try:
            tmp.replace(f)
            break
        except PermissionError:
            if i == 4:
                raise
            time.sleep(0.1)
    try:
        os.chmod(f, 0o600)
    except OSError:
        pass


def _read(f: Path) -> dict:
    try:
        d = json.loads(f.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except (OSError, json.JSONDecodeError):
        return {}


def is_real(v) -> bool:
    return isinstance(v, str) and bool(v.strip()) and not SECRET_PLACEHOLDER.search(v)


def locked_mcps() -> list[str]:
    """MCP qui ne démarrent qu'avec le coffre déverrouillé."""
    return [*CONFIGS, *_index()["mcpx"]]


# ---------- dossier d'exécution ----------
_PREFIX = "dashboard-cfg-"
_tiles: set[Path] = set()


def _bases() -> list[Path]:
    """Dossiers candidats, du plus sûr au repli : RAM d'abord (Linux), sinon dossier privé de l'utilisateur."""
    out: list[Path] = []
    if sys.platform.startswith("linux"):
        out.append(Path("/dev/shm"))
        if os.environ.get("XDG_RUNTIME_DIR"):
            out.append(Path(os.environ["XDG_RUNTIME_DIR"]))
    elif sys.platform == "win32":
        # Windows : pas de tmpfs ; %LOCALAPPDATA% est privé à l'utilisateur (ACL héritées), contrairement à un TEMP partagé.
        la = os.environ.get("LOCALAPPDATA")
        if la:
            out.append(Path(la) / "Dashboard" / "run")
    out.append(Path(tempfile.gettempdir()))
    return out


def _scrub(d: Path) -> None:
    """Écrase puis supprime : utile quand le dossier est sur disque (repli sans tmpfs)."""
    for f in d.rglob("*") if d.is_dir() else []:
        try:
            if f.is_file():
                n = f.stat().st_size
                with open(f, "r+b") as fh:
                    fh.write(b"\0" * n)
                    fh.flush()
                    os.fsync(fh.fileno())
        except OSError:
            pass
    shutil.rmtree(d, ignore_errors=True)


def _mkdtemp(base: Path) -> Path:
    base.mkdir(parents=True, exist_ok=True)
    d = Path(tempfile.mkdtemp(prefix=_PREFIX, dir=base))
    try:
        os.chmod(d, 0o700)  # sans effet sous Windows (ACL du dossier parent)
    except OSError:
        pass
    return d


def _purge_stale() -> None:
    """Dossiers laissés par un arrêt brutal (le nom contient le pid du créateur via un fichier marqueur)."""
    for b in _bases():
        try:
            for d in b.glob(_PREFIX + "*"):
                m = d / ".pid"
                if hasattr(os, "getuid") and d.stat().st_uid != os.getuid():  # jamais le dossier d'un autre utilisateur
                    continue
                try:
                    pid = int(m.read_text())
                except (OSError, ValueError):
                    pid = 0
                if pid and pid != os.getpid() and not _pid_alive(pid):
                    _scrub(d)
        except OSError:
            pass


def _pid_alive(pid: int) -> bool:
    try:
        if sys.platform == "win32":
            import ctypes
            h = ctypes.windll.kernel32.OpenProcess(0x1000, False, pid)  # PROCESS_QUERY_LIMITED_INFORMATION
            if h:
                ctypes.windll.kernel32.CloseHandle(h)
            return bool(h)
        os.kill(pid, 0)
        return True
    except PermissionError:
        return True
    except (OSError, ProcessLookupError):
        return False


def rt_dir() -> Path:
    global _rt
    with _lock:
        if _rt is None or not _rt.is_dir():
            _purge_stale()
            err: Exception | None = None
            for b in _bases():
                if not b.is_dir() and b.parent.name != "Dashboard":  # seul %LOCALAPPDATA%\\Dashboard\\run peut être créé
                    continue
                if b.is_dir() and not os.access(b, os.W_OK):
                    continue
                try:
                    _rt = _mkdtemp(b)
                    (_rt / ".pid").write_text(str(os.getpid()))
                    break
                except OSError as e:
                    err = e
            else:
                raise RuntimeError(f"aucun dossier d'exécution utilisable : {err}")
        return _rt


def _wipe() -> None:
    global _rt
    with _lock:
        for d in [*_tiles, *([_rt] if _rt else [])]:
            _scrub(d)
        _tiles.clear()
        _rt = None
        _last.clear()


def _merged(name: str) -> dict:
    """Config complète d'un MCP : champs du projet + secrets du coffre."""
    f, _, secrets = CONFIGS[name]
    d = _read(f)
    for k in secrets:
        v = vault.secret_get(f"mcp:{name}:{k}") if has(f"mcp:{name}:{k}") else None
        d[k] = v or ""
    return d


def _split(name: str, data: dict) -> None:
    """Un MCP a écrit sa config : secrets -> coffre, le reste -> fichier du projet (secrets vidés)."""
    f, _, secrets = CONFIGS[name]
    clean = {**_read(f), **data}  # champs absents d'une config partielle : on garde ceux du projet
    for k in secrets:
        v = data.get(k)
        if is_real(v):
            put(f"mcp:{name}:{k}", v)
        clean[k] = ""
    if clean != _read(f):
        _write_json(f, clean)


def harvest() -> None:
    """Relève les configs modifiées par les MCP (popup d'identifiants) : rien ne reste en clair dans le projet."""
    with _lock:
        if _rt is None or not vault.is_unlocked():
            return
        for name, (_, fname, _s) in CONFIGS.items():
            p = _rt / fname
            if not p.is_file():
                continue
            cur = _read_json(p)
            if not isinstance(cur, dict) or not cur:  # fichier en cours d'écriture par le MCP : on réessaie au prochain tour
                continue
            if cur != _last.get(name):
                _split(name, cur)
                _last[name] = cur


def sync() -> Path:
    """Écrit dans le dossier d'exécution les configs complètes (projet + coffre). À appeler coffre déverrouillé."""
    with _lock:
        d = rt_dir()
        harvest()
        for name, (_, fname, _s) in CONFIGS.items():
            full = _merged(name)
            if full != _last.get(name) or not (d / fname).is_file():
                _write_json(d / fname, full)
                _last[name] = full
        _start_watcher()
        return d


def materialize_tile(name: str, tile: str) -> tuple[dict, Path] | None:
    """Dossier temporaire pour une tuile : configs d'exécution + config surchargée par son profil (secrets du coffre)."""
    if not vault.is_unlocked():
        return None
    src = sync()
    d = _mkdtemp(src.parent)
    _tiles.add(d)
    for _, (_, fname, _s) in CONFIGS.items():
        if (src / fname).is_file():
            shutil.copy2(src / fname, d / fname)
    cfg = _merged(name)
    for k in CONFIGS[name][2]:
        if has(f"mcpt:{tile}:{k}"):
            cfg[k] = vault.secret_get(f"mcpt:{tile}:{k}") or cfg.get(k, "")
    _write_json(d / CONFIGS[name][1], cfg)
    return {"DASHBOARD_CONFIG_DIR": str(d)}, d


def prepare() -> dict:
    """Variables d'environnement de l'agrégateur : dossier de config (déverrouillé) ou liste des MCP à ne pas monter."""
    if not vault.is_unlocked():
        return {**network.env(), "DASHBOARD_SKIP_MCPS": ",".join(locked_mcps())}
    env = {**network.env(), "DASHBOARD_CONFIG_DIR": str(sync())}
    for var in [v for vs in _index()["mcpx"].values() for v in vs]:
        val = vault.secret_get(f"mcpx:{var}")
        if val is not None:
            env[var] = val
    return env


# ---------- surveillance ----------
def _start_watcher() -> None:
    global _watcher
    if _watcher and _watcher.is_alive():
        return

    def loop():
        while True:
            time.sleep(1.5)
            try:
                if _rt is None:
                    return
                harvest()
            except Exception:  # noqa: BLE001
                pass

    _watcher = threading.Thread(target=loop, daemon=True, name="mcp-secrets-watch")
    _watcher.start()


def _on_lock() -> None:
    harvest()
    _wipe()


vault.on_lock.append(_on_lock)
atexit.register(lambda: (harvest(), _wipe()))


# ---------- migration des secrets en clair déjà présents ----------
def migrate() -> dict:
    """Coffre déverrouillé : déplace dans le coffre tout secret encore en clair (configs MCP, profils de tuile, MCP ajoutés)."""
    moved = []
    with _lock:
        (DATA / "mcp_cache.json").unlink(missing_ok=True)  # ancien cache disque (données métier) : désormais en mémoire seulement
        for name, (f, _, secrets) in CONFIGS.items():
            d = _read(f)
            hit = [k for k in secrets if is_real(d.get(k))]
            for k in hit:
                put(f"mcp:{name}:{k}", d[k])
                d[k] = ""
                moved.append(f"{name}.{k}")
            if hit:
                _write_json(f, d)
        prof = _read(PROFILES)
        changed = False
        for tile, p in prof.items():
            for k in CONFIGS.get(p.get("mcp"), (0, 0, ()))[2]:
                v = (p.get("values") or {}).get(k)
                if is_real(v):
                    put(f"mcpt:{tile}:{k}", v)
                    p["values"].pop(k, None)
                    moved.append(f"tuile {tile}.{k}")
                    changed = True
        if changed:
            _write_json(PROFILES, prof)
        macc = DATA / "mail_accounts.json"
        for a in _read_list(macc):  # ancien fichier : le compte entier (serveurs, adresse, mot de passe) passe dans le coffre
            if not has(f"mailacct:{a['id']}"):  # idempotent : une migration interrompue ne réécrit pas un compte déjà migré
                pw = a.get("password") if is_real(a.get("password")) else (vault.secret_get(f"mail:{a['id']}") or "")
                put(f"mailacct:{a['id']}", json.dumps({**{k: v for k, v in a.items() if k != "id"}, "password": pw}, ensure_ascii=False))
                moved.append(f"mail {a['id']}")
        if ids("mailacct:"):
            import mailclient
            mailclient._load()  # convertit les comptes à l'ancien format (JSON dans le mot de passe) vers les zones lisibles
        for old in ids("mail:"):  # ancien format : mot de passe seul
            delete(old)
        if macc.exists() and isinstance(_read_json(macc), list):  # fichier illisible : on ne le supprime pas
            macc.unlink()
        if (DATA / "llm.json").is_file():  # clés d'API et URL des API encore en clair -> coffre
            import llm_config
            before = _read(DATA / "llm.json")
            llm_config._write(llm_config.load())
            if before != _read(DATA / "llm.json"):
                moved.append("llm")
        for manifest in ADD_ON.glob("*/mcp.json"):
            if (manifest.parent / ".dashboard-added.json").is_file():
                moved += externalize_manifest(manifest)
    return {"moved": moved}


def _read_json(f: Path):
    try:
        return json.loads(f.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        return None


def _read_list(f: Path) -> list:
    d = _read_json(f)
    return d if isinstance(d, list) else []


def _var(*parts: str) -> str:
    return "DASHBOARD_SECRET_" + re.sub(r"[^A-Z0-9]+", "_", "_".join(parts).upper()).strip("_")


def externalize_manifest(manifest: Path) -> list[str]:
    """MCP ajouté : en-têtes / variables qui ressemblent à des secrets -> coffre, remplacés par `${VARIABLE}` dans mcp.json."""
    data = _read(manifest)
    moved, found = [], {}
    for name, cfg in (data.get("servers") or {}).items():
        for kind, field in (("h", "headers"), ("e", "env")):
            for k, v in list((cfg.get(field) or {}).items()):
                if is_real(v) and SECRET_KEY.search(k) and not re.fullmatch(r"\$\{[A-Za-z0-9_]+\}", v):
                    var = _var(name, kind, k)
                    put(f"mcpx:{var}", v)
                    cfg[field][k] = "${" + var + "}"
                    found.setdefault(name, []).append(var)
                    moved.append(f"{name}.{k}")
    if moved:
        idx = _index()  # relu après les put() (qui réécrivent l'index)
        for name, vs in found.items():
            cur = idx["mcpx"].setdefault(name, [])
            cur += [v for v in vs if v not in cur]
        _write_index(idx)
        _write_json(manifest, data)
    return moved


def _on_unlock() -> None:
    """Coffre déverrouillé : migration éventuelle des secrets en clair, puis l'état des MCP est relu (ils pouvaient être absents)."""
    migrate()
    sync()
    try:
        import mcp_catalog
        mcp_catalog._cache.update(at=0.0, data=None)
    except Exception:  # noqa: BLE001
        pass


vault.on_unlock.append(_on_unlock)
