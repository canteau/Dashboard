// Contenu du didacticiel, FR et EN côte à côte (aucune clé de traduction à synchroniser).
// imgs : noms de captures (src/assets/tutorial/<langue>-<nom>.jpg, générées par scripts/screenshots).
// themeGallery : affiche la galerie des 5 thèmes.
export const THEME_SHOTS = [
  ["theme-glass", "Liquid Glass"], ["theme-zenith", "Zenith"], ["theme-lightning", "Lightning"], ["theme-mint", { fr: "Menthe", en: "Mint" }], ["theme-ember", { fr: "Braise", en: "Ember" }],
];

export const CHAPTERS = [
  {
    id: "welcome", icon: "👋",
    fr: { title: "Bienvenue", intro: "Ce dashboard est un tableau de bord modulaire fait de tuiles que tu places où tu veux. Chaque tuile est un petit outil : un skill qui tourne tout seul (tri de mails…), une demande libre à un MCP (Jira, Confluence, Outlook…), une page web, un terminal, une note, une calculatrice, un client mail…", points: [
      "Tout est local : l'application, la Gateway (Python) et le LLM embarqué tournent sur ta machine. Rien n'est envoyé ailleurs sauf si tu choisis un LLM distant ou une page web.",
      "Tout se règle depuis le menu « + » à droite, une capsule qui s'ouvre au clic (ajouter, retirer, ouvrir) et depuis les menus de la fenêtre (Thème, Fond, LLM, Langue, Aide).",
      "Ta disposition (position, taille, couleur de chaque tuile) est enregistrée automatiquement dans le dossier du projet et retrouvée au prochain lancement.",
      "Ce didacticiel suit l'ordre naturel : tuiles, menu +, MCP, skills, applications, thèmes, LLM, données. Utilise le sommaire à gauche ou les boutons Précédent / Suivant."] },
    en: { title: "Welcome", intro: "This dashboard is a modular board made of tiles you place wherever you like. Each tile is a small tool: a skill that runs by itself (mail triage…), a free-form request to an MCP (Jira, Confluence, Outlook…), a web page, a terminal, a note, a calculator, a mail client…", points: [
      "Everything is local: the app, the Gateway (Python) and the embedded LLM run on your machine. Nothing is sent elsewhere unless you pick a remote LLM or open a web page.",
      "Everything is managed from the “+” menu on the right, a capsule that opens on click (add, remove, open) and from the window menus (Theme, Background, LLM, Language, Help).",
      "Your layout (position, size and colour of every tile) is saved automatically in the project folder and restored at the next launch.",
      "This tutorial follows the natural order: tiles, + menu, MCPs, skills, apps, themes, LLM, data. Use the table of contents on the left or the Previous / Next buttons."] },
  },
  {
    id: "tiles", icon: "🧩", imgs: ["tiles"],
    fr: { title: "Les tuiles", intro: "Une tuile est une fenêtre flottante sur le canevas.", points: [
      "Déplacer : glisse l'en-tête de la tuile. Redimensionner : tire le triangle en bas à droite.",
      "Renommer : double-clic sur le titre (Entrée pour valider, Échap pour annuler).",
      "Couleurs : le bouton palette de l'en-tête règle la couleur du texte et du fond de cette tuile.",
      "Fermer : le × de l'en-tête. Fermer une tuile ne supprime ni un skill, ni un MCP, ni une page web : ils restent dans le menu « + ».",
      "Détail : tout élément affiché (un mail, un événement, un processus…) s'ouvre en cliquant dessus dans une tuile de détail. Échap ferme la tuile de détail la plus haute.",
      "Alignement : Affichage > Alignement (Ctrl+Maj+A) range les tuiles : mêmes bordures tout autour (haut, gauche, bas, droite), même écart entre chaque tuile, rangées étirées jusqu'aux marges. C'est le seul endroit qui recale les bords : ailleurs tes dispositions ne sont jamais modifiées.",
      "Les tuiles se rafraîchissent d'elles-mêmes quand elles sont de type skill, agenda ou mail ; avec le thème Braise, un lever de soleil orange l'indique."] },
    en: { title: "Tiles", intro: "A tile is a floating window on the canvas.", points: [
      "Move: drag the tile header. Resize: drag the triangle at the bottom right.",
      "Rename: double-click the title (Enter to confirm, Esc to cancel).",
      "Colours: the palette button in the header sets the text and background colour of that tile.",
      "Close: the × in the header. Closing a tile never deletes a skill, an MCP or a web page: they stay in the “+” menu.",
      "Detail: every displayed item (a mail, an event, a process…) opens in a detail tile when you click it. Esc closes the topmost detail tile.",
      "Align: View > Align (Ctrl+Shift+A) tidies the tiles: same borders all around (top, left, bottom, right), same gap between tiles, rows stretched up to the margins. It is the only place that realigns edges: elsewhere your layouts are never modified.",
      "Skill, calendar and mail tiles refresh by themselves; with the Ember theme an orange sunrise shows it."] },
  },
  {
    id: "menu", icon: "➕", imgs: ["menu"],
    fr: { title: "Le menu « + »", intro: "Une pastille « + » à droite de l'écran, centrée en hauteur. Elle se déploie en capsule, sans jamais masquer le dashboard :", points: [
      "Clic sur « + » : la pastille grandit vers le haut et le bas et affiche une colonne d'icônes. Survole-la : la capsule s'élargit et montre tous les libellés, les actions de chaque ligne (⧉ − 🗑) et les champs d'ajout. Quand la souris la quitte, elle redevient un « + ». × en haut ou Échap la referme.",
      "Moteur LLM : un clic ouvre la fenêtre des réglages, au milieu de l'écran. Le voyant rond indique l'état (vert = actif, orange = LLM local de secours, rouge = injoignable). À côté, le pictogramme de puce électronique est le GPU : vert = le LLM local utilise la carte graphique (Vulkan), orange = « CPU seul » (accélération non activée : calcul sur le processeur, plus lent ; l'activer dans les réglages), rouge = « GPU absent » (demandé mais ce build de llama.cpp est CPU seul : recompiler avec Vulkan et redémarrer). Menu déployé, une puce de texte remplace le pictogramme et l'infobulle de la ligne donne la raison. Le petit crayon en bout de ligne signale qu'elle est modifiable : un clic ouvre les réglages (moteur, modèle, GPU).",
      "MCP : un par ligne ; le nom ouvre la tuile, la pastille verte/rouge indique si le MCP répond, ⧉ ouvre une autre tuile du même MCP (avec son propre prompt), − le retire ; une liste permet d'en ajouter.",
      "Pages web : ajoute une adresse https:// ; la ligne est marquée quand la tuile est ouverte. Système, Écrans, Notifications (4 interrupteurs), Apps, Skills : voir les chapitres suivants.",
      "Affichage : « Plein écran » cache la barre de fenêtre et le menu du haut ; le menu réapparaît quand la souris touche le haut de l'écran. Un nouveau clic (ou F11) revient à l'affichage normal. Le choix est mémorisé et réappliqué à chaque démarrage. En plein écran, une ligne rouge « Quitter le Dashboard » (icône éteindre) apparaît en haut du menu pour fermer l'application. Les tuiles s'étirent (hauteur et largeur) pour garder, avec les bords haut, gauche, bas et droite, la même marge que dans le dashboard normal, tout en conservant les écarts entre tuiles ; en quittant le plein écran, tailles et positions d'avant reviennent.",
      "Aide : « Didacticiel » ouvre ce panneau, et le drapeau (au survol) change la langue immédiatement.",
      "Recherche globale : Ctrl+K (Cmd+K sous macOS) ouvre une barre de recherche. Tape quelques lettres pour trouver une tuile ouverte, une tuile à ajouter, un MCP, une page web, un Skill ou une entrée du coffre (nom, URL et identifiant seulement, jamais le mot de passe) ; ↑ ↓ pour choisir, Entrée ouvre, Échap ferme."] },
    en: { title: "The “+” menu", intro: "A “+” pill on the right of the screen, vertically centred. It unfolds into a capsule without ever hiding the dashboard:", points: [
      "Click “+”: the pill grows up and down and shows a column of icons. Hover it: the capsule widens and shows every label, each row's actions (⧉ − 🗑) and the add fields. When the mouse leaves, it goes back to a “+”. × at the top or Esc closes it.",
      "LLM engine: a click opens the settings window, in the middle of the screen. The round dot shows the state (green = active, orange = local fallback LLM, red = unreachable). Next to it, the chip-shaped pictogram is the GPU: green = the local LLM uses the graphics card (Vulkan), orange = “CPU only” (acceleration not enabled: computing on the processor, slower; enable it in the settings), red = “GPU missing” (requested but this llama.cpp build is CPU-only: rebuild with Vulkan and restart). When the menu is expanded, a text chip replaces the pictogram and the row tooltip gives the reason. The small pencil at the end of the row means it is editable: a click opens the settings (engine, model, GPU).",
      "MCP: one per line; the name opens its tile, the green/red dot tells whether the MCP answers, ⧉ opens another tile for the same MCP (with its own prompt), − removes it; a list lets you add more.",
      "Web pages: add an https:// address; the row is marked while the tile is open. System, Screens, Notifications (4 switches), Apps, Skills: see the next chapters.",
      "Display: “Full screen” hides the window frame and the top menu; the menu comes back when the mouse touches the top of the screen. Click again (or F11) to return to the normal display. The choice is remembered and reapplied at every start. In full screen, a red “Quit the Dashboard” row (power icon) appears at the top of the menu to close the application. Tiles stretch (height and width) to keep the same margin as in the normal dashboard to the top, left, bottom and right edges, while keeping the gaps between tiles; when leaving full screen, the previous sizes and positions come back.",
      "Help: “Tutorial” opens this panel, and the flag (on hover) switches the language instantly.",
      "Global search: Ctrl+K (Cmd+K on macOS) opens a search bar. Type a few letters to find an open tile, a tile to add, an MCP, a web page, a Skill or a vault entry (name, URL and user name only, never the password); ↑ ↓ choose, Enter opens, Esc closes."] },
  },
  {
    id: "mcp", icon: "🔌",
    fr: { title: "Les MCP : poser une question", intro: "Un MCP est un connecteur vers un outil (Outlook, Jira, Confluence, GitLab, SSH…). Sa tuile te laisse lui poser une demande en langage naturel.", points: [
      "Tu écris ta demande ; le LLM la reformule d'abord sans rien lire ni appeler, et tu valides la reformulation. Ensuite seulement il exécute.",
      "Lecture seule par défaut : seuls les outils qui lisent sont proposés au LLM. Créer, déplacer ou supprimer demande une autorisation explicite de ta part, à chaque fois.",
      "Les résultats sont présentés en cartes cliquables (détail dans une tuile) et mis en cache : un résultat récent n'est pas recalculé.",
      "Jira et Confluence demandent des identifiants : ils se saisissent dans la tuile, restent sur ta machine et ne sont jamais relus à l'écran.",
      "Tu peux ouvrir plusieurs tuiles du même MCP, chacune avec sa demande."] },
    en: { title: "MCPs: ask a question", intro: "An MCP is a connector to a tool (Outlook, Jira, Confluence, GitLab, SSH…). Its tile lets you ask it a request in plain language.", points: [
      "You write your request; the LLM first rewrites it without reading or calling anything, and you approve the rewrite. Only then does it run.",
      "Read-only by default: only tools that read are offered to the LLM. Creating, moving or deleting needs your explicit permission, every time.",
      "Results are shown as clickable cards (detail in a tile) and cached: a recent result is not recomputed.",
      "Jira and Confluence need credentials: you enter them in the tile, they stay on your machine and are never shown again.",
      "You can open several tiles for the same MCP, each with its own request."] },
  },
  {
    id: "promcp", icon: "🛰️",
    fr: { title: "MCP professionnels livrés", intro: "Exploitation et supervision, en lecture seule.", points: [
      "Cinq MCP professionnels sont livrés, tous en lecture seule : OpenSearch (logs), Prometheus (alertes, métriques), SQL (SQLite, PostgreSQL, MySQL), Slack et Conteneurs (Docker, Kubernetes).",
      "Configuration : déverrouille le coffre, ouvre la tuile du MCP, déplie « ⚙ Paramètres de connexion », saisis les champs puis « Tester la connexion ». Un tiret « - » signifie « sans authentification ». Les identifiants restent dans le coffre.",
      "SQL : une seule requête de lecture, mots-clés d'écriture refusés et session en lecture seule côté base ; prends quand même un compte en lecture seule. Conteneurs : utilise les commandes docker et kubectl déjà configurées sur le poste.",
      "Linux comme Windows : le guide docs/MCP_PROFESSIONNELS.md donne chaque commande de vérification en bash ET en PowerShell (la tuile Terminal est PowerShell sous Windows), avec les formes de chaîne SQL, le proxy et le dépannage.",
      "Deux skills d'exemple : alerts-digest (alertes Prometheus) et containers-health (conteneurs Docker)."] },
    en: { title: "Bundled professional MCPs", intro: "Operations and monitoring, read-only.", points: [
      "Five professional MCPs ship with the Dashboard, all read-only: OpenSearch (logs), Prometheus (alerts, metrics), SQL (SQLite, PostgreSQL, MySQL), Slack and Containers (Docker, Kubernetes).",
      "Setup: unlock the vault, open the MCP's tile, expand “⚙ Connection settings”, fill in the fields then “Test the connection”. A dash “-” means “no authentication”. Credentials stay in the vault.",
      "SQL: a single read query, write keywords refused and a read-only session on the database side; still use a read-only account. Containers: uses the docker and kubectl commands already configured on the machine.",
      "Linux and Windows alike: the guide docs/MCP_PROFESSIONNELS.md gives every check command in bash AND PowerShell (the Terminal tile is PowerShell on Windows), with SQL connection string forms, proxy and troubleshooting.",
      "Two example skills: alerts-digest (Prometheus alerts) and containers-health (Docker containers)."] },
  },
  {
    id: "addmcp", icon: "🧩",
    fr: { title: "Ajouter un MCP", intro: "Menu « + » > MCP > « ＋ Ajouter un MCP… ». Le MCP est d'abord TESTÉ pour de vrai, puis intégré à la Gateway à chaud, sans redémarrage.", points: [
      "Trois façons : un dossier local (copié dans le projet, intégration définitive, lancé en stdio), une commande stdio déjà installée (npx, uvx…, rien n'est copié) ou une URL IP:port (serveur à l'écoute en streamable-http ou SSE, rien n'est copié).",
      "1. Valider : le MCP est lancé (ou contacté), la session MCP est initialisée et ses outils sont listés. Rien n'est écrit sur le disque. En cas d'échec, la dernière sortie d'erreur du MCP est affichée.",
      "2. Intégrer : un dossier mcp-one4all/Add-on-Mcp-Rag/<nom>/ est créé avec son mcp.json ; l'agrégateur le monte tout seul (surveillance du dossier) et la Gateway vérifie qu'il est actif. En cas d'échec, tout est annulé : jamais de dossier à moitié intégré. Aucun écrasement d'un MCP existant.",
      "Environnement Python d'un MCP local : venv partagé de l'agrégateur (fastmcp déjà présent), venv propre (créé dans le dossier du MCP, requirements.txt installé) ou aucun (Node, binaire). La liste « MCP intégrés » affiche pour chacun le transport (stdio, ou HTTP/SSE avec son IP:port), le venv (partagé, propre, sans, distant) et l'origine (fourni ou ajouté). Seuls les MCP ajoutés sont supprimables (🗑).",
      "Sauvegarde : « Sauvegarder la configuration » inclut les MCP ajoutés (hors venv, recréés à la restauration), les skills générés, les tuiles et espaces, les thèmes, le coffre chiffré, les comptes mail et les profils MCP. Les secrets saisis sont dans le coffre chiffré, jamais en clair dans le mcp.json.",
      "MCP et coffre : tout nom de variable ou d'en-tête contenant token, secret, pass, api_key, auth, bearer, cookie ou credential est rangé automatiquement dans le coffre (entrée « MCP · variable… »), et le mcp.json ne garde que ${NOM}. Pour bien faire : lis tes identifiants dans des variables d'environnement (os.environ), jamais dans un fichier de ton MCP ; donne-leur de tels noms (MON_API_TOKEN, DB_PASSWORD…) ; ne mets aucun secret dans les arguments ni dans le code. Coffre verrouillé, le MCP n'est pas monté : déverrouille-le (menu « + » > Coffre de secrets) puis il démarre. Les valeurs se modifient dans la tuile Coffre (seule la valeur est éditable)."] },
    en: { title: "Add an MCP", intro: "“+” menu > MCP > “＋ Add an MCP…”. The MCP is first really TESTED, then integrated into the Gateway on the fly, with no restart.", points: [
      "Three ways: a local folder (copied into the project, permanent integration, run over stdio), an already-installed stdio command (npx, uvx…, nothing is copied) or an IP:port URL (server listening over streamable-http or SSE, nothing is copied).",
      "1. Validate: the MCP is started (or contacted), the MCP session is initialised and its tools are listed. Nothing is written to disk. On failure, the MCP's last error output is shown.",
      "2. Integrate: a mcp-one4all/Add-on-Mcp-Rag/<name>/ folder is created with its mcp.json; the aggregator mounts it by itself (folder watching) and the Gateway checks that it is active. On failure everything is rolled back: never a half-integrated folder. An existing MCP is never overwritten.",
      "Python environment of a local MCP: the aggregator's shared venv (fastmcp already there), its own venv (created in the MCP folder, requirements.txt installed) or none (Node, binary). The “Integrated MCPs” list shows for each one the transport (stdio, or HTTP/SSE with its IP:port), the venv (shared, own, none, remote) and the origin (built-in or added). Only added MCPs can be deleted (🗑).",
      "Backup: “Back up configuration” includes added MCPs (without venv, recreated on restore), generated skills, tiles and workspaces, themes, the encrypted vault, mail accounts and MCP profiles. Secrets you type live in the encrypted vault, never in clear in mcp.json.",
      "MCP and vault: any variable or header name containing token, secret, pass, api_key, auth, bearer, cookie or credential is automatically stored in the vault (entry “MCP · variable…”), and mcp.json only keeps ${NAME}. To do it right: read your credentials from environment variables (os.environ), never from a file in your MCP; give them such names (MY_API_TOKEN, DB_PASSWORD…); put no secret in arguments or code. With the vault locked the MCP is not mounted: unlock it (“+” menu > Secrets vault, or the start-up window), then it starts. Values are edited in the Vault tile (only the value is editable)."] },
  },
  {
    id: "charts", icon: "📈", imgs: ["chart-glass", "chart-ember", "chart-table"],
    fr: { title: "Tableau et graphiques d'un MCP", intro: "Quand la réponse d'un MCP est une liste (tickets, mails, pages…), son JSON devient un tableau filtrable et un graphique, sans rien reconfigurer.", points: [
      "L'icône graphique de l'en-tête de la tuile (près de ×) bascule entre la demande et la vue données ; la demande continue de tourner en arrière-plan.",
      "Les colonnes viennent du JSON brut de la réponse, typées automatiquement : nombre, date ou texte. Le JSON brut est conservé avec le résultat et consultable (bouton Copier).",
      "Chaque colonne se filtre avec =, ≠, <, ≤, >, ≥ ou ~ (contient) : comparaison numérique, par date ou textuelle selon le type.",
      "Trois graphiques : barres, anneau (camembert) et courbe. Tu choisis la colonne de catégorie et la valeur : nombre de lignes, somme, moyenne, min ou max d'une colonne numérique.",
      "Les données suivent le cycle de la tuile : à chaque réponse (lancement, actualisation, cache) et selon le nombre « Afficher ». Les couleurs reprennent celles du thème actif.",
      "Dans le tableau : clique sur l'en-tête d'une colonne pour trier (croissant, décroissant, aucun ; alphabétique, numérique ou chronologique). Au survol d'une cellule, = garde seulement cette valeur et ≠ l'exclut : le filtre s'ajoute tout seul, un second clic le retire. Tuile agrandie : le tableau occupe toute la hauteur.",
      "Le choix de colonnes, de filtres, de tri et de graphique est enregistré dans la tuile."] },
    en: { title: "MCP table and charts", intro: "When an MCP answer is a list (tickets, mails, pages…), its JSON becomes a filterable table and a chart, with no extra setup.", points: [
      "The chart icon in the tile header (next to ×) switches between the request and the data view; the request keeps running in the background.",
      "Columns come from the raw JSON of the answer and are typed automatically: number, date or text. The raw JSON is kept with the result and can be viewed (Copy button).",
      "Each column can be filtered with =, ≠, <, ≤, >, ≥ or ~ (contains): numeric, date or text comparison depending on the type.",
      "Three charts: bars, donut (pie) and line. You pick the category column and the value: row count, or sum, average, min or max of a numeric column.",
      "Data follow the tile's cycle: on every answer (run, refresh, cache) and according to the “Show” count. Colours follow the active theme.",
      "In the table: click a column header to sort (ascending, descending, none; alphabetical, numeric or chronological). Hover a cell: = keeps only this value and ≠ excludes it: the filter is added for you, a second click removes it. Enlarged tile: the table uses the full height.",
      "Your column, filter, sort and chart choices are saved in the tile."] },
  },
  {
    id: "knowledge", icon: "📚", imgs: [],
    fr: { title: "Bases de connaissances", intro: "Dépose des documents (texte, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images) : ils sont indexés en BM25 et conservés sur disque.", points: [
      "Menu « + » > Système > Bases de connaissances (ou Ctrl+K). Crée une base nommée, puis dépose les fichiers dans la zone pointillée ou clique pour les choisir (25 Mo maximum chacun).",
      "La recherche est lexicale (BM25), sans LLM : insensible aux accents, elle accepte pluriels et débuts de mot. Un clic sur un résultat ouvre le passage, un clic sur un document ouvre son texte indexé.",
      "Les images sont lues par OCR (tesseract à installer) ; un PDF scanné sans texte est signalé par ⚠. Les PDF demandent pypdf (installé avec la Gateway) ou pdftotext.",
      "Tout est dans gateway/data/knowledge/<base>/ (documents d'origine + index) : les index survivent aux redémarrages et sont inclus dans la sauvegarde / restauration.",
      "Pour interroger tes documents en langage naturel : ouvre la tuile du MCP « documents » (outils list_bases, search, read_passage, lecture seule) et pose ta question."] },
    en: { title: "Knowledge bases", intro: "Drop documents (text, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images): they are indexed with BM25 and kept on disk.", points: [
      "“+” menu > System > Knowledge bases (or Ctrl+K). Create a named base, then drop files in the dashed area or click to pick them (25 MB max each).",
      "Search is lexical (BM25), with no LLM: accent-insensitive, it accepts plurals and word beginnings. Click a result to open the passage, click a document to open its indexed text.",
      "Images are read by OCR (install tesseract); a scanned PDF with no text is flagged with ⚠. PDFs need pypdf (installed with the Gateway) or pdftotext.",
      "Everything lives in gateway/data/knowledge/<base>/ (original documents + index): indexes survive restarts and are included in backup / restore.",
      "To question your documents in natural language: open the “documents” MCP tile (tools list_bases, search, read_passage, read-only) and ask your question."] },
  },
  {
    id: "skills", icon: "🧠", imgs: ["skill", "skillgen"],
    fr: { title: "Les skills", intro: "Un skill est une recette figée : un objectif, des outils précis, un format de sortie strict. Exemple livré : mail-prioritizer, qui lit tes 10 derniers mails Outlook et les classe par priorité.", points: [
      "La tuile d'un skill s'actualise toute seule (délai réglable, 0 = manuel) et propose ↻ pour relancer. Elle indique l'âge du résultat et le LLM utilisé.",
      "✎ Prompt : voir et modifier le texte d'instructions du skill, puis « Enregistrer et relancer ». Seul le texte change : les outils autorisés, le nombre d'étapes et le format de sortie restent imposés. « Réinitialiser » rétablit l'original.",
      "Générateur de skill (menu +, section Skills) : donne un nom, colle ou écris un prompt (un exemple est proposé), coche les outils MCP présents puis valide. Le skill est créé et apparaît dans le menu +.",
      "Garde-fous : seuls des outils existants et en lecture seule sont acceptés ; un nom ne peut pas écraser un skill existant.",
      "Dans le menu + : clic sur le nom = activer, − = retirer la tuile (le skill reste), 🗑 = supprimer définitivement le dossier du skill (uniquement pour les skills générés, avec confirmation, irréversible).",
      "Sur un LLM local de petite taille, un skill prend environ 2 minutes ; un LLM distant est beaucoup plus rapide."] },
    en: { title: "Skills", intro: "A skill is a fixed recipe: one goal, specific tools, a strict output format. Shipped example: mail-prioritizer, which reads your last 10 Outlook mails and ranks them by priority.", points: [
      "A skill tile refreshes by itself (adjustable delay, 0 = manual) and offers ↻ to rerun. It shows the age of the result and the LLM used.",
      "✎ Prompt: view and edit the skill's instruction text, then “Save and rerun”. Only the text changes: allowed tools, step limit and output format stay enforced. “Reset” restores the original.",
      "Skill generator (+ menu, Skills section): give it a name, paste or write a prompt (an example is offered), tick the available MCP tools, then confirm. The skill is created and shows up in the + menu.",
      "Safeguards: only existing, read-only tools are accepted; a name cannot overwrite an existing skill.",
      "In the + menu: click the name = activate, − = remove the tile (the skill stays), 🗑 = permanently delete the skill folder (generated skills only, with confirmation, irreversible).",
      "On a small local LLM a skill takes about 2 minutes; a remote LLM is much faster."] },
  },
  {
    id: "web", icon: "🌐",
    fr: { title: "Pages web", intro: "Ajoute n'importe quelle adresse https:// dans le menu + : elle s'ouvre dans une tuile.", points: [
      "La page est affichée dans un navigateur intégré (beaucoup de sites interdisent les iframes). Tes connexions sont conservées entre les lancements, dans le dossier du projet.",
      "Le zoom s'adapte tout seul à la largeur de la tuile ; le ratio est affiché dans l'en-tête.",
      "Fermer la tuile garde l'adresse dans le menu + ; − l'enlève pour de bon."] },
    en: { title: "Web pages", intro: "Add any https:// address in the + menu: it opens in a tile.", points: [
      "The page is shown in an embedded browser (many sites forbid iframes). Your logins are kept between launches, in the project folder.",
      "Zoom adapts to the tile width by itself; the ratio is shown in the header.",
      "Closing the tile keeps the address in the + menu; − removes it for good."] },
  },
  {
    id: "apps", icon: "🧰", imgs: ["mail", "mailform", "launch-ember", "meteo-glass"],
    fr: { title: "Applications : note, calculatrice, mail, lanceur, météo", intro: "Section « Apps » du menu +. Chaque clic ouvre une nouvelle tuile : tu peux en avoir autant que tu veux.", points: [
      "Note post-it : texte libre enregistré avec la tuile.",
      "Calculatrice : clavier géré (chiffres, + − * /, Entrée, Échap, Retour arrière).",
      "Client mail : une tuile neuve demande quel compte afficher ou en crée un (adresse, mot de passe, IMAP ou POP3 avec serveur et port, SMTP avec sécurité). Les serveurs sont suggérés d'après ton adresse et la connexion est testée avant l'enregistrement.",
      "Il sait lire, écrire, répondre, transférer, supprimer (vers la corbeille en IMAP), marquer non lu, mettre une étoile, rechercher, déplacer vers un dossier (IMAP) et paginer. Un clic sur ⚙ Réglages modifie les serveurs si ton fournisseur change.",
      "POP3 : option « Rapatrier ». Cochée, ↻ copie les nouveaux mails sur ta machine puis les supprime du serveur ; décochée, la lecture se fait directement sur le serveur, rien n'est copié. IMAP ne rapatrie jamais rien.",
      "La mise en page s'adapte à la taille de la tuile : un volet, deux volets, ou dossiers + liste + message.",
      "Le compte (serveurs, adresse, identifiant, mot de passe) n'existe que dans le coffre chiffré : aucun fichier du projet ne le contient.",
      "Lanceur d'application : mini-tuile (icône + nom) qui démarre l'application pointée, choisie avec « Parcourir… » (exécutable, raccourci .desktop, document) ou tapée (nom de commande du PATH). L'icône se choisit dans une liste livrée avec le dashboard (ou reprend celle de l'application) et prend les couleurs du thème ; elle réagit comme les tuiles : halo au survol, contour tournant et lever de soleil à chaque lancement en thème Braise. Le lancement est fait par Electron, sans shell, uniquement pour la cible enregistrée dans la tuile.",
      "Horloge : l'heure d'une ville au choix, en numérique (24 h ou AM/PM) ou sur cadran, dans une mini-tuile. La ville se choisit avec ⚙ (fuseau donné par la recherche) ; le bouton 🕐 bascule cadran / numérique. Un petit monument du pays à gauche du nom de la ville (cathédrale pour la France, Big Ben, Colisée, torii, pyramides…). Menu + > Apps > Horloge.",
      "Rapport : tuile de tableau de bord de données configurable (indicateurs KPI, courbes/colonnes à double axe, classement, répartition, tableau, entonnoir). Les sources sont une API HTTP (JSON/CSV, jeton dans le coffre), un outil MCP en lecture seule, une feuille du Tableur ou du JSON collé. ⚙ Configurer pour ajouter des blocs, choisir les champs, l'actualisation automatique et le style (thème ou papier clair) ; Imprimer / PDF ; « Exemple » charge un rapport complet. Menu + > Apps > Rapport.",
      "Tableur : formules Excel (~430 fonctions FR/EN (lois statistiques, finance, ingénierie, base de données, REDUCE/SCAN/TAKE/VSTACK…), LET, LAMBDA, FILTER, SORT, XLOOKUP, références de tableaux, résultats qui se déversent), vérifiées contre les valeurs calculées par Excel sur des classeurs réels. L'import .xlsx/.xltx/.ods reprend les graphiques (barres, courbes, aires, secteurs, nuages), qui suivent les cellules. « 🗂 Dossier Excel » range les classeurs dans le dossier Excel du Dashboard (enregistrer, rouvrir, télécharger, supprimer) : il est sauvegardé et restauré avec le reste.",
      "Chat : tuile de discussion avec le LLM local, des points animés signalent la réponse à venir. Mode débogage (menu + > Diagnostic) : journal des erreurs et des appels, secrets masqués, copiable pour un rapport. Résilience : une erreur dans une tuile (ou dans un graphique importé) affiche un repli avec « Réessayer » / « Fermer la tuile » et ne plante jamais le Dashboard.",
      "Météo : mini-tuile avec une image (soleil, nuage, pluie, neige, orage…), le nom de la ville et la température. Au survol seulement, l'image s'anime : nuage qui arrive, pluie ou neige qui tombe, soleil qui tourne et brille, éclair, brouillard qui glisse, lune qui luit (coupé en mode économique). Le ⚙ de la tuile permet de chercher une ville et de choisir l'unité (Celsius ou Fahrenheit) ; le bouton °C/°F la change d'un clic. Un clic sur la tuile ouvre le détail : ressenti, humidité, vent, précipitations et prévisions sur 5 jours. Données : Open-Meteo, gratuit, sans compte ni clé.",
      "Santé de l'application : charge machine, CPU/mémoire de la Gateway, moteur LLM, processus MCP et orphelins. « Nettoyer les orphelins » les arrête ; « Stop / Start » arrête tout (Gateway, MCP, LLM) puis relance proprement et recharge la fenêtre.",
      "Écrans (menu + > ⚙ Réglages > Écrans) : jusqu'à 4 écrans, chacun avec ses tuiles et son thème. Le « + » à côté du dessin d'écran en crée un, un clic sur une boîte (ou F1 à F4) bascule, le « × » supprime le dernier.",
      "Didacticiel de démarrage et Mode démo : à la première installation, un écran virtuel présente le mode fenêtre, le plein écran (avec ou sans la barre du haut), les tuiles et leurs options, les écrans, MCP, pages web, skills et l'aide. Il réutilise les vrais menus et tuiles, mais rien n'est enregistré. Menu + > Thème > Mode démo le relance et le réactive à chaque démarrage.",
      "Notifications de bureau : mail urgent, rendez-vous dans 10 min, nouveau ticket Jira (réglables dans le menu +). Elles partent des tuiles ouvertes, sans doublon. Secrets : mots de passe et jetons des MCP, comptes mail et clés d'API ne sont gardés que dans le coffre chiffré ; au démarrage, une fenêtre demande le mot de passe maître et les MCP concernés ne démarrent qu'après. Coffre verrouillé : un MCP qui a un secret ne démarre pas et sa tuile le dit, avec un bouton pour déverrouiller ; la demande au démarrage se règle dans la tuile Coffre. Alerte sonore : le bouton cloche de l'en-tête d'une tuile Skill, MCP ou Agenda l'active en cas de problème (erreur, mail urgent, nouveau ticket), en boucle ou non, avec un son embarqué ou ajouté (mp3, wav, ogg…), sauvegardé avec la configuration. Le même panneau règle tous les sons : coupure générale, volume et plage « ne pas déranger » (qui peut passer minuit). Sur une tuile MCP, des déclencheurs au choix : le MCP devient inactif, un mot apparaît dans le résultat, ou le résultat compte au moins N lignes."] },
    en: { title: "Apps: note, calculator, mail, launcher, weather", intro: "“Apps” section of the + menu. Each click opens a new tile: you can have as many as you like.", points: [
      "Sticky note: free text saved with the tile.",
      "Calculator: keyboard supported (digits, + − * /, Enter, Esc, Backspace).",
      "Mail client: a new tile asks which account to show or creates one (address, password, IMAP or POP3 with server and port, SMTP with security). Servers are suggested from your address and the connection is tested before saving.",
      "It can read, write, reply, forward, delete (to Trash on IMAP), mark unread, star, search, move to a folder (IMAP) and paginate. ⚙ Settings edits the servers if your provider changes.",
      "POP3: “Download” option. Ticked, ↻ copies new mails to your machine then deletes them from the server; unticked, mails are read straight from the server and nothing is copied. IMAP never downloads anything.",
      "The layout adapts to the tile size: one pane, two panes, or folders + list + message.",
      "The account (servers, address, username, password) exists only in the encrypted vault: no project file contains it.",
      "App launcher: a mini tile (icon + name) that starts the pointed application, chosen with “Browse…” (executable, .desktop shortcut, document) or typed (a command name from PATH). The icon comes from a list shipped with the dashboard (or reuses the application's own) and takes the theme colors; it reacts like tiles do: glow on hover, rotating outline and sunrise at each launch in the Braise theme. Launching is done by Electron, without a shell, only for the target saved in the tile.",
      "Clock: the time in a city of your choice, digital (24 h or AM/PM) or on a dial, in a mini tile. Pick the city with ⚙ (time zone given by the search); the 🕐 button switches between dial and digital. A small landmark of the country appears left of the city name (cathedral for France, Big Ben, Colosseum, torii, pyramids…). Menu + > Apps > Clock.",
      "Report: a configurable data-dashboard tile (KPIs, dual-axis lines/columns, ranking, breakdown, table, funnel). Sources are an HTTP API (JSON/CSV, token in the vault), a read-only MCP tool, a Spreadsheet sheet or pasted JSON. Use Configure to add blocks, pick fields, auto-refresh and style (theme or light paper); Print / PDF; “Example” loads a complete report. Menu + > Apps > Report.",
      "Spreadsheet: Excel formulas (~430 FR/EN functions (statistical distributions, finance, engineering, database, REDUCE/SCAN/TAKE/VSTACK…), LET, LAMBDA, FILTER, SORT, XLOOKUP, table references, spilling results), checked against Excel's own computed values on real workbooks. Importing .xlsx/.xltx/.ods brings the charts (bars, lines, areas, pies, scatter) which follow the cells. “🗂 Excel folder” stores workbooks in the Dashboard Excel folder (save, reopen, download, delete): it is backed up and restored with everything else.",
      "Chat: a discussion tile with the local LLM, animated dots show the reply is coming. Debug mode (+ menu > Diagnostics): error and call log, secrets masked, copyable for a report. Resilience: an error in a tile (or in an imported chart) shows a fallback with “Retry” / “Close tile” and never crashes the Dashboard.",
      "Weather: a mini tile with an image (sun, cloud, rain, snow, thunderstorm…), the city name and the temperature. On hover only, the image animates: a cloud drifts in, rain or snow falls, the sun spins and shines, lightning flashes, fog slides, the moon glows (off in eco mode). The tile's ⚙ lets you search a city and pick the unit (Celsius or Fahrenheit); the °C/°F button switches it in one click. Clicking the tile opens the details: feels-like, humidity, wind, precipitation and a 5-day forecast. Data: Open-Meteo, free, no account or key.",
      "Application health: machine load, Gateway CPU/memory, LLM engine, MCP and orphan processes. “Clean up orphans” stops them; “Stop / Start” stops everything (Gateway, MCP, LLM), restarts cleanly and reloads the window.",
      "Screens (+ menu > ⚙ Settings > Screens): up to 4 screens, each with its own tiles and theme. The « + » next to the screen drawing creates one, click a box (or F1 to F4) to switch, the « × » deletes the last one.",
      "Startup tutorial and Demo mode: on first install a virtual screen walks through window mode, full screen (with or without the top bar), tiles and their options, screens, MCPs, web pages, skills and help. It reuses the real menus and tiles, but nothing is saved. Menu + > Settings > Theme > Demo mode relaunches it and re-enables it at every startup.",
      "Desktop notifications: urgent mail, meeting in 10 min, new Jira ticket (configurable in the + menu). They come from open tiles, never repeated. Secrets: MCP passwords and tokens, mail accounts and API keys are kept only in the encrypted vault; at startup a window asks for the master password and the MCPs concerned start only afterwards. Locked vault: an MCP that has a secret does not start and its tile says so, with a button to unlock; the startup prompt is set in the Vault tile. Sound alert: the bell button in the header of a Skill, MCP or Calendar tile turns it on for problems (error, urgent mail, new ticket), looping or not, with a built-in or added sound (mp3, wav, ogg…), saved with the configuration. The same panel sets all sounds: global mute, volume and a “do not disturb” time range (it may cross midnight). On an MCP tile, custom triggers: the MCP goes down, a word appears in the result, or the result has at least N rows."] },
  },
  {
    id: "sheet", icon: "🧮",
    fr: { title: "Tableur : formules, outils et graphiques", intro: "Le Tableur est une grille de cellules, comme Excel ou LibreOffice Calc : vous y rangez des nombres et du texte, puis vous faites calculer et dessiner le résultat. Ouvrez-le par le menu + > Apps > Tableur. Par exemple, un artisan y note ses ventes du mois et obtient le total et un graphique sans rien recopier.", points: [
      "Ouvrir et enregistrer. Le bouton 📂 ouvre les fichiers .xlsx, .xltx, .ods, .csv et les anciens .xls, avec leurs couleurs conditionnelles et leurs graphiques. Le bouton ⬇ enregistre en xlsx, ods ou csv. Si vous voulez garder vos classeurs au même endroit que le Dashboard, utilisez « 🗂 Dossier Excel ».",
      "Une formule est un calcul qui commence par le signe =. Tapez =SOMME(B2:B13) dans une cellule : elle affiche le total des cellules de B2 à B13 et se met à jour dès qu'une valeur change. Les noms de fonctions fonctionnent en français comme en anglais (SOMME ou SUM, RECHERCHEX ou XLOOKUP), et il en existe environ 430. Le bouton fx ouvre la liste par catégorie, avec une zone de recherche.",
      "Quand une formule renvoie plusieurs valeurs, elles s'étalent dans les cellules voisines. Exemple : =TRIER(A2:B20;2) affiche la liste complète classée selon la deuxième colonne, sans que vous ayez à recopier la formule.",
      "Le bouton 🛠 Outils regroupe les actions courantes ; le clic droit sur une cellule, un en-tête de colonne ou un en-tête de ligne les propose aussi. Pour les lignes et les colonnes, vous pouvez insérer, supprimer, dupliquer, masquer et ajuster la largeur. Pour les nombres, vous pouvez prendre la partie entière (12,7 devient 12), arrondir, multiplier, ou passer en pourcentage.",
      "Pour le texte, les outils mettent en majuscules, en minuscules ou en « Nom Propre », retirent les espaces en trop et les accents, ajoutent un préfixe ou un suffixe, ou remplacent un mot par un autre. Pour les données, vous pouvez supprimer les doublons, enlever les lignes vides, transposer, scinder une colonne, ou concaténer deux colonnes. Exemple : avec Prénom en A et Nom en B, l'outil Concaténer écrit en C la formule =A2&\" \"&B2 et vous obtenez « Marie Dupont ». Sur une cellule qui contient déjà une formule, l'outil l'enveloppe (par exemple =ARRONDI(…)) au lieu de la remplacer par une valeur figée.",
      "Créer un graphique, pas à pas. Un graphique est un dessin qui suit vos cellules : si une valeur change, le dessin change. Prenons l'exemple de six mois de ventes. 1) Tapez « Mois » en A1 et « Ventes » en B1, puis les mois en A2:A7 et les montants en B2:B7. 2) Sélectionnez A1:B7, titres compris, car la première ligne sert de nom aux séries. 3) Cliquez « 📊 Graphique » : l'assistant s'ouvre. 4) Choisissez le type : colonne pour comparer, ligne pour suivre une évolution, secteurs pour une répartition. 5) Vérifiez la plage de données, puis réglez « Séries en colonnes » et « Première ligne comme étiquette ». 6) Ajoutez un titre, les titres des axes et la légende. 7) Contrôlez l'aperçu, puis cliquez « Insérer ».",
      "Plusieurs séries. Si vous ajoutez une colonne « Charges » en C, sélectionnez A1:C7 : l'assistant crée deux séries. Dans la liste Séries, vous pouvez en renommer une, changer ses cellules, en ajouter ou en retirer. Pour comparer des ventes en euros et un nombre de clients, choisissez le type « Colonne et ligne » et affichez la série des clients sur l'axe Y de droite : les deux échelles restent lisibles.",
      "Une fois posé, le graphique se manipule directement. ✥ le déplace, la poignée en bas à droite le redimensionne, ✎ rouvre l'assistant, ⧉ le duplique et × le supprime. Le bouton ▤ affiche ou masque tous les graphiques. Les graphiques contenus dans un fichier Excel importé s'affichent et se modifient de la même façon.",
      "Quel type choisir ? Une colonne par mois pour comparer des valeurs ; une ligne pour une évolution dans le temps, avec les dates en première colonne ; des secteurs pour des parts d'un total, avec une seule série ; un nuage de points (XY) pour voir si deux grandeurs varient ensemble.",
      "Le Tableur gère aussi la mise en forme conditionnelle (une cellule devient rouge sous un seuil), les listes déroulantes de validation, les cellules fusionnées, le tri, les images, les noms définis et l'impression en PDF avec les graphiques. À savoir : le format .xls ne s'enregistre pas, et les graphiques créés avec l'assistant ne sont pas réécrits dans les exports xlsx et ods."] },
    en: { title: "Spreadsheet: formulas, tools and charts", intro: "The Spreadsheet is a grid of cells, like Excel or LibreOffice Calc: you store numbers and text, then let it compute and draw the result. Open it from the + menu > Apps > Spreadsheet. For example, a craftsman notes the month's sales and gets the total and a chart without copying anything.", points: [
      "Opening and saving. The 📂 button opens .xlsx, .xltx, .ods, .csv and legacy .xls files, with their conditional colours and charts. The ⬇ button saves as xlsx, ods or csv. To keep your workbooks next to the Dashboard, use “🗂 Excel folder”.",
      "A formula is a calculation that starts with the = sign. Type =SUM(B2:B13) in a cell: it shows the total of cells B2 to B13 and updates as soon as a value changes. Function names work in French and in English (SOMME or SUM, RECHERCHEX or XLOOKUP), and there are about 430 of them. The fx button opens the list by category, with a search box.",
      "When a formula returns several values, they spill into the neighbouring cells. Example: =SORT(A2:B20,2) shows the whole list ordered by its second column, without you copying the formula down.",
      "The 🛠 Tools button gathers the common actions; right-clicking a cell, a column header or a row header offers them too. For rows and columns you can insert, delete, duplicate, hide and adjust the width. For numbers you can take the integer part (12.7 becomes 12), round, multiply, or switch to a percentage.",
      "For text, the tools switch to UPPER, lower or Proper Case, remove extra spaces and accents, add a prefix or a suffix, or replace one word with another. For data, you can remove duplicates, delete blank rows, transpose, split a column, or concatenate two columns. Example: with First name in A and Last name in B, the Concatenate tool writes =A2&\" \"&B2 in C and you get “Marie Dupont”. On a cell that already holds a formula, the tool wraps it (for example =ROUND(…)) instead of replacing it with a frozen value.",
      "Creating a chart, step by step. A chart is a drawing that follows your cells: if a value changes, the drawing changes. Take six months of sales as an example. 1) Type “Month” in A1 and “Sales” in B1, then the months in A2:A7 and the amounts in B2:B7. 2) Select A1:B7, headers included, because the first row names the series. 3) Click “📊 Chart”: the wizard opens. 4) Pick the type: column to compare, line to follow a trend, pie for a breakdown. 5) Check the data range, then set “Series in columns” and “First row as label”. 6) Add a title, axis titles and the legend. 7) Check the preview, then click “Insert”.",
      "Several series. If you add a “Costs” column in C, select A1:C7: the wizard creates two series. In the Series list you can rename one, change its cells, add or remove one. To compare sales in euros with a number of customers, choose the “Column and line” type and show the customers series on the right-hand Y axis: both scales stay readable.",
      "Once placed, the chart is handled directly. ✥ moves it, the bottom-right handle resizes it, ✎ reopens the wizard, ⧉ duplicates it and × deletes it. The ▤ button shows or hides all charts. Charts contained in an imported Excel file display and edit the same way.",
      "Which type to pick? A column per month to compare values; a line for a trend over time, with dates in the first column; a pie for shares of a total, with a single series; an XY scatter to see whether two quantities move together.",
      "The Spreadsheet also handles conditional formatting (a cell turns red below a threshold), drop-down validation lists, merged cells, sorting, images, defined names and PDF printing with the charts. Good to know: the .xls format cannot be saved, and charts made with the wizard are not rewritten in xlsx and ods exports."] },
  },
  {
    id: "report", icon: "📈",
    fr: { title: "Rapport : graphiques depuis une API ou du JSON", intro: "La tuile Rapport dessine des indicateurs et des graphiques à partir de données qui ne sont pas dans une feuille. Une API est un service web qui renvoie des données quand on l'interroge ; le JSON est le format texte dans lequel ces données arrivent le plus souvent. Exemple : un responsable suit chaque mois le prix et le stock de son catalogue, fournis par l'API de son outil de gestion. Ouvrez la tuile par le menu + > Apps > Rapport.", points: [
      "Première étape : une source. Ouvrez ⚙ Configurer, puis l'onglet Sources, et ajoutez-en une. Quatre types existent : une API HTTP, un outil MCP en lecture seule, une feuille du Tableur, ou du JSON ou du CSV collé directement. Cliquez ⟳ Actualiser pour charger les données.",
      "Avec du JSON collé, vous pouvez essayer sans rien configurer. Collez par exemple {\"monthly\":[{\"month\":\"Jan\",\"price\":410,\"stock\":120},{\"month\":\"Fév\",\"price\":425,\"stock\":98}]}. Ici, « monthly » est une liste, et chaque élément est une ligne avec un mois, un prix et un stock. Un CSV fonctionne aussi, à condition que la première ligne contienne les titres. Le bouton « Exemple » charge un rapport complet que vous pouvez imiter.",
      "Avec une API, vous donnez l'adresse http ou https, la méthode (GET pour lire, POST si le service l'exige) et les en-têtes demandés. Les en-têtes secrets, comme Authorization ou une clé d'API, sont rangés dans le coffre chiffré : ils n'apparaissent jamais dans le fichier du rapport. La réponse peut être du JSON ou du CSV, jusqu'à 5 Mo.",
      "Deuxième étape : un bloc. Dans l'onglet Bloc, ajoutez un indicateur (KPI) avec son évolution, des courbes et colonnes sur deux axes, un classement, une répartition, un tableau ou un entonnoir. Choisissez la source, puis indiquez dans « Liste de lignes » où se trouve la liste dans le JSON, en séparant les niveaux par des points. Avec l'exemple ci-dessus, tapez monthly ; si la liste est plus profonde, tapez par exemple data.items.0.rows.",
      "Ensuite, désignez les champs. Pour un graphique mensuel, prenez month pour l'axe horizontal, puis price et stock comme séries : ce sont des chemins relatifs à une ligne. Chaque série a son type (courbe, aire ou colonne), son axe (gauche ou droite), son libellé, un préfixe ou suffixe comme $ ou %, et un format (compact, par exemple 12 k). Vous pouvez ainsi montrer le stock en colonnes et le prix en courbe sur le même bloc.",
      "Le rapport peut s'actualiser seul à intervalle régulier, suivre le thème du Dashboard ou adopter un fond papier clair, et s'imprimer en PDF. Un classeur du Tableur peut aussi servir de source : vous traçez alors vos blocs à partir de ses cellules, sans refaire de graphique."] },
    en: { title: "Report: charts from an API or JSON", intro: "The Report tile draws indicators and charts from data that is not in a sheet. An API is a web service that returns data when you query it; JSON is the text format in which that data most often arrives. Example: a manager follows the monthly price and stock of a catalogue, supplied by the API of their management tool. Open the tile from the + menu > Apps > Report.", points: [
      "First step: a source. Open ⚙ Configure, then the Sources tab, and add one. Four types exist: an HTTP API, a read-only MCP tool, a Spreadsheet sheet, or JSON or CSV pasted directly. Click ⟳ Refresh to load the data.",
      "With pasted JSON you can try things without any setup. Paste for example {\"monthly\":[{\"month\":\"Jan\",\"price\":410,\"stock\":120},{\"month\":\"Feb\",\"price\":425,\"stock\":98}]}. Here “monthly” is a list, and each item is a row with a month, a price and a stock. A CSV works too, provided its first row holds the headers. The “Example” button loads a complete report you can imitate.",
      "With an API you give the http or https address, the method (GET to read, POST if the service requires it) and the headers it asks for. Secret headers, such as Authorization or an API key, are kept in the encrypted vault: they never appear in the report file. The response can be JSON or CSV, up to 5 MB.",
      "Second step: a block. In the Block tab, add a KPI indicator with its change, dual-axis lines and columns, a ranking, a breakdown, a table or a funnel. Pick the source, then tell “Row list” where the list sits in the JSON, separating levels with dots. With the example above, type monthly; if the list is deeper, type for instance data.items.0.rows.",
      "Next, name the fields. For a monthly chart, take month for the horizontal axis, then price and stock as series: these are paths relative to a row. Each series has its kind (line, area or column), its axis (left or right), a label, a prefix or suffix such as $ or %, and a format (compact, for example 12k). You can therefore show stock as columns and price as a line in the same block.",
      "The report can refresh itself at regular intervals, follow the Dashboard theme or use a light paper background, and print to PDF. A Spreadsheet workbook can also be a source: you then build your blocks from its cells, without making a chart again."] },
  },
  {
    id: "system", icon: "📊",
    fr: { title: "Système, activité LLM, agenda", intro: "Trois tuiles de suivi.", points: [
      "Moniteur système : CPU, mémoire et principaux processus en temps réel ; un clic sur un processus ouvre son détail.",
      "Activité LLM : chaque appel au LLM (moteur, durée, erreurs, origine : quel skill ou quelle tuile).",
      "Agenda Outlook : tes rendez-vous du jour ou de la semaine, en liste ou en grille horaire, avec navigation ◀ ▶ et actualisation espacée (réglable) pour ménager le serveur."] },
    en: { title: "System, LLM activity, calendar", intro: "Three monitoring tiles.", points: [
      "System monitor: CPU, memory and top processes in real time; click a process to open its detail.",
      "LLM activity: every LLM call (engine, duration, errors, origin: which skill or tile).",
      "Outlook calendar: today's or this week's appointments, as a list or a time grid, with ◀ ▶ navigation and spaced (adjustable) refresh to spare the server."] },
  },
  {
    id: "secrets", icon: "🔐",
    fr: { title: "Terminal et coffre de secrets", intro: "Deux outils pour le quotidien technique.", points: [
      "Terminal : un vrai shell de ton système (Linux ou PowerShell) dans une tuile ; chaque clic en ouvre un nouveau.",
      "Coffre de secrets : mots de passe et notes chiffrés (AES-256-GCM, clé dérivée de ton mot de passe maître). Il se verrouille tout seul après 5 minutes d'inactivité ; les listes ne montrent jamais les mots de passe, il faut ouvrir l'entrée.",
      "Codes à usage unique (TOTP, la double authentification à 6 chiffres) : colle la clé fournie par le site (ou son adresse otpauth://) dans le champ « Clé TOTP » d'une entrée ; le code se calcule sur ton poste, se renouvelle toutes les 30 s et se copie d'un clic. La clé reste chiffrée comme un mot de passe.",
      "Le mot de passe maître n'est stocké nulle part : s'il est perdu, le coffre est irrécupérable.",
      "Protection contre l'injection de prompt : un mail, un ticket ou une page peut contenir des ordres cachés destinés à l'IA. Tout ce que renvoient les outils est traité comme une donnée non fiable : jetons de contrôle et phrases d'ordre (« ignore les instructions précédentes »…) sont neutralisés avant d'atteindre le LLM, qui reçoit aussi la consigne de ne jamais leur obéir. Les outils restent en lecture seule."] },
    en: { title: "Terminal and secrets vault", intro: "Two tools for technical daily work.", points: [
      "Terminal: a real shell of your system (Linux or PowerShell) in a tile; each click opens a new one.",
      "Secrets vault: encrypted passwords and notes (AES-256-GCM, key derived from your master password). It locks itself after 5 minutes of inactivity; lists never show passwords, you have to open the entry.",
      "One-time codes (TOTP, the 6-digit two-factor authentication): paste the key given by the site (or its otpauth:// address) into the “TOTP key” field of an entry; the code is computed on your machine, renews every 30 s and copies in one click. The key stays encrypted like a password.",
      "The master password is stored nowhere: if it is lost, the vault cannot be recovered.",
      "Prompt-injection protection: an email, ticket or page may hide orders aimed at the AI. Everything tools return is treated as untrusted data: control tokens and order phrases (“ignore previous instructions”…) are neutralised before reaching the LLM, which is also told never to obey them. Tools stay read-only."] },
  },
  {
    id: "themes", icon: "🎨", themeGallery: true,
    fr: { title: "Thèmes et affichage", intro: "Cinq thèmes, à choisir dans le menu + > Réglages (engrenage). Le changement est immédiat et mémorisé.", points: [
      "Liquid Glass (clair, verre dépoli), Zenith (sombre, cartes plates), Lightning (fond vert-bleu, gros panneaux arrondis, menus bleu nuit), Menthe (clair, panneaux plats, teal et indigo), Braise (charbon, ambre et orange).",
      "Braise a deux effets : un contour de braise qui tourne autour d'une tuile au survol, et un lever de soleil orange quand une tuile se rafraîchit.",
      "Transparence des tuiles (menu + > Réglages) : on/off et seuil de 10 à 85 %, valable dans tous les thèmes.",
      "Mode économique : coupe flou, reflets et animations pour moins de CPU/GPU (Braise garde ses deux effets).",
      "Ondulation d'arrière-plan style PS3 : fond animé, indisponible en mode économique (un message l'explique).",
      "Fusion des menus : le menu « + » devient une colonne d'icônes de sections ; le survol d'une icône ouvre une fenêtre à la hauteur du bouton (aucun clic), fondue avec lui (le contour de la fenêtre entoure le bouton). Elle reprend les couleurs du thème, avec un contour qui s'illumine dans Ember.",
      "Fond (menu + > Réglages) : dégradé personnalisé (couleurs et angle). Il ne s'applique qu'au thème Liquid Glass ; les autres thèmes imposent leur propre fond."] },
    en: { title: "Themes and display", intro: "Five themes, picked in the + menu > Settings (gear). The change is instant and remembered.", points: [
      "Liquid Glass (light, frosted glass), Zenith (dark, flat cards), Lightning (green-blue background, big rounded panels, navy menus), Mint (light, flat panels, teal and indigo), Ember (charcoal, amber and orange).",
      "Ember has two effects: a glowing ember outline turning around a tile on hover, and an orange sunrise when a tile refreshes.",
      "Tile transparency (+ menu > Settings): on/off and a 10 to 85 % level, available in every theme.",
      "Economy mode: turns off blur, reflections and animations for less CPU/GPU (Ember keeps its two effects).",
      "PS3-style animated background waves: unavailable in economy mode (a message explains why).",
      "Merged menus: the \"+\" menu becomes a column of section icons; hovering an icon opens a window level with the button (no click), fused with it (the window outline wraps around the button). It uses the theme colours, with an outline that lights up in Ember.",
      "Background (+ menu > Settings): custom gradient (colours and angle). It only applies to the Liquid Glass theme; the other themes enforce their own background."] },
  },
  {
    id: "llm", icon: "⚡",
    fr: { title: "Le LLM et Vulkan", intro: "Les skills et les MCP s'appuient sur un LLM. Menu LLM, ou clic sur la ligne « Moteur LLM » du menu +, pour ouvrir ses réglages.", points: [
      "LLM local embarqué (Qwen, plusieurs tailles, téléchargé une fois) : privé et hors ligne, mais lent sur CPU.",
      "LLM distant : OpenAI ou toute API compatible (Ollama, LM Studio, vLLM…). La clé API est enregistrée côté Gateway et jamais relue.",
      "LLM local de secours : si le LLM distant ne répond pas, le local prend le relais (voyant orange) ; désactivé, le voyant devient rouge.",
      "Vulkan : accélération GPU du LLM local (Linux uniquement : sous Windows le LLM local tourne sur le processeur et l'option n'est pas proposée). Changer le réglage ne demande pas de redémarrage si ton build de llama.cpp gère le GPU ; sinon il faut le recompiler avec Vulkan puis redémarrer l'application.",
      "Changer de moteur relance les skills un par un pour ne pas saturer le LLM."] },
    en: { title: "The LLM and Vulkan", intro: "Skills and MCPs rely on an LLM. Click “LLM engine” in the + menu (Settings or LLM section), to open its settings.", points: [
      "Embedded local LLM (Qwen, several sizes, downloaded once): private and offline, but slow on CPU.",
      "Remote LLM: OpenAI or any compatible API (Ollama, LM Studio, vLLM…). The API key is stored on the Gateway side and never shown again.",
      "Local fallback LLM: if the remote LLM does not answer, the local one takes over (orange indicator); disabled, the indicator turns red.",
      "Vulkan: GPU acceleration of the local LLM (Linux only: on Windows the local LLM runs on the CPU and the option is not offered). Changing the setting needs no restart if your llama.cpp build supports the GPU; otherwise rebuild it with Vulkan and restart the app.",
      "Changing engine reruns skills one by one so the LLM is not overloaded."] },
  },
  {
    id: "data", icon: "💾",
    fr: { title: "Données, sauvegardes, confidentialité", intro: "Tout vit dans le dossier du projet.", points: [
      "gateway/data/ contient ta disposition, tes MCP et pages web, ton thème, les réglages du LLM, le coffre chiffré, les comptes mail et les prompts personnalisés.",
      "Fichier > Sauvegarder crée un zip de ces données (il contient le coffre chiffré et la clé API : garde-le en lieu sûr) ; Restaurer le recharge.",
      "Les identifiants (Jira, Confluence, comptes mail, clé API) ne sont jamais versionnés.",
      "La Gateway n'écoute que sur 127.0.0.1, et les actions sensibles exigent un jeton généré à chaque lancement."] },
    en: { title: "Data, backups, privacy", intro: "Everything lives in the project folder.", points: [
      "gateway/data/ holds your layout, MCPs and web pages, theme, LLM settings, encrypted vault, mail accounts and custom prompts.",
      "File > Backup creates a zip of this data (it contains the encrypted vault and the API key: keep it safe); Restore reloads it.",
      "Credentials (Jira, Confluence, mail accounts, API key) are never versioned.",
      "The Gateway only listens on 127.0.0.1, and sensitive actions require a token generated at each launch."] },
  },
  {
    id: "lang", icon: "🌍",
    fr: { title: "Langue et raccourcis", intro: "L'interface existe en français et en anglais.", points: [
      "Automatique : la langue de ton système est détectée (français si elle commence par « fr », sinon anglais).",
      "Tu peux forcer Français ou English dans l'en-tête de ce panneau, en cliquant sur le drapeau du menu +, ou dans menu + > Réglages > Langue : le changement est instantané, sans rechargement.",
      "Sont traduits : l'interface, les menus et ce didacticiel. Ne le sont pas : les messages d'erreur venant de la Gateway et les prompts des skills (modifiables à ta guise).",
      "Raccourcis : Ctrl+Maj+A aligne les tuiles, Ctrl+B ouvre le nuancier du fond, Échap ferme la tuile de détail la plus haute."] },
    en: { title: "Language and shortcuts", intro: "The interface comes in French and English.", points: [
      "Automatic: your system language is detected (French if it starts with “fr”, otherwise English).",
      "You can force Français or English in this panel's header, by clicking the flag in the + menu, or in + menu > Settings > Language: the change is instant, no reload.",
      "Translated: the interface, the menus and this tutorial. Not translated: error messages coming from the Gateway and skill prompts (edit them as you like).",
      "Shortcuts: Ctrl+Shift+A aligns tiles, Ctrl+B opens the background palette, Esc closes the topmost detail tile."] },
  },
  {
    id: "stack", icon: "🛠️",
    fr: { title: "Pile technique (pour développeurs)", intro: "Les technologies du projet, d'un coup d'œil.", points: [
      "Interface : React 18.3 + Vite 5.4 (JavaScript, pas de TypeScript), CSS pur sans framework, composants fonctionnels et hooks ; i18n et état partagé via contextes React.",
      "Application de bureau : Electron 33 (Chromium + Node.js). Processus principal (electron/main.cjs, en CommonJS car package.json est en type module), pont sécurisé preload.cjs (contextBridge, contextIsolation activé, nodeIntegration désactivé), pages web dans des <webview>.",
      "Terminal : xterm.js + node-pty (pseudo-terminal natif). Archives : fflate. Polices : Inter Variable (@fontsource).",
      "Gateway : Python 3.10+, SDK MCP officiel (FastMCP, mcp < 2) en HTTP streamable sur 127.0.0.1:8000, routes REST ajoutées par @mcp.custom_route, jeton X-Dashboard-Token pour les routes sensibles.",
      "Outils MCP : projet mcp-one4all (fastmcp 4 / mcp 2.x) lancé en stdio dans son propre venv, volontairement séparé de celui de la Gateway (versions incompatibles).",
      "IA : llama-cpp-python (llama.cpp) avec modèles Qwen 2.5 GGUF Q4_K_M, ou toute API compatible OpenAI via httpx ; appels d'outils au format Hermes gérés à la main (le function-calling natif d'un 3B est trop peu fiable) ; sorties validées par jsonschema.",
      "Données : fichiers JSON dans gateway/data/ (écriture atomique), chiffrement AES-256-GCM + scrypt avec la bibliothèque cryptography, mail avec imaplib / poplib / smtplib, métriques avec psutil.",
      "Flux : tuile React → fetch REST (127.0.0.1:8000) → Gateway → LLM local ou distant ↔ outils MCP (stdio). Le front n'embarque aucune logique métier : changer un skill ne touche pas React.",
      "Électron ↔ page : IPC (ipcMain.handle / ipcRenderer.invoke, send / on) exposé par preload.cjs : thème, langue, terminal, lanceur, sauvegarde.",
      "Étendre : un skill = un dossier dans gateway/skills/ (SKILL.md + schema.json), sans code ; un thème = un fichier theme-*.css (variables + surcharges) ; un type de tuile = un composant dans Tile.jsx ; un texte = t(\"…\") + une entrée dans src/locales/en/.",
      "Distribution : paquet .deb (./packaging/build-deb.sh) versionné ; l'installation crée les venv Python, compile llama-cpp-python et télécharge le modèle 1.5B.",
      "Commandes : npm run build (front), npm run app (Electron), ./launch.sh (tout installer et lancer), ./packaging/build-deb.sh --bump patch (paquet)."] },
    en: { title: "Tech stack (for developers)", intro: "The project's technologies at a glance.", points: [
      "UI: React 18.3 + Vite 5.4 (JavaScript, no TypeScript), plain CSS with no framework, function components and hooks; i18n and shared state through React contexts.",
      "Desktop app: Electron 33 (Chromium + Node.js). Main process (electron/main.cjs, CommonJS because package.json is type module), secure bridge preload.cjs (contextBridge, contextIsolation on, nodeIntegration off), web pages in <webview>.",
      "Terminal: xterm.js + node-pty (native pseudo-terminal). Archives: fflate. Fonts: Inter Variable (@fontsource).",
      "Gateway: Python 3.10+, the official MCP SDK (FastMCP, mcp < 2) over streamable HTTP on 127.0.0.1:8000, REST routes added with @mcp.custom_route, X-Dashboard-Token header for sensitive routes.",
      "MCP tools: the mcp-one4all project (fastmcp 4 / mcp 2.x) started over stdio in its own venv, deliberately separate from the Gateway's (incompatible versions).",
      "AI: llama-cpp-python (llama.cpp) with Qwen 2.5 GGUF Q4_K_M models, or any OpenAI-compatible API through httpx; Hermes-format tool calls handled by hand (native function calling is too unreliable on a 3B); outputs validated with jsonschema.",
      "Data: JSON files in gateway/data/ (atomic writes), AES-256-GCM + scrypt encryption with the cryptography library, mail with imaplib / poplib / smtplib, metrics with psutil.",
      "Flow: React tile → REST fetch (127.0.0.1:8000) → Gateway → local or remote LLM ↔ MCP tools (stdio). The front carries no business logic: changing a skill never touches React.",
      "Electron ↔ page: IPC (ipcMain.handle / ipcRenderer.invoke, send / on) exposed by preload.cjs: theme, language, terminal, launcher, backup.",
      "Extend: a skill = a folder in gateway/skills/ (SKILL.md + schema.json), no code; a theme = a theme-*.css file (variables + overrides); a tile type = a component in Tile.jsx; a text = t(\"…\") + an entry in src/locales/en/.",
      "Distribution: versioned .deb package (./packaging/build-deb.sh); installation creates the Python venvs, compiles llama-cpp-python and downloads the 1.5B model.",
      "Commands: npm run build (front), npm run app (Electron), ./launch.sh (install everything and run), ./packaging/build-deb.sh --bump patch (package)."] },
  },
];

