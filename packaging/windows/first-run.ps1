# Premier lancement du Dashboard sous Windows (equivalent du postinst Linux) : dependances des 2 environnements Python
# (interpreteur EMBARQUE par le MSI dans gateway\.venv et mcp-one4all\Add-on-Mcp-Rag\.venv), modele LLM local 1.5B. Rejouable : ne refait que ce qui manque ; refait les dependances si VERSION change.
#   $env:DASHBOARD_SKIP_MODEL = "1"   ne telecharge pas le modele (LLM distant seul)
#   $env:DASHBOARD_PROXY = "http://hote:port"   proxy pour pip et les telechargements (sinon : proxy Windows de l'utilisateur, detecte automatiquement)
#   $env:DASHBOARD_VULKAN = "0|1"     Vulkan (GPU NVIDIA/AMD/Intel) : par defaut tente la compilation si un GPU est detecte (SDK Vulkan, CMake et Build Tools C++ installes par winget apres accord de l'utilisateur, sinon CPU) ; 0 = jamais, 1 = force
#   -Phase N : (MSI) ne fait que l'etape N sur 4 (1 environnements Python, 2 Gateway, 3 MCP, 4 modele LLM) pour que l'installeur affiche « Etape N/4 » ; 0 = tout
#   -Silent : mode installation (MSI, sans fenetre ni question) : journal dans first-run.log, Vulkan seulement si les outils sont deja la (rien telecharge par winget)
param([Parameter(Mandatory = $true)][string]$Dir, [switch]$Silent, [int]$Phase = 0)
$ErrorActionPreference = "Stop"
if ($Silent) { try { Start-Transcript -Path (Join-Path $Dir "first-run.log") -Force:($Phase -le 1) -Append:($Phase -gt 1) | Out-Null } catch { } }
function Run-Phase([int]$n) { ($Phase -eq 0) -or ($Phase -eq $n) }
function Say($m) { Write-Host "[dashboard] $m" }
# Etat lu par l'interface (page « Preparation en cours » d'Electron) : <dossier>\setup-status.json {state: running|done|error, step, total, label, pct, error}
function Write-Status([string]$state, [string]$label = "", [int]$pct = 0, [string]$err = "", [int]$step = 0) {
  try { (@{ state = $state; step = $step; total = 4; label = $label; pct = $pct; error = $err; ts = [int][double]::Parse((Get-Date -UFormat %s)) } | ConvertTo-Json -Compress) | Set-Content (Join-Path $Dir "setup-status.json") -Encoding ascii } catch { }
}
trap { Write-Status "error" "" 0 ("$($_.Exception.Message)" -replace '[\r\n]+', ' ') $script:StepNo; Write-Host "ERREUR : $($_.Exception.Message)" -ForegroundColor Red; try { Stop-Transcript | Out-Null } catch { }; exit 1 }
Write-Status "running" "Demarrage" 0 "" 0
# Les avertissements de pip/Python vont sur stderr : sous PowerShell 5.1 avec $ErrorActionPreference = "Stop" ils deviennent des erreurs rouges
# (NativeCommandError) et interrompent l'installation. On les coupe a la source, puis chaque commande native passe par Invoke-Step.
$env:PIP_DISABLE_PIP_VERSION_CHECK = "1"; $env:PIP_NO_WARN_SCRIPT_LOCATION = "1"; $env:PYTHONWARNINGS = "ignore"; $env:PYTHONUTF8 = "1"
# Caches pip et fichiers temporaires dans le dossier d'installation (autre lecteur possible) : rien n'est ecrit dans le profil utilisateur (C:).
$cache = Join-Path $Dir ".cache"; New-Item -ItemType Directory -Force (Join-Path $cache "tmp") | Out-Null
$env:PIP_CACHE_DIR = Join-Path $cache "pip"; $env:TEMP = Join-Path $cache "tmp"; $env:TMP = $env:TEMP
# Proxy : variable DASHBOARD_PROXY, sinon proxy systeme de l'utilisateur (pip ne lit que les variables d'environnement).
$px = $env:DASHBOARD_PROXY
if (-not $px -and -not $env:HTTPS_PROXY) {
  try { $sp = [System.Net.WebRequest]::GetSystemWebProxy(); $u = $sp.GetProxy([Uri]"https://pypi.org"); if ($u.Host -ne "pypi.org") { $px = $u.AbsoluteUri.TrimEnd("/") } } catch { }
}
if ($px) { $env:HTTP_PROXY = $px; $env:HTTPS_PROXY = $px; $env:NO_PROXY = "127.0.0.1,localhost,::1"; Say "proxy utilise : $($px -replace '//[^@/]*@', '//')" }
$script:StepNo = 0; $script:StepMax = 4
function Set-Step([int]$n, [string]$label, [int]$pct = 0) {
  $script:StepNo = $n
  $all = [Math]::Min(100, [Math]::Max(0, [int](($n - 1) * 100 / $script:StepMax + $pct / $script:StepMax)))
  Write-Progress -Id 1 -Activity "Installation du Dashboard (premier lancement)" -Status "Etape $n/$($script:StepMax) : $label" -PercentComplete $all
  Write-Status "running" $label $all "" $n
}
# Lance une commande native, affiche sa progression (paquets pip, pourcentage de telechargement) et renvoie son code de sortie.
function Invoke-Step([string]$label, [string]$exe, [string[]]$arguments) {
  $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"
  $n = 0; $lastPct = -1
  try {
    & $exe @arguments 2>&1 | ForEach-Object {
      $line = "$_".Trim()
      if (-not $line) { return }
      if ($line -match '^(\d{1,3}) % \((\d+) / (\d+) Mo\)') {  # telechargement du modele
        $p = [int]$Matches[1]
        if ($p -ne $lastPct) {
          $lastPct = $p
          Write-Progress -Id 2 -ParentId 1 -Activity $label -Status "$($Matches[2]) / $($Matches[3]) Mo" -PercentComplete $p
          Set-Step $script:StepNo $label $p
          if ($p % 10 -eq 0) { Write-Host "   $p % ($($Matches[2]) / $($Matches[3]) Mo)" }
        }
      } elseif ($line -match '^(Collecting|Downloading|Installing collected|Successfully installed|Building wheel)') {
        if ($line -match '^Collecting') { $n++ }
        $short = if ($line.Length -gt 90) { $line.Substring(0, 90) + "..." } else { $line }
        Write-Progress -Id 2 -ParentId 1 -Activity $label -Status $short -PercentComplete -1
        if ($line -match '^(Installing collected|Successfully installed)') { Write-Host "   $short" }
      }  # le reste (WARNING, DEPRECATION...) est ignore : sans gravite pour l'installation
    }
    $code = $LASTEXITCODE
  } finally { $ErrorActionPreference = $old; Write-Progress -Id 2 -Activity $label -Completed }
  return $code
}

