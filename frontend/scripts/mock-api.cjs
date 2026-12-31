// API FACTICE pour les captures d'écran du didacticiel : données inventées, aucune donnée réelle, aucune écriture disque.
// Usage : node scripts/mock-api.cjs [port]   (piloté par screenshots.cjs via /__set?theme=…&layout=…&accounts=0|1)
const http = require("node:http");
const PORT = Number(process.argv[2] || 8765);
const SHEETS = {};
const state = { theme: "glass", layout: "dash", accounts: 1, lang: "fr" };
const EN = () => state.lang === "en";
const day = (h, m = 0, add = 0) => { const d = new Date(); d.setDate(d.getDate() + add); d.setHours(h, m, 0, 0); return d.toISOString(); };

const T = (id, type, title, x, y, w, h, z, extra = {}) => ({ id, type, title, x, y, w, h, z, ...extra });
const LAYOUTS = {
  report: [T("report-1", "report", "Rapport", 24, 24, 1100, 760, 1, {})],
  sheet: [T("sheet-1", "sheet", "Tableur", 24, 24, 1100, 700, 1, {})],
  dash: [
    T("s-mail-prioritizer", "skill", "mail-prioritizer", 24, 24, 400, 470, 1, { skill: "mail-prioritizer", bg: "#e6f4f1", color: "#0c3b3d" }),
    T("note-1", "note", "Note", 444, 24, 250, 210, 2, { text: "À faire\n- Relire le contrat\n- Appeler Sophie\n- Sauvegarde du vendredi", bg: "#fff3a3", color: "#3a3320" }),
    T("calc-1", "calc", "Calculatrice", 444, 254, 250, 330, 3, { bg: "#ece8fb", color: "#2a2360" }),
    T("sys", "system", "Système", 714, 24, 440, 380, 4, { interval: 5, bg: "#eef3d6", color: "#2e3a0e" }),
    T("cal", "calendar", "Agenda Outlook", 714, 424, 440, 330, 5, { cal: { period: "day", refresh: 10 }, bg: "#dff3ef", color: "#0c3b3d" }),
    T("mail-1", "mail", "Client mail", 24, 514, 400, 250, 6, { account: "demo", bg: "#e3effc", color: "#10305c" }),
  ],
  skilledit: [T("s-mail-prioritizer", "skill", "mail-prioritizer", 120, 30, 640, 720, 1, { skill: "mail-prioritizer", bg: "#e6f4f1", color: "#0c3b3d", openPrompt: true })],
  skillgen: [T("skillgen", "skillgen", "Générateur de skill", 180, 20, 600, 740, 1)],
  mail: [T("mail-1", "mail", "Client mail", 40, 30, 1100, 700, 1, { account: "demo", bg: "#e3effc", color: "#10305c" })],
  launch: [["Navigateur", "globe", "/usr/bin/firefox"], ["Terminal", "terminal", "/usr/bin/xterm"], ["Messagerie", "chat", "/usr/bin/thunderbird"], ["Musique", "music", "/usr/bin/vlc"], ["Éditeur", "code", "/usr/bin/code"], ["Fichiers", "folder", "/usr/bin/nautilus"]]
    .map(([n, icon, target], i) => T(`launch-${i}`, "launcher", n, 60 + (i % 3) * 160, 60 + Math.floor(i / 3) * 180, 130, 150, 1, { launcher: { target, args: "", iconId: icon, icon: null, name: n } })),
  meteo: [["Lyon", 45.75, 4.85, "celsius"], ["Montréal", 45.5, -73.57, "celsius"], ["Austin", 30.27, -97.74, "fahrenheit"], ["Reykjavik", 64.15, -21.94, "celsius"], ["Marseille", 43.3, 5.37, "celsius"], ["Tokyo", 35.68, 139.69, "fahrenheit"]]
    .map(([n, lat, lon, unit], i) => T(`wx-${i}`, "weather", n, 60 + (i % 3) * 210, 60 + Math.floor(i / 3) * 250, 190, 230, 1, { weather: { city: { name: n, country: "", region: "", lat, lon }, unit } })),
  chart: [["Tickets par statut", { type: "bar", x: "status", y: "#", table: false }], ["Répartition par priorité", { type: "pie", x: "priority", y: "#", table: false }], ["Points par jour", { type: "line", x: "created", y: "points", agg: "sum", table: false }]]
    .map(([n, chart], i) => T(`m-jira-${i}`, "mcp", n, 20 + i * 420, 20, 400, 600, 1, { mcp: "jira", chart, prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 } })),
  charttable: [T("m-jira-t", "mcp", "Tickets Jira", 40, 30, 1180, 720, 1, { mcp: "jira", prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 },
    chart: { type: "pie", x: "priority", y: "#", table: true, sort: { col: "points", dir: "desc" }, filters: [{ col: "status", op: "≠", val: "Terminé" }] } })],
  kb: [T("kb-1", "knowledge", "Bases de connaissances", 60, 40, 560, 640, 1, { bg: "#e6f4f1", color: "#0c3b3d" })],
  vault: [T("vault-1", "vault", "Coffre", 60, 40, 560, 640, 1, { bg: "#ece8fb", color: "#2a2360" })],
  search: [
    T("s-mail-prioritizer", "skill", "mail-prioritizer", 24, 24, 400, 470, 1, { skill: "mail-prioritizer", bg: "#e6f4f1", color: "#0c3b3d" }),
    T("m-jira-0", "mcp", "Tickets Jira", 444, 24, 400, 470, 2, { mcp: "jira", prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 } }),
    T("sys", "system", "Système", 864, 24, 380, 380, 3, { interval: 5, bg: "#eef3d6", color: "#2e3a0e" })],
  mailform: [T("mail-2", "mail", "Client mail", 300, 40, 520, 720, 1, { bg: "#e3effc", color: "#10305c" })],
};
const LOOK = (name, c1, c2) => ({ name, waves: false, transp: { on: true, level: 25 }, bg: { c1, c2, angle: 150 } });
const SCREEN2 = [["Tickets par statut", { type: "bar", x: "status", y: "#", table: false }], ["Répartition par priorité", { type: "pie", x: "priority", y: "#", table: false }]]
  .map(([n, chart], i) => T(`m2-${i}`, "mcp", n, 40 + i * 600, 40, 560, 640, i + 1, { mcp: "jira", chart, prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 } }));
