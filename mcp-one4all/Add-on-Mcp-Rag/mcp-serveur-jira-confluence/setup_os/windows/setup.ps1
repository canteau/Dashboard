# Installation/Désinstallation Confluence Multi-Agents (Windows)
# Télécharge Python embeddable, installe dépendances, configure Ollama

# Désactiver la confirmation de progression pour les téléchargements
$ProgressPreference = 'SilentlyContinue'

# Détecter le répertoire racine du projet (2 niveaux au-dessus)
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $ScriptDir)

# Se placer dans le repertoire racine du projet
Set-Location $ProjectRoot

# ===========================================================
#  Menu principal : Installation ou Désinstallation
# ===========================================================

Clear-Host
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Confluence Multi-Agents - Setup" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "[INFO] Repertoire du projet: $ProjectRoot" -ForegroundColor Yellow
Write-Host ""
Write-Host "Que voulez-vous faire ?" -ForegroundColor White
Write-Host ""
Write-Host "  1. Installation complete" -ForegroundColor Green
Write-Host "  2. Desinstallation et nettoyage" -ForegroundColor Red
Write-Host ""
$setupChoice = Read-Host "Choix (1-2)"

if ($setupChoice -eq "2") {
    # ===========================================================
    #  DESINSTALLATION
    # ===========================================================

    Clear-Host
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host "   Desinstallation Confluence" -ForegroundColor Red
    Write-Host "==========================================================" -ForegroundColor Red
    Write-Host ""
    Write-Host "[ATTENTION] Cette operation va:" -ForegroundColor Yellow
    Write-Host "  - Supprimer l'environnement virtuel Python (venv/)" -ForegroundColor White
    Write-Host "  - Supprimer Python embeddable et toutes les dependances" -ForegroundColor White
    Write-Host "  - Nettoyer la configuration Claude Desktop" -ForegroundColor White
    Write-Host "  - Supprimer les anciens scripts Copilot" -ForegroundColor White
    Write-Host "  - Desinstaller Ollama (optionnel)" -ForegroundColor White
    Write-Host ""
    $confirm = Read-Host "Etes-vous sur de vouloir continuer ? (o/N)"

    if ($confirm -ne "o" -and $confirm -ne "O") {
        Write-Host ""
        Write-Host "[INFO] Desinstallation annulee" -ForegroundColor Yellow
        pause
        exit 0
    }

    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host "   Nettoyage en cours..." -ForegroundColor Cyan
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host ""

    # Supprimer l'environnement virtuel
    $VenvDir = Join-Path $ProjectRoot "venv"
    if (Test-Path $VenvDir) {
        Write-Host "[INFO] Suppression de l'environnement virtuel Python..." -ForegroundColor Yellow
        Remove-Item -Path $VenvDir -Recurse -Force
        Write-Host "[OK] Environnement virtuel supprime" -ForegroundColor Green
    }

    # Supprimer activate.bat
    $ActivateBat = Join-Path $ProjectRoot "activate.bat"
    if (Test-Path $ActivateBat) {
        Remove-Item -Path $ActivateBat -Force
        Write-Host "[OK] Script activate.bat supprime" -ForegroundColor Green
    }

    # Supprimer Python embeddable
    $PythonDir = Join-Path $ProjectRoot "python_embed"
    if (Test-Path $PythonDir) {
        Write-Host "[INFO] Suppression de Python embeddable..." -ForegroundColor Yellow
        Remove-Item -Path $PythonDir -Recurse -Force
        Write-Host "[OK] Python embeddable supprime" -ForegroundColor Green
    }

    # Nettoyer configuration Claude Desktop
    $ClaudeConfigDir = Join-Path $env:APPDATA "Claude"
    $ClaudeConfigFile = Join-Path $ClaudeConfigDir "claude_desktop_config.json"

    if (Test-Path $ClaudeConfigFile) {
        Write-Host "[INFO] Nettoyage configuration Claude Desktop..." -ForegroundColor Yellow

        try {
            $config = Get-Content $ClaudeConfigFile -Raw | ConvertFrom-Json

            if ($config.mcpServers."confluence-entreprise" -or $config.mcpServers."jira") {
                $config.mcpServers.PSObject.Properties.Remove("confluence-entreprise")
                $config.mcpServers.PSObject.Properties.Remove("jira")

                if ($config.mcpServers.PSObject.Properties.Count -eq 0) {
                    Remove-Item $ClaudeConfigFile -Force
                    Write-Host "[OK] Fichier de configuration Claude supprime (vide)" -ForegroundColor Green
                } else {
                    $config | ConvertTo-Json -Depth 10 | Set-Content $ClaudeConfigFile -Encoding UTF8
                    Write-Host "[OK] Configuration Claude nettoyee (autres serveurs conserves)" -ForegroundColor Green
                }
            } else {
                Write-Host "[INFO] Aucune configuration Confluence trouvee dans Claude" -ForegroundColor Yellow
            }
        } catch {
            Write-Host "[ATTENTION] Erreur lors du nettoyage de Claude Desktop" -ForegroundColor Yellow
            Write-Host "            Vous pouvez editer manuellement: $ClaudeConfigFile" -ForegroundColor Yellow
        }
    }

    # Supprimer les anciens scripts Copilot (obsolètes)
    $CopilotWrapper = Join-Path $ProjectRoot "copilot_mcp_wrapper.ps1"
    if (Test-Path $CopilotWrapper) {
        Write-Host "[INFO] Suppression ancien wrapper Copilot (obsolète)..." -ForegroundColor Yellow
        Remove-Item -Path $CopilotWrapper -Force
        Write-Host "[OK] Ancien wrapper supprime" -ForegroundColor Green
    }

    # Nettoyer configuration Copilot CLI
    $CopilotConfigDir = Join-Path $env:USERPROFILE ".config\github-copilot"
    $CopilotConfigFile = Join-Path $CopilotConfigDir "mcp_servers.json"

    if (Test-Path $CopilotConfigFile) {
        Write-Host "[INFO] Nettoyage configuration Copilot CLI..." -ForegroundColor Yellow

        try {
            $config = Get-Content $CopilotConfigFile -Raw | ConvertFrom-Json

            if ($config.mcpServers."confluence-entreprise" -or $config.mcpServers."jira") {
                $config.mcpServers.PSObject.Properties.Remove("confluence-entreprise")
                $config.mcpServers.PSObject.Properties.Remove("jira")

                if ($config.mcpServers.PSObject.Properties.Count -eq 0) {
                    Remove-Item $CopilotConfigFile -Force
                    Write-Host "[OK] Fichier de configuration Copilot supprime (vide)" -ForegroundColor Green
                } else {
                    $config | ConvertTo-Json -Depth 10 | Set-Content $CopilotConfigFile -Encoding UTF8
                    Write-Host "[OK] Configuration Copilot nettoyee (autres serveurs conserves)" -ForegroundColor Green
                }
            } else {
                Write-Host "[INFO] Aucune configuration Confluence trouvee dans Copilot" -ForegroundColor Yellow
            }
        } catch {
            Write-Host "[ATTENTION] Erreur lors du nettoyage de Copilot CLI" -ForegroundColor Yellow
            Write-Host "            Vous pouvez editer manuellement: $CopilotConfigFile" -ForegroundColor Yellow
        }
    }

    # Désinstaller Ollama (optionnel)
    Write-Host ""
    $uninstallOllama = Read-Host "Desinstaller Ollama ? (o/N)"

    if ($uninstallOllama -eq "o" -or $uninstallOllama -eq "O") {
        Write-Host "[INFO] Desinstallation d'Ollama..." -ForegroundColor Yellow

        # Arrêter le service Ollama s'il existe
        $ollamaService = Get-Service -Name "Ollama" -ErrorAction SilentlyContinue
        if ($ollamaService) {
            Stop-Service -Name "Ollama" -Force -ErrorAction SilentlyContinue
            Write-Host "[OK] Service Ollama arrete" -ForegroundColor Green
        }

        # Chercher le désinstalleur Ollama
        $uninstallers = @(
            "$env:LOCALAPPDATA\Programs\Ollama\unins000.exe",
            "$env:ProgramFiles\Ollama\unins000.exe"
        )

        $found = $false
        foreach ($uninstaller in $uninstallers) {
            if (Test-Path $uninstaller) {
                Write-Host "[INFO] Lancement du desinstalleur Ollama..." -ForegroundColor Yellow
                Start-Process -FilePath $uninstaller -ArgumentList "/SILENT" -Wait
                $found = $true
                Write-Host "[OK] Ollama desinstalle" -ForegroundColor Green
                break
            }
        }

        if (-not $found) {
            Write-Host "[INFO] Desinstalleur automatique non trouve" -ForegroundColor Yellow
            Write-Host "       Desinstallez Ollama manuellement via Parametres > Applications" -ForegroundColor Yellow
        }

        # Supprimer le répertoire de données Ollama
        $ollamaData = Join-Path $env:USERPROFILE ".ollama"
        if (Test-Path $ollamaData) {
            Write-Host "[INFO] Suppression donnees Ollama..." -ForegroundColor Yellow
            Remove-Item -Path $ollamaData -Recurse -Force
            Write-Host "[OK] Donnees Ollama supprimees" -ForegroundColor Green
        }
    } else {
        Write-Host "[INFO] Ollama conserve" -ForegroundColor Yellow
    }

    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host "            Desinstallation terminee" -ForegroundColor Green
    Write-Host "==========================================================" -ForegroundColor Green
    Write-Host ""
    Write-Host "[OK] Le projet a ete nettoye" -ForegroundColor Green
    Write-Host "[INFO] Les fichiers de configuration (config/) ont ete conserves" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "[!] Pensez a redemarrer Claude Desktop si vous l'utilisez" -ForegroundColor Yellow
    Write-Host ""
    pause
    exit 0
}

