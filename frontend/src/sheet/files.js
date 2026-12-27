// Import / export de classeurs : XLSX (Excel), ODS (LibreOffice), CSV/TSV, JSON. fflate (déjà livré) pour le zip.
import { unzipSync as rawUnzip, zipSync, strToU8, strFromU8 } from "fflate";
import { addr, colName, colIndex, parseAddr, makeEvaluator, parseCsv, toCsv, toExcelFormula, shiftFormula, emptySheet, isErr, parseDateText, toSerial, usedBounds } from "./engine.js";

import { LIMITS } from "./memory.js";
import { parseXls } from "./xls.js";

// Décompression bornée : une archive piégée (quelques Ko qui s'étendent en Go) ferait planter la fenêtre.
function unzipSync(bytes) {
  let total = 0;
  return rawUnzip(bytes, { filter: (f) => { total += f.originalSize; if (total > LIMITS.unzipBytes) throw new Error("fichier trop volumineux une fois décompressé"); return true; } });
}
const LIMIT_ROWS = 20000, LIMIT_COLS = 200;
const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const kids = (n, name) => [...n.getElementsByTagNameNS("*", name)];
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const text = (b) => strFromU8(b);

// ---------- formats ----------
const BUILTIN_NF = { 1: "n0", 2: "n2", 3: "th", 4: "th", 9: "p0", 10: "p2", 14: "d", 15: "d", 16: "d", 17: "d", 22: "dt", 37: "th", 38: "th", 39: "th", 40: "th", 11: "sci", 12: "g", 49: "txt" };
function nfFromCode(code) {
  const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  if (/[dy]/i.test(c) && !/0/.test(c.replace(/[hms:\s]/gi, "")) ) return /h|s/i.test(c) && /d|y/i.test(c) ? "dt" : "d";
  if (/%/.test(c)) return /0\.0/.test(c) ? "p2" : "p0";
  if (/€/.test(code)) return "eur";
  if (/\$/.test(code)) return "usd";
  if (/E[+-]/i.test(c)) return "sci";
  if (/#,##0\.0|#\s##0,0/.test(c)) return "th";
  if (/0\.0/.test(c)) return "n2";
  if (/^0$/.test(c)) return "n0";
  return "g";
}
const NF_CODE = { g: null, n0: "0", n2: "0.00", th: "#,##0.00", p0: "0%", p2: "0.00%", eur: '#,##0.00 "€"', usd: '"$"#,##0.00', d: "dd/mm/yyyy", dt: "dd/mm/yyyy hh:mm", sci: "0.00E+00", txt: "@" };

// ---------- XLSX : import ----------
// ---- couleurs : rgb, thème (+ teinte), indexées ----
const THEME_ORDER = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"];
const INDEXED = { 8: "#000000", 9: "#FFFFFF", 10: "#FF0000", 11: "#00FF00", 12: "#0000FF", 13: "#FFFF00", 14: "#FF00FF", 15: "#00FFFF", 22: "#C0C0C0", 23: "#808080", 64: "#000000", 65: "#FFFFFF" };
function themeColors(files) {
  const f = files["xl/theme/theme1.xml"]; if (!f) return [];
  const sc = kids(xml(text(f)), "clrScheme")[0]; if (!sc) return [];
  return THEME_ORDER.map((n) => { const e = [...sc.children].find((x) => x.localName === n)?.firstElementChild; return e ? "#" + (e.getAttribute("val") !== "window" && e.getAttribute("val") !== "windowText" ? e.getAttribute("val") : e.getAttribute("lastClr")) : null; });
}
function tint(hex, t) {
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
  const q = (p, q2, k) => { if (k < 0) k += 1; if (k > 1) k -= 1; return k < 1 / 6 ? p + (q2 - p) * 6 * k : k < 1 / 2 ? q2 : k < 2 / 3 ? p + (q2 - p) * (2 / 3 - k) * 6 : p; };
  if (s === 0) r = g = b = l; else { const q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q2; r = q(p, q2, h + 1 / 3); g = q(p, q2, h); b = q(p, q2, h - 1 / 3); }
  return "#" + [r, g, b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
const colorOf = (el, theme) => {
  if (!el) return null;
  const rgb = el.getAttribute("rgb"), th = el.getAttribute("theme"), ix = el.getAttribute("indexed"), tn = parseFloat(el.getAttribute("tint") || "0");
  let c = rgb ? "#" + rgb.slice(-6) : th != null ? theme[+th] : ix != null ? INDEXED[+ix] : null;
  if (c && tn) c = tint(c, tn);
  return c || null;
};
const BORDER_OK = new Set(["thin", "medium", "thick", "double", "hair", "dashed", "dotted", "mediumDashed"]);

function xlsxStyles(files) {
  const f = files["xl/styles.xml"]; if (!f) return { xfs: [], dxfs: [] };
  const d = xml(text(f)), theme = themeColors(files);
  const custom = {}; for (const n of kids(d, "numFmt")) custom[n.getAttribute("numFmtId")] = n.getAttribute("formatCode") || "";
  const direct = (n, name) => [...n.children].filter((x) => x.localName === name);
  const fonts = kids(kids(d, "fonts")[0] || d, "font").map((n) => ({ b: kids(n, "b").length > 0, i: kids(n, "i").length > 0, fg: colorOf(kids(n, "color")[0], theme), sz: parseFloat(kids(n, "sz")[0]?.getAttribute("val")) }));
  const fills = kids(kids(d, "fills")[0] || d, "fill").map((n) => { const p = kids(n, "patternFill")[0]; return p?.getAttribute("patternType") === "solid" ? colorOf(kids(p, "fgColor")[0], theme) : null; });
  const borders = kids(kids(d, "borders")[0] || d, "border").map((n) => { const o = {}; for (const [k, nm] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const e = direct(n, nm)[0]; const st = e?.getAttribute("style"); if (st && BORDER_OK.has(st)) o[k] = colorOf(kids(e, "color")[0], theme) || "#888888"; } return Object.keys(o).length ? o : null; });
  const xfsEl = kids(kids(d, "cellXfs")[0] || d, "xf");
  const xfs = xfsEl.map((x) => {
    const id = x.getAttribute("numFmtId") || "0", s = {};
    const nf = custom[id] ? nfFromCode(custom[id]) : BUILTIN_NF[id]; if (nf && nf !== "g") s.nf = nf;
    const fo = fonts[+x.getAttribute("fontId") || 0]; if (fo?.b) s.b = 1; if (fo?.i) s.i = 1; if (fo?.fg && fo.fg !== "#000000") s.fg = fo.fg; if (fo?.sz && Math.abs(fo.sz - 11) > 0.6) s.sz = Math.round(fo.sz * 4 / 3);
    const fid = +x.getAttribute("fillId") || 0; if (fid > 1 && fills[fid]) s.bg = fills[fid];
    const bd = borders[+x.getAttribute("borderId") || 0]; if (bd) s.bd = bd;
    const al = kids(x, "alignment")[0];
    const h = al?.getAttribute("horizontal"); if (h === "center" || h === "centerContinuous") s.al = "c"; else if (h === "right") s.al = "r"; else if (h === "left") s.al = "l";
    const v = al?.getAttribute("vertical"); if (v === "center") s.va = "m"; else if (v === "top") s.va = "t";
    if (al?.getAttribute("wrapText") === "1") s.w = 1;
    return s;
  });
  const dxfs = kids(kids(d, "dxfs")[0] || d, "dxf").map((n) => {
    const s = {}; if (kids(n, "b").length) s.b = 1; if (kids(n, "i").length) s.i = 1;
    const fc = colorOf(kids(kids(n, "font")[0] || n, "color")[0], theme); if (fc) s.fg = fc;
    const fl = kids(n, "fill")[0]; if (fl) { const c = colorOf(kids(fl, "bgColor")[0], theme) || colorOf(kids(fl, "fgColor")[0], theme); if (c) s.bg = c; }
    return s;
  });
  return { xfs, dxfs };
}
// Images placées dans la feuille (drawing xlsx) : ancre (colonne, ligne, décalage px) + taille, données en data: URL.
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp", bmp: "image/bmp" };
function relsOf(files, path) {
  const dir = path.slice(0, path.lastIndexOf("/") + 1), f = files[`${dir}_rels/${path.slice(dir.length)}.rels`], out = {};
  if (f) for (const r of kids(xml(text(f)), "Relationship")) { let t = r.getAttribute("Target"); t = t.startsWith("/") ? t.slice(1) : new URL(t, "http://x/" + dir).pathname.slice(1); out[r.getAttribute("Id")] = t; }
  return out;
}
function sheetImages(files, sheetPath, sheetDoc) {
  const out = [], dr = kids(sheetDoc, "drawing")[0]; if (!dr) return out;
  const id = dr.getAttribute("r:id") || dr.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const dpath = relsOf(files, sheetPath)[id]; if (!dpath || !files[dpath]) return out;
  const drels = relsOf(files, dpath), dd = xml(text(files[dpath])), num = (n, nm) => +(kids(n, nm)[0]?.textContent || 0);
  const pos = (n) => (n ? { c: num(n, "col"), r: num(n, "row"), x: Math.round(num(n, "colOff") / 9525), y: Math.round(num(n, "rowOff") / 9525) } : null);
  for (const a of [...dd.documentElement.children]) {
    const pic = kids(a, "pic")[0]; if (!pic) continue;
    const blip = kids(pic, "blip")[0], rid = blip && (blip.getAttribute("r:embed") || blip.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed")), mp = drels[rid];
    if (!mp || !files[mp] || files[mp].length > 3e6) continue;
    const ext = mp.split(".").pop().toLowerCase(); if (!MIME[ext]) continue;
    let b64 = ""; const u = files[mp]; for (let i = 0; i < u.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    const kidOf = (n) => [...a.children].find((x) => x.localName === n);
    const from = pos(kidOf("from")), to = pos(kidOf("to")), e = kids(a, "ext")[0];
    out.push({ from, to, w: e ? Math.round(+e.getAttribute("cx") / 9525) : 0, h: e ? Math.round(+e.getAttribute("cy") / 9525) : 0, src: `data:${MIME[ext]};base64,${btoa(b64)}` });
  }
  return out;
}
// Graphiques Excel (xl/charts/chartN.xml) : type, séries (nom, catégories, valeurs = références vivantes), couleurs, ancre.
const CHART_TYPES = { barChart: "bar", bar3DChart: "bar", lineChart: "line", line3DChart: "line", pieChart: "pie", pie3DChart: "pie", doughnutChart: "doughnut", areaChart: "area", area3DChart: "area", scatterChart: "scatter", bubbleChart: "bubble", radarChart: "radar", stockChart: "line", ofPieChart: "pie" };
const chartTheme = (files) => {
  const out = {}, f = files["xl/theme/theme1.xml"]; if (!f) return out;
  for (const n of ["accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "dk1", "dk2", "lt1", "lt2"]) { const m = new RegExp(`<a:${n}>.*?(?:val|lastClr)="([0-9A-Fa-f]{6})"`).exec(text(f)); if (m) out[n] = "#" + m[1]; }
  out.tx1 = out.dk1; out.bg1 = out.lt1; out.tx2 = out.dk2; out.bg2 = out.lt2; return out;
};
// Couleur DrawingML : srgbClr ou schemeClr (thème), avec lumMod/lumOff (luminosité) et alpha.
function drawColor(n, theme) {
  const c = n && [...n.children].find((x) => x.localName === "srgbClr" || x.localName === "schemeClr"); if (!c) return null;
  let hex = c.localName === "srgbClr" ? "#" + c.getAttribute("val") : theme[c.getAttribute("val")]; if (!hex) return null;
  const m = (nm) => { const e = [...c.children].find((x) => x.localName === nm); return e ? +e.getAttribute("val") / 100000 : null; };
  const lm = m("lumMod"), lo = m("lumOff"), al = m("alpha");
  if (lm != null || lo != null) {
    let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, sat = 0, l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    l = Math.min(1, Math.max(0, l * (lm ?? 1) + (lo ?? 0)));
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q, k = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; };
    const to = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
    hex = sat === 0 ? "#" + to(l).repeat(3) : "#" + to(k(h + 1 / 3)) + to(k(h)) + to(k(h - 1 / 3));
  }
  return { hex, alpha: al };
}
function parseChart(cx, theme = {}) {
  const d = xml(text(cx)), pa = kids(d, "plotArea")[0]; if (!pa) return null;
  const els = [...pa.children].filter((x) => CHART_TYPES[x.localName]); if (!els.length) return null;
  const el = els.find((x) => CHART_TYPES[x.localName] === "bar") || els[0]; // graphique combiné : les colonnes sont au fond, le reste se superpose en lignes
  const child = (n, nm) => [...n.children].find((x) => x.localName === nm);
  const f = (n) => kids(n, "f")[0]?.textContent || "";
  const fillOf = (n) => { const sp = n && child(n, "spPr"), fl = sp && child(sp, "solidFill"); return fl ? drawColor(fl, theme) : null; };
  const clr = (n) => fillOf(n)?.hex || null;
  const lit = (n) => { const pts = kids(n, "pt"); return pts.length ? pts.map((p) => kids(p, "v")[0]?.textContent ?? "") : null; };
  const series = els.flatMap((g) => [...g.children].filter((x) => x.localName === "ser").map((s) => ({ s, over: g !== el && ["line", "area", "scatter"].includes(CHART_TYPES[g.localName]) }))).map(({ s, over }, i) => {
    const tx = child(s, "tx"), cat = child(s, "cat") || child(s, "xVal"), val = child(s, "val") || child(s, "yVal");
    const pts = {}; for (const dp of [...s.children].filter((x) => x.localName === "dPt")) { const k = clr(dp); if (k) pts[+kids(dp, "idx")[0]?.getAttribute("val")] = k; }
    return { name: tx ? (f(tx) || kids(tx, "v")[0]?.textContent || "") : "", nameRef: tx ? f(tx) : "", cat: cat ? f(cat) : "", val: val ? f(val) : "", catLit: cat ? lit(cat) : null, valLit: val ? lit(val) : null, kind: over ? "line" : undefined, color: clr(s), alpha: fillOf(s)?.alpha ?? null, line: (() => { const ln = child(s, "spPr") && child(child(s, "spPr"), "ln"), fl = ln && child(ln, "solidFill"); return fl ? drawColor(fl, theme)?.hex : null; })(), size: child(s, "bubbleSize") ? f(child(s, "bubbleSize")) : "", labelSer: !!kids(s, "showSerName").find((x) => x.getAttribute("val") === "1"), labelPos: kids(s, "dLblPos")[0]?.getAttribute("val") || "", pts };
  });
  const axes = [...pa.children].filter((x) => x.localName === "valAx" || x.localName === "dateAx" || x.localName === "catAx").map((a) => {
    const sc = child(a, "scaling"), v = (n, nm) => { const e = n && child(n, nm); return e ? e.getAttribute("val") : null; };
    return { pos: v(a, "axPos"), del: v(a, "delete") === "1", min: v(sc, "min") != null ? +v(sc, "min") : null, max: v(sc, "max") != null ? +v(sc, "max") : null, rev: v(sc, "orientation") === "maxMin", fmt: child(a, "numFmt")?.getAttribute("formatCode") || "", lblPos: v(a, "tickLblPos") || "nextTo", unit: v(a, "majorUnit") != null ? +v(a, "majorUnit") : null, grid: !!child(a, "majorGridlines") };
  });
  const tt = child(d.documentElement, "chart") && child(child(d.documentElement, "chart"), "title");
  const grouping = child(el, "grouping")?.getAttribute("val") || "clustered", dir = child(el, "barDir")?.getAttribute("val") || "col";
  return { type: CHART_TYPES[el.localName], dir, grouping, title: tt ? kids(tt, "t").map((x) => x.textContent).join("") : "", series, axes, bubbleScale: +(child(el, "bubbleScale")?.getAttribute("val") || 100) };
}
function sheetCharts(files, sheetPath, sheetDoc) {
  const out = [], theme = chartTheme(files), dr = kids(sheetDoc, "drawing")[0]; if (!dr) return out;
  const id = dr.getAttribute("r:id") || dr.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const dpath = relsOf(files, sheetPath)[id]; if (!dpath || !files[dpath]) return out;
  const drels = relsOf(files, dpath), dd = xml(text(files[dpath])), num = (n, nm) => +(kids(n, nm)[0]?.textContent || 0);
  const pos = (n) => (n ? { c: num(n, "col"), r: num(n, "row"), x: Math.round(num(n, "colOff") / 9525), y: Math.round(num(n, "rowOff") / 9525) } : null);
  for (const a of [...dd.documentElement.children]) {
    const ch = kids(a, "chart")[0]; if (!ch) continue;
    const rid = ch.getAttribute("r:id") || ch.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"), mp = drels[rid];
    if (!mp || !files[mp]) continue;
    let c; try { c = parseChart(files[mp], theme); } catch { c = null; } if (!c || !c.series.length) continue;
    const kidOf = (n) => [...a.children].find((x) => x.localName === n), e = kids(a, "ext")[0];
    out.push({ ...c, from: pos(kidOf("from")), to: pos(kidOf("to")), w: e ? Math.round(+e.getAttribute("cx") / 9525) : 0, h: e ? Math.round(+e.getAttribute("cy") / 9525) : 0 });
  }
  return out;
}
function xlsxSheets(files) {
  const wbx = xml(text(files["xl/workbook.xml"] || strToU8("<x/>")));
  const rels = {}; for (const r of kids(xml(text(files["xl/_rels/workbook.xml.rels"] || strToU8("<x/>"))), "Relationship")) rels[r.getAttribute("Id")] = r.getAttribute("Target");
  return kids(wbx, "sheet").map((s) => {
    const t = rels[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] || "";
    return { name: s.getAttribute("name"), path: t.startsWith("/") ? t.slice(1) : "xl/" + t };
  });
}
// Tables Excel d'une feuille (xl/tables/*.xml, trouvées par les relations de la feuille).
function xlsxTables(files, sheetPath) {
  const dir = sheetPath.slice(0, sheetPath.lastIndexOf("/")), rp = `${dir}/_rels/${sheetPath.slice(sheetPath.lastIndexOf("/") + 1)}.rels`;
  if (!files[rp]) return [];
  const out = [];
  for (const r of kids(xml(text(files[rp])), "Relationship")) {
    const t = r.getAttribute("Target") || ""; if (!/\/tables\/[^/]+\.xml$/.test(t)) continue;
    const parts = t.startsWith("/") ? t.slice(1).split("/") : [...dir.split("/"), ...t.split("/")], norm = [];
    for (const q of parts) { if (q === "..") norm.pop(); else if (q !== ".") norm.push(q); }
    const f = files[norm.join("/")]; if (!f) continue;
    const el = xml(text(f)).documentElement;
    out.push({ name: el.getAttribute("displayName") || el.getAttribute("name"), ref: el.getAttribute("ref"), header: el.getAttribute("headerRowCount") === "0" ? 0 : 1, totals: +el.getAttribute("totalsRowCount") || 0, cols: kids(el, "tableColumn").map((c) => c.getAttribute("name")) });
  }
  return out;
}
function importXlsx(bytes) {
  const files = unzipSync(bytes);
  if (!files["xl/workbook.xml"]) throw new Error("pas un classeur xlsx");
  const shared = files["xl/sharedStrings.xml"] ? kids(xml(text(files["xl/sharedStrings.xml"])), "si").map((si) => kids(si, "t").map((t) => t.textContent).join("")) : [];
  const { xfs: styles, dxfs } = xlsxStyles(files);
  const sheets = [], names = {}, tables = [], localNames = [];
  for (const n of kids(xml(text(files["xl/workbook.xml"])), "definedName")) { const nm = n.getAttribute("name"); if (nm && !nm.startsWith("_xlnm") && n.getAttribute("localSheetId") == null) names[nm] = n.textContent; else if (nm && !nm.startsWith("_xlnm")) localNames.push({ sheet: +n.getAttribute("localSheetId"), name: nm, ref: n.textContent }); }
  for (const sh of xlsxSheets(files)) {
    const f = files[sh.path]; if (!f) continue;
    const d = xml(text(f)), out = emptySheet(sh.name || `Feuille ${sheets.length + 1}`), masters = {}, spills = [];
    for (const c of kids(d, "col")) { const w = parseFloat(c.getAttribute("width")); if (w) for (let k = +c.getAttribute("min") - 1; k <= Math.min(+c.getAttribute("max") - 1, LIMIT_COLS - 1); k++) out.colW[colName(k)] = Math.round(w * 7 + 5); }
    for (const c of kids(d, "c")) {
      const p = parseAddr(c.getAttribute("r")); if (!p || p.r >= LIMIT_ROWS || p.c >= LIMIT_COLS) continue;
      const t = c.getAttribute("t"), fEl = kids(c, "f")[0], vEl = kids(c, "v")[0], v = vEl ? vEl.textContent : null;
      let raw = null;
      if (fEl) {
        let ft = fEl.textContent;
        if (fEl.getAttribute("t") === "shared") {
          const si = fEl.getAttribute("si");
          if (ft) masters[si] = { f: ft, p }; else if (masters[si]) ft = shiftFormula("=" + masters[si].f, p.r - masters[si].p.r, p.c - masters[si].p.c).slice(1);
        }
        if (ft) raw = "=" + ft;
        const ref = fEl.getAttribute("ref"); if (raw && fEl.getAttribute("t") === "array" && ref && ref.includes(":")) spills.push({ ref, at: addr(p.r, p.c) });
      }
      if (raw == null && (v != null || t === "inlineStr")) {
        if (t === "s") raw = shared[+v] ?? ""; else if (t === "inlineStr") raw = kids(c, "t").map((x) => x.textContent).join(""); else if (t === "b") raw = v === "1" ? "TRUE" : "FALSE";
        else if (t === "str" || t === "e") raw = v; else raw = v;
        if (raw == null) raw = "";
        if (typeof raw === "string" && /^[=']/.test(raw) && t !== undefined && (t === "s" || t === "inlineStr" || t === "str")) raw = "'" + raw;
        else if (typeof raw === "string" && (t === "s" || t === "inlineStr") && /^\s*[+-]?\d/.test(raw) && !isNaN(Number(raw.replace(",", ".")))) raw = "'" + raw;
      }
      const s = styles[+c.getAttribute("s") || 0] || {};
      if (raw == null && !Object.keys(s).length) continue;
      const cell = {}; if (raw != null) cell.v = raw; else cell.v = "";
      if (Object.keys(s).length) cell.s = { ...s };
      if (cell.v === "" && !cell.s) continue;
      out.cells[addr(p.r, p.c)] = cell;
    }
    // zone déversée par une formule matricielle : les valeurs en cache sont recalculées, on ne garde que la mise en forme
    for (const sp of spills) {
      const [a, b] = sp.ref.split(":").map(parseAddr); if (!a || !b) continue;
      for (let r = a.r; r <= b.r; r++) for (let c = a.c; c <= b.c; c++) { const k = addr(r, c); if (k !== sp.at && out.cells[k]) { if (out.cells[k].s) out.cells[k].v = ""; else delete out.cells[k]; } }
    }
    for (const tp of xlsxTables(files, sh.path)) tables.push({ ...tp, sheet: out.name });
    out.images = sheetImages(files, sh.path, d);
    try { out.xcharts = sheetCharts(files, sh.path, d); } catch { out.xcharts = []; }
    out.merges = kids(d, "mergeCell").map((m) => m.getAttribute("ref")).filter((x) => x && x.includes(":"));
    out.rowH = {}; for (const r of kids(d, "row")) { const h = parseFloat(r.getAttribute("ht")); if (h && r.getAttribute("customHeight") === "1") out.rowH[+r.getAttribute("r") - 1] = Math.round(h * 4 / 3); }
    const pane = kids(d, "pane")[0]; if (pane?.getAttribute("state")?.startsWith("frozen")) out.freeze = { r: +pane.getAttribute("ySplit") || 0, c: +pane.getAttribute("xSplit") || 0 };
    out.dv = kids(d, "dataValidation").filter((v) => v.getAttribute("type") === "list").map((v) => { const f1 = kids(v, "formula1")[0]?.textContent || ""; return { ranges: (v.getAttribute("sqref") || "").split(/\s+/), list: /^"/.test(f1) ? f1.slice(1, -1).split(",") : null, ref: /^"/.test(f1) ? null : f1 }; });
    out.cf = []; for (const g of kids(d, "conditionalFormatting")) for (const rl of kids(g, "cfRule")) {
      const type = rl.getAttribute("type"); if (!["expression", "notContainsBlanks", "containsBlanks", "cellIs"].includes(type)) continue;
      const dxf = dxfs[+rl.getAttribute("dxfId")]; if (!dxf) continue;
      out.cf.push({ ranges: (g.getAttribute("sqref") || "").split(/\s+/), type, op: rl.getAttribute("operator"), f: kids(rl, "formula").map((x) => x.textContent), dxf, pri: +rl.getAttribute("priority") || 99 });
    }
    out.cf.sort((a, b) => a.pri - b.pri);
    sheets.push(out);
  }
  return { version: 1, active: 0, sheets, names, localNames, tables };
}

// ---------- ODS : import ----------
const odsFormula = (f) => {
  let s = f.replace(/^of:/i, "").replace(/^=/, "");
  s = s.replace(/\[\$?'?([^\].'$]*)'?\.\$?([A-Z]+\$?\d+)(?::\$?'?[^\].]*'?\.?(\$?[A-Z]+\$?\d+))?\]/g, (m, sh, a, b) => (sh ? (/^[\w]+$/.test(sh) ? sh : `'${sh}'`) + "!" : "") + a + (b ? ":" + b : ""));
  s = s.replace(/\[\.([A-Z$]+\$?\d+)(?::\.([A-Z$]+\$?\d+))?\]/g, (m, a, b) => a + (b ? ":" + b : ""));
  return "=" + s.replace(/\[|\]/g, "");
};
function importOds(bytes) {
  const files = unzipSync(bytes); if (!files["content.xml"]) throw new Error("pas un classeur ods");
  const d = xml(text(files["content.xml"])), sheets = [];
  for (const tb of kids(d, "table")) {
    if (tb.localName !== "table") continue;
    const out = emptySheet(tb.getAttribute("table:name") || `Feuille ${sheets.length + 1}`); let r = 0;
    for (const row of [...tb.children].filter((n) => n.localName === "table-row")) {
      const rr = Math.min(+row.getAttribute("table:number-rows-repeated") || 1, 1);
      let c = 0;
      for (const cell of [...row.children].filter((n) => n.localName === "table-cell" || n.localName === "covered-table-cell")) {
        const rep = +cell.getAttribute("table:number-columns-repeated") || 1;
        const type = cell.getAttribute("office:value-type"), fo = cell.getAttribute("table:formula");
        let raw = null;
        if (fo) raw = odsFormula(fo);
        else if (type === "float" || type === "percentage" || type === "currency") raw = cell.getAttribute("office:value");
        else if (type === "date") { const dv = cell.getAttribute("office:date-value"); raw = String(parseDateText(dv.slice(0, 10) + (dv.length > 10 ? " " + dv.slice(11, 19) : "")) ?? dv); }
        else if (type === "boolean") raw = cell.getAttribute("office:boolean-value") === "true" ? "TRUE" : "FALSE";
        else if (type === "string") { raw = cell.getAttribute("office:string-value") ?? [...cell.children].filter((n) => n.localName === "p").map((n) => n.textContent).join("\n"); if (/^[=']/.test(raw) || (/^\s*[+-]?\d/.test(raw) && !isNaN(Number(raw.replace(",", "."))))) raw = "'" + raw; }
        if (raw != null && raw !== "" && c < LIMIT_COLS && r < LIMIT_ROWS) {
          const nf = type === "date" ? "d" : type === "percentage" ? "p0" : type === "currency" ? "eur" : null;
          for (let k = 0; k < Math.min(rep, 50); k++) if (c + k < LIMIT_COLS) out.cells[addr(r, c + k)] = nf ? { v: raw, s: { nf } } : { v: raw };
        }
        c += rep;
      }
      r += rr;
    }
    sheets.push(out);
  }
  return { version: 1, active: 0, sheets };
}

// ---------- XLSX : export ----------
function exportXlsx(wb) {
  const ev = makeEvaluator(wb), xfs = [{}], xfIndex = { "{}": 0 };
  const xfOf = (s) => { if (!s || !Object.keys(s).length) return 0; const k = JSON.stringify([s.b, s.i, s.nf, s.bg, s.fg, s.al, s.w, s.va, s.sz, s.bd]); if (xfIndex[k] == null) { xfIndex[k] = xfs.length; xfs.push(s); } return xfIndex[k]; };
  const sheetsXml = wb.sheets.map((sh, si) => {
    const b = usedBounds(sh); const rows = new Map();
    for (const [k, cell] of Object.entries(sh.cells)) { const p = parseAddr(k); if (!p) continue; if (!rows.has(p.r)) rows.set(p.r, []); rows.get(p.r).push([p.c, cell]); }
    let body = "";
    for (const r of [...rows.keys()].sort((x, y) => x - y)) {
      const ht = sh.rowH?.[r]; body += `<row r="${r + 1}"${ht ? ` ht="${(ht * 0.75).toFixed(2)}" customHeight="1"` : ""}>`;
      for (const [c, cell] of rows.get(r).sort((x, y) => x[0] - y[0])) {
        const ref = addr(r, c), s = xfOf(cell.s) ? ` s="${xfOf(cell.s)}"` : "", raw = cell.v;
        if (raw === "" || raw == null) { if (s) body += `<c r="${ref}"${s}/>`; continue; }
        const v = ev.value(si, r, c);
        const isF = typeof raw === "string" && raw[0] === "=" && raw.length > 1;
        const f = isF ? `<f>${esc(toExcelFormula(raw))}</f>` : "";
        if (isErr(v)) body += `<c r="${ref}"${s} t="e">${f}<v>${esc(v.code)}</v></c>`;
        else if (typeof v === "number") body += `<c r="${ref}"${s}>${f}<v>${v}</v></c>`;
        else if (typeof v === "boolean") body += `<c r="${ref}"${s} t="b">${f}<v>${v ? 1 : 0}</v></c>`;
        else if (isF) body += `<c r="${ref}"${s} t="str">${f}<v>${esc(v ?? "")}</v></c>`;
        else body += `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v ?? "")}</t></is></c>`;
      }
      body += "</row>";
    }
    const cols = Object.entries(sh.colW || {}).map(([k, w]) => `<col min="${colIndex(k) + 1}" max="${colIndex(k) + 1}" width="${((w - 5) / 7).toFixed(2)}" customWidth="1"/>`).join("");
    void b;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${body}</sheetData>${sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}</worksheet>`;
  });
  const borders = [`<border><left/><right/><top/><bottom/><diagonal/></border>`], fonts = [`<font><sz val="11"/><name val="Calibri"/></font>`], fills = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`], numFmts = [];
  const xfXml = xfs.map((s) => {
    let fontId = 0, fillId = 0, nfId = 0;
    if (s.b || s.i || s.fg || s.sz) { fonts.push(`<font>${s.b ? "<b/>" : ""}${s.i ? "<i/>" : ""}<sz val="${s.sz ? Math.round(s.sz * 0.75) : 11}"/>${s.fg ? `<color rgb="FF${s.fg.slice(1).toUpperCase()}"/>` : ""}<name val="Calibri"/></font>`); fontId = fonts.length - 1; }
    if (s.bg) { fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${s.bg.slice(1).toUpperCase()}"/></patternFill></fill>`); fillId = fills.length - 1; }
    if (s.nf && NF_CODE[s.nf]) { numFmts.push(`<numFmt numFmtId="${164 + numFmts.length}" formatCode="${esc(NF_CODE[s.nf])}"/>`); nfId = 163 + numFmts.length; }
    let borderId = 0;
    if (s.bd) { const side = (n, c) => (c ? `<${n} style="thin"><color rgb="FF${c.slice(1).toUpperCase()}"/></${n}>` : `<${n}/>`); borders.push(`<border>${side("left", s.bd.l)}${side("right", s.bd.r)}${side("top", s.bd.t)}${side("bottom", s.bd.b)}<diagonal/></border>`); borderId = borders.length - 1; }
    const al = s.al || s.w || s.va ? `<alignment${s.al ? ` horizontal="${{ l: "left", c: "center", r: "right" }[s.al]}"` : ""}${s.va ? ` vertical="${{ t: "top", m: "center" }[s.va]}"` : ""}${s.w ? ' wrapText="1"' : ""}/>` : "";
    return `<xf numFmtId="${nfId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyBorder="1" applyNumberFormat="1" applyFont="1" applyFill="1"${al ? ' applyAlignment="1">' + al + "</xf>" : "/>"}`;
  });
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.join("")}</numFmts>` : ""}<fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfXml.length}">${xfXml.join("")}</cellXfs></styleSheet>`;
  const files = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${wb.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wb.sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${Object.keys(wb.names || {}).length ? `<definedNames>${Object.entries(wb.names).map(([k, v]) => `<definedName name="${esc(k)}">${esc(v)}</definedName>`).join("")}</definedNames>` : ""}</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wb.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${wb.sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(styles),
  };
  sheetsXml.forEach((x, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(x); });
  return zipSync(files, { level: 6 });
}

// ---------- API ----------
export function valuesGrid(wb, si, bounds) {
  const ev = makeEvaluator(wb), b = bounds || usedBounds(wb.sheets[si]); const rows = [];
  for (let r = 0; r < b.rows; r++) { const row = []; for (let c = 0; c < b.cols; c++) { const v = ev.value(si, r, c); row.push(v == null ? "" : isErr(v) ? v.code : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v); } rows.push(row); }
  return rows;
}
export function exportCsv(wb, si) { return "\uFEFF" + toCsv(valuesGrid(wb, si), ";"); }
export const exportXlsxBytes = exportXlsx;
export const exportJson = (wb) => JSON.stringify(wb, null, 2);

// Lit un fichier choisi par l'utilisateur ; renvoie un classeur {sheets:[…]}.
export async function importFile(file) {
  const name = file.name.toLowerCase();
  if (file.size > LIMITS.fileBytes) throw new Error(`fichier trop volumineux (${Math.round(file.size / 1e6)} Mo, maximum ${LIMITS.fileBytes / 1e6} Mo)`);
  if (/\.(xlsx|xlsm|xltx)$/.test(name)) return importXlsx(new Uint8Array(await file.arrayBuffer()));
  if (/\.(ods|ots)$/.test(name)) return importOds(new Uint8Array(await file.arrayBuffer()));
  if (/\.xl[st]$/.test(name)) return parseXls(new Uint8Array(await file.arrayBuffer()), { nfFromCode, BUILTIN_NF, emptySheet });
  const txt = await file.text();
  if (/\.json$/.test(name)) { const j = JSON.parse(txt); if (!Array.isArray(j.sheets)) throw new Error("JSON : classeur attendu"); return { version: 1, active: 0, ...j }; }
  const rows = parseCsv(txt), sh = emptySheet(file.name.replace(/\.[^.]+$/, "").slice(0, 31) || "Import");
  rows.slice(0, LIMIT_ROWS).forEach((row, r) => row.slice(0, LIMIT_COLS).forEach((v, c) => { if (v !== "") sh.cells[addr(r, c)] = { v: /^[=']/.test(v) ? "'" + v : v }; }));
  return { version: 1, active: 0, sheets: [sh] };
}
void toSerial;
