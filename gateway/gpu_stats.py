"""Charge du GPU (lecture seule) pour la tuile « Activité LLM » quand l'accélération Vulkan est active.

NVIDIA : nvidia-smi ; AMD : sysfs (Linux) ; Windows : compteurs « GPU Engine » du système (NVIDIA, AMD, Intel). Intel sous Linux : pas de mesure sans droits root, la tuile l'indique.
Résultat mis en cache 1 s ; jamais d'exception vers l'appelant.
"""
import glob
import sys
import shutil
import subprocess
import time

_cache: tuple[float, dict | None] = (0.0, None)


def _nvidia() -> dict | None:
    exe = shutil.which("nvidia-smi")
    if not exe:
        return None
    out = subprocess.run([exe, "--query-gpu=name,utilization.gpu,memory.used,memory.total", "--format=csv,noheader,nounits"],
                         capture_output=True, text=True, timeout=3).stdout.strip().splitlines()
    if not out:
        return None
    name, load, used, total = [x.strip() for x in out[0].split(",")]
    return {"name": name, "load": int(load), "mem_used_mb": int(used), "mem_total_mb": int(total)}


def _amd() -> dict | None:
    for busy in glob.glob("/sys/class/drm/card*/device/gpu_busy_percent"):
        try:
            d = busy.rsplit("/", 1)[0]
            res = {"name": "AMD GPU", "load": int(open(busy).read().strip())}
            try:
                res["mem_used_mb"] = int(open(f"{d}/mem_info_vram_used").read()) // 1048576
                res["mem_total_mb"] = int(open(f"{d}/mem_info_vram_total").read()) // 1048576
            except OSError:
                pass
            return res
        except (OSError, ValueError):
            continue
    return None


def _windows() -> dict | None:
    # Compteurs de performance Windows : indépendants du fabricant (3D + Compute, somme par GPU, on garde le plus chargé).
    ps = ("$s=(Get-Counter '\\GPU Engine(*)\\Utilization Percentage' -ErrorAction Stop).CounterSamples|"
          "Where-Object{$_.Path -match 'engtype_(3D|Compute)'}|Group-Object{($_.InstanceName -split '_')[2]}|"
          "ForEach-Object{($_.Group|Measure-Object CookedValue -Sum).Sum};($s|Measure-Object -Maximum).Maximum")
    out = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True, timeout=6).stdout.strip()
    name = subprocess.run(["powershell", "-NoProfile", "-Command", "(Get-CimInstance Win32_VideoController|Select-Object -First 1).Name"],
                          capture_output=True, text=True, timeout=6).stdout.strip() or "GPU"
    return {"name": name, "load": min(100, round(float(out.replace(",", "."))))} if out else None


def snapshot() -> dict | None:
    """{name, load %, mem_used_mb?, mem_total_mb?} ou None si aucune mesure n'est disponible."""
    global _cache
    if time.time() - _cache[0] < 1:
        return _cache[1]
    res = None
    for probe in (_nvidia, _windows if sys.platform == 'win32' else _amd):
        try:
            res = probe()
        except Exception:
            res = None
        if res:
            break
    _cache = (time.time(), res)
    return res
