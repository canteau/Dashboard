"""Exécuteur de Skills : le LLM local embarqué (llm.py) pilote les outils MCP.

SKILL.md = prompt système + frontmatter (`tools:` = liste blanche d'outils MCP, `max_steps:`).
schema.json = format de sortie, validé après la réponse finale.

Config (env) : moteur embarqué par défaut (voir llm.py). Optionnel : LLM_BASE_URL (+ LLM_MODEL, LLM_API_KEY)
pour une API compatible OpenAI à la place. 
"""
import asyncio
import json
import os
import re
import threading
import time
from pathlib import Path

import httpx
import jsonschema
import injection_guard
import llm
import llm_activity
import skill_prompts
import llm_config
from mcp_paths import one4all_params
from mcp import ClientSession
from mcp.client.stdio import stdio_client

SKILLS_DIR = Path(__file__).parent / "skills"
MAX_TOOL_CHARS = 3000  # un LLM léger a un petit contexte : on tronque les résultats d'outils


class SkillError(RuntimeError):
    pass


class Aliases:
    """Remplace les chaînes opaques longues (ids base64...) par des alias courts pour le LLM.

    Un petit modèle gaspille des tokens et se trompe en recopiant 150 caractères ; l'alias est remis à
    l'original dans les arguments d'outils et dans la sortie finale.
    """

    MIN_LEN = 40

    def __init__(self) -> None:
        self.to_alias: dict[str, str] = {}
        self.to_orig: dict[str, str] = {}

    def hide(self, o):
        if isinstance(o, dict):
            return {k: self.hide(v) for k, v in o.items()}
        if isinstance(o, list):
            return [self.hide(v) for v in o]
        if isinstance(o, str) and len(o) >= self.MIN_LEN and " " not in o:
            if o not in self.to_alias:
                self.to_alias[o] = f"id{len(self.to_alias) + 1}"
                self.to_orig[self.to_alias[o]] = o
            return self.to_alias[o]
        return o

    def show(self, o):
        if isinstance(o, dict):
            return {k: self.show(v) for k, v in o.items()}
        if isinstance(o, list):
            return [self.show(v) for v in o]
        return self.to_orig.get(o, o) if isinstance(o, str) else o


def parse_skill(name: str) -> dict:
    d = (SKILLS_DIR / name).resolve()
    md = d / "SKILL.md"
    if d.parent != SKILLS_DIR.resolve() or not md.is_file():
        raise SkillError(f"Skill inconnu : {name}")
    text = md.read_text(encoding="utf-8")
    m = re.match(r"^---\n(.*?)\n---\n(.*)$", text, re.S)
    meta, body = {}, text
    if m:
        for line in m.group(1).splitlines():
            k, _, v = line.partition(":")
            meta[k.strip()] = v.strip()
        body = m.group(2)
    schema_file = d / "schema.json"
    return {
        "name": name,
        "default_instructions": body.strip(),  # prompt d'origine (SKILL.md)
        "instructions": (skill_prompts.get(name) or body).strip(),  # prompt personnalisé depuis la tuile, sinon l'original
        "tools": [t.strip() for t in meta.get("tools", "").split(",") if t.strip()],
        "max_steps": int(meta.get("max_steps", 8)),
        "detail_tool": meta.get("detail_tool") or None,  # outil MCP qui renvoie le détail d'un élément (clic)
        "detail_arg": meta.get("detail_arg", "id"),
        "schema": json.loads(schema_file.read_text(encoding="utf-8")) if schema_file.is_file() else None,
    }


def _chat_local(messages: list[dict], tools: list[dict]) -> dict:
    try:
        return llm.chat(messages, tools)
    except (FileNotFoundError, ImportError) as e:
        raise SkillError(str(e)) from e


def _shrink_for_local(messages: list[dict], tools: list[dict]) -> tuple[list[dict], list[dict]]:
    """Le LLM local a un petit contexte (8k) : on réduit outils et résultats d'outils prévus pour un grand modèle distant."""
    small = []
    for m in messages:
        if m.get("role") == "tool" and len(m.get("content") or "") > 3000:
            m = {**m, "content": m["content"][:3000]}
        small.append(m)
    return small, tools[:llm_config.LOCAL_MAX_TOOLS]


# Plusieurs tuiles (skills, demandes MCP) peuvent appeler le LLM en même temps : on limite à 2 requêtes simultanées
# vers le service distant pour ne pas provoquer le 429 « Too Many Requests » nous-mêmes.
_REMOTE_SLOTS = threading.BoundedSemaphore(2)


