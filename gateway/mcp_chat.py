"""Demande en langage naturel sur un MCP : reformulation fidèle (sans fautes) puis exécution par le LLM local.

Deux étapes, l'utilisateur valide entre les deux :
1. `rewrite` : le LLM corrige et reformule la demande (aucun outil appelé, aucune donnée lue).
2. `run`     : le LLM appelle les outils DE CE MCP uniquement (liste blanche), puis répond en respectant la demande.

Sécurité : par défaut seuls les outils de lecture sont proposés (et imposés à l'appel). Les outils qui modifient
(créer, déplacer, supprimer, exécuter une commande...) exigent `allow_write` explicite, décidé par l'utilisateur.
Indices propres à un MCP : `mcp_hints/<mcp>.md`, ajoutés au prompt (aucun code à changer).
"""
import asyncio
import hashlib
import json
import os
import re
import shutil
import time
import unicodedata
from pathlib import Path

import injection_guard
import llm
import llm_activity
import llm_config
from mcp import ClientSession
from mcp.client.stdio import stdio_client

import mcp_credentials
from mcp_paths import one4all_params
from runner import Aliases, SkillError, _chat, _unwrap

HINTS_DIR = Path(__file__).parent / "mcp_hints"
MAX_TOOL_CHARS = 3000
MAX_STEPS = 6
READ_WORDS = {"get", "list", "search", "find", "check", "test", "read", "parse", "grep", "info", "context"}


# --- Cache des résultats par tuile : évite de relancer le LLM (distant) à chaque démarrage ou rafraîchissement ---
CACHE_MAX = 100


def _cache_file() -> Path | None:
    """Les résultats contiennent des données métier (noms, adresses, tickets) : cache en mémoire (dossier d'exécution du
    coffre déverrouillé, effacé au verrouillage), jamais dans le projet. Coffre verrouillé = pas de cache."""
    import mcp_runtime
    from vault import vault
    return mcp_runtime.rt_dir() / "mcp_cache.json" if vault.is_unlocked() else None


def _cache_load() -> dict:
    f = _cache_file()
    try:
        return json.loads(f.read_text(encoding="utf-8")) if f else {}
    except (OSError, json.JSONDecodeError):
        return {}


def _cache_key(tile: str, mcp: str, request: str, allow_write: bool, limit: int) -> str:
    return tile + ":" + hashlib.sha256(f"{mcp}|{request}|{allow_write}|{limit}".encode()).hexdigest()[:16]


def _cache_store(cache: dict) -> None:
    f = _cache_file()
    if not f:
        return
    tmp = f.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w", encoding="utf-8") as out:
        out.write(json.dumps(cache, ensure_ascii=False))
    tmp.replace(f)


def _cache_put(key: str, result: dict) -> None:
    cache = _cache_load()
    cache[key] = {"at": result.get("ran_at", time.time()), "result": result}
    for k in sorted(cache, key=lambda k: cache[k]["at"])[:-CACHE_MAX]:
        del cache[k]
    _cache_store(cache)


def cache_drop(tile: str) -> None:
    """Tuile fermée : ses résultats en cache sont supprimés."""
    cache = _cache_load()
    kept = {k: v for k, v in cache.items() if not k.startswith(tile + ":")}
    if len(kept) != len(cache):
        _cache_store(kept)


def is_read_only(tool_name: str) -> bool:
    """Outil de lecture si son nom contient un verbe de lecture ; tout le reste est considéré comme modifiant."""
    return bool(READ_WORDS & set(re.split(r"[_\-]", tool_name.lower())))


def _error_of(out) -> str | None:
    """Message d'erreur d'un résultat d'outil : clé « error » directe ou JSON imbriqué dans « result »."""
    if isinstance(out, dict):
        if out.get("error"):
            return str(out["error"])
        res = out.get("result") or []
        for r in ([res] if isinstance(res, str) else res):
            try:
                inner = json.loads(r) if isinstance(r, str) else r
            except json.JSONDecodeError:
                continue
            if isinstance(inner, dict) and inner.get("error"):
                return str(inner["error"])
    return None


TITLE_KEYS = ("summary", "subject", "title", "name", "key", "id")
SUB_KEYS = ("priority", "status", "assignee", "from", "sender", "date", "received", "updated", "type", "folder")
MAX_ITEMS = 200


