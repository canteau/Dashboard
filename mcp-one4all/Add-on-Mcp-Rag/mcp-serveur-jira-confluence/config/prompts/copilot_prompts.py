"""
Prompts pour Copilot Local Agent

Ce fichier contient le template de prompt utilisé par l'agent Copilot local.
Le prompt est minimaliste car Copilot est capable d'inférer le comportement attendu.

Variables disponibles pour CONTEXT_PROMPT_TEMPLATE:
- tools_list: Liste formatée des outils MCP Confluence disponibles (str)
- user_question: Question posée par l'utilisateur (str)
"""

CONTEXT_PROMPT_TEMPLATE = """Tu as accès à des outils MCP Confluence. Voici les outils disponibles :

{tools_list}

Pour utiliser un outil, réponds avec le format JSON :
{{"tool": "nom_outil", "parameters": {{"param1": "valeur1", ...}}}}

Question de l'utilisateur : {user_question}
"""
