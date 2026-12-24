# MCP professionnels livrés : configuration (Linux et Windows)

Cinq MCP sont livrés avec le Dashboard, tous en **lecture seule** : `opensearch`, `prometheus`, `sql`, `slack`, `containers`.
Ce guide dit comment les configurer et comment vérifier l'accès, **sous Linux (bash) comme sous Windows (PowerShell)**.
La tuile « Terminal » du Dashboard ouvre bash (ou votre shell) sous Linux et **PowerShell** sous Windows : les commandes
ci-dessous s'y collent telles quelles, dans la colonne de votre système.

## 1. Où saisir les identifiants

1. **Déverrouillez le coffre** (fenêtre au démarrage, ou tuile « Coffre »). Les identifiants vivent UNIQUEMENT dans le coffre
   chiffré : coffre verrouillé = MCP à identifiants non démarrés, avec un message qui le dit.
2. Menu **+** > MCP : ouvrez la tuile du MCP, puis dépliez **⚙ Paramètres de connexion** (champs ci-dessous ; case « Uniquement pour cette tuile » pour des identifiants propres à une tuile). Les secrets ne sont jamais
   réaffichés (seulement « enregistré » et 4 derniers caractères).
3. Cliquez sur **Tester la connexion** : l'outil de test du MCP est appelé pour de vrai (`opensearch_get_cluster_health`,
   `prometheus_list_targets`, `sql_list_tables`, `slack_list_channels`).

Un champ d'authentification inutile se renseigne avec un tiret **`-`** (« sans authentification »).

| MCP | Champs | Exemple |
|---|---|---|
| `opensearch` | URL, identifiant, mot de passe | `https://logs.exemple.fr:9200`, `lecteur`, `-` si aucune authentification |
| `prometheus` | URL, jeton Bearer | `http://prometheus.exemple.fr:9090`, `-` si aucune authentification |
| `sql` | chaîne de connexion (secrète) | voir §4 |
| `slack` | jeton | `xoxb-…` (§5) |
| `containers` | aucun | utilise `docker` et `kubectl` du poste (§6) |

## 2. Vérifier l'accès avant de saisir

Sous Windows PowerShell 5, `curl` est un alias d'`Invoke-WebRequest` : utilisez `Invoke-RestMethod` ou `curl.exe`.

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| OpenSearch (santé) | `curl -u lecteur:MOTDEPASSE https://HOTE:9200/_cluster/health` | `Invoke-RestMethod https://HOTE:9200/_cluster/health -Credential (Get-Credential lecteur)` |
| OpenSearch sans authentification | `curl https://HOTE:9200/_cluster/health` | `Invoke-RestMethod https://HOTE:9200/_cluster/health` |
| Prometheus (cibles) | `curl http://HOTE:9090/api/v1/targets` | `Invoke-RestMethod http://HOTE:9090/api/v1/targets` |
| Prometheus avec jeton | `curl -H "Authorization: Bearer JETON" http://HOTE:9090/api/v1/alerts` | `Invoke-RestMethod http://HOTE:9090/api/v1/alerts -Headers @{Authorization="Bearer JETON"}` |
| Port ouvert ? | `nc -vz HOTE 9200` | `Test-NetConnection HOTE -Port 9200` |

Si ces commandes échouent, le MCP échouera aussi : corrigez d'abord le réseau, le pare-feu ou le proxy (§7).

## 3. OpenSearch / Elasticsearch

- URL avec schéma et port (`https://hôte:9200`). Compte en **lecture seule** recommandé (rôle `read`).
- Outils : `get_cluster_health`, `list_indices`, `get_index_mapping`, `search_logs`, `count_documents`, `get_document`.
- `search_logs(index, query, since, size)` : `query` en syntaxe `query_string` (`level:ERROR AND service:api`), `since` =
  `now-15m`, `now-1h`, `now-1d`…, champ de date `@timestamp` par défaut.
- Certificat interne non reconnu : ajoutez l'autorité de certification au système (Linux : `update-ca-certificates` ;
  Windows : magasin « Autorités de certification racines de confiance »).

## 4. SQL (SQLite, PostgreSQL, MySQL/MariaDB)

La chaîne de connexion contient le mot de passe : elle est stockée comme un secret.