def _flat(d: dict, prefix: str = "", depth: int = 0) -> dict:
    """Aplatit un objet (profondeur 2) en champs texte « a.b » ; les valeurs {name|displayName|value} deviennent du texte."""
    out = {}
    for k, v in d.items():
        key = f"{prefix}{k}"
        if isinstance(v, dict):
            label = v.get("name") or v.get("displayName") or v.get("value") or v.get("emailAddress")
            if label and not isinstance(label, (dict, list)):
                out[key] = str(label)
            elif depth < 1:
                out.update(_flat(v, key + ".", depth + 1))
        elif isinstance(v, list):
            if v and all(not isinstance(x, (dict, list)) for x in v):
                out[key] = ", ".join(map(str, v))
        elif v not in (None, ""):
            out[key] = str(v)
    return out


def _find_list(o):
    """Première liste d'objets rencontrée dans un résultat d'outil (en dépliant le JSON imbriqué dans « result »)."""
    if isinstance(o, list):
        if o and all(isinstance(x, dict) for x in o):
            return o
        for x in o:
            if (r := _find_list(x)) is not None:
                return r
    elif isinstance(o, dict):
        for v in o.values():
            if (r := _find_list(v)) is not None:
                return r
    elif isinstance(o, str) and o[:1] in "[{":
        try:
            return _find_list(json.loads(o))
        except json.JSONDecodeError:
            return None
    return None


def extract_items(raw) -> list[dict]:
    """Liste affichable déduite du résultat BRUT d'un outil (ordre conservé) : titre, sous-titre, champs pour le détail."""
    rows = _find_list(raw) or []
    items = []
    for row in rows[:MAX_ITEMS]:
        f = _flat(row)
        by_last = {}
        for k, v in f.items():
            by_last.setdefault(k.split(".")[-1].lower(), v)
        title_parts = [by_last["key"], by_last["summary"]] if "key" in by_last and "summary" in by_last else \
                      [by_last[k] for k in TITLE_KEYS if k in by_last][:1]
        sub = [f"{k} : {by_last[k]}" for k in SUB_KEYS if k in by_last]
        items.append({"title": " – ".join(title_parts) or "(sans titre)", "subtitle": " · ".join(sub), "fields": f})
    return items


MAX_TOOLS = 8  # un petit modèle se perd au-delà : on ne lui montre que les outils pertinents


def _words(text: str) -> set[str]:
    t = unicodedata.normalize("NFD", text.lower())
    t = "".join(c for c in t if unicodedata.category(c) != "Mn")
    return {w[:5] for w in re.findall(r"[a-z0-9]{3,}", t)}  # préfixe de 5 lettres : liste/lister, page/pages...


def _pinned(hint: str) -> list[str]:
    """Ligne « outils : a, b, c » d'un fichier d'indices = outils toujours proposés."""
    m = re.search(r"^outils\s*:\s*(.+)$", hint, re.M | re.I)
    return [x.strip() for x in m.group(1).split(",")] if m else []


def select_tools(tools: list, request: str, hint: str) -> list:
    """Garde au plus MAX_TOOLS outils : ceux de l'indice, puis les plus proches de la demande (lecture favorisée)."""
    if len(tools) <= llm_config.max_tools():
        return tools
    pins = [t for t in tools if t.name in _pinned(hint)]
    q = _words(request)

    def score(t):
        return len(q & _words(t.name.replace("_", " ") + " " + (t.description or "").splitlines()[0])) * 2 + (1 if is_read_only(t.name) else 0)

    rest = sorted((t for t in tools if t not in pins), key=score, reverse=True)
    return (pins + rest)[:llm_config.max_tools()]


def _hint(mcp: str) -> str:
    f = HINTS_DIR / f"{mcp}.md"
    return f.read_text(encoding="utf-8").strip() if f.is_file() and f.resolve().parent == HINTS_DIR.resolve() else ""


def _check_llm() -> None:
    if not llm_config.is_remote() and not llm.model_path().is_file():
        raise SkillError(f"Modèle absent : {llm.model_path()} (lancer `python download_model.py`)")


ALL = "*"  # chat : tous les MCP accessibles (ceux que le coffre verrouillé bloque ne sont pas montés)
IMG_RE = re.compile(r"data:image/(?:png|jpeg|gif|webp);base64,[A-Za-z0-9+/=]{16,}")
MAX_IMAGES, MAX_IMAGE_CHARS = 4, 2_000_000


async def _tools_of(session: ClientSession, mcp: str):
    import mcp_catalog
    bad = tuple(n + "_" for n in mcp_catalog.unavailable())  # MCP rouges (coffre verrouillé, programme absent) : jamais proposés au modèle
    if mcp != ALL and mcp in mcp_catalog.unavailable():
        raise SkillError(f"MCP indisponible : {mcp} ({mcp_catalog.unavailable()[mcp]})")
    tools = [t for t in (await session.list_tools()).tools
             if (mcp == ALL and not t.name.startswith(bad)) or (mcp != ALL and t.name.startswith(mcp + "_"))]
    if not tools:
        raise SkillError(f"MCP inactif ou inconnu : {mcp}")
    return tools


