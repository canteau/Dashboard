# Script de lancement - Confluence (Windows)

# Detecter le repertoire racine du projet
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$ProjectRoot = Split-Path -Parent (Split-Path -Parent $ScriptDir)

# Se placer dans le repertoire racine
Set-Location $ProjectRoot

# ===========================================================
#  Activation automatique du venv (si présent)
# ===========================================================

$PythonCmd = $null

# 1. Verifier venv Python (prioritaire si existant)
$VenvPath = Join-Path $ProjectRoot "venv"
$VenvActivate = Join-Path $VenvPath "Scripts\Activate.ps1"
$VenvPython = Join-Path $VenvPath "Scripts\python.exe"

if ((Test-Path $VenvPath) -and (Test-Path $VenvActivate)) {
    Write-Host "[INFO] Environnement virtuel detecte, activation en cours..." -ForegroundColor Yellow

    # Activer le venv
    try {
        & $VenvActivate

        # Verifier que l'activation a fonctionne
        if ($env:VIRTUAL_ENV) {
            Write-Host "[OK] Environnement virtuel active: $env:VIRTUAL_ENV" -ForegroundColor Green

            # Verifier que le Python du venv est bien utilise
            $PythonCmd = (Get-Command python -ErrorAction SilentlyContinue).Source
            if ($PythonCmd -and $PythonCmd.StartsWith($VenvPath)) {
                Write-Host "[OK] Python du venv: $PythonCmd" -ForegroundColor Green
            } else {
                Write-Host "[ATTENTION] Le Python utilise n'est pas celui du venv" -ForegroundColor Yellow
                Write-Host "            Attendu: $VenvPython" -ForegroundColor Yellow
                Write-Host "            Trouve: $PythonCmd" -ForegroundColor Yellow
                $continue = Read-Host "Continuer quand meme ? (o/N)"
                if ($continue -ne "o" -and $continue -ne "O") {
                    exit 1
                }
            }
        } else {
            Write-Host "[ERREUR] L'activation du venv a echoue" -ForegroundColor Red
            Write-Host "         Essayez manuellement: .\venv\Scripts\Activate.ps1" -ForegroundColor Yellow
            pause
            exit 1
        }
    } catch {
        Write-Host "[ERREUR] Impossible d'activer le venv: $_" -ForegroundColor Red
        Write-Host "         Essayez manuellement: .\venv\Scripts\Activate.ps1" -ForegroundColor Yellow
        pause
        exit 1
    }
    Write-Host ""
} elseif (Test-Path $VenvPath) {
    Write-Host "[ATTENTION] Repertoire venv\ existe mais venv\Scripts\Activate.ps1 introuvable; passage au fallback Python" -ForegroundColor Yellow
    Write-Host "            Vous pouvez recréer le venv avec: .\setup_os\windows\setup.ps1" -ForegroundColor Yellow
    # Ne pas quitter: continuer vers les fallback (python_embed ou python systeme)
}

# 2. Fallback: Verifier Python embeddable (si pas de venv)
if (-not $PythonCmd) {
    $EmbedPython = Join-Path $ProjectRoot "python_embed\python.exe"
    if (Test-Path $EmbedPython) {
        $PythonCmd = $EmbedPython
        Write-Host "[INFO] Utilisation de Python embeddable" -ForegroundColor Yellow

        # Ajouter le repertoire Scripts au PATH pour cette session
        $ScriptsDir = Join-Path $ProjectRoot "python_embed\Scripts"
        if (Test-Path $ScriptsDir) {
            $env:Path = "$ScriptsDir;$env:Path"
        }
        Write-Host ""
    }
}

# 3. Fallback: Verifier Python systeme
if (-not $PythonCmd) {
    $SystemPython = Get-Command python -ErrorAction SilentlyContinue
    if ($SystemPython) {
        $PythonCmd = $SystemPython.Source
        Write-Host "[INFO] Utilisation de Python systeme" -ForegroundColor Yellow
        Write-Host ""
    }
}

# Erreur si aucun Python trouve
if (-not $PythonCmd) {
    Write-Host "[ERREUR] Python introuvable" -ForegroundColor Red
    Write-Host "Executez d'abord: .\setup_os\windows\setup.ps1" -ForegroundColor Yellow
    pause
    exit 1
}

