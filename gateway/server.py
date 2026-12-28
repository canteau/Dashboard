"""Gateway MCP : expose les Skills avec chargement progressif du contexte."""
import json
import re
import time
from pathlib import Path

import asyncio
import hmac
import importlib.util
import os

import psutil

from mcp.server.fastmcp import FastMCP
from starlette.requests import Request
from starlette.responses import JSONResponse

from mails import get_provider
import mcp_catalog
import mcp_manager
import llm
import llm_activity
import gpu_stats
import llm_config
import chat
import mcp_chat
import mcp_credentials
import mcp_runtime
import network
import outlook_calendar
import health
import weather
from vault import VaultError, vault
import mailclient
import skill_prompts
import skill_generator
import sounds
import excel_store
import knowledge
import report_data
from runner import SkillError, get_detail, parse_skill, run_skill

SKILLS_DIR = Path(__file__).parent / "skills"
mcp = FastMCP("dashboard-gateway")


def _frontmatter(text: str) -> dict:
    m = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    meta = {}
    if m:
        for line in m.group(1).splitlines():
            key, _, val = line.partition(":")
            meta[key.strip()] = val.strip()
    return meta


@mcp.tool()
def list_skills() -> list[dict]:
    """Signatures légères : nom + description uniquement."""
    out = []
    for d in sorted(SKILLS_DIR.iterdir()):
        md = d / "SKILL.md"
        if md.is_file():
            meta = _frontmatter(md.read_text(encoding="utf-8"))
            out.append({"name": d.name, "description": meta.get("description", ""), "generated": skill_generator.is_generated(d.name)})
    return out


@mcp.tool()
def load_skill(name: str) -> dict:
    """Charge à la demande instructions + schéma de sortie d'un Skill."""
    d = (SKILLS_DIR / name).resolve()
    if d.parent != SKILLS_DIR.resolve() or not (d / "SKILL.md").is_file():
        raise ValueError(f"Skill inconnu : {name}")
    schema = d / "schema.json"
    return {
        "name": name,
        "instructions": (d / "SKILL.md").read_text(encoding="utf-8"),
        "schema": json.loads(schema.read_text(encoding="utf-8")) if schema.is_file() else None,
    }


@mcp.tool()
def fetch_mails(limit: int = 20) -> list[dict]:
    """Mails récents (lecture seule) via le fournisseur configuré (MAIL_PROVIDER)."""
    return get_provider().fetch(limit)


# --- API REST pour le front (les navigateurs ne parlent pas MCP) ---
def _cors(resp: JSONResponse) -> JSONResponse:
    resp.headers["Access-Control-Allow-Origin"] = "*"
    return resp


DATA_DIR = Path(__file__).parent / "data"  # dans le projet (pas dans le profil Electron)


def _register_store(route: str, filename: str, what: str) -> None:
    """GET/PUT d'un fichier JSON de `data/` (écriture atomique) : disposition, registre MCP/URL..."""
    file = DATA_DIR / filename

    @mcp.custom_route(route, methods=["GET", "PUT", "OPTIONS"])
    async def handler(request: Request) -> JSONResponse:
        if request.method == "OPTIONS":  # préflight CORS (le front tourne en file:// dans Electron)
            resp = JSONResponse({})
            resp.headers["Access-Control-Allow-Methods"] = "GET, PUT, OPTIONS"
            resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
            return _cors(resp)
        if request.method == "PUT":
            data = await request.json()
            ok = isinstance(data, list) if what == "list" else isinstance(data, dict)
            if not ok or len(json.dumps(data)) > 1_000_000:
                return _cors(JSONResponse({"error": f"{filename} invalide"}, status_code=400))
            DATA_DIR.mkdir(exist_ok=True)
            tmp = file.with_suffix(".tmp")
            tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            tmp.replace(file)
            return _cors(JSONResponse({"ok": True}))
        return _cors(JSONResponse(json.loads(file.read_text(encoding="utf-8")) if file.is_file() else None))


