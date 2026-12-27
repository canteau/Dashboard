import { API, securePost } from "../api.js";
import { makeEvaluator, usedBounds, parseCsv, isErr } from "../sheet/engine.js";

// Tuile Rapport : modèle de données. Une source renvoie du JSON ; chaque bloc choisit un tableau de lignes (`rows`)
// puis des champs par chemin « a.b.0.c ». Rien n'est codé en dur par API : tout vient de la configuration du bloc.

export const BLOCK_TYPES = ["kpi", "combo", "rank", "mix", "table", "funnel"];
export const AGGS = ["last", "first", "sum", "avg", "min", "max", "count"];
export const FORMATS = ["auto", "int", "dec1", "dec2", "compact", "percent"];
export const SPANS = [3, 4, 6, 8, 12]; // largeur en colonnes d'une grille de 12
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
    if (vals.length && vals.every(isObj)) return Object.entries(x).map(([key, v]) => ({ key, ...v }));
    if (vals.length && vals.every((v) => !v || typeof v !== "object")) return Object.entries(x).map(([key, value]) => ({ key, value }));
  }
  return [];
}

// Tableau d'objets le plus proche de la racine (sert quand le bloc n'indique pas de chemin).
export function findRows(data, depth = 0) {
  if (Array.isArray(data)) return normRows(data);
  if (!isObj(data) || depth > 3) return [];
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
  try { return JSON.parse(s); } catch { /* pas du JSON : CSV */ }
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
