"""Sons d'alerte ajoutés par l'utilisateur : fichiers dans data/sounds/ (sauvegardés avec les réglages)."""
import base64
import re
from pathlib import Path

DIR = Path(__file__).parent / "data" / "sounds"
EXTS = {".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".m4a": "audio/mp4", ".flac": "audio/flac"}
MAX_BYTES = 2_000_000


def _safe(name: str) -> Path:
    name = Path(str(name)).name
    stem = re.sub(r"[^\w.\- ]", "_", Path(name).stem).strip(" ._")[:60]
    ext = Path(name).suffix.lower()
    if not stem or ext not in EXTS:
        raise ValueError("format de son non pris en charge (mp3, wav, ogg, m4a, flac)")
    return DIR / f"{stem}{ext}"


def list_sounds() -> list[str]:
    return sorted(p.name for p in DIR.glob("*") if p.suffix.lower() in EXTS) if DIR.is_dir() else []


def add(name: str, b64: str) -> dict:
    raw = base64.b64decode(b64, validate=False)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("son vide ou trop lourd (2 Mo maximum)")
    p = _safe(name)
    DIR.mkdir(parents=True, exist_ok=True)
    p.write_bytes(raw)
    return {"name": p.name}


def get(name: str) -> dict:
    p = _safe(name)
    if p.parent != DIR or not p.is_file():
        raise ValueError("son introuvable")
    return {"name": p.name, "mime": EXTS[p.suffix.lower()], "data": base64.b64encode(p.read_bytes()).decode()}


def remove(name: str) -> dict:
    p = _safe(name)
    p.unlink(missing_ok=True)
    return {"ok": True}