$gw = Join-Path $Dir "gateway"; $addon = Join-Path $Dir "mcp-one4all\Add-on-Mcp-Rag"
$gwPy = Join-Path $gw ".venv\Scripts\python.exe"; $mcpPy = Join-Path $addon ".venv\Scripts\python.exe"
$modelDir = Join-Path $gw "models"; $marker = Join-Path $Dir ".setup-done"
$version = (Get-Content (Join-Path $Dir "VERSION") -ErrorAction SilentlyContinue | Select-Object -First 1)
$done = (Test-Path $marker) -and ((Get-Content $marker -ErrorAction SilentlyContinue | Select-Object -First 1) -eq $version)
# Un .gguf tronque (telechargement coupe) est remis en .part : le telechargement le reprend au lieu de le croire present.
if (Test-Path $gwPy) { Push-Location $gw; try { & $gwPy -c "import llm; llm.repair_partial()" 2>$null | Out-Null } catch {} finally { Pop-Location } }
$haveModel = (Get-ChildItem $modelDir -Filter *.gguf -ErrorAction SilentlyContinue | Select-Object -First 1) -ne $null
if ($done -and (Test-Path $gwPy) -and (Test-Path $mcpPy) -and ($haveModel -or $env:DASHBOARD_SKIP_MODEL -eq "1")) { Write-Status "done" "" 100; exit 0 }

