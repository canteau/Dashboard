<#
 Prépare tout l'environnement du Dashboard (Windows) : outils, venv Python de la Gateway et du MCP,
 modèle LLM local, dépendances et build du front. Rejouable sans risque (ne refait que ce qui manque).

   .\install.ps1                  installation complète
   .\install.ps1 -InstallDeps     installe aussi Python / Node / Git manquants (winget)
   .\install.ps1 -NoModel         sans le modèle local (~2 Go) : si seul un LLM distant sert
   .\install.ps1 -Vulkan          recompile llama-cpp-python avec Vulkan (SDK Vulkan + VS Build Tools requis), puis redémarrer le Dashboard
   .\install.ps1 -Rebuild         recrée les venv et reconstruit le front

 Si l'exécution de scripts est bloquée :  powershell -ExecutionPolicy Bypass -File .\install.ps1
#>
param([switch]$InstallDeps, [switch]$NoModel, [switch]$Rebuild, [switch]$Vulkan)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$Root = $PSScriptRoot

function Say($m)  { Write-Host "`n[install] $m" -ForegroundColor Cyan }
function Ok($m)   { Write-Host "  OK $m" -ForegroundColor Green }
function Warn($m) { Write-Host "  !  $m" -ForegroundColor Yellow }
function Die($m)  { Write-Host "`n[install] ECHEC : $m" -ForegroundColor Red; exit 1 }
function Have($c) { [bool](Get-Command $c -ErrorAction SilentlyContinue) }
function Run($exe, [string[]]$a) { & $exe @a; if ($LASTEXITCODE -ne 0) { Die "$exe $($a -join ' ') a échoué (code $LASTEXITCODE)" } }
function Refresh-Path { $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User") }

# ---------- 1. Prérequis ----------
Say "Vérification des prérequis"
function Find-Python {
  foreach ($c in @("py -3.12","py -3.11","py -3.10","python")) {
    $p = $c.Split(" "); $exe = $p[0]; $args0 = @($p | Select-Object -Skip 1)
    if (-not (Have $exe)) { continue }
    & $exe @args0 -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" 2>$null
    if ($LASTEXITCODE -eq 0) { return ,(@($exe) + $args0) }
  }
  return $null
}
$py = Find-Python
$nodeOk = (Have node) -and ([int]((node -v).TrimStart("v").Split(".")[0]) -ge 18)
if ((-not $py) -or (-not $nodeOk) -or (-not (Have git))) {
  $miss = @(); if (-not $py) { $miss += "Python>=3.10" }; if (-not $nodeOk) { $miss += "Node>=18" }; if (-not (Have git)) { $miss += "Git" }
  Warn "manquant : $($miss -join ', ')"
  if ($InstallDeps -and (Have winget)) {
    if (-not $py)    { Run winget @("install","-e","--id","Python.Python.3.12","--accept-package-agreements","--accept-source-agreements") }
    if (-not $nodeOk){ Run winget @("install","-e","--id","OpenJS.NodeJS.LTS","--accept-package-agreements","--accept-source-agreements") }
    if (-not (Have git)) { Run winget @("install","-e","--id","Git.Git","--accept-package-agreements","--accept-source-agreements") }
    Refresh-Path
    $py = Find-Python
    $nodeOk = (Have node)
  } else {
    Die "prérequis absents. Relance avec -InstallDeps (winget) ou installe Python >= 3.10 (python.org, cocher 'Add to PATH'), Node >= 18 (nodejs.org) et Git."
  }
}
if (-not $py) { Die "Python >= 3.10 introuvable (ouvre un NOUVEAU terminal après l'installation pour mettre à jour le PATH)." }
if (-not (Have node) -or -not (Have npm)) { Die "Node.js / npm introuvables (ouvre un NOUVEAU terminal après l'installation)." }
function Py { param([string[]]$a) & $py[0] @($py | Select-Object -Skip 1) @a; if ($LASTEXITCODE -ne 0) { Die "python $($a -join ' ') a échoué" } }
Ok "Python $((Py @('-V')) -join ''), Node $(node -v), npm $(npm -v)"

# ---------- 2. Gateway ----------
Say "Gateway Python (gateway\.venv)"
if ($Rebuild -and (Test-Path gateway\.venv)) { Remove-Item -Recurse -Force gateway\.venv }
if (-not (Test-Path gateway\.venv\Scripts\python.exe)) { Py @("-m","venv","gateway\.venv") }
Run "gateway\.venv\Scripts\python.exe" @("-m","pip","install","-q","--upgrade","pip")
Write-Host "  (llama-cpp-python : si aucun binaire précompilé n'existe, il faut 'Visual Studio Build Tools' avec le composant C++)"
& "gateway\.venv\Scripts\python.exe" -m pip install -q -r gateway\requirements.txt
if ($LASTEXITCODE -ne 0) {
  Warn "échec de l'installation des dépendances Gateway (llama-cpp-python ?). Nouvelle tentative avec un binaire CPU précompilé…"
  Run "gateway\.venv\Scripts\python.exe" @("-m","pip","install","-q","llama-cpp-python","--only-binary=:all:","--extra-index-url","https://abetlen.github.io/llama-cpp-python/whl/cpu")
  Run "gateway\.venv\Scripts\python.exe" @("-m","pip","install","-q","-r","gateway\requirements.txt")
}
if ($Vulkan) {
  Write-Host "  compilation de llama-cpp-python avec Vulkan (plusieurs minutes ; SDK Vulkan : https://vulkan.lunarg.com)…"
  $env:CMAKE_ARGS = "-DGGML_VULKAN=on"
  Run "gateway\.venv\Scripts\python.exe" @("-m","pip","install","-q","--force-reinstall","--no-cache-dir","--no-deps","llama-cpp-python")
  Remove-Item Env:CMAKE_ARGS -ErrorAction SilentlyContinue
  & "gateway\.venv\Scripts\python.exe" -c "import llama_cpp; assert llama_cpp.llama_supports_gpu_offload()"
  if ($LASTEXITCODE -eq 0) { Ok "llama.cpp avec GPU (Vulkan) : redémarre le Dashboard puis active-le dans le menu LLM" } else { Warn "build sans offload GPU" }
}
Run "gateway\.venv\Scripts\python.exe" @("-c","import mcp, httpx, psutil, cryptography, llama_cpp")
Ok "dépendances Gateway importables"
New-Item -ItemType Directory -Force gateway\data, gateway\models | Out-Null

# ---------- 3. MCP ----------
Say "Agrégateur MCP (mcp-one4all)"
$Addon = "mcp-one4all\Add-on-Mcp-Rag"
if ($Rebuild -and (Test-Path "$Addon\.venv")) { Remove-Item -Recurse -Force "$Addon\.venv" }
if (-not (Test-Path "$Addon\.venv\Scripts\python.exe")) { Py @("-m","venv","$Addon\.venv") }
Run "$Addon\.venv\Scripts\python.exe" @("-m","pip","install","-q","--upgrade","pip")
Run "$Addon\.venv\Scripts\python.exe" @("-m","pip","install","-q","-r","$Addon\requirements-fastmcp4.lock.txt")
Ok "venv MCP prêt"
# Configs des MCP : modèles *.example.json copiés s'il n'y a pas déjà une config (jamais d'écrasement).
Get-ChildItem $Addon -Recurse -Filter "*.example.json" | Where-Object { $_.FullName -notmatch "\\\.venv\\" } | ForEach-Object {
  $real = $_.FullName -replace "\.example\.json$", ".json"
  if (-not (Test-Path $real)) { Copy-Item $_.FullName $real; Warn "créé $real (à compléter : URL / identifiants, ou via les tuiles MCP)" }
}

# ---------- 4. Modèle LLM local ----------
Say "Modèle LLM local"
$Model = "gateway\models\qwen2.5-3b-instruct-q4_k_m.gguf"
if (Test-Path $Model) { Ok "modèle déjà présent" }
elseif (-not $NoModel) {
  Write-Host "  téléchargement (~2 Go, reprise possible)…"
  Run "gateway\.venv\Scripts\python.exe" @("gateway\download_model.py")
  Ok "modèle téléchargé"
} else { Warn "ignoré (-NoModel) : configure un LLM distant (menu LLM → compatible OpenAI)" }

# ---------- 5. Front ----------
Say "Interface (frontend)"
Set-Location frontend
if ($Rebuild) { Remove-Item -Recurse -Force node_modules, dist -ErrorAction SilentlyContinue }
Run "npm.cmd" @("install","--no-audit","--no-fund")
Run "npm.cmd" @("run","build")
$env:ELECTRON_RUN_AS_NODE = "1"
& "node_modules\electron\dist\electron.exe" -e "require('node-pty')" 2>$null
if ($LASTEXITCODE -eq 0) { Ok "terminal intégré (node-pty) OK" } else { Warn "node-pty n'a pas chargé : terminal intégré indisponible (voir -Rebuild)" }
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
Set-Location $Root

Say "Terminé."
Write-Host "  Lancer le Dashboard :  .\launch.bat"
Write-Host "  Les données (tuiles, coffre, réglages LLM) vivent dans gateway\data\ (sauvegarde : menu Sauvegarde)."