Clear-Host
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host "      Confluence & Jira - Serveur MCP + Gradio" -ForegroundColor Cyan
Write-Host "==========================================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "Que voulez-vous lancer ?" -ForegroundColor White
Write-Host ""
Write-Host "  1.  Serveur MCP HTTP uniquement (Confluence + Jira)" -ForegroundColor White
Write-Host "     --> Port 5000 | API REST pour agents externes" -ForegroundColor Gray
Write-Host ""
Write-Host "  2.  MCP + Gradio (recommande)" -ForegroundColor White
Write-Host "     --> Lance automatiquement MCP HTTP + Interface Gradio" -ForegroundColor Gray
Write-Host "     --> Port 5000 (MCP) + Port 7860 (Gradio)" -ForegroundColor Gray
Write-Host ""
Write-Host "  3.  Gradio uniquement (mode debug)" -ForegroundColor White
Write-Host "     --> Port 7860 | Sans demarrage automatique du MCP" -ForegroundColor Gray
Write-Host "     --> Utile pour deboguer Gradio independamment" -ForegroundColor Gray
Write-Host ""
Write-Host "  4.  Test de connexion Confluence" -ForegroundColor White
Write-Host ""
Write-Host "  5.  Test de connexion Jira" -ForegroundColor White
Write-Host ""
Write-Host "  6.  Purger les processus Python MCP en cours" -ForegroundColor White
Write-Host "     --> Tue tous les processus Python lies aux serveurs MCP" -ForegroundColor Gray
Write-Host "     --> Utile si des processus sont restes actifs" -ForegroundColor Gray
Write-Host ""
$choice = Read-Host "Choix (1-6)"