def _chat_remote(remote: dict, messages: list[dict], tools: list[dict]) -> dict:
    with _REMOTE_SLOTS:
        return _chat_remote_unlimited(remote, messages, tools)


def _chat_remote_unlimited(remote: dict, messages: list[dict], tools: list[dict]) -> dict:
    """Appel OpenAI-compatible. 429 / 5xx / coupure : jusqu'à 3 essais (Retry-After respecté, plafonné à 15 s)."""
    headers = {"Authorization": f"Bearer {remote['key']}"} if remote["key"] else {}
    payload = {"model": remote["model"], "messages": messages, "temperature": 0}
    if tools:
        payload["tools"] = tools
    last = ""
    for attempt in range(3):
        try:
            r = httpx.post(f"{remote['base'].rstrip('/')}/chat/completions", json=payload, headers=headers,
                           timeout=httpx.Timeout(120, connect=10))
            if r.status_code in (429, 500, 502, 503, 504):
                last = f"HTTP {r.status_code}"
                ra = r.headers.get("retry-after", "")
                wait = min(float(ra), 15) if ra.replace(".", "", 1).isdigit() else 2 ** attempt * 2
                if attempt < 2:
                    time.sleep(wait)
                    continue
                raise SkillError(f"{last} : {r.text[:150]}")
            r.raise_for_status()
            data = r.json()
            llm_activity.note_usage(data.get("usage"))
            return data["choices"][0]["message"]
        except httpx.HTTPStatusError as e:
            raise SkillError(f"HTTP {e.response.status_code} : {e.response.text[:150]}") from e
        except (httpx.TimeoutException, httpx.TransportError) as e:
            last = f"{type(e).__name__}"
            if attempt == 2:
                raise SkillError(f"LLM distant injoignable ({last})") from e
            time.sleep(2 ** attempt)
    raise SkillError(f"LLM distant en erreur ({last})")


def _chat(messages: list[dict], tools: list[dict]) -> dict:
    """Appel au LLM actif, consigné dans le journal d'activité (durée, moteur réellement utilisé, erreur)."""
    cid = llm_activity.start(messages, tools)
    try:
        msg = _chat_engine(messages, tools)
    except Exception as e:
        llm_activity.finish(cid, None, llm_config.describe(), error=str(e)[:200])
        raise
    llm_activity.finish(cid, llm_config.status["last"], llm_config.describe(), tool_calls=len(msg.get("tool_calls") or []))
    return msg


def _chat_engine(messages: list[dict], tools: list[dict]) -> dict:
    """LLM actif (réglage du menu LLM). Si le LLM distant ne répond pas : bascule automatique sur le LLM local embarqué.

    Après un échec, le distant est mis de côté 60 s (pas d'attente à chaque étape) puis réessayé.
    """
    remote = llm_config.active()
    if remote and not llm_config.local_allowed():
        llm.unload()  # distant actif, secours local désactivé : le modèle embarqué ne doit pas occuper la mémoire
    if not remote:
        llm_config.used("local", None)
        return _chat_local(messages, tools)
    if not llm_config.remote_down():
        try:
            msg = _chat_remote(remote, messages, tools)
            llm_config.used("remote", None)
            return msg
        except SkillError as e:
            llm_config.mark_down(str(e))
    reason = llm_config.status["reason"]
    if not llm_config.local_allowed():
        raise SkillError(f"LLM distant indisponible ({reason}). Le LLM local de secours est désactivé (menu LLM : « LLM local de secours »).")
    try:
        small_messages, small_tools = _shrink_for_local(messages, tools)
        msg = _chat_local(small_messages, small_tools)
    except SkillError as e:
        raise SkillError(f"LLM distant indisponible ({reason}) et LLM local inutilisable : {e}") from e
    llm_config.used("fallback", reason)
    return msg


def _extract_json(text: str):
    m = re.search(r"\{.*\}|\[.*\]", text, re.S)
    if not m:
        raise ValueError("aucun JSON dans la réponse")
    return json.loads(m.group(0))


async def _unwrap(coro):
    """Déballe les ExceptionGroup d'anyio pour remonter l'erreur réelle."""
    try:
        return await coro
    except BaseExceptionGroup as eg:
        leaf = eg
        while isinstance(leaf, BaseExceptionGroup):
            leaf = leaf.exceptions[0]
        raise leaf


async def run_skill(name: str) -> dict:
    llm_activity.origin.set(f"skill : {name}")
    return await _unwrap(_run_skill(name))


