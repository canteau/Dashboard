# Construit le MSI Windows du Dashboard : dist-msi\Dashboard-<version>-x64.msi
#
#   .\packaging\windows\build-msi.ps1                       version = fichier VERSION
#   .\packaging\windows\build-msi.ps1 -Bump patch           incremente (patch | minor | major), ecrit VERSION, puis construit
#   .\packaging\windows\build-msi.ps1 -Version 1.2.3        fixe la version (ecrite dans VERSION)
#   .\packaging\windows\build-msi.ps1 -NoBuild              reutilise frontend\dist sans relancer « npm run build »
#
# A lancer SOUS WINDOWS (x64) depuis le dossier du projet, avec : Node.js 18+ (npm), .NET SDK 6+ et WiX v4 :
#   winget install OpenJS.NodeJS.LTS Microsoft.DotNet.SDK.8      puis      dotnet tool install --global wix
#   wix extension add --global WixToolset.Util.wixext
#   wix extension add --global WixToolset.UI.wixext
# Le paquet embarque : Gateway (sans donnees ni venv), MCP (sans identifiants), front compile, Electron + node-pty (binaires Windows).
# JAMAIS embarques : gateway\data, modeles, venv, configs MCP reelles, skills generes et MCP ajoutes par l'utilisateur.
# Python 3.12 EMBARQUE (python.org, SHA-256 verifie) dans python\ ; first-run.ps1 fabrique les venv (gateway\.venv, mcp-one4all\Add-on-Mcp-Rag\.venv) apres installation, puis installe les dependances puis telecharge le modele 1.5B.
param([string]$Bump = "", [string]$Version = "", [switch]$NoBuild)
$ErrorActionPreference = "Stop"
function Die($m) { Write-Host "ECHEC : $m" -ForegroundColor Red; exit 1 }
$Root = (Resolve-Path (Join-Path $PSScriptRoot "..\..")).Path
Set-Location $Root

if ($env:OS -ne "Windows_NT") { Die "ce script se lance sous Windows (WiX ne tourne pas sous Linux/macOS)" }
foreach ($t in @("node", "npm", "dotnet", "wix")) { if (-not (Get-Command $t -ErrorAction SilentlyContinue)) { Die "$t introuvable (voir l'en-tete du script)" } }

# --- version
$ver = if (Test-Path VERSION) { (Get-Content VERSION -Raw).Trim() } else { "0.1.0" }
if ($Version) { $ver = $Version }
if ($Bump) {
  $p = $ver.Split("."); [int]$ma = $p[0]; [int]$mi = $p[1]; [int]$pa = $p[2]
  switch ($Bump) { "major" { $ma++; $mi = 0; $pa = 0 } "minor" { $mi++; $pa = 0 } "patch" { $pa++ } default { Die "-Bump : patch | minor | major" } }
  $ver = "$ma.$mi.$pa"
}
if ($ver -notmatch '^\d+\.\d+\.\d+$') { Die "version invalide : $ver (attendu X.Y.Z)" }
Set-Content VERSION $ver -Encoding ascii -NoNewline:$false
Write-Host "[msi] version $ver (x64)"

# --- front
Push-Location frontend
try {
  if (-not (Test-Path node_modules\electron\dist\electron.exe)) { Write-Host "[msi] npm ci (Electron + node-pty, binaires Windows)"; npm ci --silent; if ($LASTEXITCODE) { Die "npm ci" } }
  if (-not $NoBuild) { Write-Host "[msi] build du front"; npm run build --silent; if ($LASTEXITCODE) { Die "npm run build" } }
} finally { Pop-Location }
if (-not (Test-Path frontend\dist\index.html)) { Die "frontend\dist absent (lance sans -NoBuild)" }
foreach ($m in @("electron", "node-pty", "fflate")) { if (-not (Test-Path "frontend\node_modules\$m")) { Die "frontend\node_modules\$m absent (npm ci)" } }
if (-not (Test-Path frontend\node_modules\electron\dist\electron.exe)) { Die "electron.exe absent (npm ci sous Windows)" }