# ===========================================================
#  INSTALLATION
# ===========================================================

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Installation Confluence Multi-Agents" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

# ===========================================================
#  Téléchargement et installation de Python Embeddable
# ===========================================================

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Python Embeddable (portable)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$PythonDir = Join-Path $ProjectRoot "python_embed"
$PythonExe = Join-Path $PythonDir "python.exe"

if (Test-Path $PythonExe) {
    Write-Host "[INFO] Python embeddable deja present dans le repertoire" -ForegroundColor Yellow
    Write-Host "[OK] Utilisation du Python existant: " -ForegroundColor Green -NoNewline
    & $PythonExe --version
    Write-Host ""
    $installPython = $false
} else {
    $installPython = $true
}

if ($installPython) {
    Write-Host "[INFO] Telechargement de Python 3.12 embeddable..." -ForegroundColor Yellow

    # URL Python 3.12.x embeddable pour Windows 64-bit
    $PythonUrl = "https://www.python.org/ftp/python/3.12.0/python-3.12.0-embed-amd64.zip"
    $PythonZip = Join-Path $env:TEMP "python-embed.zip"

    try {
        Invoke-WebRequest -Uri $PythonUrl -OutFile $PythonZip -UseBasicParsing
        Write-Host "[OK] Python telecharge" -ForegroundColor Green

        # Extraire le zip
        Write-Host "[INFO] Extraction de Python..." -ForegroundColor Yellow
        Expand-Archive -Path $PythonZip -DestinationPath $PythonDir -Force
        Remove-Item $PythonZip
        Write-Host "[OK] Python extrait dans: $PythonDir" -ForegroundColor Green

        # Configurer Python embeddable pour permettre l'installation de packages
        Write-Host "[INFO] Configuration de Python embeddable..." -ForegroundColor Yellow

        # Décommenter import site dans python312._pth
        $PthFile = Get-ChildItem -Path $PythonDir -Filter "python*._pth" | Select-Object -First 1
        if ($PthFile) {
            $content = Get-Content $PthFile.FullName
            $content = $content -replace "#import site", "import site"
            $content | Set-Content $PthFile.FullName
        }

        # Télécharger get-pip.py
        Write-Host "[INFO] Telechargement de pip..." -ForegroundColor Yellow
        $GetPipUrl = "https://bootstrap.pypa.io/get-pip.py"
        $GetPipPath = Join-Path $PythonDir "get-pip.py"
        Invoke-WebRequest -Uri $GetPipUrl -OutFile $GetPipPath -UseBasicParsing

        # Installer pip
        Write-Host "[INFO] Installation de pip..." -ForegroundColor Yellow
        & $PythonExe $GetPipPath --quiet
        Remove-Item $GetPipPath

        # Installer virtualenv pour supporter les environnements virtuels
        Write-Host "[INFO] Installation de virtualenv (support venv)..." -ForegroundColor Yellow
        & $PythonExe -m pip install virtualenv --quiet --no-warn-script-location

        Write-Host "[OK] Python embeddable configure avec pip et virtualenv" -ForegroundColor Green

    } catch {
        Write-Host "[ERREUR] Echec du telechargement/installation de Python" -ForegroundColor Red
        Write-Host $_.Exception.Message -ForegroundColor Red
        pause
        exit 1
    }
}

