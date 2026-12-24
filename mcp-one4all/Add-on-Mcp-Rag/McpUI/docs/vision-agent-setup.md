# Vision Agent multi-provider (Claude, Copilot-compatible, Ollama offline)

Ce composant permet d'utiliser le meme flux d'automatisation UI avec plusieurs modeles.

## 1. Principe

Boucle unique:
1. `ui_context(include_base64=true)` prend un snapshot de l'ecran.
2. Le modele vision renvoie un JSON d'actions.
3. L'orchestrateur execute ces actions via les tools MCP.
4. Nouvelle capture, puis repetition jusqu'a `done=true`.

Le serveur desktop reste identique. Seul le provider IA change.

## 1.1 Cas cible: Claude Desktop + Copilot Desktop

Si tu utilises les deux applications:
1. Configure `mcp-desktop-control` dans les deux clients MCP.
2. Utilise le meme nom de serveur (`desktop-control`) pour garder les memes prompts/outils.
3. Ne depens pas d'Ollama pour ce mode (tu pourras l'activer plus tard sans changer le MCP).

Exemple de bloc MCP (a adapter dans chaque app):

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

## 2. Commande commune

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider <provider> --goal "<objectif>"
```

Providers disponibles:
- `claude`
- `copilot` (alias `openai-compatible`)
- `openai-compatible`
- `ollama` (offline local)

Options:
- `--max-steps` (defaut: 8)
- `--step-delay-ms` (defaut: 400)

## 2.1 Verification rapide de coherence

Verifier la commande exposee:

```bash
mcp-vision-agent --help
```

Smoke test non destructif (1 etape max):

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider ollama --goal "decrire l'ecran sans cliquer" --max-steps 1
```

## 3. Configuration Claude

Variables:

```bash
export ANTHROPIC_API_KEY="..."
export VISION_CLAUDE_MODEL="claude-sonnet-4-5"      # optionnel
export VISION_CLAUDE_BASE_URL="https://api.anthropic.com"  # optionnel
```

Execution:

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider claude --goal "ouvrir google.fr dans le navigateur"
```

Pour **Claude Desktop**, ce mode est utile si tu veux orchestrer depuis un terminal.
Sinon, le plus simple est d'utiliser directement les tools MCP dans Claude Desktop.

## 4. Configuration Copilot/GitHub Models (OpenAI-compatible)

Variables minimales:

```bash
export GITHUB_TOKEN="..."                            # ou VISION_OPENAI_API_KEY
export VISION_OPENAI_BASE_URL="https://models.inference.ai.azure.com"
export VISION_OPENAI_MODEL="gpt-4.1"
```

Execution:

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider copilot --goal "aller sur google.fr"
```

Pour **Copilot Desktop**, meme logique: MCP direct dans l'app pour les actions, et orchestrateur terminal seulement si tu veux une boucle autonome.

Notes:
- `copilot` et `openai-compatible` utilisent le meme adaptateur.
- Si tu as un endpoint OpenAI-compatible different, change `VISION_OPENAI_BASE_URL`.
- Priorite des tokens: `VISION_OPENAI_API_KEY` > `GITHUB_TOKEN` > `OPENAI_API_KEY`.

## 5. Configuration Llama offline via Ollama

Installer Ollama + modele vision (exemples):

```bash
ollama pull llava
```

Variables:

```bash
export VISION_OLLAMA_BASE_URL="http://127.0.0.1:11434"
export VISION_OLLAMA_MODEL="llava"
```

Execution:

```bash
MCP_DESKTOP_ENABLE=1 mcp-vision-agent --provider ollama --goal "ouvrir un onglet et taper google.fr"
```

## 6. Format JSON attendu du modele

Le modele doit retourner uniquement:

```json
{
  "done": false,
  "reason": "courte explication",
  "actions": [
    {"tool": "focus_window", "args": {"title_contains": "Chrome"}},
    {"tool": "keyboard_type_in_window", "args": {"title_contains": "Chrome", "text": "google.fr", "submit_enter": true}}
  ]
}
```

Tools acceptes:
- `focus_window`
- `keyboard_type_in_window`
- `keyboard_hotkey`
- `keyboard_press`
- `keyboard_type`
- `mouse_move`
- `mouse_click`
- `mouse_scroll`
- `capture_screen`

## 7. Bonnes pratiques de fiabilite

1. Toujours utiliser `focus_window` ou `keyboard_type_in_window` avant de taper.
2. Limiter le nombre d'actions par etape (deja borne a 3).
3. Garder `MCP_DESKTOP_ENABLE=1` uniquement pendant les tests.
4. Verrouiller ton poste de test (pas d'applications sensibles au premier plan).

## 8. Depannage rapide

- Erreur `Desktop control is disabled`: exporter `MCP_DESKTOP_ENABLE=1`.
- Erreur de focus: verifier le `title_contains` de la fenetre.
- Provider cloud en echec: verifier token + URL + modele.
- Ollama KO: verifier que `ollama serve` tourne et que le modele vision est installe.
