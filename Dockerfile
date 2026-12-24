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
