# Sources — 01-racine-et-packaging

Généré par `build_sources_bundle.py`. Chaque bloc = un fichier, à recréer à l'identique au chemin indiqué (relatif à la racine du projet).

<!-- FILE: launch.sh sha256=bc11e9e3825630846c706c5943eeb8fe690f7343a95f8bd41ffa30642644e850 -->
```bash
#!/usr/bin/env bash
# Lance le Dashboard (Linux). Premier lancement : installe tout (venv, dépendances, modèle LLM, front).
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -x gateway/.venv/bin/python ]; then
  echo "[launch] création du venv Python..."
  python3 -m venv gateway/.venv
  gateway/.venv/bin/pip install -q -r gateway/requirements.txt
fi

ADDON=mcp-one4all/Add-on-Mcp-Rag
if [ ! -x $ADDON/.venv/bin/python3 ]; then
  echo "[launch] venv du MCP (mcp-one4all)..."
  python3 -m venv $ADDON/.venv
  $ADDON/.venv/bin/pip install -q -r $ADDON/requirements-fastmcp4.lock.txt
fi

if [ ! -f gateway/models/qwen2.5-3b-instruct-q4_k_m.gguf ]; then
  echo "[launch] téléchargement du modèle LLM (~2 Go)..."
  gateway/.venv/bin/python gateway/download_model.py
fi

cd frontend
[ -d node_modules ] || { echo "[launch] npm install..."; npm install --silent; }
[ -d dist ] || npm run build --silent

echo "[launch] démarrage..."
exec npx electron . "$@"

```

<!-- FILE: launch.bat sha256=3239c808ae5bad6695eeb4ba1a039c2009b24d1eb5a867baf8a7ca3744b0e3e3 -->
```bat
@echo off
REM Lance le Dashboard (Windows). Premier lancement : installe tout (venv, dependances, modele LLM, front).
setlocal
cd /d "%~dp0"

if not exist gateway\.venv\Scripts\python.exe (
  echo [launch] creation du venv Python...
  python -m venv gateway\.venv || goto :err
  gateway\.venv\Scripts\pip install -q -r gateway\requirements.txt || goto :err
)

set ADDON=mcp-one4all\Add-on-Mcp-Rag
if not exist %ADDON%\.venv\Scripts\python.exe (
  echo [launch] venv du MCP ^(mcp-one4all^)...
  python -m venv %ADDON%\.venv || goto :err
  %ADDON%\.venv\Scripts\pip install -q -r %ADDON%\requirements-fastmcp4.lock.txt || goto :err
)

if not exist gateway\models\qwen2.5-3b-instruct-q4_k_m.gguf (
  echo [launch] telechargement du modele LLM ^(~2 Go^)...
  gateway\.venv\Scripts\python gateway\download_model.py || goto :err
)

cd frontend
if not exist node_modules ( call npm install --silent || goto :err )
if not exist dist ( call npm run build --silent || goto :err )

echo [launch] demarrage...
call npx electron . %*
exit /b %errorlevel%

:err
echo [launch] echec. Voir les messages ci-dessus.
exit /b 1

```

<!-- FILE: install.sh sha256=ba27b0a05ebd3565bad9f6a8c58c325fb849191e121125607daf8a6b62215537 -->
```bash
#!/usr/bin/env bash
# Prépare tout l'environnement du Dashboard (Linux / macOS) : outils système, venv Python de la Gateway et du MCP,
# modèle LLM local, dépendances et build du front. Rejouable sans risque (ne refait que ce qui manque).
#
#   ./install.sh                  installation complète
#   ./install.sh --install-deps   installe aussi les paquets système manquants (sudo : apt, dnf, pacman, brew)
#   ./install.sh --no-model       sans le modèle local (~2 Go) : à utiliser si seul un LLM distant sert
#   ./install.sh --vulkan         recompile llama-cpp-python avec Vulkan (GPU) : libvulkan-dev + glslc requis, puis redémarrer le Dashboard
#   ./install.sh --rebuild        recrée les venv et reconstruit le front
#   ./install.sh --help
set -euo pipefail
cd "$(dirname "$0")"
ROOT=$PWD

INSTALL_DEPS=0; WITH_MODEL=1; REBUILD=0; VULKAN=0
for a in "$@"; do
  case "$a" in
    --install-deps) INSTALL_DEPS=1 ;;
    --no-model) WITH_MODEL=0 ;;
    --rebuild) REBUILD=1 ;;
    --vulkan) VULKAN=1 ;;
    -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Option inconnue : $a (voir --help)"; exit 2 ;;
  esac
done

say()  { printf '\n\033[1;36m[install]\033[0m %s\n' "$*"; }
ok()   { printf '  \033[32m✔\033[0m %s\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die()  { printf '\n\033[1;31m[install] ÉCHEC :\033[0m %s\n' "$*" >&2; exit 1; }
have() { command -v "$1" >/dev/null 2>&1; }

# ---------- 1. Prérequis système ----------
say "Vérification des prérequis"
PM=""; for p in apt-get dnf pacman brew; do have "$p" && { PM=$p; break; }; done
MISSING=()
PY=""; for c in python3.12 python3.11 python3.10 python3; do
  if have "$c" && "$c" -c 'import sys; sys.exit(sys.version_info < (3,10))' 2>/dev/null; then PY=$c; break; fi
done
[ -n "$PY" ] || MISSING+=(python)
if [ -n "$PY" ] && ! "$PY" -c 'import venv, ensurepip' 2>/dev/null; then MISSING+=(python-venv); fi
have node && node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 18 ? 1 : 0)' 2>/dev/null || MISSING+=(node)
have npm || MISSING+=(npm)
for t in gcc g++ make git; do have "$t" || MISSING+=("$t"); done   # llama-cpp-python et node-pty se compilent (cmake est tiré automatiquement par pip)

if [ ${#MISSING[@]} -gt 0 ]; then
  warn "manquant : ${MISSING[*]}"
  if [ $INSTALL_DEPS -eq 1 ]; then
    case "$PM" in
      apt-get) sudo apt-get update && sudo apt-get install -y python3 python3-venv python3-pip build-essential cmake git curl nodejs npm ;;
      dnf)     sudo dnf install -y python3 python3-pip gcc gcc-c++ make cmake git nodejs npm ;;
      pacman)  sudo pacman -S --needed --noconfirm python python-pip base-devel cmake git nodejs npm ;;
      brew)    brew install python node cmake git ;;
      *) die "gestionnaire de paquets inconnu : installe ${MISSING[*]} à la main puis relance." ;;
    esac
    if [ "$PM" = apt-get ] && ! node -e 'process.exit(Number(process.versions.node.split(".")[0]) < 18 ? 1 : 0)' 2>/dev/null; then
      warn "Node.js du dépôt trop ancien (< 18). Installe Node 20+ (https://nodejs.org ou nvm) puis relance."
    fi
    PY=""; for c in python3.12 python3.11 python3.10 python3; do have "$c" && "$c" -c 'import sys; sys.exit(sys.version_info < (3,10))' 2>/dev/null && { PY=$c; break; }; done
  else
    die "prérequis absents (${MISSING[*]}). Relance avec --install-deps (sudo) ou installe-les : Python ≥ 3.10 + venv, Node ≥ 18, gcc/g++/make/git."
  fi
fi
[ -n "$PY" ] || die "Python ≥ 3.10 introuvable."
ok "Python $($PY -V | cut -d' ' -f2), Node $(node -v), npm $(npm -v)"

# ---------- 2. Gateway (venv + dépendances) ----------
say "Gateway Python (gateway/.venv)"
[ $REBUILD -eq 1 ] && rm -rf gateway/.venv
if [ ! -x gateway/.venv/bin/python ]; then $PY -m venv gateway/.venv; fi
gateway/.venv/bin/pip install -q --upgrade pip
echo "  (llama-cpp-python compile : quelques minutes au premier passage)"
gateway/.venv/bin/pip install -q -r gateway/requirements.txt
if [ $VULKAN -eq 1 ]; then
  have glslc || warn "glslc introuvable (apt : glslc ou shaderc ; dnf : glslc) : la compilation Vulkan peut échouer"
  [ -e /usr/include/vulkan/vulkan.h ] || warn "en-têtes Vulkan absents (apt : libvulkan-dev ; dnf : vulkan-loader-devel)"
  echo "  compilation de llama-cpp-python avec Vulkan (plusieurs minutes)…"
  CMAKE_ARGS="-DGGML_VULKAN=on" gateway/.venv/bin/pip install -q --force-reinstall --no-cache-dir --no-deps llama-cpp-python \
    || die "compilation Vulkan échouée (voir les avertissements ci-dessus). Le build CPU précédent a été retiré : relance ./install.sh pour le rétablir."
  gateway/.venv/bin/python -c 'import llama_cpp; assert llama_cpp.llama_supports_gpu_offload()' && ok "llama.cpp avec accélération GPU (Vulkan) : redémarre le Dashboard, puis active-la dans le menu LLM" || warn "build sans offload GPU"
fi
gateway/.venv/bin/python -c 'import mcp, httpx, psutil, cryptography, llama_cpp' && ok "dépendances Gateway importables"
mkdir -p gateway/data gateway/models

# ---------- 3. MCP (mcp-one4all) ----------
say "Agrégateur MCP (mcp-one4all)"
ADDON=mcp-one4all/Add-on-Mcp-Rag
[ $REBUILD -eq 1 ] && rm -rf $ADDON/.venv
if [ ! -x $ADDON/.venv/bin/python3 ]; then $PY -m venv $ADDON/.venv; fi
$ADDON/.venv/bin/pip install -q --upgrade pip
$ADDON/.venv/bin/pip install -q -r $ADDON/requirements-fastmcp4.lock.txt
ok "venv MCP prêt"
# Configs des MCP : on part des modèles *.example.json, sans jamais écraser une config existante.
while IFS= read -r ex; do
  real="${ex/.example.json/.json}"
  if [ ! -f "$real" ]; then cp "$ex" "$real"; chmod 600 "$real"; warn "créé $real (à compléter : URL / identifiants, ou via les tuiles MCP)"; fi
done < <(find $ADDON -name '*.example.json' -not -path '*/.venv/*')

# ---------- 4. Modèle LLM local ----------
say "Modèle LLM local"
MODEL=gateway/models/qwen2.5-3b-instruct-q4_k_m.gguf
if [ -f "$MODEL" ]; then ok "modèle déjà présent"
elif [ $WITH_MODEL -eq 1 ]; then
  echo "  téléchargement (~2 Go, reprise possible)…"
  gateway/.venv/bin/python gateway/download_model.py
  ok "modèle téléchargé"
else
  warn "ignoré (--no-model) : configure un LLM distant (menu LLM → compatible OpenAI)"
fi

# ---------- 5. Front (Electron) ----------
say "Interface (frontend)"
cd frontend
[ $REBUILD -eq 1 ] && rm -rf node_modules dist
npm install --no-audit --no-fund
npm run build
# Le terminal intégré dépend de node-pty (module natif) : on vérifie qu'il charge bien dans Electron.
if ELECTRON_RUN_AS_NODE=1 node_modules/electron/dist/electron -e "require('node-pty')" 2>/dev/null; then ok "terminal intégré (node-pty) OK"
else warn "node-pty n'a pas chargé : le terminal intégré sera indisponible (gcc/g++/make/python3 requis, puis ./install.sh --rebuild)"; fi
cd "$ROOT"

# Sandbox Chromium : sur certains Linux (user namespaces restreints, ex. Ubuntu 24.04) Electron refuse de démarrer sans réglage.
if [ "$(uname -s)" = Linux ] && [ -r /proc/sys/kernel/apparmor_restrict_unprivileged_userns ] && [ "$(cat /proc/sys/kernel/apparmor_restrict_unprivileged_userns)" = 1 ]; then
  warn "AppArmor restreint les user namespaces : si Electron échoue au démarrage, lance './launch.sh --no-sandbox'"
fi

chmod +x launch.sh install.sh 2>/dev/null || true
say "Terminé."
echo "  Lancer le Dashboard :  ./launch.sh"
echo "  Les données (tuiles, coffre, réglages LLM) vivent dans gateway/data/ (sauvegarde : menu Sauvegarde)."

```

<!-- FILE: install.ps1 sha256=833d8323eee56bf3cb55ebe3015c7017f4b94882a457a8509d7c342d2fc09850 -->
```powershell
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

```

<!-- FILE: VERSION sha256=031f6065d669b8af39b130b3fa5ac7c3fe7683424294c3db1486f8efa21a6585 -->
```
0.4.33

```

<!-- FILE: .gitignore sha256=25c995130e523a46a44e1ff3329a58dd04558d292157803fce679f89849e5aaf -->
```
node_modules
dist
__pycache__
.venv
models/
*.gguf
.gw.*
# identifiants : jamais versionnés (seuls les *.example.json le sont)
mcp-one4all/**/config/*.json
!mcp-one4all/**/config/*.example.json
mcp-one4all/**/config.json
mcp-one4all/**/ssh-config.json
gateway/data/vault.enc
gateway/data/llm.json
gateway/data/mcp_cache.json
gateway/data/mcp_profiles.json
gateway/data/electron-profile/
gateway/data/backups/
gateway/data/mail_accounts.json
gateway/data/mail/
dist-deb/

dist-msi/

# données personnelles d'exécution (jamais publiées)
gateway/data/
*.enc
*.enc.bak
Capture d’écran*.jpg
.claude/
.~lock.*

# consignes pour assistants IA : jamais publiées
CLAUDE.md
AGENTS.md
GEMINI.md
.claude/
.cursor/
copilot-instructions.md
mcp-one4all/.github/
gateway/models
mcp-one4all/gateway/.tools_snapshot/

```

<!-- FILE: .dockerignore sha256=6639ff6c6e47ce51658b833e4b4f3eee5537f08bf8ce2817ac01d284139cde6b -->
```
# Le contexte de build ne contient que ce qui sert a l'image (le code est monte a l'execution)
*
!packaging/docker/entrypoint.sh

```

