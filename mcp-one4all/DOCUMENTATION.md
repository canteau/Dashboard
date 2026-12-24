# Gateway MCP One4All — documentation technique

*Version documentée : 1er décembre 2026 — gateway `mcp-one4all` sur FastMCP 4.2.6 / SDK `mcp` 2.3.0, révision de spec MCP 2026-07-28.*

Ce document explique ce que fait le gateway, ce que les optimisations récentes lui ont apporté, **et ce qu'elles n'ont pas résolu**. Chaque affirmation chiffrée provient d'une mesure faite sur ce dépôt ; ce qui n'a pas été vérifié est signalé comme tel (« non vérifié »).

---

## 1. En une page

Le gateway expose **une seule connexion MCP** (`mcp-one4all`) derrière laquelle sont montés sept serveurs : GitLab, Jira, Confluence, Outlook/Exchange, SSH, multi-rag et McpUI (91 outils). Un client (Claude Code, Claude Desktop, Copilot CLI, VS Code) ne configure que lui.

| Question | Réponse courte |
|---|---|
| Parle-t-il le protocole MCP récent ? | Oui : `2026-07-28` (sans session) avec un client moderne, `2025-11-25` avec un client à handshake. Les deux sont testés. |
| Réduit-il la consommation de tokens ? | **Pas par lui-même.** La 2.0 ne change pas la taille des définitions d'outils (mesuré : identique). Une option de recherche d'outils les réduit de ~8 400 à ~190 tokens, avec des compromis (§6). |
| Que se passe-t-il sur un refus 401/403 ? | Un popup demande identifiant et mot de passe (ou token), les teste contre le service, et ne les enregistre que s'ils sont acceptés. |
| Les échecs d'outils sont-ils signalés correctement ? | Oui : `isError: true` (spec 2026-07-28), y compris pour les outils qui renvoyaient leur échec comme un succès. |
| Qu'est-ce qui reste faible ? | Secrets en clair dans les fichiers de config, pas de test sous Windows, détection d'erreur par heuristique, et un seul venv partagé (§5). |

---

## 2. Architecture

```
 Client (Claude Code / Desktop / Copilot / VS Code)
        │  stdio — MCP 2026-07-28 ou 2025-11-25 (négocié)
        ▼
 gateway/gateway_server.py  ── FastMCP("mcp-one4all"), ttlMs=60 s
        │  watchdog : détecte un nouveau mcp.json et monte à chaud
        │  liens enfants : stdio, mode "auto" (réglable)
        ▼
 Add-on-Mcp-Rag/<mcp>/mcp.json  →  serveurs enfants (FastMCP, ttlMs=300 s)
        │                           gitlab · jira · confluence · outlook · ssh · multi-rag · McpUI
        ▼
 Add-on-Mcp-Rag/.venv  (venv partagé)          Add-on-Mcp-Rag/.shared/  (code commun)
                                               ├─ credential_popup.py  popup d'identifiants
                                               └─ mcp_compat.py        cache, isError
```

Points de conception à connaître :

