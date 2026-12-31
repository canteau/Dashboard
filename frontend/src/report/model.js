import { API, securePost } from "../api.js";
import { makeEvaluator, usedBounds, parseCsv, isErr } from "../sheet/engine.js";

// Tuile Rapport : modèle de données. Une source renvoie du JSON ; chaque bloc choisit un tableau de lignes (`rows`)
// puis des champs par chemin « a.b.0.c ». Rien n'est codé en dur par API : tout vient de la configuration du bloc.

export const BLOCK_TYPES = ["kpi", "combo", "rank", "mix", "table", "funnel"];
export const AGGS = ["last", "first", "sum", "avg", "min", "max", "count"];
export const FORMATS = ["auto", "int", "dec1", "dec2", "compact", "percent"];
export const SPANS = [3, 4, 6, 8, 12]; // largeur en colonnes d'une grille de 12
// Actualisation automatique : `refresh` = minutes ; null/absent = réglage par défaut du Dashboard ; 0 = manuelle ; toute autre valeur est respectée telle quelle
// (180 = toutes les 180 minutes). Les raccourcis ne sont que des valeurs toutes faites.
export const REFRESH_PRESETS = [5, 15, 30, 60, 240, 1440];
export const REFRESH_MAX = 10080; // une semaine
// Une durée n'est prise en compte que si c'est un nombre (ou un texte numérique) fini ; tout le reste = réglage du Dashboard.
const refreshValue = (rep) => { const v = rep && rep.refresh; return (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v)) ? Number(v) : null; };
export function everyMinutes(rep, dflt = 30) {
  const n = refreshValue(rep);
  return n === null ? Math.max(0, Number(dflt) || 0) : Math.min(REFRESH_MAX, Math.max(0, Math.round(n)));
}
export const refreshMode = (rep) => { const n = refreshValue(rep); return n === null ? "default" : n === 0 ? "manual" : REFRESH_PRESETS.includes(n) ? String(n) : "custom"; };

// Styles visuels prédéfinis : un fond (`style`) et une palette (`accent`, 4 couleurs). Ils ne touchent JAMAIS aux données ni aux blocs :
// un clic change seulement l'habillage, puis chacun reste libre de modifier les couleurs une à une.
export const REPORT_STYLES = [
  { id: "paper", label: "Papier classique", style: "paper", accent: ["#c0143c", "#0d9488", "#b45309", "#15803d"] },
  { id: "pastel", label: "Pastel doux", style: "paper", accent: ["#e0788a", "#7db4bd", "#f0b47f", "#9bc4a0"] },
  { id: "amber", label: "Ambre", style: "paper", accent: ["#e8833a", "#7db4bd", "#f0b47f", "#c0143c"] },
  { id: "ocean", label: "Océan", style: "paper", accent: ["#2f6fdd", "#14a3c7", "#8b6fe0", "#27b39a"] },
  { id: "contrast", label: "Contraste", style: "paper", accent: ["#1f2937", "#d9363e", "#2f6fdd", "#1e9e57"] },
  { id: "night", label: "Nuit douce", style: "themed", accent: ["#8aa8f5", "#9ed07a", "#e5b567", "#c0a0f0"] },
  { id: "ember", label: "Braise", style: "themed", accent: ["#f5a524", "#ef5350", "#fb8c3c", "#fbc94d"] },
];
export const styleOf = (rep) => (REPORT_STYLES.find((x) => x.style === rep.style && x.accent.length === (rep.accent || []).length && x.accent.every((c, i) => c.toLowerCase() === String(rep.accent[i]).toLowerCase())) || {}).id || "";

export const SOURCE_KINDS = ["http", "mcp", "sheet", "paste"];

export const uid = () => Math.random().toString(36).slice(2, 8);

export function getPath(o, path) {
  if (path === "" || path == null) return o;
  let cur = o;
  for (const k of String(path).split(".")) {
    if (cur == null) return undefined;
    cur = cur[k];
  }
  return cur;
}

