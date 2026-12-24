"""Options FastMCP communes aux MCP (spec MCP 2026-07-28).

cache_kwargs() : indications de cache `ttlMs` / `cacheScope` sur les resultats
de tools/list, prompts/list, resources/list, resources/read et server/discover
(la spec 2026-07-28 les demande aux serveurs). Un client qui les honore ne
re-demande pas la liste des outils tant que le TTL court. Sans effet (dict
vide) sous FastMCP 3, qui n'a pas ce parametre.

Reglage : variable MCP_CACHE_TTL (secondes ; 0 = desactive). Portee "private"
par defaut : la spec interdit de s'appuyer sur cacheScope seul pour la securite.
"""

import inspect
import json
import os


def cache_kwargs(default_ttl_seconds: int = 300, scope: str = "private") -> dict:
    try:
        from fastmcp import FastMCP
    except ImportError:
        return {}
    if "cache_ttl" not in inspect.signature(FastMCP.__init__).parameters:
        return {}
    try:
        ttl = int(os.environ.get("MCP_CACHE_TTL", default_ttl_seconds))
    except ValueError:
        ttl = default_ttl_seconds
    return {"cache_ttl": ttl, "cache_scope": scope} if ttl > 0 else {}


# --- semantique d'erreur des outils (spec 2026-07-28, server/tools) ---------
#
# La spec : les echecs d'un outil (API en erreur, validation, logique metier) doivent etre
# rapportes dans le resultat avec `isError: true`, pour que le client/LLM les traite comme
# des erreurs. Nos outils renvoient historiquement l'echec comme un succes :
#   - un dict {"error": "...", "status_code": ...}
#   - une chaine "[ERREUR] ..."
# Ce middleware les convertit en `isError: true` sans reecrire chaque outil ni perdre le
# contenu (message, status_code). Les outils qui levent une exception sont deja conformes.

_ERROR_PREFIXES = ("[ERREUR]", "[ERROR]")


def _text_is_failure(text: str) -> bool:
    """Chaine d'echec : prefixe "[ERREUR]" ou JSON {"error": ...} sans "success": true."""
    t = text.lstrip()
    if t.startswith(_ERROR_PREFIXES):
        return True
    if t.startswith("{"):
        try:
            data = json.loads(t)
        except ValueError:
            return False
        return isinstance(data, dict) and bool(data.get("error")) and data.get("success") is not True
    return False


def _is_failure(result) -> bool:
    sc = getattr(result, "structured_content", None)
    if isinstance(sc, dict):
        if sc.get("error") and sc.get("success") is not True:
            return True
        if set(sc) == {"result"} and isinstance(sc["result"], str):
            return _text_is_failure(sc["result"])
        return False
    for block in getattr(result, "content", None) or []:
        text = getattr(block, "text", None)
        if isinstance(text, str):
            return _text_is_failure(text)
    return False


def _message(result) -> str:
    return " ".join(
        getattr(block, "text", "") for block in getattr(result, "content", None) or []
    ).strip() or "tool error"


def install_error_semantics(mcp) -> None:
    """Ajoute le middleware a un FastMCP. Sans effet si l'API middleware est absente."""
    try:
        from fastmcp.exceptions import ToolError
        from fastmcp.server.middleware import Middleware
    except ImportError:
        return

    class ErrorSemanticsMiddleware(Middleware):
        async def on_call_tool(self, context, call_next):
            result = await call_next(context)
            if not _is_failure(result):
                return result
            if "is_error" in type(result).model_fields:  # FastMCP >= 4 : on garde tout le contenu
                return result.model_copy(update={"is_error": True})
            raise ToolError(_message(result))  # FastMCP 3 : ToolError -> isError

    mcp.add_middleware(ErrorSemanticsMiddleware())