Write-Host ""
Write-Host "[OK] Python pret: " -ForegroundColor Green -NoNewline
& $PythonExe --version
Write-Host ""

# ===========================================================
#  Environnement virtuel Python (venv)
# ===========================================================

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Environnement virtuel Python (venv)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$VenvPath = Join-Path $ProjectRoot "venv"
$VenvPython = Join-Path $VenvPath "Scripts\python.exe"
$useVenv = $false

# Vérifier si un venv existe déjà
if (Test-Path $VenvPath) {
    Write-Host "[INFO] Un environnement virtuel existe deja" -ForegroundColor Yellow
    Write-Host ""
    $reinstallVenv = Read-Host "Voulez-vous le reinstaller (supprime l'ancien) ? (o/N)"

    if ($reinstallVenv -eq "o" -or $reinstallVenv -eq "O") {
        Write-Host "[INFO] Suppression de l'ancien venv..." -ForegroundColor Yellow
        Remove-Item -Path $VenvPath -Recurse -Force
        Write-Host "[OK] Ancien venv supprime" -ForegroundColor Green
        Write-Host ""
        Write-Host "[INFO] Creation du nouveau venv avec virtualenv..." -ForegroundColor Yellow
        & $PythonExe -m virtualenv $VenvPath --quiet
        if (Test-Path $VenvPython) {
            Write-Host "[OK] Nouveau venv cree" -ForegroundColor Green
            $useVenv = $true
        } else {
            Write-Host "[ERREUR] Echec creation venv" -ForegroundColor Red
            $useVenv = $false
        }
    }
    else {
        Write-Host "[INFO] Utilisation du venv existant" -ForegroundColor Yellow
        $useVenv = $true
    }
}
else {
    $createVenv = Read-Host "Creer un environnement virtuel ? (o/N)"

    if ($createVenv -eq "o" -or $createVenv -eq "O") {
        Write-Host "[INFO] Creation venv avec virtualenv dans: $VenvPath" -ForegroundColor Yellow
        & $PythonExe -m virtualenv $VenvPath --quiet

        if (Test-Path $VenvPython) {
            Write-Host "[OK] Venv cree" -ForegroundColor Green
            $useVenv = $true
        }
        else {
            Write-Host "[ERREUR] Echec creation venv, utilisation de Python embeddable" -ForegroundColor Red
            $useVenv = $false
        }
    }
    else {
        Write-Host "[INFO] Installation dans Python embeddable" -ForegroundColor Yellow
    }
}

