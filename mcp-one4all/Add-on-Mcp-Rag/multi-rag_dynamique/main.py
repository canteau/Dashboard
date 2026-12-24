"""
Point d'entrée CLI du système Multi-RAG Dynamique.

Usage :
  python main.py build --root /chemin/du/projet
  python main.py ask  --root /chemin/du/projet "Comment fonctionne la gestion des erreurs ?"
  python main.py chat --root /chemin/du/projet
  python main.py info --root /chemin/du/projet
"""

from __future__ import annotations

import json
import os
import sys
import time
from pathlib import Path

import click
from rich.console import Console
from rich.panel import Panel
from rich.table import Table
from rich.markdown import Markdown
from rich import print as rprint

# Ajout du répertoire courant au path Python
sys.path.insert(0, str(Path(__file__).parent))

from core.registry import DynamicIndexRegistry, DEFAULT_EXTENSIONS, DEFAULT_SKIP_DIRS
from core.orchestrator import MultiRAGOrchestrator
from config.settings import Settings, ALLIANCE_PRESET

console = Console()


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _build_registry(root: str, settings: Settings, folders: list[str] | None) -> DynamicIndexRegistry:
    extensions = DEFAULT_EXTENSIONS | {e for e in settings.extra_extensions}
    skip_dirs = DEFAULT_SKIP_DIRS | set(settings.extra_skip_dirs)

    registry = DynamicIndexRegistry(
        root_path=root,
        extensions=extensions,
        skip_dirs=skip_dirs,
        max_file_kb=settings.max_file_kb,
        verbose=settings.verbose,
    )

    target_folders = folders or settings.index_folders or None

    with console.status("[bold cyan]Construction des index BM25…"):
        t0 = time.time()
        registry.build(folders=target_folders)
        elapsed = time.time() - t0

    total_docs = sum(e.doc_count for e in registry.catalog.values())
    console.print(
        f"[green]✓[/green] {len(registry.catalog)} index construits — "
        f"{total_docs} documents en {elapsed:.1f}s"
    )
    return registry


# ---------------------------------------------------------------------------
# CLI
# ---------------------------------------------------------------------------

@click.group()
def cli():
    """Multi-RAG Dynamique — Orchestrateur BM25 + Claude."""
    pass


@cli.command()
@click.option("--root", default=".", help="Répertoire racine du projet à indexer")
@click.option("--folder", "-f", multiple=True, help="Dossiers spécifiques à indexer (répétable)")
@click.option("--save-catalog", is_flag=True, help="Sauvegarde le catalogue en catalog.json")
@click.option("--verbose", is_flag=True)
def build(root, folder, save_catalog, verbose):
    """Construit les index BM25 et affiche le catalogue."""
    settings = Settings.load()
    settings.verbose = verbose or settings.verbose

    registry = _build_registry(root, settings, list(folder) or None)

    # Tableau de synthèse
    table = Table(title="Catalogue des index", show_lines=True)
    table.add_column("Index", style="cyan bold")
    table.add_column("Fichiers", justify="right")
    table.add_column("Extensions")
    table.add_column("Chemin")

    for name, entry in sorted(registry.catalog.items()):
        exts = " ".join(entry.file_extensions[:6])
        table.add_row(name, str(entry.doc_count), exts, entry.folder_path)

    console.print(table)

    if save_catalog:
        registry.save_catalog("catalog.json")
        console.print("[dim]→ catalog.json sauvegardé[/dim]")


@cli.command()
@click.argument("question")
@click.option("--root", default=".", help="Répertoire racine du projet")
@click.option("--folder", "-f", multiple=True, help="Dossiers à indexer")
@click.option("--model", default=None, help="Modèle Claude (ex: claude-opus-4-8)")
@click.option("--stream/--no-stream", default=True, help="Streaming de la réponse")
@click.option("--verbose", is_flag=True)
def ask(question, root, folder, model, stream, verbose):
    """Pose une question au système Multi-RAG."""
    settings = Settings.load()
    settings.verbose = verbose or settings.verbose
    if model:
        settings.model = model

    registry = _build_registry(root, settings, list(folder) or None)

    orchestrator = MultiRAGOrchestrator(
        registry=registry,
        model=settings.model,
        verbose=verbose,
    )

    console.print(Panel(f"[bold]{question}[/bold]", title="Question", border_style="blue"))

    if stream:
        console.print("\n[bold green]Réponse :[/bold green]\n")
        full = ""
        for chunk in orchestrator.ask_stream(question):
            console.print(chunk, end="")
            full += chunk
        console.print()
    else:
        with console.status("[cyan]Analyse en cours…"):
            answer = orchestrator.ask(question)
        console.print(Panel(Markdown(answer), title="Réponse", border_style="green"))


@cli.command()
@click.option("--root", default=".", help="Répertoire racine du projet")
@click.option("--folder", "-f", multiple=True)
@click.option("--model", default=None)
@click.option("--verbose", is_flag=True)
def chat(root, folder, model, verbose):
    """Mode chat interactif — sessions multi-tours avec mémoire de conversation."""
    settings = Settings.load()
    settings.verbose = verbose
    if model:
        settings.model = model

    registry = _build_registry(root, settings, list(folder) or None)
    orchestrator = MultiRAGOrchestrator(
        registry=registry,
        model=settings.model,
        verbose=verbose,
    )

    console.print(
        Panel(
            "[bold cyan]Multi-RAG Chat[/bold cyan]\n"
            f"Projet : [yellow]{root}[/yellow]  |  "
            f"Model : [yellow]{settings.model}[/yellow]\n"
            "[dim]Tapez 'quit' ou Ctrl+C pour quitter.[/dim]",
            border_style="cyan",
        )
    )

    while True:
        try:
            question = console.input("\n[bold blue]Vous :[/bold blue] ").strip()
        except (KeyboardInterrupt, EOFError):
            console.print("\n[dim]Au revoir.[/dim]")
            break

        if not question:
            continue
        if question.lower() in {"quit", "exit", "q"}:
            console.print("[dim]Au revoir.[/dim]")
            break

        console.print("\n[bold green]Assistant :[/bold green]")
        for chunk in orchestrator.ask_stream(question):
            console.print(chunk, end="")
        console.print()


@cli.command()
@click.option("--root", default=".", help="Répertoire racine du projet")
@click.option("--folder", "-f", multiple=True)
def info(root, folder, verbose=False):
    """Affiche les informations détaillées du catalogue sans lancer Claude."""
    settings = Settings.load()
    settings.verbose = False

    registry = _build_registry(root, settings, list(folder) or None)
    console.print(registry.get_catalog_json())


@cli.command()
@click.option("--preset", default="alliance", help="Preset à utiliser (alliance)")
def init_config(preset):
    """Génère un fichier settings.json à partir d'un preset."""
    from config.settings import CONFIG_FILE

    presets = {"alliance": ALLIANCE_PRESET}
    data = presets.get(preset, {})
    if not data:
        console.print(f"[red]Preset inconnu : {preset}[/red]")
        return

    CONFIG_FILE.write_text(
        json.dumps(data, ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    console.print(f"[green]✓[/green] {CONFIG_FILE} créé avec le preset '{preset}'")


# ---------------------------------------------------------------------------

if __name__ == "__main__":
    cli()