const SCREEN3 = [
  T("m3-0", "mcp", "Répartition par priorité", 30, 40, 520, 460, 1, { mcp: "jira", chart: { type: "pie", x: "priority", y: "#", table: false }, prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 } }),
  T("m3-1", "mcp", "Points par jour", 570, 40, 520, 460, 2, { mcp: "jira", chart: { type: "line", x: "created", y: "points", agg: "sum", table: false }, prompt: { rewritten: "Affiche mes tickets Jira ouverts.", limit: 50, allowWrite: false, refresh: 0 } }),
  T("w3-0", "weather", "Lyon", 1110, 40, 140, 190, 3, { weather: { city: { name: "Lyon", country: "", region: "", lat: 45.75, lon: 4.85 }, unit: "celsius" } })];
const KB = { bases: [{ name: "contrats", docs: 3, chunks: 41, updated: Date.now() / 1000 }, { name: "procedures", docs: 5, chunks: 88, updated: Date.now() / 1000 }], capabilities: { ocr: true, pdf: true } };
const KDOCS = { contrats: [["contrat-fournisseur-2026.pdf", 482113, 18], ["avenant-maintenance.docx", 91200, 9], ["scan-signature.png", 214800, 14]], procedures: [["sauvegarde-nocturne.md", 4100, 6], ["plan-reprise-activite.pdf", 640200, 31], ["astreinte.docx", 48200, 12]] };
const KHITS = [
  { id: "contrat-fournisseur-2026.pdf#7", file: "contrat-fournisseur-2026.pdf", chunk: 7, score: 6.412, snippet: "…la facture est payable à 30 jours fin de mois ; tout retard de paiement entraîne des pénalités égales à trois fois le taux d'intérêt légal…" },
  { id: "avenant-maintenance.docx#2", file: "avenant-maintenance.docx", chunk: 2, score: 3.871, snippet: "…les factures de maintenance sont émises chaque trimestre, à terme échu, et adressées au service comptabilité…" },
  { id: "scan-signature.png#0", file: "scan-signature.png", chunk: 0, score: 1.208, snippet: "…Lu et approuvé, bon pour accord. Facture n° 2026-0417…" }];