async def rewrite(mcp: str, request: str) -> dict:
    llm_activity.origin.set(f"reformulation : {mcp}")
    return await _unwrap(_rewrite(mcp, request))


async def _rewrite(mcp: str, request: str) -> dict:
    request = request.strip()
    if not request:
        raise SkillError("demande vide")
    _check_llm()
    async with stdio_client(one4all_params(), errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            tools = await _tools_of(session, mcp)
    caps = "\n".join(f"- {t.name} : {(t.description or '').splitlines()[0][:120]}" for t in tools)
    system = (
        "Tu reformules la demande d'un utilisateur en français correct, sans fautes d'orthographe, de grammaire ni de "
        "frappe, sous forme d'une instruction claire et complète.\n"
        "Règles : garde EXACTEMENT le sens ; n'ajoute aucun fait, filtre ou critère absent de la demande ; garde tels quels "
        "les noms propres, codes et identifiants (ex. ABC-123) ; \"moi\" reste \"moi\" ; une seule phrase ; "
        "réponds UNIQUEMENT par la demande reformulée, sans guillemets ni commentaire.\n"
        f"La demande concerne le service « {mcp} », qui offre ces fonctions (pour le vocabulaire seulement) :\n{caps}\n\n"
        "Exemples :\n"
        "Demande : classe moi les element affecte et ouvert par priorite\n"
        "Reformulation : Classe-moi les éléments qui me sont affectés et qui sont ouverts, par priorité.\n"
        "Demande : mes mail non lu dau jourdhui\n"
        "Reformulation : Affiche mes mails non lus d'aujourd'hui."
    )
    msg = await asyncio.to_thread(_chat, [{"role": "system", "content": system},
                                          {"role": "user", "content": f"Demande : {request}\nReformulation :"}], [])
    text = (msg.get("content") or "").strip().strip('"«» ').removeprefix("Reformulation :").strip()
    if not text:
        raise SkillError("reformulation vide")
    return {"original": request, "rewritten": text}


async def run(mcp: str, request: str, allow_write: bool = False, limit: int = 10, tile: str | None = None,
              max_age: float = 0) -> dict:
    """`tile` : identifiant de la tuile ; si elle a ses propres identifiants (jeton), le MCP les utilise pour cette exécution.
    `max_age` (secondes) : un résultat en cache de cette tuile plus récent est renvoyé sans appeler le LLM (0 = forcer)."""
    llm_activity.origin.set(f"mcp : {mcp}")
    key = _cache_key(tile, mcp, request, allow_write, limit) if tile else None
    if key and max_age > 0 and not allow_write:
        hit = _cache_load().get(key)
        if hit and time.time() - hit["at"] < max_age:
            return {**hit["result"], "cached": True, "ran_at": hit["at"]}
    env, tmp = ({}, None) if mcp == ALL else mcp_credentials.materialize(mcp, tile)
    try:
        result = await _unwrap(_run(mcp, request, allow_write, limit, env or None))
    finally:
        if tmp:
            shutil.rmtree(tmp, ignore_errors=True)  # la config temporaire (jeton) ne survit pas à l'exécution
    result["ran_at"], result["cached"] = time.time(), False
    if key and not allow_write and not result["answer"].startswith("L'action a échoué"):
        _cache_put(key, result)
    return result


async def _run(mcp: str, request: str, allow_write: bool, limit: int, env: dict | None = None) -> dict:
    request = request.strip()
    if not request:
        raise SkillError("demande vide")
    _check_llm()
    system = (
        (f"Tu exécutes la demande de l'utilisateur en appelant les outils du service « {mcp} ».\n" if mcp != ALL else
         "Tu exécutes la demande de l'utilisateur en appelant les outils des services disponibles (choisis ceux qui correspondent).\n") +
        "Règles : appelle les outils nécessaires, ne devine ni n'invente jamais de données ; "
        "quand tu as les données, réponds en français, de façon concise et lisible, en respectant exactement "
        "la demande (filtres, tri, ordre) ; n'indique que des informations renvoyées par les outils ; "
        "si rien ne correspond, dis-le. "
        f"Si un outil accepte une limite de résultats (maxResults, limit...), utilise {limit}."
    )
    hint = _hint(mcp)
    if hint:
        system += "\n\nIndices pour ce service :\n" + hint
    system += injection_guard.SYSTEM_RULE
    messages = [{"role": "system", "content": system}, {"role": "user", "content": request}]
    steps, aliases, used, items, nudges, images = [], Aliases(), False, [], 0, []
    raw_rows: list = []  # JSON brut (lignes d'origine, non aplaties ni tronquées en texte) de la dernière liste valide

    async with stdio_client(one4all_params(env), errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            mcp_tools = [t for t in await _tools_of(session, mcp) if allow_write or is_read_only(t.name)]
            mcp_tools = select_tools(mcp_tools, request, hint)
            if not mcp_tools:
                raise SkillError("aucun outil de lecture dans ce MCP : autorise les modifications pour continuer")
            allowed = {t.name for t in mcp_tools}
            tools = [{"type": "function", "function": {"name": t.name, "description": (t.description or "").strip().splitlines()[0][:200] if t.description else "",
                                                         "parameters": t.inputSchema}} for t in mcp_tools]
            for _ in range(MAX_STEPS + 1):
                msg = await asyncio.to_thread(_chat, messages, tools)
                calls = msg.get("tool_calls") or []
                messages.append({k: v for k, v in msg.items() if v is not None})
                if not calls and not used and nudges < 2:
                    # Le modèle a répondu sans appeler d'outil : on l'y oblige (2 relances max) avant de rejeter.
                    nudges += 1
                    messages.append({"role": "user", "content": "Tu dois d'abord appeler un des outils pour obtenir les données. "
                                     "Réponds uniquement avec l'appel d'outil :\n<tool_call>\n{\"name\": <nom>, \"arguments\": <objet JSON>}\n</tool_call>"})
                    continue
                if not calls:
                    break
                for c in calls:
                    fn = c["function"]["name"]
                    args = c["function"]["arguments"]
                    args = json.loads(args) if isinstance(args, str) else (args or {})
                    args = {k: v for k, v in args.items() if v is not None}  # les petits modèles émettent des null inutiles
                    if fn not in allowed:  # garde-fou : jamais d'outil hors liste (autre MCP, outil modifiant non autorisé)
                        out = {"error": f"outil non autorisé : {fn}"}
                    else:
                        used = True
                        res = await session.call_tool(fn, aliases.show(args))
                        raw = res.structuredContent or {"result": [getattr(b, "text", "") for b in res.content]}
                        out, n = injection_guard.sanitize(aliases.hide(raw))
                        injection_guard.note(fn, n)
                        for im in IMG_RE.findall(json.dumps(raw, ensure_ascii=False)):
                            if len(images) < MAX_IMAGES and len(im) <= MAX_IMAGE_CHARS and im not in images:
                                images.append(im)
                        if not _error_of(raw) and (found := extract_items(raw)):
                            items = found  # la dernière liste valide fait foi
                            raw_rows = (_find_list(raw) or [])[:MAX_ITEMS]
                    text = json.dumps(out, ensure_ascii=False)
                    steps.append({"error": _error_of(out), "tool": fn, "args": json.dumps(aliases.show(args), ensure_ascii=False, indent=2),
                                  "result": json.dumps(aliases.show(out), ensure_ascii=False, indent=2)[:6000]})
                    messages.append({"role": "tool", "tool_call_id": c["id"], "content": text[:llm_config.tool_chars()]})
            else:
                raise SkillError(f"trop d'étapes ({MAX_STEPS}) sans réponse finale : reformule une demande plus précise")
    if not used:  # anti-hallucination : pas de réponse sans lecture réelle
        raise SkillError("le modèle n'a appelé aucun outil : réponse rejetée (données possiblement inventées)")
    answer = aliases.show(msg.get("content") or "").strip()
    errors = [f"{st['tool']} : {st['error']}" for st in steps if st["error"]]
    if errors and len(errors) == len(steps):  # tout a échoué : on montre l'erreur réelle, pas un commentaire du modèle
        answer = "L'action a échoué :\n" + "\n".join(errors)
        if any("No scheme supplied" in e or "Invalid URL" in e for e in errors):
            answer += ("\n\nLe MCP n'est sans doute pas configuré (URL du serveur vide) : copie le fichier "
                       "*_config.example.json de son dossier config/ (mcp-one4all/Add-on-Mcp-Rag/...) en *_config.json "
                       "et renseigne l'URL et le jeton.")
    items = aliases.show(items)
    return {"request": request, "answer": answer, "items": items, "raw": aliases.show(raw_rows), "engine": llm_config.last_engine(), "steps": steps, "images": images,
            "read_only": not allow_write}