# Créer script d'activation si venv est utilisé
if ($useVenv) {
    $activateScript = Join-Path $ProjectRoot "activate.bat"
    $activateContent = @"
@echo off
if exist "%~dp0venv\Scripts\activate.bat" (
   call "%~dp0venv\Scripts\activate.bat"
   echo [OK] Venv active
) else if exist "%~dp0python_embed\python.exe" (
   set "PATH=%~dp0python_embed;%~dp0python_embed\Scripts;%PATH%"
   echo [OK] Python embeddable active
) else (
   echo [ERREUR] Aucun environnement Python trouve
)
"@
    Set-Content -Path $activateScript -Value $activateContent -Encoding ASCII
    Write-Host "[OK] Script d'activation cree: activate.bat" -ForegroundColor Green
}

Write-Host ""

# ===========================================================
#  Installation des dependances Python
# ===========================================================

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Installation des dependances Python" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$RequirementsFile = Join-Path $ProjectRoot "python_prg\deps\req_python_deps.txt"

# Utiliser le Python du venv si créé, sinon Python embeddable
if ($useVenv -and (Test-Path $VenvPython)) {
    $PipPython = $VenvPython
    Write-Host "[INFO] Installation dans le venv" -ForegroundColor Cyan
}
else {
    $PipPython = $PythonExe
    Write-Host "[INFO] Installation dans Python embeddable" -ForegroundColor Cyan
}

$installDeps = Read-Host "Installer les dependances Python requises ? (O/n)"

if ($installDeps -ne "n" -and $installDeps -ne "N") {
    if (Test-Path $RequirementsFile) {
        Write-Host "[INFO] Installation des packages..." -ForegroundColor Yellow

        try {
            & $PipPython -m pip install --upgrade pip --no-warn-script-location --quiet
            & $PipPython -m pip install -r $RequirementsFile --no-warn-script-location --quiet
            Write-Host "[OK] Dependances installees" -ForegroundColor Green
        } catch {
            Write-Host "[ERREUR] Echec de l'installation des dependances" -ForegroundColor Red
            Write-Host $_.Exception.Message -ForegroundColor Red
        }
    } else {
        Write-Host "[ATTENTION] Fichier python_prg\deps\req_python_deps.txt introuvable" -ForegroundColor Yellow
    }
}
else {
    Write-Host "[ATTENTION] Dependances non installees" -ForegroundColor Yellow
    Write-Host "            Le serveur MCP ne pourra pas fonctionner sans elles" -ForegroundColor Yellow
    Write-Host "            Installez-les plus tard avec: pip install -r python_prg\deps\req_python_deps.txt" -ForegroundColor Yellow
}

# Ajouter le repertoire Scripts au PATH pour la session courante
$ScriptsDir = Join-Path $PythonDir "Scripts"
if (Test-Path $ScriptsDir) {
    $env:Path = "$ScriptsDir;$env:Path"
}

Write-Host ""

# ===========================================================
#  Configuration Claude Desktop
# ===========================================================

Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Configuration Claude Desktop (optionnel)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$setupClaude = Read-Host "Configurer Claude Desktop pour utiliser le serveur MCP ? (O/n)"