_register_store("/api/layout", "layout.json", "list")      # tuiles : position / taille
_register_store("/api/registry", "registry.json", "dict")  # MCP ajoutés + URLs enregistrées
_register_store("/api/theme", "theme.json", "dict")  # thème de l'interface (glass | zenith)
_register_store("/api/screens", "screens.json", "dict")  # écrans du dashboard : nombre, écran actif, tuiles des écrans inactifs
_register_store("/api/workspaces", "workspaces.json", "dict")  # espaces de travail : jeux de tuiles nommés
_register_store("/api/background", "background.json", "dict")  # dégradé de fond : couleurs + angle


SHEETS_DIR = DATA_DIR / "sheets"
_SHEET_ID = re.compile(r"^[A-Za-z0-9_-]{1,64}$")


@mcp.custom_route("/api/sheets/{sheet_id}", methods=["GET", "PUT", "DELETE", "OPTIONS"])
async def api_sheet(request: Request) -> JSONResponse:
    """Classeur de la tuile Tableur : un fichier JSON par tuile dans data/sheets/ (écriture atomique, 8 Mo max)."""
    if request.method == "OPTIONS":
        resp = JSONResponse({})
        resp.headers["Access-Control-Allow-Methods"] = "GET, PUT, DELETE, OPTIONS"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
        return _cors(resp)
    sid = request.path_params["sheet_id"]
    if not _SHEET_ID.match(sid):
        return _cors(JSONResponse({"error": "identifiant invalide"}, status_code=400))
    file = SHEETS_DIR / f"{sid}.json"
    if request.method == "PUT":
        raw = await request.body()
        if len(raw) > 8_000_000:
            return _cors(JSONResponse({"error": "classeur trop volumineux (8 Mo max)"}, status_code=413))
        try:
            data = json.loads(raw)
        except ValueError:
            data = None
        if not isinstance(data, dict) or not isinstance(data.get("sheets"), list):
            return _cors(JSONResponse({"error": "classeur invalide"}, status_code=400))
        SHEETS_DIR.mkdir(parents=True, exist_ok=True)
        tmp = file.with_suffix(".tmp")
        tmp.write_bytes(raw)
        tmp.replace(file)
        return _cors(JSONResponse({"ok": True}))
    if request.method == "DELETE":
        file.unlink(missing_ok=True)
        return _cors(JSONResponse({"ok": True}))
    return _cors(JSONResponse(json.loads(file.read_text(encoding="utf-8")) if file.is_file() else None))


REPORTS_DIR = DATA_DIR / "reports"


@mcp.custom_route("/api/reports/{rid}", methods=["GET", "PUT", "DELETE", "OPTIONS"])
async def api_report(request: Request) -> JSONResponse:
    """Définition d'une tuile Rapport (blocs, sources sans secrets, mise en page) : data/reports/<id>.json."""
    if request.method == "OPTIONS":
        resp = JSONResponse({})
        resp.headers["Access-Control-Allow-Methods"] = "GET, PUT, DELETE, OPTIONS"
        resp.headers["Access-Control-Allow-Headers"] = "Content-Type"
        return _cors(resp)
    rid = request.path_params["rid"]
    if not _SHEET_ID.match(rid):
        return _cors(JSONResponse({"error": "identifiant invalide"}, status_code=400))
    file = REPORTS_DIR / f"{rid}.json"
    if request.method == "PUT":
        raw = await request.body()
        try:
            data = json.loads(raw)
        except ValueError:
            data = None
        if len(raw) > 2_000_000 or not isinstance(data, dict) or not isinstance(data.get("blocks"), list):
            return _cors(JSONResponse({"error": "rapport invalide ou trop volumineux"}, status_code=400))
        REPORTS_DIR.mkdir(parents=True, exist_ok=True)
        tmp = file.with_suffix(".tmp")
        tmp.write_bytes(raw)
        tmp.replace(file)
        return _cors(JSONResponse({"ok": True}))
    if request.method == "DELETE":
        file.unlink(missing_ok=True)
        return _cors(JSONResponse({"ok": True}))
    return _cors(JSONResponse(json.loads(file.read_text(encoding="utf-8")) if file.is_file() else None))


