#!/usr/bin/env python3
"""MCP Conteneurs (LECTURE SEULE) : Docker et Kubernetes via les CLI `docker` et `kubectl` déjà installés et configurés.

Aucun identifiant géré ici (contexte kubectl, socket Docker de l'utilisateur) ; aucune commande modifiante (run, exec, rm,
apply, delete…) n'est exposée. `inspect` retire les variables d'environnement (qui peuvent contenir des secrets).
"""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

from fastmcp import FastMCP

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / ".shared"))
import dash_common as dc  # noqa: E402

mcp = FastMCP("containers")
NAME = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_.\-/:]*$")


def _run(cli: str, args: list[str], timeout: int = 30) -> str:
    exe = shutil.which(cli)
    if not exe:
        raise RuntimeError(f"`{cli}` introuvable dans le PATH : installe-le (et configure son accès) pour utiliser ces outils.")
    p = subprocess.run([exe, *args], capture_output=True, text=True, timeout=timeout)
    if p.returncode != 0:
        raise RuntimeError((p.stderr or p.stdout).strip()[:400] or f"{cli} a échoué")
    return p.stdout


def _lines(out: str) -> list:
    return [json.loads(x) for x in out.splitlines() if x.strip()]


def _name(v: str, what: str) -> str:
    if not NAME.match(v or ""):
        raise ValueError(f"{what} invalide")
    return v


@mcp.tool()
def list_containers(all: bool = False) -> list:
    """Conteneurs Docker (en cours, ou tous) : nom, image, état, ports."""
    return _lines(_run("docker", ["ps", *(["-a"] if all else []), "--format", "{{json .}}"]))[:200]


@mcp.tool()
def get_container_logs(container: str, tail: int = 100) -> str:
    """Dernières lignes de logs d'un conteneur (1 à 500)."""
    p = subprocess.run([shutil.which("docker") or "docker", "logs", "--tail", str(dc.bounded(tail, 1, 500)), _name(container, "conteneur")], capture_output=True, text=True, timeout=30)
    if p.returncode != 0:
        raise RuntimeError(p.stderr.strip()[:400])
    return dc.clip(p.stdout + p.stderr)


@mcp.tool()
def get_container_info(container: str) -> dict:
    """Détails d'un conteneur (état, image, réseau, montages) SANS ses variables d'environnement."""
    d = json.loads(_run("docker", ["inspect", _name(container, "conteneur")]))[0]
    d.get("Config", {}).pop("Env", None)
    return {k: d.get(k) for k in ("Name", "State", "Created", "RestartCount", "HostConfig", "Config", "NetworkSettings", "Mounts")}


@mcp.tool()
def list_container_stats() -> list:
    """Consommation instantanée (CPU, mémoire, réseau) des conteneurs en cours."""
    return _lines(_run("docker", ["stats", "--no-stream", "--format", "{{json .}}"], 60))[:100]


@mcp.tool()
def list_images() -> list:
    """Images Docker locales (dépôt, étiquette, taille)."""
    return _lines(_run("docker", ["images", "--format", "{{json .}}"]))[:200]


def _ns(namespace: str) -> list[str]:
    return ["-A"] if namespace in ("", "*", "all") else ["-n", _name(namespace, "namespace")]


def _kube(args: list[str]) -> dict:
    return json.loads(_run("kubectl", [*args, "-o", "json"], 45))


@mcp.tool()
def list_kube_pods(namespace: str = "all") -> list:
    """Pods Kubernetes (namespace ou « all ») : phase, nœud, redémarrages, prêt."""
    out = []
    for p in _kube(["get", "pods", *_ns(namespace)]).get("items", [])[:300]:
        cs = p.get("status", {}).get("containerStatuses", [])
        out.append({"namespace": p["metadata"]["namespace"], "name": p["metadata"]["name"], "phase": p.get("status", {}).get("phase"),
                    "node": p.get("spec", {}).get("nodeName"), "restarts": sum(c.get("restartCount", 0) for c in cs), "ready": all(c.get("ready") for c in cs) if cs else False})
    return out


@mcp.tool()
def list_kube_deployments(namespace: str = "all") -> list:
    """Déploiements Kubernetes : réplicas souhaitées / disponibles."""
    return [{"namespace": d["metadata"]["namespace"], "name": d["metadata"]["name"], "desired": d.get("spec", {}).get("replicas"),
             "available": d.get("status", {}).get("availableReplicas", 0)} for d in _kube(["get", "deployments", *_ns(namespace)]).get("items", [])[:300]]


@mcp.tool()
def list_kube_events(namespace: str = "all", warnings_only: bool = True) -> list:
    """Événements Kubernetes récents (par défaut seulement les Warning)."""
    ev = _kube(["get", "events", *_ns(namespace), *(["--field-selector", "type=Warning"] if warnings_only else [])]).get("items", [])
    ev.sort(key=lambda e: e.get("lastTimestamp") or e.get("eventTime") or "", reverse=True)
    return [{"namespace": e["metadata"]["namespace"], "object": f"{e['involvedObject'].get('kind')}/{e['involvedObject'].get('name')}", "reason": e.get("reason"),
             "message": e.get("message"), "count": e.get("count"), "last": e.get("lastTimestamp")} for e in ev[:100]]


@mcp.tool()
def get_kube_pod_logs(pod: str, namespace: str = "default", tail: int = 100) -> str:
    """Dernières lignes de logs d'un pod Kubernetes (1 à 500)."""
    return dc.clip(_run("kubectl", ["logs", _name(pod, "pod"), "-n", _name(namespace, "namespace"), "--tail", str(dc.bounded(tail, 1, 500))], 45))


if __name__ == "__main__":
    mcp.run()
