# MCP Desktop Control

Serveur MCP pour piloter la souris, le clavier et faire des captures d'ecran.

## Ce que fait le serveur

- deplacer la souris et cliquer
- scroller
- taper du texte
- envoyer une touche ou un raccourci clavier
- capturer l'ecran en PNG (chemin fichier + base64 pour l'agent)

## Compatibilite

- Windows: oui
- Linux: oui (session graphique requise)
- macOS: oui

## Installation

```bash
python -m venv .venv
source .venv/bin/activate
pip install -U pip
pip install -e .
```

## Securite (obligatoire)

Le serveur n'autorise aucune action tant que la variable suivante n'est pas active:

```bash
export MCP_DESKTOP_ENABLE=1
```

Sans cette variable, tous les outils renvoient une erreur.

## Lancer le serveur

```bash
mcp-desktop-control
```

## Agent vision multi-modeles (Claude / Copilot-compatible / Ollama)

L'orchestrateur `mcp-vision-agent` capture l'ecran, demande au modele une suite d'actions JSON, puis execute les tools MCP.

Commande commune:

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider <provider> --goal "<objectif>"
```

Providers:
- `claude`
- `copilot` (alias OpenAI-compatible, ex: GitHub Models)
- `openai-compatible`
- `ollama` (offline local, ex: LLaVA)

Exemple rapide:

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider ollama --goal "ouvrir google.fr dans le navigateur"
```

Voir la doc detaillee: `docs/vision-agent-setup.md`.

## Exemple de configuration MCP (client JSON)

```json
{
  "mcpServers": {
    "desktop-control": {
      "command": "mcp-desktop-control",
      "env": {
        "MCP_DESKTOP_ENABLE": "1"
      }
    }
  }
}
```

Cette configuration est utilisable dans **Claude Desktop** et **Copilot Desktop** (section MCP servers de chaque application).

## Outils exposes

- `screen_info`
- `mouse_move`
- `mouse_click`
- `mouse_scroll`
- `keyboard_type`
- `keyboard_press`
- `keyboard_hotkey`
- `focus_window`
- `keyboard_type_in_window`
- `ui_context`
- `capture_screen`

## Notes de robustesse

- `pyautogui.FAILSAFE=true`: deplacer la souris dans un coin de l'ecran declenche un arret de securite.
- Les actions sont serialisees via un verrou pour eviter des interactions concurrentes instables.
- Le focus applicatif est verifie via `focus_window` (echec explicite si la fenetre cible n'est pas active).

## Modele de menace (qui peut l'exploiter)

Peuvent l'exploiter:
1. toi, via Claude Desktop / Copilot Desktop configures avec ce MCP;
2. tout agent IA auquel ces apps donnent acces au serveur `desktop-control`;
3. tout processus local capable de lancer le binaire avec `MCP_DESKTOP_ENABLE=1`.

Ne peut pas l'exploiter directement:
1. un acteur Internet externe, tant que le serveur reste local et non expose publiquement.

## Specification detaillee

Voir `docs/mcp-desktop-control-spec.md`.