def _report_fetch(r, b):
    try:
        return {"data": asyncio.run(report_data.fetch(str(b.get("id", "")), b.get("source") or {}))}
    except report_data.SourceError as e:
        raise SkillError(str(e)) from e




@mcp.custom_route("/api/mcps/catalog", methods=["GET"])
async def api_mcps_catalog(request: Request) -> JSONResponse:
    return _cors(JSONResponse(mcp_catalog.catalog()))


@mcp.custom_route("/api/mcps", methods=["GET"])
async def api_mcps(request: Request) -> JSONResponse:
    """État (up/down) et outils de chaque MCP. ?refresh=1 ignore le cache de 60 s."""
    try:
        return _cors(JSONResponse(await mcp_catalog.get_mcps(request.query_params.get("refresh") == "1")))
    except Exception as e:
        return _cors(JSONResponse({"error": str(e)}, status_code=502))


def _system_snapshot() -> dict:
    """Charge CPU, mémoire et principaux processus. Le % CPU est mesuré depuis l'appel précédent (d'où l'amorçage)."""
    procs = []
    for p in psutil.process_iter(["pid", "name", "username", "status", "num_threads", "cmdline", "memory_percent", "memory_info"]):
        try:
            i = p.info
            procs.append({
                "pid": i["pid"], "name": i["name"] or "?", "user": i["username"] or "", "status": i["status"] or "",
                "threads": i["num_threads"] or 0, "cmdline": " ".join(i["cmdline"] or [])[:500],
                "cpu": round(p.cpu_percent(None), 1), "mem": round(i["memory_percent"] or 0, 1),
                "rss": i["memory_info"].rss if i["memory_info"] else 0,
            })
        except (psutil.NoSuchProcess, psutil.AccessDenied):
            continue
    top = {p["pid"]: p for p in sorted(procs, key=lambda p: -p["cpu"])[:15] + sorted(procs, key=lambda p: -p["rss"])[:15]}
    vm, sw = psutil.virtual_memory(), psutil.swap_memory()
    return {
        "cpu": {"percent": psutil.cpu_percent(None), "cores": psutil.cpu_percent(None, percpu=True), "load": list(psutil.getloadavg())},
        "memory": {"total": vm.total, "used": vm.total - vm.available, "percent": vm.percent, "swap_total": sw.total, "swap_percent": sw.percent},
        "process_count": len(procs),
        "processes": list(top.values()),
    }


_system_snapshot()  # amorce les compteurs CPU (la 1re mesure est toujours 0)


@mcp.custom_route("/api/system", methods=["GET"])
async def api_system(request: Request) -> JSONResponse:
    return _cors(JSONResponse(await asyncio.to_thread(_system_snapshot)))


