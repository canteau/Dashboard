#!/usr/bin/env pwsh
# Installe le gateway MCP (mcp-one4all) pour Claude Code, Claude Desktop
# et GitHub Copilot CLI sur Windows. Idempotent: relancable sans risque.
#
# Ne code aucun chemin en dur: le lanceur et les chemins de config sont
# derives a l'execution (gateway/install_config.py fait deja Claude
# Desktop + VS Code + fichier legacy Copilot; ce script complete avec
# Claude Code CLI et Copilot CLI natif).

$ErrorActionPreference = "Stop"

$ScriptDir   = Split-Path -Parent $MyInvocation.MyCommand.Path
$ServerName  = "mcp-one4all"
$Launcher    = Join-Path $HOME ".local\bin\$ServerName.cmd"

function Log($msg) { Write-Host "[install] $msg" }

# 1. Lanceur + config Claude Desktop / VS Code / Copilot (fichier JSON legacy)
Log "installation du lanceur et des configs Claude Desktop / VS Code..."
$py = Get-Command py -ErrorAction SilentlyContinue
if (-not $py) { $py = Get-Command python -ErrorAction SilentlyContinue }
if (-not $py) {
    Write-Error "Python introuvable (ni 'py' ni 'python' sur le PATH)."
    exit 1
}
& $py.Source (Join-Path $ScriptDir "install_config.py")

if (-not (Test-Path $Launcher)) {
    Write-Error "Lanceur introuvable: $Launcher"
    exit 1
}

$localBin = Join-Path $HOME ".local\bin"
if (($env:Path -split ";") -notcontains $localBin) {
    Log "ATTENTION: $localBin n'est pas sur le PATH de cette session."
}

# 2. Claude Code CLI
$claude = Get-Command claude -ErrorAction SilentlyContinue
if ($claude) {
    & claude mcp get $ServerName *> $null
    if ($LASTEXITCODE -eq 0) {
        Log "Claude Code: '$ServerName' deja enregistre (user scope), rien a faire."
    } else {
        Log "Claude Code: enregistrement de '$ServerName'..."
        & claude mcp add $ServerName -s user -- $Launcher
    }
} else {
    Log "Claude Code CLI ('claude') introuvable sur le PATH, etape ignoree."
}

# 3. GitHub Copilot CLI
$copilot = Get-Command copilot -ErrorAction SilentlyContinue
if ($copilot) {
    & copilot mcp get $ServerName *> $null
    if ($LASTEXITCODE -eq 0) {
        Log "Copilot CLI: '$ServerName' deja enregistre, rien a faire."
    } else {
        Log "Copilot CLI: enregistrement de '$ServerName'..."
        & copilot mcp add $ServerName -- $Launcher
    }
} else {
    Log "Copilot CLI ('copilot') introuvable sur le PATH, etape ignoree."
}

Log "termine."