if ($setupClaude -ne "n" -and $setupClaude -ne "N") {
    $ClaudeConfigDir = Join-Path $env:APPDATA "Claude"
    $ClaudeConfigFile = Join-Path $ClaudeConfigDir "claude_desktop_config.json"

    if (-not (Test-Path $ClaudeConfigDir)) {
        New-Item -Path $ClaudeConfigDir -ItemType Directory -Force | Out-Null
    }

    $McpServerPath = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"

    # Déterminer le Python à utiliser
    if ($useVenv -and (Test-Path $VenvPython)) {
        $ConfigPython = $VenvPython
        Write-Host "[INFO] Configuration avec Python du venv" -ForegroundColor Cyan
    }
    else {
        $ConfigPython = $PythonExe
        Write-Host "[INFO] Configuration avec Python embeddable" -ForegroundColor Cyan
    }

    # Créer la configuration (mode stdio)
    $McpServerPath = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"
    $JiraServerPath = Join-Path $ProjectRoot "mcp\jira_mcp_server.py"

    $config = @{
        mcpServers = @{
            "confluence-entreprise" = @{
                command = $ConfigPython
                args    = @($McpServerPath)
                env     = @{}
            }
            "jira" = @{
                command = $ConfigPython
                args    = @($JiraServerPath)
                env     = @{}
            }
        }
    }

    $config | ConvertTo-Json -Depth 10 | Set-Content $ClaudeConfigFile -Encoding UTF8

    Write-Host "[OK] Configuration Claude Desktop creee (mode stdio)" -ForegroundColor Green
    Write-Host "     Fichier: $ClaudeConfigFile" -ForegroundColor Cyan
    Write-Host ""
    Write-Host "[!] Redemarrez Claude Desktop pour activer les outils MCP" -ForegroundColor Yellow
    Write-Host "[INFO] Claude Desktop demarrera automatiquement les serveurs MCP" -ForegroundColor Cyan
    Write-Host ""
} else {
    Write-Host "[INFO] Configuration Claude Desktop ignoree" -ForegroundColor Yellow
}

# ===========================================================
#  Configuration GitHub Copilot CLI (optionnel)
# ===========================================================

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Configuration GitHub Copilot CLI (optionnel)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""

$copilotCmd = Get-Command copilot -ErrorAction SilentlyContinue
if ($copilotCmd) {
    Write-Host "[OK] GitHub Copilot CLI detecte" -ForegroundColor Green
    Write-Host ""
    $setupCopilot = Read-Host "Creer la configuration MCP pour Copilot CLI ? (O/n)"

    if ($setupCopilot -ne "n" -and $setupCopilot -ne "N") {
        $CopilotConfigDir = Join-Path $env:USERPROFILE ".config\github-copilot"
        $CopilotConfigFile = Join-Path $CopilotConfigDir "mcp_servers.json"

        if (-not (Test-Path $CopilotConfigDir)) {
            New-Item -Path $CopilotConfigDir -ItemType Directory -Force | Out-Null
        }

        $McpServerPath = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"

        # Déterminer le Python à utiliser
        if ($useVenv -and (Test-Path $VenvPython)) {
            $ConfigPython = $VenvPython
        }
        else {
            $ConfigPython = $PythonExe
        }

        # Créer la configuration pour Copilot CLI (mode stdio)
        $McpServerPath = Join-Path $ProjectRoot "mcp\confluence_mcp_server.py"
        $JiraServerPath = Join-Path $ProjectRoot "mcp\jira_mcp_server.py"

        $copilotConfig = @{
            mcpServers = @{
                "confluence-entreprise" = @{
                    command = $ConfigPython
                    args    = @($McpServerPath)
                    env     = @{}
                }
                "jira" = @{
                    command = $ConfigPython
                    args    = @($JiraServerPath)
                    env     = @{}
                }
            }
        }

        $copilotConfig | ConvertTo-Json -Depth 10 | Set-Content $CopilotConfigFile -Encoding UTF8

        Write-Host "[OK] Configuration MCP pour GitHub Copilot creee (mode stdio)" -ForegroundColor Green
        Write-Host "     Fichier: $CopilotConfigFile" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "[INFO] Copilot demarrera automatiquement les serveurs MCP quand necessaire" -ForegroundColor Cyan
        Write-Host ""
    } else {
        Write-Host "[INFO] Configuration Copilot CLI ignoree" -ForegroundColor Yellow
    }
} else {
    Write-Host "[INFO] GitHub Copilot CLI non detecte" -ForegroundColor Yellow
    Write-Host "      Le binaire 'copilot' n'est pas trouve dans le PATH" -ForegroundColor Gray
    Write-Host ""
}

# ===========================================================
#  Installation Ollama (Agent LLM local)
# ===========================================================
# NOTE IMPORTANTE WINDOWS:
# Sur Windows, Ollama s'installe comme un service Windows qui démarre
# automatiquement au démarrage du système. Contrairement à Linux, il n'y a
# pas besoin de lancer ollama serve manuellement.
# Le service écoute sur le port 11434 et est accessible via http://localhost:11434
# ===========================================================

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "   Installation Ollama (Agent LLM local)" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "[INFO] Sur Windows, Ollama s'installe comme service automatique" -ForegroundColor Cyan
Write-Host "       Il demarrera automatiquement au prochain redemarrage" -ForegroundColor Cyan
Write-Host ""