# --- Coffre de secrets ---
# Le CORS est ouvert (le front tourne en file://), donc n'importe quelle page web d'une tuile pourrait appeler la
# Gateway. Les routes du coffre exigent donc un jeton aléatoire par lancement (DASHBOARD_TOKEN, généré par Electron
# et transmis seulement à la fenêtre principale, jamais aux pages web).
def _secure_route(path: str, methods: list[str], handler) -> None:  # noqa: C901
    @mcp.custom_route(path, methods=[*methods, "OPTIONS"])
    async def route(request: Request) -> JSONResponse:
        if request.method == "OPTIONS":
            resp = JSONResponse({})
            resp.headers["Access-Control-Allow-Methods"] = ", ".join([*methods, "OPTIONS"])
            resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-Dashboard-Token"
            return _cors(resp)
        token = os.environ.get("DASHBOARD_TOKEN", "")
        if not token or not hmac.compare_digest(request.headers.get("x-dashboard-token", ""), token):
            return _cors(JSONResponse({"error": "jeton Dashboard invalide ou absent"}, status_code=403))
        try:
            body = await request.json() if request.method in ("POST", "PUT") else {}
            result = await asyncio.to_thread(handler, request, body)
            return _cors(JSONResponse(result if result is not None else {"ok": True}))
        except SkillError as e:
            return _cors(JSONResponse({"error": str(e)}, status_code=502))
        except mcp_credentials.CredError as e:
            return _cors(JSONResponse({"error": str(e)}, status_code=400))
        except llm_config.LlmConfigError as e:
            return _cors(JSONResponse({"error": str(e)}, status_code=400))
        except (VaultError, mailclient.MailError) as e:
            return _cors(JSONResponse({"error": str(e)}, status_code=e.status))
        except (ValueError, KeyError) as e:
            return _cors(JSONResponse({"error": f"requête invalide : {e}"}, status_code=400))
        except Exception as e:  # noqa: BLE001 - sans ceci l'interface ne voit que « Internal Server Error » (ex. llama_cpp qui ne se charge pas)
            import traceback
            traceback.print_exc()
            return _cors(JSONResponse({"error": f"{type(e).__name__} : {e}"}, status_code=500))


_secure_route("/api/reports/fetch", ["POST"], _report_fetch)
_secure_route("/api/reports/secret", ["POST"], lambda r, b: report_data.set_secret(str(b["id"]), str(b["name"]), str(b.get("value", ""))))
_secure_route("/api/reports/secrets", ["POST"], lambda r, b: {"names": report_data.secret_names(str(b["id"]))})

_secure_route("/api/sounds", ["GET"], lambda r, b: sounds.list_sounds())
_secure_route("/api/sounds/add", ["POST"], lambda r, b: sounds.add(b["name"], b["data"]))
_secure_route("/api/sounds/get", ["GET"], lambda r, b: sounds.get(r.query_params.get("name", "")))
_secure_route("/api/sounds/remove", ["POST"], lambda r, b: sounds.remove(b["name"]))
_secure_route("/api/excel", ["GET"], lambda r, b: excel_store.list_files())
_secure_route("/api/excel/save", ["POST"], lambda r, b: excel_store.save(b["name"], b["data"]))
_secure_route("/api/excel/get", ["GET"], lambda r, b: excel_store.get(r.query_params.get("name", "")))
_secure_route("/api/excel/remove", ["POST"], lambda r, b: excel_store.remove(b["name"]))
# Bases de connaissances (documents indexés en BM25, persistantes dans data/knowledge/)
_secure_route("/api/knowledge", ["GET"], lambda r, b: {"bases": knowledge.list_bases(), "capabilities": knowledge.capabilities()})
_secure_route("/api/knowledge/create", ["POST"], lambda r, b: knowledge.create(b["name"]))
_secure_route("/api/knowledge/delete", ["POST"], lambda r, b: knowledge.delete(b["name"]))
_secure_route("/api/knowledge/docs", ["GET"], lambda r, b: knowledge.docs(r.query_params.get("base", "")))
_secure_route("/api/knowledge/add", ["POST"], lambda r, b: knowledge.add_document(b["base"], b["name"], b["data"]))
_secure_route("/api/knowledge/remove", ["POST"], lambda r, b: knowledge.remove_document(b["base"], b["file"]))
_secure_route("/api/knowledge/search", ["GET"], lambda r, b: knowledge.search(r.query_params.get("base", ""), r.query_params.get("q", ""), int(r.query_params.get("k", "8"))))
_secure_route("/api/knowledge/chunk", ["GET"], lambda r, b: knowledge.chunk(r.query_params.get("base", ""), r.query_params.get("file", ""), r.query_params.get("n", "0")))
_secure_route("/api/knowledge/text", ["GET"], lambda r, b: knowledge.document_text(r.query_params.get("base", ""), r.query_params.get("file", "")))
def _vault_status(r, b):
    st = vault.status()
    return {**st, "locked_mcps": [] if st["unlocked"] else mcp_runtime.locked_mcps()}  # MCP qui ne démarrent pas tant que le coffre est verrouillé


