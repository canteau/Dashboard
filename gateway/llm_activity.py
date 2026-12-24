"""Journal d'activité du LLM (mémoire, non persisté) : chaque appel au moteur (local, distant, secours) est consigné
avec sa durée, son issue et son origine (skill ou MCP). Aucun contenu de prompt ni de réponse n'est conservé.
Alimente la tuile « Activité LLM » (GET /api/llm/activity).
"""
import contextvars
import threading
import time
from collections import deque

MAX = 300
_lock = threading.Lock()
_calls: deque = deque(maxlen=MAX)  # appels terminés, du plus ancien au plus récent
_running: dict[int, dict] = {}  # appels en cours
_seq = 0
_tl = threading.local()  # usage (tokens) du dernier appel distant dans ce fil
origin = contextvars.ContextVar("llm_origin", default="")
totals = {"calls": 0, "errors": 0, "ms": 0, "prompt_tokens": 0, "completion_tokens": 0, "since": time.time()}


def note_usage(usage: dict | None) -> None:
    _tl.usage = usage or {}


def start(messages: list[dict], tools: list[dict]) -> int:
    global _seq
    _tl.usage = {}
    with _lock:
        _seq += 1
        _running[_seq] = {"id": _seq, "t": time.time(), "origin": origin.get(), "messages": len(messages), "tools": len(tools),
                          "chars": sum(len(m.get("content") or "") for m in messages)}
        return _seq


def finish(cid: int, kind: str | None, engine: str, error: str | None = None, tool_calls: int = 0) -> None:
    usage = getattr(_tl, "usage", {}) or {}
    with _lock:
        c = _running.pop(cid, None)
        if not c:
            return
        c.update(ms=int((time.time() - c["t"]) * 1000), kind=kind or "", engine=engine, error=error, tool_calls=tool_calls,
                 prompt_tokens=usage.get("prompt_tokens"), completion_tokens=usage.get("completion_tokens"))
        _calls.append(c)
        totals["calls"] += 1
        totals["ms"] += c["ms"]
        totals["errors"] += bool(error)
        totals["prompt_tokens"] += c["prompt_tokens"] or 0
        totals["completion_tokens"] += c["completion_tokens"] or 0


def snapshot(limit: int = 100) -> dict:
    with _lock:
        return {"now": time.time(), "totals": dict(totals), "running": list(_running.values()),
                "calls": list(_calls)[-limit:][::-1]}  # plus récent d'abord


def clear() -> None:
    with _lock:
        _calls.clear()
        totals.update(calls=0, errors=0, ms=0, prompt_tokens=0, completion_tokens=0, since=time.time())