# Verifier si Ollama est deja installe
$ollamaInstalled = $false
try {
    $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
    if ($ollamaCmd) {
        $ollamaVersion = & ollama --version 2>&1
        Write-Host "[OK] Ollama deja installe ($ollamaVersion)" -ForegroundColor Green
        $ollamaInstalled = $true
    }
} catch {
    $ollamaInstalled = $false
}

if (-not $ollamaInstalled) {
    $installOllama = Read-Host "Installer Ollama (LLM local gratuit) ? (O/n)"

    if ($installOllama -ne "n" -and $installOllama -ne "N") {
        Write-Host "[INFO] Telechargement d'Ollama..." -ForegroundColor Yellow

        # URL de telechargement Ollama pour Windows
        $OllamaUrl = "https://ollama.com/download/OllamaSetup.exe"
        $OllamaInstaller = Join-Path $env:TEMP "OllamaSetup.exe"

        try {
            Invoke-WebRequest -Uri $OllamaUrl -OutFile $OllamaInstaller -UseBasicParsing
            Write-Host "[OK] Ollama telecharge" -ForegroundColor Green

            Write-Host "[INFO] Lancement de l'installateur Ollama..." -ForegroundColor Yellow
            Write-Host "       L'installateur va s'ouvrir dans une nouvelle fenetre" -ForegroundColor Yellow
            Write-Host "       Suivez les instructions puis fermez l'application Ollama si elle s'ouvre" -ForegroundColor Yellow
            Write-Host ""

            # Lancer l'installateur en arriere-plan
            $installProcess = Start-Process -FilePath $OllamaInstaller -PassThru

            # Attendre maximum 60 secondes que l'installation se termine
            Write-Host "[INFO] Attente de la fin de l'installation..." -ForegroundColor Yellow
            $timeout = 60
            $elapsed = 0
            while ($elapsed -lt $timeout) {
                Start-Sleep -Seconds 2
                $elapsed += 2

                # Verifier si ollama.exe existe dans les emplacements standards
                $ollamaLocations = @(
                    "$env:LOCALAPPDATA\Programs\Ollama\ollama.exe",
                    "$env:ProgramFiles\Ollama\ollama.exe"
                )

                $found = $false
                foreach ($location in $ollamaLocations) {
                    if (Test-Path $location) {
                        $found = $true
                        break
                    }
                }

                if ($found) {
                    Write-Host "[OK] Ollama installe avec succes" -ForegroundColor Green
                    $ollamaInstalled = $true
                    break
                }
            }

            # Nettoyer
            Remove-Item $OllamaInstaller -ErrorAction SilentlyContinue

            if (-not $ollamaInstalled) {
                Write-Host "[ATTENTION] Installation Ollama en cours ou terminee" -ForegroundColor Yellow
                Write-Host "            Si l'installation est terminee, fermez l'application Ollama" -ForegroundColor Yellow
                Write-Host "            puis appuyez sur Entree pour continuer" -ForegroundColor Yellow
                Read-Host

                # Verifier a nouveau
                $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
                if ($ollamaCmd) {
                    Write-Host "[OK] Ollama detecte" -ForegroundColor Green
                    $ollamaInstalled = $true
                }
            }

        } catch {
            Write-Host "[ERREUR] Echec du telechargement/installation d'Ollama" -ForegroundColor Red
            Write-Host "         Vous pouvez l'installer manuellement: https://ollama.com/download/windows" -ForegroundColor Yellow
        }
    } else {
        Write-Host "[INFO] Ollama non installe (vous pouvez utiliser Claude CLI ou Copilot)" -ForegroundColor Yellow
    }
}

