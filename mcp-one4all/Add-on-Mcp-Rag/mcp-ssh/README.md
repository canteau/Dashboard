# mcp-ssh

MCP SSH en Python (paramiko), compatible Linux et Windows. Il permet a un
client MCP (Claude Code, Claude Desktop, Copilot, VS Code) d'executer des
commandes et de transferer des fichiers sur une machine distante.

Utilisable de deux facons :
- **via le gateway** `mcp-one4all` (outils prefixes `ssh_`) : voir [Avec le gateway](#avec-le-gateway) ;
- **seul**, sans gateway : voir [Utilisation seule](#utilisation-seule-sans-gateway).

## Ce qu'il faut avoir

| Element | Pourquoi | Linux | Windows |
|---|---|---|---|
| Python 3.10+ | executer le serveur | `python3 --version` | `py --version` |
| `tkinter` | popups de saisie/choix | `sudo apt install python3-tk` (Debian/Ubuntu), `sudo dnf install python3-tkinter` (Fedora) | inclus avec Python (cocher "tcl/tk" a l'installation) |
| Affichage graphique | afficher les popups | session de bureau (`DISPLAY`/Wayland) | session utilisateur normale |
| Trousseau systeme (optionnel) | memoriser les mots de passe | service Secret Service (GNOME Keyring, KWallet) | Credential Manager (natif) |
| Acces reseau a la machine cible | connexion SSH | port 22 (ou autre) ouvert | idem |

Sans affichage graphique ou sans `tkinter` : les popups sont indisponibles,
utiliser l'outil `ssh_add_host(ip, port, username)` ou editer
`config/ssh-config.json` a la main. Sans trousseau, le mot de passe reste en
memoire pour la session seulement.

## Utilisation seule (sans gateway)

Depuis le dossier `mcp-ssh/`.

### Linux / macOS (bash)

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
.venv/bin/python server.py          # test : attend du MCP sur stdin/stdout
```

### Windows (PowerShell)

```powershell
py -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python server.py
```

Si PowerShell bloque l'activation d'un venv, ne pas l'activer : appeler
directement `.venv\Scripts\python` comme ci-dessus.

### Windows (cmd)

```bat
py -m venv .venv
.venv\Scripts\pip install -r requirements.txt
.venv\Scripts\python server.py
```

### Declarer le MCP dans un client

Remplacer `<DOSSIER>` par le chemin absolu de `mcp-ssh`.

**Claude Code**

```bash
# Linux / macOS
claude mcp add ssh -s user -- <DOSSIER>/.venv/bin/python <DOSSIER>/server.py
```
```powershell
# Windows
claude mcp add ssh -s user -- <DOSSIER>\.venv\Scripts\python.exe <DOSSIER>\server.py
```

**Claude Desktop / VS Code / Copilot** (fichier JSON du client)

```json
{
  "mcpServers": {
    "ssh": {
      "command": "<DOSSIER>/.venv/bin/python",
      "args": ["<DOSSIER>/server.py"]
    }
  }
}
```

Sous Windows : `"command": "<DOSSIER>\\.venv\\Scripts\\python.exe"` (antislashs
doubles dans le JSON).

## Avec le gateway

Rien a configurer : le dossier contient un `mcp.json`, le gateway le monte
automatiquement. Installer seulement la dependance dans le venv partage
`Add-on-Mcp-Rag/.venv` :

```bash
# Linux / macOS
Add-on-Mcp-Rag/.venv/bin/pip install -r Add-on-Mcp-Rag/mcp-ssh/requirements.txt
```
```powershell
# Windows
Add-on-Mcp-Rag\.venv\Scripts\pip install -r Add-on-Mcp-Rag\mcp-ssh\requirements.txt
```

Installation du gateway lui-meme : `gateway/install_all.sh` (Linux) ou
`gateway\install_all.ps1` (Windows).

## Configuration des machines

Fichier `config/ssh-config.json` (exemple : `config/ssh-config.example.json`).
Chaque machine a un **`id`** (genere automatiquement) et un **`name`**
(obligatoire, unique) qui servent a l'isoler :

```json
{
  "hosts": [
    {"id": "a1b2c3d4", "name": "prod", "ip": "192.168.1.10", "port": 22, "username": "root", "key_file": ""},
    {"id": "e5f6a7b8", "name": "recette", "ip": "192.168.1.11", "port": 22, "username": "deploy"}
  ]
}
```

Comportement :
- **Fichier absent ou vide** : popup (nom, ip, port, utilisateur, cle, mot de passe),
  puis enregistrement dans `ssh-config.json`.
- **Config existante** : au premier usage, popup qui liste **uniquement nom + id**.
  Boutons : *Utiliser* (double-clic aussi), *Modifier* (ouvre le formulaire
  complet), *Supprimer*, *Ajouter*, *Enregistrer*, *Annuler*. Le choix est garde
  tant que le process MCP tourne.
- **Relecture automatique** : la config est relue a chaque appel. Toute
  modification (popup, outils `ssh_update_host`/`ssh_delete_host`, ou edition
  manuelle du JSON) est appliquee : machine selectionnee rafraichie, connexions
  devenues obsoletes fermees puis refaites. `ssh_reload_config` force la
  relecture et liste les changements.
- **Edition manuelle** : un `id` ou un `name` absent est complete et reecrit
  dans le fichier (nom par defaut = ip) ; un nom en double recoit un suffixe `-2`.
- **Mot de passe** : demande par popup si l'authentification echoue, stocke
  dans le trousseau systeme (cle = id de la machine), jamais dans le JSON.
  Supprime avec la machine.
- **Cle SSH** : renseigner `key_file` (ex. `~/.ssh/id_ed25519`) ou utiliser
  l'agent SSH.
- **Cles d'hote** : memorisees a la premiere connexion dans
  `config/known_hosts`. Une cle qui change fait refuser la connexion.
- **Sans affichage** : une seule machine est utilisee directement ; sinon passer
  `host` (id ou nom) aux outils ou appeler `ssh_select_host(host)`.

## Serveurs anciens (RHEL 6 / OpenSSH < 7.2)

Les paramiko recents refusent `ssh-rsa` (SHA-1), seule cle d'hote d'OpenSSH 5.x
(RHEL 6) : erreur `Incompatible ssh peer (no acceptable host key)`. Le champ
`"legacy": true` d'une machine active `ssh-rsa` en dernier choix, pour cette
machine seulement. Il se regle dans la popup (case *Serveur ancien*), via
`ssh_update_host(host, legacy=true)`, ou **automatiquement** : sur cette erreur le
MCP retente en legacy et memorise le flag dans la config.

Limites : necessite que le serveur offre `diffie-hellman-group-exchange-sha256`
(cas de RHEL 6) ; l'authentification par cle utilisateur RSA-SHA1 n'est pas
supportee (mot de passe ou cle ed25519/ECDSA/RSA-SHA2). C'est un affaiblissement
volontaire : a reserver aux machines qui ne peuvent pas etre mises a jour.

## Preparer la machine cible

### Cible Linux (ou macOS)

```bash
sudo apt install openssh-server        # Debian/Ubuntu
sudo systemctl enable --now ssh        # le service s'appelle sshd sur Fedora/RHEL
```

### Cible Windows (PowerShell administrateur)

```powershell
Add-WindowsCapability -Online -Name OpenSSH.Server~~~~0.0.1.0
Start-Service sshd
Set-Service -Name sshd -StartupType Automatic
```

Sur une cible Windows, `ssh_exec` execute du cmd/PowerShell (pas du bash) :
adapter les commandes.

## Outils exposes

| Outil | Role |
|---|---|
| `ssh_list_hosts` | affiche la config : id + nom (`details=true` : ip, port, user...) |
| `ssh_manage_config` | popup : choisir / modifier / supprimer / ajouter |
| `ssh_add_host` | ajoute une machine (`name` obligatoire ; popup si name/ip absents) |
| `ssh_update_host` | modifie une machine (`host` = id ou nom), relecture appliquee |
| `ssh_delete_host` | supprime une machine et son mot de passe memorise |
| `ssh_reload_config` | relit le JSON et applique les changements |
| `ssh_select_host` | choisit la machine (id/nom ; popup si vide) |
| `ssh_reset_selection` | oublie la selection, ferme les connexions |
| `ssh_test_connection` | teste la connexion |
| `ssh_exec` | execute une commande, retourne stdout/stderr/exit_code |
| `ssh_upload` / `ssh_download` | transfert de fichier (SFTP) |
| `ssh_list_dir` | liste un dossier distant |

Les outils d'action acceptent `host` (id ou nom) pour viser une machine
precise sans passer par la selection.

## Securite

`ssh_exec` lance n'importe quelle commande avec les droits du compte SSH :
utiliser un compte aux droits adaptes au besoin. Ne pas versionner
`config/ssh-config.json` ni `config/known_hosts` (deja dans `.gitignore`).

## Depannage

- **`ModuleNotFoundError: paramiko`** : le `pip install -r requirements.txt`
  n'a pas ete fait dans le venv utilise par le client.
- **Popup absente / erreur "popup indisponible"** : `tkinter` manquant ou pas
  d'affichage, voir [Ce qu'il faut avoir](#ce-quil-faut-avoir).
- **`Unable to connect to port 22`** : sshd arrete, mauvais ip/port ou pare-feu.
- **`Authentication failed`** : mauvais utilisateur/mot de passe, ou cle non
  autorisee sur la cible (`authorized_keys`).
- **Cle d'hote refusee** : la machine a change. Supprimer sa ligne dans
  `config/known_hosts` si le changement est legitime.