if (Run-Phase 1) {
Set-Step 1 "Environnements Python"
# Python embarque : le MSI livre le runtime (python\, avec pip) ; les « venv » sont fabriques ICI, apres l'installation (copie du runtime + marqueur .embedded).
$runtime = Join-Path $Dir "python"
foreach ($v in @(@($gwPy, (Join-Path $gw ".venv")), @($mcpPy, (Join-Path $addon ".venv")))) {
  if (-not (Test-Path $v[0])) {
    if (-not (Test-Path (Join-Path $runtime "python.exe"))) { Write-Host "Python embarque introuvable : $runtime (installation endommagee : reinstalle le MSI)" -ForegroundColor Red; Write-Status "error" "" 0 "Python embarque introuvable (reinstalle le MSI)"; exit 1 }
    Say "Creation de l'environnement Python : $($v[1])"
    New-Item -ItemType Directory -Force (Join-Path $v[1] "Scripts") | Out-Null
    Copy-Item (Join-Path $runtime "*") (Join-Path $v[1] "Scripts") -Recurse -Force
    New-Item -ItemType File -Force (Join-Path $v[1] ".embedded") | Out-Null
  }
}
# Venv deja existants (mise a jour) : y ajoute les DLL du runtime Visual C++ livrees avec le MSI.
foreach ($v in @((Join-Path $gw ".venv\Scripts"), (Join-Path $addon ".venv\Scripts"))) {
  if (Test-Path $v) { Get-ChildItem $runtime -Filter "*140*.dll" -ErrorAction SilentlyContinue | ForEach-Object { if (-not (Test-Path (Join-Path $v $_.Name))) { Copy-Item $_.FullName $v -Force } } }
}
}
# Le Python embarque n'a ni setuptools ni wheel : sans eux, un paquet livre en sources seules (ex. MouseInfo) echoue avec « BackendUnavailable: Cannot import 'setuptools.build_meta' ».
function Add-BuildTools($py) {
  if ((Invoke-Step "Outils de construction Python" $py @("-m", "pip", "install", "--progress-bar", "off", "setuptools", "wheel")) -ne 0) { throw "pip : setuptools/wheel" }
}
function Test-Imports($py, [string]$mods) { $old = $ErrorActionPreference; $ErrorActionPreference = "Continue"; & $py -c "import $mods" 2>$null; $ok = ($LASTEXITCODE -eq 0); $ErrorActionPreference = $old; return $ok }
# Une mise a jour ne reinstalle les dependances QUE si leur liste a change (empreinte des requirements) : sinon l'environnement existant est conserve.
function Get-Fp($f) { (Get-FileHash -Algorithm SHA256 $f).Hash }
$gwReq = Join-Path $gw "requirements.txt"; $mcpReq = Join-Path $addon "requirements-fastmcp4.lock.txt"
$gwFp = Join-Path $Dir ".deps-gateway"; $mcpFp = Join-Path $Dir ".deps-mcp"
function Changed($fp, $req) { (Test-Path $fp) -and ((Get-Content $fp -ErrorAction SilentlyContinue | Select-Object -First 1) -ne (Get-Fp $req)) }
$forceGw = Changed $gwFp $gwReq; $forceMcp = Changed $mcpFp $mcpReq

if (Run-Phase 1) {
# llama.dll exige le runtime Visual C++ (msvcp140, vcruntime140_1) : absent d'un Windows neuf (« Could not find module llama.dll (or one of its dependencies) »). Livre avec le MSI (python\) ; sinon installe en silence.
$sys32 = Join-Path $env:SystemRoot "System32"
$vcDir = if (Test-Path (Join-Path $gw ".venv\Scripts\msvcp140.dll")) { Join-Path $gw ".venv\Scripts" } else { $sys32 }
if (-not ((Test-Path (Join-Path $vcDir "msvcp140.dll")) -and (Test-Path (Join-Path $vcDir "vcruntime140_1.dll")))) {
  Say "Runtime Visual C++ manquant : telechargement et installation (necessaire au LLM local)"
  $vc = Join-Path $env:TEMP "vc_redist.x64.exe"
  try {
    $ProgressPreference = "SilentlyContinue"
    Invoke-WebRequest -UseBasicParsing "https://aka.ms/vs/17/release/vc_redist.x64.exe" -OutFile $vc
    Start-Process $vc -ArgumentList "/install", "/quiet", "/norestart" -Wait
  } catch { Write-Host "   Runtime Visual C++ non installe ($($_.Exception.Message)) : installe-le depuis https://aka.ms/vs/17/release/vc_redist.x64.exe" -ForegroundColor Yellow }
}
}

