# Specification detaillee - MCP Desktop Control

## 1. Objectif

Fournir un serveur MCP qui expose un controle distant du poste local pour un agent IA:
- controle souris
- controle clavier
- capture d'ecran

Le serveur doit privilegier la robustesse, la simplicite d'exploitation et la securite operationnelle minimale.

## 2. Perimetre fonctionnel

### 2.1 Capacites incluses

1. Lire la taille ecran + position souris.
2. Deplacer la souris a une position absolue.
3. Cliquer avec bouton gauche/milieu/droite.
4. Scroller verticalement.
5. Taper du texte.
6. Envoyer une touche unitaire.
7. Envoyer un raccourci multi-touches.
8. Capturer l'ecran principal en PNG, avec option base64.
9. Prendre le focus d'une fenetre par titre partiel.
10. Focaliser puis saisir du texte dans la fenetre cible de facon atomique.
11. Exposer un contexte UI interpretable (fenetre active + souris + capture).

### 2.2 Hors perimetre actuel

1. Multi-moniteur cible explicite (monitor != principal).
2. Double buffer video/streaming live.
3. OCR ou vision embarquee.
4. Controle de fenetre applicative avance (resize, move, z-order detaille).
5. Mode headless sans session graphique.

## 3. Architecture technique

## 3.1 Stack

- Runtime: Python >= 3.10
- Protocole: MCP via `mcp.server.fastmcp.FastMCP`
- Automatisation entree utilisateur: `pyautogui`
- Capture ecran: `mss`
- Focus fenetre: `pywinctl`

## 3.2 Module principal

Fichier: `src/mcp_desktop_control/server.py`

Composants:
- `mcp = FastMCP("desktop-control")`
- verrou global `_ACTION_LOCK` pour serialiser les actions I/O humaines
- garde d'activation `_ensure_enabled()`
- helper `_focus_window_locked()` pour prise de focus verifiee
- handlers d'outils MCP exposes par decorators `@mcp.tool()`

## 3.3 Concurrence

Toutes les actions critiques souris/clavier/capture sont executees sous `_ACTION_LOCK`.
Objectif: eviter des actions concurrentes qui creent des comportements non deterministes sur le poste.

## 4. Modele de securite actuel

## 4.1 Activation explicite obligatoire

Variable d'environnement requise:

`MCP_DESKTOP_ENABLE=1` (ou `true|yes|on`)

Sans activation explicite, tout outil leve une erreur RuntimeError.

## 4.2 Failsafe PyAutoGUI

`pyautogui.FAILSAFE = True`:
deplacer la souris dans un coin d'ecran declenche une exception de securite PyAutoGUI.

## 4.3 Delai inter-actions

`pyautogui.PAUSE` configure via:

`MCP_DESKTOP_PYAUTOGUI_PAUSE` (defaut `0.05` seconde)

Permet d'ajuster la stabilite/performance selon la machine.

## 5. Contrat des outils MCP

## 5.1 `screen_info() -> {width, height, mouse_x, mouse_y}`

- Role: lire la resolution de l'ecran principal et la position courante du curseur.
- Erreurs:
  - RuntimeError si `MCP_DESKTOP_ENABLE` absent/invalide.

## 5.2 `mouse_move(x: int, y: int, duration_ms: int = 0) -> {mouse_x, mouse_y}`

- Role: deplacement absolu du curseur.
- Regles:
  - `duration_ms < 0` est ramene a `0`.
- Erreurs:
  - RuntimeError si serveur non active.
  - Exceptions PyAutoGUI (coordonnees invalides selon plateforme, failsafe, etc.).

## 5.3 `mouse_click(button="left", clicks=1, interval_ms=0) -> {status, button, clicks, mouse_x, mouse_y}`

- Role: clic simple ou multiple au point courant.
- Regles:
  - `clicks < 1` est ramene a `1`.
  - `interval_ms < 0` est ramene a `0`.
  - `button` autorise: `left|middle|right`.
