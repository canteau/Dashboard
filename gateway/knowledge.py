"""Bases de connaissances : documents (texte, PDF, Office/LibreOffice, HTML, images par OCR) indexés en BM25.

Tout vit dans data/knowledge/<base>/ (donc sauvegardé et restauré avec les données) :
  files/<nom>   document d'origine
  index.json    index BM25 persistant (morceaux + fréquences de termes), reconstruit par document ajouté/retiré
La recherche est purement lexicale (BM25, sans embeddings), sans LLM, bibliothèques standard (+ pypdf si présent,
tesseract et pdftotext s'ils sont installés).
"""
import base64
import html
import json
import math
import re
import shutil
import subprocess
import threading
import time
import unicodedata
import zipfile
from collections import Counter
from pathlib import Path
from xml.etree import ElementTree

DIR = Path(__file__).parent / "data" / "knowledge"
MAX_BYTES = 25_000_000
MAX_CHARS = 2_000_000  # texte extrait conservé par document
CHUNK, OVERLAP = 1200, 150
K1, B = 1.5, 0.75

TEXT_EXTS = {".txt", ".md", ".rst", ".adoc", ".csv", ".tsv", ".json", ".yaml", ".yml", ".toml", ".ini", ".conf", ".log", ".xml",
             ".py", ".js", ".ts", ".java", ".c", ".cpp", ".h", ".cs", ".go", ".rb", ".php", ".sh", ".sql", ".css"}
