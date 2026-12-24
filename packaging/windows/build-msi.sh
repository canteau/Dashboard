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
