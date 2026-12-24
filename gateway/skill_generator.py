"""Générateur de Skills : écrit un dossier `skills/<nom>/` (SKILL.md + schema.json + scripts/) à partir d'un prompt et d'outils MCP.

Garde-fous :
- le nom est un slug strict (aucun chemin possible) et ne peut pas écraser un skill existant ;
- seuls des outils MCP EXISTANTS et en LECTURE SEULE peuvent être autorisés (les skills sont lecture seule par construction) ;
- les dossiers générés portent un marqueur `.generated` : seuls eux peuvent être supprimés physiquement (jamais un skill livré
  avec le projet, comme mail-prioritizer).
"""
import json
import re
import shutil
import time
from pathlib import Path

import mcp_catalog
import mcp_chat
import skill_prompts

SKILLS_DIR = Path(__file__).parent / "skills"
MARKER = ".generated"
NAME_RE = re.compile(r"^[a-z0-9][a-z0-9-]{1,39}$")
MAX_PROMPT = skill_prompts.MAX_LEN

# Schéma de sortie commun : ce que SkillTile sait afficher (carte = subject + summary, couleur = priority).
SCHEMA = {
    "type": "object", "required": ["items"],
    "properties": {"items": {"type": "array", "items": {
        "type": "object", "required": ["id", "subject", "summary"],
        "properties": {"id": {"type": "string"}, "subject": {"type": "string"},
                       "priority": {"enum": ["high", "medium", "low"]}, "summary": {"type": "string"}}}}},
}

EXAMPLE = """Tu es un assistant de synthèse. Lecture seule : tu ne modifies, ne déplaces ni ne supprimes jamais rien.

Étapes :
1. Appelle `NOM_DE_L_OUTIL` UNE seule fois avec `limit` = 10.
2. Pour chaque élément, déduis la priorité d'après son titre et sa date :
   - `high` : demande d'action avec échéance, incident, élément bloquant.
   - `medium` : information utile, suivi normal.
   - `low` : notification automatique, élément sans enjeu.
3. N'utilise aucun autre outil. N'invente jamais d'élément : n'utilise que ce que l'outil a renvoyé.
4. `subject` : le titre de l'élément. `summary` : une phrase courte en français (max 140 caractères).
   `id` : copie exacte de l'identifiant de l'élément (ex. `id3`).
5. Trie les éléments : `high`, puis `medium`, puis `low`."""


class GenError(ValueError):
    pass


async def options() -> dict:
    mcps = await mcp_catalog.get_mcps()
    return {
        "example": EXAMPLE, "max_prompt": MAX_PROMPT,
        "mcps": [{"name": m["name"], "status": m["status"],
                  "tools": [{"name": t["name"], "description": (t["description"] or "")[:200], "read_only": mcp_chat.is_read_only(t["name"])}
                            for t in m["tools"]]} for m in mcps],
    }


async def create(d: dict) -> dict:
    name = str(d.get("name", "")).strip().lower()
    if not NAME_RE.match(name):
        raise GenError("nom invalide : 2 à 40 caractères, minuscules, chiffres et tirets (ex. synthese-du-jour)")
    target = (SKILLS_DIR / name).resolve()
    if target.parent != SKILLS_DIR.resolve() or target.exists():
        raise GenError(f"un skill « {name} » existe déjà")
    prompt = str(d.get("prompt", "")).strip()
    if not prompt:
        raise GenError("le prompt est vide")
    if len(prompt) > MAX_PROMPT:
        raise GenError(f"prompt trop long ({len(prompt)} > {MAX_PROMPT} caractères)")
    description = " ".join(str(d.get("description", "")).split())[:200] or f"Skill {name}"
    tools = [t for t in dict.fromkeys(d.get("tools") or []) if isinstance(t, str)]
    if not tools:
        raise GenError("choisis au moins un outil MCP")
    known = {t["name"]: t for m in await mcp_catalog.get_mcps() for t in m["tools"]}
    for t in tools:
        if t not in known:
            raise GenError(f"outil MCP inconnu : {t}")
        if not mcp_chat.is_read_only(t):
            raise GenError(f"outil non autorisé (il modifie des données) : {t}. Les skills sont en lecture seule.")
    try:
        steps = max(1, min(int(d.get("max_steps", 3)), 8))
    except (TypeError, ValueError):
        steps = 3
    detail_tool = str(d.get("detail_tool") or "")
    detail_arg = str(d.get("detail_arg") or "id").strip()
    if detail_tool and detail_tool not in tools:
        raise GenError("l'outil de détail doit faire partie des outils choisis")
    if detail_tool and not re.match(r"^[A-Za-z_][A-Za-z0-9_]*$", detail_arg):
        raise GenError("nom d'argument de détail invalide")
    front = ["---", f"name: {name}", f"description: {description}", "triggers: []", f"tools: {', '.join(tools)}", f"max_steps: {steps}"]
    if detail_tool:
        front += [f"detail_tool: {detail_tool}", f"detail_arg: {detail_arg}"]
    front.append("---")
    (target / "scripts").mkdir(parents=True)
    try:
        (target / "SKILL.md").write_text("\n".join(front) + "\n\n" + prompt + "\n", encoding="utf-8")
        (target / "schema.json").write_text(json.dumps(SCHEMA, ensure_ascii=False, indent=2), encoding="utf-8")
        (target / MARKER).write_text(json.dumps({"created": time.time()}), encoding="utf-8")
    except OSError:
        shutil.rmtree(target, ignore_errors=True)
        raise
    return {"name": name, "description": description, "generated": True}


def is_generated(name: str) -> bool:
    d = (SKILLS_DIR / name).resolve()
    return d.parent == SKILLS_DIR.resolve() and (d / MARKER).is_file()


def delete(name: str) -> dict:
    """Suppression PHYSIQUE du dossier du skill. Refusée pour un skill non généré."""
    if not NAME_RE.match(name or "") or not is_generated(name):
        raise GenError("seuls les skills créés avec le générateur peuvent être supprimés")
    shutil.rmtree((SKILLS_DIR / name).resolve())
    skill_prompts.reset(name)
    return {"deleted": name}
