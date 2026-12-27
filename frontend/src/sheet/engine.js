// Moteur du tableur : adresses, formules (analyse + évaluation paresseuse), formats, CSV.
// Aucune dépendance. Les formules acceptent les noms anglais ET français (SOMME, SI, RECHERCHEV…) et « , » ou « ; » comme séparateur.

import { buildExtra, EXTRA_FR } from "./fn_extra.js";
export const colName = (n) => { let s = ""; n += 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export const addr = (r, c) => colName(c) + (r + 1);
export const parseAddr = (a) => { const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(String(a).trim()); return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null; };
export const MAX_ROWS = 10000, MAX_COLS = 200;

export class XErr { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = { div: new XErr("#DIV/0!"), val: new XErr("#VALUE!"), ref: new XErr("#REF!"), name: new XErr("#NAME?"), na: new XErr("#N/A"), num: new XErr("#NUM!"), circ: new XErr("#CIRC!") };
export const isErr = (v) => v instanceof XErr;

// Plage évaluée : tableau 2D de valeurs.
class Rng { constructor(rows) { this.rows = rows; } flat() { return this.rows.flat(); } get h() { return this.rows.length; } get w() { return this.rows[0]?.length || 0; } }

// ---------- dates (numéro de série Excel, base 30/12/1899) ----------
const DAY = 86400000, EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (d) => (d.getTime() - d.getTimezoneOffset() * 60000 - EPOCH) / DAY;
export const fromSerial = (n) => { const d = new Date(EPOCH + Math.round(n * DAY)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()); };

// ---------- jetons ----------
const FR = {
  SOMME: "SUM", MOYENNE: "AVERAGE", SI: "IF", SIERREUR: "IFERROR", NB: "COUNT", NBVAL: "COUNTA", NB_VIDE: "COUNTBLANK", ARRONDI: "ROUND", ET: "AND", OU: "OR", NON: "NOT",
  RECHERCHEV: "VLOOKUP", RECHERCHEH: "HLOOKUP", RECHERCHEX: "XLOOKUP", "SOMME.SI": "SUMIF", "NB.SI": "COUNTIF", "MOYENNE.SI": "AVERAGEIF", "SOMME.SI.ENS": "SUMIFS", "NB.SI.ENS": "COUNTIFS",
  ENT: "INT", PUISSANCE: "POWER", RACINE: "SQRT", NBCAR: "LEN", MAJUSCULE: "UPPER", MINUSCULE: "LOWER", NOMPROPRE: "PROPER", SUPPRESPACE: "TRIM", GAUCHE: "LEFT", DROITE: "RIGHT", STXT: "MID",
  CONCATENER: "CONCATENATE", "JOINDRE.TEXTE": "TEXTJOIN", SUBSTITUE: "SUBSTITUTE", TROUVE: "FIND", CHERCHE: "SEARCH", REPT: "REPT", CNUM: "VALUE", TEXTE: "TEXT", AUJOURDHUI: "TODAY", MAINTENANT: "NOW",
  ANNEE: "YEAR", MOIS: "MONTH", JOUR: "DAY", DATE: "DATE", MEDIANE: "MEDIAN", ECARTYPE: "STDEV", VAR: "VAR", PRODUIT: "PRODUCT", EQUIV: "MATCH", ALEA: "RAND", "ALEA.ENTRE.BORNES": "RANDBETWEEN",
  SIGNE: "SIGN", SOMMEPROD: "SUMPRODUCT", PETITE_VALEUR: "SMALL", GRANDE_VALEUR: "LARGE", "PETITE.VALEUR": "SMALL", "GRANDE.VALEUR": "LARGE", ESTNUM: "ISNUMBER", ESTTEXTE: "ISTEXT", ESTVIDE: "ISBLANK", ESTERREUR: "ISERROR",
  LIGNE: "ROW", COLONNE: "COLUMN", ABS: "ABS", PLAFOND: "CEILING", PLANCHER: "FLOOR", ARRONDI_SUP: "ROUNDUP", "ARRONDI.SUP": "ROUNDUP", "ARRONDI.INF": "ROUNDDOWN", MAX: "MAX", MIN: "MIN", VRAI: "TRUE", FAUX: "FALSE", UNIQUE: "UNIQUE", TRIER: "SORT", TRI: "IRR",
  ACOS: "ACOS", ASIN: "ASIN", ATAN: "ATAN", DEGRES: "DEGREES", RADIANS: "RADIANS", TRONQUE: "TRUNC", PAIR: "EVEN", IMPAIR: "ODD", PGCD: "GCD", PPCM: "LCM", "SOMME.CARRES": "SUMSQ", "ARRONDI.AU.MULTIPLE": "MROUND",
  "MODE.SIMPLE": "MODE", CENTILE: "PERCENTILE", RANG: "RANK", "ECARTYPE.STANDARD": "STDEV.S", "ECARTYPE.PEARSON": "STDEV.P", ECARTYPEP: "STDEVP", "COEFFICIENT.CORRELATION": "CORREL", PENTE: "SLOPE", "ORDONNEE.ORIGINE": "INTERCEPT", PREVISION: "FORECAST",
  "MAX.SI.ENS": "MAXIFS", "MIN.SI.ENS": "MINIFS", "MOYENNE.SI.ENS": "AVERAGEIFS", "SOUS.TOTAL": "SUBTOTAL", "SI.CONDITIONS": "IFS", "SI.MULTIPLE": "SWITCH", OUX: "XOR", "SI.NON.DISP": "IFNA", ESTNA: "ISNA", ESTERR: "ISERR",
  "EST.PAIR": "ISEVEN", "EST.IMPAIR": "ISODD", ESTLOGIQUE: "ISLOGICAL", ESTNONTEXTE: "ISNONTEXT", CHOISIR: "CHOOSE", CAR: "CHAR", EPURAGE: "CLEAN", REMPLACER: "REPLACE", JOURSEM: "WEEKDAY", "NO.SEMAINE": "WEEKNUM", "NO.SEMAINE.ISO": "ISOWEEKNUM",
  HEURE: "HOUR", SECONDE: "SECOND", TEMPS: "TIME", DATEVAL: "DATEVALUE", "MOIS.DECALER": "EDATE", "FIN.MOIS": "EOMONTH", JOURS: "DAYS", "NB.JOURS.OUVRES": "NETWORKDAYS", "SERIE.JOUR.OUVRE": "WORKDAY", FILTRE: "FILTER",
  LIGNES: "ROWS", DECALER: "OFFSET", ADRESSE: "ADDRESS", "RANG.EGAL": "RANK.EQ", "RANG.MOYEN": "RANK.AVG", "TRIER.PAR": "SORTBY", COLONNES: "COLUMNS", VPM: "PMT", VC: "FV", VA: "PV", VAN: "NPV",
};
export const FR_NAMES = FR;
const SHEET = "(?:'(?:[^']|'')+'|[A-Za-z_\\u00C0-\\u024F][\\w.\\u00C0-\\u024F]*)!";
const REF = "\\$?[A-Za-z]{1,3}\\$?\\d+";
const TOKENS = [
  ["str", /"(?:[^"]|"")*"/y],
  ["tbl", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*\[(?:[^\[\]]|\[[^\]]*\])*\]/y],
  ["ref", new RegExp(`(?:${SHEET})?${REF}(?::${REF})?(?![\\w(])`, "y")],
  ["col", new RegExp(`(?:${SHEET})?\\$?[A-Za-z]{1,3}:\\$?[A-Za-z]{1,3}(?![\\w(])`, "y")],
  ["num", /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y],
  ["fn", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*(?=\s*\()/y],
  ["id", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*/y],
  ["op", /<=|>=|<>|[=<>+\-*/^&%(),;]/y],
];
export function tokenize(f) {
  const out = []; let i = 0;
  while (i < f.length) {
    if (/\s/.test(f[i])) { i++; continue; }
    let hit = null;
    for (const [type, re] of TOKENS) { re.lastIndex = i; const m = re.exec(f); if (m) { hit = { type, text: m[0], pos: i }; break; } }
    if (!hit) throw new Error("jeton");
    out.push(hit); i += hit.text.length;
  }
  return out;
}

// ---------- références ----------
const REFRE = new RegExp(`^(?:(${SHEET.slice(0, -1)})!)?(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+)(?::(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+))?$`);
const unq = (s) => (s && s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : s);
const quoteSheet = (n) => (/^[A-Za-z_][\w.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);
export function parseRef(text) {
  const m = REFRE.exec(text); if (!m) return null;
  const a = { sheet: unq(m[1]), ac: !!m[2], c: colIndex(m[3]), ar: !!m[4], r: +m[5] - 1 };
  if (m[9]) a.to = { ac: !!m[6], c: colIndex(m[7]), ar: !!m[8], r: +m[9] - 1 };
  return a;
}
const refText = (a) => {
  const one = (p) => `${p.ac ? "$" : ""}${colName(p.c)}${p.ar ? "$" : ""}${p.r + 1}`;
  return (a.sheet != null ? quoteSheet(a.sheet) + "!" : "") + one(a) + (a.to ? ":" + one(a.to) : "");
};

// Réécrit les références d'une formule : fn(ref) renvoie la ref modifiée ou null (→ #REF!).
export function rewriteRefs(formula, fn) {
  let toks; try { toks = tokenize(formula.slice(1)); } catch { return formula; }
  let out = "=", last = 0; const src = formula.slice(1);
  for (const t of toks) {
    out += src.slice(last, t.pos); last = t.pos + t.text.length;
    if (t.type === "ref") { const r = parseRef(t.text); const n = r && fn(r); out += !r ? t.text : n ? refText(n) : "#REF!"; } else out += t.text;
  }
  return out + src.slice(last);
}
export const shiftFormula = (f, dr, dc) => rewriteRefs(f, (a) => {
  const mv = (p) => ({ ...p, r: p.ar ? p.r : p.r + dr, c: p.ac ? p.c : p.c + dc });
  const n = mv(a); if (a.to) n.to = mv(a.to);
  return n.r < 0 || n.c < 0 || (n.to && (n.to.r < 0 || n.to.c < 0)) ? null : n;
});
// Insertion (n > 0) ou suppression (n < 0) de lignes/colonnes à partir de `at` pour les références de la feuille `name` (formule écrite dans la feuille `own`).
export function adjustFormula(f, axis, at, n, own, name) {
  return rewriteRefs(f, (a) => {
    if ((a.sheet ?? own) !== name) return a;
    const k = axis === "r" ? "r" : "c";
    const mapOne = (p) => {
      if (n > 0) return p[k] >= at ? { ...p, [k]: p[k] + n } : p;
      if (p[k] >= at - n) return { ...p, [k]: p[k] + n };
      if (p[k] >= at) return null;
      return p;
    };
    if (!a.to) return mapOne(a);
    const lo = a[k], hi = a.to[k];
    if (n < 0 && lo >= at && hi < at - n) return null;
    const nlo = n > 0 ? (lo >= at ? lo + n : lo) : lo >= at - n ? lo + n : lo >= at ? at : lo;
    const nhi = n > 0 ? (hi >= at ? hi + n : hi) : hi >= at - n ? hi + n : hi >= at ? at - 1 : hi;
    return { ...a, [k]: nlo, to: { ...a.to, [k]: nhi } };
  });
}
export function renameSheetInFormula(f, from, to) { return rewriteRefs(f, (a) => (a.sheet === from ? { ...a, sheet: to } : a)); }

// ---------- analyse ----------
const PREC = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };
function parse(src) {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p], eat = () => toks[p++];
  const isOp = (t, o) => t && t.type === "op" && t.text === o;
  function primary() {
    const t = eat(); if (!t) throw new Error("fin");
    if (t.type === "num") return { t: "num", v: parseFloat(t.text) };
    if (t.type === "str") return { t: "str", v: t.text.slice(1, -1).replace(/""/g, '"') };
    if (t.type === "ref") return { t: "ref", ref: parseRef(t.text) };
    if (t.type === "tbl") { const i = t.text.indexOf("["); return { t: "tbl", name: t.text.slice(0, i), spec: t.text.slice(i + 1, -1) }; }
    if (t.type === "col") { const [a, b] = t.text.split(":"); const sh = a.includes("!") ? a.slice(0, a.lastIndexOf("!")) : undefined; const A = a.slice(a.lastIndexOf("!") + 1).replace(/\$/g, ""); return { t: "colr", sheet: unq(sh), c1: colIndex(A), c2: colIndex(b.replace(/\$/g, "")) }; }
    if (t.type === "id") { const u = t.text.toUpperCase(); const n = FR[u] || u; if (n === "TRUE") return { t: "bool", v: true }; if (n === "FALSE") return { t: "bool", v: false }; return { t: "name", v: t.text }; }
    if (t.type === "fn") {
      eat(); const args = [];
      if (isOp(peek(), ")")) { eat(); } else {
        for (;;) { args.push(isOp(peek(), ",") || isOp(peek(), ";") ? { t: "empty" } : expr(0)); const s = eat(); if (isOp(s, ")")) break; if (!(isOp(s, ",") || isOp(s, ";"))) throw new Error("sep"); }
      }
      const u = t.text.toUpperCase(); return { t: "fn", name: FR[u] || u, args };
    }
    if (isOp(t, "(")) { const e = expr(0); if (!isOp(eat(), ")")) throw new Error(")"); return e; }
    throw new Error("jeton");
  }
  function unary() {
    const t = peek();
    if (isOp(t, "-")) { eat(); return { t: "un", op: "-", a: unary() }; }
    if (isOp(t, "+")) { eat(); return unary(); }
    let e = primary();
    while (isOp(peek(), "%")) { eat(); e = { t: "pct", a: e }; }
    return e;
  }
  function expr(min) {
    let l = unary();
    for (;;) {
      const t = peek(); if (!t || t.type !== "op" || !PREC[t.text]) break;
      const pr = PREC[t.text]; if (pr <= min) break;
      eat(); const r = expr(pr); l = { t: "bin", op: t.text, a: l, b: r };
    }
    return l;
  }
  const e = expr(0); if (p < toks.length) throw new Error("reste"); return e;
}

