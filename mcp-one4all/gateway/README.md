# Gateway MCP — installation

Ce dossier contient le gateway MCP (`gateway_server.py`) qui agrege tous les
serveurs MCP declares sous `Add-on-Mcp-Rag/*/mcp.json` derriere une seule
connexion stdio nommee `mcp-one4all`. Les outils des serveurs enfants
apparaissent namespaces (ex: `jira_search_issues`, `outlook_list_folders`).

Un client (Claude Code, Claude Desktop, GitHub Copilot CLI, VS Code) n'a
besoin de configurer QUE ce gateway.

## Installer

Depuis n'importe quel dossier, sur la machine ou le projet est stocke.

**Linux / macOS**
```bash
./gateway/install_all.sh
```

**Windows (PowerShell)**
```powershell
.\gateway\install_all.ps1
```

Le script est idempotent : le relancer ne casse rien et ne duplique rien
(il detecte ce qui est deja enregistre et saute l'etape).

### Ce que fait le script

1. **Lanceur** — deploie un executable autolocalisant `mcp-one4all`
   dans `~/.local/bin` (Linux/macOS) ou `%USERPROFILE%\.local\bin` (Windows).
   Ce lanceur retrouve seul l'emplacement du projet (peu importe ou il est
   copie/deplace) et demarre `gateway_server.py` avec le python du venv
   partage (`Add-on-Mcp-Rag/.venv`).
2. **Claude Desktop** — ecrit/complete `claude_desktop_config.json`.
3. **VS Code** — ecrit/complete `mcp.json` (dossier user VS Code).
4. **GitHub Copilot (legacy)** — ecrit/complete `mcp_servers.json`
   (ancien format, conserve par compatibilite).
5. **Claude Code CLI** — enregistre le gateway via `claude mcp add
   mcp-one4all -s user -- <lanceur>` (scope user = disponible dans
   tous les projets).
6. **GitHub Copilot CLI** — enregistre le gateway via `copilot mcp add
   mcp-one4all -- <lanceur>` (config native `~/.copilot/mcp-config.json`).

Les etapes 5 et 6 sont sautees automatiquement si `claude` ou `copilot`
n'est pas installe / pas sur le PATH — aucune erreur bloquante.

## Ajouter un nouveau MCP

Deposer un dossier + `mcp.json` dans `Add-on-Mcp-Rag/`. Le gateway le
detecte et le monte automatiquement, sans redemarrage, sans reinstallation.
Si le dossier n'a pas de `mcp.json`, l'onboarding automatique
(`onboarding.py`) tente de le generer seul (voir sa docstring). En cas
d'echec, utiliser la skill `onboard-mcp` ou l'agent `mcp-onboarder`.

## Verifier l'installation

```bash
claude mcp get mcp-one4all
copilot mcp get mcp-one4all
```

Cote Claude Desktop / VS Code : relancer l'application, le serveur
`mcp-one4all` doit apparaitre avec les outils namespaces des MCP
enfants.

## Desinstaller / reinitialiser un client

```bash
claude mcp remove mcp-one4all
copilot mcp remove mcp-one4all
```

Pour Claude Desktop / VS Code / Copilot legacy, editer directement le
fichier JSON concerne (une sauvegarde `.bak-gateway-install` est creee a
chaque ecriture par `install_config.py`).

## Depannage

- **`mcp-one4all` introuvable sur le PATH** : ajouter
  `~/.local/bin` (Linux/macOS) ou `%USERPROFILE%\.local\bin` (Windows) au
  PATH, puis relancer le shell.
- **Projet deplace/renomme** : rien a faire, le lanceur le retrouve seul
  au prochain demarrage (cache invalide automatiquement). Si le projet est
  hors de `$HOME`, definir la variable d'environnement
  `MCP_ONE4ALL` avec le chemin absolu de `gateway_server.py`.
- **Un MCP enfant ne se monte pas** : voir les logs du gateway (stderr,
  prefixe `[gateway]`) et `Add-on-Mcp-Rag/<dossier>/.onboarding_status.json`.
