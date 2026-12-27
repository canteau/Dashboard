// En dev, le proxy Vite sert /api ; en prod (file:// dans Electron) on vise la Gateway directement.
export const API = import.meta.env?.DEV ? "" : "http://127.0.0.1:8000";

export const getSkills = () => fetch(`${API}/api/skills`).then((r) => r.json());
export const getLayout = () => fetch(`${API}/api/layout`).then((r) => r.json());
// keepalive : la requête part même si la fenêtre se ferme. Rejette si la Gateway répond une erreur HTTP.
const put = (path, value) =>
  fetch(`${API}${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value), keepalive: true })
    .then((r) => { if (!r.ok) throw new Error(`PUT ${path} : ${r.status}`); });
export const saveLayout = (tiles) => put("/api/layout", tiles);
export const getDetail = (skill, id) =>
  fetch(`${API}/api/skills/${skill}/detail?id=${encodeURIComponent(id)}`).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || r.statusText);
    return body;
  });

export const getRegistry = () => fetch(`${API}/api/registry`).then((r) => r.json());
export const saveRegistry = (reg) => put("/api/registry", reg);
export const getTheme = () => fetch(`${API}/api/theme`).then((r) => r.json());
export const saveTheme = (t) => put("/api/theme", t);
export const getBackground = () => fetch(`${API}/api/background`).then((r) => r.json());
export const saveBackground = (bg) => put("/api/background", bg);
export const getMcpCatalog = () => fetch(`${API}/api/mcps/catalog`).then((r) => r.json());
// Prompt d'un Skill (texte seul : outils autorisés et schéma de sortie restent ceux du dossier du skill)
export const skillPrompt = {
  get: (name) => secureCall(`/api/skills/prompt?name=${encodeURIComponent(name)}`),
  save: (name, prompt) => secureCall(`/api/skills/prompt/save?name=${encodeURIComponent(name)}`, "PUT", { prompt }),
  reset: (name) => secureCall(`/api/skills/prompt/reset?name=${encodeURIComponent(name)}`, "POST", {}),
};
// Générateur de skills : options (MCP + outils présents), création et suppression physique d'un skill généré
export const skillGen = {
  options: () => secureCall("/api/skills/generator/options"),
  create: (d) => secureCall("/api/skills/generator/create", "POST", d),
  remove: (name) => secureCall(`/api/skills/delete?name=${encodeURIComponent(name)}`, "POST", {}),
};
export const getMcps = (refresh = false) =>
  fetch(`${API}/api/mcps${refresh ? "?refresh=1" : ""}`).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || r.statusText);
    return body;
  });
export const getSystem = () => fetch(`${API}/api/system`).then((r) => { if (!r.ok) throw new Error(r.statusText); return r.json(); });

// Coffre de secrets : chaque appel porte le jeton du lancement (exposé par le preload d'Electron).
async function secureCall(path, method = "GET", body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Dashboard-Token": window.dashboard?.token || "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || r.statusText), { status: r.status });
  return data;
}
export const secureGet = (path) => secureCall(path);
export const securePost = (path, body) => secureCall(path, "POST", body);
export const soundsApi = {
  list: () => secureCall("/api/sounds"),
  add: (name, data) => secureCall("/api/sounds/add", "POST", { name, data }),
  get: (name) => secureCall(`/api/sounds/get?name=${encodeURIComponent(name)}`),
  remove: (name) => secureCall("/api/sounds/remove", "POST", { name }),
};
export const excelApi = {
  list: () => secureCall("/api/excel"),
  save: (name, data) => secureCall("/api/excel/save", "POST", { name, data }),
  get: (name) => secureCall(`/api/excel/get?name=${encodeURIComponent(name)}`),
  remove: (name) => secureCall("/api/excel/remove", "POST", { name }),
};
const vaultCall = (path, method, body) => secureCall(`/api/vault/${path}`, method, body);
const q = (id) => `?id=${encodeURIComponent(id)}`;
export const vault = {
  status: () => vaultCall("status"),
  setup: (password) => vaultCall("setup", "POST", { password }),
  unlock: (password) => vaultCall("unlock", "POST", { password }),
  lock: () => vaultCall("lock", "POST", {}),
  list: () => vaultCall("entries"),
  get: (id) => vaultCall(`entry${q(id)}`),
  add: (e) => vaultCall("entries/add", "POST", e),
  update: (id, e) => vaultCall(`entry/update${q(id)}`, "PUT", e),
  remove: (id) => vaultCall(`entry/remove${q(id)}`, "POST", {}),
};
export const notifyVaultChanged = () => window.dispatchEvent(new Event("vault-changed"));

// Ajout d'un MCP : validation (essai réel), intégration (copie + agrégateur), liste documentée, suppression des MCP ajoutés.
export const mcpAdmin = {
  info: () => secureCall("/api/mcps/info"),
  validate: (spec) => secureCall("/api/mcps/validate", "POST", spec),
  add: (spec) => secureCall("/api/mcps/add", "POST", spec),
  remove: (name) => secureCall("/api/mcps/remove", "POST", { name }),
};

// Demande en langage naturel sur un MCP : 1) reformulation, 2) exécution (lecture seule sauf autorisation explicite).
export const mcpAsk = {
  rewrite: (mcp, request) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/rewrite`, "POST", { request }),
  // max_age (s) : un résultat en cache plus récent est renvoyé sans solliciter le LLM ; 0 = forcer
  run: (mcp, request, allow_write, limit, tile, max_age = 0) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/run`, "POST", { request, allow_write, limit, tile, max_age }),
};

// Moteur LLM (local embarqué ou API compatible OpenAI : OpenAI, Ollama...). La clé n'est jamais relue côté front.
let lastEngine = null; // dernier moteur actif connu (description)
import { setRefreshDefault } from "./refreshDefault.js";
export const llmApi = {
  get: () => secureCall("/api/llm").then((c) => { setRefreshDefault(c.refresh_default); if (lastEngine === null) lastEngine = c.active; return c; }),
  // après chaque enregistrement réussi, toutes les tuiles sont prévenues (« llm-changed ») ; si le moteur actif a changé,
  // « llm-engine-changed » : les tuiles relancent alors leur demande, l'une après l'autre (voir llmQueue.js)
  save: (cfg) => secureCall("/api/llm/save", "PUT", cfg).then((c) => {
    const changed = lastEngine !== null && c.active !== lastEngine;
    lastEngine = c.active;
    setRefreshDefault(c.refresh_default);
    window.dispatchEvent(new Event("llm-changed"));
    if (changed) window.dispatchEvent(new Event("llm-engine-changed"));
    return c;
  }),
  models: (cfg) => secureCall("/api/llm/models", "POST", cfg),
  download: (model) => secureCall("/api/llm/local/download", "POST", { model }),
  test: (cfg) => secureCall("/api/llm/test", "POST", cfg),
  activity: () => secureCall("/api/llm/activity"),
  clearActivity: () => secureCall("/api/llm/activity/clear", "POST", {}),
};

// Réseau (proxy sortant) : réglage côté Gateway ; Electron reçoit le même pour la page et les tuiles web.
export const networkApi = {
  get: () => secureCall("/api/network"),
  save: (cfg) => secureCall("/api/network/save", "PUT", cfg).then(async (r) => { await networkApi.sync(); return r; }),
  test: () => secureCall("/api/network/test", "POST", {}),
  sync: () => (window.dashboard?.setProxy ? secureCall("/api/network/electron").then((c) => window.dashboard.setProxy(c)).catch(() => {}) : Promise.resolve()),
};

// Identifiants d'un MCP (Jira, Confluence) : le jeton est enregistré côté Gateway et jamais relu (seulement « enregistré » + 4 car.).
export const mcpCreds = {
  get: (mcp, tile) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials?tile=${encodeURIComponent(tile || "")}`),
  // scope : "shared" = identifiants communs à toutes les tuiles du MCP ; "tile" = propres à cette tuile
  save: (mcp, values, tile, scope) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials/save`, "PUT", { values, tile, scope }),
  reset: (tile) => secureCall("/api/mcps/credentials/reset", "POST", { tile }),
  test: (mcp, tile) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials/test`, "POST", { tile }),
};

