"""LLM local embarqué (llama.cpp en processus). Aucun service externe requis.

Config (env) : LLM_MODEL_PATH (défaut models/qwen2.5-3b-instruct-q4_k_m.gguf), LLM_CTX (défaut 8192),
LLM_THREADS (défaut : réglage de l'interface, sinon coeurs - 2). Modèle à télécharger avec `python download_model.py`.
"""
import json
import os
import re
import sys
import threading
from pathlib import Path

import tls_certs  # noqa: F401  (certificats HTTPS du Python embarqué Windows)

MODELS_DIR = Path(__file__).parent / "models"
# Modèles locaux proposés par le menu LLM (GGUF Q4_K_M, téléchargés à la demande).
MODELS = {
    "3b": {"label": "Qwen 2.5 3B (qualité)", "file": "qwen2.5-3b-instruct-q4_k_m.gguf", "mb": 2000,
           "url": "https://huggingface.co/Qwen/Qwen2.5-3B-Instruct-GGUF/resolve/main/qwen2.5-3b-instruct-q4_k_m.gguf"},
    "1.5b": {"label": "Qwen 2.5 1.5B (rapide, ~2x)", "file": "qwen2.5-1.5b-instruct-q4_k_m.gguf", "mb": 1100,
             "url": "https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/main/qwen2.5-1.5b-instruct-q4_k_m.gguf"},
}
DEFAULT_MODEL = MODELS_DIR / MODELS["3b"]["file"]
_lock = threading.Lock()  # llama.cpp n'est pas thread-safe : une inférence à la fois
_llm = None
_loaded = None  # (chemin, couches GPU) du modèle en mémoire : un changement de réglage le recharge à chaud


def selected() -> str:
    import llm_config
    k = llm_config.load()["local_model"]
    return k if k in MODELS else "3b"


def model_path() -> Path:
    if os.environ.get("LLM_MODEL_PATH"):
        return Path(os.environ["LLM_MODEL_PATH"])
    return MODELS_DIR / MODELS[selected()]["file"]


def label() -> str:
    return "Qwen 2.5 " + selected().upper() if not os.environ.get("LLM_MODEL_PATH") else model_path().name


def gpu_supported() -> bool:
    """Ce build de llama.cpp sait-il déléguer au GPU (Vulkan, CUDA, Metal...) ? Sinon il faut le recompiler : redémarrage."""
    if sys.platform == "win32":  # pas de Vulkan sous Windows : CPU seul, l'option GPU n'est pas proposée
        return False
    try:
        import llama_cpp
        return bool(llama_cpp.llama_supports_gpu_offload())
    except Exception:
        return False


def _gpu_layers() -> int:
    import llm_config
    return -1 if llm_config.load()["local_gpu"] and gpu_supported() else 0


def _threads() -> int:
    import llm_config
    return llm_config.threads()


def _load():
    global _llm, _loaded
    want = (str(model_path()), _gpu_layers(), _threads())
    if _llm is not None and _loaded != want:  # modèle ou accélération changés dans le menu : rechargement à chaud
        _llm = None
        import gc
        gc.collect()
    if _llm is None:
        path = model_path()
        if not path.is_file():
            raise FileNotFoundError(f"Modèle absent : {path} (le télécharger depuis le menu LLM)")
        from llama_cpp import Llama

        _llm = Llama(
            model_path=str(path),
            n_ctx=int(os.environ.get("LLM_CTX", 8192)),
            n_threads=want[2],
            n_gpu_layers=want[1],
            verbose=False,
        )
        _loaded = want
    return _llm


def repair_partial() -> list[str]:
    """Un .gguf tronqué (téléchargement coupé) empêche le chargement : il redevient un .part que le téléchargement reprend."""
    fixed = []
    for m in MODELS.values():
        f = MODELS_DIR / m["file"]
        if f.is_file() and f.stat().st_size < m["mb"] * 1048576 * 0.9:
            f.replace(f.with_suffix(".part"))
            fixed.append(m["file"])
    return fixed


def _md5(path: Path) -> str:
    import hashlib
    h = hashlib.md5()  # simple contrôle d'intégrité du fichier local, pas de sécurité
    with open(path, "rb") as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def write_md5(path: Path) -> None:
    """Empreinte du modèle (fichier voisin `<modèle>.md5` : « md5 taille ») : écrite à la fin du téléchargement."""
    path.with_name(path.name + ".md5").write_text(f"{_md5(path)} {path.stat().st_size}\n", encoding="utf-8")


def verify_models() -> dict[str, str]:
    """Contrôle chaque modèle présent au démarrage : « ok », « cree » (ancien modèle sans empreinte : elle est créée) ou « corrompu » (fichier supprimé :
    le menu LLM propose de le retélécharger). Taille d'abord (instantané), puis MD5 (quelques secondes pour 1 à 2 Go)."""
    out = {}
    for k, m in MODELS.items():
        f = MODELS_DIR / m["file"]
        sig = f.with_name(f.name + ".md5")
        if not f.is_file():
            continue
        try:
            if not sig.is_file():
                write_md5(f)
                out[k] = "cree"
                continue
            want_md5, _, want_size = sig.read_text(encoding="utf-8").strip().partition(" ")
            if str(f.stat().st_size) != want_size or _md5(f) != want_md5:
                f.unlink()
                sig.unlink()
                out[k] = "corrompu"
                print(f"[llm] modèle {m['file']} corrompu (empreinte différente) : supprimé", file=sys.stderr, flush=True)
            else:
                out[k] = "ok"
        except OSError as e:
            print(f"[llm] contrôle de {m['file']} impossible : {e}", file=sys.stderr, flush=True)
    return out