IMAGE_EXTS = {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tif", ".tiff"}
OFFICE_EXTS = {".docx", ".pptx", ".xlsx", ".odt", ".odp", ".ods"}
EXTS = TEXT_EXTS | IMAGE_EXTS | OFFICE_EXTS | {".pdf", ".html", ".htm"}

_lock = threading.RLock()
_cache: dict[str, tuple[float, dict]] = {}


# --- chemins ---------------------------------------------------------------------------------------------------------

def _slug(name: str) -> str:
    s = re.sub(r"[^\w\- ]", "_", str(name)).strip(" ._-")[:50]
    if not s:
        raise ValueError("nom de base invalide")
    return s


def _base_dir(base: str) -> Path:
    d = DIR / _slug(base)
    if d.parent != DIR:
        raise ValueError("nom de base invalide")
    return d


def _existing(base: str) -> Path:
    d = _base_dir(base)
    if not (d / "index.json").is_file():
        raise ValueError("base introuvable")
    return d


def _safe_file(name: str) -> str:
    name = Path(str(name).replace("\\", "/")).name.strip()
    stem = re.sub(r"[^\w.\- ()]", "_", Path(name).stem).strip(" ._")[:80]
    ext = Path(name).suffix.lower()
    if not stem or ext not in EXTS:
        raise ValueError("format non pris en charge (texte, PDF, docx/pptx/xlsx/odt, html, images)")
    return stem + ext


# --- extraction de texte ---------------------------------------------------------------------------------------------

def _xml_text(data: bytes) -> str:
    try:
        root = ElementTree.fromstring(data)
    except ElementTree.ParseError:
        return ""
    parts = []
    for el in root.iter():
        tag = el.tag.rsplit("}", 1)[-1]
        if tag in ("p", "tr", "br", "h", "line-break", "table-row"):
            parts.append("\n")
        if el.text and tag in ("t", "p", "h", "span", "v", "text", "a"):
            parts.append(el.text)
        if tag in ("tab", "table-cell", "c") and parts and not parts[-1].endswith(" "):
            parts.append(" ")
    return "".join(parts)


def _office(path: Path) -> str:
    out = []
    with zipfile.ZipFile(path) as z:
        names = z.namelist()
        if path.suffix.lower() in (".odt", ".odp", ".ods"):
            targets = ["content.xml"]
        else:
            targets = sorted(n for n in names if re.match(r"(word/document|word/footnotes|ppt/slides/slide\d+|xl/sharedStrings)\.xml$", n))
        for n in targets:
            if n in names:
                out.append(_xml_text(z.read(n)))
    return "\n".join(out)


def _pdf(path: Path) -> str:
    try:
        from pypdf import PdfReader
        text = "\n".join((p.extract_text() or "") for p in PdfReader(str(path)).pages)
        if text.strip():
            return text
    except ImportError:
        pass
    except Exception:  # PDF abîmé ou chiffré : repli sur pdftotext
        pass
    exe = shutil.which("pdftotext")
    if exe:
        r = subprocess.run([exe, "-layout", str(path), "-"], capture_output=True, timeout=120)
        return r.stdout.decode("utf-8", "replace")
    return ""


def _ocr(path: Path) -> str:
    exe = shutil.which("tesseract")
    if not exe:
        return ""
    langs = "eng"
    try:
        have = subprocess.run([exe, "--list-langs"], capture_output=True, timeout=20).stdout.decode()
        langs = "+".join(l for l in ("fra", "eng") if l in have.split()) or "eng"
    except Exception:
        pass
    r = subprocess.run([exe, str(path), "stdout", "-l", langs], capture_output=True, timeout=180)
    return r.stdout.decode("utf-8", "replace")


def extract(path: Path) -> tuple[str, str]:
    """Renvoie (texte, remarque) ; remarque non vide = document indexé sans (tout) son contenu."""
    ext = path.suffix.lower()
    if ext in TEXT_EXTS:
        return path.read_text("utf-8", errors="replace"), ""
    if ext in (".html", ".htm"):
        raw = path.read_text("utf-8", errors="replace")
        raw = re.sub(r"(?is)<(script|style).*?</\1>", " ", raw)
        return html.unescape(re.sub(r"(?s)<[^>]+>", " ", raw)), ""
    if ext in OFFICE_EXTS:
        return _office(path), ""
    if ext == ".pdf":
        text = _pdf(path)
        return text, "" if text.strip() else "PDF sans texte extractible (scanné ?)"
    if ext in IMAGE_EXTS:
        if not shutil.which("tesseract"):
            return "", "OCR indisponible : installer tesseract pour lire le texte des images"
        text = _ocr(path)
        return text, "" if text.strip() else "aucun texte reconnu dans l'image"
    return "", "format non pris en charge"


# --- BM25 ------------------------------------------------------------------------------------------------------------

def tokenize(text: str) -> list[str]:
    text = unicodedata.normalize("NFKD", text.lower())
    text = "".join(c for c in text if not unicodedata.combining(c))
    return [t for t in re.findall(r"\w+", text) if len(t) > 1]


def _chunks(text: str) -> list[str]:
    text = re.sub(r"[ \t]+", " ", text.replace("\r", ""))
    text = re.sub(r"\n{3,}", "\n\n", text).strip()[:MAX_CHARS]
    out, i = [], 0
    while i < len(text):
        end = min(len(text), i + CHUNK)
        if end < len(text):  # coupe à une fin de paragraphe / phrase / mot proche
            cut = max(text.rfind("\n", i + CHUNK // 2, end), text.rfind(". ", i + CHUNK // 2, end))
            if cut == -1:
                cut = text.rfind(" ", i + CHUNK // 2, end)
            end = cut + 1 if cut > i else end
        piece = text[i:end].strip()
        if piece:
            out.append(piece)
        if end >= len(text):
            break
        i = max(end - OVERLAP, i + 1)
    return out


def _load(base: str) -> dict:
    d = _existing(base)
    f = d / "index.json"
    m = f.stat().st_mtime
    with _lock:
        hit = _cache.get(d.name)
        if hit and hit[0] == m:
            return hit[1]
        idx = json.loads(f.read_text("utf-8"))
        _cache[d.name] = (m, idx)
        return idx


def _save(d: Path, idx: dict) -> None:
    f = d / "index.json"
    tmp = f.with_suffix(".tmp")
    tmp.write_text(json.dumps(idx, ensure_ascii=False), "utf-8")
    tmp.replace(f)
    with _lock:
        _cache.pop(d.name, None)


def _stats(idx: dict) -> dict:
    n = len(idx["chunks"])
    idx["n"] = n
    idx["avg"] = sum(c["len"] for c in idx["chunks"]) / n if n else 0
    df: Counter = Counter()
    for c in idx["chunks"]:
        df.update(c["tf"].keys())
    idx["df"] = dict(df)
    return idx


# --- API des bases ---------------------------------------------------------------------------------------------------

def _summary(d: Path, idx: dict) -> dict:
    return {"name": idx["name"], "docs": len(idx["docs"]), "chunks": len(idx["chunks"]),
            "created": idx.get("created"), "updated": idx.get("updated")}


def list_bases() -> list[dict]:
    out = []
    if DIR.is_dir():
        for d in sorted(DIR.iterdir()):
            if (d / "index.json").is_file():
                try:
                    out.append(_summary(d, _load(d.name)))
                except (OSError, ValueError, KeyError):
                    continue
    return out


def create(name: str) -> dict:
    d = _base_dir(name)
    with _lock:
        if (d / "index.json").exists():
            raise ValueError("une base porte déjà ce nom")
        (d / "files").mkdir(parents=True, exist_ok=True)
        idx = {"name": d.name, "created": time.time(), "updated": time.time(), "docs": [], "chunks": []}
        _save(d, _stats(idx))
    return {"name": d.name}


def delete(name: str) -> dict:
    d = _existing(name)
    with _lock:
        shutil.rmtree(d)
        _cache.pop(d.name, None)
    return {"ok": True}


def docs(base: str) -> list[dict]:
    return _load(base)["docs"]


def add_document(base: str, name: str, b64: str) -> dict:
    d = _existing(base)
    raw = base64.b64decode(b64, validate=False)
    if not raw or len(raw) > MAX_BYTES:
        raise ValueError("document vide ou trop lourd (25 Mo maximum)")
    fname = _safe_file(name)
    with _lock:
        (d / "files").mkdir(exist_ok=True)
        path = d / "files" / fname
        path.write_bytes(raw)
        try:
            text, note = extract(path)
        except Exception as e:  # document illisible : on le garde, sans contenu
            text, note = "", f"extraction impossible : {e}"
        idx = _load(base)
        idx = {**idx, "docs": [x for x in idx["docs"] if x["file"] != fname], "chunks": [c for c in idx["chunks"] if c["file"] != fname]}
        pieces = _chunks(text)
        for n, piece in enumerate(pieces):
            toks = tokenize(piece)
            idx["chunks"].append({"file": fname, "n": n, "text": piece, "len": len(toks), "tf": dict(Counter(toks))})
        idx["docs"].append({"file": fname, "size": len(raw), "chunks": len(pieces), "chars": len(text), "note": note, "added": time.time()})
        idx["docs"].sort(key=lambda x: x["file"].lower())
        idx["updated"] = time.time()
        _save(d, _stats(idx))
    return {"file": fname, "chunks": len(pieces), "note": note}


def remove_document(base: str, file: str) -> dict:
    d = _existing(base)
    fname = Path(str(file)).name
    with _lock:
        idx = _load(base)
        idx = {**idx, "docs": [x for x in idx["docs"] if x["file"] != fname], "chunks": [c for c in idx["chunks"] if c["file"] != fname]}
        (d / "files" / fname).unlink(missing_ok=True)
        idx["updated"] = time.time()
        _save(d, _stats(idx))
    return {"ok": True}


def search(base: str, query: str, k: int = 8) -> dict:
    idx = _load(base)
    terms = list(dict.fromkeys(tokenize(query)))
    if not terms:
        return {"query": query, "results": []}
    n, avg, df = idx["n"], idx["avg"] or 1, idx["df"]
    idf = {}
    for t in terms:  # terme exact, sinon variantes proches du vocabulaire (pluriel, préfixe : « factures » ~ « facture », « repo » ~ « repositories »)
        if t in df:
            idf[t] = max(idf.get(t, 0), math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5)))
        else:
            for v in df:
                if v.startswith(t) and len(t) >= 3 or (len(v) >= 4 and t.startswith(v)) or _stem(v) == _stem(t) and len(t) >= 4:
                    idf[v] = max(idf.get(v, 0), 0.7 * math.log(1 + (n - df[v] + 0.5) / (df[v] + 0.5)))
    scored = []
    for i, c in enumerate(idx["chunks"]):
        s = 0.0
        for t, w in idf.items():
            f = c["tf"].get(t)
            if f:
                s += w * f * (K1 + 1) / (f + K1 * (1 - B + B * c["len"] / avg))
        if s > 0:
            scored.append((s, i))
    scored.sort(reverse=True)
    res = []
    for s, i in scored[: max(1, min(int(k), 30))]:
        c = idx["chunks"][i]
        res.append({"id": f"{c['file']}#{c['n']}", "file": c["file"], "chunk": c["n"], "score": round(s, 3), "snippet": _snippet(c["text"], terms)})
    return {"query": query, "results": res}


def _stem(w: str) -> str:
    for suf in ("ements", "ement", "ations", "ation", "ing", "es", "s", "x", "e"):
        if w.endswith(suf) and len(w) - len(suf) >= 4:
            return w[: -len(suf)]
    return w


def _snippet(text: str, terms: list[str]) -> str:
    low = unicodedata.normalize("NFKD", text.lower())
    low = "".join(ch for ch in low if not unicodedata.combining(ch))
    pos = min((p for p in (low.find(t) for t in terms) if p >= 0), default=0) if len(low) == len(text) else 0
    start = max(0, pos - 80)
    s = text[start:start + 260].replace("\n", " ")
    return ("…" if start else "") + s + ("…" if start + 260 < len(text) else "")


def chunk(base: str, file: str, n: int) -> dict:
    for c in _load(base)["chunks"]:
        if c["file"] == file and c["n"] == int(n):
            return {"file": file, "chunk": c["n"], "text": c["text"]}
    raise ValueError("passage introuvable")


def document_text(base: str, file: str) -> dict:
    parts = [c["text"] for c in _load(base)["chunks"] if c["file"] == file]
    if not parts:
        raise ValueError("document sans texte indexé")
    return {"file": file, "text": "\n\n".join(parts)[:60000]}


def capabilities() -> dict:
    try:
        import pypdf  # noqa: F401
        pdf = True
    except ImportError:
        pdf = bool(shutil.which("pdftotext"))
    return {"pdf": pdf, "ocr": bool(shutil.which("tesseract"))}