- Erreurs:
  - RuntimeError si serveur non active.
  - Value/type errors si argument hors contrat.

## 5.4 `mouse_scroll(amount: int) -> {status}`

- Role: scroll vertical.
- Convention:
  - `amount > 0` vers le haut
  - `amount < 0` vers le bas

## 5.5 `keyboard_type(text: str, interval_ms=0) -> {typed_chars}`

- Role: saisie texte brute via layout clavier courant OS.
- Regles:
  - `interval_ms < 0` est ramene a `0`.
  - retour `typed_chars = len(text)`.

## 5.6 `keyboard_press(key: str) -> {pressed}`

- Role: envoyer une touche simple (`enter`, `esc`, `tab`, `f5`, etc.).

## 5.7 `keyboard_hotkey(keys: list[str]) -> {hotkey}`

- Role: envoyer une combinaison ordonnee de touches (`['ctrl','c']`).
- Regle:
  - liste vide interdite -> `ValueError`.

## 5.8 `capture_screen(include_base64=True, output_path=None) -> {path, width, height, mime_type, base64_png?}`

- Role: capture PNG de l'ecran principal.
- Ecriture:
  - chemin cible = `output_path` si fourni, sinon `tempdir/mcp-desktop-screen.png`.
  - creation automatique du repertoire parent.
- Retour:
  - `base64_png` present seulement si `include_base64=true`.
- Erreurs:
  - RuntimeError si serveur non active.
  - erreurs I/O disque si echec d'ecriture.

## 5.9 `focus_window(title_contains: str, timeout_ms=5000, retry_interval_ms=150) -> {focused_title}`

- Role: activer une fenetre contenant `title_contains` dans son titre.
- Robustesse:
  - verification explicite du titre de la fenetre active apres activation.
  - retries jusqu'au timeout.
- Erreurs:
  - `ValueError` si `title_contains` vide.
  - `RuntimeError` si aucun focus confirme dans le delai imparti.

## 5.10 `keyboard_type_in_window(title_contains: str, text: str, submit_enter=False, select_all_before=False, interval_ms=0, timeout_ms=5000) -> {focused_title, typed_chars}`

- Role: sequence atomique "focus puis saisie", pour eviter la frappe dans la mauvaise application.
- Etapes:
  1. focalise la fenetre via `title_contains`
  2. optionnel: `Ctrl+A` si `select_all_before=true`
  3. tape `text`
  4. optionnel: `Enter` si `submit_enter=true`
- Erreurs:
  - propage les erreurs de focus (`RuntimeError`) si la fenetre cible ne prend pas la main.

## 5.11 `ui_context(include_base64=False, output_path=None) -> {...}`

- Role: fournir un etat UI exploitable pour "comprendre ou l'agent est" avant une action.
- Retour:
  - dimensions ecran + position souris
  - titre de la fenetre active
  - geometrie fenetre active (si disponible)
  - indicateur `mouse_in_active_window` (1/0)
  - capture PNG (`path`, `width`, `height`, `mime_type`, `base64_png` optionnel)

## 6. Compatibilite plateforme

- Windows: supporte (cas cible prioritaire).
- Linux: supporte avec session graphique active (X11/Wayland selon environnement).
- macOS: supporte, peut necessiter autorisations d'accessibilite/controle.

## 7. Contrat d'integration client MCP

Configuration type:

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

Pre-requis runtime:
1. Python + dependances installees.
2. Session utilisateur graphique ouverte.
3. Permissions OS suffisantes pour controle clavier/souris/capture.

## 8. Qualites non fonctionnelles visees

1. **Determinisme minimum:** actions serialisees via lock.
2. **Activation consciente:** aucune action sans variable d'opt-in.
3. **Simplicite d'operations:** un binaire Python unique `mcp-desktop-control`.
4. **Portabilite:** dependances multi-OS connues.
5. **Focus verifiable:** les operations de saisie critique peuvent etre precedees d'une preuve de focus.