<!-- FILE: Dockerfile sha256=4be196d3d820ffc74eee653d9da001afa669a5d7485fa1b46843affbba02c4cd -->
```
# Image de CONSTRUCTION du Dashboard : tout ce qu'il faut pour produire le .deb (Linux) et le .msi (Windows) sans rien installer
# sur la machine hote : Node.js 20, wixl (MSI construit depuis Linux), Python 3, rsync, dpkg.
# Le code source n'est PAS copie dans l'image : il est monte a l'execution (aucune donnee personnelle dans l'image).
#
#   docker build -t dashboard-build .
#   docker run --rm -v "$PWD:/src" --user "$(id -u):$(id -g)" dashboard-build msi --bump patch    # -> dist-msi/Dashboard-<v>-x64.msi
#   docker run --rm -v "$PWD:/src" --user "$(id -u):$(id -g)" dashboard-build deb --bump patch    # -> dist-deb/dashboard_<v>_<arch>.deb
#   docker run --rm -it -v "$PWD:/src" --user "$(id -u):$(id -g)" dashboard-build shell
# Voir packaging/docker/entrypoint.sh pour la liste des commandes.

FROM node:20-bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive
# wixl (msitools) construit le MSI sous Linux ; WiX v4 (dashboard.wxs) ne tourne que sous Windows.
RUN apt-get update && apt-get install -y --no-install-recommends \
      python3 python3-venv rsync dpkg-dev xz-utils zip unzip git ca-certificates curl file wixl \
    && rm -rf /var/lib/apt/lists/*

COPY packaging/docker/entrypoint.sh /usr/local/bin/dashboard-build
RUN chmod 755 /usr/local/bin/dashboard-build
WORKDIR /src
ENTRYPOINT ["dashboard-build"]
CMD ["help"]

```

<!-- FILE: README.md sha256=5a8d23af4f54de70e71007d262765d886c91bf02ad5c56c54aa470d9015b9533 -->
````markdown
# Dashboard

Le Dashboard est un tableau de bord que vous composez vous-même avec des tuiles : vos mails, vos tickets Jira, la météo, des pages web, des terminaux, des graphiques. Chaque tuile appelle un « skill », c'est-à-dire un petit scénario métier exécuté par un modèle de langage qui tourne sur votre machine. Vos données restent donc chez vous.

Ce document explique comment l'installer, le lancer et le protéger. Pour comprendre comment il est construit, lisez `docs/ARCHITECTURE.md`. Pour reconstruire toute l'application à partir de zéro, lisez `rebuild_ia/REBUILD.md`.

## Ce qu'il vous faut

Vous avez besoin d'un ordinateur Linux ou Windows 64 bits, d'une connexion Internet pour le premier lancement, et d'environ 3 Go de disque. Internet sert à télécharger le modèle de langage (de 1 à 2 Go selon la version) et les dépendances Python.

## Installer et lancer sous Linux

La façon la plus simple est le paquet `.deb`. Téléchargez-le dans la page « Releases » du dépôt, puis installez-le :

```bash
sudo apt install ./dashboard_<version>_amd64.deb
```

L'installation crée les environnements Python, télécharge le modèle léger (environ 1,1 Go) et place une icône « Dashboard » sur votre Bureau. **La première installation est lente, car le modèle LLM doit être téléchargé** : l'installeur affiche l'étape en cours (1/4 à 4/4) ; une mise à jour ne le retélécharge pas. Pour la première ouverture, GNOME peut demander de « autoriser le lancement » : faites un clic droit sur l'icône et choisissez cette option. Vous pouvez aussi taper `dashboard` dans un terminal, ou chercher « Dashboard » dans le menu des applications.

Si vous partez du code source, depuis le dossier du projet :

```bash
./install.sh     # prépare les environnements, le modèle et le front (rejouable)
./launch.sh      # démarre l'application
```

`./install.sh --help` liste les options, par exemple `--no-model` si vous utilisez un modèle distant.

## Installer et lancer sous Windows

Téléchargez le fichier `Dashboard-<version>-x64.msi` dans la page « Releases », puis double-cliquez dessus. L'installation se fait pour votre utilisateur seulement, sans droits d'administrateur. Elle crée deux raccourcis « Dashboard », l'un dans le menu Démarrer et l'autre sur le Bureau.

**La première installation est lente, car le modèle LLM (environ 1,1 Go) doit être téléchargé** : l'installeur prépare Python, la Gateway, les MCP puis le modèle (étapes 1/4 à 4/4), ce qui demande Internet et peut durer plusieurs minutes. Si la préparation n'est pas finie à l'ouverture, le Dashboard affiche une page de progression. Les lancements suivants sont immédiats.

Le MSI a été validé sous Windows 11 Professionnel 26H2 (build 26300.10251, français, x64) ; le détail est dans `packaging/windows/README.md`.

Depuis le code source, utilisez `install.ps1` puis `launch.bat`.

## Un seul Dashboard à la fois

Le Dashboard ne s'ouvre qu'une fois. Si vous cliquez de nouveau sur l'icône alors qu'il tourne déjà, aucune seconde fenêtre n'apparaît : la fenêtre existante revient au premier plan. Cela évite que deux copies écrivent en même temps dans vos réglages.

## Votre premier tour

Au démarrage, le Dashboard ouvre une fenêtre de déverrouillage du coffre, que nous décrivons plus bas. Ensuite, cliquez sur la pastille « + » à droite de l'écran. Elle se déploie en menu : choisissez un élément et une tuile se crée aussitôt. Vous la déplacez par son en-tête et vous la redimensionnez par le coin en bas à droite.

Le menu « Aide » puis « Didacticiel » déroule un parcours illustré de toutes les fonctions. Vous pouvez enregistrer plusieurs espaces de travail, par exemple un pour le matin, un pour le midi et un pour le soir, et passer de l'un à l'autre depuis le menu.

## Le coffre protège vos mots de passe

Les mots de passe, jetons et clés d'API ne sont jamais écrits en clair dans le projet. Ils vivent dans un coffre chiffré qui s'ouvre avec un mot de passe maître que vous choisissez au premier lancement. Tant que le coffre est verrouillé, les MCP qui ont besoin d'un secret ne démarrent pas : les autres fonctionnent normalement.

Le coffre se verrouille tout seul après cinq minutes sans activité. Vous pouvez aussi le verrouiller à la main. Si vous perdez le mot de passe maître, il n'existe aucun moyen de le retrouver. Conservez-le dans un endroit sûr.

## Le projet fournit aussi des MCP

Un MCP est un programme qui donne des outils à une application d'intelligence artificielle, par exemple lire un mail ou ouvrir un ticket. Le dossier `mcp-one4all/` en contient plusieurs (Outlook, Jira, Confluence, GitLab, SSH). Vous pouvez en ajouter un depuis le menu « + », section MCP.

## Où sont vos données

Tout ce qui vous appartient se trouve dans `gateway/data/` : disposition des tuiles, thèmes, comptes et profil de navigation. Ce dossier n'est jamais publié ni inclus dans les paquets. Le menu de l'application propose une sauvegarde et une restauration au format zip.

## Quitter ou dépanner

Fermez la fenêtre pour quitter : l'application arrête ses services en même temps. Si quelque chose semble bloqué, la tuile « Santé » montre les processus en cours et propose un bouton « Stop / Start » qui relance proprement le moteur.

## Désinstaller

Sous Linux, `sudo apt remove dashboard` garde vos données et vos modèles, tandis que `sudo apt purge dashboard` efface tout. Sous Windows, utilisez « Applications installées » : la désinstallation garde vos données et vos modèles.

## Licence

Voir `LICENSE.md`.

````

<!-- FILE: docs/AJOUTER_UN_MCP.md sha256=cd30e7d39b894a3e24ac7b164e9d94c589d20afb18c27c6081788ccac35b211e -->
```markdown
# Ajouter un MCP au Dashboard

Ce guide explique comment intégrer un MCP supplémentaire via l'interface : menu **+** > MCP > **＋ Ajouter un MCP…**.
Aucun fichier du projet n'est à modifier à la main.

## 1. Choisir le type d'ajout

| Type | Quand l'utiliser | Ce qui se passe |
|---|---|---|
| **Dossier local** | Vous avez le code du MCP sur votre disque (Python, Node…) | Le dossier est **copié** dans `mcp-one4all/Add-on-Mcp-Rag/<nom>/` et lancé en stdio. Il est inclus dans les sauvegardes. |
| **Commande stdio** | Le MCP est déjà installé (`npx`, `uvx`, binaire…) | Rien n'est copié, seule la commande est mémorisée. |
| **IP : port (URL)** | Un serveur MCP écoute déjà (streamable-http ou SSE) | Rien n'est copié, seule l'URL est mémorisée. |

## 2. Remplir le formulaire

- **Nom** : 2 à 40 caractères, `a-z`, `0-9`, tiret ou souligné (ex. `convertisseur`). Un nom déjà pris est refusé : un MCP existant n'est jamais écrasé.
- **Dossier local**
  - *Chemin du dossier* : chemin absolu (ex. `/home/moi/projets/mon-mcp`).
  - *Fichier de démarrage* : laissez vide pour une détection automatique (`server.py`, `main.py`…).
  - *Arguments* : optionnels.
  - *Environnement Python* :
    - **Venv partagé** : utilise celui de l'agrégateur (`fastmcp` déjà présent). Pour les dépendances en plus, cochez « Installer requirements.txt ».
    - **Venv propre** : un `.venv` est créé dans le dossier du MCP puis `requirements.txt` y est installé (recommandé si le MCP a ses propres dépendances ; `fastmcp` doit figurer dans `requirements.txt`).
    - **Aucun** : pour Node ou un binaire, lancé tel quel.
- **Commande stdio** : la commande (ex. `npx`) et ses arguments (ex. `-y @modelcontextprotocol/server-memory`).
- **URL** : par exemple `http://127.0.0.1:8791/mcp`. Protocole *Auto* (SSE si l'URL finit par `/sse`), *streamable-http* ou *SSE*.
- **Variables d'environnement** : une par ligne, `CLE=valeur`. Les valeurs qui ressemblent à des secrets (jeton, mot de passe, clé) sont rangées dans le **coffre**, jamais en clair dans le projet.

## 3. Valider puis intégrer

1. **Valider** : le MCP est réellement lancé (ou contacté) et ses outils sont listés. Rien n'est écrit ni copié. Compter jusqu'à 45 s.
2. **Intégrer à la Gateway** : copie, installation des dépendances, nouveau test dans le dossier définitif, puis enregistrement. En cas d'échec, tout est annulé. Cela peut prendre jusqu'à une minute : ne fermez pas la tuile.

Le MCP apparaît ensuite dans le menu **+** (section MCP) avec une pastille verte quand il expose au moins un outil, rouge sinon. La Gateway le prend en compte à chaud, sans redémarrage.

## 4. Vérifier

- La liste « MCP intégrés » de la tuile d'ajout indique le transport (stdio ou HTTP/SSE), le venv (partagé / propre / sans / distant) et l'origine (*ajouté* ou *fourni*).
- Ouvrez la tuile du MCP : un clic sur un outil affiche sa description et son schéma d'entrée.
- Les MCP *ajoutés* sont supprimables (🗑) ; les MCP *fournis* ne le sont pas.

## 5. Exigences du MCP

- Il doit parler le protocole MCP (stdio, streamable-http ou SSE) et répondre à `initialize` puis `tools/list`.
- Il doit être autonome : aucun chemin absolu vers votre machine, aucun identifiant écrit dans ses fichiers.
- Python : `fastmcp>=3.4` (ou le SDK `mcp`). Les outils en **lecture seule** sont recommandés : ceux-ci peuvent servir à générer des skills.
- Les identifiants éventuels passent par les variables d'environnement du formulaire (donc le coffre).

## 6. Identifiants et coffre (à lire avant d'intégrer)

Le Dashboard ne garde **aucun secret en clair** : tout passe par le coffre chiffré (`vault.enc`). Pour qu'un MCP s'y intègre proprement :

1. **Lisez vos identifiants dans des variables d'environnement** (`os.environ["MON_API_TOKEN"]`, `process.env…`), jamais dans un fichier de config du MCP ni dans le code.
2. **Nommez-les de façon reconnaissable** : tout nom contenant `token`, `secret`, `pass`, `api_key`, `auth`, `bearer`, `cookie` ou `credential` (ex. `MON_API_TOKEN`, `DB_PASSWORD`) est rangé automatiquement dans le coffre (entrée « MCP · variable… »). Le `mcp.json` ne garde que `${NOM}`, résolu au démarrage.
3. **Les valeurs non secrètes** (URL, identifiant public, région) peuvent rester en variables ordinaires.
4. **Pour un MCP distant (URL)**, mettez les jetons dans les en-têtes (`Authorization`, `X-Api-Key`…) : ils vont aussi dans le coffre.
5. **Aucun secret dans les arguments** de la commande ni dans le dépôt du MCP.
6. **Coffre verrouillé** : les MCP qui ont un secret ne sont pas montés ; déverrouillez le coffre (menu « + » > Coffre de secrets, ou fenêtre de démarrage) et ils démarrent. Les autres MCP ne sont pas affectés.
7. **Modifier une valeur** : tuile Coffre, entrée « MCP · variable … » ; seule la valeur est éditable. Elle est incluse dans la sauvegarde chiffrée.
8. **Validation** : saisissez les variables dans le formulaire avant « Valider » pour que le test se fasse avec les vrais identifiants ; rien n'est écrit sur le disque à ce stade.

## 7. Dépannage

