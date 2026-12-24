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