// Client mail (IMAP/POP3 + SMTP) : les mots de passe de compte restent côté Gateway, jamais relus.
const mq = (o) => "?" + new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""))).toString();
export const mail = {
  accounts: () => secureCall("/api/mail/accounts"),
  addAccount: (a) => secureCall("/api/mail/accounts/add", "POST", a),
  updateAccount: (id, a) => secureCall(`/api/mail/accounts/update${mq({ id })}`, "PUT", a),
  removeAccount: (id) => secureCall(`/api/mail/accounts/remove${mq({ id })}`, "POST", {}),
  folders: (account) => secureCall(`/api/mail/folders${mq({ account })}`),
  messages: (account, folder, offset, q) => secureCall(`/api/mail/messages${mq({ account, folder, offset, q })}`),
  message: (account, folder, uid) => secureCall(`/api/mail/message${mq({ account, folder, uid })}`),
  send: (m) => secureCall("/api/mail/send", "POST", m),
  remove: (account, folder, uid) => secureCall("/api/mail/delete", "POST", { account, folder, uid }),
  flag: (account, folder, uid, flag, on) => secureCall("/api/mail/flag", "POST", { account, folder, uid, flag, on }),
  move: (account, folder, uid, to) => secureCall("/api/mail/move", "POST", { account, folder, uid, to }),
  sync: (account) => secureCall("/api/mail/sync", "POST", { account }),
};