// Nombre depuis une valeur libre : « $1,48B », « 6,25 % », « 1 234,5 » (suffixes K/M/B/G pris en compte).
export function num(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v == null) return NaN;
  let s = String(v).trim().replace(/[\s\u00a0$€£%]/g, "");
  const m = /^([+-]?[\d.,]+)([kKmMbBgG])?$/.exec(s);
  if (!m) return NaN;
  s = m[1];
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  const n = parseFloat(s);
  if (Number.isNaN(n)) return NaN;
  return n * ({ k: 1e3, m: 1e6, b: 1e9, g: 1e9 }[(m[2] || "").toLowerCase()] || 1);
}

const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

// Transforme n'importe quel JSON en lignes (objets) : tableau d'objets tel quel, tableau de scalaires -> {value},
// objet dont les valeurs sont des objets -> {key, ...}, objet de scalaires -> {key, value}.
export function normRows(x) {
  if (Array.isArray(x)) {
    if (x.length && x.every((r) => Array.isArray(r))) { // tableau de tableaux : 1re ligne = en-têtes
      const [h, ...rest] = x;
      return rest.map((r) => Object.fromEntries(h.map((k, i) => [String(k ?? `col${i + 1}`), r[i]])));
    }
    return x.map((r) => (isObj(r) ? r : { value: r }));
  }
  if (isObj(x)) {
    const vals = Object.values(x);
    // colonnes séparées ({labels: […], values: […]}) -> une ligne par position
    if (vals.length > 1 && vals.every((v) => Array.isArray(v) && v.length === vals[0].length && v.every((c) => !c || typeof c !== "object")) && vals[0].length)
      return vals[0].map((_, i) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v[i]])));
    if (vals.length && vals.every(isObj)) return Object.entries(x).map(([key, v]) => ({ key, ...v }));
    if (vals.length && vals.every((v) => !v || typeof v !== "object")) return Object.entries(x).map(([key, value]) => ({ key, value }));
  }
  return [];
}

// Dictionnaire d'éléments de même forme ({"srv1": {cpu…}, "srv2": {cpu…}}) : chaque entrée est une ligne, pas une enveloppe.
function isRecordMap(x) {
  const vals = Object.values(x);
  if (vals.length < 2 || !vals.every((v) => isObj(v) && !Object.values(v).some(Array.isArray))) return false;
  const keys = Object.keys(vals[0]);
  return keys.length > 0 && vals.every((v) => keys.filter((k) => k in v).length * 2 >= keys.length);
}

// Tableau d'objets le plus proche de la racine (sert quand le bloc n'indique pas de chemin).
export function findRows(data, depth = 0) {
  if (Array.isArray(data)) return normRows(data);
  if (!isObj(data) || depth > 3) return [];
  if (isRecordMap(data)) return normRows(data);
  for (const v of Object.values(data)) if (Array.isArray(v) && v.length && v.every(isObj)) return v;
  for (const v of Object.values(data)) if (isObj(v)) { const r = findRows(v, depth + 1); if (r.length) return r; }
  return normRows(data);
}

export function rowsOf(data, path) {
  if (data == null) return [];
  if (!path) return findRows(data);
  const r = normRows(getPath(data, path));
  return r.length ? r : [];
}

// Champs disponibles (chemins pointés) dans les premières lignes : alimente les listes de suggestions.
export function fieldsOf(rows) {
  const out = new Set();
  const walk = (o, p, d) => {
    for (const [k, v] of Object.entries(o || {})) {
      const key = p + k;
      if (isObj(v) && d < 2) walk(v, key + ".", d + 1);
      else out.add(key);
    }
  };
  rows.slice(0, 20).forEach((r) => walk(r, "", 0));
  return [...out];
}

// Chemins de listes dans la réponse (pour choisir « rows »).
export function listPaths(data) {
  const out = [];
  const walk = (o, p, d) => {
    if (Array.isArray(o)) { if (o.length) out.push(p.slice(0, -1)); return; }
    if (isObj(o) && d < 3) for (const [k, v] of Object.entries(o)) walk(v, p + k + ".", d + 1);
  };
  walk(data, "", 0);
  return out.filter(Boolean);
}