switch ($choice) {
    "1" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Lancement Serveur MCP HTTP (Confluence + Jira)" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""

        # Note: Sur Windows, Ollama est un service qui démarre automatiquement
        # Pas besoin de vérifier ici, le serveur MCP vérifiera au besoin

        Write-Host " URL: http://localhost:5000" -ForegroundColor Green
        Write-Host " Endpoints disponibles:" -ForegroundColor White
        Write-Host "   - POST /api/confluence/search" -ForegroundColor Gray
        Write-Host "   - GET  /api/confluence/spaces" -ForegroundColor Gray
        Write-Host "   - POST /api/confluence/page" -ForegroundColor Gray
        Write-Host "   - GET  /api/jira/test" -ForegroundColor Gray
        Write-Host "   - POST /api/jira/search" -ForegroundColor Gray
        Write-Host "   - POST /api/file/create" -ForegroundColor Gray
        Write-Host "   - POST /api/file/read" -ForegroundColor Gray
        Write-Host ""
        Write-Host " Utilisez Ctrl+C pour arreter" -ForegroundColor Yellow
        Write-Host ""

        $mcpServerScript = Join-Path $ProjectRoot "python_prg\confluence_http_server.py"
        & "$PythonCmd" "$mcpServerScript"
    }
    "2" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Lancement MCP + Gradio" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""

        # Charger le .env s'il existe
        $EnvFile = Join-Path $ProjectRoot "config\.env"
        if (Test-Path $EnvFile) {
            Write-Verbose "[INFO] Chargement de la configuration config\.env..."
            Get-Content $EnvFile | ForEach-Object {
                if ($_ -match '^([^#][^=]+)=(.*)$') {
                    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
                }
            }
            Write-Verbose " Configuration chargee"
            Write-Verbose ""
        }

        # Vérifier Ollama (Windows : service automatique)
        Write-Host "[INFO] Verification d'Ollama..." -ForegroundColor Yellow
        try {
            $ollamaTest = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -UseBasicParsing -TimeoutSec 3 -ErrorAction Stop
            Write-Host " Ollama actif (service Windows, port 11434)" -ForegroundColor Green
            Write-Host ""
        }
        catch {
            # Vérifier si le service Ollama existe et tourne
            $ollamaService = Get-Service -Name "Ollama" -ErrorAction SilentlyContinue
            if ($ollamaService) {
                if ($ollamaService.Status -eq "Running") {
                    Write-Host "  Ollama : service demarre mais API non accessible" -ForegroundColor Yellow
                    Write-Host "  Le service peut avoir besoin de quelques secondes pour etre pret" -ForegroundColor Yellow
                } else {
                    Write-Host "  Ollama : service installe mais arrete (statut: $($ollamaService.Status))" -ForegroundColor Yellow
                    Write-Host "  Demarrez-le manuellement ou redemarrez l'ordinateur" -ForegroundColor Yellow
                }
            } else {
                Write-Host "  Ollama non installe (service non trouve)" -ForegroundColor Yellow
            }
            Write-Host ""
        }

        # Verifier et demarrer le serveur MCP HTTP si necessaire
        # Réduire la verbosité: informations et debug seront envoyés en Write-Verbose
        $OriginalVerbosePreference = $VerbosePreference
        $VerbosePreference = 'SilentlyContinue'
        Write-Verbose "[INFO] Verification du serveur MCP HTTP..."
        try {
            $mcpTest = Invoke-WebRequest -Uri "http://localhost:5000/health" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
            Write-Verbose " Serveur MCP HTTP deja actif (port 5000)"
            $MCP_STARTED_BY_SCRIPT = $false
        }
        catch {
            Write-Verbose "  Serveur MCP HTTP non actif"
            Write-Verbose "[INFO] Demarrage automatique du serveur MCP HTTP..."

            # Créer le répertoire logs/ si nécessaire
            $LogsDir = Join-Path $ProjectRoot "logs"
            if (-not (Test-Path $LogsDir)) {
                try {
                    New-Item -Path $LogsDir -ItemType Directory -Force | Out-Null
                    Write-Verbose "[INFO] Dossier de logs cree: $LogsDir"
                } catch {
                    Write-Warning "Impossible de creer le dossier de logs: $LogsDir - $_"
                }
            }

            $mcpLogFile = Join-Path $LogsDir "mcp_server_gradio.log"
            $mcpServerScript = Join-Path $ProjectRoot "python_prg\confluence_http_server.py"

            # Diagnostics: si on utilise le Python embeddable, s'assurer que PYTHONHOME est defini
            if ($PythonCmd -and $PythonCmd -match "python_embed") {
                $env:PYTHONHOME = Join-Path $ProjectRoot "python_embed"
                Write-Verbose "[DEBUG] PYTHONHOME defini pour Python embeddable: $env:PYTHONHOME"
            }

            # Créer le fichier de log vide
            try {
                if (-not (Test-Path $mcpLogFile)) {
                    New-Item -Path $mcpLogFile -ItemType File -Force | Out-Null
                }
            } catch {
                Write-Warning "Impossible de creer le fichier de log: $_"
            }

            # Lancer Python en arrière-plan via cmd.exe avec redirection combinée
            try {
                # Créer une commande cmd qui redirige stdout et stderr vers le même fichier
                $cmdArgs = "/c `"`"$PythonCmd`" -u `"$mcpServerScript`" >> `"$mcpLogFile`" 2>&1`""

                $mcpProcess = Start-Process -FilePath "cmd.exe" `
                    -ArgumentList $cmdArgs `
                    -WorkingDirectory $ProjectRoot `
                    -WindowStyle Hidden `
                    -PassThru

                $MCP_PID = $mcpProcess.Id
                Write-Verbose "[INFO] Serveur MCP lance (PID: $MCP_PID), logs: $mcpLogFile"
            } catch {
                Write-Host "[ERREUR] Impossible de lancer le serveur MCP: $_" -ForegroundColor Red
                Write-Host "  Verifiez que $PythonCmd est accessible" -ForegroundColor Yellow
                pause
                exit 1
            }
            $MCP_STARTED_BY_SCRIPT = $true

            # Attendre que le serveur demarre (max 15 secondes)
            # Tester plusieurs hotes (localhost, 127.0.0.1, adresses IP locales)
            $hosts = @("localhost","127.0.0.1")
            try {
                $localIPs = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -and $_.IPAddress -ne '127.0.0.1' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -ExpandProperty IPAddress
                if ($localIPs) { $hosts += $localIPs }
            } catch {
                # ignore on older systems without Get-NetIPAddress
            }

            $found = $false
            Write-Host "    Attente du demarrage" -NoNewline
            for ($i = 0; $i -lt 15 -and -not $found; $i++) {
                Start-Sleep -Seconds 1
                Write-Host "." -NoNewline
                foreach ($h in $hosts) {
                    try {
                        $url = "http://$h:5000/health"
                        $test = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1 -ErrorAction SilentlyContinue
                        if ($test -and $test.StatusCode -eq 200) {
                            Write-Host ""
                            Write-Host " Serveur MCP HTTP demarre (PID: $MCP_PID, url: $url)" -ForegroundColor Green
                            Write-Verbose "  Logs: $mcpLogFile"
                            $found = $true
                            break
                        }
                    } catch {
                        # continue
                    }
                }
            }

            # Verifier que le serveur est bien demarre
            # Verification finale: essayer plusieurs hotes
            $healthy = $false
            $hosts = @("localhost","127.0.0.1")
            try {
                $localIPs = Get-NetIPAddress -AddressFamily IPv4 -ErrorAction SilentlyContinue | Where-Object { $_.IPAddress -and $_.IPAddress -ne '127.0.0.1' -and $_.PrefixOrigin -ne 'WellKnown' } | Select-Object -ExpandProperty IPAddress
                if ($localIPs) { $hosts += $localIPs }
            } catch {
                # ignore
            }

            foreach ($h in $hosts) {
                try {
                    $url = "http://$h:5000/health"
                    $test = Invoke-WebRequest -Uri $url -UseBasicParsing -TimeoutSec 1 -ErrorAction SilentlyContinue
                    if ($test -and $test.StatusCode -eq 200) { $healthy = $true; break }
                } catch {
                    # continue
                }
            }

            if (-not $healthy) {
                Write-Host ""
                Write-Host " ATTENTION: Le serveur MCP ne repond pas a /health" -ForegroundColor Yellow
                Write-Host "  Le serveur continue en arriere-plan (PID: $MCP_PID)" -ForegroundColor Yellow
                Write-Host "  Logs: $mcpLogFile" -ForegroundColor Gray
                Write-Host ""
                Write-Host "  Le serveur peut avoir besoin de plus de temps pour demarrer." -ForegroundColor Gray
                Write-Host "  Gradio va quand meme se lancer..." -ForegroundColor Cyan
                Write-Host ""
            } else {
                Write-Host ""
            }
        }

        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Lancement de l'Interface Gradio" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host " Interface web: http://localhost:7860" -ForegroundColor Green
        Write-Host " Logs et fichiers: logs\" -ForegroundColor Gray
        Write-Host ""
        Write-Host " Agents disponibles:" -ForegroundColor White
        # Vérifier les agents disponibles
        try {
            $ollamaTest = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -UseBasicParsing -TimeoutSec 1 -ErrorAction SilentlyContinue
            Write-Host "    Ollama (local, gratuit)" -ForegroundColor White
        } catch {
            Write-Host "     Ollama (non disponible)" -ForegroundColor Gray
        }

        if ($env:GITHUB_TOKEN) {
            Write-Host "    GitHub Models (GHE)" -ForegroundColor White
        } else {
            Write-Host "     GitHub Models (configurez GITHUB_TOKEN dans .env)" -ForegroundColor Gray
        }

        if ($env:ANTHROPIC_API_KEY) {
            Write-Host "    Claude CLI (API Anthropic)" -ForegroundColor White
        } else {
            Write-Host "     Claude CLI (configurez ANTHROPIC_API_KEY)" -ForegroundColor Gray
        }

        Write-Host ""
        Write-Host " Appuyez sur Ctrl+C pour arreter" -ForegroundColor Yellow
        Write-Host ""

        $gradioScript = Join-Path $ProjectRoot "python_prg\gradio_unified_agent.py"

        # Lancer l'interface Gradio (mode synchrone comme Linux)
        & "$PythonCmd" "$gradioScript"

        # Cleanup (arrêter le serveur MCP seulement si on l'a démarré)
        Write-Host ""
        Write-Host "[INFO] Nettoyage..." -ForegroundColor Yellow
        if ($MCP_STARTED_BY_SCRIPT -and $MCP_PID) {
            Stop-Process -Id $MCP_PID -Force -ErrorAction SilentlyContinue
            Write-Host " Serveur MCP HTTP arrete (demarre automatiquement)" -ForegroundColor Green
        }

        Write-Host "Au revoir" -ForegroundColor Cyan
    }
    "3" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Lancement Gradio uniquement (mode debug)" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""

        # Charger le .env s'il existe
        $EnvFile = Join-Path $ProjectRoot "config\.env"
        if (Test-Path $EnvFile) {
            Write-Host "[INFO] Chargement de la configuration config\.env..." -ForegroundColor Yellow
            Get-Content $EnvFile | ForEach-Object {
                if ($_ -match '^([^#][^=]+)=(.*)$') {
                    [Environment]::SetEnvironmentVariable($matches[1].Trim(), $matches[2].Trim(), "Process")
                }
            }
            Write-Host " Configuration chargee" -ForegroundColor Green
            Write-Host ""
        }

        # Verifier Ollama (uniquement via l'API)
        Write-Host "[INFO] Verification d'Ollama..." -ForegroundColor Yellow
        try {
            $ollamaTest = Invoke-WebRequest -Uri "http://localhost:11434/api/tags" -UseBasicParsing -TimeoutSec 2 -ErrorAction SilentlyContinue
            Write-Host " Ollama actif (API port 11434)" -ForegroundColor Green
        }
        catch {
            Write-Host "  Ollama non actif (API non accessible sur port 11434)" -ForegroundColor Yellow
            Write-Host "  Si Ollama est installe, demarrez-le manuellement" -ForegroundColor Yellow
        }

        # Verifier le serveur MCP HTTP
        Write-Host "[INFO] Verification du serveur MCP HTTP..." -ForegroundColor Yellow
        try {
            $mcpTest = Invoke-WebRequest -Uri "http://localhost:5000/health" -TimeoutSec 2 -ErrorAction SilentlyContinue
            Write-Host " Serveur MCP HTTP actif (port 5000)" -ForegroundColor Green
        }
        catch {
            Write-Host " ATTENTION: Serveur MCP HTTP non actif" -ForegroundColor Red
            Write-Host "  L'interface Gradio necessite le serveur MCP" -ForegroundColor Yellow
            Write-Host "  Lancez-le avec l'option 1 dans une autre fenetre" -ForegroundColor Yellow
        }

        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Lancement de l'Interface Gradio (mode debug)" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host " Interface web: http://localhost:7860" -ForegroundColor Green
        Write-Host " Mode: Debug (sans demarrage auto du MCP)" -ForegroundColor Gray
        Write-Host ""
        Write-Host " Appuyez sur Ctrl+C pour arreter" -ForegroundColor Yellow
        Write-Host ""

        $gradioScript = Join-Path $ProjectRoot "python_prg\gradio_unified_agent.py"
        & "$PythonCmd" "$gradioScript"
    }
    "4" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Test de connexion Confluence" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""

        $testScript = Join-Path $ProjectRoot "test\test_connection.py"
        & "$PythonCmd" "$testScript"
        Write-Host ""
        pause
    }
    "5" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Test de connexion Jira" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""

        $testScript = Join-Path $ProjectRoot "test\test_jira_mcp.py"
        & "$PythonCmd" "$testScript"
        Write-Host ""
        pause
    }
    "6" {
        Write-Host ""
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host "    Purge des processus Python MCP" -ForegroundColor Cyan
        Write-Host "==========================================================" -ForegroundColor Cyan
        Write-Host ""
        Write-Host "[INFO] Recherche des processus Python MCP actifs..." -ForegroundColor Yellow
        Write-Host ""

        # Rechercher les processus Python liés aux serveurs MCP
        $MCPProcesses = Get-Process -ErrorAction SilentlyContinue | Where-Object {
            $_.ProcessName -match "python" -and
            $_.CommandLine -match "(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)"
        }

        # Fallback si CommandLine n'est pas disponible (certaines versions de PowerShell)
        if (-not $MCPProcesses) {
            $MCPProcesses = Get-WmiObject Win32_Process -ErrorAction SilentlyContinue | Where-Object {
                $_.Name -match "python" -and
                $_.CommandLine -match "(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)"
            }
        }

        if (-not $MCPProcesses -or $MCPProcesses.Count -eq 0) {
            Write-Host "√ Aucun processus Python MCP en cours d'execution" -ForegroundColor Green
            Write-Host ""
            Write-Host "Ports réseau utilisés:" -ForegroundColor White
            Write-Host ""

            # Vérifier les ports
            $Port5000 = Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue
            if ($Port5000) {
                Write-Host "  ⚠  Port 5000 (MCP HTTP) OCCUPE" -ForegroundColor Yellow
                $Proc5000 = Get-Process -Id $Port5000.OwningProcess -ErrorAction SilentlyContinue
                if ($Proc5000) {
                    Write-Host "     Processus: $($Proc5000.ProcessName) (PID: $($Proc5000.Id))" -ForegroundColor Gray
                }
            } else {
                Write-Host "  √  Port 5000 (MCP HTTP) libre" -ForegroundColor Green
            }

            $Port7860 = Get-NetTCPConnection -LocalPort 7860 -ErrorAction SilentlyContinue
            if ($Port7860) {
                Write-Host "  ⚠  Port 7860 (Gradio) OCCUPE" -ForegroundColor Yellow
                $Proc7860 = Get-Process -Id $Port7860.OwningProcess -ErrorAction SilentlyContinue
                if ($Proc7860) {
                    Write-Host "     Processus: $($Proc7860.ProcessName) (PID: $($Proc7860.Id))" -ForegroundColor Gray
                }
            } else {
                Write-Host "  √  Port 7860 (Gradio) libre" -ForegroundColor Green
            }

            Write-Host ""
            pause
            exit 0
        }

        Write-Host "Processus Python MCP trouvés:" -ForegroundColor White
        Write-Host ""

        foreach ($proc in $MCPProcesses) {
            $cmdLine = ""
            if ($proc.CommandLine) {
                $cmdLine = $proc.CommandLine
            } else {
                # Fallback WMI
                $wmiProc = Get-WmiObject Win32_Process -Filter "ProcessId = $($proc.ProcessId)" -ErrorAction SilentlyContinue
                if ($wmiProc) {
                    $cmdLine = $wmiProc.CommandLine
                }
            }

            # Extraire le nom du script
            $scriptName = "N/A"
            if ($cmdLine -match "(confluence_http_server|gradio_unified_agent|jira_mcp_server|confluence_mcp_server)\.py") {
                $scriptName = $matches[1] + ".py"
            }

            if ($proc.Id) {
                Write-Host "  [PID $($proc.Id.ToString().PadLeft(5))] $scriptName" -ForegroundColor Gray
            } else {
                Write-Host "  [PID $($proc.ProcessId.ToString().PadLeft(5))] $scriptName" -ForegroundColor Gray
            }
        }

        Write-Host ""
        Write-Host "Total: $($MCPProcesses.Count) processus" -ForegroundColor White
        Write-Host ""

        # Demander confirmation
        $confirm = Read-Host "⚠  Voulez-vous tuer ces processus ? (o/N)"

        if ($confirm -eq "o" -or $confirm -eq "O") {
            Write-Host ""
            Write-Host "[INFO] Arrêt des processus en cours..." -ForegroundColor Yellow

            $KilledCount = 0
            $FailedCount = 0

            foreach ($proc in $MCPProcesses) {
                $pid = if ($proc.Id) { $proc.Id } else { $proc.ProcessId }

                try {
                    Stop-Process -Id $pid -Force -ErrorAction Stop
                    Write-Host "  √ Processus $pid tué" -ForegroundColor Green
                    $KilledCount++
                } catch {
                    Write-Host "  × Impossible de tuer le processus $pid : $_" -ForegroundColor Red
                    $FailedCount++
                }
            }

            # Attendre un peu
            Start-Sleep -Seconds 2

            Write-Host ""
            Write-Host "==========================================================" -ForegroundColor Cyan
            Write-Host "  Résumé" -ForegroundColor Cyan
            Write-Host "==========================================================" -ForegroundColor Cyan
            Write-Host "  Processus tués: $KilledCount" -ForegroundColor White
            if ($FailedCount -gt 0) {
                Write-Host "  Échecs: $FailedCount" -ForegroundColor Red
            }
            Write-Host ""

            # Vérifier les ports
            Write-Host "État des ports:" -ForegroundColor White
            $Port5000 = Get-NetTCPConnection -LocalPort 5000 -ErrorAction SilentlyContinue
            if ($Port5000) {
                Write-Host "  ⚠  Port 5000 (MCP HTTP) toujours occupé" -ForegroundColor Yellow
            } else {
                Write-Host "  √  Port 5000 (MCP HTTP) libre" -ForegroundColor Green
            }

            $Port7860 = Get-NetTCPConnection -LocalPort 7860 -ErrorAction SilentlyContinue
            if ($Port7860) {
                Write-Host "  ⚠  Port 7860 (Gradio) toujours occupé" -ForegroundColor Yellow
            } else {
                Write-Host "  √  Port 7860 (Gradio) libre" -ForegroundColor Green
            }
            Write-Host ""
        } else {
            Write-Host ""
            Write-Host "× Opération annulée" -ForegroundColor Yellow
            Write-Host ""
        }

        pause
    }
    default {
        Write-Host ""
        Write-Host " Choix invalide. Veuillez choisir 1, 2, 3, 4, 5 ou 6." -ForegroundColor Red
        pause
        exit 1
    }
}