// ---------- conversions ----------
const parseNumberText = (s) => {
  const t = s.trim(); if (t === "") return null;
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return parseFloat(t);
  if (/^[+-]?\d+,\d+$/.test(t)) return parseFloat(t.replace(",", "."));
  if (/^[+-]?\d{1,3}([ \u00a0]\d{3})+([.,]\d+)?$/.test(t)) return parseFloat(t.replace(/[ \u00a0]/g, "").replace(",", "."));
  if (/^[+-]?(\d+\.?\d*|\d*,\d+)\s*%$/.test(t)) return parseFloat(t.replace(",", ".")) / 100;
  return null;
};
export function parseDateText(s) {
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m) return toSerial(new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m && +m[2] <= 12 && +m[1] <= 31) return toSerial(new Date(+m[3], +m[2] - 1, +m[1]));
  return null;
}
export function parseLiteral(raw) {
  if (raw == null) return null;
  const s = String(raw);
  if (s === "") return null;
  if (s[0] === "'") return s.slice(1);
  const n = parseNumberText(s); if (n != null) return n;
  const up = s.trim().toUpperCase();
  if (up === "TRUE" || up === "VRAI") return true;
  if (up === "FALSE" || up === "FAUX") return false;
  const d = parseDateText(s.trim()); if (d != null) return d;
  return s;
}
const num = (v) => {
  if (isErr(v)) return v;
  if (v == null || v === "") return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = parseNumberText(String(v)); return n == null ? E.val : n;
};
const str = (v) => (v == null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : isErr(v) ? v.code : typeof v === "number" ? String(+v.toPrecision(15)) : String(v));
const truthy = (v) => (isErr(v) ? v : typeof v === "string" ? (v.toUpperCase() === "TRUE" ? true : v.toUpperCase() === "FALSE" ? false : E.val) : !!num(v));
const cmp = (a, b) => {
  const ra = (x) => (x == null ? 0 : typeof x === "boolean" ? 2 : typeof x === "string" ? 1 : 0); // nombres < texte < booléens
  const a2 = a == null ? (typeof b === "string" ? "" : 0) : a, b2 = b == null ? (typeof a === "string" ? "" : 0) : b;
  if (ra(a2) !== ra(b2)) return ra(a2) - ra(b2);
  if (typeof a2 === "string") return a2.localeCompare(b2, undefined, { sensitivity: "base" });
  return a2 === b2 ? 0 : a2 < b2 ? -1 : 1;
};

// Critère de SUMIF / COUNTIF : « >5 », « <>x », « =a », « ab* ».
function criterion(c) {
  if (typeof c === "number" || typeof c === "boolean") return (v) => v === c;
  const s = str(c); const m = /^(<=|>=|<>|=|<|>)?(.*)$/s.exec(s); const op = m[1] || "="; const rest = m[2];
  const n = parseNumberText(rest);
  const wild = rest.includes("*") || rest.includes("?");
  const re = wild ? new RegExp("^" + rest.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i") : null;
  return (v) => {
    if (n != null && typeof v === "number") { const d = v - n; return op === "=" ? d === 0 : op === "<>" ? d !== 0 : op === "<" ? d < 0 : op === ">" ? d > 0 : op === "<=" ? d <= 0 : d >= 0; }
    if (n != null && op !== "=" && op !== "<>") return false;
    const sv = v == null ? "" : str(v);
    if (re) return op === "<>" ? !re.test(sv) : re.test(sv);
    const eq = sv.toLowerCase() === rest.toLowerCase();
    return op === "=" ? eq : op === "<>" ? !eq : op === "<" ? sv.localeCompare(rest) < 0 : op === ">" ? sv.localeCompare(rest) > 0 : op === "<=" ? sv.localeCompare(rest) <= 0 : sv.localeCompare(rest) >= 0;
  };
}

// ---------- fonctions ----------
const flatVals = (args) => args.flatMap((a) => (a instanceof Rng ? a.flat() : [a]));
// nombres d'une liste d'arguments : dans une plage on ignore texte/vides, en argument direct on convertit
function numbers(args) {
  const out = [];
  for (const a of args) {
    if (a instanceof Rng) { for (const v of a.flat()) { if (isErr(v)) return v; if (typeof v === "number") out.push(v); } } else { const n = num(a); if (isErr(n)) return n; out.push(n); }
  }
  return out;
}
const withNums = (f) => (args) => { const n = numbers(args); return isErr(n) ? n : f(n); };
const round = (x, d, mode) => { const p = 10 ** d; const v = x * p; const r = mode === "up" ? Math.sign(v) * Math.ceil(Math.abs(v) - 1e-12) : mode === "down" ? Math.sign(v) * Math.floor(Math.abs(v) + 1e-12) : Math.sign(v) * Math.round(Math.abs(v) + 1e-12); return r / p; };
const isMulti = (x) => x instanceof Rng && !x.single && x.h * x.w > 1;
// Une fonction à arguments scalaires appliquée à une plage donne une matrice (terme à terme), comme Excel 365.
const broadcast = (g) => (args, ctx) => {
  if (!args.some(isMulti)) return g(args, ctx);
  const h = Math.max(...args.map((x) => (x instanceof Rng ? x.h : 1))), w = Math.max(...args.map((x) => (x instanceof Rng ? x.w : 1)));
  const at = (x, r, c) => (x instanceof Rng ? x.rows[x.h === 1 ? 0 : r]?.[x.w === 1 ? 0 : c] : x);
  return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => g(args.map((x) => at(x, r, c)), ctx))));
};
const scalar = (f) => broadcast((args) => { for (const a of args) if (isErr(a)) return a; return f(...args.map((a) => (a instanceof Rng ? a.rows[0]?.[0] : a))); });
const math1 = (f) => scalar((x) => { const n = num(x); if (isErr(n)) return n; const r = f(n); return Number.isFinite(r) ? r : E.num; });
const dateParts = (v) => { const n = num(v); return isErr(n) ? n : fromSerial(n); };