// Aperçu de ce que la source a renvoyé, aplati en lignes (objets, listes, valeurs) avec un exemple de valeur : alimente l'explorateur
// « Données reçues ». Pour une liste, `fields` donne les champs de la première ligne avec leur exemple. Ne lève jamais d'exception.
const sampleOf = (v) => (v === null ? "null" : typeof v === "string" ? (v.length > 40 ? v.slice(0, 40) + "…" : v) : typeof v === "object" ? "…" : String(v));
export function itemFields(item, maxFields = 30) {
  const out = [];
  const walk = (o, p, d) => {
    for (const [k, v] of Object.entries(o || {})) {
      if (out.length >= maxFields) return;
      if (isObj(v) && d < 2) walk(v, p + k + ".", d + 1);
      else if (!Array.isArray(v)) out.push({ path: p + k, sample: sampleOf(v) });
    }
  };
  if (isObj(item)) walk(item, "", 0);
  return out;
}
export function outline(data, maxDepth = 3, maxNodes = 80) {
  const out = [];
  try {
    const walk = (v, path, key, d) => {
      if (out.length >= maxNodes) return;
      if (Array.isArray(v)) { out.push({ path, key, depth: d, type: "list", n: v.length, fields: itemFields(v.find((x) => x != null)) }); return; }
      if (isObj(v)) {
        if (path) out.push({ path, key, depth: d, type: "object", n: Object.keys(v).length });
        if (d < maxDepth) for (const [k, x] of Object.entries(v).slice(0, 40)) walk(x, path ? path + "." + k : k, k, d + 1);
        return;
      }
      out.push({ path, key, depth: d, type: "value", sample: sampleOf(v) });
    };
    walk(data, "", "", 0);
  } catch { /* données inattendues : aperçu partiel */ }
  return out;
}

export function aggregate(vals, kind) {
  const n = vals.map(num).filter((x) => !Number.isNaN(x));
  if (kind === "count") return vals.length;
  if (!n.length) return NaN;
  switch (kind) {
    case "first": return n[0];
    case "sum": return n.reduce((a, b) => a + b, 0);
    case "avg": return n.reduce((a, b) => a + b, 0) / n.length;
    case "min": return Math.min(...n);
    case "max": return Math.max(...n);
    default: return n[n.length - 1];
  }
}

const LOC = (l) => (String(l).startsWith("fr") ? "fr-FR" : "en-US");

export function fmtNum(v, { fmt = "auto", prefix = "", suffix = "", locale = "fr" } = {}) {
  if (v == null || Number.isNaN(v)) return "—";
  const l = LOC(locale);
  let s;
  switch (fmt) {
    case "int": s = new Intl.NumberFormat(l, { maximumFractionDigits: 0 }).format(v); break;
    case "dec1": s = new Intl.NumberFormat(l, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v); break;
    case "dec2": s = new Intl.NumberFormat(l, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); break;
    case "compact": s = new Intl.NumberFormat(l, { notation: "compact", maximumFractionDigits: 2 }).format(v); break;
    case "percent": s = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }).format(v) + " %"; break;
    default: s = new Intl.NumberFormat(l, { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 }).format(v);
  }
  return prefix + s + suffix;
}

export const fmtOf = (cfg, locale) => (v) => fmtNum(v, { fmt: cfg.fmt, prefix: cfg.prefix || "", suffix: cfg.suffix || "", locale });

// Échelle « jolie » pour un axe : 0..max arrondi, 4 graduations.
export function niceScale(min, max, ticks = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, step: 0.25 };
  if (min === max) { max = min + 1; }
  const span = max - min, raw = span / ticks, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step, step };
}