if (Run-Phase 2) {
Set-Step 2 "Gateway (dependances Python)"
Say "2/4 Gateway : dependances Python (llama-cpp-python : roues precompilees CPU ; quelques minutes, connexion Internet requise)"
if ($forceGw -or -not (Test-Imports $gwPy "mcp, httpx, jsonschema, llama_cpp, psutil, cryptography")) {
  Add-BuildTools $gwPy
  if ((Invoke-Step "Gateway : dependances Python" $gwPy @("-m", "pip", "install", "--progress-bar", "off", "--no-build-isolation", "--prefer-binary", "--extra-index-url", "https://abetlen.github.io/llama-cpp-python/whl/cpu", "-r", (Join-Path $gw "requirements.txt"))) -ne 0) { throw "pip : dependances de la Gateway" }
  Set-Content $gwFp (Get-Fp $gwReq) -Encoding ascii
} else { Say "   deja installees"; if (-not (Test-Path $gwFp)) { Set-Content $gwFp (Get-Fp $gwReq) -Encoding ascii } }

# GPU : Vulkan couvre NVIDIA, AMD et Intel avec un seul build. Tente la compilation si un GPU est detecte et que les outils sont la ; DASHBOARD_VULKAN=0 l'evite, =1 la force.
$gpus = @(Get-CimInstance Win32_VideoController -ErrorAction SilentlyContinue | Where-Object { $_.Name -match "NVIDIA|AMD|Radeon|Intel|Arc|Iris|UHD" -and $_.Name -notmatch "Basic|Remote|Virtual" })
$wantVk = ($env:DASHBOARD_VULKAN -eq "1") -or ($env:DASHBOARD_VULKAN -ne "0" -and $gpus.Count -gt 0)
if ($wantVk -and (Test-Imports $gwPy "llama_cpp") -and ((& $gwPy -c "import llama_cpp;print(int(llama_cpp.llama_supports_gpu_offload()))" 2>$null) -eq "1")) { $wantVk = $false }
if ($wantVk) {
  # Outils manquants : installes par winget (SDK Vulkan, CMake, Build Tools C++), puis variables relues depuis le registre.
  function Refresh-Env {
    $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
    $env:VULKAN_SDK = [Environment]::GetEnvironmentVariable("VULKAN_SDK", "Machine")
  }
  Refresh-Env
  $hasBuild = (Test-Path "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe") -and (& "${env:ProgramFiles(x86)}\Microsoft Visual Studio\Installer\vswhere.exe" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath)
  $missing = (-not $env:VULKAN_SDK -or -not (Get-Command cmake -ErrorAction SilentlyContinue) -or -not $hasBuild)
  # Consentement demande AVANT l'interface (cette etape precede le demarrage d'Electron) ; refus = LLM sur CPU, sans rien telecharger. DASHBOARD_VULKAN=1 = accord d'avance.
  $accept = $true
  if ($missing -and $Silent -and $env:DASHBOARD_VULKAN -ne "1") { $accept = $false; Say "   outils Vulkan absents : LLM sur CPU (pas de question pendant l'installation ; relance dashboard.cmd pour proposer le GPU)" }
  elseif ($missing -and $env:DASHBOARD_VULKAN -ne "1" -and (Get-Command winget -ErrorAction SilentlyContinue)) {
    Write-Host ""
    Write-Host "GPU detecte : $(($gpus | ForEach-Object { $_.Name }) -join ', ')" -ForegroundColor Cyan
    Write-Host "Pour accelerer le LLM avec ce GPU, il faut telecharger et installer (plusieurs Go, quelques minutes) : SDK Vulkan, CMake, Build Tools C++."
    Write-Host "Sans eux, le Dashboard fonctionne normalement avec le processeur (plus lent)."
    $accept = ((Read-Host "Telecharger et installer maintenant ? (o/N)") -match "^(o|oui|y|yes)$")
    if (-not $accept) { Say "   refuse : LLM sur CPU (supprime .setup-done pour reproposer)" }
  }
  if ($accept -and (-not $env:VULKAN_SDK -or -not (Get-Command cmake -ErrorAction SilentlyContinue) -or -not $hasBuild) -and (Get-Command winget -ErrorAction SilentlyContinue)) {
    Say "   installation des outils Vulkan manquants via winget (SDK Vulkan, CMake, Build Tools C++)"
    $wg = @("--silent", "--accept-package-agreements", "--accept-source-agreements")
    if (-not $env:VULKAN_SDK) { winget install -e --id KhronosGroup.VulkanSDK @wg }
    if (-not (Get-Command cmake -ErrorAction SilentlyContinue)) { winget install -e --id Kitware.CMake @wg }
    if (-not $hasBuild) { winget install -e --id Microsoft.VisualStudio.2022.BuildTools @wg --override "--quiet --wait --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended" }
    Refresh-Env
  }
  if (-not $accept) { }
  elseif (-not $env:VULKAN_SDK -or -not (Get-Command cmake -ErrorAction SilentlyContinue)) {
    Say "   GPU ($(($gpus | ForEach-Object { $_.Name }) -join ', ')) : outils Vulkan indisponibles (SDK Vulkan + CMake + Build Tools C++, winget requis) - LLM sur CPU. Installe-les puis supprime .setup-done pour activer le GPU."
  } else {
    Say "   GPU detecte : compilation de llama-cpp-python avec Vulkan (plusieurs minutes)"
    $env:CMAKE_ARGS = "-DGGML_VULKAN=on"
    $ok = ((Invoke-Step "Compilation llama.cpp (Vulkan)" $gwPy @("-m", "pip", "install", "--progress-bar", "off", "--force-reinstall", "--no-cache-dir", "--no-deps", "llama-cpp-python")) -eq 0) -and (Test-Imports $gwPy "llama_cpp")
    Remove-Item Env:CMAKE_ARGS -ErrorAction SilentlyContinue
    if ($ok) { Say "   llama.cpp avec Vulkan : active l'acceleration GPU dans le menu LLM" }
    else {
      Say "   compilation Vulkan echouee - retour a la roue CPU"
      Invoke-Step "llama-cpp-python (CPU)" $gwPy @("-m", "pip", "install", "--progress-bar", "off", "--force-reinstall", "--no-deps", "--prefer-binary", "--extra-index-url", "https://abetlen.github.io/llama-cpp-python/whl/cpu", "llama-cpp-python") | Out-Null
    }
  }
}
}