def _require_unlocked_mcp(name: str) -> None:
    if name in mcp_runtime.locked_mcps() and not vault.status()["unlocked"]:
        raise VaultError("Ce MCP ne démarre pas : le coffre n'est pas déverrouillé (mot de passe ou jeton à lire dans le coffre).", 423)


_secure_route("/api/vault/status", ["GET"], _vault_status)
_secure_route("/api/vault/setup", ["POST"], lambda r, b: (vault.setup(b["password"]), mcp_catalog.invalidate())[0])
_secure_route("/api/vault/unlock", ["POST"], lambda r, b: (vault.unlock(b["password"]), network.apply(), mcp_catalog.invalidate())[0])
_secure_route("/api/vault/lock", ["POST"], lambda r, b: (vault.lock(), network.apply(), mcp_catalog.invalidate())[0])
_secure_route("/api/vault/entries", ["GET"], lambda r, b: vault.list())
_secure_route("/api/vault/entries/add", ["POST"], lambda r, b: vault.add(b))
_secure_route("/api/vault/entry", ["GET"], lambda r, b: vault.get(r.query_params.get("id", "")))
_secure_route("/api/vault/entry/update", ["PUT"], lambda r, b: vault.update(r.query_params.get("id", ""), b))
_secure_route("/api/vault/entry/remove", ["POST"], lambda r, b: vault.remove(r.query_params.get("id", "")))

# --- Prompt d'un Skill, modifiable depuis la tuile (seul le texte : outils et schéma restent ceux du dossier du skill) ---
def _prompt_info(name: str) -> dict:
    sk = parse_skill(name)  # SkillError si le skill n'existe pas
    return {"name": name, "prompt": sk["instructions"], "default": sk["default_instructions"],
            "custom": skill_prompts.get(name) is not None, "tools": sk["tools"], "max_steps": sk["max_steps"]}


def _prompt_save(name: str, prompt: str) -> dict:
    parse_skill(name)
    skill_prompts.save(name, prompt)
    return _prompt_info(name)


def _prompt_reset(name: str) -> dict:
    parse_skill(name)
    skill_prompts.reset(name)
    return _prompt_info(name)


_secure_route("/api/skills/prompt", ["GET"], lambda r, b: _prompt_info(r.query_params.get("name", "")))
_secure_route("/api/skills/prompt/save", ["PUT"], lambda r, b: _prompt_save(r.query_params.get("name", ""), b.get("prompt", "")))
_secure_route("/api/skills/prompt/reset", ["POST"], lambda r, b: _prompt_reset(r.query_params.get("name", "")))

# --- Client mail (IMAP/POP3 + SMTP) : mêmes garde-fous que le coffre (jeton), les mots de passe ne sortent jamais ---
_mq = lambda r, k: r.query_params.get(k, "")  # noqa: E731
_secure_route("/api/mail/accounts", ["GET"], lambda r, b: mailclient.list_accounts())
_secure_route("/api/mail/accounts/add", ["POST"], lambda r, b: mailclient.add_account(b))
_secure_route("/api/mail/accounts/update", ["PUT"], lambda r, b: mailclient.update_account(_mq(r, "id"), b))
_secure_route("/api/mail/accounts/remove", ["POST"], lambda r, b: mailclient.remove_account(_mq(r, "id")))
_secure_route("/api/mail/folders", ["GET"], lambda r, b: mailclient.folders(_mq(r, "account")))
_secure_route("/api/mail/messages", ["GET"], lambda r, b: mailclient.messages(
    _mq(r, "account"), _mq(r, "folder") or "INBOX", int(_mq(r, "offset") or 0), int(_mq(r, "limit") or 30), _mq(r, "q")))