// ---------- Sources ----------
function rowsFromSheet(wb, name) {
  const si = Math.max(0, wb.sheets.findIndex((s) => s.name === name));
  const sh = wb.sheets[si];
  if (!sh) return [];
  const { rows, cols } = usedBounds(sh), ev = makeEvaluator(wb);
  const cell = (r, c) => { const v = ev.value(si, r, c); return isErr(v) ? String(v) : v; };
  const head = Array.from({ length: cols }, (_, c) => String(cell(0, c) ?? `col${c + 1}`));
  const out = [];
  for (let r = 1; r < rows; r++) {
    const o = {};
    let any = false;
    head.forEach((h, c) => { const v = cell(r, c); if (v !== "" && v != null) any = true; o[h] = v === "" ? null : v; });
    if (any) out.push(o);
  }
  return out;
}

export function parsePaste(text) {
  const s = String(text || "").trim();
  if (!s) return [];
  try { return JSON.parse(s); } catch { /* pas un document JSON */ }
  const lines = s.split("\n").map((l) => l.trim()).filter(Boolean); // NDJSON : un objet JSON par ligne (journaux)
  if (lines.every((l) => l.startsWith("{"))) {
    try { return lines.map((l) => JSON.parse(l)); } catch { throw new Error("JSON invalide"); }
  }
  const grid = parseCsv(s);
  if (grid.length < 2) throw new Error("JSON invalide ou CSV sans lignes");
  return grid;
}

// Charge une source. Les erreurs remontent en `Error` (message affiché dans le bloc).
export async function loadSource(src, reportId) {
  if (src.kind === "paste") return parsePaste(src.text);
  if (src.kind === "sheet") {
    const r = await fetch(`${API}/api/sheets/${encodeURIComponent(src.sheetId || "")}`);
    const wb = await r.json();
    if (!wb || !Array.isArray(wb.sheets)) throw new Error("Feuille introuvable");
    return rowsFromSheet(wb, src.sheetName);
  }
  const res = await securePost("/api/reports/fetch", { id: reportId, source: src });
  return res.data;
}