export function formatNumberPattern(v, fmt, locale = "fr") {
  const pct = /%/.test(fmt), dec = (/\.(0+)/.exec(fmt) || ["", ""])[1].length, grp = /,/.test(fmt.replace(/"[^"]*"/g, ""));
  const n = pct ? v * 100 : v;
  return n.toLocaleString(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: grp }) + (pct ? " %" : "");
}
let TEXT_LOCALE = "fr";
export const setTextLocale = (l) => { TEXT_LOCALE = l || "fr"; };
// Formats date / heure de TEXT() : yyyy yy mmmm mmm mm m dddd ddd dd d hh h ss s AM/PM, littéraux "…" et \x.
function dateText(n, fmt, locale) {
  const d = fromSerial(n), p2 = (x) => String(x).padStart(2, "0"), ampm = /AM\/PM|A\/P/i.test(fmt);
  const toks = []; const re = /"([^"]*)"|\\(.)|(yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|A\/P)|(.)/gi; let m;
  while ((m = re.exec(fmt))) toks.push(m[1] !== undefined ? { lit: m[1] } : m[2] !== undefined ? { lit: m[2] } : m[3] ? { t: m[3] } : { lit: m[4] });
  const isTime = (k, dir) => { for (let q = k + dir; q >= 0 && q < toks.length; q += dir) { const t = toks[q].t?.toLowerCase(); if (t) return dir < 0 ? /^h/.test(t) : /^s/.test(t); } return false; };
  const h12 = (h) => h % 12 || 12;
  return toks.map((k, i) => {
    if (k.lit !== undefined) return k.lit;
    switch (k.t.toLowerCase()) {
      case "yyyy": return String(d.getFullYear()); case "yy": return p2(d.getFullYear() % 100);
      case "mmmm": return d.toLocaleString(locale, { month: "long" }); case "mmm": return d.toLocaleString(locale, { month: "short" }).replace(/\.$/, "");
      case "mm": return isTime(i, -1) || isTime(i, 1) ? p2(d.getMinutes()) : p2(d.getMonth() + 1);
      case "m": return String(isTime(i, -1) || isTime(i, 1) ? d.getMinutes() : d.getMonth() + 1);
      case "dddd": return d.toLocaleString(locale, { weekday: "long" }); case "ddd": return d.toLocaleString(locale, { weekday: "short" }).replace(/\.$/, "");
      case "dd": return p2(d.getDate()); case "d": return String(d.getDate());
      case "hh": return p2(ampm ? h12(d.getHours()) : d.getHours()); case "h": return String(ampm ? h12(d.getHours()) : d.getHours());
      case "ss": return p2(d.getSeconds()); case "s": return String(d.getSeconds());
      default: return d.getHours() < 12 ? "AM" : "PM";
    }
  }).join("");
}
function textFmt(v, fmt, locale) {
  const n = num(v);
  if (/[dmyhs]/i.test(fmt.replace(/"[^"]*"/g, "")) && !isErr(n)) return dateText(n, fmt, locale);
  return isErr(n) ? str(v) : formatNumberPattern(n, fmt, locale);
}

const FN = {
  SUM: withNums((n) => n.reduce((a, b) => a + b, 0)),
  AVERAGE: withNums((n) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : E.div)),
  MIN: withNums((n) => (n.length ? Math.min(...n) : 0)), MAX: withNums((n) => (n.length ? Math.max(...n) : 0)),
  COUNT: (a) => flatVals(a).filter((v) => typeof v === "number").length,
  COUNTA: (a) => flatVals(a).filter((v) => v != null && v !== "").length,
  COUNTBLANK: (a) => flatVals(a).filter((v) => v == null || v === "").length,
  PRODUCT: withNums((n) => n.reduce((a, b) => a * b, 1)),
  MEDIAN: withNums((n) => { if (!n.length) return E.num; const s = [...n].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }),
  VAR: withNums((n) => { if (n.length < 2) return E.div; const m = n.reduce((a, b) => a + b, 0) / n.length; return n.reduce((a, b) => a + (b - m) ** 2, 0) / (n.length - 1); }),
  STDEV: withNums((n) => { if (n.length < 2) return E.div; const m = n.reduce((a, b) => a + b, 0) / n.length; return Math.sqrt(n.reduce((a, b) => a + (b - m) ** 2, 0) / (n.length - 1)); }),
  LARGE: (a) => { const n = numbers([a[0]]); const k = num(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const s = [...n].sort((x, y) => y - x); return s[k - 1] ?? E.num; },
  SMALL: (a) => { const n = numbers([a[0]]); const k = num(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const s = [...n].sort((x, y) => x - y); return s[k - 1] ?? E.num; },
  ABS: math1(Math.abs), INT: math1(Math.floor), SQRT: math1(Math.sqrt), EXP: math1(Math.exp), LN: math1(Math.log), LOG10: math1(Math.log10), SIN: math1(Math.sin), COS: math1(Math.cos), TAN: math1(Math.tan), SIGN: math1(Math.sign),
  LOG: scalar((x, b) => { const n = num(x), k = b === undefined ? 10 : num(b); if (isErr(n)) return n; if (isErr(k)) return k; const r = Math.log(n) / Math.log(k); return Number.isFinite(r) ? r : E.num; }),
  PI: () => Math.PI,
  POWER: scalar((x, y) => { const a = num(x), b = num(y); if (isErr(a)) return a; if (isErr(b)) return b; const r = a ** b; return Number.isFinite(r) ? r : E.num; }),
  MOD: scalar((x, y) => { const a = num(x), b = num(y); if (isErr(a)) return a; if (isErr(b)) return b; return b === 0 ? E.div : a - b * Math.floor(a / b); }),
  ROUND: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b); }),
  ROUNDUP: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "up"); }),
  ROUNDDOWN: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "down"); }),
  FLOOR: scalar((x, s) => { const a = num(x), b = num(s ?? 1); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : Math.floor(a / b) * b; }),
  CEILING: scalar((x, s) => { const a = num(x), b = num(s ?? 1); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : Math.ceil(a / b) * b; }),
  RAND: () => Math.random(),
  RANDBETWEEN: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : a + Math.floor(Math.random() * (b - a + 1)); }),
  NOT: scalar((x) => { const t = truthy(x); return isErr(t) ? t : !t; }),
  AND: (a) => { for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (!t) return false; } return true; },
  OR: (a) => { for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (t) return true; } return false; },
  LEN: scalar((x) => str(x).length), UPPER: scalar((x) => str(x).toUpperCase()), LOWER: scalar((x) => str(x).toLowerCase()), TRIM: scalar((x) => str(x).trim().replace(/\s+/g, " ")),
  PROPER: scalar((x) => str(x).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())),
  LEFT: scalar((x, n) => str(x).slice(0, n === undefined ? 1 : num(n))), RIGHT: scalar((x, n) => { const k = n === undefined ? 1 : num(n); return k === 0 ? "" : str(x).slice(-k); }),
  MID: scalar((x, s, n) => { const a = num(s), b = num(n); return isErr(a) ? a : isErr(b) ? b : str(x).substr(a - 1, b); }),
  CONCAT: (a) => flatVals(a).map(str).join(""), CONCATENATE: (a) => flatVals(a).map(str).join(""),
  TEXTJOIN: (a) => { const [d, ig, ...rest] = a; let v = flatVals(rest); if (truthy(ig) === true) v = v.filter((x) => x != null && x !== ""); return v.map(str).join(str(d instanceof Rng ? d.rows[0][0] : d)); },
  SUBSTITUTE: scalar((x, a, b, n) => { const s = str(x), f = str(a); if (!f) return s; if (n === undefined) return s.split(f).join(str(b)); let k = 0; return s.replace(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), (m) => (++k === num(n) ? str(b) : m)); }),
  FIND: scalar((a, x, s) => { const i = str(x).indexOf(str(a), s === undefined ? 0 : num(s) - 1); return i < 0 ? E.val : i + 1; }),
  SEARCH: scalar((a, x, s) => { const i = str(x).toLowerCase().indexOf(str(a).toLowerCase(), s === undefined ? 0 : num(s) - 1); return i < 0 ? E.val : i + 1; }),
  REPT: scalar((x, n) => str(x).repeat(Math.max(0, num(n)))),
  VALUE: scalar((x) => { const n = parseNumberText(str(x)); if (n != null) return n; const d = parseDateText(str(x)); return d ?? E.val; }),
  TEXT: scalar((x, f) => textFmt(x, str(f), TEXT_LOCALE)),
  TODAY: () => Math.floor(toSerial(new Date())), NOW: () => toSerial(new Date()),
  YEAR: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getFullYear(); }), MONTH: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getMonth() + 1; }), DAY: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getDate(); }),
  DATE: scalar((y, m, d) => toSerial(new Date(num(y), num(m) - 1, num(d)))),
  ISNUMBER: scalar((x) => typeof x === "number"), ISTEXT: scalar((x) => typeof x === "string" && x !== ""), ISBLANK: scalar((x) => x == null || x === ""),
  SUMPRODUCT: (a) => { const rs = a.map((x) => (x instanceof Rng ? x.flat() : [x])); const n = rs[0].length; if (rs.some((r) => r.length !== n)) return E.val; let s = 0; for (let i = 0; i < n; i++) { let p = 1; for (const r of rs) p *= typeof r[i] === "number" ? r[i] : 0; s += p; } return s; },
  SUMIF: (a) => { const [rg, c, sr] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); const sv = sr instanceof Rng ? sr.flat() : rg.flat(); return rg.flat().reduce((s, v, i) => (ok(v) && typeof sv[i] === "number" ? s + sv[i] : s), 0); },
  COUNTIF: (a) => { const [rg, c] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); return rg.flat().filter(ok).length; },
  AVERAGEIF: (a) => { const [rg, c, sr] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); const sv = sr instanceof Rng ? sr.flat() : rg.flat(); const sel = rg.flat().map((v, i) => (ok(v) && typeof sv[i] === "number" ? sv[i] : null)).filter((x) => x != null); return sel.length ? sel.reduce((x, y) => x + y, 0) / sel.length : E.div; },
  SUMIFS: (a) => { const sv = a[0]; if (!(sv instanceof Rng)) return E.val; const tests = []; for (let i = 1; i + 1 < a.length; i += 2) tests.push([a[i].flat(), criterion(a[i + 1] instanceof Rng ? a[i + 1].rows[0][0] : a[i + 1])]); return sv.flat().reduce((s, v, i) => (typeof v === "number" && tests.every(([r, ok]) => ok(r[i])) ? s + v : s), 0); },
  COUNTIFS: (a) => { const tests = []; for (let i = 0; i + 1 < a.length; i += 2) tests.push([a[i].flat(), criterion(a[i + 1] instanceof Rng ? a[i + 1].rows[0][0] : a[i + 1])]); return tests[0][0].filter((_, i) => tests.every(([r, ok]) => ok(r[i]))).length; },
  VLOOKUP: (a) => {
    const [k, rg, ci, ap] = a; if (!(rg instanceof Rng)) return E.val; const key = k instanceof Rng ? k.rows[0][0] : k; const col = num(ci); if (isErr(col)) return col; if (col < 1 || col > rg.w) return E.ref;
    const exact = ap !== undefined && truthy(ap instanceof Rng ? ap.rows[0][0] : ap) === false; let hit = -1;
    if (exact) hit = rg.rows.findIndex((r) => cmp(r[0], key) === 0 && r[0] != null); else for (let i = 0; i < rg.h; i++) { if (rg.rows[i][0] != null && cmp(rg.rows[i][0], key) <= 0) hit = i; else if (rg.rows[i][0] != null) break; }
    return hit < 0 ? E.na : rg.rows[hit][col - 1];
  },
  HLOOKUP: (a) => {
    const [k, rg, ri, ap] = a; if (!(rg instanceof Rng)) return E.val; const key = k instanceof Rng ? k.rows[0][0] : k; const row = num(ri); if (isErr(row)) return row; if (row < 1 || row > rg.h) return E.ref;
    const exact = ap !== undefined && truthy(ap instanceof Rng ? ap.rows[0][0] : ap) === false; let hit = -1; const top = rg.rows[0];
    if (exact) hit = top.findIndex((v) => v != null && cmp(v, key) === 0); else for (let i = 0; i < top.length; i++) { if (top[i] != null && cmp(top[i], key) <= 0) hit = i; else if (top[i] != null) break; }
    return hit < 0 ? E.na : rg.rows[row - 1][hit];
  },
  XLOOKUP: (a) => { const [k, lk, rt, nf] = a; const key = k instanceof Rng ? k.rows[0][0] : k; const L = lk.flat(), R = rt.flat(); const i = L.findIndex((v) => v != null && cmp(v, key) === 0); return i < 0 ? (nf !== undefined ? nf : E.na) : R[i]; },
  INDEX: (a) => {
    const [rg, r, c] = a; if (!(rg instanceof Rng)) return isErr(rg) ? rg : rg;
    const rr = r === undefined ? 0 : num(cell0(r)), cc = c === undefined ? 0 : num(cell0(c)); if (isErr(rr)) return rr; if (isErr(cc)) return cc;
    if (rr < 0 || cc < 0) return E.val;
    if (rg.h === 1 && c === undefined) return rr === 0 ? rg : rr > rg.w ? E.ref : rg.rows[0][rr - 1]; // vecteur ligne : INDEX(ligne; n)
    if (rr > rg.h || cc > rg.w) return E.ref;
    if (rr === 0 && cc === 0) return rg;
    if (rr === 0) return new Rng(rg.rows.map((row) => [row[cc - 1]]));
    if (cc === 0) return new Rng([rg.rows[rr - 1]]);
    return rg.rows[rr - 1][cc - 1];
  },
  MATCH: (a) => {
    const [k, rg, t] = a; const key = k instanceof Rng ? k.rows[0][0] : k; if (isErr(key)) return key; if (!(rg instanceof Rng)) return isErr(rg) ? rg : E.na;
    const v = rg.flat(), type = t === undefined ? 1 : num(cell0(t)); if (isErr(type)) return type;
    if (type === 0) { const ok = typeof key === "string" && /[*?]/.test(key) ? criterion(key) : (x) => cmp(x, key) === 0; const i = v.findIndex((x) => x != null && !isErr(x) && ok(x)); return i < 0 ? E.na : i + 1; }
    let hit = -1;
    for (let i = 0; i < v.length; i++) {
      const x = v[i]; if (x == null || isErr(x) || typeof x !== typeof key) continue; const d = cmp(x, key);
      if (type > 0) { if (d <= 0) hit = i; else break; } // croissant : dernière valeur ≤ clé
      else if (d >= 0) { if (hit < 0 || cmp(x, v[hit]) < 0) hit = i; } // décroissant : plus petite valeur ≥ clé (la première à égalité)
    }
    return hit < 0 ? E.na : hit + 1;
  },
  ROW: (a, ctx) => (a[0] instanceof Rng ? a[0].meta?.r + 1 : ctx.r + 1), COLUMN: (a, ctx) => (a[0] instanceof Rng ? a[0].meta?.c + 1 : ctx.c + 1),
  ISERROR: null, IFERROR: null, IF: null, UNIQUE: (a) => { const seen = new Set(), out = []; for (const v of a[0].flat()) { const k = typeof v + String(v); if (!seen.has(k)) { seen.add(k); out.push([v]); } } return new Rng(out); },
  SORT: (a) => {
    const r = a[0]; if (isErr(r)) return r; if (!(r instanceof Rng)) return r;
    const byCol = a[3] !== undefined && truthy(cell0(a[3])) === true, k = a[1] === undefined ? 1 : num(cell0(a[1])), dir = a[2] !== undefined && num(cell0(a[2])) === -1 ? -1 : 1;
    if (isErr(k)) return k; const rows = byCol ? r.rows[0].map((_, c) => r.rows.map((row) => row[c])) : r.rows;
    if (k < 1 || k > (rows[0]?.length || 0)) return E.val;
    const sorted = [...rows].sort((x, y) => cmp(x[k - 1], y[k - 1]) * dir);
    return new Rng(byCol ? sorted[0].map((_, c) => sorted.map((row) => row[c])) : sorted);
  },
  SORTBY: (a) => { const r = a[0]; if (!(r instanceof Rng)) return r; const keys = []; for (let i = 1; i < a.length; i += 2) { if (!(a[i] instanceof Rng) || a[i].h !== r.h) return E.val; keys.push([a[i].flat(), a[i + 1] === undefined || num(cell0(a[i + 1])) !== -1 ? 1 : -1]); }
    return new Rng(r.rows.map((row, i) => ({ row, i })).sort((x, y) => { for (const [v, d] of keys) { const c = cmp(v[x.i], v[y.i]) * d; if (c) return c; } return 0; }).map((o) => o.row)); },
};
{ // fonctions ajoutées (fn_extra.js) : seules les clés absentes sont ajoutées
  const X = buildExtra({ E, Rng, isErr, num, str, truthy, numbers, flatVals, criterion, scalar, toSerial, fromSerial, cmp, FN });
  for (const k of Object.keys(X)) if (!FN[k]) FN[k] = X[k];
  Object.assign(FR, EXTRA_FR);
}
// ---------- fonctions supplémentaires (statistiques, dates, logique, texte, finance, tableaux dynamiques) ----------
class Lam { constructor(params, body, ctx) { this.params = params; this.body = body; this.ctx = ctx; } }
const CALC = new XErr("#CALC!");
const cell0 = (a) => (a instanceof Rng ? a.rows[0]?.[0] : a);
const nums1 = (a) => { const n = numbers([a]); return n; };
const sortedNums = (a) => { const n = nums1(a); return isErr(n) ? n : [...n].sort((x, y) => x - y); };
const mean = (n) => n.reduce((a, b) => a + b, 0) / n.length;
const sumsq = (n, m) => n.reduce((a, b) => a + (b - m) ** 2, 0);
const percentile = (s, k) => { if (!s.length || k < 0 || k > 1) return E.num; const p = k * (s.length - 1), lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
const pairs = (a, b) => { // couples numériques alignés de deux plages
  if (!(a instanceof Rng) || !(b instanceof Rng)) return E.val; const x = a.flat(), y = b.flat(); if (x.length !== y.length) return E.na;
  const out = []; for (let i = 0; i < x.length; i++) if (typeof x[i] === "number" && typeof y[i] === "number") out.push([x[i], y[i]]); return out;
};
const regress = (ys, xs) => { const p = pairs(ys, xs); if (isErr(p)) return p; if (p.length < 2) return E.div; const my = mean(p.map((q) => q[0])), mx = mean(p.map((q) => q[1]));
  let sxy = 0, sxx = 0, syy = 0; for (const [y, x] of p) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; } if (sxx === 0) return E.div; return { slope: sxy / sxx, icpt: my - (sxy / sxx) * mx, sxy, sxx, syy }; };