if (Run-Phase 3) {
Set-Step 3 "MCP (dependances Python)"
Say "3/4 MCP (mcp-one4all) : dependances Python"
if ($forceMcp -or -not (Test-Imports $mcpPy "fastmcp")) {
  Add-BuildTools $mcpPy
  if ((Invoke-Step "MCP : dependances Python" $mcpPy @("-m", "pip", "install", "--progress-bar", "off", "--no-build-isolation", "-r", (Join-Path $addon "requirements-fastmcp4.lock.txt"))) -ne 0) { throw "pip : dependances des MCP" }
  Set-Content $mcpFp (Get-Fp $mcpReq) -Encoding ascii
} else { Say "   deja installees"; if (-not (Test-Path $mcpFp)) { Set-Content $mcpFp (Get-Fp $mcpReq) -Encoding ascii } }
}

if (Run-Phase 4) {
Set-Step 4 "Modele de langage LLM"
New-Item -ItemType Directory -Force (Join-Path $gw "data"), $modelDir | Out-Null
$llm = Join-Path $gw "data\llm.json"
if (-not (Test-Path $llm)) { Set-Content $llm "{`n  `"provider`": `"local`",`n  `"local_model`": `"1.5b`"`n}`n" -Encoding ascii }

if ($env:DASHBOARD_SKIP_MODEL -eq "1") { Say "4/4 Modele LLM : ignore (DASHBOARD_SKIP_MODEL=1) - a telecharger depuis le menu LLM" }
elseif (-not $haveModel) {
  Say "4/4 Modele LLM local Qwen 2.5 1.5B (~1,1 Go) : telechargement, reprise automatique si interrompu"
  Push-Location $gw; try { if ((Invoke-Step "Modele LLM Qwen 2.5 1.5B" $gwPy @("download_model.py", "1.5b")) -ne 0) { throw "telechargement du modele" } } finally { Pop-Location }
} else { Say "4/4 Modele LLM : deja present" }

Set-Content $marker $version -Encoding ascii
Write-Progress -Id 1 -Activity "Installation du Dashboard" -Completed
Write-Status "done" "" 100 "" 4
Say "Installation terminee : tout est pret (environnements Python, MCP, modele LLM). Le Dashboard peut etre lance."
}
if ($Silent) { Start-Sleep -Seconds 4 }
if ($Silent) { try { Stop-Transcript | Out-Null } catch { } }
exit 0