// ---------- Exemple fourni (démonstration + captures) ----------
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep"];
// Exemple d'exploitation informatique : métriques par serveur (dictionnaire), journaux, services et pipeline.
export function opsReport(lang = "fr") {
  const fr = String(lang).startsWith("fr");
  const data = {
    kpis: [
      { name: fr ? "Disponibilité" : "Availability", value: 99.94, prev: 99.87 },
      { name: fr ? "Erreurs 5xx (24 h)" : "5xx errors (24 h)", value: 182, prev: 240 },
      { name: fr ? "Latence p95 (ms)" : "p95 latency (ms)", value: 312, prev: 287 },
      { name: fr ? "Incidents ouverts" : "Open incidents", value: 3, prev: 5 },
    ],
    hourly: ["08h", "09h", "10h", "11h", "12h", "13h", "14h", "15h", "16h"].map((hour, i) => ({ hour, requests: [4100, 9800, 12400, 11900, 7600, 8300, 11200, 12900, 10400][i], p95: [210, 260, 340, 318, 240, 250, 305, 362, 312][i] })),
    servers: { "web-01": { cpu: 62, state: "OK" }, "web-02": { cpu: 71, state: "OK" }, "db-01": { cpu: 88, state: "WARN" }, "cache-01": { cpu: 34, state: "OK" }, "batch-01": { cpu: 93, state: "CRIT" } },
    levels: [{ level: "INFO", share: 82 }, { level: "WARN", share: 14 }, { level: "ERROR", share: 4 }],
    services: [
      { name: "api", p95: 312, errors: 0.4, pods: 6 }, { name: "auth", p95: 98, errors: 0.1, pods: 3 },
      { name: "search", p95: 540, errors: 2.3, pods: 4 }, { name: "billing", p95: 221, errors: 0.2, pods: 2 },
    ],
    pipeline: [{ step: "Commits", n: 240 }, { step: "Builds", n: 212 }, { step: "Tests OK", n: 190 }, { step: fr ? "Déploiements" : "Deployments", n: 41 }],
  };
  const sid = "ops";
  const kpi = (i, extra) => ({ id: uid(), type: "kpi", span: 3, title: data.kpis[i].name, src: sid, cfg: { rows: "kpis", row: i, value: "value", agg: "last", delta: "field", deltaPath: "prev", ...extra } });
  return {
    version: 1, title: fr ? "Production informatique" : "IT production", subtitle: fr ? "Données d'exemple (à remplacer par vos sources)" : "Sample data (replace with your sources)",
    style: "paper", refresh: 0, accent: ["#2563eb", "#0d9488", "#b45309", "#15803d"],
    sources: [{ id: sid, name: fr ? "Exemple" : "Sample", kind: "paste", text: JSON.stringify(data, null, 1) }],
    blocks: [
      kpi(0, { suffix: " %", fmt: "dec2" }), kpi(1, { fmt: "int", invert: true }), kpi(2, { suffix: " ms", fmt: "int", invert: true }), kpi(3, { fmt: "int", invert: true }),
      { id: uid(), type: "combo", span: 12, title: fr ? "Charge et latence" : "Load and latency", sub: fr ? "Requêtes (colonnes) et latence p95 (courbe)" : "Requests (columns) and p95 latency (line)", src: sid,
        cfg: { rows: "hourly", x: "hour", series: [{ path: "requests", kind: "bar", axis: 0, label: fr ? "Requêtes" : "Requests", fmt: "compact" }, { path: "p95", kind: "line", axis: 1, label: "p95", suffix: " ms", fmt: "int" }] } },
      { id: uid(), type: "rank", span: 6, title: fr ? "Processeur par serveur" : "CPU per server", sub: fr ? "Charge et état" : "Load and state", src: sid, cfg: { rows: "servers", label: "key", value: "cpu", grade: "state", max: 100, hot: 85, suffix: " %" } },
      { id: uid(), type: "mix", span: 6, title: fr ? "Journaux par niveau" : "Logs by level", sub: "", src: sid, cfg: { rows: "levels", label: "level", value: "share", mode: "stack", suffix: " %" } },
      { id: uid(), type: "table", span: 6, title: fr ? "Services" : "Services", sub: "", src: sid,
        cfg: { rows: "services", cols: [{ path: "name", label: fr ? "Service" : "Service" }, { path: "p95", label: "p95", suffix: " ms", fmt: "int" }, { path: "errors", label: fr ? "Erreurs" : "Errors", suffix: " %", fmt: "dec1" }, { path: "pods", label: "Pods", fmt: "int" }] } },
      { id: uid(), type: "funnel", span: 6, title: fr ? "Chaîne de livraison" : "Delivery pipeline", sub: fr ? "Sur 7 jours" : "Last 7 days", src: sid, cfg: { rows: "pipeline", label: "step", value: "n", fmt: "int" } },
    ],
  };
}