_secure_route("/api/mail/message", ["GET"], lambda r, b: mailclient.get_message(_mq(r, "account"), _mq(r, "folder") or "INBOX", _mq(r, "uid")))
_secure_route("/api/mail/send", ["POST"], lambda r, b: mailclient.send(b["account"], b))
_secure_route("/api/mail/delete", ["POST"], lambda r, b: mailclient.delete(b["account"], b.get("folder") or "INBOX", b["uid"]))
_secure_route("/api/mail/flag", ["POST"], lambda r, b: mailclient.set_flag(b["account"], b.get("folder") or "INBOX", b["uid"], b["flag"], bool(b["on"])))
_secure_route("/api/mail/move", ["POST"], lambda r, b: mailclient.move(b["account"], b.get("folder") or "INBOX", b["uid"], b["to"]))
_secure_route("/api/mail/sync", ["POST"], lambda r, b: mailclient.sync(b["account"]))


# --- Demande en langage naturel sur un MCP (reformulation puis exécution), protégée par le jeton comme le coffre ---
def _async_handler(coro_fn):
    """Les handlers de _secure_route tournent dans un thread : on y relance une boucle pour les coroutines MCP."""
    return lambda r, b: asyncio.run(coro_fn(r, b))


def _mcp_add_error(fn):
    def h(r, b):
        try:
            return fn(r, b)
        except mcp_manager.McpAddError as e:
            raise SkillError(str(e))  # renvoyé en 502 {"error": ...} comme les autres erreurs métier
    return h


# --- Ajout d'un MCP : validation (essai réel), copie dans le projet, intégration à chaud ---
_secure_route("/api/mcps/info", ["GET"], lambda r, b: mcp_manager.info())
_secure_route("/api/mcps/validate", ["POST"], _mcp_add_error(_async_handler(lambda r, b: mcp_manager.validate(b))))
_secure_route("/api/mcps/add", ["POST"], _mcp_add_error(_async_handler(lambda r, b: mcp_manager.add(b))))
_secure_route("/api/mcps/remove", ["POST"], _mcp_add_error(lambda r, b: mcp_manager.remove(b.get("name", ""))))
_secure_route("/api/mcps/repair", ["POST"], lambda r, b: mcp_manager.repair())

_secure_route("/api/mcps/{name}/rewrite", ["POST"],
              _async_handler(lambda r, b: mcp_chat.rewrite(r.path_params["name"], b["request"])))
_secure_route("/api/chat", ["POST"],
              _async_handler(lambda r, b: (_require_unlocked_mcp(b["mcp"]) if b.get("mcp") else None, chat.reply(b.get("messages"), b.get("mcp") or None))[1]))
_secure_route("/api/mcps/{name}/run", ["POST"],
              _async_handler(lambda r, b: (_require_unlocked_mcp(r.path_params["name"]), mcp_chat.run(r.path_params["name"], b["request"], bool(b.get("allow_write")), max(1, min(int(b.get("limit", 10)), 200)), b.get("tile"), max(0, float(b.get("max_age", 0)))))[1]))


# --- Générateur de Skills : crée / supprime physiquement un dossier skills/<nom>/ (seuls les skills générés sont supprimables) ---
def _gen_error(fn):
    def h(r, b):
        try:
            return fn(r, b)
        except skill_generator.GenError as e:
            raise ValueError(str(e)) from e
    return h


_secure_route("/api/skills/generator/options", ["GET"], _gen_error(_async_handler(lambda r, b: skill_generator.options())))
_secure_route("/api/skills/generator/create", ["POST"], _gen_error(_async_handler(lambda r, b: skill_generator.create(b))))
_secure_route("/api/skills/delete", ["POST"], _gen_error(lambda r, b: skill_generator.delete(r.query_params.get("name", ""))))

