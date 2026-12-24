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