export function demoReport(lang = "fr") {
  const fr = String(lang).startsWith("fr");
  const months = fr ? MONTHS : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];
  const price = [545, 556, 590, 610, 632, 668, 682, 684, 685];
  const stock = [2900, 2750, 2600, 2400, 2250, 2000, 1600, 1100, 900];
  const data = {
    kpis: [
      { name: fr ? "Prix médian" : "Median price", value: 685400, prev: 657700 },
      { name: fr ? "Annonces actives" : "Active listings", value: 3412, prev: 3475 },
      { name: fr ? "Jours moyens de vente" : "Avg days on market", value: 24, prev: 27 },
      { name: fr ? "Volume des ventes (M)" : "Sales volume (M)", value: 1480, prev: 1364 },
    ],
    monthly: months.map((m, i) => ({ month: m, price: price[i] * 1000, stock: stock[i] })),
    districts: [
      { name: "Oakridge", index: 94, grade: "A+" }, { name: "Pinecrest", index: 86, grade: "A" }, { name: "Silverlake", index: 71, grade: "B+" },
      { name: "Riverview", index: 54, grade: "B" }, { name: "Highlands", index: 48, grade: "C+" },
    ],
    mix: [
      { type: fr ? "Maisons" : "Houses", share: 55, price: 782500 },
      { type: fr ? "Appartements" : "Flats", share: 30, price: 412900 },
      { type: fr ? "Maisons de ville" : "Townhouses", share: 15, price: 589000 },
    ],
    bench: [
      { name: "Oakridge", price: 892000, yoy: 11.2, dom: 14 }, { name: "Pinecrest", price: 745000, yoy: 8.4, dom: 19 },
      { name: "Silverlake", price: 612000, yoy: 5.1, dom: 22 }, { name: "Riverview", price: 515000, yoy: -1.2, dom: 34 },
      { name: "Highlands", price: 489000, yoy: -2.4, dom: 40 },
    ],
    funnel: [{ step: fr ? "Contacts" : "Leads", n: 12400 }, { step: fr ? "Visites" : "Showings", n: 4200 }, { step: fr ? "Offres" : "Offers", n: 1100 }, { step: fr ? "Ventes" : "Closed", n: 840 }],
  };
  const sid = "demo";
  const kpi = (i, extra) => ({ id: uid(), type: "kpi", span: 3, title: data.kpis[i].name, src: sid, cfg: { rows: "kpis", row: i, value: "value", agg: "last", delta: "field", deltaPath: "prev", ...extra } });
  return {
    version: 1, title: fr ? "Marché immobilier — T3" : "Real-estate market — Q3", subtitle: fr ? "Données d'exemple (à remplacer par vos sources)" : "Sample data (replace with your sources)",
    style: "paper", refresh: 0, accent: ["#c0143c", "#0d9488", "#b45309", "#15803d"],
    sources: [{ id: sid, name: fr ? "Exemple" : "Sample", kind: "paste", text: JSON.stringify(data, null, 1) }],
    blocks: [
      kpi(0, { prefix: "$", fmt: "int" }), kpi(1, { fmt: "int", invert: true }), kpi(2, { suffix: fr ? " j" : " d", fmt: "int", invert: true }), kpi(3, { prefix: "$", suffix: " M", fmt: "int" }),
      { id: uid(), type: "combo", span: 12, title: fr ? "Dynamique du marché : prix et stock" : "Market dynamics: price and inventory", sub: fr ? "Prix médian (courbe) et annonces actives (colonnes)" : "Median price (line) and active listings (columns)", src: sid,
        cfg: { rows: "monthly", x: "month", series: [{ path: "price", kind: "area", axis: 0, label: fr ? "Prix médian" : "Median price", prefix: "$", fmt: "compact" }, { path: "stock", kind: "bar", axis: 1, label: fr ? "Annonces actives" : "Active listings", fmt: "compact" }] } },
      { id: uid(), type: "rank", span: 6, title: fr ? "Demande par quartier" : "Demand by district", sub: fr ? "Indice de volume et note" : "Volume index and rating", src: sid, cfg: { rows: "districts", label: "name", value: "index", grade: "grade", max: 100, hot: 75, suffix: " %" } },
      { id: uid(), type: "mix", span: 6, title: fr ? "Profil des transactions" : "Transaction mix", sub: fr ? "Répartition des biens vendus" : "Breakdown of assets sold", src: sid, cfg: { rows: "mix", label: "type", value: "share", detail: "price", detailPrefix: "$", mode: "stack", suffix: " %" } },
      { id: uid(), type: "table", span: 6, title: fr ? "Comparatif des quartiers" : "District benchmarks", sub: "", src: sid,
        cfg: { rows: "bench", cols: [{ path: "name", label: fr ? "Quartier" : "District" }, { path: "price", label: fr ? "Prix médian" : "Median price", prefix: "$", fmt: "int" }, { path: "yoy", label: "YoY", suffix: " %", fmt: "dec1", trend: true }, { path: "dom", label: fr ? "Jours" : "Days", suffix: fr ? " j" : " d", fmt: "int" }] } },
      { id: uid(), type: "funnel", span: 6, title: fr ? "Entonnoir de conversion" : "Conversion funnel", sub: fr ? "Parcours acheteur" : "Buyer journey", src: sid, cfg: { rows: "funnel", label: "step", value: "n", fmt: "compact" } },
    ],
  };
}
