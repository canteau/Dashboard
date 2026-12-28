"""Tuile Chat : conversation avec le LLM actif (local embarqué ou API), éventuellement appuyée sur un MCP en LECTURE SEULE.

- Sans MCP : le LLM répond seul (aucun outil, aucun appel réseau autre que le moteur choisi).
- Avec MCP : la dernière question est exécutée par `mcp_chat.run` (outils en lecture seule, retours nettoyés par
  `injection_guard.sanitize`, réponse rejetée si le modèle n'a rien lu) ; l'historique récent est joint comme contexte.
"""
import asyncio
import re

import injection_guard
import llm_activity
import mcp_chat
from runner import SkillError, _chat

MAX_TURNS = 12          # messages d'historique renvoyés au modèle
MAX_ROWS = 50           # lignes de données conservées sous une réponse
MAX_CHARS = 6000        # taille maximale d'un message conservé
SYSTEM = ("Tu es l'assistant du Dashboard. Réponds en français (ou dans la langue de l'utilisateur), "
          "de façon concise et exacte ; si tu ne sais pas, dis-le sans inventer.")

# Politesses et vérifications de fonctionnement : inutile (et trompeur) de lancer un outil pour y répondre.
SMALLTALK = re.compile(
    r"^\W*(bonjour|salut|coucou|hello|hi|merci(?: beaucoup)?|ok|test|ça va|ca va|"
    r"tu (?:fonctionnes?|marches?|es là|es la|m'entends|me reçois|me recois)|est-ce que (?:ça|ca) (?:marche|fonctionne)|"
    r"(?:ça|ca) (?:marche|fonctionne)(?: bien)?|are you (?:there|working)|can you hear me)\W*$", re.I)


def is_smalltalk(text: str) -> bool:
    return len(text) <= 40 and bool(SMALLTALK.match(text.strip()))


def clean_history(raw) -> list[dict]:
    """Ne garde que des messages user/assistant textuels, bornés (l'interface n'est pas fiable)."""
    out = []
    for m in raw if isinstance(raw, list) else []:
        if isinstance(m, dict) and m.get("role") in ("user", "assistant") and isinstance(m.get("content"), str) and m["content"].strip():
            out.append({"role": m["role"], "content": m["content"][:MAX_CHARS]})
    return out[-MAX_TURNS:]


async def reply(messages, mcp: str | None = None) -> dict:
    history = clean_history(messages)
    if not history or history[-1]["role"] != "user":
        raise SkillError("aucune question à traiter")
    if mcp and not is_smalltalk(history[-1]["content"]):
        context = "\n".join(f"{'Utilisateur' if m['role'] == 'user' else 'Assistant'} : {m['content'][:600]}" for m in history[:-1][-4:])
        request = (f"Conversation précédente (contexte) :\n{context}\n\n" if context else "") + "Question : " + history[-1]["content"]
        res = await mcp_chat.run(mcp, request, allow_write=False, limit=10)
        steps = [{"tool": s["tool"], "error": s["error"]} for s in res.get("steps", [])]
        # Données lues (tableau/graphique) et images, affichées sous la réponse ; bornées pour ne pas alourdir la sauvegarde
        return {"answer": res["answer"], "mcp": mcp, "steps": steps, "raw": (res.get("raw") or [])[:MAX_ROWS], "images": res.get("images", [])}
    llm_activity.origin.set("chat")
    msg = await asyncio.to_thread(_chat, [{"role": "system", "content": SYSTEM + injection_guard.SYSTEM_RULE}] + history, [])
    return {"answer": (msg.get("content") or "").strip(), "mcp": None, "steps": []}
