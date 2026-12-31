# REBUILD.md — Recréer le Dashboard de A à Z

Ce document permet à une IA (ou à une personne) de **reconstruire toute l'application** : Gateway Python, MCP, interface
Electron/React, thèmes, menus, rendu des graphiques, paquet `.deb`. Il existe deux voies, à combiner :

| Voie | Quand | Comment |
|---|---|---|
| **A. Restauration à l'identique** | tu veux exactement le même code | `python3 rebuild_ia/restore_from_bundle.py <dossier>` relit `rebuild_ia/sources/*.md` (228 fichiers, hash vérifié) |
| **B. Réécriture depuis la spécification** | tu veux régénérer par IA, porter vers une autre pile, ou les annexes sont absentes | suivre les parties 1 à 12 ci-dessous ; les annexes servent de référence de comportement |

Les annexes se (re)génèrent avec `python3 rebuild_ia/build_sources_bundle.py` depuis un dépôt à jour.
**Jamais incluses** : identifiants, configs réelles des MCP, `gateway/data/`, modèles LLM, venv, `node_modules`, images binaires.

---

## 0. Consignes à l'IA qui reconstruit

1. Travaille **uniquement dans le dossier de destination** donné par l'utilisateur. N'écris rien dans `~/.local/bin`, `~/.config` ni les configs de l'utilisateur.
2. Ordre conseillé : racine + packaging (§10) → Gateway (§4) → MCP (§5) → Electron (§6) → Front (§7) → thèmes/CSS (§8) → i18n/aide (§9) → vérifications (§11).
3. **Ne jamais coder en dur** un mot de passe, jeton ou URL privée. Les identifiants se saisissent dans l'interface et restent dans `gateway/data/` ou dans la config du MCP (droits 600, gitignorés).
4. **Lecture seule par défaut** : un outil MCP qui modifie (créer, déplacer, supprimer, envoyer) n'est jamais appelé sans autorisation explicite de l'utilisateur.
5. Toute chaîne affichée passe par `t("texte français")` ; l'anglais est dans `src/locales/en/*.js` (§9).
6. Après chaque zone : lancer la vérification correspondante du §11 avant de passer à la suivante.
7. Si une partie de cette spec est ambiguë, **les annexes font foi** (elles contiennent le code réel).

---

## 1. Vision et principes

Dashboard modulaire (Electron + React) composé de **tuiles** déplaçables. Une **Gateway MCP en Python** expose des outils MCP et des
**Skills** (1 objectif = 1 workflow complet : outils + instructions + garde-fous + format de sortie JSON strict).

- **Tuile = simple invocateur.** Aucune logique métier (tri, appels multiples) dans React/Electron : elle vit dans le Skill côté Gateway.
- **Chargement progressif du contexte** : le client ne voit d'abord que nom + description des Skills ; instructions et outils chargés à la demande.
- **Sortie déterministe** : chaque Skill fournit `schema.json` ; la sortie du LLM est validée (un rejeu si invalide).
- **Tout vit dans le dépôt** : `mcp-one4all/` est une copie volontaire du projet MCP, la persistance est dans `gateway/data/`, rien hors du dossier.
- **Règle d'or de l'interface** : tout élément affiché doit pouvoir ouvrir son détail dans une tuile (fermable par `×` ou Échap, sans doublon : id stable `d-<clé>`).
- **LLM local embarqué** (llama.cpp, Qwen2.5) par défaut ; bascule possible vers une API compatible OpenAI.

---

## 2. Pile technique

| Zone | Techno | Version / remarque |
|---|---|---|
| Gateway | Python 3.10+, `mcp>=1.0,<2` (FastMCP, HTTP streamable), `httpx`, `jsonschema`, `llama-cpp-python`, `psutil`, `cryptography` | **`mcp<2`** : mcp 2.x renomme les attributs (`input_schema`, `structured_content`) |
| MCP agrégé | Python, **fastmcp 4 / mcp 2.x** dans un venv **séparé** (`mcp-one4all/Add-on-Mcp-Rag/.venv`) | ne jamais fusionner avec le venv Gateway |
| LLM local | `gateway/models/qwen2.5-3b-instruct-q4_k_m.gguf` (~2 Go, hors git) ou 1.5B | Qwen 3B = licence Qwen Research (non commercial) ; 1.5B/7B Apache-2.0 |
| Front | React 18.3, Vite 5.4, `@vitejs/plugin-react`, `@fontsource-variable/inter`, `@xterm/xterm` 6 + `@xterm/addon-fit`, `node-pty` 1.1, `fflate` | **`build.minify:false`** (le minifieur casse xterm) ; `base:"./"` (chargement `file://`) |
| Shell | Electron 33 (`webviewTag:true`), `electron/main.cjs` en **.cjs** car `package.json` est `"type":"module"` | |
| i18n | maison, sans dépendance, FR (clé) / EN | §9 |
| Graphiques | SVG écrits à la main, sans bibliothèque | §7.9 |

Scripts npm : `dev` (vite), `build` (vite build), `app` (build + electron), `app:dev` (`VITE_DEV_URL=http://localhost:5173 electron .`).

---

## 3. Arborescence cible

```
Dashboard/
├─ launch.sh / launch.bat        installent au 1er lancement (venv, deps, modèle, npm, build) puis démarrent
├─ install.sh / install.ps1      installation système
├─ LICENSE.md                    licence bilingue FR/EN : gratuit (perso, enseignement, associations, évaluation 30 j), payant par poste en entreprise ; livrée par .deb (`/usr/share/doc/dashboard/copyright`) et MSI
├─ VERSION                       version du paquet .deb (ex. 0.1.0)
├─ .gitignore                    node_modules dist __pycache__ .venv models/ *.gguf, identifiants, gateway/data/{vault.enc,llm.json,mcp_cache.json,
│                                mcp_profiles.json,electron-profile/,backups/,mail_accounts.json,mail/}, dist-deb/
├─ README.md                     présentation et lancement
├─ docs/ARCHITECTURE.md          architecture expliquée
├─ gateway/                      Gateway MCP Python (FastMCP)  → §4
│  ├─ server.py runner.py llm.py llm_config.py llm_activity.py network.py download_model.py
│  ├─ mcp_chat.py mcp_catalog.py mcp_manager.py mcp_credentials.py mcp_paths.py mcp_hints/{jira,confluence,outlook}.md
│  ├─ skill_generator.py skill_prompts.py skills/{mail-prioritizer,alerts-digest,containers-health}/{SKILL.md,schema.json,scripts/}
│  ├─ mailclient.py mails.py outlook_calendar.py weather.py vault.py health.py tools/import_google_csv.py
│  └─ data/ (créé à l'exécution : layout.json registry.json theme.json background.json workspaces.json llm.json …)
├─ mcp-one4all/                  copie du projet MCP  → §5  (gateway/gateway_server.py + Add-on-Mcp-Rag/<mcp>/…)
├─ frontend/                     Vite + React + Electron  → §6 §7 §8
│  ├─ electron/{main.cjs,preload.cjs,i18n-main.cjs}
│  ├─ src/ (composants, thèmes CSS, locales/en/, assets/tutorial/ captures)
│  └─ scripts/{mock-api.cjs,screenshots.cjs,vite.shot.config.mjs}
└─ packaging/{build-deb.sh,debian/{control.in,postinst,prerm,postrm,dashboard,dashboard.desktop,dashboard.svg},windows/{build-msi.ps1,dashboard.wxs,dashboard.cmd,first-run.ps1,dashboard.ico,README.md}}
```

---

## 4. Gateway (Python)

Lancement : `gateway/.venv/bin/python server.py --http` (REST + MCP streamable-http sur **127.0.0.1:8000**) ou sans option (MCP stdio).
Electron la démarre lui-même (§6). Variables d'environnement : `DASHBOARD_TOKEN` (jeton d'accès aux routes sensibles), `DASHBOARD_PARENT_PID`
(surveillance du parent), `MAIL_PROVIDER` (`outlook` par défaut | `mock`), `LLM_MODEL_PATH`, `LLM_CTX`, `LLM_THREADS`, `LLM_BASE_URL` (+`LLM_MODEL`, `LLM_API_KEY`).

### 4.1 Routes REST (toutes avec CORS permissif : le front tourne en `file://`)

**Stockage JSON simple** (`GET` renvoie le contenu ou `null`, `PUT` écrit atomiquement `fichier.tmp` → `replace`, refuse > 1 Mo ou type invalide) :

| Route | Fichier `gateway/data/` | Type |
|---|---|---|
| `/api/layout` | `layout.json` | liste de tuiles | (absent = `null` → `defaultTiles()` : horloge + météo Paris, Google, client mail, note, coffre, terminal ; menus fusionnés par défaut, ajustés à la fenêtre)
| `/api/registry` | `registry.json` | `{mcps:[noms], urls:[{id,url,title}]}` |
| `/api/theme` | `theme.json` | `{name, waves, fusion, eco, transp:{on,level}}` |
| `/api/workspaces` | `workspaces.json` | `{current, spaces:{nom:{tiles:[…]}}}` |
| `/api/background` | `background.json` | `{c1, c2, angle}` |

**Lecture sans jeton** : `GET /api/skills`, `GET /api/skills/{name}/detail?id=`, `GET /api/skills/{name}/run` (erreurs → 502 `{error}`),
`GET /api/skills/mail-prioritizer/run-heuristic` (repli sans LLM, mots-clés), `GET /api/mcps/catalog` (clés `servers` des `mcp.json`, rapide),
`GET /api/mcps[?refresh=1]` (statut actif/inactif par MCP, cache 60 s), `GET /api/system` (psutil : CPU global/cœurs/charge, mémoire, swap, disque, processus).

**Routes protégées** (`_secure_route`) : en-tête `X-Dashboard-Token` comparé à `DASHBOARD_TOKEN` avec `hmac.compare_digest`, sinon **403** `{error}`.
Le handler tourne dans un thread (`asyncio.to_thread`) ; coroutines relancées par `asyncio.run`. Erreurs : `SkillError` → 502, `CredError`/`LlmConfigError`/
`ValueError`/`KeyError` → 400, `VaultError`/`MailError` → leur `status`.

| Famille | Routes |
|---|---|
| Coffre | `/api/vault/status` (GET), `setup|unlock|lock` (POST `{password}`), `entries` (GET), `entries/add` (POST), `entry` (GET `?id`), `entry/update` (PUT), `entry/remove` (POST) |
| Prompts de skill | `/api/skills/prompt` (GET `?name`), `/prompt/save` (PUT `{prompt}`), `/prompt/reset` (POST) |
| Générateur de skill | `/api/skills/generator/options` (GET), `/generator/create` (POST), `/api/skills/delete?name=` (POST) |
| Mail IMAP/POP3+SMTP | `/api/mail/accounts` (GET) `+/add` `+/update?id` (PUT) `+/remove?id`, `/folders?account`, `/messages?account&folder&offset&limit&q`, `/message?account&folder&uid`, `/send`, `/delete`, `/flag {account,folder,uid,flag,on}`, `/move {…,to}`, `/sync` |
| MCP en langage naturel | `POST /api/mcps/{name}/rewrite {request}`, `POST /api/mcps/{name}/run {request, allow_write, limit(1..200), tile, max_age}` |
| Identifiants MCP | `GET /api/mcps/{name}/credentials?tile=`, `PUT …/credentials/save {values,tile,scope:"shared"|"tile"}`, `POST …/credentials/test`, `POST /api/mcps/credentials/reset {tile}` |
| LLM | `GET /api/llm`, `PUT /api/llm/save`, `POST /api/llm/local/download {model}`, `POST /api/llm/models {base_url,api_key,provider}`, `GET /api/llm/activity`, `POST /api/llm/activity/clear`, `POST /api/llm/test` |
| Bases de connaissances | `GET /api/knowledge`, `POST /api/knowledge/create|delete|add|remove`, `GET /api/knowledge/docs|search|chunk|text` (`knowledge.py` : BM25 stdlib, index persistant `data/knowledge/<base>/index.json` + `files/`, sauvegarde `knowledge/…`) ; tuile `KnowledgeTile.jsx` ; MCP `mcp-documents` |
| Divers | `GET /api/outlook/calendar?period=day|week&start&end&force=1`, `GET /api/health`, `POST /api/health/cleanup`, `GET /api/weather/search?q`, `GET /api/weather?lat&lon&unit&force` |

