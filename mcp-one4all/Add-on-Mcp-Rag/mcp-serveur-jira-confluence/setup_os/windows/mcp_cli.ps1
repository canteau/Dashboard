# Configuration MCP pour Claude CLI et Copilot CLI (Windows)
# Configure automatiquement l'environnement Python et crée les fichiers de configuration MCP
# Équivalent Windows de mcp_cli.sh

# Désactiver la confirmation de progression
$ProgressPreference = 'SilentlyContinue'
$ErrorActionPreference = 'Stop'

# Détecter le répertoire racine du projet (2 niveaux au-dessus)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $ScriptDir)

# Se placer dans le répertoire racine
Set-Location $ProjectRoot

# Couleurs pour les messages
function Write-ColorOutput {
    param(
        [string]$Message,
        [string]$Color = "White"
    )
    Write-Host $Message -ForegroundColor $Color
}

# ===========================================================
#  Configuration de l'environnement Python
# ===========================================================

function Setup-PythonEnvironment {
    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Configuration environnement Python" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""

    # Vérifier si venv existe déjà
    $VenvPath = Join-Path $ProjectRoot "venv"
    $VenvPython = Join-Path $VenvPath "Scripts\python.exe"

    if (Test-Path $VenvPython) {
        Write-ColorOutput "[OK] Environnement virtuel détecté" "Green"
        Write-ColorOutput ""
        return $VenvPython
    }

    # Le venv n'existe pas, on doit le créer
    Write-ColorOutput "[INFO] Création de l'environnement virtuel Python..." "Yellow"

    # Chercher Python disponible
    $PythonCmd = $null

    # 1. Python embeddable (prioritaire car contrôlé par le projet)
    $EmbedPython = Join-Path $ProjectRoot "python_embed\python.exe"
    if (Test-Path $EmbedPython) {
        $PythonCmd = $EmbedPython
        Write-ColorOutput "[INFO] Python embeddable détecté: $EmbedPython" "Cyan"
    }

    # 2. Python système (fallback)
    if (-not $PythonCmd) {
        $SystemPython = Get-Command python -ErrorAction SilentlyContinue
        if ($SystemPython) {
            # Vérifier que ce n'est pas le stub Microsoft Store
            try {
                $version = & $SystemPython.Source --version 2>&1
                if ($version -match "Python \d+\.\d+") {
                    $PythonCmd = $SystemPython.Source
                    Write-ColorOutput "[INFO] Python système détecté: $PythonCmd" "Cyan"
                }
            }
            catch {
                # Ignore, c'est probablement le stub Microsoft Store
            }
        }
    }

    # Si aucun Python trouvé, erreur
    if (-not $PythonCmd) {
        Write-ColorOutput ""
        Write-ColorOutput "[ERREUR] Python introuvable sur ce système" "Red"
        Write-ColorOutput ""
        Write-ColorOutput "Solutions:" "Yellow"
        Write-ColorOutput "  1. Exécutez d'abord: .\setup_os\windows\setup.ps1" "White"
        Write-ColorOutput "     (Installe Python embeddable automatiquement)" "Gray"
        Write-ColorOutput ""
        Write-ColorOutput "  2. Ou installez Python manuellement:" "White"
        Write-ColorOutput "     https://www.python.org/downloads/" "Cyan"
        Write-ColorOutput "     Pensez à décocher 'App execution aliases' dans Windows" "Gray"
        Write-ColorOutput ""
        pause
        exit 1
    }

    # Vérifier que virtualenv est installé
    Write-ColorOutput "[INFO] Vérification de virtualenv..." "Yellow"
    try {
        $virtualenvCheck = & $PythonCmd -m virtualenv --version 2>&1
        if ($LASTEXITCODE -ne 0) {
            Write-ColorOutput "[INFO] Installation de virtualenv..." "Yellow"
            & $PythonCmd -m pip install virtualenv --quiet --no-warn-script-location
        }
    }
    catch {
        Write-ColorOutput "[INFO] Installation de virtualenv..." "Yellow"
        & $PythonCmd -m pip install virtualenv --quiet --no-warn-script-location
    }

    # Créer le venv avec virtualenv
    Write-ColorOutput "[INFO] Création du venv avec virtualenv: $PythonCmd" "Yellow"
    try {
        $result = & $PythonCmd -m virtualenv $VenvPath --quiet 2>&1

        # Vérifier que le venv a vraiment été créé
        if (-not (Test-Path $VenvPython)) {
            Write-ColorOutput "[ERREUR] Le venv n'a pas été créé correctement" "Red"
            Write-ColorOutput "Sortie: $result" "Gray"
            pause
            exit 1
        }

        Write-ColorOutput "[OK] Environnement virtuel créé" "Green"
    }
    catch {
        Write-ColorOutput "[ERREUR] Impossible de créer le venv: $_" "Red"
        pause
        exit 1
    }

    # Installer les dépendances
    Write-ColorOutput "[INFO] Installation des dépendances..." "Yellow"
    $RequirementsFile = Join-Path $ProjectRoot "python_prg\deps\req_python_deps.txt"

    if (Test-Path $RequirementsFile) {
        try {
            & $VenvPython -m pip install --upgrade pip --quiet 2>&1 | Out-Null
            & $VenvPython -m pip install -r $RequirementsFile --quiet 2>&1 | Out-Null
            Write-ColorOutput "[OK] Dépendances installées" "Green"
        }
        catch {
            Write-ColorOutput "[ERREUR] Installation dépendances échouée: $_" "Red"
            Write-ColorOutput "Fichier utilisé: $RequirementsFile" "Gray"
            pause
            exit 1
        }
    }
    else {
        Write-ColorOutput "[ATTENTION] Fichier python_prg\deps\req_python_deps.txt introuvable" "Yellow"
    }

    Write-ColorOutput ""
    return $VenvPython
}