// Encadré « Technologie utilisée » de chaque chapitre (clé = id du chapitre).
export const TECH = {
  stack: {
    fr: ["Build et paquet : vite build (dist/ chargé en file:// par Electron), packaging/build-deb.sh (dpkg-deb, version dans le fichier VERSION, garde-fous contre les données personnelles).", "Vérifications : captures du didacticiel générées par Electron hors écran (scripts/screenshots.cjs + API factice), contrôle de cohérence docs / interface / annexes / .deb par le skill verifier-coherence (check.py), annexes de régénération par rebuild_ia/build_sources_bundle.py."],
    en: ["Build and package: vite build (dist/ loaded over file:// by Electron), packaging/build-deb.sh (dpkg-deb, version in the VERSION file, guards against personal data).", "Checks: tutorial screenshots produced by off-screen Electron (scripts/screenshots.cjs + mock API), consistency check of docs / interface / appendices / .deb by the verifier-coherence skill (check.py), regeneration appendices by rebuild_ia/build_sources_bundle.py."],
  },
  promcp: {
    fr: ["Serveurs FastMCP en Python (stdio) avec un helper commun .shared/dash_common.py ; HTTP via urllib (proxy système respecté), SQL via sqlite3 / pg8000 / PyMySQL, conteneurs via les CLI docker et kubectl.", "Identifiants dans le coffre chiffré, injectés à l'exécution par gateway/mcp_runtime.py dans un dossier en mémoire."],
    en: ["Python FastMCP servers (stdio) with a shared helper .shared/dash_common.py; HTTP through urllib (system proxy honoured), SQL through sqlite3 / pg8000 / PyMySQL, containers through the docker and kubectl CLIs.", "Credentials live in the encrypted vault, injected at run time by gateway/mcp_runtime.py into an in-memory folder."],
  },
  addmcp: {
    fr: ["Validation : client MCP du SDK Python (stdio_client, streamablehttp_client, sse_client) : initialize puis tools/list, délai de 45 s ; module gateway/mcp_manager.py, routes protégées par le jeton /api/mcps/validate|add|remove|info|repair.", "Intégration à chaud : l'agrégateur (mcp-one4all/gateway/gateway_server.py, FastMCP 4) surveille Add-on-Mcp-Rag/ (watchdog) et monte chaque mcp.json ; stdio (StdioTransport) ou réseau (StreamableHttpTransport / SSETransport) ; une commande relative comme .venv/bin/python désigne le venv propre du MCP.", "Marqueur .dashboard-added.json par MCP ajouté ; la sauvegarde (zip fflate dans Electron) l'embarque sans venv ni node_modules et /api/mcps/repair recrée les venv après restauration."],
    en: ["Validation: the Python SDK MCP client (stdio_client, streamablehttp_client, sse_client): initialize then tools/list, 45 s timeout; module gateway/mcp_manager.py, token-protected routes /api/mcps/validate|add|remove|info|repair.", "Hot integration: the aggregator (mcp-one4all/gateway/gateway_server.py, FastMCP 4) watches Add-on-Mcp-Rag/ (watchdog) and mounts every mcp.json; stdio (StdioTransport) or network (StreamableHttpTransport / SSETransport); a relative command such as .venv/bin/python designates the MCP's own venv.", "A .dashboard-added.json marker per added MCP; the backup (fflate zip in Electron) embeds it without venv or node_modules and /api/mcps/repair recreates the venvs after a restore."],
  },
  welcome: {
    fr: ["Application de bureau : Electron 33 (Chromium + Node.js) qui embarque l'interface React 18 construite avec Vite 5.", "Cerveau : une Gateway en Python (SDK MCP / FastMCP) qui écoute en local sur 127.0.0.1:8000 et lance elle-même les outils et le LLM."],
    en: ["Desktop app: Electron 33 (Chromium + Node.js) embedding a React 18 interface built with Vite 5.", "Brain: a Python Gateway (MCP SDK / FastMCP) listening locally on 127.0.0.1:8000, which itself starts the tools and the LLM."],
  },
  tiles: {
    fr: ["Chaque tuile est un composant React positionné en absolu ; déplacement et redimensionnement par événements Pointer (setPointerCapture).", "La disposition est un fichier JSON (gateway/data/layout.json) écrit par l'API REST de la Gateway, avec écriture groupée à 300 ms, nouvel essai en cas d'échec et écriture forcée à la fermeture."],
    en: ["Each tile is an absolutely positioned React component; move and resize use Pointer events (setPointerCapture).", "The layout is a JSON file (gateway/data/layout.json) written through the Gateway REST API, batched at 300 ms, retried on failure and flushed on close."],
  },
  menu: {
    fr: ["Un seul composant React (Sidebar.jsx) : capsule en position fixe, hauteur mesurée sur son contenu (scrollHeight) puis animée en CSS (top / height / width), pastille « + » habillée par le thème via la classe .add-bubble.", "Survol géré en CSS (:hover élargit la capsule) ; la fermeture à la sortie de la souris est un minuteur de 450 ms, suspendu pendant une saisie. Couleurs : variables --sb-* définies dans chaque thème.", "Les pastilles LLM et Vulkan lisent /api/llm ; celles des MCP viennent d'un sondage de l'agrégateur (cache de 60 s, car lister les outils relance les serveurs). La pulsation Vulkan est une animation CSS (vk-wave, vk-glow, vk-heat)."],
    en: ["A single React component (Sidebar.jsx): fixed-position capsule, height measured from its content (scrollHeight) then animated in CSS (top / height / width), “+” pill styled by the theme through the .add-bubble class.", "Hover is pure CSS (:hover widens the capsule); closing when the mouse leaves is a 450 ms timer, paused while typing. Colours: --sb-* variables defined in every theme.", "The LLM and Vulkan dots read /api/llm; MCP dots come from probing the aggregator (60 s cache, since listing tools restarts the servers). The Vulkan pulse is a CSS animation (vk-wave, vk-glow, vk-heat)."],
  },
  mcp: {
    fr: ["MCP (Model Context Protocol) : standard ouvert qui expose des outils à un LLM. Ici, le projet mcp-one4all agrège Outlook, Jira, Confluence, GitLab, SSH… et est lancé en stdio.", "Le LLM appelle les outils au format « Hermes » (<tool_call>) géré à la main : fiable même avec un petit modèle. Liste blanche d'outils imposée à l'appel, lecture seule par défaut.", "Les identifiants Jira/Confluence sont enregistrés côté Gateway ; les longs identifiants Exchange sont remplacés par des alias courts puis restitués."],
    en: ["MCP (Model Context Protocol): an open standard that exposes tools to an LLM. Here the mcp-one4all project aggregates Outlook, Jira, Confluence, GitLab, SSH… and runs over stdio.", "The LLM calls tools in the “Hermes” format (<tool_call>) handled by hand: reliable even with a small model. Tool allow-list enforced at call time, read-only by default.", "Jira/Confluence credentials are stored on the Gateway side; long Exchange ids are replaced with short aliases, then restored."],
  },
  knowledge: {
    fr: ["Index BM25 écrit en Python standard (gateway/knowledge.py) : morceaux de ~1200 caractères avec recouvrement, fréquences de termes, k1=1,5 et b=0,75 ; index JSON persistant par base.", "Extraction : pypdf (ou pdftotext) pour les PDF, zipfile + XML pour docx/pptx/xlsx/odt, tesseract pour l'OCR des images.", "Le MCP « documents » (mcp-documents) relit les mêmes index en lecture seule."],
    en: ["BM25 index written in standard Python (gateway/knowledge.py): ~1200-character chunks with overlap, term frequencies, k1=1.5 and b=0.75; one persistent JSON index per base.", "Extraction: pypdf (or pdftotext) for PDFs, zipfile + XML for docx/pptx/xlsx/odt, tesseract for image OCR.", "The “documents” MCP (mcp-documents) reads the same indexes, read-only."],
  },
  charts: {
    fr: ["Graphiques en SVG écrits à la main (DataChart.jsx), sans bibliothèque : anneau, barres à dégradé, courbe lissée (Catmull-Rom → Bézier).", "Palette --dc-1..8 définie par thème en CSS : le graphique hérite du thème par variables CSS ; animations coupées en mode économique.", "Le JSON brut (champ raw) est extrait côté Gateway (mcp_chat.py) et mis en cache dans data/mcp_cache.json."],
    en: ["Hand-written SVG charts (DataChart.jsx), no library: donut, gradient bars, smoothed line (Catmull-Rom → Bézier).", "A --dc-1..8 palette is defined per theme in CSS: charts inherit the theme through CSS variables; animations are off in eco mode.", "The raw JSON (raw field) is extracted on the Gateway side (mcp_chat.py) and cached in data/mcp_cache.json."],
  },
  skills: {
    fr: ["Un skill = un dossier : SKILL.md (prompt + liste d'outils + nombre d'étapes), schema.json (JSON Schema de sortie) et scripts/.", "Le moteur (runner.py) boucle LLM → outil MCP jusqu'à max_steps, puis valide la sortie avec jsonschema (un rejeu si elle est invalide) et rejette une sortie sans appel d'outil (anti-hallucination).", "Le générateur écrit ces fichiers lui-même ; la suppression est protégée par un fichier marqueur .generated."],
    en: ["A skill = a folder: SKILL.md (prompt + tool list + step limit), schema.json (output JSON Schema) and scripts/.", "The engine (runner.py) loops LLM → MCP tool up to max_steps, then validates the output with jsonschema (one retry if invalid) and rejects an output with no tool call (anti-hallucination).", "The generator writes those files itself; deletion is protected by a .generated marker file."],
  },
  sheet: {
    fr: ["Moteur de formules maison (sheet/engine.js, fn_extra.js, fn_math.js) : analyseur, évaluation avec déversement, ~430 fonctions ; lecture .xlsx/.ods par fflate + XML, .xls (BIFF) par sheet/xls.js.", "Graphiques : assistant ChartWizard.jsx, rendu SVG maison (XChart.jsx), aucune bibliothèque externe ; outils de lignes/colonnes = fonctions pures dans sheet/actions.js."],
    en: ["Home-made formula engine (sheet/engine.js, fn_extra.js, fn_math.js): parser, evaluation with spilling, ~430 functions; .xlsx/.ods read with fflate + XML, .xls (BIFF) with sheet/xls.js.", "Charts: ChartWizard.jsx wizard, home-made SVG rendering (XChart.jsx), no external library; row/column tools are pure functions in sheet/actions.js."],
  },
  report: {
    fr: ["Définition JSON dans gateway/data/reports/ ; sources lues par la Gateway (gateway/report_data.py : HTTP, MCP en lecture seule), chemins en notation pointée ; rendu SVG maison (report/blocks.jsx).", "En-têtes secrets d'API gardés dans le coffre chiffré."],
    en: ["JSON definition in gateway/data/reports/; sources read by the Gateway (gateway/report_data.py: HTTP, read-only MCP), dotted-path notation; home-made SVG rendering (report/blocks.jsx).", "Secret API headers are kept in the encrypted vault."],
  },
  web: {
    fr: ["Balise <webview> d'Electron (webviewTag) : un processus de rendu isolé par page, avec session persistante dans gateway/data/electron-profile.", "Le zoom est calculé (largeur de tuile / 1280 px) puis appliqué avec setZoomFactor."],
    en: ["Electron <webview> tag (webviewTag): one isolated renderer process per page, with a persistent session in gateway/data/electron-profile.", "Zoom is computed (tile width / 1280 px) then applied with setZoomFactor."],
  },
  apps: {
    fr: ["Note post-it : un simple <textarea> React dont le texte est stocké dans la tuile (donc dans layout.json).", "Calculatrice : machine à états en React, sans eval() ; clavier géré par les événements keydown.", "Client mail : bibliothèques standard de Python, imaplib (IMAP), poplib (POP3), smtplib (SMTP) et email, derrière des routes REST protégées par jeton. Copie locale POP3 en fichiers .eml (gateway/data/mail/), comptes dans un JSON en droits 600.", "Mise en page adaptative : un ResizeObserver mesure la tuile et choisit 1, 2 ou 3 volets.", "Lanceur : composant React + IPC Electron (ipcRenderer.invoke exposé par contextBridge dans preload.cjs) ; le processus principal valide la cible, puis child_process.spawn détaché, sans shell (pas d'injection) ; raccourcis .desktop via gio launch, documents via shell.openPath ; icône d'application lue dans les thèmes d'icônes freedesktop (Icon=) ou app.getFileIcon.", "Icônes livrées : 28 tracés SVG 24×24 en currentColor (launcherIcons.jsx), habillés par les variables CSS --lc / --lc2 de chaque thème ; la mini-tuile adapte l'icône à sa taille avec les container queries CSS (cqw / cqh).", "Météo : MCP dédié (mcp-meteo, FastMCP) qui interroge l'API gratuite Open-Meteo (géocodage + prévisions) avec urllib ; la Gateway importe directement sa logique (meteo_core.py, stdlib) sans lancer de sous-processus, d'où une réponse en ~0,3 s (cache de 10 min) via /api/weather ; les images sont des SVG livrés (soleil, lune, nuage, pluie, neige, éclair) qui s'adaptent au thème par variables CSS.", "Santé / anti-orphelins : psutil côté Gateway (/api/health) ; la Gateway est lancée dans son propre groupe de processus (kill de groupe), reçoit DASHBOARD_PARENT_PID, utilise prctl(PR_SET_PDEATHSIG) sous Linux et un thread qui vérifie que le parent existe : elle ne survit jamais à Electron.", "Notifications : API Notification d'Electron via ipcMain, dédoublonnage persistant en localStorage. Alerte sonore : sons embarqués synthétisés avec Web Audio (OscillatorNode + GainNode), sons ajoutés stockés dans gateway/data/sounds/ et lus par un élément Audio.", "Espaces de travail : instantanés de la disposition dans gateway/data/workspaces.json."],
    en: ["Sticky note: a plain React <textarea> whose text is stored in the tile (hence in layout.json).", "Calculator: a React state machine, no eval(); keyboard handled with keydown events.", "Mail client: Python standard libraries, imaplib (IMAP), poplib (POP3), smtplib (SMTP) and email, behind token-protected REST routes. POP3 local copy as .eml files (gateway/data/mail/), accounts in a mode-600 JSON.", "Adaptive layout: a ResizeObserver measures the tile and picks 1, 2 or 3 panes.", "Launcher: React component + Electron IPC (ipcRenderer.invoke exposed through contextBridge in preload.cjs); the main process validates the target, then a detached child_process.spawn without a shell (no injection); .desktop shortcuts through gio launch, documents through shell.openPath; the application icon is read from freedesktop icon themes (Icon=) or app.getFileIcon.", "Bundled icons: 28 24×24 SVG paths in currentColor (launcherIcons.jsx), styled by each theme's --lc / --lc2 CSS variables; the mini tile scales its icon with CSS container queries (cqw / cqh).", "Weather: dedicated MCP (mcp-meteo, FastMCP) querying the free Open-Meteo API (geocoding + forecast) with urllib; the Gateway imports its logic directly (meteo_core.py, stdlib) with no subprocess, hence a ~0.3 s response (10-minute cache) through /api/weather; images are bundled SVGs (sun, moon, cloud, rain, snow, bolt) that adapt to the theme through CSS variables.", "Health / anti-orphan: psutil on the Gateway side (/api/health); the Gateway runs in its own process group (group kill), receives DASHBOARD_PARENT_PID, uses prctl(PR_SET_PDEATHSIG) on Linux plus a thread checking the parent still exists: it never outlives Electron.", "Notifications: Electron Notification API through ipcMain, persistent dedupe in localStorage. Sound alert: built-in sounds synthesised with Web Audio (OscillatorNode + GainNode), added sounds stored in gateway/data/sounds/ and played through an Audio element.", "Workspaces: layout snapshots in gateway/data/workspaces.json."],
  },
  system: {
    fr: ["Moniteur système : bibliothèque Python psutil (CPU, mémoire, processus), servie par /api/system.", "Agenda : appel direct de l'outil Outlook du MCP (Exchange), sans LLM, avec cache de 2 minutes.", "Activité LLM : journal tenu par la Gateway à chaque appel au modèle."],
    en: ["System monitor: Python psutil library (CPU, memory, processes), served by /api/system.", "Calendar: direct call of the MCP Outlook tool (Exchange), no LLM, with a 2-minute cache.", "LLM activity: a log kept by the Gateway on every model call."],
  },
  secrets: {
    fr: ["Terminal : xterm.js (@xterm/xterm + addon fit) pour l'affichage et node-pty dans Electron pour le vrai pseudo-terminal, un par tuile.", "Coffre : chiffrement AES-256-GCM (bibliothèque cryptography), clé dérivée du mot de passe maître par scrypt (N=2^15, r=8, p=1). La clé n'existe qu'en mémoire, effacée au verrouillage ; le fichier gateway/data/vault.enc est en droits 600.", "Les routes du coffre exigent un jeton aléatoire par lancement (en-tête X-Dashboard-Token, comparaison à temps constant), transmis à la seule fenêtre principale, jamais aux pages web."],
    en: ["Terminal: xterm.js (@xterm/xterm + fit addon) for display and node-pty in Electron for the real pseudo-terminal, one per tile.", "Vault: AES-256-GCM encryption (cryptography library), key derived from the master password with scrypt (N=2^15, r=8, p=1). The key only exists in memory, wiped on lock; the gateway/data/vault.enc file is mode 600.", "Vault routes require a random per-launch token (X-Dashboard-Token header, constant-time comparison), handed to the main window only, never to web pages."],
  },
  themes: {
    fr: ["Thèmes en CSS pur : l'attribut data-theme de <html> et des variables CSS ; color-mix() pour la transparence, backdrop-filter pour le flou, filtre SVG (feTurbulence) pour le verre liquide.", "Contour de braise : conic-gradient animé grâce à @property (--em-angle), découpé en anneau par un masque CSS. Lever de soleil : un calque animé par @keyframes.", "Le thème, la transparence, le mode économique et le fond sont sauvegardés dans gateway/data/theme.json et background.json.", "Chaque thème déclare ses couleurs d'accent dans des variables CSS (--lc, --lc2 pour les icônes du lanceur) : un nouveau composant s'habille sans code par thème."],
    en: ["Pure CSS themes: the data-theme attribute on <html> and CSS variables; color-mix() for transparency, backdrop-filter for blur, an SVG filter (feTurbulence) for liquid glass.", "Ember outline: a conic-gradient animated through @property (--em-angle), cut into a ring by a CSS mask. Sunrise: a layer animated with @keyframes.", "Theme, transparency, economy mode and background are saved in gateway/data/theme.json and background.json.", "Each theme declares its accent colors in CSS variables (--lc, --lc2 for launcher icons): a new component is styled without per-theme code."],
  },
  llm: {
    fr: ["LLM local : llama.cpp via llama-cpp-python, modèles Qwen 2.5 au format GGUF quantifié Q4, exécutés dans le processus de la Gateway.", "LLM distant : tout service compatible avec l'API OpenAI (/v1/chat/completions) via httpx.", "Vulkan : back-end GPU de llama.cpp ; il faut un build compilé avec Vulkan (n_gpu_layers) pour qu'il soit actif.", "Threads : paramètre n_threads de llama.cpp (curseur 1 à nombre de cœurs, auto = cœurs − 2, LLM_THREADS prioritaire), le modèle est rechargé à chaud quand le réglage change.", "Actualisation : un délai par défaut (refresh_default) dans data/llm.json, relayé aux tuiles par un petit module React (refreshDefault.js, événement DOM) ; chaque tuile garde son propre délai si elle en a un.", "Arrêt propre : Electron envoie SIGTERM puis SIGKILL après 2 s à la Gateway, pour ne jamais laisser de processus de calcul orphelin."],
    en: ["Local LLM: llama.cpp through llama-cpp-python, Qwen 2.5 models in quantised Q4 GGUF format, run inside the Gateway process.", "Remote LLM: any OpenAI-compatible service (/v1/chat/completions) through httpx.", "Vulkan: llama.cpp's GPU backend; a Vulkan-enabled build (n_gpu_layers) is needed for it to be active.", "Threads: llama.cpp's n_threads parameter (slider 1 to core count, auto = cores − 2, LLM_THREADS takes priority); the model is hot-reloaded when the setting changes.", "Refresh: a default delay (refresh_default) in data/llm.json, relayed to tiles by a small React module (refreshDefault.js, DOM event); each tile keeps its own delay if it has one.", "Clean shutdown: Electron sends SIGTERM then SIGKILL after 2 s to the Gateway, so no orphan compute process is ever left."],
  },
  data: {
    fr: ["Stockage : de simples fichiers JSON dans gateway/data/, écrits de façon atomique (fichier temporaire puis remplacement).", "Sauvegarde : archive zip créée et relue avec fflate.", "Sécurité réseau : la Gateway n'écoute que sur la boucle locale ; le CORS est ouvert pour l'interface, d'où le jeton exigé pour les actions sensibles."],
    en: ["Storage: plain JSON files in gateway/data/, written atomically (temporary file then replace).", "Backup: a zip archive created and read with fflate.", "Network security: the Gateway only listens on the loopback interface; CORS is open for the UI, hence the token required for sensitive actions."],
  },
  lang: {
    fr: ["i18n maison, sans dépendance : un contexte React fournit la fonction t() ; la clé de traduction est le texte français lui-même, l'anglais vit dans des dictionnaires par groupe de composants.", "Langue automatique : navigator.language (français si « fr »), préférence mémorisée dans localStorage ; le menu Electron est reconstruit dans la langue active.", "Drapeaux : SVG en ligne (les emoji de drapeau ne s'affichent pas sous Windows)."],
    en: ["Home-grown i18n, dependency-free: a React context provides t(); the translation key is the French text itself, English lives in dictionaries per component group.", "Automatic language: navigator.language (French if “fr”), preference stored in localStorage; the Electron menu is rebuilt in the active language.", "Flags: inline SVG (flag emoji do not render on Windows)."],
  },
};