### 4.2 Moteur de Skills (`runner.py`)

1. Un Skill = dossier `gateway/skills/<nom>/` : `SKILL.md` (frontmatter `name`, `description`, `triggers`, `tools` (liste blanche), `max_steps`, `detail_tool`, `detail_arg` ; le corps est le **prompt système**),
   `schema.json` (JSON Schema de la sortie), `scripts/` (aides locales : nettoyage HTML, heuristiques). **Ajouter un Skill = ajouter un dossier, zéro code.**
2. Le LLM n'a accès qu'aux outils de `tools:` (liste blanche **aussi imposée à l'appel**). Boucle jusqu'à `max_steps`, puis validation `jsonschema` (un rejeu si invalide).
3. Garde-fous : sortie **rejetée** si le skill déclare des outils et que le LLM n'en a appelé aucun (anti-hallucination) ; les ids opaques longs (Exchange ~150 car.) sont remplacés par des alias `idN`
   (classe `Aliases` : `hide()` avant le LLM, `show()` après) — sans cela : 15 min et JSON invalide.
4. Cache par clé (la signature du prompt entre dans la clé) ; `GET …/run` renvoie `{items, cached, ran_at, has_detail}`.
5. Skill de référence `mail-prioritizer` : `tools: outlook_list_messages`, `max_steps: 3`, `detail_tool: outlook_get_message`, `detail_arg: message_id` ;
   schéma `{items:[{id, subject, priority∈high|medium|low, summary}]}` ; consigne « UN seul appel `outlook_list_messages` limit=10, classe high/medium/low, summary ≤ 140 car., trie high→low ».

### 4.2b Réseau / proxy (`network.py`, `NetworkPanel.jsx`)
Modes `system` (défaut, rien n'est touché), `manual`, `none` ; `data/network.json` = le mode seul. Manuel : adresse, identifiant, mot de passe, exceptions et certificat racine dans le coffre (entrée technique `net:proxy`), appliqués une fois déverrouillé. `apply()` pose `HTTP(S)_PROXY`, `NO_PROXY` (toujours 127.0.0.1, localhost, ::1) et `SSL_CERT_FILE`/`REQUESTS_CA_BUNDLE`/`CURL_CA_BUNDLE`/`NODE_EXTRA_CA_CERTS` dans `os.environ` (au chargement du module, au (dé)verrouillage et à l'enregistrement) ; `mcp_runtime.prepare()` les transmet à l'agrégateur (le SDK MCP n'hérite que d'un environnement réduit). Routes protégées `GET /api/network`, `PUT /api/network/save`, `POST /api/network/test` (requête réelle), `GET /api/network/electron` (réglage complet pour Electron). Electron : IPC `proxy-set` (`setProxy` sur la session par défaut et la partition `persist:dashboard-web`, événement `login` pour l'authentification, identifiants en mémoire), `dashboard.setProxy`, resynchronisé au démarrage par `App.jsx`. Panneau `NetworkPanel` (menu + > ⚙ Réglages > Réseau, évènement `open-net-panel`). Installation : `DASHBOARD_PROXY` ou `/etc/dashboard/proxy` (postinst), proxy Windows détecté (`first-run.ps1`). `network.json` est dans `BACKUP_FILES`.

### 4.3 LLM (`llm.py`, `llm_config.py`, `llm_activity.py`)

- llama.cpp **en processus** (`llama-cpp-python`). Appels d'outils **faits à la main** au format Hermes (`<tool_call>{"name":…,"arguments":…}</tool_call>` / `<tool_response>`) : le function-calling natif est peu fiable avec un 3B.
- Modèles : `3b` (`qwen2.5-3b-instruct-q4_k_m.gguf`) et `1.5b` ; `download_model.py [1.5b]` les télécharge dans `gateway/models/`. Après téléchargement, `write_md5` écrit `<modèle>.gguf.md5` (« md5 taille ») ; `verify_models()` (fil `verify-models` au démarrage de `server.py --http`) compare taille et MD5 : ok, empreinte créée si absente, ou modèle corrompu supprimé (retéléchargement par le menu LLM).
- Réglages persistés dans `data/llm.json` : `provider` (`local|openai|…`), `base_url`, `model`, `saved`, `drafts`, `api_keys` (**jamais relues côté front**, seulement un indice masqué), `local_fallback`, `local_model`, `local_gpu` (Vulkan), `local_threads` (0 = auto = cœurs−2, borné 1..cœurs, `LLM_THREADS` prioritaire, rechargement à chaud), `refresh_default` (min, 30 par défaut, 0 = manuel).
- LLM distant en échec → **repli sur le LLM local** si `local_fallback` ; l'état (`active`, `fallback`, `down`, `local.gpu`) est exposé par `GET /api/llm`.
- `llm_activity` : journal des appels (moteur, durée, erreur, origine via `ContextVar origin`) → tuile « Activité LLM ».
- Performance : 12–60 s par étape ; `mail-prioritizer` ≈ 2 min pour 10 mails → garder les skills courts.

### 4.4 Demande en langage naturel sur un MCP (`mcp_chat.py`)

