#!/usr/bin/env bash
# Non-régression complète (Linux) : ./test.sh
# Tourne sur une COPIE temporaire (vos données ne sont jamais lues ni modifiées) et sans accès à Internet.
set -uo pipefail
SRC="$(cd "$(dirname "$0")" && pwd)"
if [ -z "${DASH_TEST_ISOLATED:-}" ]; then
  if unshare -rn true 2>/dev/null; then
    exec env DASH_TEST_ISOLATED=1 unshare -rn sh -c 'ip link set lo up; exec bash "$0"' "$SRC/test.sh"
  fi
  echo "Isolement réseau impossible (unshare) : arrêt, pour ne contacter aucun vrai service." >&2; exit 2
fi
T="$(mktemp -d)"; trap 'rm -rf "$T"' EXIT
rsync -a --exclude .git --exclude node_modules --exclude .venv --exclude data --exclude models --exclude 'dist-*' --exclude dist --include '*.example.json' --exclude '**/config/*.json' --exclude '/mcp-one4all/Add-on-Mcp-Rag/*/config.json' --exclude __pycache__ "$SRC/" "$T/p/"
ADD=mcp-one4all/Add-on-Mcp-Rag
ln -s "$SRC/gateway/.venv" "$T/p/gateway/.venv"; ln -s "$SRC/$ADD/.venv" "$T/p/$ADD/.venv"; ln -s "$SRC/frontend/node_modules" "$T/p/frontend/node_modules"
mkdir -p "$T/home" "$T/run"; export PYTHONPATH="$T/p/$ADD/mcp-serveur-jira-confluence/python_prg" HOME="$T/home" XDG_RUNTIME_DIR="$T/run" PYTHONDONTWRITEBYTECODE=1
P="$T/p/gateway/.venv/bin/python"; M="$T/p/$ADD/.venv/bin/python"
RESULTS=(); FAIL=0
step() { # nom, dossier, commande
  local name="$1" dir="$2"; shift 2
  if (cd "$T/p/$dir" && timeout 600 "$@") >"$T/step.log" 2>&1; then RESULTS+=("OK     $name")
  else RESULTS+=("ECHEC  $name"); FAIL=1; echo "----- $name -----"; grep -E "ECHEC|FAIL|Error|✗|assert" "$T/step.log" | head -20; tail -5 "$T/step.log"; fi
  echo "${RESULTS[-1]}"
}
step "Gateway : tests unitaires"            gateway  "$P" -m unittest discover -s tests
step "Interface : tests de logique"         frontend node --test tests/
for f in mcp-one4all/gateway/test_{child_sleep,exposure_gate,injection_guard}.py \
         $ADD/mcp-gitlab/tests/test_{bootstrap,server}.py $ADD/mcp-outlook/tests/test_{auth_recovery,calendar}.py \
         $ADD/mcp-serveur-jira-confluence/test/test_{auth_retry,url_parser}.py; do
  [ -f "$T/p/$f" ] && step "MCP : $(basename "$f" .py) ($(basename "$(dirname "$(dirname "$f")")"))" "$(dirname "$f")" env -u DISPLAY "$M" "$(basename "$f")"
done
step "API réelle : routes, coffre, pannes"   gateway  "$P" ../tests/smoke_api.py
step "Agrégateur MCP : outils exposés"       gateway  env -u DISPLAY "$P" -c '
import asyncio, mcp_paths
from mcp import ClientSession
from mcp.client.stdio import stdio_client
async def main():
    async with stdio_client(mcp_paths.one4all_params()) as (r, w):
        async with ClientSession(r, w) as s:
            await s.initialize()
            n = len((await s.list_tools()).tools)
            assert n >= 39, f"{n} outils au lieu de 39 au moins"
asyncio.run(main())'
step "Interface : compilation"              frontend node_modules/.bin/vite build
if [ -n "${DISPLAY:-}" ] || command -v xvfb-run >/dev/null; then
  X=(); [ -n "${DISPLAY:-}" ] || X=(xvfb-run -a)
  step "Interface : parcours des écrans FR/EN" frontend bash -c '
    node scripts/mock-api.cjs & A=$!; node_modules/.bin/vite --config scripts/vite.shot.config.mjs & B=$!
    trap "kill $A $B" EXIT
    for i in $(seq 50); do curl -s -o /dev/null http://localhost:5199/ && break; sleep 0.3; done
    "$@" node_modules/.bin/electron --no-sandbox scripts/smoke.cjs' _ "${X[@]}"
else
  RESULTS+=("IGNORE Interface : parcours des écrans (pas d'affichage)"); echo "${RESULTS[-1]}"
fi
step "Scripts d'installation : syntaxe"      .        bash -c 'for f in launch.sh install.sh packaging/build-deb.sh packaging/debian/{postinst,prerm,postrm}; do bash -n "$f" || exit 1; done'
step "Cohérence du projet"                   .        python3 .claude/skills/verifier-coherence/check.py
echo; echo "===== BILAN ====="; printf '%s\n' "${RESULTS[@]}"
[ $FAIL = 0 ] && echo "Aucune régression détectée par ces tests." || echo "Des tests échouent."
exit $FAIL
