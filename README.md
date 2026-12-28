# Dashboard

Le Dashboard est un tableau de bord que vous composez vous-même avec des tuiles : vos mails, vos tickets Jira, la météo, des pages web, des terminaux, des graphiques. Chaque tuile appelle un « skill », c'est-à-dire un petit scénario métier exécuté par un modèle de langage qui tourne sur votre machine. Vos données restent donc chez vous.

Ce document explique comment l'installer, le lancer et le protéger. Pour comprendre comment il est construit, lisez `docs/ARCHITECTURE.md`. Pour reconstruire toute l'application à partir de zéro, lisez `rebuild_ia/REBUILD.md`.

## Ce qu'il vous faut

Vous avez besoin d'un ordinateur Linux ou Windows 64 bits, d'une connexion Internet pour le premier lancement, et d'environ 3 Go de disque. Internet sert à télécharger le modèle de langage (de 1 à 2 Go selon la version) et les dépendances Python.

## Installer et lancer sous Linux

La façon la plus simple est le paquet `.deb`. Téléchargez-le dans la page « Releases » du dépôt, puis installez-le :

```bash
sudo apt install ./dashboard_<version>_amd64.deb
```

L'installation crée les environnements Python, télécharge le modèle léger (environ 1,1 Go) et place une icône « Dashboard » sur votre Bureau. **La première installation est lente, car le modèle LLM doit être téléchargé** : l'installeur affiche l'étape en cours (1/4 à 4/4) ; une mise à jour ne le retélécharge pas. Pour la première ouverture, GNOME peut demander de « autoriser le lancement » : faites un clic droit sur l'icône et choisissez cette option. Vous pouvez aussi taper `dashboard` dans un terminal, ou chercher « Dashboard » dans le menu des applications.

Si vous partez du code source, depuis le dossier du projet :

```bash
./install.sh     # prépare les environnements, le modèle et le front (rejouable)
./launch.sh      # démarre l'application
```

`./install.sh --help` liste les options, par exemple `--no-model` si vous utilisez un modèle distant.

## Installer et lancer sous Windows

Téléchargez le fichier `Dashboard-<version>-x64.msi` dans la page « Releases », puis double-cliquez dessus. L'installation se fait pour votre utilisateur seulement, sans droits d'administrateur. Elle crée deux raccourcis « Dashboard », l'un dans le menu Démarrer et l'autre sur le Bureau.

**La première installation est lente, car le modèle LLM (environ 1,1 Go) doit être téléchargé** : l'installeur prépare Python, la Gateway, les MCP puis le modèle (étapes 1/4 à 4/4), ce qui demande Internet et peut durer plusieurs minutes. Si la préparation n'est pas finie à l'ouverture, le Dashboard affiche une page de progression. Les lancements suivants sont immédiats.

Le MSI a été validé sous Windows 11 Professionnel 26H2 (build 26300.10251, français, x64) ; le détail est dans `packaging/windows/README.md`.

Depuis le code source, utilisez `install.ps1` puis `launch.bat`.

## Un seul Dashboard à la fois

Le Dashboard ne s'ouvre qu'une fois. Si vous cliquez de nouveau sur l'icône alors qu'il tourne déjà, aucune seconde fenêtre n'apparaît : la fenêtre existante revient au premier plan. Cela évite que deux copies écrivent en même temps dans vos réglages.

## Votre premier tour

Au démarrage, le Dashboard ouvre une fenêtre de déverrouillage du coffre, que nous décrivons plus bas. Ensuite, cliquez sur la pastille « + » à droite de l'écran. Elle se déploie en menu : choisissez un élément et une tuile se crée aussitôt. Vous la déplacez par son en-tête et vous la redimensionnez par le coin en bas à droite.

Le menu « Aide » puis « Didacticiel » déroule un parcours illustré de toutes les fonctions. Vous pouvez enregistrer plusieurs espaces de travail, par exemple un pour le matin, un pour le midi et un pour le soir, et passer de l'un à l'autre depuis le menu.

## Le coffre protège vos mots de passe

Les mots de passe, jetons et clés d'API ne sont jamais écrits en clair dans le projet. Ils vivent dans un coffre chiffré qui s'ouvre avec un mot de passe maître que vous choisissez au premier lancement. Tant que le coffre est verrouillé, les MCP qui ont besoin d'un secret ne démarrent pas : les autres fonctionnent normalement.

Le coffre se verrouille tout seul après cinq minutes sans activité. Vous pouvez aussi le verrouiller à la main. Si vous perdez le mot de passe maître, il n'existe aucun moyen de le retrouver. Conservez-le dans un endroit sûr.

## Le projet fournit aussi des MCP

Un MCP est un programme qui donne des outils à une application d'intelligence artificielle, par exemple lire un mail ou ouvrir un ticket. Le dossier `mcp-one4all/` en contient plusieurs (Outlook, Jira, Confluence, GitLab, SSH). Vous pouvez en ajouter un depuis le menu « + », section MCP.

## Où sont vos données

Tout ce qui vous appartient se trouve dans `gateway/data/` : disposition des tuiles, thèmes, comptes et profil de navigation. Ce dossier n'est jamais publié ni inclus dans les paquets. Le menu de l'application propose une sauvegarde et une restauration au format zip.

## Quitter ou dépanner

Fermez la fenêtre pour quitter : l'application arrête ses services en même temps. Si quelque chose semble bloqué, la tuile « Santé » montre les processus en cours et propose un bouton « Stop / Start » qui relance proprement le moteur.

## Désinstaller

Sous Linux, `sudo apt remove dashboard` garde vos données et vos modèles, tandis que `sudo apt purge dashboard` efface tout. Sous Windows, utilisez « Applications installées » : la désinstallation garde vos données et vos modèles.

## Licence

Voir `LICENSE.md`.