const ifsRows = (a, from) => { const tests = []; for (let i = from; i + 1 < a.length; i += 2) { if (!(a[i] instanceof Rng)) return null; tests.push([a[i].flat(), criterion(cell0(a[i + 1]))]); } return tests; };
const matchRows = (tests, n) => { const idx = []; for (let i = 0; i < n; i++) if (tests.every(([v, ok]) => ok(v[i]))) idx.push(i); return idx; };
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const dayOfYear = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / DAY) + 1;
const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7); };
const serialOf = (d) => Math.floor(toSerial(d));
const holidaysOf = (h) => new Set(h === undefined ? [] : flatVals([h]).filter((v) => typeof v === "number").map(Math.floor));
const isWork = (n, hol) => { const w = fromSerial(n).getDay(); return w !== 0 && w !== 6 && !hol.has(n); };
const withDate = (f) => scalar((x, ...r) => { const d = dateParts(x); return isErr(d) ? d : f(d, ...r); });
const fact = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const npv = (rate, vals) => vals.reduce((a, v, i) => a + v / (1 + rate) ** (i + 1), 0);
const lazyIdx = (a) => a; // les arguments sont déjà évalués : IFS / SWITCH / CHOOSE ne renvoient que la branche choisie
const SUBTOTAL_FN = { 1: "AVERAGE", 2: "COUNT", 3: "COUNTA", 4: "MAX", 5: "MIN", 6: "PRODUCT", 7: "STDEV", 8: "STDEVP", 9: "SUM", 10: "VAR", 11: "VARP" };