# ===========================================================
#  Détection des agents CLI
# ===========================================================

function Detect-CLIAgents {
    $agents = @()

    # Détecter Claude CLI
    $claudeCmd = Get-Command claude -ErrorAction SilentlyContinue
    if ($claudeCmd) {
        $agents += "claude"
    }

    # Détecter Copilot CLI
    $copilotCmd = Get-Command copilot -ErrorAction SilentlyContinue
    if ($copilotCmd) {
        $agents += "copilot"
    }

    return $agents
}

# ===========================================================
#  Menu de sélection d'agent
# ===========================================================

function Select-CLIAgent {
    param(
        [string[]]$AvailableAgents
    )

    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Sélection de l'agent LLM" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""

    $hasClaude = $AvailableAgents -contains "claude"
    $hasCopilot = $AvailableAgents -contains "copilot"

    # Afficher toujours les 2 options
    if ($hasClaude) {
        Write-ColorOutput "  1. Claude CLI" "Green"
    }
    else {
        Write-ColorOutput "  1. Claude CLI (non disponible)" "Yellow"
    }

    if ($hasCopilot) {
        Write-ColorOutput "  2. Copilot CLI" "Green"
    }
    else {
        Write-ColorOutput "  2. Copilot CLI (non disponible)" "Yellow"
    }

    Write-ColorOutput ""

    # Si aucun agent disponible
    if ($AvailableAgents.Count -eq 0) {
        Write-ColorOutput "[ERREUR] Aucun agent CLI détecté" "Red"
        Write-ColorOutput ""
        Write-ColorOutput "Pour installer :" "Yellow"
        Write-ColorOutput "  - Claude CLI : https://www.anthropic.com/claude/cli" "White"
        Write-ColorOutput "  - Copilot CLI : npm install -g @githubnext/github-copilot-cli" "White"
        Write-ColorOutput ""
        pause
        exit 1
    }

    # Si un seul agent disponible, sélection automatique
    if ($AvailableAgents.Count -eq 1) {
        $selected = $AvailableAgents[0]
        $agentName = if ($selected -eq "claude") { "Claude CLI" } else { "Copilot CLI" }
        Write-ColorOutput "[OK] Agent sélectionné : $agentName (seul disponible)" "Green"
        return $selected
    }

    # Les deux sont disponibles, demander le choix
    do {
        $choice = Read-Host "Tapez 1 pour Claude CLI, 2 pour Copilot CLI"

        switch ($choice) {
            "1" {
                if ($hasClaude) {
                    Write-ColorOutput "[OK] Agent sélectionné : Claude CLI" "Green"
                    return "claude"
                }
                else {
                    Write-ColorOutput "[ERREUR] Claude CLI n'est pas disponible" "Red"
                    Write-ColorOutput "Pour installer : https://www.anthropic.com/claude/cli" "Yellow"
                    Write-ColorOutput ""
                }
            }
            "2" {
                if ($hasCopilot) {
                    Write-ColorOutput "[OK] Agent sélectionné : Copilot CLI" "Green"
                    return "copilot"
                }
                else {
                    Write-ColorOutput "[ERREUR] Copilot CLI n'est pas disponible" "Red"
                    Write-ColorOutput "Pour installer : npm install -g @githubnext/github-copilot-cli" "Yellow"
                    Write-ColorOutput ""
                }
            }
            default {
                Write-ColorOutput "[ERREUR] Choix invalide. Veuillez choisir 1 ou 2" "Red"
            }
        }
    } while ($true)
}