# Telecharger un modele LLM leger si Ollama est installe
if ($ollamaInstalled) {
    Write-Host ""
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host "   Telechargement modele LLM pour Ollama" -ForegroundColor Cyan
    Write-Host "==========================================================" -ForegroundColor Cyan
    Write-Host ""

    # Verifier si un modele est deja present
    try {
        $ollamaList = & ollama list 2>&1 | Out-String
        $hasModel = $ollamaList -match "llama3.2|mistral|qwen"

        if ($hasModel) {
            Write-Host "[OK] Un modele est deja disponible" -ForegroundColor Green
        } else {
            Write-Host "Modeles disponibles :" -ForegroundColor White
            Write-Host "  1. llama3.2 (2GB) - Recommande, rapide et leger" -ForegroundColor White
            Write-Host "  2. qwen3-vl:4b (4GB) - Vision + Language (multimodal)" -ForegroundColor White
            Write-Host "  3. mistral (4GB) - Puissant et rapide" -ForegroundColor White
            Write-Host "  4. qwen2.5 (1.5GB) - Tres leger" -ForegroundColor White
            Write-Host ""
            $modelChoice = Read-Host "Telecharger un modele ? (1/2/3/4 ou 'n' pour ignorer)"

            switch ($modelChoice) {
                "1" {
                    Write-Host "[INFO] Telechargement de llama3.2 (2GB)..." -ForegroundColor Yellow
                    & ollama pull llama3.2
                    Write-Host "[OK] Modele llama3.2 pret" -ForegroundColor Green
                }
                "2" {
                    Write-Host "[INFO] Telechargement de qwen3-vl:4b (4GB)..." -ForegroundColor Yellow
                    & ollama pull qwen3-vl:4b
                    Write-Host "[OK] Modele qwen3-vl:4b pret" -ForegroundColor Green
                }
                "3" {
                    Write-Host "[INFO] Telechargement de mistral (4GB)..." -ForegroundColor Yellow
                    & ollama pull mistral
                    Write-Host "[OK] Modele mistral pret" -ForegroundColor Green
                }
                "4" {
                    Write-Host "[INFO] Telechargement de qwen2.5 (1.5GB)..." -ForegroundColor Yellow
                    & ollama pull qwen2.5
                    Write-Host "[OK] Modele qwen2.5 pret" -ForegroundColor Green
                }
                default {
                    Write-Host "[INFO] Aucun modele telecharge" -ForegroundColor Yellow
                    Write-Host "       Vous pouvez le faire plus tard avec: ollama pull llama3.2" -ForegroundColor Yellow
                }
            }
        }
    } catch {
        Write-Host "[ATTENTION] Impossible de verifier les modeles Ollama" -ForegroundColor Yellow
        Write-Host "            Vous pouvez telecharger un modele plus tard avec: ollama pull llama3.2" -ForegroundColor Yellow
    }

    # Verifier si le service Ollama est actif
    Write-Host ""
    try {
        $ollamaTest = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -TimeoutSec 2 -ErrorAction SilentlyContinue
        Write-Host "[OK] Service Ollama actif" -ForegroundColor Green
    } catch {
        Write-Host "[INFO] Service Ollama non actif" -ForegroundColor Yellow
        Write-Host "       Il demarrera automatiquement au prochain redemarrage" -ForegroundColor Yellow
    }
}

# ===========================================================
#  Création des fichiers de configuration
# ===========================================================

Write-Host ""
$ConfigDir = Join-Path $ProjectRoot "config"

if (-not (Test-Path $ConfigDir)) {
    New-Item -Path $ConfigDir -ItemType Directory -Force | Out-Null
}

# confluence_config.json
$ConfluenceConfigFile = Join-Path $ConfigDir "confluence_config.json"
if (-not (Test-Path $ConfluenceConfigFile)) {
    Write-Host "[INFO] Creation configuration Confluence..." -ForegroundColor Yellow

    $confluenceConfig = @{
        base_url = "https://confluence.example.com"
        email = ""
        api_token = ""
        default_limit = 25
        mcp_port = 8101
    }

    $confluenceConfig | ConvertTo-Json -Depth 10 | Set-Content $ConfluenceConfigFile -Encoding UTF8
    Write-Host "[OK] config/confluence_config.json cree" -ForegroundColor Green
}

# jira_config.json
$JiraConfigFile = Join-Path $ConfigDir "jira_config.json"
if (-not (Test-Path $JiraConfigFile)) {
    Write-Host "[INFO] Creation configuration Jira..." -ForegroundColor Yellow

    $jiraConfig = @{
        base_url = ""
        email = ""
        api_token = ""
        default_limit = 50
        mcp_port = 8100
    }

    $jiraConfig | ConvertTo-Json -Depth 10 | Set-Content $JiraConfigFile -Encoding UTF8
    Write-Host "[OK] config/jira_config.json cree" -ForegroundColor Green
}

# .env.example
$EnvExampleFile = Join-Path $ConfigDir ".env.example"
if (-not (Test-Path $EnvExampleFile)) {
    @"
# Configuration des agents LLM pour Gradio Unified Agent

# Claude API (Anthropic)
ANTHROPIC_API_KEY=sk-ant-votre-cle-api-ici

# GitHub Copilot / GitHub Models
GITHUB_TOKEN=ghp_votre_token_github_ici

# GitHub Enterprise URL (optionnel)
GITHUB_ENTERPRISE_URL=https://ghe.example.com

# Configuration Ollama (optionnel)
# OLLAMA_HOST=http://localhost:11434
"@ | Set-Content $EnvExampleFile -Encoding UTF8
    Write-Host "[OK] config/.env.example cree" -ForegroundColor Green
}

Write-Host ""
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "            Installation terminee" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Prochaines etapes :" -ForegroundColor Yellow
Write-Host ""
Write-Host "1. Configuration Confluence :" -ForegroundColor Cyan
Write-Host "   notepad config\confluence_config.json" -ForegroundColor White
Write-Host "   (Ajoutez vos credentials Confluence)" -ForegroundColor Gray
Write-Host ""