Object.assign(FN, {
  // maths
  ACOS: math1(Math.acos), ASIN: math1(Math.asin), ATAN: math1(Math.atan), COSH: math1(Math.cosh), SINH: math1(Math.sinh), TANH: math1(Math.tanh),
  ATAN2: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : Math.atan2(b, a); }),
  DEGREES: math1((x) => (x * 180) / Math.PI), RADIANS: math1((x) => (x * Math.PI) / 180),
  TRUNC: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "down"); }),
  EVEN: math1((x) => Math.sign(x) * 2 * Math.ceil(Math.abs(x) / 2)), ODD: math1((x) => (x === 0 ? 1 : Math.sign(x) * (2 * Math.ceil((Math.abs(x) - 1) / 2) + 1))),
  FACT: math1((x) => (x < 0 || x > 170 ? NaN : fact(Math.floor(x)))),
  GCD: withNums((n) => n.reduce((a, b) => gcd(Math.floor(a), Math.floor(b)))), LCM: withNums((n) => n.reduce((a, b) => (a && b ? (Math.floor(a) * Math.floor(b)) / gcd(Math.floor(a), Math.floor(b)) : 0))),
  SUMSQ: withNums((n) => n.reduce((a, b) => a + b * b, 0)),
  QUOTIENT: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : b === 0 ? E.div : Math.trunc(a / b); }),
  MROUND: scalar((x, m) => { const a = num(x), b = num(m); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : a * b < 0 ? E.num : Math.round(a / b) * b; }),
  // statistiques
  "STDEV.S": FN.STDEV, "STDEV.P": withNums((n) => (n.length ? Math.sqrt(sumsq(n, mean(n)) / n.length) : E.div)), STDEVP: withNums((n) => (n.length ? Math.sqrt(sumsq(n, mean(n)) / n.length) : E.div)),
  "VAR.S": FN.VAR, "VAR.P": withNums((n) => (n.length ? sumsq(n, mean(n)) / n.length : E.div)), VARP: withNums((n) => (n.length ? sumsq(n, mean(n)) / n.length : E.div)),
  GEOMEAN: withNums((n) => (n.length && n.every((x) => x > 0) ? Math.exp(mean(n.map(Math.log))) : E.num)),
  MODE: (a) => { const n = numbers(a); if (isErr(n)) return n; const c = new Map(); let best = null, bc = 1; for (const v of n) { const k = (c.get(v) || 0) + 1; c.set(v, k); if (k > bc) { bc = k; best = v; } } return best ?? E.na; },
  PERCENTILE: (a) => { const s = sortedNums(a[0]); const k = num(cell0(a[1])); return isErr(s) ? s : isErr(k) ? k : percentile(s, k); },
  QUARTILE: (a) => { const s = sortedNums(a[0]); const q = num(cell0(a[1])); return isErr(s) ? s : isErr(q) ? q : q < 0 || q > 4 ? E.num : percentile(s, q / 4); },
  RANK: (a) => { const x = num(cell0(a[0])), n = nums1(a[1]); if (isErr(x)) return x; if (isErr(n)) return n; const asc = a[2] !== undefined && num(cell0(a[2])) !== 0; if (!n.includes(x)) return E.na; return 1 + n.filter((v) => (asc ? v < x : v > x)).length; },
  CORREL: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.sxx * r.syy === 0 ? E.div : r.sxy / Math.sqrt(r.sxx * r.syy); },
  SLOPE: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.slope; },
  INTERCEPT: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.icpt; },
  RSQ: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.sxx * r.syy === 0 ? E.div : r.sxy ** 2 / (r.sxx * r.syy); },
  "RANK.EQ": (a) => FN.RANK(a),
  "RANK.AVG": (a) => { const x = num(cell0(a[0])), n = nums1(a[1]); if (isErr(x)) return x; if (isErr(n)) return n; const asc = a[2] !== undefined && num(cell0(a[2])) !== 0; if (!n.includes(x)) return E.na; const lt = n.filter((v) => (asc ? v < x : v > x)).length, eq = n.filter((v) => v === x).length; return lt + (eq + 1) / 2; },
  ADDRESS: (a) => { const r = num(cell0(a[0])), c = num(cell0(a[1])), t = a[2] === undefined ? 1 : num(cell0(a[2])); if (isErr(r) || isErr(c) || isErr(t)) return E.val; if (r < 1 || c < 1) return E.val; const ar = t === 1 || t === 2, ac = t === 1 || t === 3; const sh = a[4] === undefined ? "" : quoteSheet(str(cell0(a[4]))) + "!"; return sh + (ac ? "$" : "") + colName(c - 1) + (ar ? "$" : "") + r; },
  FORECAST: (a) => { const x = num(cell0(a[0])); const r = regress(a[1], a[2]); return isErr(x) ? x : isErr(r) ? r : r.icpt + r.slope * x; },
  MAXIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? Math.max(...v) : 0; },
  MINIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? Math.min(...v) : 0; },
  AVERAGEIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? mean(v) : E.div; },
  SUBTOTAL: (a) => { const c = num(cell0(a[0])); if (isErr(c)) return c; const f = FN[SUBTOTAL_FN[c > 100 ? c - 100 : c]]; return f ? f(a.slice(1)) : E.val; },
  // logique
  IFS: (a) => { for (let i = 0; i + 1 < a.length; i += 2) { const t = truthy(cell0(a[i])); if (isErr(t)) return t; if (t) return cell0(a[i + 1]); } return E.na; },
  SWITCH: (a) => { const k = cell0(a[0]); if (isErr(k)) return k; let i = 1; for (; i + 1 < a.length; i += 2) if (cmp(cell0(a[i]), k) === 0) return cell0(a[i + 1]); return i < a.length ? cell0(a[i]) : E.na; },
  XOR: (a) => { let n = 0; for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (t) n++; } return n % 2 === 1; },
  IFNA: (a) => (cell0(a[0]) === E.na || (isErr(cell0(a[0])) && cell0(a[0]).code === "#N/A") ? cell0(a[1]) : cell0(a[0])),
  ISNA: (a) => isErr(cell0(a[0])) && cell0(a[0]).code === "#N/A", ISERR: (a) => isErr(cell0(a[0])) && cell0(a[0]).code !== "#N/A", ISLOGICAL: scalar((x) => typeof x === "boolean"), ISNONTEXT: scalar((x) => typeof x !== "string" || x === ""),
  ISEVEN: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 0; }), ISODD: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 1; }),
  NA: () => E.na,
  CHOOSE: (a) => { const i = num(cell0(a[0])); if (isErr(i)) return i; return i >= 1 && i < a.length ? lazyIdx(a[Math.floor(i)]) : E.val; },
  // texte
  EXACT: scalar((x, y) => str(x) === str(y)), CHAR: scalar((x) => { const n = num(x); return isErr(n) ? n : n < 1 || n > 255 ? E.val : String.fromCharCode(n); }),
  UNICHAR: scalar((x) => { const n = num(x); return isErr(n) ? n : n < 1 ? E.val : String.fromCodePoint(n); }), CODE: scalar((x) => (str(x) ? str(x).charCodeAt(0) : E.val)),
  CLEAN: scalar((x) => str(x).replace(/[\u0000-\u001f]/g, "")), T: scalar((x) => (typeof x === "string" ? x : "")), N: scalar((x) => (typeof x === "number" ? x : typeof x === "boolean" ? +x : 0)),
  REPLACE: scalar((x, s, n, y) => { const a = num(s), b = num(n); if (isErr(a)) return a; if (isErr(b)) return b; const t = str(x); return t.slice(0, a - 1) + str(y) + t.slice(a - 1 + b); }),
  NUMBERVALUE: scalar((x) => { const n = parseNumberText(str(x)); return n == null ? E.val : n; }),
  // dates et heures
  WEEKDAY: withDate((d, t) => { const type = t === undefined ? 1 : num(t); const w = d.getDay(); if (isErr(type)) return type; if (type === 1) return w + 1; if (type === 2) return ((w + 6) % 7) + 1; if (type === 3) return (w + 6) % 7; if (type >= 11 && type <= 17) return ((w - ((type - 10) % 7) + 7) % 7) + 1; return E.num; }),
  WEEKNUM: withDate((d, t) => { const type = t === undefined ? 1 : num(t); if (isErr(type)) return type; if (type === 21) return isoWeek(d); const start = type === 1 ? 0 : type === 2 ? 1 : type >= 11 && type <= 17 ? (type - 10) % 7 : -1; if (start < 0) return E.num; const off = (new Date(d.getFullYear(), 0, 1).getDay() - start + 7) % 7; return Math.floor((dayOfYear(d) - 1 + off) / 7) + 1; }),
  ISOWEEKNUM: withDate((d) => isoWeek(d)),
  HOUR: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.round((n % 1 + 1) % 1 * 86400) / 3600) % 24; }),
  MINUTE: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.round((n % 1 + 1) % 1 * 86400) / 60) % 60; }),
  SECOND: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.round((n % 1 + 1) % 1 * 86400) % 60; }),
  TIME: scalar((h, m, s) => { const a = num(h), b = num(m), c = num(s); return isErr(a) ? a : isErr(b) ? b : isErr(c) ? c : ((a * 3600 + b * 60 + c) / 86400) % 1; }),
  DATEVALUE: scalar((x) => parseDateText(str(x)) ?? E.val),
  EDATE: withDate((d, m) => { const k = num(m); if (isErr(k)) return k; const t = new Date(d.getFullYear(), d.getMonth() + k, 1); t.setDate(Math.min(d.getDate(), daysIn(t.getFullYear(), t.getMonth()))); return serialOf(t); }),
  EOMONTH: withDate((d, m) => { const k = num(m); if (isErr(k)) return k; return serialOf(new Date(d.getFullYear(), d.getMonth() + k + 1, 0)); }),
  DAYS: scalar((e, s) => { const a = num(e), b = num(s); return isErr(a) ? a : isErr(b) ? b : Math.floor(a) - Math.floor(b); }),
  DATEDIF: scalar((x, y, u) => {
    const a = dateParts(x), b = dateParts(y); if (isErr(a)) return a; if (isErr(b)) return b; if (a > b) return E.num;
    let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) months--;
    switch (str(u).toUpperCase()) {
      case "Y": return Math.floor(months / 12); case "M": return months; case "D": return Math.floor(toSerial(b)) - Math.floor(toSerial(a));
      case "YM": return months % 12;
      case "MD": { const base = new Date(b.getFullYear(), b.getMonth() - (b.getDate() < a.getDate() ? 1 : 0), a.getDate()); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - base) / DAY); }
      case "YD": { let t = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (t > b) t = new Date(b.getFullYear() - 1, a.getMonth(), a.getDate()); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - t) / DAY); }
      default: return E.num;
    }
  }),
  NETWORKDAYS: (a) => { const s = Math.floor(num(cell0(a[0]))), e = Math.floor(num(cell0(a[1]))); if (Number.isNaN(s) || Number.isNaN(e)) return E.val; const hol = holidaysOf(a[2]); let n = 0; for (let d = Math.min(s, e); d <= Math.max(s, e); d++) if (isWork(d, hol)) n++; return s <= e ? n : -n; },
  WORKDAY: (a) => { let d = Math.floor(num(cell0(a[0]))), k = num(cell0(a[1])); if (isErr(k) || Number.isNaN(d)) return E.val; const hol = holidaysOf(a[2]), step = k < 0 ? -1 : 1; k = Math.abs(k); while (k > 0) { d += step; if (isWork(d, hol)) k--; } return d; },
  // recherche et tableaux dynamiques
  ROWS: (a) => (a[0] instanceof Rng ? a[0].h : 1), COLUMNS: (a) => (a[0] instanceof Rng ? a[0].w : 1),
  TRANSPOSE: (a) => { const r = a[0] instanceof Rng ? a[0] : new Rng([[a[0]]]); return new Rng(Array.from({ length: r.w }, (_, c) => r.rows.map((row) => row[c]))); },
  SEQUENCE: (a) => { const h = num(cell0(a[0]) ?? 1), w = num(cell0(a[1]) ?? 1), s = num(cell0(a[2]) ?? 1), st = num(cell0(a[3]) ?? 1); for (const x of [h, w, s, st]) if (isErr(x)) return x; if (h < 1 || w < 1 || h * w > 100000) return E.val; return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => s + (r * w + c) * st))); },
  FILTER: (a) => {
    const arr = a[0]; const inc = a[1]; if (!(arr instanceof Rng) || !(inc instanceof Rng)) return E.val;
    const flags = inc.flat().map((v) => { const t = truthy(v); return isErr(t) ? false : t; });
    let rows;
    if (inc.w === 1 && inc.h === arr.h) rows = arr.rows.filter((_, i) => flags[i]);
    else if (inc.h === 1 && inc.w === arr.w) { const keep = flags.map((f, i) => (f ? i : -1)).filter((i) => i >= 0); rows = keep.length ? arr.rows.map((r) => keep.map((i) => r[i])) : []; }
    else return E.val;
    return rows.length && rows[0].length ? new Rng(rows) : a[2] !== undefined ? cell0(a[2]) : CALC;
  },
  // finance
  PMT: (a) => { const [r, n, pv] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], fv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, pv, fv, t]) if (isErr(x)) return x; if (n === 0) return E.num; return r === 0 ? -(pv + fv) / n : -(r * (pv * (1 + r) ** n + fv)) / ((1 + r * t) * ((1 + r) ** n - 1)); },
  FV: (a) => { const [r, n, p] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], pv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, p, pv, t]) if (isErr(x)) return x; return r === 0 ? -(pv + p * n) : -(pv * (1 + r) ** n + (p * (1 + r * t) * ((1 + r) ** n - 1)) / r); },
  PV: (a) => { const [r, n, p] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], fv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, p, fv, t]) if (isErr(x)) return x; return r === 0 ? -(fv + p * n) : -(fv + (p * (1 + r * t) * ((1 + r) ** n - 1)) / r) / (1 + r) ** n; },
  NPV: (a) => { const r = num(cell0(a[0])); const v = numbers(a.slice(1)); return isErr(r) ? r : isErr(v) ? v : npv(r, v); },
  IRR: (a) => { const v = nums1(a[0]); if (isErr(v)) return v; if (!v.some((x) => x > 0) || !v.some((x) => x < 0)) return E.num; const f = (r) => v.reduce((s, x, i) => s + x / (1 + r) ** i, 0); let lo = -0.99, hi = 10; if (f(lo) * f(hi) > 0) return E.num; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; },
});

