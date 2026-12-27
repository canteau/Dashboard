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