# ===========================================================
#  Configuration Claude CLI
# ===========================================================

function Configure-ClaudeCLI {
    param(
        [string]$PythonPath
    )

    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Configuration Claude CLI" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""

    # Créer le répertoire de config Claude
    $ClaudeConfigDir = Join-Path $env:APPDATA "Claude"
    if (-not (Test-Path $ClaudeConfigDir)) {
        New-Item -Path $ClaudeConfigDir -ItemType Directory -Force | Out-Null
    }

    $ClaudeConfigFile = Join-Path $ClaudeConfigDir "claude_desktop_config.json"
    $McpServerScript = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"

    # Créer la configuration
    $config = @{
        mcpServers = @{
            "confluence-entreprise" = @{
                command = $PythonPath
                args    = @($McpServerScript)
                env     = @{}
            }
            "jira" = @{
                command = $PythonPath
                args    = @(Join-Path $ProjectRoot "mcp\jira_mcp_server.py")
                env     = @{}
            }
        }
    }

    # Écrire le fichier JSON
    try {
        $config | ConvertTo-Json -Depth 10 | Set-Content -Path $ClaudeConfigFile -Encoding UTF8
        Write-ColorOutput "[OK] Configuration Claude créée" "Green"
    }
    catch {
        Write-ColorOutput "[ERREUR] Impossible de créer la configuration : $_" "Red"
        pause
        exit 1
    }

    # Afficher la configuration
    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Configuration créée" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""
    Write-ColorOutput "Fichier : $ClaudeConfigFile" "White"
    Write-ColorOutput ""
    Write-ColorOutput "Contenu :" "White"
    Write-ColorOutput ($config | ConvertTo-Json -Depth 10) "Gray"
    Write-ColorOutput ""
    Write-ColorOutput "==========================================================" "Green"
    Write-ColorOutput "   Claude CLI est prêt à utiliser !" "Green"
    Write-ColorOutput "==========================================================" "Green"
    Write-ColorOutput ""
    Write-ColorOutput "Le serveur MCP Confluence est configuré en mode stdio." "White"
    Write-ColorOutput "Claude démarrera automatiquement le serveur quand nécessaire." "White"
    Write-ColorOutput ""
    Write-ColorOutput "Lancez Claude CLI et testez :" "Cyan"
    Write-ColorOutput '  "Recherche les pages Confluence dans l''espace DEV"' "White"
    Write-ColorOutput ""
}

# ===========================================================
#  Configuration Copilot CLI
# ===========================================================