## 9. Limites connues

1. Une seule capture moniteur principal.
2. Pas de limitation de zone ecran/canvas (capture plein ecran).
3. Pas de politique de permission granulaire par outil.
4. Pas de chiffrement applicatif additionnel (repose sur transport MCP/client).
5. Le matching de fenetre est base sur le titre (sensible aux changements de titre dynamique).

## 10. Roadmap d'evolution recommandee

## 10.1 Securite

1. Ajouter une couche d'autorisation par outil (allowlist).
2. Ajouter un mode "read-only" (capture seulement).
3. Ajouter confirmation explicite pour actions destructives (ex: clic droit + enter).
4. Journaliser les actions (audit trail local).

## 10.2 Fonctionnel

1. Ajouter `capture_region(x, y, width, height)`.
2. Ajouter support multi-moniteur (`monitor_index`).
3. Ajouter `mouse_drag` (press/move/release).
4. Ajouter press/release clavier bas niveau.
5. Ajouter strategie de focus par identifiant de fenetre (pas uniquement par titre).

## 10.3 Robustesse

1. Introduire timeouts et retries configurables pour captures.
2. Standardiser un schema de reponse commun (`status`, `error_code`, `message`).
3. Ajouter tests d'integration par OS.

## 11. Guidelines de modification du code

1. Garder `_ensure_enabled()` appele au debut de tout nouvel outil.
2. Encadrer tout acces hardware (souris/clavier/screen) dans `_ACTION_LOCK`.
3. Conserver les retours JSON simples et stables (backward compatibility).
4. Eviter de changer les noms d'outils existants sans phase de deprecation.
5. Documenter tout nouvel outil dans ce fichier + `README.md`.

## 12. Criteres d'acceptation pour futures evolutions

Une evolution est acceptee si:
1. Le serveur demarre avec `mcp-desktop-control`.
2. Les outils existants conservent leur contrat de base.
3. Les nouveaux comportements sont documentes (parametres, erreurs, compatibilite).
4. La securite d'activation explicite reste active par defaut.

## 13. Orchestrateur vision multi-provider

Le projet inclut un orchestrateur externe (`mcp-vision-agent`) qui:
1. collecte `ui_context` (avec capture base64),
2. appelle un modele vision (Claude, OpenAI-compatible/Copilot, Ollama),
3. execute les actions proposees via les tools desktop.

Ce choix preserve la separation:
- MCP desktop: controle machine + capture
- IA vision: interpretation image + decision

## 14. Modele de menace

## 14.1 Acteurs autorises (peuvent exploiter le MCP)

1. Utilisateur local de la session OS.
2. Claude Desktop et Copilot Desktop, si configures avec `desktop-control`.
3. Agents IA executes par ces clients, avec permissions MCP actives.
4. Processus locaux capables d'executer `mcp-desktop-control` avec `MCP_DESKTOP_ENABLE=1`.

## 14.2 Acteurs non autorises par defaut

1. Acteurs Internet externes sans acces a la machine locale.
2. Applications distantes qui ne disposent ni du binaire local ni de la config MCP.

## 14.3 Surfaces d'attaque

1. Session utilisateur deverrouillee avec MCP actif.
2. Client MCP (Claude/Copilot) mal configure ou trop permissif.
3. Processus local malveillant pouvant injecter des commandes desktop.

## 14.4 Risques principaux

1. Actions clavier/souris non desirees (navigation, saisie, clics).
2. Capture d'informations visibles a l'ecran.
3. Erreurs de focus menant a une action dans la mauvaise application.

## 14.5 Garde-fous minimaux recommandes

1. Garder `MCP_DESKTOP_ENABLE` desactive hors usage.
2. Utiliser un compte/session de test dedie quand possible.
3. Verrouiller les apps sensibles avant execution d'agents.
4. Exiger `focus_window`/`keyboard_type_in_window` avant saisie critique.
5. Ajouter une policy d'allowlist d'outils si usage multi-agents.