function binop(op, a, b) {
  if (isErr(a)) return a; if (isErr(b)) return b;
  switch (op) {
    case "&": return str(a) + str(b);
    case "=": return cmp(a, b) === 0; case "<>": return cmp(a, b) !== 0; case "<": return cmp(a, b) < 0; case ">": return cmp(a, b) > 0; case "<=": return cmp(a, b) <= 0; case ">=": return cmp(a, b) >= 0;
    default: {
      const x = num(a), y = num(b); if (isErr(x)) return x; if (isErr(y)) return y;
      if (op === "+") return x + y; if (op === "-") return x - y; if (op === "*") return x * y;
      if (op === "/") return y === 0 ? E.div : x / y;
      const r = x ** y; return Number.isFinite(r) ? r : E.num;
    }
  }
}

for (const k of ["XLOOKUP", "VLOOKUP", "HLOOKUP", "MATCH"]) { // recherche d'une matrice de valeurs : résultat terme à terme
  const f = FN[k];
  FN[k] = (a, ctx) => { const key = a[0]; if (!isMulti(key)) return f(a, ctx); return new Rng(key.rows.map((row) => row.map((v) => f([v, ...a.slice(1)], ctx)))); };
}
export const FUNCTIONS = Object.keys(FN).filter((k) => FN[k] || ["ISERROR", "IFERROR", "IF"].includes(k)).concat(["LET", "LAMBDA", "MAP", "REDUCE", "SCAN", "BYROW", "BYCOL", "MAKEARRAY", "OFFSET", "INDIRECT", "ANCHORARRAY"]).sort();

