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