| Symptôme | Cause probable | Remède |
|---|---|---|
| « Test en cours… » puis erreur de délai | Démarrage trop lent (> 45 s) ou dépendances manquantes | Lancez le MCP à la main dans son dossier pour voir l'erreur ; installez les dépendances (venv propre + requirements.txt). |
| `ModuleNotFoundError` | Dépendance absente du venv choisi | Cochez « Installer requirements.txt » ou passez en venv propre. |
| Aucun outil listé | Le MCP démarre mais n'enregistre aucun outil | Vérifiez le décorateur `@mcp.tool()` et le `mcp.run()`. |
| Nom refusé | Nom invalide ou déjà utilisé | Choisissez un autre nom (minuscules, chiffres, tiret). |
| Pastille rouge après ajout | Aucun outil exposé par l'agrégateur | Rouvrez le menu pour rafraîchir (cache 60 s) ; contrôlez le MCP seul. |
| MCP qui demande un mot de passe | Normal pour un MCP authentifié | Déverrouillez le coffre : saisies et secrets y sont enregistrés. |
| Après restauration d'une sauvegarde | Venv à recréer | La restauration relance la réparation (venv et dépendances) automatiquement. |

## 7. Windows et Linux

- Linux : le venv propre utilise `python3 -m venv`.
- Windows : le Python embarqué n'a pas de module `venv` ; le « venv propre » est un clone de l'environnement embarqué. Utilisez des chemins Windows complets (`C:\Users\moi\mon-mcp`).

```

<!-- FILE: docs/ARCHITECTURE.md sha256=56fe59284e1bb92427f15fdf28041e122a9010a6874ddf7485d7b2144adb39ac -->
```markdown
# Architecture du Dashboard

Ce document décrit comment le Dashboard est construit et pourquoi. Il s'adresse à quelqu'un qui veut comprendre le projet, le modifier ou y ajouter une fonction. Pour installer et lancer l'application, lisez d'abord le `README.md`.

## Vue d'ensemble

Le Dashboard réunit trois morceaux qui se parlent par le réseau local de votre machine.

- **L'interface** (dossier `frontend/`) est une application Electron qui affiche une page React. Cette page est un canevas de tuiles que vous déplacez et redimensionnez.
- **La Gateway** (dossier `gateway/`) est un serveur Python. Il expose une API locale à l'interface, exécute les skills et pilote le modèle de langage.
- **Les MCP** (dossier `mcp-one4all/`) sont des programmes qui donnent des outils concrets : lire un mail, chercher un ticket, interroger un serveur. Un MCP, ou « Model Context Protocol », est un protocole standard pour cela.

Electron lance lui-même la Gateway au démarrage et l'arrête à la fermeture. Rien ne tourne en dehors de votre machine, sauf les services que vous interrogez vous-même (messagerie, Jira, GitLab…).

## Les tuiles

Chaque élément affiché est une tuile : un skill, un MCP, une page web, un terminal, la météo, un lanceur d'application. Une tuile ne contient pas de logique métier. Elle appelle la Gateway et affiche le résultat. Changer le comportement d'un skill se fait donc côté Gateway, sans toucher à l'interface.

Une règle s'applique à tout ce qui s'affiche : un clic sur un élément ouvre son détail dans une nouvelle tuile, que vous fermez avec la croix ou la touche Échap. Un même détail ne s'ouvre jamais deux fois.

La disposition des tuiles est enregistrée dans `gateway/data/layout.json` après chaque modification. Le Dashboard a jusqu'à 4 écrans (Réglages > Écrans, touches F1 à F4), chacun avec ses tuiles et son thème ; l'écran actif est dans `layout.json`/`theme.json`, les autres dans `screens.json`. Au tout premier lancement (aucune disposition enregistrée, `GET /api/layout` renvoie `null`), `defaultTiles()` (`App.jsx`) place l'horloge et la météo de Paris, une tuile Google, le client mail, une note, le coffre de secrets et un terminal, calculés pour tenir entièrement dans la fenêtre (marge 16, écart 12, aucune tuile ne dépasse en bas). Les pages web utilisent la balise `webview` d'Electron, parce que beaucoup de sites interdisent d'être affichés dans une `iframe`.

## Les skills

Un skill est un scénario métier complet : « trier ma boîte de réception », « résumer mes tickets ». Il vit dans `gateway/skills/<nom>/` et contient :

- `SKILL.md` : les instructions données au modèle, la liste des outils MCP autorisés et le nombre d'étapes maximal ;
- `schema.json` : le format exact de la réponse, que la tuile peut lire sans interprétation ;
- `scripts/` : des scripts d'aide, par exemple pour nettoyer du HTML.

Pour ajouter un skill, il suffit de créer ce dossier. Aucun code n'est à modifier. Le modèle ne voit que les outils listés dans `SKILL.md`, et la sortie est vérifiée contre `schema.json` avant d'être affichée.

Le modèle est un petit modèle local (Qwen 2.5, exécuté par llama.cpp), ce qui rend chaque étape lente sur processeur : comptez de quelques secondes à une minute. Une API compatible OpenAI peut le remplacer, grâce aux réglages du panneau « Moteur LLM ».

## Les MCP

Le dossier `mcp-one4all/` regroupe les MCP et une passerelle qui les présente comme un seul serveur. Elle monte chaque MCP trouvé dans `Add-on-Mcp-Rag/<nom>/mcp.json`. L'état d'un MCP est « actif » quand il expose au moins un outil.

Le menu « + » permet d'ajouter un MCP de trois façons : un dossier local copié dans le projet, une commande déjà installée, ou un serveur réseau (adresse et port). L'ajout valide d'abord le MCP en le lançant réellement, puis l'intègre, et annule tout si une étape échoue.

## Les secrets

Aucun mot de passe, jeton ni clé d'API n'est écrit en clair dans le projet. Ils sont rangés dans un coffre chiffré (fichier `gateway/data/vault.enc`) qui s'ouvre avec un mot de passe maître. Le coffre se verrouille après cinq minutes d'inactivité.

Tant que le coffre est verrouillé, les MCP qui ont besoin d'un secret ne démarrent pas. Une fois déverrouillé, la Gateway écrit les configurations complètes dans un dossier temporaire en mémoire (`/dev/shm`, accès réservé à l'utilisateur) que les MCP lisent, puis l'efface au verrouillage ou à l'arrêt.

## Persistance et sauvegarde

Les données de l'utilisateur sont dans `gateway/data/` : disposition, thème, espaces de travail, comptes, profil de navigation des pages web. Ce dossier n'est jamais publié ni inclus dans les paquets. Le menu de l'application sauvegarde et restaure l'ensemble dans un fichier zip, MCP ajoutés et skills générés compris.

## Thèmes, langues et graphiques

Chaque thème est un fichier CSS `theme-*.css`. Il doit définir les mêmes jeux de variables : couleurs de l'interface, couleurs des graphiques (`--dc-1` à `--dc-8`), couleurs du menu fusionné (`--sbf-*`). Un nouveau thème se construit en copiant un thème existant.

L'interface existe en français et en anglais. Le texte français sert de clé : `t("Texte français")` dans le code, et la traduction anglaise se trouve dans `frontend/src/locales/en/`. Les erreurs renvoyées par la Gateway et les prompts des skills ne sont pas traduits.

Les graphiques (anneau, barres, courbe) sont tracés en SVG par `DataChart.jsx`. Ils s'appuient sur les données brutes renvoyées par la Gateway avec chaque liste.

## Un seul Dashboard à la fois

Un verrou lié au profil Electron empêche d'ouvrir deux instances. Un second lancement se ferme sans démarrer de Gateway et ramène la fenêtre existante au premier plan.

## Paquets et publication

- Linux : `./packaging/build-deb.sh` produit `dist-deb/dashboard_<version>_<arch>.deb`.
- Windows : `packaging/windows/build-msi.ps1` produit `dist-msi/Dashboard-<version>-x64.msi`.
- Les deux paquets n'embarquent jamais `gateway/data`, les modèles, les environnements Python ni les configurations réelles des MCP. Le build s'arrête si une donnée personnelle est détectée dans le paquet.
- Le workflow `.github/workflows/build.yml` construit les deux paquets sur GitHub à chaque étiquette `v*` et les publie dans une Release.

## Reconstruire le projet

Le dossier `rebuild_ia/` contient une spécification complète (`REBUILD.md`) et des annexes qui rassemblent le code source. `restore_from_bundle.py` les restaure à l'identique. Après toute modification du code, régénérez les annexes avec `build_sources_bundle.py`.

- **Didacticiel / Mode démo** : `frontend/src/DemoTour.jsx` (écran virtuel qui réutilise `Tile` et `Sidebar`, rien d'enregistré) ; **mises à jour** : empreintes des dépendances et modèle conservé (voir `rebuild_ia/REBUILD.md`).

```

<!-- FILE: docs/MCP_PROFESSIONNELS.md sha256=923f446f7b3db2a4b4cc17546a084becb491202a45deeff6eda06bd719d7aed1 -->
```markdown
# MCP professionnels livrés : configuration (Linux et Windows)

Cinq MCP sont livrés avec le Dashboard, tous en **lecture seule** : `opensearch`, `prometheus`, `sql`, `slack`, `containers`.
Ce guide dit comment les configurer et comment vérifier l'accès, **sous Linux (bash) comme sous Windows (PowerShell)**.
La tuile « Terminal » du Dashboard ouvre bash (ou votre shell) sous Linux et **PowerShell** sous Windows : les commandes
ci-dessous s'y collent telles quelles, dans la colonne de votre système.

## 1. Où saisir les identifiants

1. **Déverrouillez le coffre** (fenêtre au démarrage, ou tuile « Coffre »). Les identifiants vivent UNIQUEMENT dans le coffre
   chiffré : coffre verrouillé = MCP à identifiants non démarrés, avec un message qui le dit.
2. Menu **+** > MCP : ouvrez la tuile du MCP, puis dépliez **⚙ Paramètres de connexion** (champs ci-dessous ; case « Uniquement pour cette tuile » pour des identifiants propres à une tuile). Les secrets ne sont jamais
   réaffichés (seulement « enregistré » et 4 derniers caractères).
3. Cliquez sur **Tester la connexion** : l'outil de test du MCP est appelé pour de vrai (`opensearch_get_cluster_health`,
   `prometheus_list_targets`, `sql_list_tables`, `slack_list_channels`).

Un champ d'authentification inutile se renseigne avec un tiret **`-`** (« sans authentification »).

| MCP | Champs | Exemple |
|---|---|---|
| `opensearch` | URL, identifiant, mot de passe | `https://logs.exemple.fr:9200`, `lecteur`, `-` si aucune authentification |
| `prometheus` | URL, jeton Bearer | `http://prometheus.exemple.fr:9090`, `-` si aucune authentification |
| `sql` | chaîne de connexion (secrète) | voir §4 |
| `slack` | jeton | `xoxb-…` (§5) |
| `containers` | aucun | utilise `docker` et `kubectl` du poste (§6) |

## 2. Vérifier l'accès avant de saisir

Sous Windows PowerShell 5, `curl` est un alias d'`Invoke-WebRequest` : utilisez `Invoke-RestMethod` ou `curl.exe`.

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| OpenSearch (santé) | `curl -u lecteur:MOTDEPASSE https://HOTE:9200/_cluster/health` | `Invoke-RestMethod https://HOTE:9200/_cluster/health -Credential (Get-Credential lecteur)` |
| OpenSearch sans authentification | `curl https://HOTE:9200/_cluster/health` | `Invoke-RestMethod https://HOTE:9200/_cluster/health` |
| Prometheus (cibles) | `curl http://HOTE:9090/api/v1/targets` | `Invoke-RestMethod http://HOTE:9090/api/v1/targets` |
| Prometheus avec jeton | `curl -H "Authorization: Bearer JETON" http://HOTE:9090/api/v1/alerts` | `Invoke-RestMethod http://HOTE:9090/api/v1/alerts -Headers @{Authorization="Bearer JETON"}` |
| Port ouvert ? | `nc -vz HOTE 9200` | `Test-NetConnection HOTE -Port 9200` |

Si ces commandes échouent, le MCP échouera aussi : corrigez d'abord le réseau, le pare-feu ou le proxy (§7).

## 3. OpenSearch / Elasticsearch

- URL avec schéma et port (`https://hôte:9200`). Compte en **lecture seule** recommandé (rôle `read`).
- Outils : `get_cluster_health`, `list_indices`, `get_index_mapping`, `search_logs`, `count_documents`, `get_document`.
- `search_logs(index, query, since, size)` : `query` en syntaxe `query_string` (`level:ERROR AND service:api`), `since` =
  `now-15m`, `now-1h`, `now-1d`…, champ de date `@timestamp` par défaut.
- Certificat interne non reconnu : ajoutez l'autorité de certification au système (Linux : `update-ca-certificates` ;
  Windows : magasin « Autorités de certification racines de confiance »).

## 4. SQL (SQLite, PostgreSQL, MySQL/MariaDB)

La chaîne de connexion contient le mot de passe : elle est stockée comme un secret.

