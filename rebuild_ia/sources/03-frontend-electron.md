# Sources — 03-frontend-electron

Généré par `build_sources_bundle.py`. Chaque bloc = un fichier, à recréer à l'identique au chemin indiqué (relatif à la racine du projet).

<!-- FILE: frontend/electron/i18n-main.cjs sha256=01fed92f21e33c34b365f2d33a68dd22a2b0873ea0fd21b1341609643cb7069c -->
```javascript
// i18n du processus principal (menus, boîtes de dialogue). Même principe que src/i18n.jsx : la CLÉ est le texte français.
// Langue par défaut : celle du système (français si elle commence par « fr », sinon anglais) ; setLang() la change à chaud
// (appelé quand la page principale annonce la langue effective).
const { app } = require("electron");

const EN = {
  // Menus
  "Affichage": "View",
  "Alignement": "Align tiles",
  "Thème": "Theme",
  "Sauvegarde": "Backup",
  "Enregistrer le rapport de débogage": "Save the debug report",
  "Fond": "Background",
  "LLM": "LLM",
  "Aide": "Help",
  "Didacticiel et informations": "Tutorial and information",
  "Langue / Language": "Langue / Language",
  "Automatique": "Automatic",
  "Français": "Français",
  "English": "English",
  // Thèmes
  "Liquid Glass (clair, verre dépoli)": "Liquid Glass (light, frosted glass)",
  "Zenith (sombre, cartes plates)": "Zenith (dark, flat cards)",
  "Lightning (fond vert-bleu, gros panneaux arrondis, menus bleu nuit)": "Lightning (teal-blue background, large rounded panels, midnight-blue menus)",
  "Menthe (clair, panneaux plats, teal/indigo)": "Mint (light, flat panels, teal/indigo)",
  "Braise (charbon, ambre/orange)": "Ember (charcoal, amber/orange)",
  // Thème : options
  "Ondulation d'arrière-plan (style PS3)": "Background waves (PS3 style)",
  "Ondulation d'arrière-plan (style PS3) — indisponible en mode économique": "Background waves (PS3 style) — unavailable in economy mode",
  "Fusion des menus (menu « + » en sections qui s'ouvrent)": "Merged menus (\"+\" menu as sections that open)",
  "Ondulation PS3 indisponible": "PS3 waves unavailable",
  "Le mode économique est activé : l'ondulation d'arrière-plan (style PS3) ne peut pas être activée.\n\nDésactive d'abord « Mode économique (moins de CPU / GPU) » dans le menu Thème.":
    "Economy mode is on: the background waves (PS3 style) cannot be enabled.\n\nFirst turn off \"Economy mode (less CPU / GPU)\" in the Theme menu.",
  "Mode économique (moins de CPU / GPU)": "Economy mode (less CPU / GPU)",
  "Ondulation PS3 désactivée": "PS3 waves turned off",
  "L'ondulation d'arrière-plan (style PS3) est incompatible avec le mode économique : elle a été désactivée. Elle ne pourra être réactivée qu'après avoir quitté le mode économique.":
    "The background waves (PS3 style) are incompatible with economy mode: they have been turned off. They can only be turned back on after leaving economy mode.",
  "Transparence des tuiles": "Tile transparency",
  "Seuil de transparence": "Transparency level",
  "{l} %": "{l} %",
  "{l} % (peu transparent)": "{l} % (slightly transparent)",
  "{l} % (très transparent)": "{l} % (very transparent)",
  // Sauvegarde
  "Sauvegarder la configuration…": "Back up configuration…",
  "Restaurer une sauvegarde…": "Restore a backup…",
  "Choisir le répertoire de sauvegarde": "Choose the backup folder",
  "Sauvegarde créée": "Backup created",
  "{file}\n\nElle contient le coffre chiffré et la clé API du LLM : garde-la en lieu sûr.": "{file}\n\nIt contains the encrypted vault and the LLM API key: keep it in a safe place.",
  "Sauvegarde impossible": "Backup failed",
  "Choisir une sauvegarde à restaurer": "Choose a backup to restore",
  "Sauvegarde Dashboard": "Dashboard backup",
  "Restauration impossible": "Restore failed",
  "Archive illisible : {message}": "Unreadable archive: {message}",
  "Ce zip n'est pas une sauvegarde du Dashboard.": "This zip is not a Dashboard backup.",
  "Restaurer": "Restore",
  "Annuler": "Cancel",
  "Restaurer cette sauvegarde ?": "Restore this backup?",
  "Les tuiles et la configuration actuelles seront remplacées par celles de la sauvegarde ({names}). L'état actuel est d'abord archivé dans gateway/data/backups/.":
    "The current tiles and configuration will be replaced by those of the backup ({names}). The current state is first archived in gateway/data/backups/.",
  // Fond
  "Sens du dégradé": "Gradient direction",
  "Horizontal (gauche → droite)": "Horizontal (left → right)",
  "Vertical (haut → bas)": "Vertical (top → bottom)",
  "Diagonale ↘": "Diagonal ↘",
  "Diagonale ↗": "Diagonal ↗",
  "Nuancier et angle…": "Color palette and angle…",
  "Réinitialiser le fond": "Reset background",
  // LLM
  "Moteur LLM…": "LLM engine…",
  "Revenir au LLM local embarqué": "Switch back to the embedded local LLM",
  "Modèle du LLM local": "Local LLM model",
  "Qwen 2.5 3B (qualité, version actuelle)": "Qwen 2.5 3B (quality, current version)",
  "Qwen 2.5 1.5B (rapide, ~2x)": "Qwen 2.5 1.5B (fast, ~2x)",
  "Accélération GPU (Vulkan)": "GPU acceleration (Vulkan)",
  // Divers
  "Terminal indisponible : {message}": "Terminal unavailable: {message}",
  "Cible invalide": "Invalid target",
  "Introuvable : {target}": "Not found: {target}",
  "Indique un chemin absolu ou un nom de commande": "Give an absolute path or a command name",
  "Commande introuvable dans le PATH : {target}": "Command not found in PATH: {target}",
  "Choisir l'application à lancer": "Choose the application to launch",
  "Erreur : {message}": "Error: {message}",
  "Gateway injoignable": "Gateway unreachable",
  "Préparation du Dashboard en cours (première fois seulement)…": "Preparing the Dashboard (first time only)…",
  "Réessayer": "Retry",
  "Échec de la préparation": "Setup failed",
  "Étape {n}/{total} : {label} ({pct} %)": "Step {n}/{total}: {label} ({pct} %)",
  "Démarrage…": "Starting…",
};

let lang = String(app.getLocale() || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
const setLang = (l) => { lang = l === "en" ? "en" : "fr"; };
const getLang = () => lang;
function t(fr, vars) {
  let s = lang === "en" && EN[fr] !== undefined ? EN[fr] : fr;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
module.exports = { t, setLang, getLang };

```

<!-- FILE: frontend/electron/main.cjs sha256=a24f0e48daf5ac97dfde0576c336043f1340d40d60b2db0adc3bb3f83516294e -->
```javascript
// Processus principal : démarre la Gateway Python, attend qu'elle réponde, ouvre la fenêtre.
const { app, BrowserWindow, Menu, screen, session, ipcMain, shell, dialog, Notification } = require("electron");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { t, setLang, getLang } = require("./i18n-main.cjs");

const GATEWAY_DIR = path.join(__dirname, "..", "..", "gateway");
const PORT = 8000;
let gateway;

// Profil Electron (cookies et connexions des tuiles web, stockage local) : dans le dossier du projet, pas dans le compte utilisateur.
// À lancer avant « ready ». Première fois : on reprend l'ancien profil (~/.config/<nom>) pour ne perdre aucune connexion.
const PROFILE_DIR = path.join(GATEWAY_DIR, "data", "electron-profile");
(() => {
  const fs = require("node:fs");
  const old = app.getPath("userData");
  if (!fs.existsSync(PROFILE_DIR) && fs.existsSync(old) && path.resolve(old) !== path.resolve(PROFILE_DIR)) {
    try {
      fs.mkdirSync(PROFILE_DIR, { recursive: true });
      const skip = /^(Singleton|Cache$|Code Cache|GPUCache|DawnCache|ShaderCache|GrShaderCache|Crashpad|blob_storage)/;
      fs.cpSync(old, PROFILE_DIR, { recursive: true, filter: (src) => !skip.test(path.basename(src)) });
    } catch (e) { console.error("[profil] reprise de l'ancien profil impossible :", e.message); }
  }
  fs.mkdirSync(PROFILE_DIR, { recursive: true, mode: 0o700 });
  app.setPath("userData", PROFILE_DIR);
})();
const TOKEN = crypto.randomBytes(32).toString("hex"); // jeton du coffre : par lancement, uniquement pour la fenêtre principale

// Une ancienne Gateway (session précédente mal fermée) peut encore tenir le port : la nouvelle ne démarrerait pas,
// et la fenêtre parlerait à un vieux serveur (ancien code, autre jeton du coffre/LLM -> « jeton invalide », réglages perdus).
// On libère donc le port, mais seulement si le processus est bien NOTRE Gateway (même dossier, server.py).
function freeGatewayPort() {
  const fs = require("node:fs");
  if (process.platform === "win32") { // Windows : processus dont la ligne de commande contient notre dossier Gateway et server.py
    const dir = fs.realpathSync(GATEWAY_DIR).replace(/'/g, "''");
    const ps = `Get-CimInstance Win32_Process | Where-Object { $_.ProcessId -ne ${process.pid} -and $_.CommandLine -like '*${dir}*' -and $_.CommandLine -like '*server.py*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }`;
    try { require("node:child_process").spawnSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { timeout: 15000, windowsHide: true }); } catch {}
    return;
  }
  if (process.platform !== "linux") return;
  const gwDir = fs.realpathSync(GATEWAY_DIR);
  const mine = (pid) => { // processus = NOTRE Gateway (même dossier, server.py)
    try { return fs.realpathSync(`/proc/${pid}/cwd`) === gwDir && fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").includes("server.py"); } catch { return false; }
  };
  const stop = (pid, why) => {
    console.error(`[electron] Gateway ${why} (pid ${pid}) arrêtée`);
    try { process.kill(pid, "SIGTERM"); } catch { return; }
    for (let i = 0; i < 30; i++) {  // attend (3 s max) l'arrêt ; une Gateway en plein calcul LLM ignore SIGTERM : SIGKILL ensuite
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
      try { process.kill(pid, 0); } catch { return; }
    }
    try { process.kill(pid, "SIGKILL"); } catch {}
  };
  // 1) le processus qui tient le port
  const out = require("node:child_process").spawnSync("ss", ["-ltnpH", "sport", "=", `:${PORT}`], { encoding: "utf8" }).stdout || "";
  for (const m of out.matchAll(/pid=(\d+)/g)) if (mine(Number(m[1]))) stop(Number(m[1]), "ancienne");
  // 2) les orphelins (parent = init) : anciennes sessions mal fermées, qui brûlent du CPU (LLM) sans plus servir personne
  try {
    for (const name of fs.readdirSync("/proc")) {
      if (!/^\d+$/.test(name) || !mine(Number(name))) continue;
      const ppid = Number(/^PPid:\s*(\d+)/m.exec(fs.readFileSync(`/proc/${name}/status`, "utf8"))?.[1]);
      if (ppid === 1) stop(Number(name), "orpheline");
    }
  } catch { /* /proc illisible : on ne touche à rien */ }
}

