"""
Boucle de raisonnement ReAct — Claude comme orchestrateur.
Gère le cycle : question → appel outil → observation → réponse finale.
"""

from __future__ import annotations

import json
from typing import Iterator

import anthropic
from rich.console import Console
from rich.panel import Panel
from rich.syntax import Syntax
from rich.markdown import Markdown

from core.registry import DynamicIndexRegistry
from tools.rag_tools import TOOL_DEFINITIONS, ToolExecutor

console = Console()

# Modèle Claude recommandé (peut être surchargé)
DEFAULT_MODEL = "claude-sonnet-4-6"
MAX_ITERATIONS = 10   # Garde-fou anti-boucle infinie


SYSTEM_PROMPT_TEMPLATE = """Tu es un assistant expert en analyse de code et de documentation.
Tu as accès à un système Multi-RAG dynamique : les fichiers du projet sont indexés par dossier via BM25.

## Catalogue des index disponibles
{catalog}

## Stratégie de recherche
1. Commence TOUJOURS par `list_indexes` si tu ne connais pas encore la structure.
2. Utilise `search_index` pour localiser les fichiers pertinents.
3. Utilise `read_file` pour lire le contenu des fichiers trouvés.
4. Si la question couvre plusieurs domaines, utilise `multi_search` pour interroger plusieurs index en parallèle.
5. Utilise `grep_in_index` pour des recherches de patterns exacts (noms de fonctions, constantes).
6. Construis ta réponse uniquement à partir des fichiers réellement lus.
7. Cite toujours les fichiers sources dans ta réponse.

## Règles
- Ne réponds JAMAIS de mémoire sans avoir cherché dans les index.
- Si tu n'as pas trouvé de résultat pertinent, dis-le explicitement.
- Adapte la profondeur de recherche à la complexité de la question.
"""


class MultiRAGOrchestrator:
    """
    Orchestrateur principal.
    Gère la boucle ReAct (Reason → Act → Observe) avec Claude.
    """

    def __init__(
        self,
        registry: DynamicIndexRegistry,
        model: str = DEFAULT_MODEL,
        api_key: str | None = None,
        verbose: bool = False,
    ):
        self.registry = registry
        self.executor = ToolExecutor(registry)
        self.model = model
        self.verbose = verbose
        self.client = anthropic.Anthropic(api_key=api_key)  # None → lit ANTHROPIC_API_KEY

    def _build_system_prompt(self) -> str:
        return SYSTEM_PROMPT_TEMPLATE.format(
            catalog=self.registry.get_catalog_json()
        )

    def ask(self, question: str) -> str:
        """
        Pose une question et retourne la réponse finale (texte).
        Exécute la boucle ReAct complète.
        """
        messages: list[dict] = [{"role": "user", "content": question}]
        system = self._build_system_prompt()

        for iteration in range(MAX_ITERATIONS):
            if self.verbose:
                console.rule(f"[dim]Itération {iteration + 1}")

            response = self.client.messages.create(
                model=self.model,
                max_tokens=4096,
                system=system,
                tools=TOOL_DEFINITIONS,
                messages=messages,
            )

            # Ajouter la réponse de l'assistant à l'historique
            messages.append({"role": "assistant", "content": response.content})

            # Si Claude a terminé sans appel d'outil
            if response.stop_reason == "end_turn":
                return self._extract_text(response.content)

            # Traiter les appels d'outils
            if response.stop_reason == "tool_use":
                tool_results = []
                for block in response.content:
                    if block.type != "tool_use":
                        continue

                    if self.verbose:
                        console.print(
                            f"[cyan]→ Tool:[/cyan] [bold]{block.name}[/bold]  "
                            f"[dim]{json.dumps(block.input)[:120]}[/dim]"
                        )

                    result_str = self.executor.execute(block.name, block.input)

                    if self.verbose:
                        console.print(f"[green]← Result:[/green] {result_str[:200]}…")

                    tool_results.append({
                        "type": "tool_result",
                        "tool_use_id": block.id,
                        "content": result_str,
                    })

                messages.append({"role": "user", "content": tool_results})
                continue

            # Cas inattendu
            break

        return self._extract_text(response.content) if response else "Limite d'itérations atteinte."

    def ask_stream(self, question: str) -> Iterator[str]:
        """
        Version streaming : yield les chunks de texte au fur et à mesure.
        La boucle ReAct est gérée de manière transparente.
        """
        messages: list[dict] = [{"role": "user", "content": question}]
        system = self._build_system_prompt()

        for _ in range(MAX_ITERATIONS):
            with self.client.messages.stream(
                model=self.model,
                max_tokens=4096,
                system=system,
                tools=TOOL_DEFINITIONS,
                messages=messages,
            ) as stream:
                collected_content = []
                stop_reason = None

                for event in stream:
                    # Streaming du texte final
                    if hasattr(event, "type"):
                        if event.type == "content_block_delta":
                            delta = event.delta
                            if hasattr(delta, "text"):
                                yield delta.text

                final = stream.get_final_message()
                messages.append({"role": "assistant", "content": final.content})
                stop_reason = final.stop_reason

                if stop_reason == "end_turn":
                    return

                if stop_reason == "tool_use":
                    tool_results = []
                    for block in final.content:
                        if block.type != "tool_use":
                            continue
                        result_str = self.executor.execute(block.name, block.input)
                        tool_results.append({
                            "type": "tool_result",
                            "tool_use_id": block.id,
                            "content": result_str,
                        })
                    messages.append({"role": "user", "content": tool_results})
                    continue

                return

    @staticmethod
    def _extract_text(content: list) -> str:
        parts = []
        for block in content:
            if hasattr(block, "text"):
                parts.append(block.text)
        return "\n".join(parts)