# --- Réseau : proxy sortant (mode système / manuel / aucun ; détail dans network.py) ---
_secure_route("/api/network", ["GET"], lambda r, b: network.public())
_secure_route("/api/network/save", ["PUT"], lambda r, b: network.save(b))
_secure_route("/api/network/test", ["POST"], lambda r, b: network.test())
_secure_route("/api/network/electron", ["GET"], lambda r, b: network.electron_config())

# --- Moteur LLM (local ou API compatible OpenAI) : réglé depuis le menu LLM d'Electron ---
_secure_route("/api/llm", ["GET"], lambda r, b: llm_config.public())
def _llm_save(_r, b):
    res = llm_config.save(b)
    if b.get("local_model") in llm.MODELS and not llm.model_path().is_file():  # modèle choisi mais absent : téléchargement d'office
        llm.download(b["local_model"])
        res = llm_config.public()
    return res


_secure_route("/api/llm/save", ["PUT"], _llm_save)
_secure_route("/api/llm/local/download", ["POST"], lambda r, b: (llm.download(b.get("model", "")), llm_config.public())[1])
_secure_route("/api/llm/models", ["POST"], lambda r, b: llm_config.list_models(b.get("base_url", ""), b.get("api_key", ""), b.get("provider", "openai")))
def _activity(r, b):
    gpu_on = llm_config.load()["local_gpu"] and llm.gpu_supported()  # accélération Vulkan active : on remonte la charge du GPU
    return {**llm_activity.snapshot(), "active": llm_config.describe(), "gpu": {"on": True, "stats": gpu_stats.snapshot()} if gpu_on else None}


_secure_route("/api/llm/activity", ["GET"], _activity)
_secure_route("/api/llm/activity/clear", ["POST"], lambda r, b: (llm_activity.clear(), llm_activity.snapshot())[1])
_secure_route("/api/llm/test", ["POST"], lambda r, b: llm_config.test(b.get("base_url", ""), b.get("api_key", ""), b.get("model", ""), b.get("provider", "openai")))


# --- Identifiants des MCP (Jira, Confluence) : saisis dans l'interface, jeton masqué, exploité par le MCP ---
_secure_route("/api/mcps/{name}/credentials", ["GET"],
              lambda r, b: mcp_credentials.public(r.path_params["name"], r.query_params.get("tile")) if r.path_params["name"] in mcp_credentials.SUPPORTED
              else {"name": r.path_params["name"], "supported": False})
_secure_route("/api/mcps/{name}/credentials/save", ["PUT"],
              lambda r, b: mcp_credentials.save(r.path_params["name"], b.get("values", {}), b.get("tile"), b.get("scope", "shared")))
_secure_route("/api/mcps/{name}/credentials/test", ["POST"],
              _async_handler(lambda r, b: mcp_credentials.test_connection(r.path_params["name"], b.get("tile"))))
_secure_route("/api/mcps/credentials/reset", ["POST"], lambda r, b: (mcp_credentials.reset(b.get("tile", "")), mcp_chat.cache_drop(b.get("tile", ""))) and None)


# --- Agenda Outlook (tuile calendrier) : appel direct du MCP, protégé par le jeton ---
_secure_route("/api/outlook/calendar", ["GET"], _async_handler(lambda r, b: outlook_calendar.events(
    r.query_params.get("period", "day"), r.query_params.get("start") or None, r.query_params.get("end") or None,
    r.query_params.get("force") == "1")))


# --- Santé de l'application (tuile « Santé ») : état, orphelins, nettoyage ---
_secure_route("/api/health", ["GET"], lambda r, b: health.snapshot())
_secure_route("/api/health/cleanup", ["POST"], lambda r, b: health.cleanup())