function Configure-CopilotCLI {
    param(
        [string]$PythonPath
    )

    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Configuration Copilot CLI" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""

    # Créer le répertoire de config Copilot
    $CopilotConfigDir = Join-Path $env:USERPROFILE ".config\github-copilot"
    if (-not (Test-Path $CopilotConfigDir)) {
        New-Item -Path $CopilotConfigDir -ItemType Directory -Force | Out-Null
    }

    $CopilotConfigFile = Join-Path $CopilotConfigDir "mcp_servers.json"
    $McpServerScript = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"

    # Créer la configuration
    $config = @{
        mcpServers = @{
            "confluence-entreprise" = @{
                command = $PythonPath
                args    = @($McpServerScript)
                env     = @{}
            }
            "jira" = @{
                command = $PythonPath
                args    = @(Join-Path $ProjectRoot "mcp\jira_mcp_server.py")
                env     = @{}
            }
        }
    }

    # Écrire le fichier JSON
    try {
        $config | ConvertTo-Json -Depth 10 | Set-Content -Path $CopilotConfigFile -Encoding UTF8
        Write-ColorOutput "[OK] Configuration Copilot créée" "Green"
    }
    catch {
        Write-ColorOutput "[ERREUR] Impossible de créer la configuration : $_" "Red"
        pause
        exit 1
    }

    # Afficher la configuration
    Write-ColorOutput "`n==========================================================" "Cyan"
    Write-ColorOutput "   Configuration créée" "Cyan"
    Write-ColorOutput "==========================================================" "Cyan"
    Write-ColorOutput ""
    Write-ColorOutput "Fichier : $CopilotConfigFile" "White"
    Write-ColorOutput ""
    Write-ColorOutput "Contenu :" "White"
    Write-ColorOutput ($config | ConvertTo-Json -Depth 10) "Gray"
    Write-ColorOutput ""
    Write-ColorOutput "==========================================================" "Green"
    Write-ColorOutput "   Copilot CLI est prêt à utiliser !" "Green"
    Write-ColorOutput "==========================================================" "Green"
    Write-ColorOutput ""
    Write-ColorOutput "Le serveur MCP Confluence est configuré en mode stdio." "White"
    Write-ColorOutput "Copilot démarrera automatiquement le serveur quand nécessaire." "White"
    Write-ColorOutput ""
    Write-ColorOutput "Lancez Copilot CLI et testez :" "Cyan"
    Write-ColorOutput '  copilot "Recherche les pages Confluence dans l''espace DEV"' "White"
    Write-ColorOutput ""
}

# ===========================================================
#  MAIN - Point d'entrée principal
# ===========================================================

Clear-Host
Write-ColorOutput "==========================================================" "Cyan"
Write-ColorOutput "   MCP CLI - Configuration Claude/Copilot" "Cyan"
Write-ColorOutput "==========================================================" "Cyan"
Write-ColorOutput ""

# 1. Configurer l'environnement Python
$PythonCmd = Setup-PythonEnvironment

# 2. Détecter les agents disponibles
Write-ColorOutput "[INFO] Détection des agents CLI disponibles..." "Yellow"
$availableAgents = Detect-CLIAgents

if ($availableAgents.Count -eq 0) {
    Write-ColorOutput "[ERREUR] Aucun agent CLI détecté" "Red"
}
else {
    $agentList = $availableAgents -join ", "
    Write-ColorOutput "[OK] Agents détectés : $agentList" "Green"
}

# 3. Sélectionner l'agent
$selectedAgent = Select-CLIAgent -AvailableAgents $availableAgents

# 4. Configurer l'agent sélectionné
Write-ColorOutput ""
if ($selectedAgent -eq "claude") {
    Configure-ClaudeCLI -PythonPath $PythonCmd
}
elseif ($selectedAgent -eq "copilot") {
    Configure-CopilotCLI -PythonPath $PythonCmd
}

Write-ColorOutput ""
pause
