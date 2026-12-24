"""Moteur LLM actif : local embarqué (défaut) ou API compatible OpenAI (OpenAI, Ollama, LM Studio, vLLM...).

Réglé depuis l'interface (menu LLM) et sauvegardé dans `data/llm.json` (droits 600, exclu de git) pour les réglages non
sensibles. Les clés d'API (`llm:<moteur>`) et les URL des API (`llm:url:…`) ne vivent que dans le coffre ; coffre verrouillé =
pas d'URL = LLM local. La clé API n'est JAMAIS renvoyée au front (seulement `key_set`). Les variables d'environnement LLM_BASE_URL / LLM_MODEL / LLM_API_KEY,
si définies, restent prioritaires (compatibilité avec l'ancien réglage).
"""
import json
import os
import re
import sys
import time
from pathlib import Path

import httpx

FILE = Path(__file__).parent / "data" / "llm.json"
NOT_CHAT = re.compile(r"embed|rerank|vision|(^|[-/_])vl([-_]|$)", re.I)
PROVIDERS = ("local", "openai")


LOCAL_MAX_TOOLS = 8
DOWN_FOR = 60  # secondes pendant lesquelles un LLM distant en échec est évité
status = {"down_until": 0.0, "reason": "", "last": "", "last_reason": None, "at": 0.0}  # état partagé (dernier moteur utilisé)


def remote_down() -> bool:
    return time.time() < status["down_until"]


def mark_down(reason: str) -> None:
    status.update(down_until=time.time() + DOWN_FOR, reason=reason)


def used(kind: str, reason: str | None) -> None:
    """kind : local | remote | fallback (distant en échec -> local de secours)."""
    status.update(last=kind, last_reason=reason, at=time.time())
    if kind == "remote":
        status["down_until"] = 0.0


def last_engine() -> dict:
    return {"kind": status["last"], "reason": status["last_reason"]}


class LlmConfigError(Exception):
    pass