// ---------- évaluateur ----------
// wb = { sheets: [{name, cells: {A1: {v, s}}}] } ; renvoie { value(si, r, c), range(...) } avec mémo et détection de cycle.
export function makeEvaluator(wb) {
  const memo = new Map(), stack = new Set(), compiled = new Map();
  const byName = (n) => wb.sheets.findIndex((s) => s.name.toLowerCase() === String(n).toLowerCase());
  const cellRaw = (si, r, c) => wb.sheets[si]?.cells[addr(r, c)]?.v;
  function compile(raw) {
    let x = compiled.get(raw);
    if (!x) { try { x = { ast: parse(raw.slice(1).replace(/(?:_xl(?:fn|ws|pm)\.)+/g, "")) }; } catch { x = { err: E.name }; } compiled.set(raw, x); }
    return x;
  }
  const DYN = /(?:FILTER|SEQUENCE|SORT|UNIQUE|TRANSPOSE|MAP|LET|TEXTSPLIT|REDUCE|SCAN|BYROW|BYCOL|MAKEARRAY|TAKE|DROP|VSTACK|HSTACK|CHOOSECOLS|CHOOSEROWS|TOCOL|TOROW|WRAPROWS|WRAPCOLS|EXPAND|RANDARRAY|FREQUENCY|MODE\.MULT|LINEST|LOGEST|TREND|GROWTH|MMULT|MINVERSE|MUNIT|REGEXEXTRACT|SORTBY|XLOOKUP)\s*\(/i;
  const fullMemo = new Map(); let boxes = []; let boxesReady = false, building = false, oldBoxes = null;
  // Évalue une cellule-formule ; le résultat peut être une matrice (déversement).
  function full(si, r, c) {
    const key = si * 1e8 + r * 1e4 + c; if (fullMemo.has(key)) return fullMemo.get(key);
    const raw = cellRaw(si, r, c);
    if (!(typeof raw === "string" && raw[0] === "=" && raw.length > 1)) return undefined;
    if (stack.has(key)) return E.circ;
    stack.add(key);
    let out; try { const x = compile(raw); out = x.err || evalNode(x.ast, { si, r, c }); } catch { out = E.val; }
    stack.delete(key);
    fullMemo.set(key, out);
    if (isMulti(out)) boxes.push({ si, r, c, rng: out });
    return out;
  }
  // Index des zones déversées : toutes les formules « dynamiques » sont évaluées une fois.
  function ensureBoxes() {
    if (boxesReady || building) return; building = true;
    const sig = () => boxes.map(b => `${b.si}:${b.r}:${b.c}:${b.rng.h}x${b.rng.w}`).join("|");
    let prev = null;
    // Plusieurs passes : une zone peut dépendre d'une autre déversée plus loin dans le classeur.
    for (let pass = 0; pass < 5; pass++) {
      const old = boxes; boxes = []; fullMemo.clear(); memo.clear(); oldBoxes = old;
      wb.sheets.forEach((sh, si) => { for (const [k, cell] of Object.entries(sh.cells)) { const v = cell.v; if (typeof v === "string" && v[0] === "=" && DYN.test(v)) { const p = parseAddr(k); if (p) full(si, p.r, p.c); } } });
      const s2 = sig(); if (s2 === prev && pass > 0) break; prev = s2;
    }
    oldBoxes = null; fullMemo.clear(); memo.clear();
    building = false; boxesReady = true;
  }
  const spillAt = (si, r, c) => { ensureBoxes(); for (const b of (building && oldBoxes ? oldBoxes : boxes)) if (b.si === si && r >= b.r && c >= b.c && r < b.r + b.rng.h && c < b.c + b.rng.w && !(r === b.r && c === b.c)) return b.rng.rows[r - b.r][c - b.c]; return undefined; };
  function value(si, r, c) {
    const key = si * 1e8 + r * 1e4 + c; if (memo.has(key)) return memo.get(key);
    const raw = cellRaw(si, r, c);
    let out;
    if (typeof raw === "string" && raw[0] === "=" && raw.length > 1) { const f = full(si, r, c); out = f instanceof Rng ? (f.rows[0]?.[0] ?? null) : f; if (out === undefined || out === null) out = 0; }
    else if (raw === undefined || raw === null || raw === "") { const sp = spillAt(si, r, c); if (building) return sp === undefined ? null : sp; out = sp === undefined ? null : sp; } // pas de mémo pendant l'indexation des zones déversées
    else out = typeof raw === "number" || typeof raw === "boolean" ? raw : parseLiteral(raw);
    memo.set(key, out); return out;
  }
  const hasSpill = (si, r, c) => { const raw = cellRaw(si, r, c); return (raw === undefined || raw === "") && spillAt(si, r, c) !== undefined; };
  // Table Excel : plage de données (ou en-tête) d'une colonne, ou de toute la table.
  function tableRange(name, spec, ctx) {
    const t = (wb.tables || []).find((x) => x.name.toLowerCase() === name.toLowerCase()); if (!t) return E.name;
    const si = byName(t.sheet); if (si < 0) return E.ref;
    const a = parseRef(t.ref); if (!a) return E.ref;
    const top = a.r + (t.header === 0 ? 0 : 1), bottom = (a.to?.r ?? a.r) - (t.totals || 0), left = a.c, cols = t.cols || [];
    const parts = []; const re = /\[([^\]]*)\]|([^,\[\]]+)/g; let m; while ((m = re.exec(spec))) parts.push((m[1] ?? m[2]).trim());
    let rows = [top, bottom], colName_ = null, thisRow = false;
    for (const q of parts) {
      if (!q) continue; const lq = q.toLowerCase();
      if (lq === "#headers") rows = [a.r, a.r]; else if (lq === "#all") rows = [a.r, a.to?.r ?? a.r]; else if (lq === "#data") rows = [top, bottom];
      else if (lq === "#totals") rows = [bottom + 1, a.to?.r ?? a.r]; else if (lq === "#this row" || q[0] === "@") { thisRow = true; if (q.length > 1 && q[0] === "@") colName_ = q.slice(1).replace(/^\[|\]$/g, ""); }
      else colName_ = q;
    }
    if (thisRow) rows = [ctx.r, ctx.r];
    let c1 = left, c2 = a.to?.c ?? left;
    if (colName_ != null) { const k = cols.findIndex((x) => x.toLowerCase() === colName_.toLowerCase()); if (k < 0) return E.ref; c1 = c2 = left + k; }
    if (rows[1] < rows[0]) return new Rng([]);
    return rangeOf(si, rows[0], c1, rows[1], c2);
  }
  const scalarOf = (v) => (v instanceof Rng ? (v.rows[0]?.[0] ?? null) : v);
  function rangeOf(si, r1, c1, r2, c2) {
    const [ra, rb] = r1 <= r2 ? [r1, r2] : [r2, r1], [ca, cb] = c1 <= c2 ? [c1, c2] : [c2, c1];
    if ((rb - ra + 1) * (cb - ca + 1) > 500000) return E.val;
    const rows = []; for (let r = ra; r <= rb; r++) { const row = []; for (let c = ca; c <= cb; c++) row.push(value(si, r, c)); rows.push(row); }
    const g = new Rng(rows); g.meta = { r: ra, c: ca }; return g;
  }
  const usedRows = (si) => { let m = 0; for (const k of Object.keys(wb.sheets[si].cells)) { const p = parseAddr(k); if (p && p.r + 1 > m) m = p.r + 1; } return m || 1; };
  function sheetIdx(name, own) { if (name == null) return own; const i = byName(name); return i; }
  function evalNode(n, ctx) {
    switch (n.t) {
      case "num": case "str": case "bool": return n.v;
      case "empty": return null;
      case "name": {
        const lk = String(n.v).toLowerCase();
        if (ctx.vars && lk in ctx.vars) return ctx.vars[lk];
        const loc = (wb.localNames || []).find(x => x.sheet === ctx.si && x.name.toLowerCase() === lk);
        const tgt = loc ? [loc.name, loc.ref] : wb.names && Object.entries(wb.names).find(([k]) => k.toLowerCase() === lk);
        if (!tgt) return E.name;
        const txt = String(tgt[1]).replace(/^=/, ""), a = parseRef(txt);
        if (a) return evalNode({ t: "ref", ref: a }, ctx);
        const x = compile("=" + txt); return x.err || evalNode(x.ast, { ...ctx, vars: undefined }); // nom défini par une formule (table, spill…)
      }
      case "tbl": return tableRange(n.name, n.spec, ctx);
      case "ref": {
        const a = n.ref, si = sheetIdx(a.sheet, ctx.si); if (si < 0) return E.ref;
        if (a.to) return rangeOf(si, a.r, a.c, a.to.r, a.to.c);
        const g = new Rng([[value(si, a.r, a.c)]]); g.meta = { r: a.r, c: a.c }; g.single = true; return g;
      }
      case "colr": { const si = sheetIdx(n.sheet, ctx.si); if (si < 0) return E.ref; return rangeOf(si, 0, n.c1, Math.max(usedRows(si) - 1, 0), n.c2); }
      case "un": { const A = evalNode(n.a, ctx); if (isMulti(A)) return new Rng(A.rows.map((row) => row.map((x) => { const v = num(x); return isErr(v) ? v : -v; }))); const v = num(scalarOf(A)); return isErr(v) ? v : -v; }
      case "pct": { const v = num(scalarOf(evalNode(n.a, ctx))); return isErr(v) ? v : v / 100; }
      case "bin": {
        const A = evalNode(n.a, ctx), B = evalNode(n.b, ctx);
        const multi = (x) => x instanceof Rng && !x.single && x.h * x.w > 1;
        if (multi(A) || multi(B)) { // opération matricielle terme à terme
          const ra = A instanceof Rng ? A : new Rng([[A]]), rb = B instanceof Rng ? B : new Rng([[B]]);
          const h = Math.max(ra.h, rb.h), w = Math.max(ra.w, rb.w);
          const at = (g, r, c) => g.rows[g.h === 1 ? 0 : r]?.[g.w === 1 ? 0 : c];
          return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => binop(n.op, at(ra, r, c), at(rb, r, c)))));
        }
        return binop(n.op, scalarOf(A), scalarOf(B));
      }
      case "fn": {
        if (n.name === "LET") { // LET(nom1; valeur1; …; calcul)
          const vars = { ...ctx.vars }; const c2 = { ...ctx, vars };
          for (let k = 0; k + 1 < n.args.length; k += 2) { const nm = n.args[k]; if (nm.t !== "name") return E.name; vars[String(nm.v).toLowerCase()] = evalNode(n.args[k + 1], c2); }
          return n.args.length % 2 === 1 ? evalNode(n.args[n.args.length - 1], c2) : E.val;
        }
        if (n.name === "LAMBDA") { const ps = n.args.slice(0, -1).map((x) => String(x.v).toLowerCase()); return new Lam(ps, n.args[n.args.length - 1], ctx); }
        if (n.name === "MAP") {
          const lam = evalNode(n.args[n.args.length - 1], ctx); if (!(lam instanceof Lam)) return E.val;
          const arrs = n.args.slice(0, -1).map((x) => { const v = evalNode(x, ctx); return v instanceof Rng ? v : new Rng([[v]]); });
          const h = Math.max(...arrs.map((x) => x.h)), w = Math.max(...arrs.map((x) => x.w));
          return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => { const v = evalNode(lam.body, { ...lam.ctx, vars: { ...lam.ctx.vars, ...Object.fromEntries(lam.params.map((p, k) => [p, arrs[k]?.rows[arrs[k].h === 1 ? 0 : r]?.[arrs[k].w === 1 ? 0 : c]])) } }); return scalarOf(v); })));
        }
        if (["REDUCE", "SCAN", "BYROW", "BYCOL", "MAKEARRAY"].includes(n.name)) {
          const lam = evalNode(n.args[n.args.length - 1], ctx); if (!(lam instanceof Lam)) return E.val;
          const call = (...vals) => scalarOf(evalNode(lam.body, { ...lam.ctx, vars: { ...lam.ctx.vars, ...Object.fromEntries(lam.params.map((p, k) => [p, vals[k]])) } }));
          if (n.name === "MAKEARRAY") { const R = num(scalarOf(evalNode(n.args[0], ctx))), C = num(scalarOf(evalNode(n.args[1], ctx))); if (isErr(R) || isErr(C) || R < 1 || C < 1 || R * C > 1e6) return E.val; return new Rng(Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => call(r + 1, c + 1)))); }
          if (n.name === "REDUCE" || n.name === "SCAN") {
            const hasInit = n.args.length === 3; const src = evalNode(n.args[hasInit ? 1 : 0], ctx); const items = src instanceof Rng ? src.flat() : [src];
            let acc = hasInit ? scalarOf(evalNode(n.args[0], ctx)) : items[0]; const out = []; const start = hasInit ? 0 : 1;
            if (!hasInit) out.push(acc);
            for (let i = start; i < items.length; i++) { acc = call(acc, items[i]); out.push(acc); }
            if (n.name === "REDUCE") return acc;
            return new Rng(src instanceof Rng && src.h > 1 && src.w === 1 ? out.map((x) => [x]) : [out]);
          }
          const src = evalNode(n.args[0], ctx); const m = src instanceof Rng ? src : new Rng([[src]]);
          if (n.name === "BYROW") return new Rng(m.rows.map((row) => [call(new Rng([row]))]));
          return new Rng([Array.from({ length: m.w }, (_, c) => call(new Rng(m.rows.map((row) => [row[c]]))))]);
        }
        if (n.name === "OFFSET") { // OFFSET(réf; lignes; colonnes; [hauteur]; [largeur])
          const b = n.args[0]?.t === "ref" ? n.args[0].ref : null; if (!b) return E.ref; const si = sheetIdx(b.sheet, ctx.si); if (si < 0) return E.ref;
          const v = n.args.slice(1, 5).map((x) => (x && x.t !== "empty" ? num(scalarOf(evalNode(x, ctx))) : undefined)); if (v.some((x) => isErr(x))) return E.val;
          const h = v[2] ?? ((b.to?.r ?? b.r) - b.r + 1), w = v[3] ?? ((b.to?.c ?? b.c) - b.c + 1), r0 = b.r + (v[0] ?? 0), c0 = b.c + (v[1] ?? 0);
          if (r0 < 0 || c0 < 0 || h < 1 || w < 1) return E.ref;
          if (h === 1 && w === 1) { const g = new Rng([[value(si, r0, c0)]]); g.meta = { r: r0, c: c0 }; g.single = true; return g; }
          return rangeOf(si, r0, c0, r0 + h - 1, c0 + w - 1);
        }
        if (n.name === "INDIRECT") { const t = scalarOf(evalNode(n.args[0], ctx)); if (isErr(t)) return t; const a = parseRef(str(t).trim()); if (!a) return E.ref; return evalNode({ t: "ref", ref: a }, ctx); }
        if (n.name === "ANCHORARRAY") { const a = n.args[0]?.t === "ref" ? n.args[0].ref : null; if (!a) return E.ref; const si = sheetIdx(a.sheet, ctx.si); const f = si < 0 ? E.ref : full(si, a.r, a.c); return f === undefined ? E.ref : f; }
        if (n.name === "IF") {
          const cond = evalNode(n.args[0], ctx);
          if (isMulti(cond)) { const A = n.args[1] ? evalNode(n.args[1], ctx) : true, B = n.args[2] ? evalNode(n.args[2], ctx) : false; const at = (x, r, c) => (x instanceof Rng ? x.rows[x.h === 1 ? 0 : r]?.[x.w === 1 ? 0 : c] : x); return new Rng(cond.rows.map((row, r) => row.map((cv, c) => { const t = truthy(cv); return isErr(t) ? t : at(t ? A : B, r, c); }))); }
          const t = truthy(scalarOf(cond)); if (isErr(t)) return t; const br = t ? n.args[1] : n.args[2]; return br ? evalNode(br, ctx) : t;
        }
        if (n.name === "IFERROR") { const v = evalNode(n.args[0], ctx); if (isMulti(v)) { const alt = evalNode(n.args[1], ctx); return new Rng(v.rows.map((row, r) => row.map((x, c) => (isErr(x) ? (alt instanceof Rng ? alt.rows[alt.h === 1 ? 0 : r]?.[alt.w === 1 ? 0 : c] : alt) : x)))); } const sv = scalarOf(v); return isErr(sv) ? evalNode(n.args[1], ctx) : sv; }
        if (n.name === "ISERROR") return isErr(scalarOf(evalNode(n.args[0], ctx)));
        const f = FN[n.name]; if (!f) return E.name;
        const args = n.args.map((a) => { const v = evalNode(a, ctx); return v instanceof Rng && v.single && n.name !== "ROW" && n.name !== "COLUMN" ? scalarOf(v) : v; });
        return f(args, ctx);
      }
      default: return E.val;
    }
  }
  // Évalue une formule « =… » écrite pour la cellule (si, r, c) sans la stocker : mises en forme conditionnelles.
  function evalExpr(si, formula, r, c) {
    const x = compile(formula[0] === "=" ? formula : "=" + formula); if (x.err) return x.err;
    try { return scalarOf(evalNode(x.ast, { si, r, c })); } catch { return E.val; }
  }
  return { value, rangeOf, sheetIdx: byName, evalExpr, hasSpill };
}