# --- copie (robocopy : codes de retour 0-7 = succes)
$Stage = Join-Path $Root "dist-msi\stage"
if (Test-Path $Stage) { Remove-Item $Stage -Recurse -Force }
New-Item -ItemType Directory -Force $Stage | Out-Null
function Copy-Tree($src, $dst, [string[]]$xd = @(), [string[]]$xf = @()) {
  $a = @($src, $dst, "/E", "/NFL", "/NDL", "/NJH", "/NJS", "/NP")
  if ($xd) { $a += "/XD"; $a += $xd }
  if ($xf) { $a += "/XF"; $a += $xf }
  robocopy @a | Out-Null
  if ($LASTEXITCODE -ge 8) { Die "robocopy $src (code $LASTEXITCODE)" }
}
Write-Host "[msi] copie du code"
Copy-Tree "gateway" "$Stage\gateway" @(".venv", "__pycache__", "data", "models") @("*.pyc", "*.gguf", ".gw.*")
# skills generes par l'utilisateur (marqueur .generated) : jamais livres
Get-ChildItem "$Stage\gateway\skills" -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName ".generated") } | Remove-Item -Recurse -Force
# MCP : aucun fichier d'identifiants ni modele de configuration (chaque MCP demande ses identifiants par popup)
Copy-Tree "mcp-one4all" "$Stage\mcp-one4all" @(".venv", "__pycache__", "python_embed", ".git", "node_modules", "logs", "cache", ".tools_snapshot", ".idea", ".vscode", "python_prg", "prompts", "docs", "test", "tests", "setup_os") `
  @("*.pyc", "*.example.json", "*.json.example", ".env*", "config.json", "ssh-config*", "known_hosts", ".onboarding_status.json", "usage.log.jsonl", "exposure_grants.json", "exposure.json.bak", "exposure.json.paused", "FIX_*.md", "PLAN_*.md", "*REFACTORING*.md", "COMPARAISON*.md", "PURGE*.md", "*.odt", "*.docx")
Get-ChildItem "$Stage\mcp-one4all" -Recurse -Directory -Filter config | ForEach-Object { Get-ChildItem $_.FullName -Filter *.json -File | Remove-Item -Force }
# MCP ajoutes par l'utilisateur (marqueur .dashboard-added.json) : jamais livres
Get-ChildItem "$Stage\mcp-one4all\Add-on-Mcp-Rag" -Directory -ErrorAction SilentlyContinue | Where-Object { Test-Path (Join-Path $_.FullName ".dashboard-added.json") } | Remove-Item -Recurse -Force
foreach ($d in @("mcp-outlook\config", "mcp-ssh\config", "mcp-serveur-jira-confluence\config")) { New-Item -ItemType Directory -Force "$Stage\mcp-one4all\Add-on-Mcp-Rag\$d" | Out-Null }

New-Item -ItemType Directory -Force "$Stage\frontend\node_modules" | Out-Null
Copy-Item LICENSE.md "$Stage\LICENSE.md"
Copy-Tree "frontend\electron" "$Stage\frontend\electron"
Copy-Tree "frontend\dist" "$Stage\frontend\dist"
Copy-Item frontend\package.json "$Stage\frontend\"
Copy-Tree "frontend\node_modules\electron" "$Stage\frontend\node_modules\electron"
Copy-Tree "frontend\node_modules\fflate" "$Stage\frontend\node_modules\fflate"
# node-pty : seulement le binaire Windows (prebuilds win32-x64) ; on retire les autres plateformes et les sources
Copy-Tree "frontend\node_modules\node-pty" "$Stage\frontend\node_modules\node-pty" @("deps", "src", "obj", ".deps") @("*.a", "*.pdb", "*.obj")
Get-ChildItem "$Stage\frontend\node_modules\node-pty\prebuilds" -Directory -ErrorAction SilentlyContinue | Where-Object { $_.Name -ne "win32-x64" } | Remove-Item -Recurse -Force

# --- Python embarque (version epinglee + SHA-256) et « venv » : une copie de l'interpreteur par environnement, avec pip
$pyVer = "3.12.8"; $pySha = "8d3f33be9eb810f23c102f08475af2854e50484b8e4e06275e937be61ce3d2fb"
Write-Host "[msi] Python $pyVer embarque"
$tmp = Join-Path $env:TEMP "dashboard-pyemb"; Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue; New-Item -ItemType Directory $tmp | Out-Null
Invoke-WebRequest "https://www.python.org/ftp/python/$pyVer/python-$pyVer-embed-amd64.zip" -OutFile "$tmp\py.zip"
if ((Get-FileHash "$tmp\py.zip" -Algorithm SHA256).Hash.ToLower() -ne $pySha) { throw "somme SHA-256 du Python embarque differente" }
Expand-Archive "$tmp\py.zip" "$tmp\emb"
Remove-Item "$tmp\emb\python*._pth" -Force   # mode normal : dossier du script, PYTHONPATH et Lib\site-packages pris en compte
$pip = (Invoke-RestMethod "https://pypi.org/pypi/pip/json").urls | Where-Object { $_.packagetype -eq "bdist_wheel" } | Select-Object -First 1
Invoke-WebRequest $pip.url -OutFile "$tmp\pip.zip"
New-Item -ItemType Directory -Force "$tmp\emb\Lib\site-packages" | Out-Null
Expand-Archive "$tmp\pip.zip" "$tmp\emb\Lib\site-packages" -Force
# Le MSI livre UNE copie du runtime (python\) ; first-run.ps1 en fabrique les venv apres l'installation.
New-Item -ItemType Directory -Force "$Stage\python" | Out-Null
Copy-Item "$tmp\emb\*" "$Stage\python" -Recurse -Force
# Runtime Visual C++ (redistribuable, deploiement « app-local ») : llama.dll en depend et un Windows neuf ne l'a pas ; copie a cote de python.exe (donc aussi dans chaque venv).
foreach ($d in @("msvcp140.dll", "msvcp140_1.dll", "msvcp140_2.dll", "vcruntime140.dll", "vcruntime140_1.dll", "vcomp140.dll", "concrt140.dll")) {
  $src = Join-Path $env:SystemRoot "System32\$d"
  if (Test-Path $src) { Copy-Item $src "$Stage\python" -Force } elseif ($d -in @("msvcp140.dll", "vcruntime140_1.dll")) { throw "runtime Visual C++ introuvable : $src" }
}
Remove-Item $tmp -Recurse -Force
Copy-Item VERSION "$Stage\VERSION"
Copy-Item README.md "$Stage\" -ErrorAction SilentlyContinue
Copy-Item packaging\windows\dashboard.cmd, packaging\windows\first-run.ps1, packaging\windows\uninstall-clean.cmd "$Stage\"

# --- garde-fous : aucune donnee personnelle ni fichier sensible dans le paquet
$bad = Get-ChildItem $Stage -Recurse -Force -File -ErrorAction SilentlyContinue | Where-Object {
  $_.Name -in @("vault.enc", "mail_accounts.json", "llm.json", ".env", "known_hosts", ".dashboard-added.json") -or $_.Extension -eq ".gguf" -or $_.Name -like "*.example.json" -or $_.Name -like "ssh-config*" -or $_.FullName -match '\\gateway\\data\\' }
if ($bad) { Die ("fichiers sensibles dans le paquet :`n" + ($bad.FullName -join "`n")) }
$perso = Get-ChildItem $Stage -Recurse -File -Force -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch '\\node_modules\\' -and $_.Name -ne 'LICENSE.md' -and $_.Name -notlike '.~lock.*' -and $_.Length -lt 5MB } | Select-String -Pattern "canteau" -List -ErrorAction SilentlyContinue | Select-Object -First 3
if ($perso) { Die ("donnees personnelles dans le paquet : " + ($perso.Path -join ", ")) }

# --- MSI
$Out = Join-Path $Root "dist-msi"; New-Item -ItemType Directory -Force $Out | Out-Null
$Msi = Join-Path $Out "Dashboard-$ver-x64.msi"
Write-Host "[msi] assemblage WiX"
# Licence affichee par l'assistant : LICENSE.md converti en RTF minimal (UTF-16 \uN, accents conserves)
$lic = Join-Path $Root "dist-msi\licence.rtf"
$rtf = New-Object System.Text.StringBuilder
[void]$rtf.Append("{\rtf1\ansi\deff0{\fonttbl{\f0 Segoe UI;}}\f0\fs18 ")
foreach ($c in (Get-Content (Join-Path $Root "LICENSE.md") -Encoding UTF8 -Raw).ToCharArray()) {
  if ($c -eq "\") { [void]$rtf.Append("\\") } elseif ($c -eq "{") { [void]$rtf.Append("\{") } elseif ($c -eq "}") { [void]$rtf.Append("\}") }
  elseif ($c -eq "`n") { [void]$rtf.Append("\par`n") } elseif ($c -eq "`r") { } elseif ([int]$c -gt 126) { [void]$rtf.Append("\u" + [int][int16][char]$c + "?") } else { [void]$rtf.Append($c) }
}
[void]$rtf.Append("}")
Set-Content -Path $lic -Value $rtf.ToString() -Encoding ASCII
wix build -arch x64 -ext WixToolset.Util.wixext -ext WixToolset.UI.wixext -d "LicenseRtf=$lic" -d "ImgDir=$Root\packaging\windows" -d "Version=$ver" -d "StageDir=$Stage" -d "IconFile=$Root\packaging\windows\dashboard.ico" -o $Msi packaging\windows\dashboard.wxs
if ($LASTEXITCODE -ne 0) { Die "wix build" }
Write-Host "[msi] OK : $Msi ($([math]::Round((Get-Item $Msi).Length / 1MB)) Mo)"
Write-Host "      installer : msiexec /i `"$Msi`"   (ou double-clic ; par utilisateur, sans droits administrateur)"