# ---- Téléchargement des modèles (fil d'arrière-plan, reprise possible) ----
download_state = {"key": "", "done": 0, "total": 0, "error": "", "running": False}


def download(key: str) -> None:
    if key not in MODELS:
        raise ValueError(f"modèle inconnu : {key}")
    if download_state["running"]:
        return
    repair_partial()
    dest = MODELS_DIR / MODELS[key]["file"]
    if dest.is_file():
        return
    download_state.update(key=key, done=0, total=0, error="", running=True)

    def work():
        import urllib.request
        try:
            MODELS_DIR.mkdir(exist_ok=True)
            tmp = dest.with_suffix(".part")
            have = tmp.stat().st_size if tmp.exists() else 0
            req = urllib.request.Request(MODELS[key]["url"], headers={"Range": f"bytes={have}-"} if have else {})
            with urllib.request.urlopen(req, timeout=60) as r, open(tmp, "ab" if have else "wb") as f:
                length = int(r.headers.get("Content-Length") or 0)
                download_state.update(done=have, total=have + length)
                while chunk := r.read(1 << 20):
                    f.write(chunk)
                    download_state["done"] += len(chunk)
            if download_state["total"] and download_state["done"] < download_state["total"]:
                raise OSError("téléchargement interrompu, relancez-le pour le reprendre")
            tmp.rename(dest)
            write_md5(dest)
        except Exception as e:  # noqa: BLE001 - affiché dans le panneau
            download_state["error"] = str(e)
        finally:
            download_state["running"] = False

    threading.Thread(target=work, daemon=True).start()


def models_info() -> list[dict]:
    repair_partial()
    return [{"id": k, "label": m["label"], "present": (MODELS_DIR / m["file"]).is_file(), "mb": m["mb"]} for k, m in MODELS.items()]


def unload() -> None:
    """Libère le modèle local de la mémoire (quand un LLM distant est actif et que le secours local est désactivé)."""
    global _llm
    with _lock:
        if _llm is not None:
            _llm = None
            import gc
            gc.collect()


_CALL = re.compile(r"<tool_call>\s*(\{.*?\})\s*</tool_call>", re.S)


def _to_prompt_messages(messages: list[dict], tools: list[dict]) -> list[dict]:
    """Format Hermes/Qwen : outils dans le prompt système, appels en <tool_call>, résultats en <tool_response>.

    On le fait nous-mêmes (au lieu du function-calling de llama-cpp) : bien plus fiable avec un petit modèle.
    """
    out = []
    for m in messages:
        role, content = m["role"], m.get("content") or ""
        if role == "system" and tools:
            specs = "\n".join(json.dumps(t, ensure_ascii=False) for t in tools)
            content += (
                "\n\n# Outils\nTu peux appeler ces fonctions :\n<tools>\n" + specs + "\n</tools>\n"
                "Pour appeler une fonction, réponds UNIQUEMENT avec :\n"
                '<tool_call>\n{"name": <nom>, "arguments": <objet JSON>}\n</tool_call>'
            )
        elif role == "assistant" and m.get("tool_calls"):
            calls = []
            for c in m["tool_calls"]:
                args = c["function"]["arguments"]
                args = json.loads(args) if isinstance(args, str) else args
                calls.append("<tool_call>\n" + json.dumps({"name": c["function"]["name"], "arguments": args},
                                                            ensure_ascii=False) + "\n</tool_call>")
            content = (content + "\n" if content else "") + "\n".join(calls)
        elif role == "tool":
            role, content = "user", f"<tool_response>\n{content}\n</tool_response>"
        out.append({"role": role, "content": content})
    return out


def chat(messages: list[dict], tools: list[dict]) -> dict:
    """Retourne le message assistant (format OpenAI : content, tool_calls)."""
    with _lock:
        llm = _load()
        res = llm.create_chat_completion(messages=_to_prompt_messages(messages, tools),
                                         temperature=0, max_tokens=2048)
    text = res["choices"][0]["message"]["content"] or ""
    calls = []
    for i, m in enumerate(_CALL.finditer(text)):
        try:
            c = json.loads(m.group(1))
            calls.append({"id": f"call_{i}", "type": "function",
                          "function": {"name": c["name"], "arguments": json.dumps(c.get("arguments", {}))}})
        except (json.JSONDecodeError, KeyError):
            continue
    if not calls and tools:
        # Un 3B oublie parfois les balises <tool_call> : on accepte un objet JSON nu {"name", "arguments"} d'un outil connu.
        names = {t["function"]["name"] for t in tools}
        bare = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.strip())
        start = bare.find("{")  # tolère du texte parasite avant le JSON (ex. « > {...} »)
        if start >= 0:
            try:
                c, _ = json.JSONDecoder().raw_decode(bare[start:])
                if isinstance(c, dict) and c.get("name") in names:
                    calls.append({"id": "call_0", "type": "function",
                                  "function": {"name": c["name"], "arguments": json.dumps(c.get("arguments", {}))}})
            except json.JSONDecodeError:
                pass
    if calls:
        return {"role": "assistant", "content": None, "tool_calls": calls}
    return {"role": "assistant", "content": text}