- `rewrite(mcp, request)` : le LLM **reformule** (faute d'orthographe corrigée, sens identique, une phrase) sans appeler d'outil ; l'utilisateur valide.
- `run(mcp, request, allow_write, limit, tile, max_age)` : lance l'agrégateur en stdio (`mcp_paths.one4all_params(env)`, venv propre), ne propose au LLM que les outils **en lecture seule** (`is_read_only` : mots `get list search find check test read parse grep info context`) sauf `allow_write`,
  `select_tools` limite à `MAX_TOOLS=8` outils pertinents, boucle `MAX_STEPS=6`, relance 2 fois si le modèle répond sans outil, **rejette** la réponse si aucun outil n'a été appelé.
- `mcp_hints/<mcp>.md` : indices propres au MCP injectés dans le prompt système.
- Résultat : `{request, answer, items:[{title, subtitle, fields}], raw, engine, steps, read_only, ran_at, cached}` où
  - `items` = liste affichable (jusqu'à `MAX_ITEMS=200`), champs aplatis profondeur 2 (`_flat` : `{name|displayName|value|emailAddress}` réduits à leur libellé, listes de scalaires jointes) ;
  - **`raw`** = JSON brut des lignes de la dernière liste valide (`_find_list`, ≤ 200 lignes, alias restitués) — source du tableau/graphique (§7.9) ;
  - `steps[].result` tronqué à 6000 car.
- **Cache par tuile** `data/mcp_cache.json` (clé = `tuile:sha256(mcp|request|allow_write|limit)[:16]`, 100 entrées max, droits 600) ; `max_age>0` renvoie le résultat récent sans appeler le LLM ; jamais mis en cache si `allow_write` ou si « L'action a échoué ».
- Identifiants : `mcp_credentials` gère Jira/Confluence/GitLab… par **tuile ou partagés** ; `materialize(mcp, tile)` fabrique une config temporaire (supprimée après exécution) ; jetons masqués à l'affichage.

### 4.5 Autres modules

- `vault.py` : coffre chiffré (`cryptography`, dérivation par mot de passe) → `data/vault.enc` ; verrouillable ; entrées `{id,title,…}`.
- `mailclient.py` : comptes dans `data/mail_accounts.json` (mots de passe jamais renvoyés), IMAP/POP3, SMTP, dossiers, messages paginés + recherche, drapeaux, déplacement, suppression, synchro ; cache `data/mail/`.
- `mails.py` : `MAIL_PROVIDER` `mock` | `outlook` (repli sans LLM de `mail-prioritizer`).
- `outlook_calendar.py` : appelle directement le MCP Outlook (agenda jour/semaine) ; `weather.py` : appelle `meteo_core.py` **dans le processus** (cache 10 min, recherche 1 h, routes `/api/weather*`).
- `health.py` : `snapshot()` (Gateway pid/uptime/cpu/rss/threads, machine, LLM, enfants, orphelins), `cleanup()`, `watch_parent()` (`PR_SET_PDEATHSIG` Linux + thread `pid_exists` → `os._exit`).
- `skill_generator.py` : crée `skills/<nom>/` (SKILL.md + schema.json commun + scripts/ + marqueur `.generated`) depuis un prompt + outils **en lecture seule** ; nom = slug strict, jamais d'écrasement ; `delete` n'efface **que** les dossiers `.generated`.
- `skill_prompts.py` : surcharge du prompt d'un skill (`data/skill_prompts.json`), ne touche ni `tools:` ni le schéma ; l'empreinte du prompt entre dans la clé de cache.

---

## 5. MCP (`mcp-one4all/`)

- `gateway/gateway_server.py` : **agrégateur FastMCP** (fastmcp 4) qui monte, derrière une seule connexion stdio, tous les serveurs déclarés par un `mcp.json` dans chaque sous-dossier de `Add-on-Mcp-Rag/` ; les outils gardent le préfixe du MCP enfant (`jira_jira_search_issues`, `outlook_list_messages`…).
  Format `mcp.json` : `{"servers":{"<nom>":{"command":"python3","args":["server.py"],"cwd":".","env":{"VAR":"${VAR}"}}}}` ; `python3` est résolu vers `Add-on-Mcp-Rag/.venv`. Ajouter un MCP = déposer un dossier + `mcp.json`. Démarrage lent (~80 outils montés).
- **Ne jamais lancer** `gateway/install_all.*` ni `install_config.py` : ils écrivent dans `~/.local/bin` et les configs utilisateur.
- Identifiants : un MCP authentifié sans config ouvre une **popup** (`Add-on-Mcp-Rag/.shared/credential_popup.py`, compat via `.shared/mcp_compat.py`) et n'écrit la config qu'après validation. Seuls les `*.example.json` sont versionnés. Mot de passe vide ⇒ erreur « No recommended backend was available » (repli sur le keyring système).
- `requirements-fastmcp4.lock.txt` = dépendances du venv MCP (utilisé par `launch.sh`).

Catalogue des MCP enfants et outils exposés (à recréer avec FastMCP : un `server.py` par dossier, décorateur `@mcp.tool`) :

| Dossier | Préfixe | Outils |
|---|---|---|
| `mcp-outlook` | `outlook_` | `check_connection`, `create_folder`, `find_folder_tool`, `get_message`, `list_direct_recipient_messages`, `list_folders`, `list_messages`, `move_message`, `search_messages`, `set_credentials(username,password,store)`, `sort_folder` ; config `config/exchange_mail_config.json` (Exchange/EWS) |
| `mcp-serveur-jira-confluence` | `jira_`, `confluence_` | Jira : `test_connection`, `search_issues(jql,maxResults)`, `get_issue`, `create_issue`, `update_issue`, `get_link_types`, `link_issues`, `delete_link`, `add_comment`. Confluence : `test_connection`, `create_page`, `create_page_from_file`, `create_page_with_images`, `update_page`, `update_page_from_file`, `move_page`, `get_page`, `get_page_children`, `search`, `search_pages_in_space`, `search_space_by_name`, `list_spaces`, `get_space`, `get_space_content`, `list_pages_in_space`, `parse_url`, `get_config`, `update_config`, `upload_image`, `replace_attachment`, `list_attachments`, `delete_attachment`, `download_attachment`, `download_page_images`, `get_image`, `get_image_macro`, `export_page`, `file_create|file_read|file_list` ; REST Jira/Confluence avec jeton, relance d'authentification (`auth_retry.py`) |
| `mcp-gitlab` | `gitlab_` | `test_connection`, `list_projects`, `get_project`, `list_issues`, `get_issue`, `list_merge_requests`, `get_merge_request`, `list_pipelines` (lecture seule) |
| `mcp-ssh` | `ssh_` | `list_hosts`, `manage_config`, `add_host`, `update_host`, `delete_host`, `reload_config`, `select_host`, `reset_selection`, `set_password`, `test_connection`, `exec`, `powershell`, `upload`, `download`, `list_dir` ; `config/ssh-config.json`, `known_hosts` (jamais versionnés) |
| `mcp-meteo` | `meteo_` | `search_city(query,count)`, `get_weather(latitude,longitude,unit,days)` ; logique dans `meteo_core.py` (stdlib, Open-Meteo, sans clé) |
| `mcp-opensearch` | `opensearch_` | lecture seule : `get_cluster_health`, `list_indices`, `get_index_mapping`, `search_logs(index,query,since,size)`, `count_documents`, `get_document` ; config coffre `url`/`username`/`password` (« - » = sans auth) |
| `mcp-prometheus` | `prometheus_` | lecture seule : `query_instant`, `query_range`, `list_alerts`, `list_targets`, `get_label_values` ; config coffre `url`/`token` (« - » = sans auth) |
| `mcp-sql` | `sql_` | lecture seule (SQLite/PostgreSQL via `pg8000`/MySQL via `PyMySQL`) : `list_tables`, `get_table_schema`, `read_query` ; un seul SELECT/WITH/EXPLAIN/SHOW, mots-clés d'écriture refusés + session READ ONLY côté moteur ; config coffre `dsn` (secret) |
| `mcp-slack` | `slack_` | lecture seule : `list_channels`, `get_channel_history`, `search_messages`, `get_user_info` ; config coffre `token` |
| (doc) | | `docs/MCP_PROFESSIONNELS.md` : configuration pas à pas en bash ET PowerShell (champs du coffre, vérification d'accès, DSN SQL Linux/Windows, Slack, Docker/kubectl, proxy, dépannage) |
| `mcp-containers` | `containers_` | lecture seule via les CLI `docker` / `kubectl` du poste : `list_containers`, `get_container_logs`, `get_container_info` (sans `Env`), `list_container_stats`, `list_images`, `list_kube_pods`, `list_kube_deployments`, `list_kube_events`, `get_kube_pod_logs` ; aucun secret |
| `multi-rag_dynamique` | `multi-rag_dynamique_` | `build_index`, `list_indexes`, `search_index`, `read_file`, `multi_search`, `grep_in_index` |
| `McpUI` | `McpUI_` | contrôle du bureau : `screen_info`, `capture_screen`, `mouse_move|click|scroll`, `keyboard_type|press|hotkey|type_in_window`, `focus_window`, `ui_context` ; en panne sans écran (statut rouge normal) |

**Ajout d'un MCP** (guide utilisateur `docs/AJOUTER_UN_MCP.md` ; champs du formulaire alignés par `.sg :is(input, select)` hauteur 32 px et `.sg-grid` calé en bas ; `gateway/mcp_manager.py`, `frontend/src/McpAddTile.jsx`, routes `_secure_route` `/api/mcps/info` GET, `/validate` `/add` `/remove` `/repair` POST ; erreurs `McpAddError` renvoyées en `{"error"}`) :
- Spécification `{kind: local|command|url, name (slug ^[a-z0-9][a-z0-9_-]{1,39}$), path/entry/args/venv(shared|own|none)/install, command/args, url/transport(http|sse)/headers, env}`. `local` : dossier copié (sans `.git .venv venv node_modules __pycache__`, ≤ 200 Mo) dans `mcp-one4all/Add-on-Mcp-Rag/<nom>/` ; fichier de démarrage auto (`server.py main.py mcp_server.py app.py index.js server.js`) ; Node ⇒ venv `none`. `command` : doit exister dans le PATH ou être absolue. `url` : `^https?://`.
- `validate` = `_probe` : `stdio_client` / `streamablehttp_client` / `sse_client` du SDK `mcp`, `initialize` + `list_tools`, `asyncio.wait_for` 45 s, stderr du MCP capturé (6 dernières lignes) en cas d'échec ; aucun effet de bord. `add` = copie → (venv propre : `python -m venv` du venv partagé + `pip install -r requirements.txt` ; partagé : pip dans le venv commun ; fichier `.deps-installed`, non sauvegardé) → revalidation dans le dossier définitif → `mcp.json` (droits 600 si env/headers) + `.dashboard-added.json` ; tout échec supprime le dossier. La réponse part dès que la revalidation dans le dossier définitif a réussi (`integrated: true`, outils renvoyés) : le contrôle d'état via l'agrégateur (`mcp_catalog.get_mcps(True)`, qui relance TOUS les MCP, parfois très lent) tourne ensuite dans un thread daemon (`_refresh_catalog`, 120 s max), jamais bloquant pour l'interface. `mcp.json` généré : local `{"command": "python3" | ".venv/bin/python" | "node", "args": [entry…], "cwd": "."}`, command idem avec la commande, url `{"url", "transport", "headers"}`.
- Mise à niveau de l'agrégateur (reprise du projet mcp-one4all d'origine) : `child_sleep.py` (middleware `ChildSleeper` : arrête un enfant stdio inactif depuis `sleep_after_s`, `sleep_exclude` exempte ; `install_snapshot` sert `tools/list` depuis `gateway/.tools_snapshot/<nom>.json` tant que l'enfant dort, empreinte = contenu des `.py` + `mcp.json`), `exposure_gate.py` (modes ask / disable, journal d'usage, droits `exposure_grants.json`), `injection_guard.py` (détection déterministe, modes off|flag|neutralize|block), `exposure_ctl.py` (pilotage), `relocate_venv.py` (shebangs du venv), `.shared/confirm_popup.py` (popup d'approbation). `gateway/exposure.json` du Dashboard : `tool_search: off`, `sleep_after_s: 60`, `sleep_exclude: [ssh, multi-rag_dynamique]`, `ask_servers: [ssh, McpUI]`, `ask_tools: [*delete*]`, `injection_guard.mode: off`, `usage_log: false`. `discover_manifests` : `command` relatif résolu depuis le dossier du MCP, `DASHBOARD_SKIP_MCPS` ; aucune synchronisation de dépendances au démarrage.
- Agrégateur `gateway_server.py` : `resolve_command(cmd, base)` (relatif contenant `/` ⇒ `abspath(base/cmd)`, sans `resolve()` car un venv est un lien), entrées `url` montées avec `StreamableHttpTransport`/`SSETransport(headers)`.
- `repair()` (après restauration) recrée venv/dépendances des MCP ajoutés `local` avec `install`. `.deb` : `build-deb.sh` supprime les dossiers portant `.dashboard-added.json` et échoue s'il en reste.
- **Contrôle d'injection de prompt** (`gateway/injection_guard.py` : `sanitize(obj)` récursif, `sanitize_text`, `SYSTEM_RULE`, `note`) : appelé sur chaque retour d'outil avant le LLM dans `runner.py` (skills) et `mcp_chat.py` (chat MCP) ; neutralise jetons de gabarit/balises d'outil, phrases d'injection FR/EN, caractères invisibles, images Markdown d'exfiltration ; compte renvoyé dans `injections_neutralisees`. Test : `gateway/tests/test_injection_guard.py` (unittest : 40 attaques à détecter, 29 contenus légitimes inchangés, reste de ligne retiré, faux jeton, performance) ; exclu des paquets .deb/MSI.
- Sauvegarde/restauration (`main.cjs`) : `BACKUP_FILES` (dont `vault.enc`, `secrets_index.json`, `window.json`) ; `MCP_CFG_FILES` = parties non protégées des configs MCP sauvegardées sous `mcpcfg/…` (`restoreMcpCfg`, liste fermée) ; `collectUserDirs()` ajoute `mcps/<nom>/…` et `skills/<nom>/…` ; restauration : archive de l'état actuel, `lockVault()` (POST `/api/vault/lock` AVANT toute écriture : sinon le coffre en mémoire écraserait `vault.enc` restauré), le coffre actuel n'est jamais supprimé si la sauvegarde n'en a pas, puis `restoreUserDirs()` (chemins validés) puis POST `/api/mcps/repair` avec le jeton.

**Plein écran** (`setupFullscreen(win)` dans `main.cjs`; au 1er lancement, sans `window.json` : plein écran et menu du haut jamais affiché) : événements `enter-full-screen`/`leave-full-screen` ⇒ `apply(on)` : plein écran = `setMenuBarVisibility(false)` + sondage 150 ms du curseur (`screen.getCursorScreenPoint`) : y ≤ 1 ⇒ barre visible, y ≤ 60 ⇒ maintenue, sinon cachée 2,5 s après ; persistance `gateway/data/window.json {fullscreen}` (non écrite pendant `close`) ; réappliqué au démarrage ; interrupteur ON/OFF « Afficher le menu de l'interface » (`.sb-sw`, `reveal`, défaut vrai, `window.json {menubar}`, IPC `menubar-get`/`menubar-set`, `dashboard.fullscreen.menubar`) : OFF = menu jamais affiché en plein écran, sondage du curseur inactif ; IPC `fullscreen-get`/`fullscreen-set`/évènement `fullscreen-changed`, exposés par `preload.cjs` (`dashboard.fullscreen.{get,set,onChange}`) ; `Sidebar.jsx` : section « Affichage », ligne `full` (icône quatre coins) en bascule ; quand `full` est vrai, `.sb-head` contient en plus une ligne `.sb-power` « Quitter le Dashboard » (icône éteindre rouge) → `window.dashboard.quit()` → IPC `app-quit` → `app.quit()`. `App.jsx` : effet plein écran (écoute `dashboard.fullscreen.onChange` + `resize`, délai 350 ms) → `fit(ts, P, S, Q, R, avail)` appliqué à `y/h` (avail = `innerHeight`) puis `x/w` (`innerWidth`). `margin = min(P)` ; `end = max(P+S)` ; écarts fixes = intervalles (a.P+a.S, b.P) entre deux tuiles a,b qui se chevauchent sur Q sans tuile intermédiaire, plus les zones sans tuile ; `f = (avail − 2·margin − fixe) / (end − margin − fixe)` borné ≥ 0,4 ; `map(c) = margin + (c − margin) + (f − 1)·(c − margin − fixe_avant(c))` ; tuile : `P = map(P)`, `S = map(P+S) − map(P)` (toutes les tuiles, mini comprises ; aucun calage de bord irrégulier : c'est le rôle du menu Alignement). Maps `before` (x,y,w,h d'avant) et `applied` (posés) : au redimensionnement on repart de `before` ; à la sortie du plein écran on restaure `before` pour les tuiles dont (x,y,w,h) = `applied` (non modifiées par l'utilisateur).

**État d'un MCP** (`mcp_catalog.py`) : *actif* = au moins un outil exposé par l'agrégateur, sinon *down* ; cache 60 s ; rouge aussi si coffre verrouillé ou programme absent (`REQUIRES`), exclu du chat (`mcp_chat._tools_of`), cache invalidé par `/api/vault/*`, `Sidebar.jsx` relit l'état au montage avec nouvel essai 5 s ; lecture seule depuis l'interface (les outils ne sont pas exécutables à la main).

---

## 6. Electron (`frontend/electron/`)

**`main.cjs`**
- `app.setPath("userData", <projet>/gateway/data/electron-profile)` **avant `ready`** (cookies/connexions des tuiles web) ; au 1er lancement l'ancien profil `~/.config/dashboard-frontend` y est copié (sans caches).
- Démarre la Gateway : `gateway/.venv`, `server.py --http`, **`detached`** (groupe de processus tué en bloc), env `DASHBOARD_TOKEN` (jeton aléatoire), `DASHBOARD_PARENT_PID`, `MAIL_PROVIDER`. À la fermeture : SIGTERM puis SIGKILL après 2 s. Au démarrage, tue les Gateways **orphelines** du projet (parent = init : SIGTERM puis SIGKILL — un calcul LLM ignore SIGTERM).
- `BrowserWindow` 1200×800, `webPreferences.preload`, `additionalArguments:["--dashboard-token=<jeton>"]`, `webviewTag:true`. En prod charge `dist/index.html` (`file://`), en dev `VITE_DEV_URL`.
- **IPC** : `invoke` `gateway-restart` (stop→start→attente→reload), `launcher-info|pick|run` ; `on` `notify(title,body)`, `term-open|write|resize|kill` (node-pty, renvoie `term-data`/`term-exit`), `lang-changed(lang,pref)`, `theme-changed(name)`, `llm-local-changed(model,gpu)`, `app-relaunch`, `eco-changed`, `transp-changed(on,level)`, `waves-changed`.
- **Lanceur** : cible = chemin absolu existant ou nom du PATH ; `spawn` **sans shell** ; `.desktop` via `gio launch` ; non exécutable via `shell.openPath` ; **jamais de commande libre venant de la page**.
- **Menus** (`i18n-main.cjs` = dictionnaire FR/EN propre, reconstruit sur `lang-changed` ; rôles standards suivent la langue système) : **Affichage** (Alignement `Ctrl+Maj+A`), **Thème, Sauvegarde, Fond, LLM et Langue ne sont PLUS dans la barre** : ils vivent dans le bloc Réglages (engrenage) du menu « + » (`Sidebar.jsx`, prop `display`) : radio des 5 thèmes, Ondulation PS3, Fusion, Mode économique, Transparence + curseur de seuil, Fond (`open-bg-panel`), Sauvegarde (IPC `backup-save|backup-restore` → zip via `fflate`, hors profil Electron), Moteur LLM (`open-llm-panel`), Langue (Automatique|Français|English). **Aide** (Didacticiel et informations). Les commandes vers la page passent par `webContents.send("dashboard-menu", {type,…})` (`align`, `theme`, `panel`, `reset`, `llm-panel`, `llm-local`, `llm-local-model`, `help`…).
- Notifications de bureau : `Notification` Electron.

**`preload.cjs`** (`contextBridge`) expose `window.dashboard` : `token`, `setTheme`, `setTransp`, `setLlmLocal`, `setLang`, `relaunch`, `restartGateway`, `notify`, `setEco`, `setWaves`, `term{open,write,resize,kill,onData,onExit}`, `launcher{pick,info,run}`, `platform`, `onMenu(cb)`. Les `<webview>` n'ont **pas** ce preload.

---

## 7. Interface (React)

### 7.1 Démarrage (`main.jsx`, `App.jsx`)
`main.jsx` monte `<I18nProvider><App/></I18nProvider>` et importe `style.css` puis `theme-zenith|lightning|mint|ember.css` (le thème par défaut « glass » est dans `style.css`).
`App.jsx` charge layout, workspaces, registry, thème, fond avec **réessais tant que la Gateway ne répond pas** (jamais de repli sur le défaut : il écraserait la sauvegarde). Défaut : une tuile `skill mail-prioritizer` en `(24,24,420×480)`.
Persistance : sauvegarde immédiate à la création/suppression/ouverture, ~300 ms après déplacement/redimensionnement, nouvel essai après 2 s si échec, écriture forcée à la fermeture (`fetch keepalive`). Tuiles **éphémères** (jamais sauvegardées) : `detail`, `tool`, `secret`.
1er lancement : tous les MCP du catalogue sont ajoutés au registre. `API = DEV ? "" : "http://127.0.0.1:8000"`. `secureCall` ajoute `X-Dashboard-Token: window.dashboard.token`.

### 7.2 Modèle de tuile (JSON dans `layout.json`)
```json
{ "id": "m-jira", "type": "mcp", "title": "jira", "x": 723, "y": 20, "w": 220, "h": 311, "z": 291,
  "color": "#…", "bg": "#…", "mcp": "jira", "prompt": {"rewritten":"…","limit":10,"allowWrite":false,"refresh":30},
  "chart": {"type":"bar","x":"status","y":"#","agg":"sum","filters":[{"col":"status","op":"≠","val":"Terminé"}],"sort":{"col":"key","dir":"asc"},"table":true} }
```
Types : `skill`, `mcp`, `url` (`<webview>`), `detail`, `tool`, `system`, `llmactivity`, `terminal`, `calendar`, `vault`, `secret`, `note`, `calc`, `skillgen`, `mail`, `launcher`, `health`, `weather`.
Ids stables : `s-<skill>`, `m-<mcp>` ou `m-<mcp>-<ts36>` (tuile supplémentaire), `u-<id>`, `d-<clé>`, `sys`, `llmact`, `cal`, `vault`, `skillgen`, `health`, `term-<ts36>`, `wx-<ts36>`, `launch-<…>`.

### 7.3 Cadre d'une tuile (`Tile.jsx`)
Canvas de tuiles **absolues**. En-tête : titre (double-clic = renommer, Entrée valide, Échap annule), ratio de zoom (tuile `url`), sélecteur de palette (`PalettePicker` : couleur du texte `color`, fond `bg`),
**icône graphique** (tuiles MCP uniquement, toujours visible, grisée tant qu'il n'y a pas de données ; `aria-pressed` quand active), agrandissement plein écran (état local, jamais sauvegardé), `×`.
Déplacement par l'en-tête (Pointer events + `setPointerCapture`, `body.interacting` coupe les `<webview>` pendant le geste), poignée triangulaire en bas à droite (redimensionnement, min 220×120 ; **mini-tuiles** lanceur/météo réglées : min 70×70, classe `.tile-mini`), survol = léger zoom, `onFocus` remonte `z`.
Reflet spéculaire qui suit le curseur via `--mx/--my` (coupé en mode économique). `RefreshPulse` (contexte) déclenche le « lever de soleil » du thème Braise à chaque vraie actualisation.

### 7.4 Catalogue des tuiles
- **skill** (`SkillTile`) : `GET /api/skills/<n>/run` ; délai d'actualisation (`refresh`, 0 = manuel, défaut `refresh_default`), bouton ↻, **✎ Prompt** (éditeur, « Enregistrer et relancer », « Réinitialiser »), cartes cliquables → tuile `detail`/`tool` ; notification mail urgent ; file LLM FIFO (`llmQueue.js` : un seul appel LLM à la fois).
- **mcp** (`McpTile`) : zone « Demande » (texte libre → **Reformuler** → valider → **Exécuter**), prompt enregistré = défaut relancé à chaque démarrage (lecture seule uniquement ; `allowWrite` ⇒ lancement manuel), « Actualiser toutes les N min », « Afficher N » (limite 1..200), cartes cliquables (détail), identifiants (`Credentials` : champs, « Uniquement pour cette tuile », Tester la connexion, jeton masqué enregistré après 800 ms de pause), notification Jira nouveau ticket, bandeau « MCP inactif ».
- **url** (`WebTile`) : `<webview>` ; `setZoomFactor` = largeur de tuile / 1280 px à chaque redimensionnement et navigation.
- **system** (psutil, intervalle, vue), **llmactivity**, **health** (Stop/Start Gateway, nettoyage des orphelins), **calendar** (jour/semaine, notification −10 min), **terminal** (xterm + node-pty), **vault/secret** (coffre déverrouillable ; `secret` = tuile éphémère), **note** (post-it, texte dans la tuile), **calc** (machine à états, pas d'`eval`), **mail** (client IMAP/POP3+SMTP complet), **skillgen** (générateur), **launcher** (icône aux couleurs du thème via variables `--lc/--lc2`, mini-tuile ; lancement → `useRefreshPulse()`), **weather** (image SVG, ville, température ; ⚙ ville + °C/°F ; clic = détail), **detail/tool** (`DetailView` : clés/valeurs, liens ouverts via `openExternal`).
- Notifications (`notify.js`) : prefs `dashboard-notify` `{on,mail,rdv,ticket}` (localStorage), dédoublonnage `dashboard-notified` (300 derniers), 1er passage = simple mémorisation (`newSince`) → pas de rafale.

### 7.5 Panneaux
`LlmPanel` (fenêtre « Moteur LLM », **ouverte au centre de l'écran**, déplaçable par sa barre de titre, recentrée tant qu'elle n'est pas déplacée ; fournisseur, URL, modèle, clé masquée, test, liste de modèles, LLM local 3B/1.5B, Vulkan, threads, délai d'actualisation par défaut) ; `NetworkPanel` (proxy : système/manuel/aucun, test) ; `BackgroundPanel` (dégradé `c1`,`c2`,`angle`) ; `InfoPanel` (didacticiel, §9).

### 7.6 Menu en capsule (`Sidebar.jsx`) — remplace l'ancien panneau « + »

Sélecteur de langue : section « Language » (libellé neutre) avec trois boutons-drapeaux seuls (`Flag.jsx` : drapeaux SVG fr/en ; globe = automatique), classes `.sb-flags`/`.sb-flag` ; mêmes drapeaux dans l'en-tête du didacticiel (`InfoPanel.jsx`).
Position : `fixed`, **à droite, centré verticalement** (`right:20px`). Trois états :
1. **Réduit** : pastille ronde 52 px, **mêmes classe et habillage que l'ancienne bulle** (`.add-bubble`, donc thémée), contenu « + ».
2. **Clic** : la capsule grandit **vers le haut et le bas** (transition `top`/`height`) jusqu'à la hauteur de son contenu (mesurée via `scrollHeight`, plafonnée à `innerHeight−40`, défilement interne sans barre), largeur 64 px, rayon 32 px, fond `--sb-bg`, colonne d'icônes 48 px collée au bord droit.
3. **Survol du rail** : largeur 272 px (s'élargit vers la gauche) ; libellés (opacité+translation), titres de section, **actions de ligne** (`⧉ − 🗑`, drapeau de langue) et **champs d'ajout** apparaissent.
Fermeture : la souris quitte la capsule → retour à « + » après 450 ms (annulé si elle revient ; **pas de fermeture pendant une saisie** dans un `input`/`select` de la capsule) ; aussi `×` en tête ou Échap. Démarre toujours réduite. Pas de bandeau pleine hauteur, rien n'est décalé ni masqué.
Contenu, dans l'ordre : (en tête, hors défilement, plein écran seulement : ligne rouge **Quitter le Dashboard**) → **Affichage** (interrupteur « Plein écran », visible seulement sous Electron : `window.dashboard.fullscreen`, puis case « Afficher le menu » en plein écran) puis **Écrans** (dans Réglages ⚙, juste après Affichage : boîtes 1..N + bouton `+`, voir 7.7) → **LLM** : **Moteur LLM · {actif}** (ouvre `LlmPanel` via l'évènement `open-llm-panel` ; pastille état vert/orange/rouge ; voyant rond d'état (`.sb-led`, vert/orange/rouge, comme avant) dans `.sb-llmico` ; **GPU** : pictogramme de puce électronique (`P.gpu`, `.sb-vk.chip`, pulsation douce) sur son coin quand le menu est réduit, puce de texte (`.sb-chip`) quand il est déployé (jamais les deux) : `gpuKind` = `on` (vert, « GPU actif »), `off` (orange, « CPU seul » : accélération non activée, calcul sur processeur), `bad` (rouge, « GPU absent » : demandé mais build llama.cpp CPU seul), `unknown` ; la raison complète est dans l'infobulle de la ligne ; un petit crayon (`.sb-edit`, `P.edit`) en fin de libellé signale que la ligne est modifiable (clic = réglages : moteur, modèle, GPU) + indicateur « GPU » au survol) → **MCP** (liste : ouvrir, `⧉` nouvelle tuile, `−` retirer, pastille verte/rouge d'état ; une seule ligne « ＋ Ajouter un MCP… » ouvre `McpAddTile` ; un MCP retiré du menu y est remis par le bouton `＋` de sa ligne dans « MCP intégrés ») → **Pages web** (liste, `−`, champ URL `normalizeUrl` http/https uniquement) → **Système** (Moniteur, Santé, Activité LLM) → **Notifications** (interrupteur général + Mail urgent / Rendez-vous / Ticket Jira, aria-pressed) → **Apps** (Agenda, Terminal, Coffre, Note, Calculatrice, Client mail, Météo, Lanceur) → **Skills** (＋ Générateur, liste, `−` retirer la tuile, `🗑` suppression définitive des skills `.generated` avec `confirm`) → **Aide** (ligne **« Didacticiel »** + drapeau FR/EN qui bascule la langue).
Boutons du menu : **jamais de cadre ni de fond de thème** (règles `.sidebar button.sb-item … !important`) ; seul le survol colore la ligne. Variables par thème : `--sb-bg --sb-fg --sb-muted --sb-hover --sb-accent --sb-line`. Mode économique : transitions coupées.
Dimensions : `--sb-w:68px` / `--sb-wide:272px`.

### 7.7 Écrans (jusqu'à 4)
`gateway/data/screens.json` (`/api/screens`) = `{count, active, saved: {n: tuiles}, looks: {n: {name, waves, transp, bg}}}` ; `layout.json`, `theme.json` et `background.json` restent ceux de l'écran ACTIF (compatibilité). Réglages > Écrans : une boîte (dessin d'écran + numéro) par écran, `+` pour en créer un (apparence de l'écran courant recopiée), `×` au survol de la dernière pour la supprimer (confirmation si elle a des tuiles). Basculer (clic ou `F1`..`F4`, `switchScreen` dans `App.jsx`) range les tuiles et l'apparence de l'écran quitté dans `saved`/`looks` et applique ceux de la cible ; mode économique et fusion des menus restent communs. Les couleurs d'une nouvelle tuile sont reprises des tuiles du même type des autres écrans. Inclus dans la sauvegarde (`screens.json`). L'ancienne fonction « Espaces de travail » a été retirée du menu.

### 7.7 bis Didacticiel de démarrage et Mode démo (`DemoTour.jsx`)
Chargé à la demande (`React.lazy`). Affiché quand `getLayout()` renvoie `null` (1re installation : on écrit `localStorage["dashboard-demo"]="on"`) ou quand cette clé vaut `"on"` ; l'évènement `open-demo` le lance. Une mise à jour (layout présent, clé absente) ne l'affiche pas. Réglage « Mode démo » = interrupteur du menu + > Réglages > Thème (écrit la clé, lance le didacticiel, évènement `demo-changed`). La case « Ne plus afficher au démarrage » écrit `"off"`.
**Écran virtuel** : conteneur `.demo-ov` opaque (`z-index` au-dessus de la fenêtre du coffre), fond copié du `body`, qui réutilise les VRAIS composants : `Tile` (horloge, météo, note, calculatrice sur la grille par défaut : marge 16, écart 12, colonne 220) avec état local (déplaçables, rien n'est enregistré) et le VRAI `Sidebar` piloté par la prop `demo={{open, cur}}` (aucune interaction : `pointer-events: none`, le menu réel est masqué par `body.demo-on`). Un faux curseur (`.demo-cur`) vise les éléments réels (mesure `getBoundingClientRect`) et les surligne (`.demo-hot`). 8 étapes : mode fenêtre (barre de menus simulée), menu +, plein écran, plein écran sans barre (la barre apparaît quand le curseur touche le haut), tuiles et options (palette, agrandir, redimensionner, renommer, fermer), écrans/MCP/pages web/skills, aide, « À vous de découvrir ». Textes FR/EN (`locales/en/g4.js`). Mode économique : curseur sans transition.

### 7.8 Alignement (`align.js`) — `Ctrl+Maj+A` : range les tuiles sur une grille sans chevauchement. Marge `MARGIN = 16`, écart `GAP = 12`. Après rangement par rangées (ordre de lecture, retour à la ligne), chaque rangée remplie à ≥ 60 % s'étire en largeur jusqu'à la marge droite (tuiles non mini ; lanceur/météo gardent leur largeur) et les rangées prennent toutes la même hauteur `max(h référence, (innerHeight − y0 − MARGIN − GAP·(n−1)) / n)` : bordures égales tout autour, même écart partout. C'est le SEUL endroit qui recale les bords ; le plein écran n'y touche pas.

### 7.9 Tableau et graphiques d'une tuile MCP (`DataChart.jsx`)
Source : `result.raw` (sinon `items[].fields`), **tronquée à `limit`** pour rester au même nombre que la liste affichée, recalculée à **chaque réponse** (lancement, ↻, auto, cache, changement de moteur LLM). Les anciennes données restent affichées pendant une relance. En-tête : « n lignes (sur total) · en cache · heure ».
- **Aplatissement client** (`flat`, profondeur 2) : objets `{name|displayName|value|emailAddress}` → libellé ; listes de scalaires jointes ; nombres/booléens en texte.
- **Typage de colonne** : `date` (regex ISO `^\d{4}-\d{2}-\d{2}(T…)?`), `number` (`^-?\d+([.,]\d+)?$`), sinon `text` — seuil **80 %** des valeurs non vides.
- **Filtres** `{col, op, val}`, ops `= ≠ < ≤ > ≥ ~` (`~` = contient) ; comparaison numérique/date/texte (insensible à la casse) selon le type ; valeur vide = ignoré.
- **Graphique** : `type` `bar|pie|line`, `x` = colonne de catégorie, `y` = `#` (nombre de lignes) ou colonne numérique avec `agg` `sum|avg|min|max`. Regroupement par valeur de `x` (dates tronquées au jour) ; barres/anneau triés par valeur décroissante, **> 10 → 9 + « … »** ; courbe triée par `x`.
- **Rendu SVG maison** : anneau (rayons 100/62, total au centre, légende valeur + %), barres à coins arrondis + dégradé + valeurs, courbe **lissée Catmull-Rom→Bézier** + aire en dégradé + points ; grille en pointillés, infobulles `<title>` ; animations d'entrée (`dc-grow`, `dc-pop`, `dc-draw`, `dc-fade`) coupées en mode économique.
- **Couleurs héritées du thème** : variables `--dc-1…--dc-8` (+ `--dc-grid`, `--dc-ink`, `--dc-gap`) définies dans `style.css` et surchargées par chaque `theme-*.css`.
- **Tableau** (≤ 200 lignes affichées) : clic sur l'en-tête = tri ▲ croissant / ▼ décroissant / aucun (texte `localeCompare(numeric)`, nombres, dates ; vides en bas ; enregistré dans `chart.sort`) ; **au survol d'une cellule, boutons `=` (garder) et `≠` (exclure)** qui ajoutent/basculent un filtre sans doublon (recliquer le même le retire, l'autre opérateur le remplace) ; bouton `⏷` d'en-tête = filtre vide sur la colonne ; en tuile agrandie le tableau occupe la hauteur disponible. Section « JSON brut » avec bouton **Copier**.

---

### 7.x Table des composants `frontend/src/` (un fichier = un rôle)

`landmarks.jsx` (monument SVG par pays, via `country_code` de la recherche Open-Meteo ou le nom du pays ; cathédrale pour la France, Big Ben, Colisée, torii, pagode, Taj Mahal, pyramides…, globe par défaut ; petite icône devant le nom de la ville de l'horloge), `XChart.jsx` (graphiques SVG, `sheet.xcharts`), `ChartWizard.jsx` + `sheet/charts.js` (assistant de graphique : 10 types, aperçu direct), `sheet/fnlist.js` (sélecteur ƒx), `gateway/excel_store.py` (dossier Excel `data/excel/`, routes `/api/excel*`, sauvegarde `excel/…`), `SheetTile.jsx` + `sheet/{engine,files,xls,xlsformula}.js` (Tableur ; `.xls` BIFF8 lu nativement avec formules décompilées : déversement/LET/LAMBDA/tables/noms locaux,  formules FR/EN, import/export xlsx/ods/csv, graphiques, impression ; `gateway/data/sheets/<id>.json`), `ReportTile.jsx` + `report/{model.js,blocks.jsx}` + `printHtml.js` + `gateway/report_data.py` (Rapport : KPI, courbes double axe, classement, répartition, tableau, entonnoir ; sources HTTP/MCP lecture seule/feuille/collé ; secrets `rpt:<id>:<en-tête>` ; `gateway/data/reports/<id>.json` ; routes `/api/reports/*`), `ChatTile.jsx` + `gateway/chat.py` (tuile Chat LLM : `/api/chat`, LLM seul ou MCP en lecture seule, points d'attente animés) · `debug.js` + `DebugPanel.jsx` (mode débogage, désactivé par défaut ; IPC `debug-collect|debug-save`, journal Gateway en tampon dans `main.cjs`) · tests `frontend/tests/*.test.mjs` (`npm test`) et `gateway/tests/` · `ClockTile.jsx` (horloge : ville + fuseau via la recherche météo, numérique ou cadran SVG, `tile.clock`, mini-tuile) · `App.jsx` (état : tuiles, registre, espaces, thème ; ouvre les tuiles ; passe `actions` à la capsule) · `Tile.jsx` (cadre commun : en-tête, déplacement, redimensionnement, bouton graphique, rendu par `type`) · `Sidebar.jsx` (capsule « + ») · `McpTile.jsx` / `SkillTile.jsx` / `DetailTile.jsx` (MCP : demande en langage naturel ; skill ; détail d'un élément) · `McpAddTile.jsx` (ajout d'un MCP : valider puis intégrer, liste documentée transport/venv) · `SkillGenTile.jsx` (générateur de skill) · `DataChart.jsx` (tableau + graphiques) · `WebTile.jsx` (`<webview>`) · `CalendarTile.jsx` (agenda Outlook) · `MailTile.jsx` (client mail IMAP/SMTP) · `WeatherTile.jsx` + `weatherIcons.jsx` (météo ; animations de survol CSS `.wx:hover .wx-*` : nuage `wx-arrive`+`wx-drift`, pluie `wx-fall` décalée, neige `wx-snow`, soleil `wx-spin`/`wx-shine`, éclair `wx-flash`, brouillard `wx-fog`, lune `wx-moonglow` ; coupées en mode économique seulement (`prefers-reduced-motion` ignoré)) · `LauncherTile.jsx` + `launcherIcons.jsx` (lanceur d'applications) · `SystemTile.jsx` (moniteur), `HealthTile.jsx` (santé / anti-orphelins), `LlmActivityTile.jsx` (activité du LLM) · `TerminalTile.jsx` (shell xterm/node-pty) · `VaultTile.jsx` + `SecretTile.jsx` (coffre chiffré et un secret; champ TOTP : `totp.js`, code 6 chiffres HMAC-SHA1 WebCrypto) · `SearchPalette.jsx` (recherche globale Ctrl/Cmd+K : tuiles, MCP, pages, skills, secrets sans mot de passe) · `NoteTile.jsx`, `CalcTile.jsx` · `LlmPanel.jsx` (réglages du moteur LLM) · `NetworkPanel.jsx` (proxy) · `BackgroundPanel.jsx`, `PalettePicker.jsx`, `WaveBackground.jsx` (fond, couleurs, vagues) · `InfoPanel.jsx` + `infoContent.js` (didacticiel) · `links.jsx` (liens cliquables) · `i18n.jsx` · `api.js` · `notify.js`, `refreshDefault.js`, `refreshPulse.js`, `llmQueue.js`, `useLlm.js`, `align.js`, `colors.js`, `main.jsx`.

Canaux IPC Electron non listés ailleurs : `launcher-pick`, `launcher-info`, `launcher-run`, `term-open`, `term-write`, `term-resize`, `term-kill` + évènements `term-data|term-exit`, `fullscreen-get`, `fullscreen-set` + `fullscreen-changed`, `gateway-restart`, `notify`, `theme-changed`, `transp-changed`, `lang-changed`, `llm-local-changed`, `eco-changed`, `waves-changed`, `app-relaunch`, `setup-retry` (Windows : page « Préparation en cours » de `ensureSetup`, `main.cjs`, qui suit `setup-status.json` écrit par `first-run.ps1` et relance la préparation).

## 8. Thèmes et rendu (CSS)

Cinq thèmes, `<html data-theme="…">`, choisis depuis le menu Electron « Thème » et sauvegardés (`theme.json`). Les fichiers `theme-*.css` sont chargés **après** `style.css` et le surchargent. Option **Fusion des menus** (menu + > Réglages, `fusion` dans `theme.json`, IPC `fusion-changed` / `dashboard.setFusion`, `App.jsx` → prop `fusion` de `Sidebar`) : menu « + » déployé = colonne d'icônes de sections (`blocks` dans `Sidebar.jsx`, même contenu que le mode classique, 10 sections : Affichage, Espaces, LLM, MCP, Pages web, Système, Notifications, Apps, Skills, Aide ; voyant LLM sur l'icône LLM ; le nombre d'éléments est une pastille dans le titre de la fenêtre) ; le survol (`onMouseEnter`, délai 90 ms, aucun clic ; survol de la pastille « + » ouvre aussi la capsule) ouvre une fenêtre (`.sbf-in`, 330 px) à la hauteur du bouton, fondue avec lui : deux couches `.goo` (`line` = contour, `fill` = remplissage) filtrées par `<filter id="sbf-goo">` (flou 3,5 px + contraste alpha 22/−9) contenant un cercle (`circ`, bouton, 40 px), une languette (`neck`, 40 px de haut : bord haut droit, coin haut droit de la fenêtre carré) et la fenêtre (`pane`, coins 20 px) ; la fenêtre grandit hors du bouton (transitions .32 s) et s'y replie ; position mesurée dans `useLayoutEffect` (`geo`), bornée à la fenêtre. Fermé = pastille « + » classique. Ascenseurs : jamais visible pendant l'animation (`.sbf-in` en `overflow:hidden`, classe `settled` 480 ms après le dernier changement de géométrie ⇒ `overflow-y:auto`, barre fine aux couleurs du thème) ; trop d'icônes pour la hauteur de la fenêtre ⇒ la colonne `.sbf-caps` (max-height 100vh − 40 px, boutons `flex:none`) défile sans ascenseur visible (fondu haut/bas, classe `over`), la languette suit le bouton (`offsetTop − scrollTop`) ; la fenêtre est bornée à l'écran. Thème : `--sbf-fill` (fond opaque, obligatoire par thème), `--sbf-lc` (contour, défaut = mélange accent/ligne), `--sbf-gc`/`--sbf-gr` (halo `drop-shadow`) ; au survol d'une icône : aucun fond/cadre, seule la couleur change (même rendu que souris dans la fenêtre) ; Ember anime ces variables (`@keyframes sbf-ember`, rouge → orange → jaune, halo) ; coupé par `data-eco="on"`. Options globales : `data-eco="on"` (mode économique : coupe flous, filtres, reflets, transitions ; **sauf** les deux effets Braise, brefs), `data-transp` + `--to` (opacité des tuiles), `waves` (ondulation PS3, `WaveBackground`).

| Thème (`name`) | Ambiance | Jetons clés |
|---|---|---|
| `glass` (défaut, « Liquid Glass ») | clair, verre dépoli, dégradé de fond | accent `#2b8a8d`, `--tile-bg`/`--tile-fg` par tuile, reflet `--mx/--my` |
| `zenith` | sombre, plat, bordures fines | `--zn-bg #0a0a0b --zn-card #17171a --zn-card-2 #1e1e22 --zn-border #2c2c31 --zn-fg #f4f4f5 --zn-muted #9a9aa3 --zn-primary #4361ee --zn-violet #a855f7` |
| `lightning` | clair plat, indigo | `--lt-ink #0e2748 --lt-navy #0a2447 --lt-cyan #5eead4 --lt-teal #00c2a8 --lt-blue #1e7bff --lt-orange #e8591a --lt-card-1 #fff --lt-card-2 #d3e8ee` |
| `mint` | menthe/indigo, quadrillage | `--mt-bg #b7e4e1 --mt-card #f3fbfa --mt-fg #2b2a66 --mt-teal #1a9a8e --mt-indigo #3e3b7c --mt-border #bfe0dd` |
| `ember` (« Braise ») | charbon, ambre/orange/rouge, angles peu arrondis | `--em-bg #14171b --em-card #1c2026 --em-card-2 #242931 --em-border #2c323b --em-fg #e9ebee --em-muted #8d95a1 --em-primary #f5b800 --em-warn #ff7a1a --em-bad #e5382d --em-ok #2fbf9b` |

Variables transverses à définir **dans chaque thème** : `--accent`, `--lc/--lc2` (lanceur), `--sb-*` (menu), `--dc-1…8` + `--dc-gap` (graphiques).

Palettes des graphiques : glass `#1f9aa0 #4f86f7 #f2994a #e5605f #8e7cc3 #4cb782 #e3b93c #c26fb4` · zenith `#4c6ef5 #2fbf9b #f5b800 #9775fa #f06595 #22b8cf #ff922b #94d82d` · ember `#f5b800 #ff7a1a #e5382d #2fbf9b #ffd24d #c2410c #8d95a1 #fb7185` · lightning `#00c2a8 #1e7bff #e8591a #0a2447 #5eead4 #12a67f #7aa7ff #e5484d` · mint `#1a9a8e #3e3b7c #f0a24a #d6455d #6b66c9 #57c7bd #e3b93c #9a7bd0`.

**Effets Braise** : au survol d'une tuile, liseré qui tourne (`em-spin`) ; à chaque actualisation, **lever de soleil** (`.tile-sun`, 3 s) : une lueur monte du bas (radial-gradient `#fff3b0→#ffcb2e→#ff7a1a→#e5382d`) puis **s'éteint sur place** (`transform-origin:50% 100%`, aucune remontée à la disparition ; base fixe). Cadre fixe découpé aux bords arrondis de la tuile (`clip-path`).
**Boutons** : en thèmes sombres, tous les boutons reçoivent bordure/fond de thème ; les éléments qui doivent rester nus (croix, boutons du menu, `.tile-btn`) sont exclus (`:not(.tile-close):not(.tile-btn)…`) et renforcés par `!important` au survol.
**Pastille Vulkan** (`.sb-vk`) : ondes concentriques (`vk-wave`) + halo vert (`vk-glow`) si actif ; dérive orange→rouge qui pulse (`vk-heat`) si OFF ; grise fixe si inconnu.
**Barre d'état** `.status.on|off|unknown` (vert/rouge/gris). Police : Inter variable embarquée (Geist/DM Sans selon thème, repli système).

---

## 9. i18n et aide

- `i18n.jsx` : `const t = useT(); t("Texte français")` — **la clé est le texte français** ; anglais dans `src/locales/en/*.js` (`core,info,g1,g2,g3,g4`, fusionnés par `index.js`). `{var}` pour l'interpolation, **jamais de concaténation de fragments** ; dates via `useI18n().locale`. Langue : `auto` (`navigator.language`) | `fr` | `en`, mémorisée en `localStorage` (`dashboard-lang`), changement immédiat ; en dev, la console signale les clés manquantes. Titres de tuiles par défaut = clés françaises affichées via `t(tile.title)`.
- **Non traduits** : erreurs renvoyées par la Gateway, prompts des skills.
- `InfoPanel.jsx` + `infoContent.js` : chapitres bilingues (`id`, `icon`, `imgs`, `fr/en{title,intro,points[]}`) + encadrés « Technologie utilisée » par chapitre ; chapitres : welcome, tiles, menu (capsule « + »), mcp, **charts** (tableau, tri, filtres `=`/`≠`, graphiques ; captures `chart-glass`, `chart-ember`, `chart-table`), skills, web, apps, system, secrets, themes (galerie), llm, data, lang, stack. **Une nouvelle fonction = un nouveau chapitre/encadré.**
- Captures `src/assets/tutorial/<fr|en>-<nom>.jpg` régénérables : `node scripts/mock-api.cjs &` (API factice, port 8765, données inventées), `node_modules/.bin/vite --config scripts/vite.shot.config.mjs &` (port 5199), `node_modules/.bin/electron --no-sandbox scripts/screenshots.cjs` (hors écran, profil temporaire ; `LANGS=fr` pour une seule langue). Layouts du mock : `chart` = 3 tuiles Jira (barres, anneau, courbe) pour chaque thème (captures `chart-<thème>`) ; `charttable` = une grande tuile avec tableau trié + filtre `≠` (capture `chart-table`). La capture `menu` ouvre la capsule (`.sb-bubble`) et simule le survol en injectant une feuille de style (le `:hover` ne se déclenche pas hors écran) ; la classe `.hov` de `.dc-cell` ne sert qu'à montrer les boutons `=`/`≠` sur cette capture.
- Tests d'interface : scripts jetables (Electron hors écran + `dispatchEvent(new PointerEvent(...))`) ; `sendInputEvent` sur fenêtre masquée est instable.

---

## 10. Lancement et paquet `.deb`

`launch.sh` : crée `gateway/.venv` + `pip install -r requirements.txt` (compile llama-cpp-python, quelques min) ; crée `mcp-one4all/Add-on-Mcp-Rag/.venv` + `requirements-fastmcp4.lock.txt` ; télécharge le GGUF 3B si absent ; `npm install` ; `npm run build` ; `exec npx electron .`. `launch.bat` : équivalent Windows (non testé).
`packaging/build-deb.sh [--bump patch|minor|major | --version X.Y.Z] [--no-build]` → `dist-deb/dashboard_<version>_<arch>.deb` ; contenu dans `/opt/dashboard` (Gateway, MCP, front compilé, Electron + node-pty + fflate) ; **jamais** `gateway/data`, modèles, venv, configs MCP réelles, `known_hosts`, skills `.generated` (garde-fou qui fait échouer le build). `postinst` : crée les 2 venv, compile llama-cpp-python, télécharge le **1.5B**, écrit `data/llm.json` (local 1.5b) s'il n'existe pas (`DASHBOARD_SKIP_MODEL=1` saute le modèle), donne le dossier à l'utilisateur (`SUDO_USER`/`PKEXEC_UID`/1er uid ≥ 1000), `chrome-sandbox` SUID root. `remove` garde données + modèles, `purge` efface tout. Commande `dashboard` (`--version`). **Icône sur le bureau** : à la fin de l'étape 4/4 du `postinst` (root seulement), copie de `/usr/share/applications/dashboard.desktop` dans le dossier Bureau du propriétaire (`XDG_DESKTOP_DIR` lu dans `~/.config/user-dirs.dirs`, repli `~/Desktop`), `Icon=` remplacé par le chemin absolu de `dashboard.svg`, `chmod 755`, `chown` propriétaire, `runuser -u <propriétaire> -- gio set <fichier> metadata::trusted true` (ignoré en cas d'échec) ; `DASHBOARD_NO_DESKTOP_ICON=1` saute l'étape ; `postrm` (`remove`/`purge` uniquement, pas `upgrade`) supprime `dashboard.desktop` du Bureau de chaque utilisateur de `/home` si `Exec=dashboard`.

**MSI Windows** (`packaging/windows/`, construit par la CI Windows, testé sous Windows 11 ; voir son `README.md`) : `build-msi.ps1` (sous Windows : `npm ci`, `npm run build`, copie par `robocopy` dans `dist-msi\stage` avec les mêmes exclusions et garde-fous que le .deb, binaire `node-pty` win32-x64 seul, puis `wix build -arch x64 -ext WixToolset.Util.wixext -ext WixToolset.UI.wixext -d LicenseRtf -d Version -d StageDir -d IconFile` → `dist-msi\Dashboard-<version>-x64.msi`) ; `dashboard.wxs` (WiX v4 : `Package Scope="perMachine"`, `UpgradeCode` fixe, `MajorUpgrade`, `Files` du dossier préparé sous `%LOCALAPPDATA%\Programs\Dashboard` par défaut (par machine : UAC ; `Config.Msi` impossible à créer pour un MSI par utilisateur sur un autre lecteur) (dossier ou lecteur au choix : assistant `ui:WixUI WixUI_InstallDir` sur `INSTALLFOLDER`, `INSTALLFOLDER=D:\Dashboard` en silencieux ; caches pip/TEMP redirigés vers `.cache` du dossier par `first-run.ps1`), raccourcis Menu Démarrer + Bureau vers `dashboard.cmd`, valeurs HKLM `InstallDir`/`GatewayVenv`/`McpVenv` relues à la désinstallation par `util:RemoveFolderEx` pour supprimer les venv sans toucher `gateway\data` ni `gateway\models`) ; `dashboard.cmd` (`--version`, lance `first-run.ps1 -Dir`, puis `electron.exe frontend`) ; `first-run.ps1` (Python 3.12.8 EMBARQUÉ : embeddable python.org SHA-256 épinglé, `python312._pth` supprimé, pip dézippé dans `Lib/site-packages`, livré dans `python\` ; `first-run.ps1` le copie après installation dans `gateway/.venv/Scripts` et `mcp-one4all/Add-on-Mcp-Rag/.venv/Scripts` avec marqueur `.embedded` — pas de module `venv`, `mcp_manager._clone_embedded` clone l'interpréteur pour un « venv propre » ; pip Gateway avec `--prefer-binary --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu`, pip MCP, `llm.json` 1.5b par défaut, `download_model.py 1.5b` sauf `DASHBOARD_SKIP_MODEL=1`, Vulkan automatique (GPU détecté par `Win32_VideoController`, outils manquants (SDK Vulkan, CMake, Build Tools C++) téléchargés par `winget` après accord demandé en console avant le démarrage d'Electron (refus = CPU), `CMAKE_ARGS=-DGGML_VULKAN=on`, repli roue CPU ; `DASHBOARD_VULKAN=0|1`) ; même logique dans `postinst` Linux (`Recommends: libvulkan-dev, glslc | shaderc` : accord = installation des recommandés par apt) ; `gpu_stats.py` lit aussi les compteurs Windows, marqueur `.setup-done` = VERSION) ; `dashboard.ico` (7 tailles, depuis `dashboard.svg`). **Construction sous Linux (Docker)** : `Dockerfile` (base `node:20-bookworm-slim` + `wixl python3 rsync dpkg-dev xz-utils zip unzip git curl file`, entrée `packaging/docker/entrypoint.sh` : `deb`, `msi`, `all`, `shell`, `versions`, projet monté dans `/src`, `.dockerignore` = `*` sauf l'entrée) ; `packaging/windows/build-msi.sh` copie `frontend` hors dépôt, `npm ci --ignore-scripts`, `npm_config_platform=win32 npm_config_arch=x64 node node_modules/electron/install.js` (Electron Windows), `npm run build`, prépare le dossier `stage` (mêmes exclusions/garde-fous que le .deb, `node-pty` prebuilds win32-x64 seuls, `dashboard.cmd` converti en CRLF), puis `find stage -type f | wixl-heat -p stage/ --directory-ref INSTALLFOLDER --component-group AppFiles --var var.StageDir` et `wixl -D Version -D StageDir=stage -D IconFile dashboard.wixl.wxs AppFiles.wxs` (chemins RELATIFS obligatoires, exécution depuis le dossier temporaire) → `dist-msi/Dashboard-<version>-x64.msi` (~133 Mo). `dashboard.wixl.wxs` : schéma WiX v3, `Package InstallScope="perUser"`, dossier `LocalAppDataFolder\Programs\Dashboard`, raccourcis Menu Démarrer + Bureau, pas de CustomAction (wixl ne gère pas `Directory`).

---

## 11. Vérifications (critères d'acceptation)

1. **Gateway** : `curl 127.0.0.1:8000/api/skills` → liste ; `/api/mcps/catalog` → clés des `mcp.json` ; une route protégée sans jeton → 403 ; `PUT /api/layout` avec un objet → 400.
2. **Skills** : `GET /api/skills/mail-prioritizer/run-heuristic` (avec `MAIL_PROVIDER=mock`) → JSON conforme à `schema.json`.
3. **MCP** : `/api/mcps?refresh=1` → jira/confluence/outlook/gitlab/ssh/meteo/multi-rag/McpUI ; McpUI rouge sans écran = normal.
4. **Front** : `npm run build` sans erreur ; l'app s'ouvre ; déplacer/redimensionner une tuile ; relancer → positions conservées (`layout.json`).
5. **Menu** : pastille « + » à droite, centrée ; clic → capsule en colonne d'icônes qui grandit haut/bas ; survol → libellés ; souris dehors → retour « + » ; aucune bordure sur la croix ; aucune duplication avec un autre menu.
6. **Tuile MCP** : demande → reformulation → exécution (lecture seule) ; icône graphique active ; tableau typé, tri par en-tête, `=`/`≠` depuis une cellule, 3 types de graphique aux couleurs du thème actif ; « JSON brut » copiable ; nombre = « Afficher ».
7. **Thèmes** : les 5 thèmes s'appliquent ; Braise : lueur qui monte puis s'éteint **sans remonter** ; Vulkan OFF : pastille qui dérive orange→rouge.
8. **LLM** : « Moteur LLM · … » ouvre la fenêtre **au centre** ; bascule distant/local ; repli signalé.
9. **i18n** : bascule FR/EN immédiate (drapeau du menu ou menu Langue) ; aucune clé manquante en console.
10. **Sécurité** : aucun secret dans le dépôt (`git ls-files | xargs grep -l ghp_`), `data/` et configs réelles ignorés, popup d'identifiants fonctionnelle, outils modifiants bloqués sans `allowWrite`.

---

## 12. Pièges connus

- `mcp<2` côté Gateway, fastmcp 4 côté MCP : **deux venv**, ne pas fusionner.
- Vite : `minify:false` (xterm) ; `base:"./"` ; Electron `.cjs`.
- Ids Exchange ~150 car. : toujours aliaser (`idN`) avant le LLM.
- Petit LLM (3B) : `summary` qui recopie le prompt, mails omis — non résolu ; garder les skills courts.
- `.canvas` : ne pas lui donner de marge pour le menu (la capsule flotte au-dessus).
- Les règles génériques de champs (`input {flex:1; padding…}`) étirent les cases à cocher : toute case dans un panneau ou une ligne doit être `flex:none` 16 px, sans padding ni fond.
- `pkill -f <motif>` peut tuer son propre shell : utiliser un motif entre crochets (`[m]ock-api`) ou des PID.
- Windows : `launch.bat` et `install.ps1` non testés.
- La Gateway écoute **127.0.0.1 uniquement** ; le jeton protège coffre, mail, LLM, identifiants.


## Alerte sonore

Bouton cloche dans l'en-tête des tuiles skill/mcp/calendar (`AlertButton.jsx`), réglage `tile.alert = {on, loop, sound}` persisté dans `layout.json`. `sound.js` : sons embarqués synthétisés en Web Audio (chime, alarm, sonar, beep, bell), lecture en boucle (1,6 s) jusqu'à acquittement ; les tuiles appellent `onProblem()` sur erreur, mail urgent, nouveau ticket Jira. Sons ajoutés : `gateway/sounds.py` + routes protégées `/api/sounds`, `/api/sounds/add|get|remove` (mp3/wav/ogg/m4a/flac, 2 Mo, nom assaini) dans `gateway/data/sounds/`, inclus dans les sauvegardes zip (`sounds/<fichier>`, `restoreSounds` dans `main.cjs`). Réglages globaux (panneau de la cloche) : `getSoundPrefs/setSoundPrefs/isSilenced` dans `sound.js`, localStorage `dashboard-sound` = `{muted, volume 0..1, dnd, from, to}` ; coupure générale ou plage « ne pas déranger » (peut passer minuit) = aucune alerte jouée ni relancée en boucle, volume appliqué aux sons synthétisés et aux fichiers ; l'aperçu ▶ reste audible. Charge GPU : `gateway/gpu_stats.py` (nvidia-smi / sysfs AMD, cache 1 s) exposé dans `/api/llm/activity` (`gpu`) et affiché par `LlmActivityTile.jsx` (pastille, %, mémoire, courbe) quand Vulkan est actif. Coffre verrouillé : `/api/vault/status` expose `locked_mcps`, `/api/mcps/{name}/run` répond 423 pour un MCP bloqué ; `VaultNotice.jsx` (`useLockedMcps`, `LockedNotice`, `StartupToggle`, localStorage `dashboard-vault-startup`, événement `vault-unlock-request` écouté par `UnlockGate.jsx`). Toute fenêtre flottante a une croix (`.win-x` pour le panneau de la cloche rendu en portail `position: fixed` borné à l'écran, la recherche et le coffre). Déclencheurs d'une tuile MCP : `tile.alert.rules = {down, keyword, min}` (`alertRules.js`, `resultTrigger` : mot dans le résultat, au moins N lignes, une alerte par changement de signature ; « MCP inactif » = transition up→down relue toutes les 2 min dans `McpTile.jsx`). Textes FR/EN dans `locales/en/g4.js`.

## Secrets dans le coffre

(`gateway/mcp_runtime.py`, `vault.py`, `UnlockGate.jsx`) : plus aucun mot de passe, jeton NI identifiant (serveur, URL, adresse mail, utilisateur, URL d'API LLM) en clair dans le projet : les champs de `mcp_runtime.CONFIGS` (outlook, jira, confluence, gitlab) sont tous protégés, un compte mail entier = une entrée `mailacct:<id>` (plus de `mail_accounts.json`), les URL d'API LLM = `llm:url:…`, le cache des résultats MCP vit en mémoire (dossier d'exécution), jamais sur disque. Aucune adresse ou nom d'entreprise/personne en dur dans le code (exemples = `example.com`). Mots de passe et jetons des MCP (outlook, jira, confluence, gitlab, profils de tuile, en-têtes/variables secrets d'un MCP ajouté), comptes mail et clés d'API LLM vivent dans `vault.enc` (entrées techniques de catégorie `__dashboard`, jamais listées) ; les fichiers de config ne gardent que les champs non secrets, `data/secrets_index.json` dit seulement QUELS secrets existent (aucune valeur). **Coffre verrouillé** : l'agrégateur ne monte pas ces MCP (`DASHBOARD_SKIP_MCPS`, lu par `discover_manifests`), les autres démarrent ; `UnlockGate` (fenêtre au démarrage, « Plus tard » possible) déverrouille/crée le coffre puis recharge l'interface. **Déverrouillé** : la Gateway écrit les configs complètes dans un dossier d'exécution (`/dev/shm`, 0700, `DASHBOARD_CONFIG_DIR`) que les MCP lisent et où ils écrivent leur popup d'identifiants ; un thread (`harvest`) envoie les secrets saisis au coffre et le reste au fichier du projet ; au verrouillage (manuel, 5 min d'inactivité) ou à l'arrêt le dossier est effacé. Premier déverrouillage = migration automatique des secrets encore en clair (`migrate`). `one4all_params` injecte tout cela ; `${VAR}` dans `headers`/`env` d'un mcp.json est résolu par l'agrégateur. Entrées système du coffre : zones lisibles (`name` = libellé, `url`, `username`, `note`), clé technique dans `key`, champs internes dans `data` (jamais exposés par `get`/`list`, lus par `secret_entry`) ; un compte mail met son mot de passe seul dans `password` (ancien format JSON converti à la lecture et par `migrate`) ; `SecretTile` n'en rend éditable que la valeur. Guide utilisateur d'intégration d'un MCP avec le coffre : `docs/AJOUTER_UN_MCP.md` § 6. `ssh` garde son trousseau système (aucun fichier en clair).


### Mise à jour sans re-téléchargement
`first-run.ps1` (Windows) et `postinst` (Linux) ne réinstallent les dépendances pip que si l'empreinte SHA-256 de `gateway/requirements.txt` ou de `requirements-fastmcp4.lock.txt` a changé (fichiers `.deps-gateway` / `.deps-mcp`) ou si les imports échouent ; le modèle LLM n'est téléchargé que si aucun `.gguf` n'existe. Le MSI ne supprime jamais les venv lors d'une mise à jour (`RemoveFolderEx` retiré ; `CleanAll` ne s'exécute qu'à la désinstallation). Front : `Tile` en `React.memo` (comparaison `tile` + `look`), tuiles lourdes et panneaux Info/LLM/didacticiel en `React.lazy`, sondages (`HealthTile`, `SystemTile`, `VaultTile`, `VaultNotice`, `SecretTile`) suspendus quand la fenêtre est masquée (`document.hidden`). La tuile Météo garde palette et × visibles (`.tile-wx`).


## Compléments

- `gateway/tls_certs.py` : certificats TLS locaux de la Gateway.
- `frontend/src/Boundary.jsx` : barrière d'erreurs React (`Soft` isole un composant fautif sans emporter la tuile).
- Tableur : `sheet/actions.js` (menu Outils / clic droit), `sheet/fn_extra.js` et `sheet/fn_math.js` (fonctions et lois), `sheet/xls.js` + `sheet/xlsformula.js` (lecture `.xls`), `sheet/memory.js`, `sheet/charts.js`.


**Mise à jour et fermeture** : le `prerm` du .deb (remove/upgrade) tue tout processus lancé depuis `/opt/dashboard` ; le MSI WiX v4 (`dashboard.wxs`) a `util:CloseApplication` (cible `electron.exe`, natif WiX) puis l'action `CloseApp` (WixQuietExec, sans console, ferme proprement la fenêtre d'Electron (6 s) puis force l'arrêt des processus du dossier d'installation ; `Win32_Process.ExecutablePath` sous le dossier d'installation) avant `InstallValidate`. `UnlockGate.jsx` floute et rend inerte `.sidebar` tant que la fenêtre du coffre est affichée (`html.vault-gate`).

## Tuile Rapport : actualisation, styles visuels, résilience des sources

- **Actualisation libre** (`frontend/src/report/model.js` : `REFRESH_PRESETS` = 5, 15, 30, 60, 240, 1440 min ; `REFRESH_MAX` = 10 080 min ; `everyMinutes(rep, dflt=30)`) : `refresh` vide = réglage du Dashboard (`refresh_default`, 30 min) ; toute durée saisie est respectée (« Autre durée… », plafond d'une semaine) ; 0 = manuelle. Options > « Actualisation automatique » (`ReportTile.jsx`). La barre affiche « actualisé toutes les N min ».
- **Styles visuels** (`REPORT_STYLES`, `styleOf(rep)`) : galerie de boutons (Papier classique, Pastel doux, Océan, Contraste, Nuit douce, Braise) qui règle seulement `style` (themed|paper) et `accent` ; les données ne changent jamais, chaque couleur reste modifiable.
- **Sources HTTP** (`gateway/report_data.py` `fetch_http`) : délai 20 s (connexion 5 s) ; `ca_file` facultatif = certificat de confiance .pem pour un service auto-signé (fichier existant exigé) ; `_explain` traduit les échecs en messages clairs (certificat inconnu, service arrêté, délai dépassé). En cas d'échec, la tuile garde les dernières données (bandeau orange) et réessaie toutes les 2 min si l'actualisation n'est pas manuelle.
- **Style « Ambre »** ajouté à `REPORT_STYLES` ; un rapport neuf utilise le style clair `paper` par défaut.
- **Champ « Autre durée »** : état local `refreshText` dans `ReportTile.jsx` (un champ vidé ne retombe plus à 1 ; resynchronisation au `onBlur`).
- **Explorateur « Données reçues »** (`report/DataExplorer.jsx`, helpers `outline` et `itemFields` de `model.js`) : arbre des objets/listes/valeurs de la réponse, boutons « Utiliser comme lignes » et « → Champ valeur / axe X / série / libellé / colonne », appliqués via `patchCfg`.
- **Aide contextuelle** : dictionnaire `HELP` de `ReportTile.jsx`, bulle `?` (`.rp-q`) dans chaque `Field`, bouton « Voir l'aide » sous une erreur de source et bouton « ? Aide » qui émet l'évènement `open-help` (écouté par `App.jsx`, ouvre le chapitre `report` de `InfoPanel`).
- **Graphique** (`report/blocks.jsx` Combo) : l'étiquette de la dernière valeur a un halo (`.rp-last`) et reste dans le cadre.
- Tests : `cd frontend && npm test` ; `cd gateway && .venv/bin/python -m unittest discover -s tests`.

## Compléments

- **Résilience réseau** : tout appel `requests` d'un MCP a un délai (`tests/test_network_timeouts.py`) ; une tuile MCP garde son dernier résultat pendant et après un échec ; pages web et météo se rechargent au retour du réseau (évènement `online`).
- **Écritures dans le coffre** : impossibles tant qu'il n'est pas descellé ; `useVaultSealed`/`SealedNotice` (`VaultNotice.jsx`) désactivent les boutons concernés (compte mail, clé d'API LLM, proxy manuel, identifiants MCP, variables d'un MCP ajouté, en-tête secret d'un Rapport). Tout nouveau formulaire qui écrit un secret doit les utiliser.
- **Client mail, affichage** : `mail/MailBody.jsx` + `mail/html.js` : HTML dans une iframe `sandbox` sans scripts, CSP `default-src 'none'`, images distantes bloquées jusqu'au clic « Afficher les images », images intégrées (`cid:`) recopiées en `data:` par `mailclient._body` ; bouton « Texte seul ».
- **Panne réseau** : `NetError.jsx` + `net.js` (`isNetworkError`) affichent une image « Réseau coupé ou service injoignable » dans les tuiles connectées (mail, agenda, MCP, skill, météo, chat, rapport, page web).
- **Client mail, fournisseurs** : `mail/presets.js` remplit IMAP/POP/SMTP pour Gmail, Orange/Wanadoo et Free (modifiables) ; adresse retirée = réglages retirés.
- **Non-régression** : `./test.sh` (Linux) teste une copie temporaire sans accès Internet : tests Gateway, interface et MCP, API réelle (`tests/smoke_api.py`), agrégateur, build, parcours FR/EN des écrans (`frontend/scripts/smoke.cjs`), cohérence. À lancer avant tout build ; une nouvelle fonction ajoute sa vérification.
- **Rapport, formats** : listes d'objets, CSV, NDJSON (journaux), dictionnaire d'éléments de même forme (une ligne par clé), colonnes séparées (`labels` + `values`) : `normRows`/`findRows`/`parsePaste` (`report/model.js`) et `_ndjson` (`report_data.py`).
- **Rapport, exemples** : `demoReport` (ventes) et `opsReport` (exploitation informatique), boutons « Exemple ventes » / « Exemple informatique ».
- **Client mail, rédaction** : éditeur mis en forme `mail/Editor.jsx` (gras, italique, souligné, listes, lien ; collage en texte, dépôt refusé) ; le message d'origine n'entre JAMAIS dans la zone de saisie (iframe `sandbox=""`, joint à l'envoi par `mail/compose.js`) ; `mailclient._build` envoie texte + HTML, images `data:` en pièces `cid:`.