// ---------- formats d'affichage ----------
export const NUMBER_FORMATS = [
  ["g", "Standard"], ["n0", "Nombre 0"], ["n2", "Nombre 0,00"], ["th", "Séparateur 1 234,56"], ["p0", "Pourcentage 0 %"], ["p2", "Pourcentage 0,00 %"],
  ["eur", "Euro (€)"], ["usd", "Dollar ($)"], ["d", "Date jj/mm/aaaa"], ["dt", "Date et heure"], ["sci", "Scientifique"], ["txt", "Texte"],
];
export function display(v, style, locale = "fr") {
  if (isErr(v)) return v.code;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  const nf = style?.nf || "g";
  if (typeof v === "string") return v;
  switch (nf) {
    case "n0": return formatNumberPattern(v, "0", locale);
    case "n2": return formatNumberPattern(v, "0.00", locale);
    case "th": return formatNumberPattern(v, "#,##0.00", locale);
    case "p0": return formatNumberPattern(v, "0%", locale);
    case "p2": return formatNumberPattern(v, "0.00%", locale);
    case "eur": return v.toLocaleString(locale, { style: "currency", currency: "EUR" });
    case "usd": return v.toLocaleString(locale, { style: "currency", currency: "USD" });
    case "d": return fromSerial(v).toLocaleDateString(locale);
    case "dt": return fromSerial(v).toLocaleString(locale);
    case "sci": return v.toExponential(2);
    case "txt": return String(v);
    default: return Number.isInteger(v) ? String(v) : String(+v.toPrecision(12)).replace(".", String(locale).startsWith("fr") ? "," : ".");
  }
}

// ---------- tri, CSV ----------
export function parseCsv(text) {
  const s = text.replace(/^\uFEFF/, "");
  const first = s.split(/\r?\n/, 1)[0] || "";
  const cnt = (ch) => (first.match(new RegExp(ch === "\t" ? "\t" : "\\" + ch, "g")) || []).length;
  const delim = ["\t", ";", ","].sort((a, b) => cnt(b) - cnt(a))[0];
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && cur === "") q = true;
    else if (ch === delim) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
export function toCsv(rows, delim = ";") {
  return rows.map((r) => r.map((v) => { const s = v == null ? "" : String(v); return /["\n\r]/.test(s) || s.includes(delim) ? `"${s.replace(/"/g, '""')}"` : s; }).join(delim)).join("\r\n");
}

export const emptySheet = (name) => ({ name, cells: {}, colW: {}, freeze: 0, charts: [] });
export const emptyWorkbook = () => ({ version: 1, active: 0, sheets: [emptySheet("Feuille 1")] });
// Dimensions utiles (dernière ligne/colonne non vide).
export function usedBounds(sheet) {
  let R = 0, C = 0;
  for (const [k, cell] of Object.entries(sheet.cells)) { if (cell.v === "" || cell.v == null) continue; const p = parseAddr(k); if (p) { R = Math.max(R, p.r + 1); C = Math.max(C, p.c + 1); } }
  return { rows: R, cols: C };
}
// Zone contiguë autour d'une cellule (comme Ctrl+*).
export function currentRegion(sheet, r, c) {
  const has = (rr, cc) => rr >= 0 && cc >= 0 && !!sheet.cells[addr(rr, cc)]?.v;
  let r1 = r, r2 = r, c1 = c, c2 = c, ch = true;
  while (ch) {
    ch = false;
    for (let cc = c1; cc <= c2; cc++) { if (has(r1 - 1, cc) || has(r1 - 1, cc - 1) || has(r1 - 1, cc + 1)) { r1--; ch = true; break; } }
    for (let cc = c1; cc <= c2; cc++) { if (has(r2 + 1, cc) || has(r2 + 1, cc - 1) || has(r2 + 1, cc + 1)) { r2++; ch = true; break; } }
    for (let rr = r1; rr <= r2; rr++) { if (has(rr, c1 - 1) || has(r1, c1 - 1)) { c1--; ch = true; break; } }
    for (let rr = r1; rr <= r2; rr++) { if (has(rr, c2 + 1)) { c2++; ch = true; break; } }
    if (r2 - r1 > 5000 || c2 - c1 > 200) break;
  }
  return { r1, c1, r2, c2 };
}

// Formule au format Excel (noms de fonctions anglais, séparateur « , ») pour l'export.
export function toExcelFormula(f) {
  let toks; try { toks = tokenize(f.slice(1)); } catch { return f.slice(1); }
  let out = "", last = 0; const src = f.slice(1);
  for (const t of toks) {
    out += src.slice(last, t.pos); last = t.pos + t.text.length;
    if (t.type === "fn") { const u = t.text.toUpperCase(); out += FR[u] || u; } else if (t.type === "op" && t.text === ";") out += ","; else out += t.text;
  }
  return out + src.slice(last);
}