def load() -> dict:
    """Réglage enregistré. Les clés sont mémorisées PAR moteur (`api_keys`) : changer de moteur ne les écrase pas."""
    try:
        d = json.loads(FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        d = {}
    prov = d.get("provider", "local") if d.get("provider") in PROVIDERS else "local"
    keys = dict(d.get("api_keys") or {})
    if d.get("api_key") and prov != "local":  # ancien format : une seule clé
        keys.setdefault(prov, d["api_key"])
    import mcp_runtime
    from vault import vault
    if vault.is_unlocked():  # les clés d'API ne vivent que dans le coffre
        for p in ("openai",):
            if mcp_runtime.has(f"llm:{p}"):
                keys[p] = vault.secret_get(f"llm:{p}") or keys.get(p, "")
    saved = {k: dict(v) for k, v in (d.get("saved") or {}).items() if k in ("openai",) and isinstance(v, dict)}
    if d.get("model") and d.get("base_url"):  # ancien format : dernier moteur distant mémorisé dans base_url/model
        saved.setdefault("openai", {"base_url": d["base_url"], "model": d["model"]})
    c = {"provider": prov, "base_url": d.get("base_url", ""), "model": d.get("model", ""), "saved": saved,
            "drafts": {k: dict(v) for k, v in (d.get("drafts") or {}).items() if isinstance(v, dict)}, "api_keys": keys,
            "local_fallback": bool(d.get("local_fallback", False)),
            "local_model": d.get("local_model") if d.get("local_model") in ("3b", "1.5b") else "3b",  # modèle du LLM embarqué
            "local_gpu": bool(d.get("local_gpu", False)),
            "local_threads": _clamp_threads(d.get("local_threads", 0)),  # 0 = auto
            "refresh_default": _clamp_refresh(d.get("refresh_default", 30))}  # accélération GPU (Vulkan) du LLM embarqué  # LLM local de secours si le distant tombe : désactivé par défaut (économie de RAM/CPU)
    if vault.is_unlocked():  # les URL des API ne vivent que dans le coffre
        for sid, cont, key in _url_slots(c):
            if mcp_runtime.has(sid):
                cont[key] = vault.secret_get(sid) or cont.get(key, "")
    return c


def _url_slots(c: dict):
    """(clé du coffre, dictionnaire, champ) de chaque URL d'API du réglage."""
    yield "llm:url:active", c, "base_url"
    for p, v in c["saved"].items():
        yield f"llm:url:saved:{p}", v, "base_url"
    for p, v in c["drafts"].items():
        yield f"llm:url:draft:{p}", v, "base_url"


CPUS = os.cpu_count() or 4
AUTO_THREADS = max(1, CPUS - 2)  # auto : laisse 2 coeurs à l'interface et aux outils MCP
REFRESH_MAX = 1440


def _clamp_threads(v) -> int:
    """0 = auto ; sinon borné entre 1 et le nombre de coeurs (au-delà, llama.cpp ralentit en se disputant les coeurs)."""
    try:
        n = int(v)
    except (TypeError, ValueError):
        return 0
    return 0 if n <= 0 else min(n, CPUS)


def _clamp_refresh(v) -> int:
    try:
        return max(0, min(REFRESH_MAX, int(v)))
    except (TypeError, ValueError):
        return 30


def threads() -> int:
    """Threads du LLM local : LLM_THREADS (env) > réglage de l'interface > auto."""
    env = os.environ.get("LLM_THREADS")
    if env and env.isdigit() and int(env) > 0:
        return min(int(env), CPUS)
    return load()["local_threads"] or AUTO_THREADS


def _key_for(c: dict, prov: str) -> str:
    return c["api_keys"].get(prov) or ""


def public() -> dict:
    c = load()
    env = bool(os.environ.get("LLM_BASE_URL"))
    keys = {p: bool(_key_for(c, p)) for p in ("openai",)}
    import mcp_runtime
    keys = {p: keys[p] or mcp_runtime.has(f"llm:{p}") for p in keys}  # coffre verrouillé : on sait seulement qu'elle existe
    hints = {p: "…" + c["api_keys"][p][-4:] for p in ("openai",) if c["api_keys"].get(p)}
    return {"provider": c["provider"], "base_url": c["base_url"], "model": c["model"], "drafts": c["drafts"], "saved": c["saved"],
            "keys_set": keys, "key_hints": hints, "key_set": keys.get(c["provider"], False),
            "env_override": env, "local_fallback": c["local_fallback"], "active": describe(),
            "refresh_default": c["refresh_default"],
            "local": local_public(c),
            "fallback": status["last_reason"] if status["last"] == "fallback" and time.time() - status["at"] < 600 else None,
            # raison si le LLM distant est en échec (évité pendant DOWN_FOR s) sans que le LLM local de secours ait pris le relais
            "down": (status["reason"] or "LLM distant injoignable") if c["provider"] != "local" and remote_down() and not (status["last"] == "fallback" and time.time() - status["at"] < 600) else None}


def local_public(c: dict | None = None) -> dict:
    """État du LLM embarqué pour le panneau : modèles disponibles, téléchargement en cours, accélération GPU."""
    import llm
    c = c or load()
    supported = llm.gpu_supported()
    return {"model": c["local_model"], "models": llm.models_info(), "download": dict(llm.download_state),
            "threads": {"value": c["local_threads"], "effective": threads(), "auto": AUTO_THREADS, "max": CPUS,
                        "env": bool(os.environ.get("LLM_THREADS"))},
            "gpu": {"available": sys.platform != "win32", "wanted": c["local_gpu"] and sys.platform != "win32", "supported": supported,
                    "active": c["local_gpu"] and supported, "needs_restart": c["local_gpu"] and not supported and sys.platform != "win32"}}


def _write(c: dict) -> None:
    import mcp_runtime
    from vault import vault
    c = json.loads(json.dumps(c))  # copie profonde : l'appelant garde ses URL
    try:
        disk = json.loads(FILE.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError):
        disk = {}
    if vault.is_unlocked():
        live = set()
        for sid, cont, key in _url_slots(c):
            if cont.get(key):
                mcp_runtime.put(sid, cont[key])
                cont[key] = ""
            live.add(sid)
        for sid in mcp_runtime.ids("llm:url:"):  # URL d'un brouillon / moteur disparu
            if sid not in live:
                mcp_runtime.delete(sid)
        for p, k in (c.get("api_keys") or {}).items():
            if k:
                mcp_runtime.put(f"llm:{p}", k)
        c["api_keys"] = {}
    else:
        old = {"api_keys": disk.get("api_keys") or {}, "urls": {sid: cont.get(key, "") for sid, cont, key in _url_slots(
            {"base_url": disk.get("base_url", ""), "saved": disk.get("saved") or {}, "drafts": disk.get("drafts") or {}})}}
        new = {"api_keys": c.get("api_keys") or {}, "urls": {sid: cont.get(key, "") for sid, cont, key in _url_slots(c)}}
        if any(new["urls"].values()) and new["urls"] != old["urls"] or new["api_keys"] != old["api_keys"]:
            raise LlmConfigError("coffre verrouillé : déverrouille-le pour enregistrer une clé ou une URL d'API")
    c.pop("api_key", None)
    FILE.parent.mkdir(exist_ok=True)
    tmp = FILE.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(json.dumps(c, ensure_ascii=False, indent=2))
    tmp.replace(FILE)
    os.chmod(FILE, 0o600)


def save(update: dict) -> dict:
    """Enregistre le réglage. Une clé ou une URL saisies sans modèle sont gardées en brouillon (rien n'est perdu) ;
    le moteur n'est basculé que lorsque l'URL, la clé et le modèle sont connus."""
    c = load()
    if "refresh_default" in update:
        c["refresh_default"] = _clamp_refresh(update["refresh_default"])
    if "local_threads" in update:
        c["local_threads"] = _clamp_threads(update["local_threads"])
    LOCAL_KEYS = {"local_fallback", "local_model", "local_gpu", "local_threads", "refresh_default"}
    if LOCAL_KEYS & set(update):
        if "local_fallback" in update:
            c["local_fallback"] = bool(update["local_fallback"])
        if update.get("local_model") in ("3b", "1.5b"):
            c["local_model"] = update["local_model"]
        if "local_gpu" in update:
            c["local_gpu"] = bool(update["local_gpu"])
        if set(update) <= LOCAL_KEYS:  # réglages du LLM local seuls : le moteur actif ne change pas
            _write(c)
            return public()
    prov = update.get("provider", c["provider"])
    if prov not in PROVIDERS:
        raise LlmConfigError(f"moteur inconnu : {prov}")
    if prov == "local":
        c["provider"] = "local"
        _write(c)
        return public()
    if update.get("api_key"):  # vide = on garde la clé déjà enregistrée
        c["api_keys"][prov] = str(update["api_key"]).strip()
    if update.get("clear_key"):
        c["api_keys"].pop(prov, None)
        import mcp_runtime
        mcp_runtime.delete(f"llm:{prov}")
    url = str(update.get("base_url", "") or "").strip() or (c["base_url"] if c["provider"] == prov else "") or c["drafts"].get(prov, {}).get("base_url", "")
    model = str(update.get("model", "") or "").strip() or (c["model"] if c["provider"] == prov else "")
    if not re.match(r"^https?://", url):
        raise LlmConfigError("URL de l'API invalide (http:// ou https://)")
    if not model:  # brouillon : URL + clé enregistrées, moteur actuel inchangé
        c["drafts"][prov] = {"base_url": url}
        _write(c)
        return public()
    c.update(provider=prov, base_url=url, model=model)
    c["saved"][prov] = {"base_url": url, "model": model}  # permet de réactiver ce moteur d'un clic depuis le menu
    c["drafts"].pop(prov, None)
    _write(c)
    return public()


def api_root(base: str) -> str:
    """URL racine de l'API : on ajoute /v1 si l'URL n'en porte pas (https://llm.example.com -> .../v1)."""
    base = base.rstrip("/")
    return base if re.search(r"/v\d+$", base) else base + "/v1"


def active() -> dict | None:
    """Réglage distant effectif {base, model, key} ou None = LLM local embarqué."""
    if os.environ.get("LLM_BASE_URL"):
        return {"base": os.environ["LLM_BASE_URL"].rstrip("/"), "model": os.environ.get("LLM_MODEL", ""),
                "key": os.environ.get("LLM_API_KEY", "")}
    c = load()
    if c["provider"] == "local" or not c["base_url"]:
        return None
    return {"base": api_root(c["base_url"]), "model": c["model"], "key": _key_for(c, c["provider"])}


def local_allowed() -> bool:
    """Le LLM local embarqué peut-il tourner ? Oui s'il est le moteur choisi, ou s'il sert de secours (option du menu LLM)."""
    return active() is None or load()["local_fallback"]


def is_remote() -> bool:
    return active() is not None


def describe() -> str:
    a = active()
    if not a:
        import llm
        return f"LLM local embarqué ({llm.label()}{', GPU' if load()['local_gpu'] and llm.gpu_supported() else ''})"
    return f"{load()['provider'] if not os.environ.get('LLM_BASE_URL') else 'env'} · {a['model'] or '?'} · {a['base']}"


def tool_chars() -> int:
    """Taille max d'un résultat d'outil rendu au modèle : un grand modèle distant supporte bien plus qu'un 3B local."""
    return 12000 if is_remote() else 3000


def max_tools() -> int:
    return 20 if is_remote() else 8


def list_models(base_url: str, api_key: str, provider: str) -> list[dict]:
    """Modèles de chat d'une API compatible OpenAI (GET /models), plus grande fenêtre d'abord."""
    if not re.match(r"^https?://", base_url or ""):
        raise LlmConfigError("URL de l'API invalide")
    key = api_key or _key_for(load(), provider)
    headers = {"Authorization": f"Bearer {key}"} if key else {}
    try:
        r = httpx.get(f"{api_root(base_url)}/models", headers=headers, timeout=20)
        r.raise_for_status()
        data = r.json()["data"]
    except (httpx.HTTPError, KeyError, ValueError) as e:
        raise LlmConfigError(f"liste des modèles indisponible : {e}") from e
    models = [{"id": m["id"], "context": m.get("max_model_len") or m.get("context_length") or 0} for m in data if not NOT_CHAT.search(m["id"])]
    return sorted(models, key=lambda m: (-m["context"], m["id"]))


def test(base_url: str, api_key: str, model: str, provider: str) -> dict:
    """Appel minimal pour vérifier URL, clé et modèle ; renvoie la latence."""
    key = api_key or _key_for(load(), provider)
    headers = {"Authorization": f"Bearer {key}"} if key else {}
    t = time.time()
    try:
        r = httpx.post(f"{api_root(base_url)}/chat/completions", headers=headers, timeout=60, json={
            "model": model, "messages": [{"role": "user", "content": "Réponds uniquement par : OK"}], "max_tokens": 8, "temperature": 0})
        r.raise_for_status()
        text = r.json()["choices"][0]["message"].get("content") or ""
    except httpx.HTTPStatusError as e:
        raise LlmConfigError(f"HTTP {e.response.status_code} : {e.response.text[:200]}") from e
    except (httpx.HTTPError, KeyError, ValueError) as e:
        raise LlmConfigError(f"échec de l'appel : {e}") from e
    return {"ok": True, "latency_ms": int((time.time() - t) * 1000), "reply": text.strip()[:80]}