| Base | Linux | Windows |
|---|---|---|
| SQLite (chemin absolu) | `sqlite:////home/moi/donnees.db` (4 barres) | `sqlite:///C:/Users/moi/donnees.db` (3 barres, `/` et non `\`) |
| SQLite (relatif au Dashboard) | `sqlite:///donnees.db` | `sqlite:///donnees.db` |
| PostgreSQL | `postgresql://utilisateur:mdp@hôte:5432/base` | identique |
| MySQL / MariaDB | `mysql://utilisateur:mdp@hôte:3306/base` | identique |

**Caractères spéciaux du mot de passe** (`@ : / # ? %`) : encodez-les (`@` devient `%40`).

| Linux (bash) | Windows (PowerShell) |
|---|---|
| `python3 -c "import urllib.parse,sys;print(urllib.parse.quote(sys.argv[1],safe=''))" 'p@ss/word'` | `[uri]::EscapeDataString('p@ss/word')` |

Sécurité : une seule requête `SELECT` / `WITH` / `EXPLAIN` / `SHOW`, mots-clés d'écriture refusés, session ouverte en lecture
seule côté moteur. **Utilisez quand même un compte de base en lecture seule.** 500 lignes au plus par requête.

## 5. Slack

1. api.slack.com/apps > *Create New App* > *From scratch*.
2. *OAuth & Permissions* > *Bot Token Scopes* : `channels:read`, `groups:read`, `channels:history`, `groups:history`, `users:read`.
3. *Install to Workspace*, copiez le **Bot User OAuth Token** (`xoxb-…`) dans le champ Jeton.
4. Invitez le bot dans chaque canal à lire (`/invite @nom-du-bot`) : un bot ne lit que les canaux où il est membre.
5. `search_messages` exige un jeton **utilisateur** (`xoxp-…`, portée `search:read`) ; avec un jeton bot, l'erreur indique la portée manquante.

Vérification du jeton :

| Linux (bash) | Windows (PowerShell) |
|---|---|
| `curl -s -H "Authorization: Bearer xoxb-…" https://slack.com/api/auth.test` | `Invoke-RestMethod https://slack.com/api/auth.test -Headers @{Authorization="Bearer xoxb-…"}` |

## 6. Conteneurs (Docker et Kubernetes)

Aucun identifiant dans le Dashboard : le MCP lance les commandes `docker` et `kubectl` **déjà configurées** du poste, en lecture
seule (`ps`, `logs`, `inspect` sans variables d'environnement, `stats`, `images`, `get pods|deployments|events`, `logs`).

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| Docker présent ? | `command -v docker && docker ps` | `Get-Command docker; docker ps` |
| Droits Docker | `sudo usermod -aG docker $USER` puis reconnexion | Docker Desktop démarré (moteur « Running ») |
| kubectl présent ? | `command -v kubectl` | `Get-Command kubectl` |
| Contexte Kubernetes | `kubectl config current-context` | `kubectl config current-context` |
| Accès au cluster | `kubectl get pods -A` | `kubectl get pods -A` |

Les deux commandes doivent être dans le `PATH` **de l'utilisateur qui lance le Dashboard**. Sous Windows, après une installation,
fermez et rouvrez le Dashboard (le `PATH` n'est relu qu'au démarrage).

## 7. Proxy d'entreprise

Les MCP HTTP (OpenSearch, Prometheus, Slack) suivent les variables d'environnement de proxy du système. Définissez-les AVANT de
lancer le Dashboard (ne mettez jamais de mot de passe de proxy dans un fichier du projet).

| | Linux (bash) | Windows (PowerShell) |
|---|---|---|
| Pour la session | `export HTTPS_PROXY=http://proxy:3128 NO_PROXY=localhost,127.0.0.1,.interne` | `$env:HTTPS_PROXY="http://proxy:3128"; $env:NO_PROXY="localhost,127.0.0.1,.interne"` |
| Permanent | ajouter les `export` à `~/.profile` | `[Environment]::SetEnvironmentVariable("HTTPS_PROXY","http://proxy:3128","User")` |

Sous Windows, le proxy système configuré dans Windows est aussi pris en compte.

## 8. Dépannage

| Message | Cause | Action |
|---|---|---|
| « Le MCP « x » ne démarre pas : le coffre n'est pas déverrouillé » | coffre verrouillé | déverrouiller le coffre (bouton dans la tuile) |
| « x non configuré (champs manquants : …) » | champ vide | renseigner le champ (ou `-` si sans authentification) |
| « service injoignable » | réseau, pare-feu, proxy, mauvaise URL | tester avec les commandes du §2 |
| « HTTP 401 / 403 » | identifiants ou droits insuffisants | vérifier le compte (lecture seule suffit) |
| « `docker` introuvable dans le PATH » | CLI absente | installer Docker / kubectl, rouvrir le Dashboard |
| « seules les requêtes SELECT… sont autorisées » | requête d'écriture | normal : le MCP est en lecture seule |
| « fichier SQLite introuvable » | chemin du DSN | voir les formes du §4 |

## 9. Skills d'exemple

- `alerts-digest` : alertes Prometheus actives classées par gravité.
- `containers-health` : conteneurs Docker arrêtés, en échec ou en redémarrage ; un clic ouvre le détail.

Menu **+** > Skills pour les ajouter. Ils s'appuient sur le LLM du Dashboard (local ou clé d'API).