const VAULT = [
  { id: "v1", name: "Serveur VPN", url: "https://vpn.exemple.fr", username: "s.martin", category: "Réseau", system: false },
  { id: "v2", name: "Console cloud", url: "https://console.exemple.fr", username: "admin-atlas", category: "Cloud", system: false },
  { id: "v3", name: "Jira (jeton d'API)", url: "https://jira.exemple.fr", username: "s.martin", category: "MCP", system: false },
  { id: "v4", name: "Compte mail Perso", url: "", username: "demo@exemple.fr", category: "Mail", system: true }];
const ITEMS_EN = [
  { id: "id1", subject: "Production incident — database down", priority: "high", summary: "The billing service has been down since 8:40 am; intervention requested before noon." },
  { id: "id2", subject: "Q3 budget approval before Friday", priority: "high", summary: "Management expects your approval of the Q3 budget before Friday 5 pm." },
  { id: "id3", subject: "Team meeting — Thursday 10 am", priority: "medium", summary: "Weekly team sync, agenda attached, Horizon room." },
  { id: "id4", subject: "GitLab repository access request", priority: "medium", summary: "A new colleague asks for read access to the Atlas project repository." },
  { id: "id5", subject: "Newsletter — this month's news", priority: "low", summary: "Monthly newsletter, no action required." },
  { id: "id6", subject: "[Jira] 3 tickets updated", priority: "low", summary: "Automatic notification of ticket updates." },
];
const ITEMS = [
  { id: "id1", subject: "Incident production — base indisponible", priority: "high", summary: "Le service de facturation est arrêté depuis 8 h 40 ; intervention demandée avant midi." },
  { id: "id2", subject: "Validation du budget T3 avant vendredi", priority: "high", summary: "La direction attend ta validation du budget du troisième trimestre avant vendredi 17 h." },
  { id: "id3", subject: "Réunion d'équipe — jeudi 10 h", priority: "medium", summary: "Point hebdomadaire de l'équipe, ordre du jour joint, salle Horizon." },
  { id: "id4", subject: "Demande d'accès au dépôt GitLab", priority: "medium", summary: "Un nouveau collègue demande l'accès en lecture au dépôt du projet Atlas." },
  { id: "id5", subject: "Newsletter — les nouveautés du mois", priority: "low", summary: "Lettre d'information mensuelle, aucune action requise." },
  { id: "id6", subject: "[Jira] 3 tickets mis à jour", priority: "low", summary: "Notification automatique de mises à jour de tickets." },
];
const MAIL_ROWS = {
  fr: [["Sophie Martin", "Re: Contrat fournisseur", 1, false, true], ["Équipe Infra", "Maintenance planifiée samedi", 3, false, false], ["Marc Dubois", "Compte rendu de la réunion", 5, true, false],
    ["Service RH", "Rappel : entretien annuel", 26, true, false], ["Julie Bernard", "Photos de l'afterwork", 30, true, false], ["Alerte GitLab", "Pipeline réussi — projet Atlas", 50, true, false]],
  en: [["Sophie Martin", "Re: Supplier contract", 1, false, true], ["Infra Team", "Planned maintenance on Saturday", 3, false, false], ["Marc Dubois", "Meeting minutes", 5, true, false],
    ["HR Department", "Reminder: annual review", 26, true, false], ["Julie Bernard", "After-work photos", 30, true, false], ["GitLab Alert", "Pipeline passed — Atlas project", 50, true, false]],
};
const mails = () => MAIL_ROWS[state.lang === "en" ? "en" : "fr"];
const mailList = () => mails().map(([from, subject, h, seen, flagged], i) => ({ uid: String(i + 1), from, from_addr: from.toLowerCase().replace(/[^a-z]/g, ".") + "@exemple.fr", subject, date: new Date(Date.now() - h * 3600e3).toISOString(), seen, flagged }));

