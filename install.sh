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
