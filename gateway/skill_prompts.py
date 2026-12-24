"""Prompts de Skills modifiables depuis la tuile.

Seul le TEXTE d'instructions (corps du SKILL.md) est surchargeable, dans `data/skill_prompts.json`. Le frontmatter
(liste blanche d'outils MCP, max_steps) et schema.json restent ceux du dossier du skill : modifier le prompt ne peut donc
ni élargir les outils accessibles au LLM, ni changer le format de sortie. Le SKILL.md d'origine n'est jamais modifié.
"""
import hashlib
import json
import os
from pathlib import Path

FILE = Path(__file__).parent / "data" / "skill_prompts.json"
MAX_LEN = 8000


def _load() -> dict:
    try:
        d = json.loads(FILE.read_text(encoding="utf-8"))
        return d if isinstance(d, dict) else {}
    except (OSError, ValueError):
        return {}


def get(name: str) -> str | None:
    p = _load().get(name)
    return p if isinstance(p, str) and p.strip() else None


def _write(d: dict) -> None:
    FILE.parent.mkdir(exist_ok=True)
    tmp = FILE.with_suffix(".tmp")
    tmp.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    os.replace(tmp, FILE)


def save(name: str, prompt: str) -> None:
    prompt = (prompt or "").strip()
    if not prompt:
        raise ValueError("le prompt ne peut pas être vide (utilise « Réinitialiser » pour revenir à l'original)")
    if len(prompt) > MAX_LEN:
        raise ValueError(f"prompt trop long ({len(prompt)} > {MAX_LEN} caractères)")
    d = _load()
    d[name] = prompt
    _write(d)


def reset(name: str) -> None:
    d = _load()
    if d.pop(name, None) is not None:
        _write(d)


def digest(name: str) -> str:
    """Empreinte du prompt personnalisé (vide si aucun) : entre dans la clé de cache, un prompt modifié invalide les résultats."""
    p = get(name)
    return hashlib.sha1(p.encode()).hexdigest()[:8] if p else ""