// Tickets Jira inventés (JSON brut, comme le renvoie un MCP) pour la capture des graphiques.
const JIRA = (() => {
  const st = ["À faire", "En cours", "En revue", "Terminé"], pr = ["Haute", "Moyenne", "Basse"], who = ["Sophie Martin", "Marc Dubois", "Julie Bernard", "Léa Petit"];
  const sum = ["Corriger le calcul de TVA", "Migrer la base vers PostgreSQL", "Ajouter l'export CSV", "Mettre à jour les dépendances", "Revoir la page de connexion", "Optimiser la requête de recherche", "Écrire les tests d'API", "Documenter le déploiement"];
  const statusPlan = [0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3, 1, 0], prioPlan = [0, 1, 1, 2, 0, 1, 1, 1, 2, 1, 0, 1, 2, 2, 1, 0, 1, 1, 2, 1];
  const pts = [3, 5, 2, 8, 5, 3, 13, 5, 8, 2, 5, 3, 8, 5, 2, 8, 13, 3, 5, 8];
  return statusPlan.map((s, i) => ({ key: `ATL-${140 + i}`, summary: sum[i % sum.length], status: { name: st[s] }, priority: { name: pr[prioPlan[i]] }, assignee: { displayName: who[i % 4] },
    created: new Date(Date.now() - (9 - Math.floor(i / 2)) * 864e5).toISOString().slice(0, 10), points: pts[i] }));
})();
const EN_MAP = { "À faire": "To Do", "En cours": "In progress", "En revue": "In review", "Terminé": "Done", Haute: "High", Moyenne: "Medium", Basse: "Low" };
const jiraRows = () => JIRA.map((r) => (EN() ? { ...r, status: { name: EN_MAP[r.status.name] }, priority: { name: EN_MAP[r.priority.name] } } : r));
const flatRow = (r) => ({ key: r.key, summary: r.summary, status: r.status.name, priority: r.priority.name, assignee: r.assignee.displayName, created: r.created, points: String(r.points) });

