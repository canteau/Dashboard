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