| Base | Linux | Windows |
|---|---|---|
| SQLite (chemin absolu) | `sqlite:////home/moi/donnees.db` (4 barres) | `sqlite:///C:/Users/moi/donnees.db` (3 barres, `/` et non `\`) |
| SQLite (relatif au Dashboard) | `sqlite:///donnees.db` | `sqlite:///donnees.db` |
| PostgreSQL | `postgresql://utilisateur:mdp@hôte:5432/base` | identique |
| MySQL / MariaDB | `mysql://utilisateur:mdp@hôte:3306/base` | identique |

**Caractères spéciaux du mot de passe** (`@ : / # ? %`) : encodez-les (`@` devient `%40`).

| Linux (bash) | Windows (PowerShell) |
|---|---|
| `python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=''))" 'p@ss/word'` | `[uri]::EscapeDataString('p@ss/word')` |

Sécurité : une seule requête `SELECT` / `WITH` / `EXPLAIN` / `SHOW`, mots-clés d'écriture refusés, session ouverte en lecture
seule côté moteur. **Utilisez quand même un compte de base en lecture seule.** 500 lignes au plus par requête.

## 5. Slack

1. api.slack.com/apps > *Create New App* > *From scratch*.
2. *OAuth & Permissions* > *Bot Token Scopes* : `channels:read`, `groups:read`, `channels:history`, `groups:history`, `users:read`.
3. *Install to Workspace*, copiez le **Bot User OAuth Token** (`xoxb-…`) dans le champ Jeton.
4. Invitez le bot dans chaque canal à lire (`/invite @nom-du-bot`) : un bot ne lit que les canaux où il est membre.
5. `search_messages` exige un jeton **utilisateur** (`xoxp-…`, portée `search:read`) ; avec un jeton bot, l'erreur indique la portée manquante.

Vérification du jeton :

| Linux (bash) | Windows (PowerShell) |
|---|---|
| `curl -s -H "Authorization: Bearer xoxb-…" https://slack.com/api/auth.test` | `Invoke-RestMethod https://slack.com/api/auth.test -Headers @{Authorization="Bearer xoxb-…"}` |

## 6. Conteneurs (Docker et Kubernetes)

Aucun identifiant dans le Dashboard : le MCP lance les commandes `docker` et `kubectl` **déjà configurées** du poste, en lecture
seule (`ps`, `logs`, `inspect` sans variables d'environnement, `stats`, `images`, `get pods|deployments|events`, `logs`).

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| Docker présent ? | `command -v docker && docker ps` | `Get-Command docker; docker ps` |
| Droits Docker | `sudo usermod -aG docker $USER` puis reconnexion | Docker Desktop démarré (moteur « Running ») |
| kubectl présent ? | `command -v kubectl` | `Get-Command kubectl` |
| Contexte Kubernetes | `kubectl config current-context` | `kubectl config current-context` |
| Accès au cluster | `kubectl get pods -A` | `kubectl get pods -A` |

Les deux commandes doivent être dans le `PATH` **de l'utilisateur qui lance le Dashboard**. Sous Windows, après une installation,
fermez et rouvrez le Dashboard (le `PATH` n'est relu qu'au démarrage).

## 7. Proxy d'entreprise

Les MCP HTTP (OpenSearch, Prometheus, Slack) suivent les variables d'environnement de proxy du système. Définissez-les AVANT de
lancer le Dashboard (ne mettez jamais de mot de passe de proxy dans un fichier du projet).

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| Pour la session | `export HTTPS_PROXY=http://proxy:3128 NO_PROXY=localhost,127.0.0.1,.interne` | `$env:HTTPS_PROXY="http://proxy:3128"; $env:NO_PROXY="localhost,127.0.0.1,.interne"` |
| Permanent | ajouter les `export` à `~/.profile` | `[Environment]::SetEnvironmentVariable("HTTPS_PROXY","http://proxy:3128","User")` |

Sous Windows, le proxy système configuré dans Windows est aussi pris en compte.

## 8. Dépannage

| Message | Cause | Action |
|---|---|---|
| « Le MCP « x » ne démarre pas : le coffre n'est pas déverrouillé » | coffre verrouillé | déverrouiller le coffre (bouton dans la tuile) |
| « x non configuré (champs manquants : …) » | champ vide | renseigner le champ (ou `-` si sans authentification) |
| « service injoignable » | réseau, pare-feu, proxy, mauvaise URL | tester avec les commandes du §2 |
| « HTTP 401 / 403 » | identifiants ou droits insuffisants | vérifier le compte (lecture seule suffit) |
| « `docker` introuvable dans le PATH » | CLI absente | installer Docker / kubectl, rouvrir le Dashboard |
| « seules les requêtes SELECT… sont autorisées » | requête d'écriture | normal : le MCP est en lecture seule |
| « fichier SQLite introuvable » | chemin du DSN | voir les formes du §4 |

## 9. Skills d'exemple

- `alerts-digest` : alertes Prometheus actives classées par gravité.
- `containers-health` : conteneurs Docker arrêtés, en échec ou en redémarrage ; un clic ouvre le détail.

Menu **+** > Skills pour les ajouter. Ils s'appuient sur le LLM du Dashboard (local ou clé d'API).

```

<!-- FILE: packaging/build-deb.sh sha256=82f45b51bda28c1752bc660f38fb875f458a0f620d11ab7a8b5dc6769e926ffb -->
```bash
#!/usr/bin/env bash
# Crée le paquet .deb versionné du Dashboard : dist-deb/dashboard_<version>_<arch>.deb
#
#   ./packaging/build-deb.sh                    version = fichier VERSION
#   ./packaging/build-deb.sh --bump patch       incrémente (patch | minor | major), écrit VERSION, puis construit
#   ./packaging/build-deb.sh --version 1.2.3    fixe la version (écrite dans VERSION)
#   ./packaging/build-deb.sh --no-build         réutilise frontend/dist sans relancer « npm run build »
#
# Le paquet embarque : Gateway (sans données ni venv), MCP (sans identifiants), front compilé, Electron et node-pty.
# L'installation (postinst) crée les venv Python, compile llama-cpp-python et télécharge le modèle Qwen 2.5 1.5B.
# JAMAIS embarqués : gateway/data (coffre, comptes mail, réglages), modèles, venv, configs MCP réelles, skills et MCP ajoutés par l'utilisateur (generated / .dashboard-added.json).
# DEB_COMPRESS=zstd|xz (défaut xz, le plus portable) ; DEB_LEVEL (défaut 4).
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
die() { echo "ÉCHEC : $*" >&2; exit 1; }

BUMP=""; SETV=""; BUILD=1
while [ $# -gt 0 ]; do
  case "$1" in
    --bump) BUMP=${2:-}; shift ;;
    --version) SETV=${2:-}; shift ;;
    --no-build) BUILD=0 ;;
    -h|--help) sed -n '2,12p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "option inconnue : $1 (voir --help)" ;;
  esac
  shift
done

VERSION=$(tr -d '[:space:]' < VERSION 2>/dev/null || echo 0.1.0)
if [ -n "$SETV" ]; then VERSION=$SETV; fi
if [ -n "$BUMP" ]; then
  IFS=. read -r MA MI PA <<<"$VERSION"
  case "$BUMP" in major) MA=$((MA+1)); MI=0; PA=0 ;; minor) MI=$((MI+1)); PA=0 ;; patch) PA=$((PA+1)) ;; *) die "--bump : patch | minor | major" ;; esac
  VERSION="$MA.$MI.$PA"
fi
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "version invalide : $VERSION (attendu X.Y.Z)"
echo "$VERSION" > VERSION

command -v dpkg-deb >/dev/null || die "dpkg-deb introuvable"
ARCH=$(dpkg --print-architecture)
OUT=$ROOT/dist-deb; mkdir -p "$OUT"
STAGE=$(mktemp -d); trap 'rm -rf "$STAGE"' EXIT
APP=$STAGE/opt/dashboard
mkdir -p "$APP" "$STAGE/DEBIAN" "$STAGE/usr/bin" "$STAGE/usr/share/applications" "$STAGE/usr/share/icons/hicolor/scalable/apps"

echo "[deb] version $VERSION ($ARCH)"
if [ "$BUILD" = 1 ]; then
  echo "[deb] build du front"
  (cd frontend && npm run build --silent)
fi
[ -f frontend/dist/index.html ] || die "frontend/dist absent (lance sans --no-build)"
for m in electron node-pty fflate; do [ -d "frontend/node_modules/$m" ] || die "frontend/node_modules/$m absent (npm install)"; done
[ -x frontend/node_modules/electron/dist/electron ] || die "binaire Electron absent (npm install)"

echo "[deb] copie du code"
rsync -a --exclude '.venv/' --exclude '__pycache__/' --exclude '*.pyc' --exclude 'data/' --exclude 'models/' --exclude '*.gguf' --exclude '.gw.*' gateway/ "$APP/gateway/"
# skills générés par l'utilisateur (marqueur .generated) : jamais livrés
find "$APP/gateway/skills" -mindepth 2 -maxdepth 2 -name .generated -printf '%h\n' 2>/dev/null | while read -r d; do rm -rf "$d"; done
# MCP : AUCUN fichier d'identifiants ni modele de configuration (ni mot de passe, ni jeton, ni identite) : chaque MCP
# demande ses identifiants par popup quand sa config est absente et ne l'ecrit que si le service les accepte.
rsync -a --exclude '.venv/' --exclude '__pycache__/' --exclude '*.pyc' --exclude 'python_embed/' --exclude '.git/' --exclude 'node_modules/' \
  --exclude '**/config/*.json' --exclude '*.example.json' --exclude '*.json.example' --exclude '.env*' --exclude 'config.json' \
  --exclude 'ssh-config*' --exclude 'known_hosts' --exclude '.onboarding_status.json' --exclude '.tools_snapshot/' --exclude 'usage.log.jsonl' --exclude 'exposure_grants.json' --exclude 'exposure.json.bak' --exclude 'exposure.json.paused' --exclude 'logs/' --exclude 'cache/' \
  --exclude '.idea/' --exclude '.vscode/' --exclude 'python_prg/' --exclude 'config/prompts/' --exclude 'docs/' --exclude 'test/' --exclude 'tests/' --exclude 'setup_os/' \
  --exclude 'FIX_*.md' --exclude 'PLAN_*.md' --exclude '*REFACTORING*.md' --exclude 'COMPARAISON*.md' --exclude 'PURGE*.md' --exclude '.~lock.*' --exclude '*.odt' --exclude '*.docx' \
  mcp-one4all/ "$APP/mcp-one4all/"
# MCP ajoutés par l'utilisateur (marqueur .dashboard-added.json) : jamais livrés (comme les skills générés)
find "$APP/mcp-one4all/Add-on-Mcp-Rag" -mindepth 2 -maxdepth 2 -name .dashboard-added.json -printf '%h\n' 2>/dev/null | while read -r d; do rm -rf "$d"; done
for d in mcp-outlook/config mcp-ssh/config mcp-serveur-jira-confluence/config; do mkdir -p "$APP/mcp-one4all/Add-on-Mcp-Rag/$d"; done

mkdir -p "$APP/frontend/node_modules"
cp -a frontend/electron frontend/dist "$APP/frontend/"
cp frontend/package.json "$APP/frontend/"
cp -a frontend/node_modules/electron frontend/node_modules/fflate "$APP/frontend/node_modules/"
rsync -a --exclude 'prebuilds/darwin-*' --exclude 'prebuilds/win32-*' --exclude 'deps/' --exclude 'src/' --exclude 'build/Release/obj*' --exclude 'build/Release/.deps' --exclude 'build/Release/*.a' --exclude 'build/deps' frontend/node_modules/node-pty/ "$APP/frontend/node_modules/node-pty/"
echo "$VERSION" > "$APP/VERSION"
cp README.md "$APP/" 2>/dev/null || true

# Garde-fou : aucun identifiant, mot de passe ni donnée personnelle dans le paquet
PRIVACY="${DASHBOARD_PRIVACY_PATTERN:-canteau|\bcyril\b}"
if grep -rIliE "$PRIVACY" "$APP" --exclude-dir=node_modules --exclude=LICENSE.md >/dev/null 2>&1; then die "donnees personnelles dans le paquet : $(grep -rIliE "$PRIVACY" "$APP" --exclude-dir=node_modules --exclude=LICENSE.md | head -3 | tr '\n' ' ')"; fi
[ -z "$(find "$APP" -name .dashboard-added.json -print -quit)" ] || die "MCP ajoute par l'utilisateur dans le paquet"
BAD=$(find "$APP" \( -path '*/gateway/data' -o -name 'vault.enc' -o -name 'mail_accounts.json' -o -name 'llm.json' -o -name '.env' -o -name '*.gguf' -o -name 'ssh-config*' -o -name known_hosts -o -name '*.example.json' -o -name '*.json.example' -o -name '.env*' -o -name config.json \
  -o \( -path '*/config/*.json' ! -name '*.example.json' \) \) -print)
[ -z "$BAD" ] || die "fichiers sensibles dans le paquet :\n$BAD"

install -m 755 packaging/debian/dashboard "$STAGE/usr/bin/dashboard"
mkdir -p "$STAGE/usr/share/doc/dashboard"
install -m 644 LICENSE.md "$STAGE/usr/share/doc/dashboard/copyright"
install -m 644 LICENSE.md "$APP/LICENSE.md"
install -m 644 packaging/debian/dashboard.desktop "$STAGE/usr/share/applications/dashboard.desktop"
install -m 644 packaging/debian/dashboard.svg "$STAGE/usr/share/icons/hicolor/scalable/apps/dashboard.svg"
install -m 755 packaging/debian/postinst packaging/debian/prerm packaging/debian/postrm "$STAGE/DEBIAN/"
SIZE=$(du -sk "$STAGE" | cut -f1)
sed -e "s/@VERSION@/$VERSION/" -e "s/@ARCH@/$ARCH/" -e "s/@SIZE@/$SIZE/" packaging/debian/control.in > "$STAGE/DEBIAN/control"
find "$STAGE" -type d -exec chmod 755 {} +

DEB=$OUT/dashboard_${VERSION}_${ARCH}.deb
echo "[deb] assemblage ($(du -sh "$STAGE" | cut -f1) non compressé, ${DEB_COMPRESS:-xz})"
dpkg-deb --root-owner-group -Z"${DEB_COMPRESS:-xz}" -z"${DEB_LEVEL:-4}" --build "$STAGE" "$DEB" >/dev/null
echo "[deb] OK : $DEB ($(du -h "$DEB" | cut -f1))"
echo "      installer : sudo apt install $DEB"