const route = (m, u, q) => {
  if (u === "/api/mcps/jira/run") return { request: "Affiche mes tickets Jira ouverts.", answer: "", items: jiraRows().map((r) => ({ title: `${r.key} – ${r.summary}`, subtitle: "", fields: flatRow(r) })), raw: jiraRows(), engine: "mock", steps: [], read_only: true, cached: false, ran_at: Date.now() / 1000 };
  if (u === "/api/mcps/jira/credentials" || u.startsWith("/api/mcps/credentials")) return { supported: false };
  if (u === "/api/layout") return m === "PUT" ? {} : state.layout === "first" ? null : LAYOUTS[state.layout] || LAYOUTS.dash; // "first" = 1er lancement (aucune disposition)
  if (u === "/api/registry") return m === "PUT" ? {} : { mcps: ["jira", "confluence", "outlook"], urls: [] };
  if (u === "/api/theme") return m === "PUT" ? {} : { name: state.theme, waves: false, fusion: state.fusion === "1", eco: false, transp: { on: true, level: 25 } };
  if (u === "/api/background") return m === "PUT" ? {} : { c1: "#f2f9f8", c2: "#bfe2e0", angle: 150 };
  if (u === "/api/skills") return [{ name: "mail-prioritizer", description: "Trie et résume les mails urgents", generated: false }, { name: "jira-du-jour", description: "Mes tickets Jira du jour", generated: true }];
  if (u === "/api/skills/mail-prioritizer/run") return { items: EN() ? ITEMS_EN : ITEMS, cached: false, ran_at: Date.now() / 1000 - 180, has_detail: false };
  if (u === "/api/skills/prompt") return { name: "mail-prioritizer", custom: false, tools: ["outlook_list_messages"], max_steps: 3,
    prompt: "Tu es un assistant de tri de boîte mail. Lecture seule : tu ne déplaces ni ne supprimes jamais rien.\n\nÉtapes :\n1. Appelle `outlook_list_messages` UNE seule fois avec `limit` = 10.\n2. Classe chaque mail : high (action avec échéance, incident), medium (réunion, demande), low (newsletters, notifications).\n3. `summary` : une phrase courte (max 140 caractères).\n4. Trie : high, puis medium, puis low.", default: "" };
  if (u === "/api/skills/generator/options") return { max_prompt: 8000, example: "Tu es un assistant de synthèse. Lecture seule…\n\nÉtapes :\n1. Appelle `NOM_DE_L_OUTIL` UNE seule fois avec `limit` = 10.\n2. Déduis la priorité (high / medium / low).\n3. `summary` : une phrase courte.\n4. Trie : high, medium, low.",
    mcps: [{ name: "jira", status: "up", tools: [{ name: "jira_jira_search_issues", description: "Recherche de tickets", read_only: true }, { name: "jira_jira_get_issue", description: "Détail d'un ticket", read_only: true }, { name: "jira_jira_create_issue", description: "Créer", read_only: false }] },
      { name: "confluence", status: "up", tools: [{ name: "confluence_confluence_search", description: "Recherche", read_only: true }, { name: "confluence_confluence_create_page", description: "Créer", read_only: false }] },
      { name: "outlook", status: "up", tools: [{ name: "outlook_list_messages", description: "Liste des mails", read_only: true }, { name: "outlook_move_message", description: "Déplacer", read_only: false }] }] };
  if (u === "/api/llm") return { provider: "local", active: "LLM local embarqué (Qwen 2.5 3B)", fallback: null, down: null, local_fallback: true, keys_set: {}, key_hints: {}, saved: {}, drafts: {}, local: { model: "3b", models: [], download: {}, gpu: { wanted: false, supported: false, active: false, needs_restart: false } } };
  if (u === "/api/mcps") return [{ name: "jira", status: "up", tools: [] }, { name: "confluence", status: "up", tools: [] }, { name: "outlook", status: "up", tools: [] }];
  if (u === "/api/mcps/catalog") return ["jira", "confluence", "outlook", "gitlab"];
  if (u === "/api/vault/status") return { exists: true, unlocked: state.layout === "vault", locked_mcps: [] };
  if (u === "/api/vault/entries") return VAULT;
  if (u.startsWith("/api/vault/entry")) { const e = VAULT.find((x) => x.id === q.get("id")) || VAULT[0]; return { ...e, password: "Tr0ub4dor&3-demo", totp: "JBSWY3DPEHPK3PXP", note: "" }; }
  if (u === "/api/screens") return m === "PUT" ? {} : state.screens === "1" ? { count: 3, active: 1, saved: { 2: SCREEN2, 3: SCREEN3 }, looks: { 1: LOOK("glass", "#f2f9f8", "#bfe2e0"), 2: LOOK("ember", "#3a1208", "#120604"), 3: LOOK("zenith", "#101a33", "#050a1a") } } : { count: 1, active: 1, saved: {}, looks: {} };
  if (u === "/api/knowledge") return KB;
  if (u === "/api/knowledge/docs") return (KDOCS[q.get("base")] || []).map(([file, size, chunks]) => ({ file, size, chunks }));
  if (u === "/api/knowledge/search") return { query: q.get("q"), results: KHITS };
  if (u === "/api/knowledge/chunk") return { text: "ARTICLE 7 — Conditions de paiement\n\nLa facture est payable à 30 jours fin de mois à compter de sa date d'émission. Tout retard de paiement entraîne de plein droit des pénalités égales à trois fois le taux d'intérêt légal, ainsi qu'une indemnité forfaitaire de 40 euros pour frais de recouvrement.\n\nLes factures sont adressées au service comptabilité de la société cliente." };
  if (u === "/api/llm/activity") return { active: [], running: 0, calls: [], totals: { calls: 0, ms: 0, errors: 0 } };
  if (u === "/api/system") return { cpu: { percent: 23, cores: [10, 30, 22, 31, 18, 25, 20, 28], load: [0.8, 0.7, 0.6] }, memory: { percent: 48, used: 7.6e9, total: 16e9, swap_total: 4e9, swap_percent: 6 }, process_count: 312,
    processes: [["firefox", 9.1, 1.4e9], ["electron", 6.5, 9e8], ["python", 4.2, 2.1e9], ["code", 3.3, 7e8], ["gnome-shell", 2.1, 4e8], ["Xorg", 1.2, 2e8]].map(([name, cpu, rss], i) => ({ pid: 1000 + i * 37, name, user: "demo", status: "running", threads: 12, cmdline: name, cpu, mem: rss / 16e9 * 100, rss })) };
  if (u === "/api/workspaces") return m === "PUT" ? {} : null;
  if (u === "/api/health") return { gateway: { pid: 4242, uptime: 5400, cpu: 3.2, rss: 4.1e8, threads: 28, managed: true }, machine: { load1: 1.4, cores: 8, mem_percent: 52 },
    llm: { engine: "local", threads: 6, running: 0, calls: 12, errors: 0, avg_ms: 21000, last_ms: 18000, model: "qwen2.5-1.5b" }, children: [{ pid: 4300, name: "mcp-one4all" }], orphans: [] };
  if (u === "/api/weather/search") return [{ name: "Lyon", country: "France", region: "Auvergne-Rhône-Alpes", latitude: 45.75, longitude: 4.85 }, { name: "Lyon", country: "États-Unis", region: "Géorgie", latitude: 32.2, longitude: -82.3 }];
  if (u === "/api/weather") {
    const lat = Number(q.get("lat")), F = q.get("unit") === "fahrenheit", cv = (c) => Math.round(F ? c * 9 / 5 + 32 : c);
    const KIND = { 45.75: ["partly-day", 14], 45.5: ["snow", -4], 30.27: ["clear-day", 28], 64.15: ["rain", 5], 43.3: ["clear-day", 19], 35.68: ["thunder", 24] }[lat] || ["cloudy", 12];
    const days = ["rain", "cloudy", "partly-day", "clear-day", "drizzle"];
    return { success: true, unit: F ? "fahrenheit" : "celsius", temperature_symbol: F ? "°F" : "°C", wind_symbol: F ? "mph" : "km/h", updated: new Date().toISOString().slice(0, 16), timezone: "Europe/Paris",
      temperature: cv(KIND[1]), feels_like: cv(KIND[1] - 2), humidity: 64, wind: F ? 7 : 12, precipitation: 0.2, icon: KIND[0], today: { max: cv(KIND[1] + 3), min: cv(KIND[1] - 5), rain_probability: 40 },
      forecast: days.map((icon, i) => ({ date: new Date(Date.now() + (i + 1) * 864e5).toISOString().slice(0, 10), icon, max: cv(KIND[1] + i), min: cv(KIND[1] - 4 + i), rain_probability: 10 * i })), cached: false };
  }
  if (u === "/api/outlook/calendar") return { cached: false, events: [
    { id: "e1", subject: (EN() ? "Team sync" : "Point d'équipe"), start: day(9, 30), end: day(10), all_day: false, location: (EN() ? "Horizon room" : "Salle Horizon"), organizer: { name: "Sophie Martin", email: "sophie@exemple.fr" }, attendees: 6 },
    { id: "e2", subject: (EN() ? "Atlas code review" : "Revue de code Atlas"), start: day(11), end: day(12), all_day: false, location: "https://visio.exemple.fr/atlas", organizer: { name: "Marc Dubois", email: "marc@exemple.fr" }, attendees: 3 },
    { id: "e3", subject: (EN() ? "Client lunch" : "Déjeuner client"), start: day(12, 30), end: day(14), all_day: false, location: (EN() ? "Le Quai restaurant" : "Restaurant Le Quai"), organizer: { name: "Moi", email: "moi@exemple.fr" }, attendees: 2 },
    { id: "e4", subject: (EN() ? "Annual review" : "Entretien annuel"), start: day(16), end: day(17), all_day: false, location: (EN() ? "HR office" : "Bureau RH"), organizer: { name: "Service RH", email: "rh@exemple.fr" }, attendees: 2 }] };
  if (u === "/api/mail/accounts") return state.accounts ? [{ id: "demo", name: "Perso", email: "demo@exemple.fr", protocol: "imap", in_host: "imap.exemple.fr", in_port: 993, in_ssl: true, smtp_host: "smtp.exemple.fr", smtp_port: 587, smtp_security: "starttls", username: "demo@exemple.fr", download: false, has_password: true }] : [];
  if (u === "/api/mail/folders") return (EN() ? [["INBOX", "Inbox"], ["Sent", "Sent", "sent"], ["Drafts", "Drafts", "drafts"], ["Trash", "Trash", "trash"]] : [["INBOX", "Boîte de réception"], ["Sent", "Envoyés", "sent"], ["Drafts", "Brouillons", "drafts"], ["Trash", "Corbeille", "trash"]]).map(([name, label, special]) => ({ name, label, special }));
  if (u === "/api/mail/messages") return { total: 6, messages: mailList() };
  if (u === "/api/mail/message") return { ...mailList()[0], to: "demo@exemple.fr", cc: "", message_id: "<1@x>", text: EN() ? "Hello,\n\nHere is the corrected version of the supplier contract.\nCan you review it before Thursday?\n\nThanks,\nSophie" : "Bonjour,\n\nVoici la version corrigée du contrat fournisseur.\nPeux-tu la relire avant jeudi ?\n\nMerci,\nSophie", html: "<p><b>Sophie</b></p><img src=\"https://example.com/logo.png\">", attachments: [{ name: "contrat-v2.pdf", type: "application/pdf", size: 183000 }] };
  return null;
};

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "Content-Type, X-Dashboard-Token", "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  if (url.pathname === "/__set") { for (const [k, v] of url.searchParams) state[k] = k === "accounts" ? Number(v) : v; res.writeHead(200, cors); return res.end("ok"); }
  if (url.pathname === "/api/reports/secrets") { req.resume(); res.writeHead(200, { ...cors, "Content-Type": "application/json" }); return res.end('{"names":[]}'); }
  if (url.pathname.startsWith("/api/sheets/") || (url.pathname.startsWith("/api/reports/") && !url.pathname.endsWith("/fetch"))) { // classeurs du Tableur, gardés en mémoire
    let buf = ""; req.on("data", (d) => (buf += d));
    return req.on("end", () => {
      const id = url.pathname.replace(/^\/api\/(sheets|reports)\//, (m) => m[5] === "r" ? "r:" : "");
      if (req.method === "PUT") SHEETS[id] = buf;
      res.writeHead(200, { ...cors, "Content-Type": "application/json" });
      res.end(req.method === "PUT" ? '{"ok":true}' : SHEETS[id] || "null");
    });
  }
  if (url.pathname === "/api/mail/send") { let buf = ""; req.on("data", (d) => (buf += d)); return req.on("end", () => { state.sent = buf; res.writeHead(200, { ...cors, "Content-Type": "application/json" }); res.end("{}"); }); }
  if (url.pathname === "/__sent") { res.writeHead(200, cors); return res.end(state.sent || "{}"); }
  req.resume();
  if (state.down === "1" && url.pathname === "/api/weather") { res.writeHead(502, { ...cors, "Content-Type": "application/json" }); return res.end(JSON.stringify({ error: "Open-Meteo injoignable : [Errno 101] Network is unreachable" })); }
  const body = route(req.method, url.pathname, url.searchParams);
  if (body === null) { res.writeHead(404, { ...cors, "Content-Type": "application/json" }); return res.end('{"error":"mock: route inconnue"}'); }
  res.writeHead(200, { ...cors, "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}).listen(PORT, "127.0.0.1", () => console.log("mock api sur", PORT));