# --- Météo (tuile météo) : appel direct du MCP météo (Open-Meteo, sans clé) ---
_secure_route("/api/weather/search", ["GET"], _async_handler(lambda r, b: weather.search(r.query_params.get("q", ""))))
_secure_route("/api/weather", ["GET"], _async_handler(lambda r, b: weather.weather(
    float(r.query_params["lat"]), float(r.query_params["lon"]), r.query_params.get("unit", "celsius"), r.query_params.get("force") == "1")))


@mcp.custom_route("/api/skills", methods=["GET"])
async def api_skills(request: Request) -> JSONResponse:
    return _cors(JSONResponse(list_skills()))


@mcp.custom_route("/api/skills/{name}/detail", methods=["GET"])
async def api_skill_detail(request: Request) -> JSONResponse:
    """Détail d'un élément (clic) : `?id=` = id renvoyé par le skill, via le `detail_tool` du skill."""
    item_id = request.query_params.get("id", "")
    if not item_id:
        return _cors(JSONResponse({"error": "paramètre id manquant"}, status_code=400))
    try:
        return _cors(JSONResponse(await get_detail(request.path_params["name"], item_id)))
    except SkillError as e:
        return _cors(JSONResponse({"error": str(e)}, status_code=502))


def _has_detail(name: str) -> bool:
    """Le skill a-t-il un detail_tool ? Sinon la tuile ouvre le détail à partir de l'élément lui-même."""
    try:
        return bool(parse_skill(name)["detail_tool"])
    except SkillError:
        return False


@mcp.custom_route("/api/skills/{name}/run", methods=["GET"])
async def api_run_skill(request: Request) -> JSONResponse:
    """Exécute un Skill via le LLM actif (runner.py) et les outils MCP de sa liste blanche.

    `?max_age=<secondes>` : un résultat en cache (par skill et par moteur LLM) plus récent est renvoyé sans relancer le LLM.
    """
    name = request.path_params["name"]
    try:
        max_age = max(0.0, float(request.query_params.get("max_age", 0)))
    except ValueError:
        max_age = 0.0
    key = mcp_chat._cache_key("skill", f"{name}#{skill_prompts.digest(name)}", llm_config.describe(), False, 0)  # prompt modifié = autre clé
    if max_age > 0:
        hit = mcp_chat._cache_load().get(key)
        if hit and time.time() - hit["at"] < max_age:
            return _cors(JSONResponse({**hit["result"], "cached": True, "ran_at": hit["at"], "has_detail": _has_detail(name)}))
    try:
        result = await run_skill(name)
    except SkillError as e:
        return _cors(JSONResponse({"error": str(e)}, status_code=502))
    result = {**result, "ran_at": time.time(), "cached": False}
    mcp_chat._cache_put(key, result)
    return _cors(JSONResponse({**result, "has_detail": _has_detail(name)}))


@mcp.custom_route("/api/skills/mail-prioritizer/run-heuristic", methods=["GET"])
async def api_run_mail_heuristic(request: Request) -> JSONResponse:
    """Repli sans LLM : heuristique par mots-clés sur MAIL_PROVIDER."""
    script = SKILLS_DIR / "mail-prioritizer" / "scripts" / "prioritize.py"
    spec = importlib.util.spec_from_file_location("prioritize", script)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    try:
        mails = await asyncio.to_thread(fetch_mails, 20)
    except Exception as e:
        return _cors(JSONResponse({"error": str(e)}, status_code=502))
    return _cors(JSONResponse(mod.prioritize(mails)))


if __name__ == "__main__":
    import sys

    if "--http" in sys.argv:
        health.watch_parent()  # lancée par Electron : s'arrête seule si Electron disparaît (pas d'orphelin)
        mcp.settings.host, mcp.settings.port = "127.0.0.1", 8000
        import llm
        import threading
        threading.Thread(target=llm.verify_models, daemon=True, name="verify-models").start()  # MD5 du modèle LLM local
        mcp.run(transport="streamable-http")
    else:
        mcp.run()
