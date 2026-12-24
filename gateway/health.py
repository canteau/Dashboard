"""Santé de l'application (tuile « Santé ») et nettoyage des processus orphelins.

- snapshot() : Gateway (pid, durée, CPU, mémoire, threads), machine (charge, mémoire), LLM (moteur, appels en cours, durée
  moyenne), processus enfants (MCP) et processus ORPHELINS du projet (autres Gateways, MCP dont le parent a disparu).
- cleanup() : arrête ces orphelins (SIGTERM puis SIGKILL : un calcul LLM en cours ignore SIGTERM).
- watch_parent() : la Gateway lancée par Electron (DASHBOARD_PARENT_PID) s'arrête toute seule si son parent disparaît
  (fermeture brutale, plantage) : plus jamais d'orphelin qui brûle du CPU. Linux : PDEATHSIG en plus (arrêt par le noyau).
"""
import os
import sys
import threading
import time
from pathlib import Path

import psutil

import llm_activity
import llm_config
from mcp_paths import ADD_ON

GATEWAY_DIR = Path(__file__).resolve().parent
_ME = psutil.Process(os.getpid())
_ME.cpu_percent(None)  # amorçage : le % est mesuré entre deux appels


def _cmd(p: psutil.Process) -> str:
    try:
        return " ".join(p.cmdline())
    except (psutil.Error, OSError):
        return ""


def _is_gateway(p: psutil.Process) -> bool:
    try:
        return "server.py" in _cmd(p) and Path(p.cwd()).resolve() == GATEWAY_DIR
    except (psutil.Error, OSError):
        return False


def _is_mcp(p: psutil.Process) -> bool:
    c = _cmd(p)
    return str(ADD_ON.parent) in c or "mcp-one4all" in c


def orphans() -> list[psutil.Process]:
    """Autres Gateways du projet (qui ne sont pas celle-ci) et MCP sans parent vivant (parent = init)."""
    out = []
    for p in psutil.process_iter(["pid", "ppid"]):
        if p.pid == os.getpid():
            continue
        try:
            if _is_gateway(p) or (p.ppid() == 1 and _is_mcp(p)):
                out.append(p)
        except psutil.Error:
            continue
    return out


def snapshot() -> dict:
    kids = _ME.children(recursive=True)
    acts = llm_activity.snapshot(1)
    tot = acts["totals"]
    vm = psutil.virtual_memory()
    load = os.getloadavg() if hasattr(os, "getloadavg") else (0.0, 0.0, 0.0)
    cfg = llm_config.load()
    return {
        "now": time.time(),
        "gateway": {"pid": os.getpid(), "uptime": int(time.time() - _ME.create_time()), "cpu": round(_ME.cpu_percent(None), 1),
                    "rss_mb": round(_ME.memory_info().rss / 1048576), "threads": _ME.num_threads(), "parent": _ME.ppid(),
                    "managed": bool(os.environ.get("DASHBOARD_PARENT_PID"))},
        "machine": {"cpus": psutil.cpu_count() or 1, "load": [round(x, 2) for x in load], "mem_percent": vm.percent,
                    "mem_used_mb": round((vm.total - vm.available) / 1048576), "mem_total_mb": round(vm.total / 1048576)},
        "llm": {"engine": llm_config.describe(), "remote": llm_config.is_remote(), "threads": llm_config.threads(),
                "threads_max": llm_config.CPUS, "running": len(acts["running"]), "calls": tot["calls"], "errors": tot["errors"],
                "avg_ms": int(tot["ms"] / tot["calls"]) if tot["calls"] else 0,
                "last_ms": acts["calls"][0]["ms"] if acts["calls"] else 0, "model": cfg["local_model"]},
        "children": [{"pid": k.pid, "name": (k.name() if k.is_running() else "?")} for k in kids if k.is_running()][:20],
        "orphans": [{"pid": p.pid, "kind": "gateway" if _is_gateway(p) else "mcp", "cpu": _safe_cpu(p)} for p in orphans()],
    }


def _safe_cpu(p: psutil.Process) -> float:
    try:
        return round(p.cpu_percent(0.0), 1)
    except psutil.Error:
        return 0.0


def cleanup() -> dict:
    """Arrête les orphelins : SIGTERM, puis SIGKILL après 2,5 s pour ceux qui calculent encore."""
    victims = orphans()
    for p in victims:
        try:
            p.terminate()
        except psutil.Error:
            pass
    _, alive = psutil.wait_procs(victims, timeout=2.5)
    for p in alive:
        try:
            p.kill()
        except psutil.Error:
            pass
    return {"stopped": len(victims), "forced": len(alive)}


def watch_parent() -> None:
    """Fin automatique si le parent (Electron) disparaît. Sans effet hors Electron (DASHBOARD_PARENT_PID absent)."""
    raw = os.environ.get("DASHBOARD_PARENT_PID", "")
    if not raw.isdigit():
        return
    parent = int(raw)
    if sys.platform.startswith("linux"):
        try:  # le noyau tue la Gateway dès que le parent meurt (même plantage / SIGKILL)
            import ctypes
            ctypes.CDLL("libc.so.6", use_errno=True).prctl(1, 9, 0, 0, 0)  # PR_SET_PDEATHSIG = SIGKILL
        except Exception:
            pass

    def loop():
        while True:
            time.sleep(2)
            if not psutil.pid_exists(parent):
                os._exit(0)  # arrêt immédiat, même en plein calcul LLM

    threading.Thread(target=loop, daemon=True, name="parent-watch").start()