- **Aucun chemin en dur.** Le gateway localise `Add-on-Mcp-Rag` par structure (le dossier frère qui contient `.venv`), donc renommer ou déplacer le projet ne casse rien. Variable de secours : `MCP_ONE4ALL`.
- **Namespacing.** Les outils s'appellent `<serveur>_<outil>` (d'où `jira_jira_get_issue`).
- **Onboarding automatique.** Un dossier déposé sans `mcp.json` est analysé par `onboarding.py` (point d'entrée FastMCP, dépendances, test de démarrage). En cas d'échec : skill `/onboard-mcp`.
- **`.shared/` est un dossier caché** : le gateway l'ignore, il n'est pas pris pour un MCP.

---

## 3. Ce qui a été optimisé

| Domaine | Avant | Après |
|---|---|---|
| Protocole | FastMCP 3.4.7, SDK `mcp` 1.29, ère « handshake » uniquement | FastMCP 4.2.6, SDK 2.3 ; `2026-07-28` négocié par Claude Code, vérifié dans son log (`protocolEra: modern`) |
| Cache des listes | aucune indication | `ttlMs` + `cacheScope: private` (300 s enfants, 60 s gateway) ; ordre des outils déterministe |
| Erreurs d'outils | échecs renvoyés comme succès (dict `{"error"}`, chaînes `[ERREUR]`, JSON en chaîne) | `isError: true` via un middleware commun, sans réécrire les ~100 outils |
| Refus d'authentification | message d'erreur brut | popup + validation + enregistrement conditionnel + rejeu de la requête |
| Boucle du gateway | lire un `mcp.json` relançait un scan (459 événements parasites en un test) | filtrage des événements watchdog : 0 |
| Sécurité de l'install | `mcp-outlook/requirements.txt` épinglait `fastmcp==2.14.5`, risque de rétrograder le venv | `fastmcp>=3.4` |
| Outil `check_connection` (Outlook) | annonçait `success` sans contacter Exchange | fait un vrai appel EWS |
| McpUI | importait `mcp.server.fastmcp` | importe `fastmcp` comme les autres |

---

## 4. Qualités

1. **Compatibilité ascendante.** Un même gateway sert les clients modernes et anciens. `check_protocol.py` le vérifie sur chaque enfant et sur le gateway : 16 cas sur 16.
2. **Échecs lisibles par le modèle.** Un `isError` correct permet au client de traiter l'erreur comme telle. Le message et le `status_code` restent dans le contenu. Vérifié en conditions réelles dans une session Claude Code.
3. **Mécanique d'authentification uniforme.** Un seul module (`credential_popup.py`), les mêmes règles partout : le secret n'est enregistré **qu'après** avoir été accepté par le service ; sinon le popup revient avec l'erreur (3 essais) ; sans écran, l'erreur d'origine remonte sans bloquer. Le mot de passe ne passe que par stdin/stdout d'un sous-processus, jamais par la ligne de commande.
4. **Multiplateforme par conception.** tkinter, avec repli PowerShell `Get-Credential` (Windows) puis `zenity` (Linux). Code stdlib pur.
5. **Mise à jour sans redémarrage** pour un MCP ajouté (montage à chaud).
6. **Réversible.** `requirements-fastmcp3.lock.txt` restaure l'ancien état ; une archive de sauvegarde a été faite avant les changements.
7. **Contrôlable.** Trois scripts rejouables : `check_protocol.py`, `check_failures.py` (22 cas), `test_popup_live.py` (test réel avec restauration vérifiée par empreinte).
8. **Évolutif.** Un nouveau MCP hérite du cache, de `isError` et du popup en trois lignes (voir `CLAUDE.md`).

---

## 5. Défauts et limites (à lire avant d'exploiter)

### Sécurité
- **Secrets en clair.** Token GitLab, token Jira/Confluence et mot de passe Outlook (mode fichier) sont stockés dans des JSON, en droits 600. Le popup n'améliore pas ça : il écrit au même endroit. Seuls SSH (trousseau système) et Outlook (mode `keyring`) font mieux. La sauvegarde faite avant les changements contient ces mêmes fichiers.
- **Un 403 déclenche le popup, même quand c'est un refus de permission** et non un mot de passe invalide. C'était voulu (« forbidden »), mais l'utilisateur peut être sollicité pour rien. Il peut annuler.
- **Rejeu d'un outil Outlook après popup** : si un outil de tri ou de déplacement échoue en plein milieu sur un 401, il est rejoué. Il reprend en relisant l'état, mais ce cas n'a pas été testé sur de vrais mails.
- **SSH** : chaque essai du popup est une vraie tentative d'authentification ; certains serveurs verrouillent après plusieurs échecs.

### Exactitude
- **`isError` repose sur une heuristique de forme** (clé `error` renseignée sans `"success": true`, préfixe `[ERREUR]`, JSON `{"error": ...}`). Un outil qui renverrait légitimement un champ `error` rempli dans un résultat réussi serait marqué en erreur. Aucun cas connu, mais les ~100 outils n'ont pas tous été exécutés.
- **Conformité spec partielle.** Vérifié : négociation, `resultType`, `ttlMs`/`cacheScope`, ordre déterministe, `isError`. **Non implémenté ou non vérifié** : annotations d'outils (`readOnlyHint`…), `input_required` (MRTR), `subscriptions/listen` côté serveurs enfants, `instructions` de `server/discover`, extension Tasks. Je n'ai pas lu l'intégralité du schéma de la spec (environ 36 000 caractères finaux non lus).

### Performance et coûts
- **La 2.0 n'économise pas de tokens.** Elle change l'enveloppe du protocole, que le modèle ne voit jamais. Mesuré : mêmes 33 382 caractères de définitions en mode moderne et legacy.
- **Poids des définitions : ~8 300 à 8 800 tokens** (caractères ÷ 4, estimation). Confluence en représente 45 %.
- **Poids des résultats : non mesuré.** C'est probablement le plus gros poste réel. Aucun plafond ni pagination n'a été ajouté.
- **L'effet du cache `ttlMs` est non vérifié** côté clients : FastMCP précise qu'il est inerte tant que le client ne demande pas le cache.
- **Latence : non mesurée** (ni les démarrages des enfants, ni le surcoût du proxy).

### Exploitation
- **Un seul venv partagé.** Une mise à jour de dépendance pour un MCP touche tous les autres. FastMCP 4.2 exige Python ≥ 3.11 (venv Linux actuel : 3.12).
- **Retirer ou modifier un MCP exige un redémarrage** du gateway (pas de démontage à chaud).
- **Windows non testé.** Le popup (repli PowerShell) et `check_*.py` n'ont été exécutés que sous Linux. Le venv Windows doit être mis à jour séparément (`pip install "fastmcp>=4"`).
- **Outlook** : l'outil de sonde n'a été testé qu'avec un endpoint EWS HTTP simulé. Je n'ai pas testé les erreurs 5xx : exchangelib réessaie longtemps par défaut (comportement attendu mais non vérifié ici).
- **McpUI** pilote la souris et le clavier : il est désactivé tant que `MCP_DESKTOP_ENABLE=1` n'est pas défini. Ses échecs n'ont donc été testés que sur ce garde-fou, aucune action réelle sur l'écran.
- **Le test réel du popup** a été validé sur GitLab ; les quatre autres services ne l'ont été que par tests simulés.

---

## 6. Option : recherche d'outils (`MCP_ONE4ALL_TOOL_SEARCH`)

Désactivée par défaut. Activée (`bm25` ou `regex`), le client ne voit que `search_tools` et `call_tool`.

| | Sans l'option | Avec l'option |
|---|---|---|
| Définitions visibles | 91 outils, ~8 400 tokens | 2 outils, ~190 tokens |
| Coût d'une recherche | — | 540 à 1 100 tokens (5 définitions renvoyées) |
| Autorisations par outil du client | applicables | **inapplicables** : `call_tool` est un point d'entrée unique |
| Précision | exacte | approximative (« lire mes mails outlook » a remonté `confluence_file_read`) |

**À utiliser** pour Claude Desktop, Copilot, VS Code (ils chargent toutes les définitions). **À éviter** pour Claude Code, qui diffère déjà les schémas : on ajouterait un détour sans gain. L'index de recherche est mis en cache et reconstruit seulement si le catalogue change.

---

## 7. Variables d'environnement

| Variable | Rôle | Défaut |
|---|---|---|
| `MCP_ONE4ALL` | chemin de `gateway_server.py` si le projet est hors de `$HOME` | auto |
| `MCP_ONE4ALL_CHILD_MODE` | mode du lien gateway → enfants : `auto`, `legacy`, `2026-07-28` | `auto` |
| `MCP_CACHE_TTL` | TTL du cache en secondes (`0` = désactivé) | 300 (enfants), 60 (gateway) |
| `MCP_ONE4ALL_TOOL_SEARCH` | `bm25` / `regex` / `off` | `off` |
| `MCP_ONE4ALL_ALWAYS_VISIBLE` | outils gardés listés en mode recherche (virgules) | vide |
| `MCP_DESKTOP_ENABLE` | autorise McpUI à piloter souris, clavier et captures d'écran (`1`) | désactivé |

---

## 8. Exploitation courante

```bash
PY=Add-on-Mcp-Rag/.venv/bin/python3          # Windows : Add-on-Mcp-Rag\.venv\Scripts\python.exe

$PY gateway/check_protocol.py                # protocole + cache, enfants et gateway
$PY gateway/check_failures.py                # 22 cas d'échec (faux serveur local, popup simulé)
$PY gateway/test_popup_live.py gitlab        # test RÉEL du popup (jira|confluence|outlook|ssh --host X)
$PY gateway/test_popup_live.py --restore gitlab   # après un arrêt brutal

pip install -r Add-on-Mcp-Rag/requirements-fastmcp3.lock.txt   # retour arrière FastMCP 3
```

Après un changement de code : `/mcp` puis *Reconnect* dans Claude Code (le gateway tourne avec l'ancien code en mémoire tant qu'il n'est pas relancé). Un test unitaire par MCP : voir `CLAUDE.md`.

---

## 9. Quoi corriger en priorité

1. **Mesurer puis plafonner les résultats d'outils** (Confluence, Jira, Outlook) : c'est le vrai levier sur les tokens, que la 2.0 n'adresse pas.
2. **Sortir les secrets des JSON** vers le trousseau système (`keyring` est déjà une dépendance et déjà utilisé par SSH).
3. **Tester sous Windows** : popup, `check_*.py`, mise à jour du venv.
4. **Alléger les schémas Confluence** (45 % du poids) en fusionnant ou supprimant les outils redondants.
5. **Ajouter les annotations d'outils** (`readOnlyHint`, `destructiveHint`) si le client doit s'en servir pour les autorisations.

---

## 10. Pour aller plus loin

- `CLAUDE.md` — guide de travail du dépôt (commandes, règles pour un nouveau MCP).
- `gateway/README.md` — installation et enregistrement dans les clients.
- Spécification : <https://modelcontextprotocol.io/specification/2026-07-28>
- Migration FastMCP 3 → 4 : <https://gofastmcp.com/getting-started/upgrading/from-fastmcp-3>