if ($setupClaude -ne "n" -and $setupClaude -ne "N") {
    Write-Host "2. Claude Desktop :" -ForegroundColor Cyan
    Write-Host "   [!] Redemarrez Claude Desktop" -ForegroundColor Yellow
    Write-Host "   [OK] Verifiez l'icone des outils MCP" -ForegroundColor Green
    Write-Host ""
    Write-Host "3. Interface Gradio (alternative) :" -ForegroundColor Cyan
} else {
    Write-Host "2. Interface Gradio :" -ForegroundColor Cyan
}
Write-Host "   .\run.ps1" -ForegroundColor White
Write-Host "   URL: http://localhost:7860" -ForegroundColor White
Write-Host ""

if ($setupClaude -ne "n" -and $setupClaude -ne "N") {
    Write-Host "4. Agents disponibles :" -ForegroundColor Cyan
} else {
    Write-Host "3. Agents disponibles :" -ForegroundColor Cyan
}

# Afficher le statut des agents
if ($ollamaInstalled) {
    try {
        $ollamaList = & ollama list 2>&1 | Out-String
        $hasModel = $ollamaList -match "llama3.2|mistral|qwen"
        if ($hasModel) {
            Write-Host "   [OK] Ollama (service Windows, port 11434) - PRET" -ForegroundColor Green
        } else {
            Write-Host "   [!] Ollama (service Windows installe, ajoutez un modele: ollama pull llama3.2)" -ForegroundColor Yellow
        }
    } catch {
        Write-Host "   [!] Ollama (service Windows installe, ajoutez un modele: ollama pull llama3.2)" -ForegroundColor Yellow
    }
} else {
    Write-Host "   [ ] Ollama (non installe)" -ForegroundColor Gray
}

if ($setupClaude -ne "n" -and $setupClaude -ne "N") {
    Write-Host "   [OK] Claude Desktop - CONFIGURE" -ForegroundColor Green
}

Write-Host "   [ ] Claude CLI (configurez ANTHROPIC_API_KEY dans config\.env)" -ForegroundColor Gray

$copilotCmd = Get-Command copilot -ErrorAction SilentlyContinue
if ($copilotCmd) {
    if ($setupCopilot -ne "n" -and $setupCopilot -ne "N") {
        Write-Host "   [OK] Copilot CLI - CONFIGURE" -ForegroundColor Green
        Write-Host "       Config MCP: ~/.config/github-copilot/mcp_servers.json" -ForegroundColor Gray
    } else {
        Write-Host "   [ ] Copilot CLI (configurez avec: .\setup_os\windows\setup.ps1)" -ForegroundColor Gray
    }
} else {
    Write-Host "   [ ] Copilot CLI (binaire 'copilot' non trouve)" -ForegroundColor Gray
}

Write-Host ""

if ($useVenv) {
    Write-Host "[INFO] Pour reactiver le venv :" -ForegroundColor Yellow
    Write-Host "   .\activate.bat" -ForegroundColor White
    Write-Host ""
}

if ($ollamaInstalled) {
    $needsReboot = $false
    try {
        $ollamaCmd = Get-Command ollama -ErrorAction SilentlyContinue
        if (-not $ollamaCmd) {
            $needsReboot = $true
        }
    } catch {
        $needsReboot = $true
    }

    if ($needsReboot) {
        Write-Host "==========================================================" -ForegroundColor Yellow
        Write-Host "[!] IMPORTANT: Redemarrage necessaire" -ForegroundColor Yellow
        Write-Host "==========================================================" -ForegroundColor Yellow
        Write-Host ""
        Write-Host "Ollama a ete installe comme service Windows" -ForegroundColor White
        Write-Host "Pour que le service demarre automatiquement, vous devez:" -ForegroundColor White
        Write-Host ""
        Write-Host "  1. Redemarrer votre ordinateur" -ForegroundColor Cyan
        Write-Host "  2. Apres le redemarrage, Ollama sera accessible sur le port 11434" -ForegroundColor Cyan
        Write-Host "  3. Aucune autre action manuelle necessaire !" -ForegroundColor Green
        Write-Host ""
        Write-Host "Alternative sans redemarrage:" -ForegroundColor Gray
        Write-Host "  - Recherchez 'Services' dans Windows" -ForegroundColor Gray
        Write-Host "  - Trouvez le service 'Ollama' et demarrez-le manuellement" -ForegroundColor Gray
        Write-Host ""
    } else {
        Write-Host ""
        Write-Host "[OK] Ollama est pret a l'emploi (accessible sur port 11434)" -ForegroundColor Green
        Write-Host ""
    }
}

Write-Host "Installation terminee - Vous etes pret !" -ForegroundColor Green
Write-Host ""

pause