```

<!-- FILE: packaging/debian/control.in sha256=cd1b275b3e7556e73e94e4d2ffa6e883ce3900a4374996e74186a39e5ba87537 -->
```
Package: dashboard
Version: @VERSION@
Section: utils
Priority: optional
Architecture: @ARCH@
Installed-Size: @SIZE@
Maintainer: Canteau Cyril <canteau.cyril@free.fr>
Depends: python3 (>= 3.10), python3-venv, python3-pip, build-essential, cmake, libgtk-3-0 | libgtk-3-0t64, libnss3, libxss1, libasound2t64 | libasound2, libgbm1, libxtst6, libx11-xcb1, libxkbcommon0, libdrm2, xdg-utils, ca-certificates
Recommends: libvulkan1, libvulkan-dev, glslc | shaderc, mesa-vulkan-drivers
Description: Dashboard modulaire de tuiles (Electron + Gateway MCP + LLM local)
 Tableau de bord de tuiles (skills, MCP, pages web, terminal, notes, client mail,
 lanceur d'applications...) avec une Gateway Python et un LLM local embarque.
 .
 A l'installation, le paquet cree les environnements Python (Gateway et MCP),
 compile llama-cpp-python et telecharge le modele Qwen 2.5 1.5B (~1,1 Go) :
 une connexion internet est necessaire. Le 3B reste proposable depuis le menu LLM.

```

<!-- FILE: packaging/debian/dashboard sha256=07d1053f263502435ae0c7fdba41fe2d2fbd29d1054d384caf6aa0eba3d05d70 -->
```
#!/bin/sh
# Lanceur du Dashboard installé par le paquet .deb.
DIR="${DASHBOARD_DIR:-/opt/dashboard}"
case "${1:-}" in
  -V|--version) echo "dashboard $(cat "$DIR/VERSION" 2>/dev/null)"; exit 0 ;;
esac
if [ ! -w "$DIR/gateway/data" ]; then
  echo "Le dossier $DIR/gateway/data n'est pas accessible en écriture pour $(id -un)." >&2
  echo "L'application garde ses données (tuiles, coffre, réglages) dans son dossier : donne-le à ton compte avec" >&2
  echo "  sudo chown -R $(id -un) $DIR" >&2
  exit 1
fi
exec "$DIR/frontend/node_modules/electron/dist/electron" "$DIR/frontend" "$@"

```

<!-- FILE: packaging/debian/dashboard.desktop sha256=e454f54c9134b29b7dcefe459c713646e39b3944adb01838ffd0ce3661d9dcf1 -->
```
[Desktop Entry]
Type=Application
Name=Dashboard
Comment=Tableau de bord modulaire (skills, MCP, LLM local)
Exec=dashboard %U
Icon=dashboard
Terminal=false
Categories=Utility;Development;
StartupWMClass=Dashboard

```

<!-- FILE: packaging/debian/dashboard.svg sha256=794cb76d0958620031436f124f419fb3da14178ccd3155e92832992f400d1568 -->
```xml
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#14171b"/><stop offset="1" stop-color="#242931"/></linearGradient><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f5b800"/><stop offset="1" stop-color="#ff7a1a"/></linearGradient></defs><rect width="128" height="128" rx="26" fill="url(#g)"/><rect x="18" y="18" width="42" height="42" rx="9" fill="url(#a)"/><rect x="68" y="18" width="42" height="26" rx="9" fill="#3d4551"/><rect x="18" y="68" width="42" height="42" rx="9" fill="#3d4551"/><rect x="68" y="52" width="42" height="58" rx="9" fill="#2fbf9b" opacity=".9"/></svg>

```

<!-- FILE: packaging/debian/postinst sha256=4065a36657f270f5bf3bacb277710088a403e63bd808d3941237be015b91a6a1 -->
```
#!/bin/bash
# Installation complète du Dashboard : environnements Python (Gateway + MCP), compilation de llama-cpp-python,
# modèle LLM local Qwen 2.5 1.5B, droits. Rejouable (mise à jour, `dpkg --configure -a` après un échec réseau).
#   DASHBOARD_SKIP_MODEL=1    ne télécharge pas le modèle (LLM distant seul)
#   DASHBOARD_DIR=...         dossier d'installation (tests ; défaut /opt/dashboard)
#   DASHBOARD_PROXY=http://hôte:port   proxy pour pip et le téléchargement du modèle (sinon /etc/dashboard/proxy, une ligne ; sudo
#                             et apt effacent l'environnement : `sudo --preserve-env=DASHBOARD_PROXY apt install ./dashboard.deb`)
set -e
[ "$1" = "configure" ] || exit 0
DIR="${DASHBOARD_DIR:-/opt/dashboard}"
PROXY="${DASHBOARD_PROXY:-}"
[ -z "$PROXY" ] && [ -r /etc/dashboard/proxy ] && PROXY="$(head -n1 /etc/dashboard/proxy | tr -d '[:space:]')"
if [ -n "$PROXY" ]; then
  export http_proxy="$PROXY" https_proxy="$PROXY" HTTP_PROXY="$PROXY" HTTPS_PROXY="$PROXY"
  export no_proxy="127.0.0.1,localhost,::1" NO_PROXY="127.0.0.1,localhost,::1"
fi
say() { printf '\n[dashboard] %s\n' "$*"; }

# Propriétaire : l'application écrit ses données (tuiles, coffre, réglages, skills générés, modèles) dans son dossier.
owner=""
if [ -n "${SUDO_USER:-}" ] && [ "$SUDO_USER" != root ] && id "$SUDO_USER" >/dev/null 2>&1; then owner=$SUDO_USER
elif [ -n "${PKEXEC_UID:-}" ]; then owner=$(getent passwd "$PKEXEC_UID" | cut -d: -f1)
else owner=$(getent passwd | awk -F: '$3>=1000 && $3<60000 {print $1; exit}'); fi

PY=""
for c in python3.13 python3.12 python3.11 python3.10 python3; do
  if command -v "$c" >/dev/null 2>&1 && "$c" -c 'import sys; sys.exit(sys.version_info < (3,10))' 2>/dev/null; then PY=$c; break; fi
done
[ -n "$PY" ] || { echo "Python >= 3.10 introuvable" >&2; exit 1; }

say "1/4 Gateway : environnement Python et dépendances (compilation de llama-cpp-python : quelques minutes)"
[ -x "$DIR/gateway/.venv/bin/python" ] || "$PY" -m venv "$DIR/gateway/.venv"
# Mise à jour : les dépendances ne sont réinstallées que si leur liste a changé (empreinte) ou si l'environnement est incomplet.
fp() { sha256sum "$1" | cut -d' ' -f1; }
need_pip() { # $1 = fichier requirements, $2 = empreinte mémorisée, $3 = module(s) à importer, $4 = python
  [ "$(cat "$2" 2>/dev/null)" != "$(fp "$1")" ] && [ -f "$2" ] && return 0
  "$4" -c "import $3" >/dev/null 2>&1 && return 1 || return 0
}
GWFP="$DIR/.deps-gateway"; GWPYB="$DIR/gateway/.venv/bin/python"
if need_pip "$DIR/gateway/requirements.txt" "$GWFP" "mcp, httpx, jsonschema, llama_cpp, psutil, cryptography" "$GWPYB"; then
  "$DIR/gateway/.venv/bin/pip" install --disable-pip-version-check -q -r "$DIR/gateway/requirements.txt"
else say "   dépendances déjà installées"; fi
fp "$DIR/gateway/requirements.txt" > "$GWFP"

# Accélération GPU : Vulkan couvre NVIDIA, AMD et Intel avec un seul build (CPU/GPU basculé dans le menu LLM). Tenté seulement si les outils sont là ; sinon le build CPU reste.
# DASHBOARD_VULKAN=0 l'évite.
if [ "${DASHBOARD_VULKAN:-auto}" != "0" ] && [ "$("$GWPYB" -c 'import llama_cpp;print(int(llama_cpp.llama_supports_gpu_offload()))' 2>/dev/null)" != "1" ] && command -v glslc >/dev/null 2>&1 && [ -e /usr/include/vulkan/vulkan.h ]; then
  say "   GPU détecté côté outils (Vulkan) : compilation de llama.cpp avec Vulkan"
  if ! CMAKE_ARGS="-DGGML_VULKAN=on" "$DIR/gateway/.venv/bin/python" -m pip install --disable-pip-version-check -q --force-reinstall --no-cache-dir --no-deps llama-cpp-python; then
    say "   compilation Vulkan échouée : retour au build CPU"
    "$DIR/gateway/.venv/bin/python" -m pip install --disable-pip-version-check -q --force-reinstall --no-cache-dir --no-deps llama-cpp-python
  fi
fi

say "2/4 MCP (mcp-one4all) : environnement Python et dépendances"
ADDON="$DIR/mcp-one4all/Add-on-Mcp-Rag"
[ -x "$ADDON/.venv/bin/python3" ] || "$PY" -m venv "$ADDON/.venv"
MCPFP="$DIR/.deps-mcp"
if need_pip "$ADDON/requirements-fastmcp4.lock.txt" "$MCPFP" "fastmcp" "$ADDON/.venv/bin/python3"; then
  "$ADDON/.venv/bin/pip" install --disable-pip-version-check -q -r "$ADDON/requirements-fastmcp4.lock.txt"
else say "   dépendances déjà installées"; fi
fp "$ADDON/requirements-fastmcp4.lock.txt" > "$MCPFP"

mkdir -p "$DIR/gateway/data" "$DIR/gateway/models"
# LLM local par défaut : le 1.5B (sans écraser un réglage existant)
if [ ! -f "$DIR/gateway/data/llm.json" ]; then
  (umask 077; printf '{\n  "provider": "local",\n  "local_model": "1.5b"\n}\n' > "$DIR/gateway/data/llm.json")
fi

if [ "${DASHBOARD_SKIP_MODEL:-0}" = 1 ]; then
  say "3/4 Modèle LLM : ignoré (DASHBOARD_SKIP_MODEL=1) — à télécharger depuis le menu LLM"
else
  say "3/4 Modèle LLM local Qwen 2.5 1.5B (~1,1 Go)"
  (cd "$DIR/gateway" && "$DIR/gateway/.venv/bin/python" -c "import llm; llm.repair_partial()" 2>/dev/null) || true
  if ls "$DIR/gateway/models/"*.gguf >/dev/null 2>&1; then say "   modèle déjà présent"; else (cd "$DIR/gateway" && "$DIR/gateway/.venv/bin/python" download_model.py 1.5b); fi
fi

say "4/4 Droits et intégration au bureau"
if [ "$(id -u)" = 0 ]; then
  if [ -n "$owner" ]; then
    chown -R "$owner:$(id -gn "$owner")" "$DIR"
    echo "  dossier de données donné à : $owner"
  else
    echo "  aucun compte utilisateur trouvé : $DIR reste à root (chown -R <compte> $DIR avant le premier lancement)"
  fi
  SB="$DIR/frontend/node_modules/electron/dist/chrome-sandbox"
  if [ -f "$SB" ]; then chown root:root "$SB"; chmod 4755 "$SB"; fi
  command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q /usr/share/applications || true
  command -v gtk-update-icon-cache >/dev/null 2>&1 && gtk-update-icon-cache -q -t /usr/share/icons/hicolor 2>/dev/null || true
  # Icône sur le bureau de l'utilisateur (copie du lanceur ; DASHBOARD_NO_DESKTOP_ICON=1 pour ne pas la créer)
  if [ -n "$owner" ] && [ "${DASHBOARD_NO_DESKTOP_ICON:-0}" != 1 ]; then
    home=$(getent passwd "$owner" | cut -d: -f6)
    desk=""
    [ -r "$home/.config/user-dirs.dirs" ] && desk=$(. "$home/.config/user-dirs.dirs" 2>/dev/null; printf '%s' "${XDG_DESKTOP_DIR:-}")
    desk=${desk//\$HOME/$home}
    [ -n "$desk" ] || desk="$home/Desktop"
    if [ -d "$desk" ]; then
      f="$desk/dashboard.desktop"
      sed 's|^Icon=.*|Icon=/usr/share/icons/hicolor/scalable/apps/dashboard.svg|' /usr/share/applications/dashboard.desktop > "$f"
      chown "$owner:$(id -gn "$owner")" "$f"; chmod 755 "$f"
      # GNOME : « autoriser le lancement » (sinon l'icône reste grise) ; sans session graphique, la commande échoue sans gravité
      command -v gio >/dev/null 2>&1 && runuser -u "$owner" -- gio set "$f" metadata::trusted true >/dev/null 2>&1 || true
      echo "  icône du bureau : $f"
    fi
  fi
fi
say "Installé : lance « dashboard » (ou le menu Applications)."
exit 0

```

<!-- FILE: packaging/debian/postrm sha256=bce2cffecccf8cb00a701ad5aa7e71baf149a9e8e6a50ac4a17c395b731e473c -->
```
#!/bin/bash
# remove : supprime les environnements recréables (venv) mais GARDE les données et les modèles.
# purge  : supprime tout, y compris tuiles, coffre chiffré, comptes mail et modèles.
set -e
DIR="${DASHBOARD_DIR:-/opt/dashboard}"
case "$1" in
  remove)
    rm -rf "$DIR/gateway/.venv" "$DIR/mcp-one4all/Add-on-Mcp-Rag/.venv"
    find "$DIR" -name __pycache__ -type d -prune -exec rm -rf {} + 2>/dev/null || true
    echo "[dashboard] données conservées dans $DIR/gateway/data (apt purge dashboard pour tout effacer)" ;;
  purge)
    rm -rf "$DIR" ;;