function startGateway() {
  freeGatewayPort();
  const python = process.platform === "win32"
    ? path.join(GATEWAY_DIR, ".venv", "Scripts", "python.exe")
    : path.join(GATEWAY_DIR, ".venv", "bin", "python");
  gateway = spawn(python, ["server.py", "--http"], {
    cwd: GATEWAY_DIR,
    // DASHBOARD_PARENT_PID : la Gateway s'arrête seule si Electron disparaît (plantage, kill -9) ; detached = groupe de processus
    // propre, pour arrêter d'un coup la Gateway ET ses MCP enfants.
    env: { ...process.env, DASHBOARD_TOKEN: TOKEN, DASHBOARD_PARENT_PID: String(process.pid), MAIL_PROVIDER: process.env.MAIL_PROVIDER || "outlook" },
    stdio: ["ignore", "pipe", "pipe"], // relayés vers la console ET gardés en mémoire pour le rapport de débogage
    detached: process.platform !== "win32",
    windowsHide: true, // Windows : pas de fenêtre console pour la Gateway
  });
  gateway.stdout.on("data", (d) => { process.stdout.write(d); keepLog(d); });
  gateway.stderr.on("data", (d) => { process.stderr.write(d); keepLog(d); });
  gateway.on("exit", (code) => console.error(`[electron] Gateway arrêtée (code ${code})`));
}

// Dernières sorties de la Gateway (≈ 300 Ko) : jointes au rapport du mode débogage.
let gatewayLog = "";
function keepLog(chunk) { gatewayLog += chunk.toString("utf8"); if (gatewayLog.length > 300000) gatewayLog = gatewayLog.slice(-300000); }
const maskSecrets = (x) => String(x).replace(/(bearer\s+)[\w.~+/=-]{8,}/gi, "$1[masqué]")
  .replace(/((?:token|password|passwd|secret|api[_-]?key|authorization|cookie)["']?\s*[:=]\s*["']?)[^\s"',;&}]{3,}/gi, "$1[masqué]")
  .split(TOKEN).join("[jeton]");

// Arrête la Gateway et TOUT son groupe (MCP enfants compris) : SIGTERM, puis SIGKILL après 2,5 s (un calcul LLM ignore SIGTERM).
function signalGateway(sig) {
  const g = gateway;
  if (!g || !g.pid) return;
  try {
    if (process.platform === "win32") require("node:child_process").spawnSync("taskkill", ["/pid", String(g.pid), "/T", "/F"]);
    else process.kill(-g.pid, sig);
  } catch { /* déjà arrêtée */ }
}
function stopGateway() {
  return new Promise((resolve) => {
    const g = gateway;
    if (!g || g.exitCode !== null) return resolve();
    const t = setTimeout(() => { signalGateway("SIGKILL"); setTimeout(resolve, 300); }, 2500);
    g.once("exit", () => { clearTimeout(t); signalGateway("SIGKILL"); resolve(); }); // le groupe est balayé même si la Gateway est partie seule
    signalGateway("SIGTERM");
  });
}
// « Stop / Start » : tout remettre d'aplomb (Gateway, MCP, LLM déchargé, orphelins) puis recharger la fenêtre.
let restarting = false;
ipcMain.handle("gateway-restart", async (e) => {
  if (restarting) return false;
  restarting = true;
  try {
    await stopGateway();
    startGateway();           // libère aussi le port et tue les orphelins (freeGatewayPort)
    await waitForGateway(120);
    const w = BrowserWindow.fromWebContents(e.sender);
    if (w && !w.isDestroyed()) w.webContents.reload();
    return true;
  } finally { restarting = false; }
});

// Notifications de bureau (mail urgent, rendez-vous, ticket) demandées par la page ; un clic ramène la fenêtre au premier plan.
ipcMain.on("notify", (_e, title, body) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: String(title || "Dashboard").slice(0, 120), body: String(body || "").slice(0, 300), silent: false });
  n.on("click", () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); } });
  n.show();
});

// Windows : préparation du premier lancement (environnements Python, modèle LLM) faite par first-run.ps1, qui écrit setup-status.json.
// Tant qu'elle n'est pas terminée, la fenêtre affiche une page de progression (étape, %, erreur + « Réessayer ») au lieu d'un écran blanc.
const APP_ROOT = path.join(GATEWAY_DIR, "..");
const SETUP_STATUS = path.join(APP_ROOT, "setup-status.json");
const readSetup = () => { try { return JSON.parse(fs.readFileSync(SETUP_STATUS, "utf8").replace(/^\uFEFF/, "")); } catch { return null; } };
const setupDone = () => {
  const py = path.join(GATEWAY_DIR, ".venv", "Scripts", "python.exe");
  try {
    const ver = fs.readFileSync(path.join(APP_ROOT, "VERSION"), "utf8").trim();
    return fs.existsSync(py) && fs.readFileSync(path.join(APP_ROOT, ".setup-done"), "utf8").trim() === ver;
  } catch { return false; }
};
let setupProc = null;
function runSetup() {
  if (setupProc) return;
  try { fs.writeFileSync(SETUP_STATUS, JSON.stringify({ state: "running", step: 0, total: 3, label: "", pct: 0, error: "" })); } catch { /* lecture seule */ }
  setupProc = spawn("powershell.exe", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", path.join(APP_ROOT, "first-run.ps1"), "-Dir", APP_ROOT, "-Silent"], { windowsHide: true, stdio: "ignore" });
  const end = () => { setupProc = null; };
  setupProc.on("exit", end); setupProc.on("error", (e) => { end(); try { fs.writeFileSync(SETUP_STATUS, JSON.stringify({ state: "error", error: String(e.message) })); } catch { /* ignore */ } });
}
const SETUP_PAGE = (title, retry) => "data:text/html;charset=utf-8," + encodeURIComponent(`<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#16181d;color:#e8e6e3;font:15px Segoe UI,sans-serif"><div style="width:min(560px,86vw)"><h2 style="margin:0 0 6px;color:#f5b400">Dashboard</h2><div id="t" style="margin-bottom:18px">${title}</div><div style="height:10px;background:#2a2d35;border-radius:6px;overflow:hidden"><div id="b" style="height:100%;width:0;background:#f5b400;transition:width .5s"></div></div><div id="s" style="margin-top:12px;opacity:.8"></div><pre id="e" style="color:#ff8a80;white-space:pre-wrap"></pre><button id="r" style="display:none;margin-top:10px;padding:8px 18px;border:0;border-radius:6px;background:#f5b400;cursor:pointer" onclick="window.dashboard.setupRetry()">${retry}</button></div><script>window.__setup=(o)=>{document.getElementById("b").style.width=o.pct+"%";document.getElementById("s").textContent=o.text;document.getElementById("e").textContent=o.error||"";document.getElementById("r").style.display=o.error?"inline-block":"none"}</script>`);
async function ensureSetup(win) {
  if (process.platform !== "win32" || process.env.VITE_DEV_URL || !fs.existsSync(path.join(APP_ROOT, "first-run.ps1"))) return;
  if (setupDone()) return;
  const st = readSetup();
  const fresh = st && st.state === "running" && Date.now() - fs.statSync(SETUP_STATUS).mtimeMs < 5 * 60 * 1000;
  if (!fresh) runSetup();  // aucun traitement en cours (ex. l'installation MSI) : on le lance nous-mêmes
  win.loadURL(SETUP_PAGE(t("Préparation du Dashboard en cours (première fois seulement)…"), t("Réessayer")));
  ipcMain.on("setup-retry", () => runSetup());
  while (!setupDone()) {
    const s = readSetup() || {};
    const err = s.state === "error" && !setupProc ? (s.error || t("Échec de la préparation")) : "";
    const text = err ? "" : s.label ? t("Étape {n}/{total} : {label} ({pct} %)", { n: s.step || 1, total: s.total || 3, label: s.label, pct: s.pct || 0 }) : t("Démarrage…");
    if (!win.isDestroyed()) win.webContents.executeJavaScript(`window.__setup&&window.__setup(${JSON.stringify({ pct: s.pct || 0, text, error: err })})`).catch(() => {});
    else return;
    await new Promise((r) => setTimeout(r, 1000));
  }
}

function waitForGateway(retries = 60) {
  return new Promise((resolve, reject) => {
    const attempt = (n) => {
      http.get({ host: "127.0.0.1", port: PORT, path: "/api/skills" }, (res) => { res.resume(); resolve(); })
        .on("error", () => (n <= 0 ? reject(new Error(t("Gateway injoignable"))) : setTimeout(() => attempt(n - 1), 500)));
    };
    attempt(retries);
  });
}

// Session des tuiles web : persistante (cookies/stockage gardés entre deux lancements). Les cookies « de session »
// (sans date d'expiration) sont normalement perdus à la fermeture : on leur donne 30 jours pour garder les connexions.
// Sauvegarde / restauration de la configuration (tuiles, registre, fond, thème, profils MCP, moteur LLM, coffre chiffré) en .zip.
const DATA_DIR = path.join(GATEWAY_DIR, "data");
const BACKUP_FILES = ["layout.json", "registry.json", "background.json", "theme.json", "mcp_profiles.json", "llm.json", "skill_prompts.json", "workspaces.json", "screens.json", "window.json", "network.json", "vault.enc", "secrets_index.json"]; // pas le cache MCP
const pad = (n) => String(n).padStart(2, "0");
const stamp = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
// Dossiers ajoutés par l'utilisateur, sauvegardés avec les réglages : MCP ajoutés (marqueur .dashboard-added.json) et skills générés
// (marqueur .generated). Hors venv, node_modules, caches : les dépendances sont réinstallées après restauration (/api/mcps/repair).
const PROJECT_DIR = path.join(GATEWAY_DIR, "..");
const USER_DIRS = [
  { prefix: "mcps", dir: path.join(PROJECT_DIR, "mcp-one4all", "Add-on-Mcp-Rag"), mark: ".dashboard-added.json" },
  { prefix: "skills", dir: path.join(GATEWAY_DIR, "skills"), mark: ".generated" },
];
const EXCEL_DIR = path.join(GATEWAY_DIR, "data", "excel"); // dossier Excel du Dashboard : classeurs à plat, sauvegardés sous excel/
const SOUNDS_DIR = path.join(GATEWAY_DIR, "data", "sounds"); // sons d'alerte ajoutés : fichiers à plat, sauvegardés sous sounds/
const KNOWLEDGE_DIR = path.join(GATEWAY_DIR, "data", "knowledge"); // bases de connaissances : <base>/index.json + <base>/files/<doc>, sauvegardées sous knowledge/
const REPORTS_DIR = path.join(GATEWAY_DIR, "data", "reports"); // définitions de la tuile Rapport (sans secrets), sauvegardées sous reports/
const SHEETS_DIR = path.join(GATEWAY_DIR, "data", "sheets"); // classeurs de la tuile Tableur : <id>.json, sauvegardés sous sheets/
const SKIP_DIRS = new Set([".git", ".venv", "venv", "node_modules", "__pycache__"]);
const SKIP_FILES = new Set([".deps-installed"]);
function collectUserDirs() {
  const fs = require("node:fs"), out = {};
  const walk = (abs, rel) => {
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(path.join(abs, e.name), `${rel}/${e.name}`); }
      else if (e.isFile() && !SKIP_FILES.has(e.name)) out[`${rel}/${e.name}`] = new Uint8Array(fs.readFileSync(path.join(abs, e.name)));
    }
  };
  for (const u of USER_DIRS) {
    if (!fs.existsSync(u.dir)) continue;
    for (const d of fs.readdirSync(u.dir, { withFileTypes: true })) {
      if (d.isDirectory() && fs.existsSync(path.join(u.dir, d.name, u.mark))) walk(path.join(u.dir, d.name), `${u.prefix}/${d.name}`);
    }
  }
  return out;
}
function restoreMcpCfg(entries) { // seuls les chemins connus (liste fermée) sont réécrits
  const fs = require("node:fs");
  for (const f of MCP_CFG_FILES) {
    const data = entries[`mcpcfg/${f}`];
    if (!data) continue;
    const dest = path.join(ADD_ON_DIR, f);
    if (!fs.existsSync(path.dirname(dest))) continue;
    fs.writeFileSync(dest + ".tmp", Buffer.from(data), { mode: 0o600 }); fs.renameSync(dest + ".tmp", dest);
  }
}
function restoreSounds(entries) { // sounds/<fichier> : nom à plat, extension audio seulement
  const fs = require("node:fs");
  for (const [name, data] of Object.entries(entries)) {
    const m = /^sounds\/([^/\\]+\.(mp3|wav|ogg|m4a|flac))$/i.exec(name);
    if (!m || m[1].startsWith(".")) continue;
    fs.mkdirSync(SOUNDS_DIR, { recursive: true });
    fs.writeFileSync(path.join(SOUNDS_DIR, m[1]), Buffer.from(data), { mode: 0o600 });
  }
}
function restoreExcel(entries) { // excel/<fichier> : nom à plat, extension de tableur seulement ; les fichiers présents mais absents de la sauvegarde sont gardés
  const fs = require("node:fs");
  for (const [name, data] of Object.entries(entries)) {
    const m = /^excel\/([^/\\]+\.(xlsx|xltx|ods|ots|csv))$/i.exec(name);
    if (!m || m[1].startsWith(".")) continue;
    fs.mkdirSync(EXCEL_DIR, { recursive: true });
    fs.writeFileSync(path.join(EXCEL_DIR, m[1]), Buffer.from(data), { mode: 0o600 });
  }
}
function restoreKnowledge(entries) { // knowledge/<base>/index.json | files/<nom> ; remplace les bases actuelles seulement si la sauvegarde en contient
  const fs = require("node:fs");
  const items = Object.entries(entries).filter(([n]) => /^knowledge\/[^/\\.][^/\\]*\/(index\.json|files\/[^/\\]+)$/.test(n));
  if (!items.length) return;
  fs.rmSync(KNOWLEDGE_DIR, { recursive: true, force: true });
  for (const [name, data] of items) {
    const dest = path.join(KNOWLEDGE_DIR, ...name.split("/").slice(1));
    if (!dest.startsWith(KNOWLEDGE_DIR + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(data), { mode: 0o600 });
  }
}
function restoreSheets(entries) { // sheets/<id>.json et reports/<id>.json ; remplace le dossier seulement si la sauvegarde en contient
  const fs = require("node:fs");
  for (const [prefix, dir] of [["sheets", SHEETS_DIR], ["reports", REPORTS_DIR]]) {
    const re = new RegExp(`^${prefix}/[A-Za-z0-9_-]{1,64}\\.json$`);
    const items = Object.entries(entries).filter(([n]) => re.test(n));
    if (!items.length) continue;
    fs.rmSync(dir, { recursive: true, force: true });
    fs.mkdirSync(dir, { recursive: true });
    for (const [name, data] of items) fs.writeFileSync(path.join(dir, name.slice(prefix.length + 1)), Buffer.from(data), { mode: 0o600 });
  }
}
function restoreUserDirs(entries) { // écrit mcps/<nom>/… et skills/<nom>/… ; chemins validés (pas de .. ni de chemin absolu)
  const fs = require("node:fs");
  for (const [name, data] of Object.entries(entries)) {
    const parts = name.split("/");
    const u = USER_DIRS.find((x) => x.prefix === parts[0]);
    if (!u || parts.length < 3 || parts.some((p) => p === ".." || p === "" || p.includes("\\"))) continue;
    const dest = path.join(u.dir, ...parts.slice(1));
    if (!dest.startsWith(u.dir + path.sep)) continue;
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, Buffer.from(data), { mode: 0o600 });
  }
}
function repairMcps() { // recrée venv / dépendances des MCP restaurés (Gateway déjà lancée ; échec silencieux)
  const req = require("node:http").request({ host: "127.0.0.1", port: PORT, path: "/api/mcps/repair", method: "POST", headers: { "X-Dashboard-Token": TOKEN, "Content-Type": "application/json" } }, (r) => r.resume());
  req.on("error", () => {}); req.end("{}");
}
// Parties NON protégées des configs de MCP (options, dossier par défaut…) gardées dans le projet ; les secrets et identifiants sont
// dans le coffre. Sauvegardées sous mcpcfg/<chemin relatif à Add-on-Mcp-Rag>.
const ADD_ON_DIR = path.join(PROJECT_DIR, "mcp-one4all", "Add-on-Mcp-Rag");
const MCP_CFG_FILES = ["mcp-outlook/config/exchange_mail_config.json", "mcp-serveur-jira-confluence/config/jira_config.json", "mcp-serveur-jira-confluence/config/confluence_config.json",
  "mcp-gitlab/config.json", "mcp-opensearch/config.json", "mcp-prometheus/config.json", "mcp-sql/config.json", "mcp-slack/config.json"];
