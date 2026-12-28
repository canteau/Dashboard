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