esac
case "$1" in remove|purge)
# retire l'icône déposée sur le bureau à l'installation (si c'est bien notre lanceur)
for home in /home/*; do
  [ -d "$home" ] || continue
  desk=""
  [ -r "$home/.config/user-dirs.dirs" ] && desk=$(. "$home/.config/user-dirs.dirs" 2>/dev/null; printf '%s' "${XDG_DESKTOP_DIR:-}")
  desk=${desk//\$HOME/$home}
  for d in "$desk" "$home/Desktop" "$home/Bureau"; do
    [ -n "$d" ] && [ -f "$d/dashboard.desktop" ] && grep -q '^Exec=dashboard' "$d/dashboard.desktop" 2>/dev/null && rm -f "$d/dashboard.desktop"
  done
done
esac
command -v update-desktop-database >/dev/null 2>&1 && update-desktop-database -q /usr/share/applications || true
exit 0

```

<!-- FILE: packaging/debian/prerm sha256=b0d25c9236fb34ff13cd2ec4d0f6e6cfe054a392ed8c0763b0ebca8ef87eef9e -->
```
#!/bin/bash
# Une mise à jour ou un retrait ferme OBLIGATOIREMENT le Dashboard : Electron, Gateway, MCP et tout processus lancé depuis son dossier
# (sinon ils gardent les fichiers ouverts et le port 8000, et l'ancienne version resterait en mémoire).
set -e
case "$1" in remove|upgrade|deconfigure)
  DIR="${DASHBOARD_DIR:-/opt/dashboard}"
  pids() {
    for p in /proc/[0-9]*; do
      pid=${p#/proc/}; [ "$pid" = "$$" ] && continue
      cwd=$(readlink -f "$p/cwd" 2>/dev/null || true)
      if [ "$cwd" = "$DIR" ] || [ "${cwd#"$DIR"/}" != "$cwd" ] || { tr '\0' ' ' < "$p/cmdline"; } 2>/dev/null | grep -q -- "$DIR/"; then echo "$pid"; fi
    done
  }
  for pid in $(pids); do kill "$pid" 2>/dev/null || true; done
  for _ in 1 2 3 4 5 6 7 8; do [ -z "$(pids)" ] && break; sleep 0.5; done
  for pid in $(pids); do kill -9 "$pid" 2>/dev/null || true; done ;;
esac
exit 0

```

<!-- FILE: packaging/docker/entrypoint.sh sha256=53145047e7c481829f48603a9c27c5435567ac376c3baab4f7ae0837453fea4c -->
```bash
#!/usr/bin/env bash
# Point d'entree de l'image dashboard-build. Le projet est monte dans /src.
#   deb [options build-deb.sh]    paquet Debian  -> dist-deb/   (necessite frontend/node_modules deja installe sur l'hote : npm install)
#   msi [options build-msi.sh]    paquet Windows -> dist-msi/   (tout est telecharge/construit dans le conteneur, hors de votre dossier)
#   all                           deb puis msi
#   shell                         terminal dans l'image
#   versions                      versions des outils
set -euo pipefail
# L'utilisateur du conteneur (--user uid:gid) n'a pas de dossier personnel : on lui en donne un (caches npm)
export HOME=${HOME:-/tmp/home}; [ -w "$HOME" ] 2>/dev/null || export HOME=/tmp/home
mkdir -p "$HOME"
cd /src
[ -f VERSION ] && [ -d packaging ] || { echo "Monte le projet dans /src :  docker run --rm -v \"\$PWD:/src\" --user \"\$(id -u):\$(id -g)\" dashboard-build ..." >&2; exit 1; }
cmd=${1:-help}; [ $# -gt 0 ] && shift
case "$cmd" in
  deb) exec ./packaging/build-deb.sh "$@" ;;
  msi) exec ./packaging/windows/build-msi.sh "$@" ;;
  all) ./packaging/build-deb.sh "$@"; exec ./packaging/windows/build-msi.sh --version "$(tr -d "[:space:]" < VERSION)" ;;
  shell) exec bash ;;
  versions) echo "node $(node -v) / npm $(npm -v) / $(wixl --version | sed "s/^/wixl /") / $(python3 -V)" ;;
  *) sed -n '2,8p' "$0" | sed 's/^# \{0,1\}//' ;;
esac

```

<!-- FILE: packaging/windows/README.md sha256=0f7239dc7f027a7d578dbfa3dec1a1da0206a867eb795c58159798f75049f17c -->
````markdown
# MSI Windows du Dashboard

Construit par la CI GitHub (WiX) et **testé sous Windows 11 x64** (installation, premier lancement, mise à jour, désinstallation).

## Environnement de test validé

| Élément | Valeur |
|---|---|
| Système | Windows 11 Professionnel, version **26H2**, build **26300.10251**, français (fr-FR), x64 |
| Image d'origine | `Win11_26H2_Pro_fr-fr_x64.iso` |
| Machine | machine virtuelle (UEFI Secure Boot, TPM 2.0 émulé), 6 vCPU, 8 Go de RAM, disque NVMe virtuel, réseau en mode utilisateur (NAT), carte graphique VGA émulée (pas de GPU : le LLM local tourne sur le processeur) |
| Compte | compte administrateur (ou mot de passe admin : invite UAC, installation par machine) |
| MSI essayés | de 0.2.7 à 0.3.9 (installation, premier lancement, mise à jour, pastilles des MCP, coffre) ; le 0.4.0 (réglage Réseau) est monté pour validation |
| Non couvert | Windows 10, autres versions de Windows 11, accélération Vulkan sous Windows, proxy d'entreprise réel |


## Construire depuis Linux (Docker, rien à installer sur la machine)

```bash
docker build -t dashboard-build .          # image de construction (~420 Mo : Node 20, wixl, Python, rsync, dpkg)
docker run --rm -v "$PWD:/src" --user "$(id -u):$(id -g)" dashboard-build msi --bump patch   # → dist-msi/Dashboard-<version>-x64.msi
docker run --rm -v "$PWD:/src" --user "$(id -u):$(id -g)" dashboard-build deb --bump patch   # → dist-deb/ (frontend/node_modules déjà installé)
```

Le MSI est construit par **wixl** (msitools) car WiX v4 refuse de tourner sous Linux (testé : il échoue sans message). Le conteneur télécharge
les dépendances du front et le binaire **Electron pour Windows** dans un dossier temporaire (`frontend/node_modules` Linux n'est jamais touché).
`dashboard.wixl.wxs` (schéma WiX v3 reconnu par wixl) remplace `dashboard.wxs` : même installation par utilisateur et mêmes raccourcis, mais
**sans nettoyage des venv à la désinstallation** (limite de wixl) et sans validation ICE. C'est un paquet MSI 64 bits qui installe l'application x64
(sans conséquence : tout va dans `%LOCALAPPDATA%`).

## Construire sous Windows (WiX v4, dossier du projet)

```powershell
winget install OpenJS.NodeJS.LTS Microsoft.DotNet.SDK.8
dotnet tool install --global wix
wix extension add --global WixToolset.Util.wixext
wix extension add --global WixToolset.UI.wixext
.\packaging\windows\build-msi.ps1 -Bump patch      # → dist-msi\Dashboard-<version>-x64.msi
```

Options : `-Version X.Y.Z`, `-NoBuild` (réutilise `frontend\dist`). Avant : `cd frontend; npm ci` **sous Windows**
(il faut `electron.exe` et le binaire `node-pty` Windows ; ne copie pas un `node_modules` venant de Linux).

## Ce que fait l'installation

- **Par machine** (UAC) : `%LOCALAPPDATA%\Programs\Dashboard` par défaut (comme avant), dossier au choix (autre lecteur possible) ; l'application y écrit ses données.
- Raccourcis **Menu Démarrer** et **Bureau** (icône `dashboard.ico`) → `dashboard.cmd`.
- **Python embarqué** : le MSI livre Python 3.12.8 (embeddable python.org, SHA-256 vérifié, `python312._pth` retiré) + pip dans
  `python\` ; les venv (`gateway\.venv`, `mcp-one4all\Add-on-Mcp-Rag\.venv`) sont fabriqués APRÈS l'installation par `first-run.ps1` (copie du runtime dans `.venv\Scripts`, marqueur `.embedded`).
  Aucun Python système requis. Le module `venv` n'existe pas dans l'embeddable : un « venv propre » d'un MCP ajouté clone ce Python (`_clone_embedded`).
- **Premier lancement** (`first-run.ps1`, console visible) : installe les dépendances dans les 2 environnements avec ce Python
  (llama-cpp-python en roue CPU précompilée ; connexion Internet requise), télécharge le modèle 1.5B, pose `.setup-done`.
- **Désinstallation** : supprime tout le dossier d'installation (application, venv, `gateway\data` : tuiles, coffre, comptes ; modèles) via `uninstall-clean.cmd`. Une **mise à jour** ne touche pas aux données.
- Mise à jour : installer un MSI de version supérieure (`MajorUpgrade`).

## Contenu et garde-fous

Identique au `.deb` : jamais `gateway\data`, modèles, venv, configs MCP réelles, skills générés, MCP ajoutés par l'utilisateur
(`build-msi.ps1` échoue si l'un d'eux se retrouve dans le dossier préparé). Pas de SmartScreen « éditeur vérifié » sans signature :
signer le MSI avec `signtool` si besoin.

## Fichiers

`build-msi.ps1` (préparation + `wix build`), `dashboard.wxs` (définition WiX v4), `dashboard.cmd` (lanceur), `first-run.ps1`
(installation des dépendances), `installer-dialog.bmp` / `installer-banner.bmp` (images de l'assistant, tirées de la capture du thème Braise), `dashboard.ico` (générée depuis `packaging/debian/dashboard.svg`).

````

<!-- FILE: packaging/windows/build-msi.ps1 sha256=b280d834606d0d229a76ba65ed6729b86e65a23f5d9c667e324b9b748ba63757 -->
```powershell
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

```

<!-- FILE: packaging/windows/build-msi.sh sha256=f2d8f29434c9ae9f206d8ace042393cbce55aebf585c8f21aff26c47d1e9763f -->
```bash
#!/usr/bin/env bash
# Construit le MSI Windows DEPUIS LINUX (ou dans le conteneur dashboard-build : voir le Dockerfile a la racine) :
# dist-msi/Dashboard-<version>-x64.msi. Equivalent de build-msi.ps1 (qui, lui, se lance sous Windows).
#
#   ./packaging/windows/build-msi.sh                    version = fichier VERSION
#   ./packaging/windows/build-msi.sh --bump patch       incremente (patch | minor | major), ecrit VERSION, puis construit
#   ./packaging/windows/build-msi.sh --version 1.2.3    fixe la version (ecrite dans VERSION)
#
# Necessite : node + npm, rsync, wixl + wixl-heat (paquets Debian « wixl » : msitools ; WiX v4 ne tourne pas sous Linux). Telecharge (npm ci) les dependances du front et le
# binaire Electron POUR WINDOWS dans un dossier temporaire : frontend/node_modules (Linux) n'est jamais modifie.
set -euo pipefail
cd "$(dirname "$0")/../.."
ROOT=$PWD
die() { echo "ECHEC : $*" >&2; exit 1; }
for t in node npm rsync wixl wixl-heat; do command -v "$t" >/dev/null || die "$t introuvable (utilise l'image Docker : voir le Dockerfile)"; done

BUMP=""; SETV=""
while [ $# -gt 0 ]; do
  case "$1" in
    --bump) BUMP=${2:-}; shift ;;
    --version) SETV=${2:-}; shift ;;
    -h|--help) sed -n '2,10p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) die "option inconnue : $1" ;;
  esac
  shift
done
VERSION=$(tr -d '[:space:]' < VERSION 2>/dev/null || echo 0.1.0)
[ -z "$SETV" ] || VERSION=$SETV
if [ -n "$BUMP" ]; then
  IFS=. read -r MA MI PA <<<"$VERSION"
  case "$BUMP" in major) MA=$((MA+1)); MI=0; PA=0 ;; minor) MI=$((MI+1)); PA=0 ;; patch) PA=$((PA+1)) ;; *) die "--bump : patch | minor | major" ;; esac
  VERSION="$MA.$MI.$PA"
fi
[[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || die "version invalide : $VERSION (attendu X.Y.Z)"
echo "$VERSION" > VERSION
echo "[msi] version $VERSION (x64)"

WORK=$(mktemp -d); trap 'rm -rf "$WORK"' EXIT
STAGE=$WORK/stage; FRONT=$WORK/frontend
mkdir -p "$STAGE"

# --- front : copie hors du depot, dependances + Electron Windows, build vite
echo "[msi] dependances du front et Electron pour Windows (telechargement)"
rsync -a --exclude node_modules --exclude dist frontend/ "$FRONT/"
(
  cd "$FRONT"
  npm ci --ignore-scripts --no-audit --no-fund --silent
  npm_config_platform=win32 npm_config_arch=x64 node node_modules/electron/install.js
  [ -f node_modules/electron/dist/electron.exe ] || die "electron.exe absent apres telechargement"
  echo "[msi] build du front"
  npm run build --silent
)
[ -f "$FRONT/dist/index.html" ] || die "build du front en echec"
[ -d "$FRONT/node_modules/node-pty/prebuilds/win32-x64" ] || die "node-pty : prebuilds/win32-x64 absent (version de node-pty sans binaire Windows)"

# --- copie du code (memes exclusions que le .deb)
echo "[msi] copie du code"
rsync -a --exclude '.venv/' --exclude '__pycache__/' --exclude '*.pyc' --exclude 'data/' --exclude 'models/' --exclude '*.gguf' --exclude '.gw.*' gateway/ "$STAGE/gateway/"
find "$STAGE/gateway/skills" -mindepth 2 -maxdepth 2 -name .generated -printf '%h\n' 2>/dev/null | while read -r d; do rm -rf "$d"; done
rsync -a --exclude '.venv/' --exclude '__pycache__/' --exclude '*.pyc' --exclude 'python_embed/' --exclude '.git/' --exclude 'node_modules/' \
  --exclude '**/config/*.json' --exclude '*.example.json' --exclude '*.json.example' --exclude '.env*' --exclude 'config.json' \
  --exclude 'ssh-config*' --exclude 'known_hosts' --exclude '.onboarding_status.json' --exclude '.tools_snapshot/' --exclude 'usage.log.jsonl' --exclude 'exposure_grants.json' --exclude 'exposure.json.bak' --exclude 'exposure.json.paused' --exclude 'logs/' --exclude 'cache/' \
  --exclude '.idea/' --exclude '.vscode/' --exclude 'python_prg/' --exclude 'config/prompts/' --exclude 'docs/' --exclude 'test/' --exclude 'tests/' --exclude 'setup_os/' \
  --exclude 'FIX_*.md' --exclude 'PLAN_*.md' --exclude '*REFACTORING*.md' --exclude 'COMPARAISON*.md' --exclude 'PURGE*.md' --exclude '.~lock.*' --exclude '*.odt' --exclude '*.docx' \
  mcp-one4all/ "$STAGE/mcp-one4all/"
find "$STAGE/mcp-one4all/Add-on-Mcp-Rag" -mindepth 2 -maxdepth 2 -name .dashboard-added.json -printf '%h\n' 2>/dev/null | while read -r d; do rm -rf "$d"; done
for d in mcp-outlook/config mcp-ssh/config mcp-serveur-jira-confluence/config; do mkdir -p "$STAGE/mcp-one4all/Add-on-Mcp-Rag/$d"; done

mkdir -p "$STAGE/frontend/node_modules"
cp LICENSE.md "$STAGE/LICENSE.md"
cp -a frontend/electron "$STAGE/frontend/"
cp -a "$FRONT/dist" "$STAGE/frontend/"
cp frontend/package.json "$STAGE/frontend/"
cp -a "$FRONT/node_modules/electron" "$FRONT/node_modules/fflate" "$STAGE/frontend/node_modules/"
rsync -a --exclude 'prebuilds/darwin-*' --exclude 'prebuilds/linux-*' --exclude 'prebuilds/win32-arm64' --exclude 'deps/' --exclude 'src/' --exclude 'build/' \
  "$FRONT/node_modules/node-pty/" "$STAGE/frontend/node_modules/node-pty/"
# --- Python embarque (python.org, version epinglee + SHA-256) + pip, livre dans python\ ; les « venv » (copies de ce runtime) sont crees apres installation.
# Les dependances (requirements) sont installees au premier lancement par first-run.ps1, avec CE Python : les marqueurs d'environnement
# (pywin32, colorama...) y sont evalues pour Windows, ce qu'un pip lance sous Linux ne ferait pas.
PY_VERSION=3.12.8
PY_SHA256=8d3f33be9eb810f23c102f08475af2854e50484b8e4e06275e937be61ce3d2fb
echo "[msi] Python $PY_VERSION embarque"
curl -fsSL --retry 3 -o "$WORK/python-embed.zip" "https://www.python.org/ftp/python/$PY_VERSION/python-$PY_VERSION-embed-amd64.zip"
echo "$PY_SHA256  $WORK/python-embed.zip" | sha256sum -c --quiet - || die "somme SHA-256 du Python embarque differente (fichier altere ou version changee)"
mkdir -p "$WORK/pyemb" "$WORK/pipwhl"
unzip -q "$WORK/python-embed.zip" -d "$WORK/pyemb"
rm -f "$WORK"/pyemb/python*._pth   # sans ._pth : mode normal (dossier du script, PYTHONPATH et Lib/site-packages pris en compte)
python3 -m venv "$WORK/tool" && "$WORK/tool/bin/pip" download --disable-pip-version-check -q --no-deps --only-binary=:all: -d "$WORK/pipwhl" pip
mkdir -p "$WORK/pyemb/Lib/site-packages"; unzip -q -o "$WORK"/pipwhl/pip-*.whl -d "$WORK/pyemb/Lib/site-packages"
# Le MSI livre UNE copie du runtime (python\) ; les venv sont fabriques apres l'installation par first-run.ps1.
mkdir -p "$STAGE/python"; cp -a "$WORK/pyemb/." "$STAGE/python/"
echo "$VERSION" > "$STAGE/VERSION"
cp README.md "$STAGE/" 2>/dev/null || true
cp packaging/windows/dashboard.cmd packaging/windows/first-run.ps1 packaging/windows/uninstall-clean.cmd "$STAGE/"

# --- garde-fous : aucune donnee personnelle ni fichier sensible dans le paquet
if grep -rIli "canteau" "$STAGE" --exclude-dir=node_modules --exclude=LICENSE.md --exclude=".~lock.*" >/dev/null 2>&1; then die "donnees personnelles dans le paquet : $(grep -rIli canteau "$STAGE" --exclude-dir=node_modules --exclude=LICENSE.md --exclude=".~lock.*" | head -3 | tr '\n' ' ')"; fi
[ -z "$(find "$STAGE" -name .dashboard-added.json -print -quit)" ] || die "MCP ajoute par l'utilisateur dans le paquet"
BAD=$(find "$STAGE" \( -path '*/gateway/data' -o -name 'vault.enc' -o -name 'mail_accounts.json' -o -name 'llm.json' -o -name '.env' -o -name '*.gguf' -o -name 'ssh-config*' -o -name known_hosts -o -name '*.example.json' \
  -o \( -path '*/config/*.json' ! -name '*.example.json' \) \) -print)
[ -z "$BAD" ] || die "fichiers sensibles dans le paquet :\n$BAD"
# scripts Windows : fins de ligne CRLF pour le .cmd
sed -i 's/\r$//; s/$/\r/' "$STAGE/dashboard.cmd"

# --- MSI : wixl (msitools). Chemins RELATIFS obligatoires : on travaille depuis le dossier temporaire.
OUT=$ROOT/dist-msi; mkdir -p "$OUT"
MSI=$OUT/Dashboard-$VERSION-x64.msi
cp packaging/windows/dashboard.wixl.wxs packaging/windows/dashboard.ico "$WORK/"
echo "[msi] assemblage wixl"
(
  cd "$WORK"
  find stage -type f | sort | wixl-heat -p stage/ --directory-ref INSTALLFOLDER --component-group AppFiles --var var.StageDir > AppFiles.wxs
  wixl -a x64 -D "Version=$VERSION" -D StageDir=stage -D IconFile=dashboard.ico -o "$MSI" dashboard.wixl.wxs AppFiles.wxs
)
[ -s "$MSI" ] || die "wixl n'a pas produit de MSI"
echo "[msi] OK : $MSI ($(du -h "$MSI" | cut -f1))"

```

<!-- FILE: packaging/windows/dashboard.cmd sha256=0145c94bf7694fe9abb060dee9974e4dbcfe59dda3d7325fc20a4a3e83c468eb -->
```bat
@echo off
REM Lanceur du Dashboard installe par le MSI (raccourcis Menu Demarrer et Bureau).
REM 1) premier lancement / mise a jour : first-run.ps1 cree les environnements Python et telecharge le modele LLM ;
REM 2) demarre Electron. Les donnees (tuiles, coffre, reglages) restent dans le dossier d'installation (par utilisateur).
setlocal
set "DIR=%~dp0"
set "DIR=%DIR:~0,-1%"
if /i "%~1"=="--version" ( for /f "usebackq delims=" %%v in ("%DIR%\VERSION") do ( echo dashboard %%v & exit /b 0 ) )
powershell -NoProfile -ExecutionPolicy Bypass -File "%DIR%\first-run.ps1" -Dir "%DIR%"
if errorlevel 1 ( echo. & echo [dashboard] Installation incomplete. Corrige le probleme ci-dessus puis relance. & pause & exit /b 1 )
start "" "%DIR%\frontend\node_modules\electron\dist\electron.exe" "%DIR%\frontend" %*
exit 0

```

<!-- FILE: packaging/windows/dashboard.wixl.wxs sha256=e60f2a4757909297ef379a143f127f44ae7fd7900c1d6bf5cabb3c7ec4dc682c -->
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!--
  Variante du MSI pour la construction SOUS LINUX avec wixl (msitools), car WiX v4 ne tourne que sous Windows.
  Meme installation que dashboard.wxs (par utilisateur, %LOCALAPPDATA%\Programs\Dashboard, raccourcis Menu Demarrer + Bureau
  vers dashboard.cmd), schema WiX v3 reconnu par wixl. Les fichiers viennent de AppFiles.wxs, genere par wixl-heat
  (build-msi.sh). Limite connue de wixl : pas de nettoyage des venv a la desinstallation (le WiX v4 de dashboard.wxs le fait). Parametres : -D Version=X.Y.Z  -D IconFile=<dashboard.ico>
-->
<Wix xmlns="http://schemas.microsoft.com/wix/2006/wi">
  <Product Id="*" Name="Dashboard" Manufacturer="Canteau Cyril" Version="$(var.Version)" Language="1036" Codepage="1252"
           UpgradeCode="aa11bc25-97c7-4883-9670-7b30bfb760a4">
    <Package InstallerVersion="500" Compressed="yes" InstallScope="perUser"
             Description="Dashboard - tableau de bord modulaire (skills, MCP, LLM local)" />
    <MajorUpgrade DowngradeErrorMessage="Une version plus recente du Dashboard est deja installee." />
    <Media Id="1" Cabinet="dashboard.cab" EmbedCab="yes" />
    <Icon Id="AppIcon" SourceFile="$(var.IconFile)" />
    <Property Id="ARPPRODUCTICON" Value="AppIcon" />
    <Property Id="ARPNOMODIFY" Value="1" />

    <Directory Id="TARGETDIR" Name="SourceDir">
      <Directory Id="LocalAppDataFolder">
        <Directory Id="ProgramsFolder" Name="Programs">
          <Directory Id="INSTALLFOLDER" Name="Dashboard" />
        </Directory>
      </Directory>
      <Directory Id="ProgramMenuFolder">
        <Directory Id="AppMenuFolder" Name="Dashboard" />
      </Directory>
      <Directory Id="DesktopFolder" Name="Desktop" />
    </Directory>

    <DirectoryRef Id="AppMenuFolder">
      <Component Id="MenuShortcut" Guid="6f1b2d58-3a0c-4e57-9b8a-2c1d7e4f9a10">
        <Shortcut Id="MenuShortcutLnk" Name="Dashboard" Description="Tableau de bord modulaire (skills, MCP, LLM local)"
                  Target="[INSTALLFOLDER]dashboard.cmd" WorkingDirectory="INSTALLFOLDER" Icon="AppIcon" />
        <RemoveFolder Id="RmAppMenu" On="uninstall" />
        <RegistryValue Root="HKCU" Key="Software\Dashboard" Name="MenuShortcut" Type="integer" Value="1" KeyPath="yes" />
      </Component>
    </DirectoryRef>
    <DirectoryRef Id="DesktopFolder">
      <Component Id="DesktopShortcut" Guid="0d3c9e71-5b24-4a86-8f3e-71a2b6c8d940">
        <Shortcut Id="DesktopShortcutLnk" Name="Dashboard" Description="Tableau de bord modulaire (skills, MCP, LLM local)"
                  Target="[INSTALLFOLDER]dashboard.cmd" WorkingDirectory="INSTALLFOLDER" Icon="AppIcon" />
        <RegistryValue Root="HKCU" Key="Software\Dashboard" Name="DesktopShortcut" Type="integer" Value="1" KeyPath="yes" />
      </Component>
    </DirectoryRef>

    <Feature Id="Main" Title="Dashboard" Level="1">
      <ComponentGroupRef Id="AppFiles" />
      <ComponentRef Id="MenuShortcut" />
      <ComponentRef Id="DesktopShortcut" />
    </Feature>
  </Product>
</Wix>

```

<!-- FILE: packaging/windows/dashboard.wxs sha256=6ee661117ac827dc2e03bf4696680756b10d56be1d1320dc83c7983d7ea01f78 -->
```xml
<?xml version="1.0" encoding="UTF-8"?>
<!--
  MSI du Dashboard (WiX Toolset v4+). Construit par packaging/windows/build-msi.ps1, qui fournit :
    -d Version=X.Y.Z   -d StageDir=<dossier de l'application preparee>   -d IconFile=<dashboard.ico>   -d LicenseRtf=<licence.rtf>   -d ImgDir=<dossier des installer-*.bmp>
  Installation PAR MACHINE (invite UAC) dans un dossier modifiable par l'utilisateur (%LOCALAPPDATA%\Programs\Dashboard par defaut, comme avant) : l'application ecrit ses donnees (tuiles, coffre,
  reglages, modeles) dans son propre dossier, il doit donc etre modifiable sans droits administrateur.
  Les environnements Python et le modele LLM sont crees au premier lancement par first-run.ps1 (voir dashboard.cmd).
-->
<Wix xmlns="http://wixtoolset.org/schemas/v4/wxs" xmlns:util="http://wixtoolset.org/schemas/v4/wxs/util" xmlns:ui="http://wixtoolset.org/schemas/v4/wxs/ui">
  <Package Name="Dashboard" Manufacturer="Canteau Cyril" Version="$(Version)" UpgradeCode="aa11bc25-97c7-4883-9670-7b30bfb760a4"
           Scope="perMachine" Language="1036" Codepage="1252" InstallerVersion="500">
    <SummaryInformation Description="Dashboard - tableau de bord modulaire (skills, MCP, LLM local)" />
    <MajorUpgrade DowngradeErrorMessage="Une version plus recente du Dashboard est deja installee." />
    <MediaTemplate EmbedCab="yes" CompressionLevel="high" />
    <Icon Id="AppIcon" SourceFile="$(IconFile)" />
    <Property Id="ARPPRODUCTICON" Value="AppIcon" />

    <!-- Dossier d'installation CHOISI par l'utilisateur (assistant WixUI_InstallDir, ex. D:\Dashboard) ; en silencieux : msiexec /i ... INSTALLFOLDER=D:\Dashboard.
         Par defaut %LOCALAPPDATA%\Programs\Dashboard comme avant (PAR MACHINE : un MSI par utilisateur ne peut pas creer le dossier Config.Msi a la racine d'un autre lecteur, erreur 5). Tout (donnees, venv, modeles, caches pip/temp) vit dans ce dossier : rien d'autre dans le profil que les raccourcis et 3 cles HKLM. -->
    <StandardDirectory Id="LocalAppDataFolder">
      <Directory Id="ProgramsFolder" Name="Programs">
        <Directory Id="INSTALLFOLDER" Name="Dashboard" />
      </Directory>
    </StandardDirectory>
    <ui:WixUI Id="WixUI_InstallDir" InstallDirectory="INSTALLFOLDER" />
    <!-- Mise a jour (dossier deja memorise) : l'ecran « Dossier de destination » est saute (licence -> pret a installer) ; premiere installation : il est propose -->
    <Property Id="INSTALLDIRSAVED"><RegistrySearch Id="RsInstallDirSaved" Root="HKLM" Key="Software\Dashboard" Name="InstallDir" Type="raw" /></Property>
    <!-- Texte de la barre d'etat : la preparation est coupee en 4 actions (Etape N/4, -Phase N de first-run.ps1) ; la barre ne bouge pas pendant chacune, mais le texte indique l'etape (textes courts : une ligne trop longue est tronquee par « ... ») et texte de l'ecran final -->
    <Property Id="WIXUI_EXITDIALOGOPTIONALTEXT" Value="Le modele de langage (LLM local, environ 1,1 Go) a ete telecharge pendant l'installation. / The local language model (LLM, about 1.1 GB) was downloaded during setup." />
    <UI>
      <ProgressText Action="FirstRun1" Message="Etape 1/4 : Python / Step 1/4: Python" />
      <ProgressText Action="FirstRun2" Message="Etape 2/4 : Gateway / Step 2/4: Gateway" />
      <ProgressText Action="FirstRun3" Message="Etape 3/4 : MCP / Step 3/4: MCP" />
      <ProgressText Action="FirstRun4" Message="Etape 4/4 : modele LLM 1,1 Go / Step 4/4: LLM model 1.1 GB" />
      <Publish Dialog="LicenseAgreementDlg" Control="Next" Event="NewDialog" Value="VerifyReadyDlg" Order="5" Condition="LicenseAccepted = &quot;1&quot; AND INSTALLDIRSAVED" />
      <Publish Dialog="VerifyReadyDlg" Control="Back" Event="NewDialog" Value="LicenseAgreementDlg" Order="5" Condition="NOT Installed AND INSTALLDIRSAVED" />
    </UI>
    <WixVariable Id="WixUILicenseRtf" Value="$(LicenseRtf)" />
    <WixVariable Id="WixUIDialogBmp" Value="$(var.ImgDir)\installer-dialog.bmp" />
    <WixVariable Id="WixUIBannerBmp" Value="$(var.ImgDir)\installer-banner.bmp" />
    <StandardDirectory Id="ProgramMenuFolder">
      <Directory Id="AppMenuFolder" Name="Dashboard" />
    </StandardDirectory>

    <!-- Chemins des environnements Python, relus a la desinstallation pour les supprimer (le reste du dossier est efface par uninstall-clean.cmd) -->
    <!-- Dossier choisi a l'installation precedente : relu ici, donc une mise a jour reste sur le meme lecteur (sans cela elle reviendrait au dossier par defaut) -->
    <Property Id="INSTALLFOLDER"><RegistrySearch Id="RsInstallDir" Root="HKLM" Key="Software\Dashboard" Name="InstallDir" Type="directory" /></Property>
    <Property Id="GWVENV"><RegistrySearch Id="RsGwVenv" Root="HKLM" Key="Software\Dashboard" Name="GatewayVenv" Type="raw" /></Property>
    <Property Id="MCPVENV"><RegistrySearch Id="RsMcpVenv" Root="HKLM" Key="Software\Dashboard" Name="McpVenv" Type="raw" /></Property>

    <ComponentGroup Id="AppFiles" Directory="INSTALLFOLDER">
      <Files Include="$(StageDir)\**" />
    </ComponentGroup>

    <ComponentGroup Id="Integration">
      <Component Id="Shortcuts" Directory="AppMenuFolder" Guid="*">
        <Shortcut Id="MenuShortcut" Name="Dashboard" Description="Tableau de bord modulaire (skills, MCP, LLM local)"
                  Target="[INSTALLFOLDER]frontend\node_modules\electron\dist\electron.exe" Arguments="&quot;[INSTALLFOLDER]frontend&quot;" WorkingDirectory="INSTALLFOLDER" Icon="AppIcon" />
        <Shortcut Id="RepairShortcut" Name="Dashboard (reparer l'installation)" Description="Relance la preparation (Python, dependances, modele LLM) dans une console"
                  Target="[INSTALLFOLDER]dashboard.cmd" WorkingDirectory="INSTALLFOLDER" Icon="AppIcon" />
        <Shortcut Id="DesktopShortcut" Directory="DesktopFolder" Name="Dashboard" Description="Tableau de bord modulaire (skills, MCP, LLM local)"
                  Target="[INSTALLFOLDER]frontend\node_modules\electron\dist\electron.exe" Arguments="&quot;[INSTALLFOLDER]frontend&quot;" WorkingDirectory="INSTALLFOLDER" Icon="AppIcon" />
        <RemoveFolder Id="RmAppMenu" Directory="AppMenuFolder" On="uninstall" />
        <RegistryValue Root="HKLM" Key="Software\Dashboard" Name="Shortcuts" Type="integer" Value="1" KeyPath="yes" />
      </Component>
      <Component Id="Cleanup" Directory="INSTALLFOLDER" Guid="*">
        <RegistryValue Root="HKLM" Key="Software\Dashboard" Name="GatewayVenv" Type="string" Value="[INSTALLFOLDER]gateway\.venv" KeyPath="yes" />
        <RegistryValue Root="HKLM" Key="Software\Dashboard" Name="InstallDir" Type="string" Value="[INSTALLFOLDER]" />
        <RegistryValue Root="HKLM" Key="Software\Dashboard" Name="McpVenv" Type="string" Value="[INSTALLFOLDER]mcp-one4all\Add-on-Mcp-Rag\.venv" />
      </Component>
    </ComponentGroup>

    <!-- Desinstallation (et seulement elle, pas une mise a jour) : efface tout le dossier, donnees et modele compris -->
    <!-- Installation, mise a jour ou desinstallation : ferme obligatoirement le Dashboard (Electron, Gateway, MCP) avant de toucher aux fichiers -->
    <!-- ATTENTION : Value d'un SetProperty est un texte formate MSI : tout [crochet] est une propriete (donc pas de [void] PowerShell : la commande serait vidée) -->
    <!-- WixQuietExec exige une ligne de commande qui COMMENCE par le nom de l'application entre guillemets (sinon erreur 0x80070057, action en 1603 ignoree) : chemin complet de powershell.exe. WixQuietExec (extension WiX Util) : lance la commande sans aucune fenetre de console. CloseApp ferme le Dashboard avant toute modification :
         fermeture propre de la fenetre d'Electron d'abord (6 s, elle disparait et Electron arrete la Gateway), puis arret force de la Gateway et les MCP lances depuis le dossier d'installation -->
    <!-- Fermeture native WiX : message de fermeture a la fenetre d'Electron, puis arret force s'il reste ouvert -->
    <util:CloseApplication Id="CloseElectron" Target="electron.exe" CloseMessage="yes" RebootPrompt="no" TerminateProcess="1" Timeout="8" />
    <SetProperty Id="WixQuietExecCmdLine" Action="SetCloseApp" Before="CloseApp" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -NonInteractive -Command &quot;Start-Transcript -Path ($env:TEMP + '\dashboard-closeapp.log') -Force | Out-Null; $p = @(Get-CimInstance Win32_Process | Where-Object { $_.ExecutablePath -like '[INSTALLFOLDER]*' }); Write-Output ('dossier=[INSTALLFOLDER] processus=' + $p.Count + ' : ' + (($p | ForEach-Object { $_.Name + '#' + $_.ProcessId }) -join ', ')); $p | Where-Object { $_.Name -eq 'electron.exe' } | ForEach-Object { $g = Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue; if ($g -and $g.MainWindowHandle -ne 0) { $null = $g.CloseMainWindow(); $null = $g.WaitForExit(6000) } }; $p | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }; Start-Sleep -Seconds 2; Stop-Transcript | Out-Null&quot;" />
    <CustomAction Id="CloseApp" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="immediate" Return="ignore" />
    <!-- Start-Process detache le nettoyage (ShellExecute, sans heritage des tubes de QuietExec) : sinon l'action attendrait la fin de la suppression du dossier -->
    <SetProperty Id="WixQuietExecCmdLine" Action="SetCleanAll" Before="CleanAll" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -NonInteractive -Command &quot;Start-Process -FilePath cmd.exe -ArgumentList '/c','&quot;&quot;[INSTALLFOLDER]uninstall-clean.cmd&quot;&quot;' -WindowStyle Hidden&quot;" />
    <CustomAction Id="CleanAll" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="immediate" Return="ignore" />
    <!-- Preparation PENDANT l'installation (environnements Python, dependances, modele LLM) : aucune console au lancement, le raccourci demarre Electron directement.
         Action differee (apres la copie des fichiers, sous le compte de l'utilisateur) : PowerShell direct (une console `cmd /c start` lancee depuis le service Windows Installer echoue : code 1603 immediat, session 0 sans bureau), sans fenetre, l'installation attend sa fin ; avancement et erreurs dans first-run.log.
         Return="ignore" : sans Internet l'installation aboutit quand meme, le raccourci « reparer l'installation » (dashboard.cmd) reprend la preparation.
         [INSTALLFOLDER]. : le point evite que la barre oblique inverse finale echappe le guillemet de fin. -->
    <SetProperty Id="FirstRun1" Action="SetFirstRun1" Before="FirstRun1" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -ExecutionPolicy Bypass -File &quot;[INSTALLFOLDER]first-run.ps1&quot; -Dir &quot;[INSTALLFOLDER].&quot; -Silent -Phase 1" />
    <CustomAction Id="FirstRun1" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="deferred" Impersonate="yes" Return="ignore" />
    <SetProperty Id="FirstRun2" Action="SetFirstRun2" Before="FirstRun2" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -ExecutionPolicy Bypass -File &quot;[INSTALLFOLDER]first-run.ps1&quot; -Dir &quot;[INSTALLFOLDER].&quot; -Silent -Phase 2" />
    <CustomAction Id="FirstRun2" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="deferred" Impersonate="yes" Return="ignore" />
    <SetProperty Id="FirstRun3" Action="SetFirstRun3" Before="FirstRun3" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -ExecutionPolicy Bypass -File &quot;[INSTALLFOLDER]first-run.ps1&quot; -Dir &quot;[INSTALLFOLDER].&quot; -Silent -Phase 3" />
    <CustomAction Id="FirstRun3" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="deferred" Impersonate="yes" Return="ignore" />
    <SetProperty Id="FirstRun4" Action="SetFirstRun4" Before="FirstRun4" Sequence="execute" Value="&quot;[System64Folder]WindowsPowerShell\v1.0\powershell.exe&quot; -NoProfile -ExecutionPolicy Bypass -File &quot;[INSTALLFOLDER]first-run.ps1&quot; -Dir &quot;[INSTALLFOLDER].&quot; -Silent -Phase 4" />
    <CustomAction Id="FirstRun4" DllEntry="WixQuietExec" BinaryRef="Wix4UtilCA_$(sys.BUILDARCHSHORT)" Execute="deferred" Impersonate="yes" Return="ignore" />
    <InstallExecuteSequence>
      <Custom Action="FirstRun1" After="InstallFiles" Condition="NOT REMOVE" />
      <Custom Action="FirstRun2" After="FirstRun1" Condition="NOT REMOVE" />
      <Custom Action="FirstRun3" After="FirstRun2" Condition="NOT REMOVE" />
      <Custom Action="FirstRun4" After="FirstRun3" Condition="NOT REMOVE" />
      <Custom Action="CloseApp" Before="InstallValidate" Condition="NOT (REMOVE=&quot;ALL&quot; AND UPGRADINGPRODUCTCODE)" />
      <Custom Action="CleanAll" After="InstallInitialize" Condition="REMOVE=&quot;ALL&quot; AND NOT UPGRADINGPRODUCTCODE" />
    </InstallExecuteSequence>

    <Feature Id="Main" Title="Dashboard" Level="1">
      <ComponentGroupRef Id="AppFiles" />
      <ComponentGroupRef Id="Integration" />
    </Feature>
  </Package>
</Wix>

```

<!-- FILE: packaging/windows/first-run.ps1 sha256=773d53d6a0159bce4ce0599c9ef65df2bb5bd3d194f9e46515c18c9f9441ff87 -->
```powershell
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

```

<!-- FILE: packaging/windows/uninstall-clean.cmd sha256=52d76c61a8c56e273e1d7da0d566a5eef4e45a6ba787e8a884cc8996654653a9 -->
```bat
@echo off
REM Appele par le MSI a la DESINSTALLATION (pas lors d'une mise a jour) : supprime tout ce qui reste dans le dossier
REM d'installation (donnees, coffre, modele LLM, environnements Python, journaux). Il se recopie dans %TEMP% et attend la fin
REM de la desinstallation avant de supprimer le dossier (un script ne peut pas effacer le dossier dans lequel il se trouve).
setlocal
if "%~1"=="--run" goto run
set "COPY=%TEMP%\dashboard-clean-%RANDOM%.cmd"
copy /y "%~f0" "%COPY%" >nul
start "" /b cmd /c ""%COPY%" --run "%~dp0""
exit /b 0

:run
set "TARGET=%~2"
REM garde-fou : uniquement le dossier d'installation par utilisateur
if /i not "%TARGET:~-20%"=="\Programs\Dashboard\" goto end
ping -n 9 127.0.0.1 >nul
rd /s /q "%TARGET%" >nul 2>&1
if exist "%TARGET%" ( ping -n 6 127.0.0.1 >nul & rd /s /q "%TARGET%" >nul 2>&1 )
:end
(goto) 2>nul & del "%~f0"

```
