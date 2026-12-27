"""Dossier Excel du Dashboard : classeurs (.xlsx, .xltx, .ods, .ots, .csv) rangés dans data/excel/, sauvegardés et restaurés avec les réglages."""
import base64
import re
from pathlib import Path

DIR = Path(__file__).parent / "data" / "excel"
EXTS = {".xlsx", ".xltx", ".ods", ".ots", ".csv"}
MAX_BYTES = 25_000_000


def _safe(name: str) -> Path:
    name = Path(str(name)).name
    stem = re.sub(r"[^\w.\- ()]", "_", Path(name).stem).strip(" ._")[:80]
    ext = Path(name).suffix.lower()
    if not stem or ext not in EXTS:
        raise ValueError("format non pris en charge (xlsx, xltx, ods, ots, csv)")
    return DIR / f"{stem}{ext}"


def list_files() -> list[dict]:
    if not DIR.is_dir():
        return []
    out = []
    for p in sorted(DIR.iterdir(), key=lambda x: x.name.lower()):
        if p.is_file() and p.suffix.lower() in EXTS and not p.name.startswith("."):
            st = p.stat()
            out.append({"name": p.name, "size": st.st_size, "mtime": int(st.st_mtime)})
    return out


def save(name: str, b64: str) -> dict:
    raw = base64.b64decode(b64, validate=False)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("fichier vide ou trop lourd (25 Mo maximum)")
    p = _safe(name)
    DIR.mkdir(parents=True, exist_ok=True)
    tmp = p.with_name("." + p.name + ".tmp")
    tmp.write_bytes(raw)
    tmp.replace(p)
    return {"name": p.name, "size": len(raw)}


def get(name: str) -> dict:
    p = _safe(name)
    if not p.is_file():
        raise ValueError("fichier introuvable")
    return {"name": p.name, "data": base64.b64encode(p.read_bytes()).decode()}


def remove(name: str) -> dict:
    _safe(name).unlink(missing_ok=True)
    return {"ok": True}