// Météo (MCP météo via la Gateway, Open-Meteo : sans clé)
export const weatherApi = {
  search: (q) => secureCall(`/api/weather/search?q=${encodeURIComponent(q)}`),
  get: (lat, lon, unit, force) => secureCall(`/api/weather?lat=${lat}&lon=${lon}&unit=${unit}${force ? "&force=1" : ""}`),
};

// Bases de connaissances (documents indexés en BM25, persistants)
export const knowledgeApi = {
  list: () => secureCall("/api/knowledge"),
  create: (name) => secureCall("/api/knowledge/create", "POST", { name }),
  delete: (name) => secureCall("/api/knowledge/delete", "POST", { name }),
  docs: (base) => secureCall(`/api/knowledge/docs?base=${encodeURIComponent(base)}`),
  add: (base, name, data) => secureCall("/api/knowledge/add", "POST", { base, name, data }),
  remove: (base, file) => secureCall("/api/knowledge/remove", "POST", { base, file }),
  search: (base, q, k = 8) => secureCall(`/api/knowledge/search?base=${encodeURIComponent(base)}&q=${encodeURIComponent(q)}&k=${k}`),
  chunk: (base, file, n) => secureCall(`/api/knowledge/chunk?base=${encodeURIComponent(base)}&file=${encodeURIComponent(file)}&n=${n}`),
  text: (base, file) => secureCall(`/api/knowledge/text?base=${encodeURIComponent(base)}&file=${encodeURIComponent(file)}`),
};

// Santé de l'application (tuile « Santé ») et espaces de travail (jeux de tuiles nommés)
export const healthApi = {
  get: () => secureCall("/api/health"),
  cleanup: () => secureCall("/api/health/cleanup", "POST", {}),
};
export const getScreens = () => fetch(`${API}/api/screens`).then((r) => r.json());
export const saveScreens = (s) => put("/api/screens", s);
export const getWorkspaces = () => fetch(`${API}/api/workspaces`).then((r) => r.json());
export const saveWorkspaces = (ws) => put("/api/workspaces", ws);

// Tuile Chat : conversation avec le LLM actif (mcp = nom d'un MCP en lecture seule, ou vide)
export const chatApi = {
  send: (messages, mcp) => secureCall("/api/chat", "POST", { messages, mcp: mcp || "" }),
  mcps: () => fetch(`${API}/api/mcps/catalog`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
};