async def get_detail(name: str, item_id: str) -> dict:
    """Détail d'un élément affiché par un Skill : appel direct de son `detail_tool` (pas de LLM, rapide)."""
    return await _unwrap(_get_detail(name, item_id))


async def _get_detail(name: str, item_id: str) -> dict:
    skill = parse_skill(name)
    if not skill["detail_tool"]:
        raise SkillError(f"Le skill {name} ne déclare pas de detail_tool")
    try:
        params = one4all_params()
    except FileNotFoundError as e:
        raise SkillError(str(e)) from e
    async with stdio_client(params, errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            res = await session.call_tool(skill["detail_tool"], {skill["detail_arg"]: item_id})
    data = res.structuredContent or {}
    if res.isError or "error" in data:
        raise SkillError(data.get("error", f"{skill['detail_tool']} a échoué"))
    return data


async def _run_skill(name: str) -> dict:
    skill = parse_skill(name)
    if not llm_config.is_remote() and not llm.model_path().is_file():  # échec rapide, avant les MCP
        raise SkillError(f"Modèle absent : {llm.model_path()} (lancer `python download_model.py`)")
    system = skill["instructions"]
    if skill["schema"]:
        system += ("\n\nRéponds à la fin UNIQUEMENT avec un JSON valide conforme à ce schéma, sans texte autour :\n"
                   + json.dumps(skill["schema"], ensure_ascii=False))
    system += injection_guard.SYSTEM_RULE
    messages = [{"role": "system", "content": system},
                {"role": "user", "content": "Exécute le skill maintenant."}]
    blocked = 0  # passages d'injection de prompt neutralisés dans les données des outils

    try:
        params = one4all_params()
    except FileNotFoundError as e:
        raise SkillError(str(e)) from e
    async with stdio_client(params, errlog=open(os.devnull, "w")) as (r, w):
        async with ClientSession(r, w) as session:
            await session.initialize()
            allowed = set(skill["tools"])
            mcp_tools = [t for t in (await session.list_tools()).tools if t.name in allowed]
            missing = allowed - {t.name for t in mcp_tools}
            if missing:
                raise SkillError(f"Outils MCP introuvables : {sorted(missing)}")
            tools = [{"type": "function", "function": {"name": t.name, "description": t.description or "",
                                                         "parameters": t.inputSchema}} for t in mcp_tools]

            used_tools = False
            aliases = Aliases()
            for _ in range(skill["max_steps"] + 1):
                msg = await asyncio.to_thread(_chat, messages, tools)
                calls = msg.get("tool_calls") or []
                messages.append({k: v for k, v in msg.items() if v is not None})
                if not calls:
                    break
                for c in calls:
                    used_tools = True
                    fn = c["function"]["name"]
                    if fn not in allowed:  # garde-fou : jamais d'outil hors liste blanche
                        out = {"error": f"outil non autorisé : {fn}"}
                    else:
                        args = c["function"]["arguments"]
                        args = json.loads(args) if isinstance(args, str) else args
                        res = await session.call_tool(fn, aliases.show(args or {}))
                        out = aliases.hide(res.structuredContent
                                           or {"result": [getattr(b, "text", "") for b in res.content]})
                        out, n = injection_guard.sanitize(out)
                        injection_guard.note(fn, n)
                        blocked += n
                    messages.append({"role": "tool", "tool_call_id": c["id"],
                                     "content": json.dumps(out, ensure_ascii=False)[:llm_config.tool_chars()]})
            else:
                raise SkillError(f"max_steps ({skill['max_steps']}) dépassé sans réponse finale")

    if allowed and not used_tools:  # garde-fou anti-hallucination : pas de données sans lecture réelle
        raise SkillError("le modèle n'a appelé aucun outil : sortie rejetée (données possiblement inventées)")

    # Validation de la sortie ; un seul rejeu avec l'erreur si invalide.
    for attempt in range(2):
        try:
            data = _extract_json(msg.get("content") or "")
            if skill["schema"]:
                jsonschema.validate(data, skill["schema"])
            result = aliases.show(data)
            if blocked and isinstance(result, dict):
                result["injections_neutralisees"] = blocked
            return result
        except (ValueError, jsonschema.ValidationError) as e:
            if attempt == 1:
                raise SkillError(f"sortie invalide : {e}") from e
            messages.append({"role": "user", "content": f"JSON invalide ({e}). Renvoie uniquement le JSON corrigé."})
            msg = await asyncio.to_thread(_chat, messages, [])