function lockVault() { // verrouille le coffre AVANT de réécrire vault.enc : sinon la clé et les données d'avant resteraient en mémoire et écraseraient le coffre restauré
  return new Promise((res) => {
    const req = require("node:http").request({ host: "127.0.0.1", port: PORT, path: "/api/vault/lock", method: "POST", headers: { "X-Dashboard-Token": TOKEN, "Content-Type": "application/json" } }, (r) => { r.resume(); r.on("end", res); });
    req.on("error", res); req.setTimeout(5000, () => { req.destroy(); res(); }); req.end("{}");
  });
}
function zipData() {
  const { zipSync, strToU8 } = require("fflate");
  const fs = require("node:fs");
  const files = {};
  for (const f of BACKUP_FILES) { const p = path.join(DATA_DIR, f); if (fs.existsSync(p)) files[f] = new Uint8Array(fs.readFileSync(p)); }
  Object.assign(files, collectUserDirs());
  for (const f of MCP_CFG_FILES) { const p = path.join(ADD_ON_DIR, f); if (fs.existsSync(p)) files[`mcpcfg/${f}`] = new Uint8Array(fs.readFileSync(p)); }
  if (fs.existsSync(SOUNDS_DIR)) for (const f of fs.readdirSync(SOUNDS_DIR)) { const p = path.join(SOUNDS_DIR, f); if (fs.statSync(p).isFile()) files[`sounds/${f}`] = new Uint8Array(fs.readFileSync(p)); }
  if (fs.existsSync(EXCEL_DIR)) for (const f of fs.readdirSync(EXCEL_DIR)) { const p = path.join(EXCEL_DIR, f); if (/\.(xlsx|xltx|ods|ots|csv)$/i.test(f) && !f.startsWith(".") && fs.statSync(p).isFile()) files[`excel/${f}`] = new Uint8Array(fs.readFileSync(p)); }
  if (fs.existsSync(SHEETS_DIR)) for (const f of fs.readdirSync(SHEETS_DIR)) { if (/^[A-Za-z0-9_-]{1,64}\.json$/.test(f)) files[`sheets/${f}`] = new Uint8Array(fs.readFileSync(path.join(SHEETS_DIR, f))); }
  if (fs.existsSync(REPORTS_DIR)) for (const f of fs.readdirSync(REPORTS_DIR)) { if (/^[A-Za-z0-9_-]{1,64}\.json$/.test(f)) files[`reports/${f}`] = new Uint8Array(fs.readFileSync(path.join(REPORTS_DIR, f))); }
  if (fs.existsSync(KNOWLEDGE_DIR)) {
    const walkK = (abs, rel) => { for (const e of fs.readdirSync(abs, { withFileTypes: true })) { const p = path.join(abs, e.name); if (e.isDirectory()) walkK(p, `${rel}/${e.name}`); else if (e.isFile()) files[`${rel}/${e.name}`] = new Uint8Array(fs.readFileSync(p)); } };
    walkK(KNOWLEDGE_DIR, "knowledge");
  }
  files["backup-info.json"] = strToU8(JSON.stringify({ app: "dashboard", date: new Date().toISOString(), files: Object.keys(files) }, null, 2));
  return zipSync(files, { level: 6 });
}
async function backupConfig(win) {
  const fs = require("node:fs");
  const r = await dialog.showOpenDialog(win, { title: t("Choisir le répertoire de sauvegarde"), properties: ["openDirectory", "createDirectory"], defaultPath: app.getPath("documents") });
  if (r.canceled || !r.filePaths[0]) return;
  let file = path.join(r.filePaths[0], `dashboard-sauvegarde-${stamp()}.zip`);
  if (fs.existsSync(file)) { const d = new Date(); file = file.replace(/\.zip$/, `-${pad(d.getHours())}h${pad(d.getMinutes())}m${pad(d.getSeconds())}.zip`); }
  try {
    fs.writeFileSync(file, zipData(), { mode: 0o600 });
    dialog.showMessageBox(win, { type: "info", message: t("Sauvegarde créée"), detail: t("{file}\n\nElle contient le coffre chiffré et la clé API du LLM : garde-la en lieu sûr.", { file }) });
  } catch (e) { dialog.showErrorBox(t("Sauvegarde impossible"), e.message); }
}
async function restoreConfig(win) {
  const fs = require("node:fs");
  const r = await dialog.showOpenDialog(win, { title: t("Choisir une sauvegarde à restaurer"), properties: ["openFile"], filters: [{ name: t("Sauvegarde Dashboard"), extensions: ["zip"] }], defaultPath: app.getPath("documents") });
  if (r.canceled || !r.filePaths[0]) return;
  let entries;
  try {
    entries = require("fflate").unzipSync(new Uint8Array(fs.readFileSync(r.filePaths[0])));
  } catch (e) { return dialog.showErrorBox(t("Restauration impossible"), t("Archive illisible : {message}", { message: e.message })); }
  const names = [...BACKUP_FILES.filter((f) => entries[f]), ...new Set(Object.keys(entries).filter((n) => /^(mcps|skills|sounds|excel|mcpcfg|knowledge|sheets|reports)\//.test(n)).map((n) => n.split("/").slice(0, 2).join("/")))];
  if (!entries["backup-info.json"] || !names.length) return dialog.showErrorBox(t("Restauration impossible"), t("Ce zip n'est pas une sauvegarde du Dashboard."));
  const ok = await dialog.showMessageBox(win, { type: "warning", buttons: [t("Restaurer"), t("Annuler")], defaultId: 1, cancelId: 1, message: t("Restaurer cette sauvegarde ?"),
    detail: t("Les tuiles et la configuration actuelles seront remplacées par celles de la sauvegarde ({names}). L'état actuel est d'abord archivé dans gateway/data/backups/.", { names: names.join(", ") }) });
  if (ok.response !== 0) return;
  try {
    fs.mkdirSync(path.join(DATA_DIR, "backups"), { recursive: true });
    fs.writeFileSync(path.join(DATA_DIR, "backups", `avant-restauration-${stamp()}-${Date.now()}.zip`), zipData(), { mode: 0o600 });
    win.webContents.send("dashboard-menu", { type: "discard-pending" }); // la page ne doit pas réécrire l'ancien état par-dessus
    await new Promise((res) => setTimeout(res, 300));
    await lockVault();
    for (const f of BACKUP_FILES) {
      const p = path.join(DATA_DIR, f);
      if (!entries[f] && ["vault.enc", "secrets_index.json"].includes(f)) continue; // jamais supprimer le coffre actuel (sauvegarde d'avant le coffre)
      if (entries[f]) { fs.writeFileSync(p + ".tmp", Buffer.from(entries[f]), { mode: 0o600 }); fs.renameSync(p + ".tmp", p); }
      else if (fs.existsSync(p)) fs.unlinkSync(p); // absent de la sauvegarde = absent après restauration
    }
    restoreUserDirs(entries);
    restoreSounds(entries);
    restoreExcel(entries);
    restoreKnowledge(entries);
    restoreSheets(entries);
    restoreMcpCfg(entries);
    repairMcps();
    win.webContents.reloadIgnoringCache();
  } catch (e) { dialog.showErrorBox(t("Restauration impossible"), e.message); }
}

// Lanceur d'applications : une tuile pointe vers une application (exécutable, raccourci .desktop, document) choisie par
// l'utilisateur ; elle n'exécute QUE cette cible, sans shell (pas d'injection), depuis la page principale uniquement.
const fsx = require("node:fs");
const cp = require("node:child_process");
function resolveTarget(raw) {
  const target = String(raw || "").trim();
  if (!target || target.length > 1024 || /[\0\n\r]/.test(target)) throw new Error(t("Cible invalide"));
  if (path.isAbsolute(target)) { if (!fsx.existsSync(target)) throw new Error(t("Introuvable : {target}", { target })); return target; }
  if (/[\\/]/.test(target)) throw new Error(t("Indique un chemin absolu ou un nom de commande"));
  for (const dir of (process.env.PATH || "").split(path.delimiter)) { // simple nom de commande : recherche dans le PATH
    for (const ext of process.platform === "win32" ? [".exe", ".cmd", ".bat", ".lnk", ""] : [""]) {
      const f = path.join(dir, target + ext);
      try { if (fsx.statSync(f).isFile()) return f; } catch {}
    }
  }
  throw new Error(t("Commande introuvable dans le PATH : {target}", { target }));
}
function readDesktop(file) { // clés Name / Icon de la section [Desktop Entry]
  const out = {};
  let inEntry = false;
  for (const line of fsx.readFileSync(file, "utf8").split(/\r?\n/)) {
    if (/^\[.*\]$/.test(line)) { inEntry = line === "[Desktop Entry]"; continue; }
    const m = inEntry && /^(Name|Icon)=(.*)$/.exec(line);
    if (m && !(m[1] in out)) out[m[1]] = m[2].trim();
  }
  return out;
}
function findThemeIcon(name) { // résout `Icon=firefox` dans les thèmes d'icônes usuels (Linux)
  const roots = ["/usr/share/pixmaps", path.join(app.getPath("home"), ".local/share/icons"), "/usr/share/icons/hicolor", "/usr/share/icons/Adwaita", "/usr/share/icons/breeze", "/usr/share/icons/Papirus", "/usr/share/icons/Yaru"];
  const sizes = ["256x256", "128x128", "96x96", "64x64", "48x48", "scalable"];
  const flatpak = ["/var/lib/flatpak/exports/share/icons/hicolor", path.join(app.getPath("home"), ".local/share/flatpak/exports/share/icons/hicolor"), "/var/lib/snapd/desktop/icons/hicolor"];
  for (const r of [...roots, ...flatpak]) {
    const cands = [path.join(r, `${name}.png`), path.join(r, `${name}.svg`), ...sizes.flatMap((z) => [path.join(r, z, "apps", `${name}.png`), path.join(r, z, "apps", `${name}.svg`)])];
    for (const c of cands) { try { if (fsx.statSync(c).isFile()) return c; } catch {} }
  }
  return null;
}
async function iconFor(file, desktop) {
  try {
    let src = null;
    if (desktop?.Icon) src = path.isAbsolute(desktop.Icon) ? desktop.Icon : findThemeIcon(desktop.Icon);
    if (src && fsx.statSync(src).size < 200000) {
      const mime = src.endsWith(".svg") ? "image/svg+xml" : "image/png";
      return `data:${mime};base64,${fsx.readFileSync(src).toString("base64")}`;
    }
    if (!desktop) { const img = await app.getFileIcon(file, { size: "large" }); if (!img.isEmpty()) return img.resize({ width: 96 }).toDataURL(); }
  } catch {}
  return null;
}
ipcMain.handle("launcher-info", async (_e, raw) => {
  const file = resolveTarget(raw);
  const desktop = file.endsWith(".desktop") ? readDesktop(file) : null;
  return { path: file, name: desktop?.Name || path.basename(file).replace(/\.(desktop|exe|lnk|sh|AppImage)$/i, ""), icon: await iconFor(file, desktop) };
});
ipcMain.handle("launcher-pick", async (e) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const r = await dialog.showOpenDialog(w, { title: t("Choisir l'application à lancer"), properties: ["openFile"],
    defaultPath: process.platform === "linux" ? "/usr/share/applications" : process.platform === "win32" ? process.env.ProgramFiles || "C:\\" : "/Applications" });
  return r.canceled || !r.filePaths[0] ? null : r.filePaths[0];
});
ipcMain.handle("launcher-run", async (_e, raw, argsRaw) => {
  const file = resolveTarget(raw);
  const args = (String(argsRaw || "").match(/"[^"]*"|'[^']*'|\S+/g) || []).map((a) => a.replace(/^(["'])(.*)\1$/, "$2")).slice(0, 32);
  const detach = (cmd, a) => new Promise((resolve, reject) => {
    const c = cp.spawn(cmd, a, { detached: true, stdio: "ignore", cwd: app.getPath("home"), shell: false });
    c.once("error", reject);
    setTimeout(() => { c.unref(); resolve(true); }, 300);  // si le processus n'a pas échoué tout de suite, il est parti
  });
  if (file.endsWith(".desktop") && process.platform === "linux") {
    try { return await detach("gio", ["launch", file]); }
    catch { return await detach("gtk-launch", [path.basename(file, ".desktop")]); }
  }
  let executable = process.platform === "win32" ? /\.(exe|com)$/i.test(file) : (() => { try { fsx.accessSync(file, fsx.constants.X_OK); return fsx.statSync(file).isFile(); } catch { return false; } })();
  if (executable) return await detach(file, args);
  const err = await shell.openPath(file); // document, raccourci, script non exécutable : application associée du système
  if (err) throw new Error(err);
  return true;
});

// Terminal intégré : un pty par tuile (PowerShell sous Windows, shell de l'utilisateur sous Linux/macOS), piloté par la page principale uniquement.
const ptys = new Map();
function termShell() {
  if (process.platform === "win32") return { file: "powershell.exe", args: ["-NoLogo"] };
  return { file: process.env.SHELL || "/bin/bash", args: ["-l"] };
}
ipcMain.on("term-open", (e, id, cols, rows) => {
  if (ptys.has(id)) return;
  try {
    const pty = require("node-pty");
    const sh = termShell();
    const p = pty.spawn(sh.file, sh.args, { name: "xterm-256color", cols: cols || 80, rows: rows || 24, cwd: app.getPath("home"), env: process.env });
    ptys.set(id, p);
    p.onData((d) => { if (!e.sender.isDestroyed()) e.sender.send("term-data", id, d); });
    p.onExit(({ exitCode }) => { ptys.delete(id); if (!e.sender.isDestroyed()) e.sender.send("term-exit", id, exitCode); });
  } catch (err) {
    if (!e.sender.isDestroyed()) e.sender.send("term-data", id, `\r\n${t("Terminal indisponible : {message}", { message: err.message })}\r\n`);
  }
});
ipcMain.on("term-write", (_e, id, data) => ptys.get(id)?.write(String(data)));
ipcMain.on("term-resize", (_e, id, cols, rows) => { try { if (cols > 0 && rows > 0) ptys.get(id)?.resize(cols, rows); } catch {} });
ipcMain.on("term-kill", (_e, id) => { try { ptys.get(id)?.kill(); } catch {} ptys.delete(id); });
app.on("before-quit", () => { for (const p of ptys.values()) { try { p.kill(); } catch {} } ptys.clear(); });

// Liens externes (window.open / target=_blank de l'interface) : ouverts dans le navigateur du système, jamais dans l'appli.
app.on("web-contents-created", (_e, wc) => {
  if (wc.getType() === "webview") return;
  wc.setWindowOpenHandler(({ url }) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return { action: "deny" }; });
  wc.on("will-navigate", (ev, url) => { if (/^https?:\/\//i.test(url) && !/^https?:\/\/(127\.0\.0\.1|localhost)[:/]/.test(url)) { ev.preventDefault(); shell.openExternal(url); } });
});

function persistWebSession() {
  const ses = session.fromPartition("persist:dashboard-web");
  // Agent utilisateur « Chrome » pur : beaucoup d'applis web (SmartRH…) refusent ou dégradent un UA contenant « Electron ».
  ses.setUserAgent(ses.getUserAgent().replace(/\s*Electron\/\S+/i, "").replace(/\s*[\w.-]+\/\d[\w.]*(?=\s+Chrome\/)/, ""));
  ses.cookies.on("changed", (_e, c, _cause, removed) => {
    if (removed || !c.session || !c.domain) return;
    const host = c.domain.replace(/^\./, "");
    ses.cookies.set({
      url: `http${c.secure ? "s" : ""}://${host}${c.path}`, name: c.name, value: c.value, domain: c.domain, path: c.path,
      secure: c.secure, httpOnly: c.httpOnly, sameSite: c.sameSite, expirationDate: Date.now() / 1000 + 30 * 86400,
    }).catch(() => {});
  });
  app.on("before-quit", () => { ses.cookies.flushStore(); ses.flushStorageData(); });
}

// Menu de l'application : menus standards + « Fond » (dégradé : sens et nuancier, appliqués par la page principale).
let currentTheme = "glass";
let wavesOn = false;
let fusionOn = false; // menu « + » fusionné (icônes de sections + fenêtre qui s'ouvre au niveau du bouton)
let llmLocal = { model: "3b", gpu: false }; // réglage du LLM embarqué (miroir de la Gateway, pour cocher le menu)
let ecoOn = false; // mode économique
let uiLang = getLang(), langPref = "auto"; // langue effective du menu + préférence (auto | fr | en) annoncées par la page
let transpOn = false, transpLevel = 25; // transparence des tuiles : active ? + niveau (% de transparence)
const TRANSP_LEVELS = [10, 25, 40, 55, 70, 85];
const THEMES = [["glass", "Liquid Glass (clair, verre dépoli)"], ["zenith", "Zenith (sombre, cartes plates)"], ["lightning", "Lightning (fond vert-bleu, gros panneaux arrondis, menus bleu nuit)"], ["mint", "Menthe (clair, panneaux plats, teal/indigo)"], ["ember", "Braise (charbon, ambre/orange)"]];

function buildMenu(win) {
  const send = (cmd) => () => win.webContents.send("dashboard-menu", cmd);
  const angle = (label, value) => ({ label, click: send({ type: "angle", value }) });
  Menu.setApplicationMenu(Menu.buildFromTemplate([
    { role: "fileMenu" }, { role: "editMenu" }, {
      label: t("Affichage"),
      submenu: [
        { label: t("Alignement"), accelerator: "CmdOrCtrl+Shift+A", click: send({ type: "align" }) },
        { type: "separator" },
        { role: "reload" }, { role: "forceReload" }, { role: "toggleDevTools" }, { type: "separator" },
        { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" },
      ],
    },
    { role: "windowMenu" },
    {
      label: t("Aide"),
      submenu: [{ label: t("Didacticiel et informations"), click: send({ type: "help" }) }],
    },
  ]));
}

ipcMain.on("lang-changed", (e, lang, pref) => {  // la page annonce la langue effective + la préférence : menus et dialogues suivent
  const l = lang === "en" ? "en" : "fr", p = pref === "fr" || pref === "en" ? pref : "auto";
  if (uiLang === l && langPref === p) return;
  uiLang = l; langPref = p; setLang(l);
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

ipcMain.on("theme-changed", (e, name) => {  // la page principale annonce le thème actif : on coche l'entrée du menu
  if (!THEMES.some(([id]) => id === name) || name === currentTheme) return;
  currentTheme = name;
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

ipcMain.on("llm-local-changed", (e, model, gpu) => {  // la page annonce le réglage du LLM local : on coche le menu
  if (llmLocal.model === model && llmLocal.gpu === !!gpu) return;
  llmLocal = { model: model === "1.5b" ? "1.5b" : "3b", gpu: !!gpu };
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});
// Proxy sortant (réglage « Réseau ») : page principale et tuiles web. Les identifiants restent en mémoire, jamais sur disque.
let proxyAuth = null;
app.on("login", (event, _wc, _req, info, cb) => {
  if (!info.isProxy || !proxyAuth?.username) return;
  event.preventDefault();
  cb(proxyAuth.username, proxyAuth.password || "");
});
ipcMain.handle("proxy-set", async (_e, c) => {
  const mode = c?.mode === "manual" && /^https?:\/\//.test(c.url || "") ? "manual" : c?.mode === "none" ? "none" : "system";
  proxyAuth = mode === "manual" ? { username: c.username || "", password: c.password || "" } : null;
  const cfg = mode === "manual"
    ? { mode: "fixed_servers", proxyRules: c.url, proxyBypassRules: `${c.bypass || ""};<local>` }
    : { mode: mode === "none" ? "direct" : "system" };
  for (const s of [session.defaultSession, session.fromPartition("persist:dashboard-web")]) await s.setProxy(cfg);
  return mode;
});
ipcMain.on("app-relaunch", () => { app.relaunch(); app.exit(0); });  // redémarrage demandé par le panneau LLM (Vulkan, nouveau build)

ipcMain.on("eco-changed", (e, on) => {
  if (ecoOn === !!on) return;
  ecoOn = !!on;
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

ipcMain.on("transp-changed", (e, on, level) => {  // idem pour la transparence des tuiles
  if (transpOn === !!on && transpLevel === level) return;
  transpOn = !!on; if (TRANSP_LEVELS.includes(level)) transpLevel = level;
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

ipcMain.on("fusion-changed", (e, on) => {  // idem pour la case « Fusion des menus »
  if (fusionOn === !!on) return;
  fusionOn = !!on;
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

ipcMain.on("waves-changed", (e, on) => {  // idem pour la case « Ondulation »
  if (wavesOn === !!on) return;
  wavesOn = !!on;
  const win = BrowserWindow.fromWebContents(e.sender);
  if (win) buildMenu(win);
});

// Plein écran : fenêtre sans bordure, barre de menus cachée mais affichée quand la souris touche le haut de l'écran.
// Le choix est mémorisé dans gateway/data/window.json et réappliqué à chaque démarrage (aussi via F11 / menu Affichage).
const WINDOW_FILE = path.join(GATEWAY_DIR, "data", "window.json");
function readWindowPrefs() { try { return JSON.parse(require("node:fs").readFileSync(WINDOW_FILE, "utf8")); } catch { return {}; } }
function writeWindowPrefs(p) {
  const fs = require("node:fs");
  try { fs.mkdirSync(path.dirname(WINDOW_FILE), { recursive: true }); fs.writeFileSync(WINDOW_FILE, JSON.stringify({ ...readWindowPrefs(), ...p }), { mode: 0o600 }); } catch {}
}
function setupFullscreen(win) {
  let timer = null, lastTop = 0, closing = false, reveal = readWindowPrefs().menubar === true; // reveal = menu du haut réaffiché quand la souris touche le haut (sinon jamais affiché en plein écran)
  win.on("close", () => { closing = true; }); // la fermeture quitte parfois le plein écran : ne pas effacer le choix
  const tick = () => {
    if (win.isDestroyed() || !reveal) return;
    const p = screen.getCursorScreenPoint(), b = win.getBounds();
    const inside = p.x >= b.x && p.x < b.x + b.width && p.y >= b.y;
    const y = p.y - b.y;
    if (inside && y <= 1) { lastTop = Date.now(); if (!win.isMenuBarVisible()) win.setMenuBarVisibility(true); }
    else if (inside && y <= 60) lastTop = Date.now(); // sur la barre : on la garde
    else if (win.isMenuBarVisible() && Date.now() - lastTop > 2500) win.setMenuBarVisibility(false);
  };
  const apply = (on) => {
    clearInterval(timer);
    if (on) { win.setMenuBarVisibility(false); timer = setInterval(tick, 150); } else win.setMenuBarVisibility(true);
    win.webContents.send("fullscreen-changed", on);
  };
  win.on("enter-full-screen", () => { apply(true); if (!closing) writeWindowPrefs({ fullscreen: true }); });
  win.on("leave-full-screen", () => { apply(false); if (!closing) writeWindowPrefs({ fullscreen: false }); });
  ipcMain.handle("menubar-get", () => reveal);
  ipcMain.handle("menubar-set", (_e, on) => { reveal = !!on; writeWindowPrefs({ menubar: reveal }); if (win.isFullScreen() && !reveal) win.setMenuBarVisibility(false); return reveal; });
  ipcMain.handle("fullscreen-get", () => win.isFullScreen());
  ipcMain.handle("fullscreen-set", (_e, on) => { win.setFullScreen(!!on); return !!on; });
  if (readWindowPrefs().fullscreen !== false) win.setFullScreen(true); // 1er lancement : plein écran sans menu
}

ipcMain.on("app-quit", () => app.quit());
// Mode débogage : informations de la machine hôte + journal de la Gateway (secrets masqués).
ipcMain.handle("debug-collect", () => ({
  app: app.getVersion(), electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node,
  platform: `${process.platform} ${process.arch}`, os: require("node:os").release(), uptimeS: Math.round(process.uptime()),
  memory: process.memoryUsage(), gpu: app.getGPUFeatureStatus(), gatewayPid: gateway?.pid ?? null, gatewayLog: maskSecrets(gatewayLog),
}));
ipcMain.handle("debug-save", async (e, text) => {
  const w = BrowserWindow.fromWebContents(e.sender);
  const stampName = `dashboard-debug-${stamp()}.json`;
  const r = await dialog.showSaveDialog(w, { title: t("Enregistrer le rapport de débogage"), defaultPath: path.join(app.getPath("documents"), stampName), filters: [{ name: "JSON", extensions: ["json"] }] });
  if (r.canceled || !r.filePath) return null;
  require("node:fs").writeFileSync(r.filePath, maskSecrets(String(text)), { mode: 0o600 });
  return r.filePath;
});
ipcMain.on("backup-save", (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) backupConfig(w); });
ipcMain.on("backup-restore", (e) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) restoreConfig(w); });

// Une seule instance : un second lancement (icône, commande) ramène la fenêtre existante au premier plan.
// Le verrou dépend du profil (gateway/data/electron-profile), donc deux dossiers d'installation différents ne se gênent pas.
const SINGLE = app.requestSingleInstanceLock();
if (!SINGLE) app.quit();
app.on("second-instance", () => {
  const w = BrowserWindow.getAllWindows()[0];
  if (!w) return;
  if (w.isMinimized()) w.restore();
  w.show();
  w.focus();
});

app.whenReady().then(async () => {
  if (!SINGLE) return;
  persistWebSession();
  const win = new BrowserWindow({ width: 1200, height: 800, webPreferences: { preload: path.join(__dirname, "preload.cjs"), additionalArguments: [`--dashboard-token=${TOKEN}`], contextIsolation: true, nodeIntegration: false, webviewTag: true } });
  buildMenu(win);
  setupFullscreen(win);
  await ensureSetup(win);
  if (win.isDestroyed()) return;
  win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(`<body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#16181d;color:#f5b400;font:20px Segoe UI,sans-serif">Dashboard…`));  // pas d'écran blanc pendant le démarrage de la Gateway
  startGateway();
  try {
    await waitForGateway();
  } catch (e) {
    win.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(`<h3>${t("Erreur : {message}", { message: e.message })}</h3>`));
    return;
  }
  if (process.env.DASHBOARD_SEND) {  // test visuel : envoie une commande de menu (ex. {"type":"llm-panel"}) après le chargement
    win.webContents.once("did-finish-load", () => setTimeout(() => [].concat(JSON.parse(process.env.DASHBOARD_SEND)).forEach((c) => win.webContents.send("dashboard-menu", c)), 1500));
  }
  if (process.env.DASHBOARD_EVAL) win.webContents.on("console-message", (_e, _l, msg) => { if (msg.startsWith("[scan]")) console.log(msg); });
  if (process.env.DASHBOARD_EVAL) {  // test visuel : exécute du JS dans la page (ex. cliquer le « + ») après le chargement
    win.webContents.once("did-finish-load", () => setTimeout(() => win.webContents.executeJavaScript(process.env.DASHBOARD_EVAL), 3000));
  }
  if (process.env.DASHBOARD_SCREENSHOT) {  // vérification visuelle sans écran : capture puis quitte
    win.webContents.once("did-finish-load", () => setTimeout(async () => {
      require("node:fs").writeFileSync(process.env.DASHBOARD_SCREENSHOT, (await win.webContents.capturePage()).toPNG());
      app.quit();
    }, Number(process.env.DASHBOARD_SHOT_DELAY) || 6000));
  }
  if (process.env.VITE_DEV_URL) win.loadURL(process.env.VITE_DEV_URL);
  else win.loadFile(path.join(__dirname, "..", "dist", "index.html"));
});

app.on("window-all-closed", () => app.quit());
// Arrêt de la Gateway : SIGTERM, puis SIGKILL si elle calcule encore (LLM) 2 s plus tard, pour ne jamais laisser d'orphelin
// qui brûle du CPU. 
app.on("before-quit", () => {
  const g = gateway;
  if (!g || g.exitCode !== null || g.killed) return;
  signalGateway("SIGTERM");
  setTimeout(() => signalGateway("SIGKILL"), 2000);
});
process.on("exit", () => signalGateway("SIGKILL")); // dernier filet, synchrone : jamais d'orphelin, même après une sortie brutale
// Pas de boîte « JavaScript error in the main process » (fermeture par l'installateur, tube de la Gateway coupé…) : l'erreur est journalisée
process.on("uncaughtException", (e) => console.error("[electron] erreur non rattrapée :", e && e.stack || e));
process.on("unhandledRejection", (e) => console.error("[electron] promesse rejetée :", e && e.stack || e));

```

<!-- FILE: frontend/electron/preload.cjs sha256=5a125c23d2b9848f27360e32d55f8f73b6ec65b8dc9a8dcb900995f27cd3881c -->
```javascript
// Expose à la page principale : le jeton du coffre et les commandes du menu (pas aux <webview>, sans ce preload).
const { contextBridge, ipcRenderer } = require("electron");
const arg = process.argv.find((a) => a.startsWith("--dashboard-token="));
contextBridge.exposeInMainWorld("dashboard", {
  setupRetry: () => ipcRenderer.send("setup-retry"), // page « Préparation en cours » (Windows)
  token: arg ? arg.split("=")[1] : "",
  setTheme: (name) => ipcRenderer.send("theme-changed", name), // pour cocher le thème actif dans le menu
  setTransp: (on, level) => ipcRenderer.send("transp-changed", !!on, level),
  setLlmLocal: (model, gpu) => ipcRenderer.send("llm-local-changed", model, !!gpu),
  setLang: (lang, pref) => ipcRenderer.send("lang-changed", lang, pref), // langue effective + préférence (auto|fr|en) : menus traduits
  relaunch: () => ipcRenderer.send("app-relaunch"),
  setProxy: (cfg) => ipcRenderer.invoke("proxy-set", cfg), // proxy de la page et des tuiles web (réglage Réseau)
  restartGateway: () => ipcRenderer.invoke("gateway-restart"), // stop / start complet : Gateway + MCP + orphelins
  notify: (title, body) => ipcRenderer.send("notify", title, body), // notification de bureau
  debug: { collect: () => ipcRenderer.invoke("debug-collect"), save: (text) => ipcRenderer.invoke("debug-save", text) }, // mode débogage
  backup: { save: () => ipcRenderer.send("backup-save"), restore: () => ipcRenderer.send("backup-restore") }, // sauvegarde / restauration (menu Sauvegarde, réglages du menu +)
  quit: () => ipcRenderer.send("app-quit"), // quitter l'application (bouton « éteindre » du menu en plein écran)
  fullscreen: { // plein écran (menu du haut caché, visible quand la souris touche le haut) ; choix mémorisé par le processus principal
    menubar: { get: () => ipcRenderer.invoke("menubar-get"), set: (on) => ipcRenderer.invoke("menubar-set", !!on) }, // menu du haut fixe en plein écran
    get: () => ipcRenderer.invoke("fullscreen-get"), set: (on) => ipcRenderer.invoke("fullscreen-set", !!on),
    onChange: (cb) => { const h = (_e, on) => cb(on); ipcRenderer.on("fullscreen-changed", h); return () => ipcRenderer.removeListener("fullscreen-changed", h); },
  },
  setEco: (on) => ipcRenderer.send("eco-changed", !!on),
  setWaves: (on) => ipcRenderer.send("waves-changed", !!on),
  setFusion: (on) => ipcRenderer.send("fusion-changed", !!on),
  term: {
    open: (id, cols, rows) => ipcRenderer.send("term-open", id, cols, rows),
    write: (id, d) => ipcRenderer.send("term-write", id, d),
    resize: (id, c, r) => ipcRenderer.send("term-resize", id, c, r),
    kill: (id) => ipcRenderer.send("term-kill", id),
    onData: (cb) => { const h = (_e, id, d) => cb(id, d); ipcRenderer.on("term-data", h); return () => ipcRenderer.removeListener("term-data", h); },
    onExit: (cb) => { const h = (_e, id, c) => cb(id, c); ipcRenderer.on("term-exit", h); return () => ipcRenderer.removeListener("term-exit", h); },
  },
  launcher: {
    pick: () => ipcRenderer.invoke("launcher-pick"),
    info: (target) => ipcRenderer.invoke("launcher-info", target),
    run: (target, args) => ipcRenderer.invoke("launcher-run", target, args),
  },
  platform: process.platform,
  onMenu: (cb) => {
    const h = (_e, cmd) => cb(cmd);
    ipcRenderer.on("dashboard-menu", h);
    return () => ipcRenderer.removeListener("dashboard-menu", h);
  },
});

```

<!-- FILE: frontend/index.html sha256=0a141e78e7bdb2d3dc1a543d4c0ad8b1ab34658b281890d9af955db1d3049d32 -->
```html
<!doctype html>
<html lang="fr">
  <head><meta charset="UTF-8" /><title>Dashboard</title></head>
  <body><div id="root"></div><script type="module" src="/src/main.jsx"></script></body>
</html>

```

<!-- FILE: frontend/package.json sha256=7ccb32366c9a1431f3017764e6e07ceb4a860351bc88d219756d62177a8b6de1 -->
```json
{
  "name": "dashboard-frontend",
  "private": true,
  "license": "SEE LICENSE IN LICENSE.md",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "app": "vite build && electron .",
    "app:dev": "VITE_DEV_URL=http://localhost:5173 electron .",
    "test": "node --test tests/"
  },
  "dependencies": {
    "@fontsource-variable/inter": "^5.3.0",
    "@xterm/addon-fit": "^0.11.0",
    "@xterm/xterm": "^6.0.0",
    "fflate": "^0.8.3",
    "node-pty": "^1.1.0",
    "react": "^18.3.1",
    "react-dom": "^18.3.1"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^4.3.4",
    "electron": "^33.2.1",
    "vite": "^5.4.11"
  },
  "main": "electron/main.cjs"
}

```

<!-- FILE: frontend/vite.config.js sha256=66889938301182e673d9ba59bbb11c44a2601e2f66b29a8fc0c4fd57e7115fa7 -->
```javascript
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { minify: false }, // le minifieur casse xterm (« i is not defined » à l'exécution)
  base: "./", // chemins relatifs : chargement via file:// dans Electron
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});

```

<!-- FILE: frontend/scripts/mock-api.cjs sha256=9ee37ed156794f5b495a3c5b754d2f650c12521a4ce22e7f647a1061c4b7c9ad -->
```javascript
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

```

<!-- FILE: frontend/scripts/record.cjs sha256=ca65d7f39794619b2012b685a2e27af2d1b125acdb261b96209ff4eb145e8106 -->
```javascript
// Enregistre des vidéos de démonstration du Dashboard : Electron HORS ÉCRAN sur l'API factice, curseur simulé visible.
//   1) node scripts/mock-api.cjs &   2) node_modules/.bin/vite --config scripts/vite.shot.config.mjs &
//   3) node_modules/.bin/electron --no-sandbox scripts/record.cjs [scénario…]   (sans argument : tous)
// Sortie : $REC_OUT (défaut /tmp/dash-rec)/<scénario>.mp4 (1280x800, 20 i/s). Profil temporaire : rien de réel n'est touché.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const { spawn } = require("node:child_process");
const OUT = process.env.REC_OUT || "/tmp/dash-rec";
const FFMPEG = process.env.FFMPEG || "ffmpeg";
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const FPS = 20, W = 1280, H = 800;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-rec-")));
app.disableHardwareAcceleration();

const CURSOR = `(() => {
  if (document.getElementById("rec-cur")) return;
  const st = document.createElement("style");
  st.textContent = "#rec-cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transition:transform .7s cubic-bezier(.45,0,.2,1);filter:drop-shadow(0 2px 3px rgba(0,0,0,.45))}" +
    ".rec-rip{position:fixed;width:14px;height:14px;margin:-7px;border-radius:50%;border:3px solid #ff6b3d;z-index:2147483646;pointer-events:none;animation:rec-rip .6s ease-out forwards}@keyframes rec-rip{to{transform:scale(4.2);opacity:0}}";
  document.head.appendChild(st);
  const c = document.createElement("div"); c.id = "rec-cur";
  c.innerHTML = '<svg viewBox="0 0 24 24" width="26" height="26"><path d="M3 2l7 19 3-8 8-3z" fill="#fff" stroke="#111" stroke-width="1.6" stroke-linejoin="round"/></svg>';
  c.style.transform = "translate(640px,820px)"; document.body.appendChild(c);
  window.__cur = (x, y) => { c.style.transform = "translate(" + x + "px," + y + "px)"; };
  window.__rip = (x, y) => { const r = document.createElement("div"); r.className = "rec-rip"; r.style.left = x + "px"; r.style.top = y + "px"; document.body.appendChild(r); setTimeout(() => r.remove(), 700); };
})()`;

async function main() {
  const win = new BrowserWindow({ width: W, height: H, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  win.webContents.setFrameRate(FPS);
  const js = (code) => win.webContents.executeJavaScript(code);
  const set = (q) => fetch(`${MOCK}?${new URLSearchParams({ lang: "fr", screens: "0", ...q })}`);
  const until = async (cond, ms = 20000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } throw new Error("délai dépassé : " + cond + " / " + await js("document.querySelectorAll(\".tile\").length+\" tuiles, boutons \"+document.querySelectorAll(\".tile-btn[aria-pressed]\").length").catch(() => "")); };
  const load = async () => { await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang","fr");localStorage.setItem("dashboard-tour-done","1")`); await win.loadURL(APP); await until(`document.querySelectorAll(".tile").length>0`); await js(CURSOR); await sleep(600); };

  // --- gestes ---
  const rectOf = (sel, txt) => js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if(!e) return null; const r=e.getBoundingClientRect(); return {x:r.left+Math.min(r.width/2,60),y:r.top+r.height/2}; })()`);
  const go = async (sel, txt) => { await until(`!!(${JSON.stringify(sel)} && [...document.querySelectorAll(${JSON.stringify(sel)})].some((x)=>${txt ? `x.textContent.includes(${JSON.stringify(txt)})` : "true"}))`); const p = await rectOf(sel, txt); await js(`window.__cur(${p.x},${p.y})`); await sleep(850); return p; };
  const click = async (sel, txt) => { const p = await go(sel, txt); await js(`window.__rip(${p.x},${p.y})`); await js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; e&&e.click(); })()`); await sleep(500); };
  const hover = async (sel, txt) => { const p = await go(sel, txt); await js(`(() => { const els=[...document.querySelectorAll(${JSON.stringify(sel)})]; const e=${txt ? `els.find((x)=>x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if(e){for(const t of ["mouseover","mouseenter","pointerover"]) e.dispatchEvent(new MouseEvent(t,{bubbles:true}));} })()`); await sleep(500); };
  const type = async (sel, text) => { await click(sel); for (const ch of text) { await js(`(() => { const el=document.querySelector(${JSON.stringify(sel)}); const v=el.value+${JSON.stringify(ch)}; Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value").set.call(el,v); el.dispatchEvent(new Event("input",{bubbles:true})); })()`); await sleep(110); } await sleep(300); };
  const key = async (k, mods = {}) => { await js(`(() => { const o={key:${JSON.stringify(k)},bubbles:true,...${JSON.stringify(mods)}}; document.dispatchEvent(new KeyboardEvent("keydown",o)); })()`); await sleep(400); };

  const SCENES = {
    // Plusieurs écrans : F1..F4, chacun avec sa disposition et son thème
    ecrans: async () => {
      await set({ theme: "glass", layout: "dash", screens: "1" }); await load(); await sleep(1800);
      const charts = async (n) => { await until(`document.querySelectorAll(".tile-chartbtn:not(.nodata)").length>=${n}`, 30000); for (let i = 0; i < n; i++) { await js(`document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].click()`); await sleep(500); } };
      await click(".scr-box:not(.scr-add):not(.scr-overview)", "2"); await charts(2); await sleep(1800);
      await key("F3"); await charts(2); await sleep(1800);
      await key("F1"); await sleep(1800);
    },
    // Bases de connaissances : recherche BM25 puis ouverture du passage
    bases: async () => {
      await set({ theme: "glass", layout: "kb" }); await load(); await until(`document.querySelectorAll(".kb-doc").length>0`); await sleep(1800);
      await hover(".kb-doc button"); await sleep(1000);
      await type(".kb-row input[placeholder^='Rechercher']", "factures retard paiement");
      await click(".kb-row:has(input[placeholder^=Rechercher]) button"); await until(`document.querySelectorAll(".kb-hit").length>0`); await sleep(2200);
      await click(".kb-hit"); await until(`!!document.querySelector(".kb-text")`); await sleep(3000);
    },
    // Coffre : liste, secret, code TOTP qui se renouvelle
    coffre: async () => {
      await set({ theme: "glass", layout: "vault" }); await load(); await until(`document.querySelectorAll(".vault-bar").length>0`); await sleep(1800);
      await click(".cols .item", "Serveur VPN"); await until(`!!document.querySelector(".totp-code")`); await sleep(3500);
      await click(".tile button", "Voir"); await sleep(1500);
      await js(`document.querySelector(".totp-row").scrollIntoView({ behavior: "smooth", block: "center" })`); await sleep(1500);
      await click(".totp-row button"); await sleep(5000);
    },
    // Graphiques sur la réponse d'un MCP : barres, anneau, courbe
    graphiques: async () => {
      await set({ theme: "ember", layout: "chart" }); await load();
      await until(`document.querySelectorAll(".tile-chartbtn:not(.nodata)").length===3`, 30000); await sleep(1500);
      for (let i = 0; i < 3; i++) { const p = await rectOf(".tile-chartbtn", ""); void p; await js(`window.__cur(...(()=>{const r=document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].getBoundingClientRect();return [r.left+8,r.top+8]})())`); await sleep(900); await js(`document.querySelectorAll(".tile-chartbtn:not(.nodata)")[${i}].click()`); await sleep(1200); }
      await sleep(3500);
    },
    // Tuile Rapport : exemple complet, défilement des blocs, puis édition d'un bloc
    rapport: async () => {
      await set({ theme: "zenith", layout: "report" }); await load(); await sleep(1500);
      if (await js(`!!document.querySelector(".rp-welcome")`)) await click(".rp-welcome .rp-btn", "xemple"); await until(`document.querySelectorAll(".rp-card").length>=6`); await sleep(2800);
      const scroll = (y) => js(`document.querySelector(".rp-scroll").scrollTo({ top: ${y}, behavior: "smooth" })`);
      await scroll(380); await sleep(2800); await scroll(760); await sleep(2800); await scroll(2000); await sleep(2800); await scroll(0); await sleep(1800);
      await click(".rp-bar .rp-btn", "Configurer"); await sleep(1200);
      await click(".rp-card.t-combo"); await sleep(3200);
      await scroll(900); await click(".rp-card.t-funnel"); await sleep(3200);
      await click(".rp-bar .rp-btn", "Terminer"); await sleep(1500);
    },
    // Tableur : données de ventes, formules, puis graphique par l'assistant
    tableur: async () => {
      const cells = {}; const put = (a, v, s) => { cells[a] = s ? { v, s } : { v }; };
      ["Mois", "Ventes", "Charges", "Marge"].forEach((h, i) => put(`${"ABCD"[i]}1`, h, { b: true }));
      const sales = [4200, 4650, 5100, 4900, 5600, 6100], cost = [3100, 3250, 3400, 3350, 3700, 3900];
      ["Janv.", "Févr.", "Mars", "Avr.", "Mai", "Juin"].forEach((m, i) => { const r = i + 2; put(`A${r}`, m); put(`B${r}`, sales[i]); put(`C${r}`, cost[i]); put(`D${r}`, `=B${r}-C${r}`); });
      put("A8", "Total", { b: true }); ["B", "C", "D"].forEach((c) => put(`${c}8`, `=SUM(${c}2:${c}7)`, { b: true }));
      await fetch("http://127.0.0.1:8765/api/sheets/sheet-1", { method: "PUT", body: JSON.stringify({ version: 1, active: 0, sheets: [{ name: "Ventes", cells, colW: {}, freeze: 0, charts: [], xcharts: [] }] }) });
      await set({ theme: "glass", layout: "sheet" }); await load(); await sleep(3000);
      await click(".sh-b", "Graphique"); await until(`!!document.querySelector(".cw-h")`); await sleep(2200);
      await click(".cw-kind", "Anneau"); await sleep(1800);
      await click(".cw-kind", "Colonne et ligne"); await sleep(2200);
      await click(".cw-row input[placeholder='A1:D10']"); await js(`(() => { const el=document.querySelector(".cw-row input[placeholder='A1:D10']"); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,"value").set.call(el,"A1:C7"); el.dispatchEvent(new Event("input",{bubbles:true})); })()`); await sleep(2200);
      await click(".cw-f .sh-b.on"); await until(`!!document.querySelector(".sh-chart-box, .xchart, svg.xc")||document.querySelectorAll(".sh-cells svg").length>0`).catch(() => {}); await sleep(1500);
      await js(`document.querySelector(".sh-grid").scrollTo({ top: 150, behavior: "smooth" })`); await sleep(4500);
    },
    // Recherche globale Ctrl+K
    recherche: async () => {
      await set({ theme: "mint", layout: "search" }); await load(); await sleep(1500);
      await key("k", { ctrlKey: true }); await until(`!!document.querySelector(".pal input, input[placeholder^='Rechercher une tuile']")`); await sleep(800);
      await type("input[placeholder^='Rechercher une tuile']", "jira"); await sleep(1800);
      await key("ArrowDown"); await sleep(1200); await key("Enter"); await sleep(2500);
    },
    // Menu « + » en capsule
    menu: async () => {
      await set({ theme: "zenith", layout: "dash" }); await load(); await sleep(1500);
      await click(".sb-bubble"); await until(`!!document.querySelector(".sidebar.open")`); await sleep(1200);
      await js(`(()=>{const s=document.createElement("style");s.id="rec-hover";s.textContent=".sidebar.open{width:272px!important}.sidebar.open .sb-label,.sidebar.open .sb-sec span{opacity:1!important}";document.head.appendChild(s)})()`);
      await sleep(2800); await key("k", { ctrlKey: true }); await sleep(2000);
    },
  };

  fs.mkdirSync(OUT, { recursive: true });
  const wanted = process.argv.slice(2).filter((a) => SCENES[a]);
  for (const name of wanted.length ? wanted : Object.keys(SCENES)) {
    console.log("scénario", name);
    const frames = []; let stop = false; const t0 = Date.now();
    const loop = (async () => { while (!stop) { const t = Date.now(); const img = await win.webContents.capturePage(); frames.push([t - t0, img.toJPEG(88)]); await sleep(Math.max(0, 1000 / FPS - (Date.now() - t))); } })();
    try { await SCENES[name](); } finally { stop = true; await loop; }
    const file = path.join(OUT, `${name}.mp4`);
    const ff = spawn(FFMPEG, ["-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(FPS), "-c:v", "mjpeg", "-i", "-", "-vf", `scale=${W}:${H}`, "-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "20", file], { stdio: ["pipe", "inherit", "inherit"] });
    const total = frames.at(-1)[0]; let j = 0;
    for (let k = 0; k * 1000 / FPS <= total; k++) { while (j + 1 < frames.length && frames[j + 1][0] <= k * 1000 / FPS) j++; if (!ff.stdin.write(frames[j][1])) await new Promise((r) => ff.stdin.once("drain", r)); }
    ff.stdin.end(); await new Promise((r) => ff.on("close", r));
    console.log("ok", file, (total / 1000).toFixed(1) + " s,", frames.length, "images");
  }
  app.quit();
}
app.whenReady().then(main).catch((e) => { console.error("ÉCHEC :", e.message); app.exit(1); });

```

<!-- FILE: frontend/scripts/screenshots.cjs sha256=211682ea1700fdb630bbf77aab3a93cda1d4c66f3201ae9194a3fd9c118c3fda -->
```javascript
// Captures d'écran du didacticiel (src/assets/tutorial/<fr|en>-<nom>.jpg), prises dans Electron HORS ÉCRAN sur l'API factice.
//   1) node scripts/mock-api.cjs &            2) node_modules/.bin/vite --config scripts/vite.shot.config.mjs &
//   3) node_modules/.bin/electron scripts/screenshots.cjs
// Profil Electron temporaire : ne touche ni la disposition, ni les réglages, ni la vraie Gateway.
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const OUT = path.join(__dirname, "..", "src", "assets", "tutorial");
const THEMES = ["glass", "zenith", "lightning", "mint", "ember"];
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-shots-")));
app.disableHardwareAcceleration();

app.whenReady().then(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  const js = (code) => win.webContents.executeJavaScript(code);
  let curLang = "fr";
  const set = (q) => fetch(`${MOCK}?${new URLSearchParams({ lang: curLang, ...q })}`);
  const until = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } throw new Error("délai dépassé : " + cond); };
  const load = async (lang) => { await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang", ${JSON.stringify(lang)})`); await win.loadURL(APP); await until(`document.querySelectorAll(".tile").length > 0`); await sleep(4300); }; // 4,3 s : laisse finir le lever de soleil du thème Braise (3 s)
  const shot = async (name, lang) => { const img = await win.webContents.capturePage(); fs.writeFileSync(path.join(OUT, `${lang}-${name}.jpg`), img.toJPEG(84)); console.log("ok", `${lang}-${name}`); };
  const click = (sel, txt) => js(`(() => { const els = [...document.querySelectorAll(${JSON.stringify(sel)})]; const e = ${txt ? `els.find((x) => x.textContent.includes(${JSON.stringify(txt)}))` : "els[0]"}; if (!e) return false; e.click(); return true; })()`);

  for (const lang of (process.env.LANGS || "fr,en").split(",")) {
    curLang = lang;
    for (const th of THEMES) { await set({ theme: th, layout: "dash", accounts: 1 }); await load(lang); await shot(`theme-${th}`, lang); }
    await set({ theme: "glass", layout: "dash", accounts: 1 }); await load(lang);
    fs.copyFileSync(path.join(OUT, `${lang}-theme-glass.jpg`), path.join(OUT, `${lang}-tiles.jpg`));
    win.setContentSize(1280, 1180); await sleep(400);
    await click(".sb-bubble"); await until(`!!document.querySelector(".sidebar.open")`); await sleep(900);
    // survol simulé (le :hover ne se déclenche pas hors écran) : capsule élargie, libellés + actions visibles
    await js(`(() => { const st = document.createElement("style"); st.id = "shot-hover"; st.textContent = ".sidebar.open{width:272px!important}.sidebar.open .sb-label,.sidebar.open .sb-sec span{opacity:1!important;transform:none!important}.sidebar.open .sb-acts{opacity:1!important;pointer-events:auto}"; document.head.append(st); })()`);
    await sleep(700); await shot("menu", lang);
    win.setContentSize(1280, 800); await sleep(300);

    await set({ layout: "skilledit" }); await load(lang);
    await click(".ask-tempo button", "✎"); await until(`!!document.querySelector(".prompt-edit textarea")`); await sleep(500); await shot("skill", lang);

    await set({ layout: "skillgen" }); await load(lang);
    await until(`!!document.querySelector(".sg input")`);
    await js(`(() => { const set = (el, v) => { const p = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(p, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); };
      const ins = document.querySelectorAll(".sg input")[0]; set(ins, "jira-du-jour"); })()`);
    await click(".sg button", lang === "fr" ? "exemple" : "example"); await sleep(300);
    await js(`document.querySelectorAll(".sg details").forEach((d) => (d.open = true)); document.querySelector('.sg input[type=checkbox]:not(:disabled)')?.click()`); await sleep(500); await shot("skillgen", lang);

    await set({ layout: "mail", accounts: 1 }); await load(lang);
    await until(`document.querySelectorAll(".mail-row").length > 0`); await click(".mail-row"); await until(`!!document.querySelector(".mail-read")`); await sleep(500); await shot("mail", lang);

    for (const th of ["ember", "glass"]) { await set({ theme: th, layout: "meteo" }); await load(lang); await until(`document.querySelectorAll(".wx-img svg").length > 5`); await sleep(500); await shot(`meteo-${th}`, lang); }
    for (const th of ["ember", "glass"]) { await set({ theme: th, layout: "launch" }); await load(lang); await until(`document.querySelectorAll(".tile-mini").length > 0`); await sleep(500); await shot(`launch-${th}`, lang); }
    await set({ theme: "glass" });
    for (const th of ["glass", "ember", "zenith", "lightning", "mint"]) { // graphiques d'une tuile MCP : barres, anneau, courbe, aux couleurs du thème
      await set({ theme: th, layout: "chart" }); await load(lang);
      await until(`document.querySelectorAll(".tile-chartbtn").length === 3`, 25000);
      await js(`document.querySelectorAll(".tile-chartbtn").forEach((b) => b.click())`);
      await until(`document.querySelectorAll(".dc-chart svg").length === 3`); await sleep(1500); await shot(`chart-${th}`, lang);
    }
    await set({ theme: "ember", layout: "charttable" }); await load(lang); // tableau trié (flèche ▲) + filtre actif
    await until(`!!document.querySelector(".tile-chartbtn:not(.nodata)")`, 25000); await js(`document.querySelector(".tile-chartbtn").click()`);
    await until(`!!document.querySelector(".dc-table th")`); await js(`document.querySelectorAll(".dc-cell")[3]?.classList.add("hov"); document.querySelector(".dc-table").open = true`); await sleep(1200); await shot("chart-table", lang);
    await set({ theme: "glass" });
    await set({ layout: "mailform", accounts: 0 }); await load(lang);
    await until(`!!document.querySelector(".mail-form")`); await js(`(() => { const set = (el, v) => { const p = Object.getPrototypeOf(el); Object.getOwnPropertyDescriptor(p, "value").set.call(el, v); el.dispatchEvent(new Event("input", { bubbles: true })); }; set(document.querySelector('.mail-form input[type=email]'), "prenom@fournisseur.fr"); })()`);
    await sleep(500); await shot("mailform", lang);
  }
  app.quit();
}).catch((e) => { console.error("ÉCHEC :", e.message); app.exit(1); });

```

<!-- FILE: frontend/scripts/smoke.cjs sha256=79ec433dea3dfc798ab1281649f47a9d78306bc168a6f7120038e6d300dae0dd -->
```javascript
// Parcours de l'interface dans Electron hors écran sur l'API factice (lancé par ../../test.sh).
const { app, BrowserWindow } = require("electron");
const fs = require("node:fs"), os = require("node:os"), path = require("node:path");
const APP = "http://localhost:5199/", MOCK = "http://127.0.0.1:8765/__set";
const LAYOUTS = ["dash", "report", "sheet", "mail", "mailform", "meteo", "launch", "chart", "charttable", "kb", "vault", "search", "skillgen", "skilledit", "first"];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "dash-smoke-")));
app.disableHardwareAcceleration();
const fatal = (e) => { console.log("ECHEC script :", (e && e.message) || e); app.exit(1); };
process.on("unhandledRejection", fatal);
setTimeout(() => fatal("parcours trop long (5 min)"), 300000).unref();

app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 1280, height: 800, show: false, webPreferences: { offscreen: true, contextIsolation: true } });
  let errors = [], bad = 0;
  win.webContents.on("console-message", (_e, level, message) => { if (level >= 3 && !/Failed to load resource|ERR_|net::/.test(message)) errors.push(message.slice(0, 200)); });
  const js = (code) => win.webContents.executeJavaScript(code);
  const until = async (cond, ms = 15000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await js(cond).catch(() => false)) return true; await sleep(150); } return false; };
  const check = (label, ok) => { if (!ok) { bad++; console.log("ECHEC", label); } };
  const load = async (lang, layout) => {
    await fetch(`${MOCK}?${new URLSearchParams({ lang, layout, theme: "glass", accounts: 1 })}`);
    await win.loadURL(APP); await js(`localStorage.setItem("dashboard-lang", "${lang}")`); errors = []; await win.loadURL(APP);
    return until(`!!document.querySelector(".sb-bubble, .add-bubble, .tile")`, 40000);
  };
  for (const lang of ["fr", "en"]) for (const layout of LAYOUTS) {
    check(`${lang}/${layout} : affichage`, await load(lang, layout));
    await sleep(1500);
    check(`${lang}/${layout} : page non vide`, await js(`document.querySelector("#root").innerText.trim().length > 0`));
    check(`${lang}/${layout} : erreurs console ${errors.join(" | ")}`, errors.length === 0);
    console.log("vu", `${lang}/${layout}`);
  }
  // Client mail : coffre fermé, œil, alerte Google
  await load("fr", "mailform");
  await fetch(`${MOCK}?accounts=0`); await win.loadURL(APP);
  check("formulaire de compte mail", await until(`!!document.querySelector(".mail-form")`));
  check("coffre fermé : message", await until(`!!document.querySelector(".mail-form .sealed-note")`));
  check("coffre fermé : enregistrement bloqué", await js(`document.querySelector(".mail-form .primary").disabled`));
  await js(`document.querySelector(".mail-pw button").click()`);
  check("œil : mot de passe affiché", await until(`document.querySelector(".mail-pw input").type === "text"`));
  await js(`(() => { const e = document.querySelector('.mail-form input[type=email]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, "a@gmail.com"); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  check("alerte compte Google", await until(`!!document.querySelector(".mail-warn a")`));
  const fields = () => js(`[...document.querySelectorAll(".mail-form input")].map((i) => i.value).join("|")`);
  check("Gmail : serveurs remplis", /imap\.gmail\.com/.test(await fields()) && /smtp\.gmail\.com/.test(await fields()));
  await js(`(() => { const e = document.querySelector('.mail-form input[type=email]'); Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(e, ""); e.dispatchEvent(new Event("input", { bubbles: true })); })()`);
  await sleep(300);
  check("adresse retirée : serveurs retirés", !/gmail\.com/.test(await fields()));
  // Réponse mise en forme
  await load("fr", "mail");
  await until(`document.querySelectorAll(".mail-row").length > 0`);
  await js(`document.querySelector(".mail-row").click()`);
  await until(`!!document.querySelector("iframe.mail-html")`);
  await js(`[...document.querySelectorAll(".mail-tools button")].find((b) => b.textContent === "Répondre").click()`);
  check("éditeur et message d'origine", await until(`!!document.querySelector(".mail-input") && !!document.querySelector(".mail-quote iframe[sandbox='']")`));
  check("message d'origine hors de la zone de saisie", await js(`document.querySelector(".mail-input").innerHTML === ""`));
  await js(`(() => { const e = document.querySelector(".mail-input"); e.focus(); document.execCommand("bold"); document.execCommand("insertText", false, "Merci"); })()`);
  await js(`document.querySelector(".mail-compose .primary").click()`);
  let sent = {};
  for (let i = 0; i < 40 && !sent.html; i++) { await sleep(150); sent = await (await fetch("http://127.0.0.1:8765/__sent")).json(); }
  check("envoi en HTML mis en forme", /<(b|strong)[ >]|font-weight/.test(sent.html || "") && /Merci/.test(sent.html || ""));
  check("version texte et citation", /^Merci/.test(sent.body || "") && /\n> /.test(sent.body || "") && /<blockquote/.test(sent.html || ""));
  // Panne réseau : image et message
  await fetch(`${MOCK}?down=1`);
  await load("fr", "meteo");
  check("réseau coupé : image et message", await until(`!!document.querySelector(".net-down svg")`));
  await fetch(`${MOCK}?down=0`);
  // Client mail : affichage HTML isolé
  await load("fr", "mail");
  check("liste des mails", await until(`document.querySelectorAll(".mail-row").length > 0`));
  await js(`document.querySelector(".mail-row").click()`);
  check("mail HTML en cadre isolé", await until(`!!document.querySelector("iframe.mail-html") && !document.querySelector("iframe.mail-html").sandbox.contains("allow-scripts")`));
  check("images distantes bloquées", await js(`document.querySelector("iframe.mail-html").srcdoc.includes("img-src data:;")`));
  console.log(`${bad} échec(s)`);
  app.exit(bad ? 1 : 0);
});

```

<!-- FILE: frontend/scripts/vite.shot.config.mjs sha256=2c92c1d0feec65361b38f39ec45a2ec71e83f69d29b25f6e8f9b975d46428eae -->
```javascript
// Serveur de dev dédié aux captures d'écran : /api est redirigé vers l'API factice (mock-api.cjs, port 8765), jamais vers la vraie Gateway.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
export default defineConfig({ root: fileURLToPath(new URL("..", import.meta.url)), plugins: [react()], server: { port: 5199, strictPort: true, proxy: { "/api": "http://127.0.0.1:8765" } } });

```
