// Lecture native des anciens classeurs Excel .xls (BIFF8 dans un conteneur OLE/CFB), sans LibreOffice ni dépendance.
// Gère : valeurs (nombres, texte, booléens, erreurs, résultats de formules en cache), dates (formats), gras/italique,
// largeurs, hauteurs, fusions, feuilles de graphique et graphiques incorporés (colonnes/barres, lignes, aires, secteurs,
// anneaux, nuage XY, bulles, radar ; séries liées à des plages vivantes, titre, légende, couleurs).
// Formules : décompilées (références, opérateurs, ~190 fonctions, formules partagées, noms définis) ; si un jeton n'est pas géré, la valeur calculée par Excel est conservée.
import { addr, colName } from "./engine.js";
import { decompile } from "./xlsformula.js";

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const i16 = (b, o) => (u16(b, o) << 16) >> 16;
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const f64 = (b, o) => new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, true);
const MAX_ROWS = 20000, MAX_COLS = 200;

// ---------- conteneur OLE ----------
function cfbStream(bytes, wanted) {
  if (bytes.length < 512 || u32(bytes, 0) !== 0xe011cfd0) throw new Error("pas un classeur .xls (conteneur OLE absent)");
  const ss = 1 << u16(bytes, 30), mss = 1 << u16(bytes, 32), cutoff = u32(bytes, 56);
  const sec = (n) => { const o = ss === 512 ? 512 + n * 512 : ss + n * ss; return bytes.subarray(o, o + ss); };
  const difat = []; for (let i = 0; i < 109; i++) { const v = u32(bytes, 76 + i * 4); if (v < 0xfffffffa) difat.push(v); }
  let dn = u32(bytes, 68); for (let g = u32(bytes, 72); g > 0 && dn < 0xfffffffa; g--) { const s = sec(dn); for (let i = 0; i < ss / 4 - 1; i++) { const v = u32(s, i * 4); if (v < 0xfffffffa) difat.push(v); } dn = u32(s, ss - 4); }
  const fat = []; for (const d of difat) { const s = sec(d); for (let i = 0; i < ss / 4; i++) fat.push(u32(s, i * 4)); }
  const chain = (start, table) => { const out = []; let n = start, guard = 0; while (n < 0xfffffffa && guard++ < 5e6) { out.push(n); n = table[n]; } return out; };
  const read = (start, size) => { const parts = chain(start, fat).map(sec), out = new Uint8Array(parts.length * ss); parts.forEach((p, i) => out.set(p, i * ss)); return out.subarray(0, size); };
  const dir = read(u32(bytes, 48), bytes.length);
  const ents = []; for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nl = u16(dir, o + 64); let name = ""; for (let i = 0; i < Math.max(0, nl / 2 - 1); i++) name += String.fromCharCode(u16(dir, o + i * 2));
    ents.push({ name, type: dir[o + 66], start: u32(dir, o + 116), size: u32(dir, o + 120) });
  }
  const e = ents.find((x) => x.type === 2 && wanted.includes(x.name)); if (!e) throw new Error("classeur .xls illisible (flux Workbook absent)");
  if (e.size >= cutoff) return read(e.start, e.size);
  const root = ents[0], mini = read(root.start, root.size);
  const mfatBytes = read(u32(bytes, 60), u32(bytes, 64) * ss), mfat = []; for (let i = 0; i + 4 <= mfatBytes.length; i += 4) mfat.push(u32(mfatBytes, i));
  const parts = chain(e.start, mfat).map((n) => mini.subarray(n * mss, (n + 1) * mss)), out = new Uint8Array(parts.length * mss);
  parts.forEach((p, i) => out.set(p, i * mss)); return out.subarray(0, e.size);
}

// ---------- enregistrements ----------
function records(b) {
  const out = []; let o = 0;
  while (o + 4 <= b.length) {
    const id = u16(b, o), len = u16(b, o + 2); if (o + 4 + len > b.length) break;
    if (id === 0x3c && out.length) out[out.length - 1].cont.push(b.subarray(o + 4, o + 4 + len));
    else out.push({ id, d: b.subarray(o + 4, o + 4 + len), cont: [], at: o });
    o += 4 + len;
  }
  return out;
}

// Lecteur de chaînes Unicode d'Excel, qui traverse les blocs CONTINUE (chaque bloc repart avec son indicateur 8/16 bits).
function strReader(blocks) {
  let bi = 0, p = 0; const cur = () => blocks[bi];
  const need = () => { while (bi < blocks.length && p >= cur().length) { bi++; p = 0; return true; } return false; };
  const byte = () => { if (p >= cur().length) { bi++; p = 0; } return cur()[p++]; };
  const w16 = () => { const a = byte(), b = byte(); return a | (b << 8); };
  const w32 = () => (w16() | (w16() << 16)) >>> 0;
  const string = (cch, flags) => {
    const rich = flags & 8 ? w16() : 0, ext = flags & 4 ? w32() : 0; let wide = flags & 1, s = "";
    for (let i = 0; i < cch; i++) {
      if (p >= cur().length) { bi++; p = 0; wide = cur()[p++] & 1; }
      s += String.fromCharCode(wide ? w16() : byte());
    }
    for (let i = 0; i < rich * 4 + ext; i++) { if (p >= cur().length) { bi++; p = 0; } p++; }
    return s;
  };
  return { byte, w16, w32, string, more: () => bi < blocks.length && !(bi === blocks.length - 1 && p >= cur().length), need };
}
// Chaîne « courte » d'un enregistrement isolé : cch sur 1 ou 2 octets, indicateur, caractères.
function plainStr(d, o, long) {
  const cch = long ? u16(d, o) : d[o]; o += long ? 2 : 1; const fl = d[o++]; let s = "";
  if (fl & 8) o += 2; if (fl & 4) o += 4;
  for (let i = 0; i < cch; i++) { if (fl & 1) { s += String.fromCharCode(u16(d, o)); o += 2; } else s += String.fromCharCode(d[o++]); }
  return { s, end: o };
}
const decodeRk = (rk) => { let v; if (rk & 2) v = rk >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(4, rk & 0xfffffffc, true); v = t.getFloat64(0, true); } return rk & 1 ? v / 100 : v; };
const PAL = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333".split(" ");
const ERR = { 0: "#NULL!", 7: "#DIV/0!", 15: "#VALUE!", 23: "#REF!", 29: "#NAME?", 36: "#NUM!", 42: "#N/A" };
const quoteSheet = (n) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);

// ---------- graphique ----------
function parseChartStream(recs, ctx) {
  const ch = { type: "bar", dir: "col", grouping: "clustered", title: "", legend: "none", series: [], grid: true };
  let ck = 0, depthSer = false, group = -1, cur = null, curSer = -1, waitTitle = false, lastText = "";
  const groups = [];
  const aiRef = (d) => {
    // AI : id u8, rt u8, grbit u16, ifmt u16, cce u16, rgce…
    const rt = d[1], cce = u16(d, 6); if (rt !== 2 || !cce) return "";
    const base = d[8] & 0x1f, isArea3 = base === 0x1b, isRef3 = base === 0x1a, isArea = base === 0x05, isRef = base === 0x04;
    let sheet = ctx.own, o = 9, r1, r2, c1, c2;
    if (isArea3 || isRef3) {
      const x = ctx.xti[u16(d, o)]; o += 2;
      if (!x) return "";
      if (x.ext) { // plage d'un classeur externe : valeurs mises en cache par Excel (enregistrements CRN)
        const c = ctx.ext[`${x.book}:${x.sheet}`]; if (!c) return "";
        const rr1 = u16(d, o), rr2 = u16(d, o + 2), cc1 = u16(d, o + 4) & 0x3fff, cc2 = u16(d, o + 6) & 0x3fff, lit = [];
        for (let rr = rr1; rr <= rr2; rr++) for (let cc = cc1; cc <= cc2; cc++) lit.push(c[`${rr},${cc}`] ?? "");
        return { lit };
      }
      sheet = x.sheet;
    }
    if (isArea3 || isArea) { r1 = u16(d, o); r2 = u16(d, o + 2); c1 = u16(d, o + 4) & 0x3fff; c2 = u16(d, o + 6) & 0x3fff; }
    else if (isRef3 || isRef) { r1 = r2 = u16(d, o); c1 = c2 = u16(d, o + 2) & 0x3fff; } else return "";
    const name = ctx.names[sheet]; if (name == null) return "";
    const a = `$${colName(c1)}$${r1 + 1}`, b = `$${colName(c2)}$${r2 + 1}`;
    return `${quoteSheet(name)}!${a}${a === b ? "" : ":" + b}`;
  };
  for (const r of recs) {
    const { id, d } = r;
    if (id === 0x1003) { depthSer = true; curSer = ch.series.length; ch.series.push({ name: "", nameRef: "", cat: "", val: "", size: "", color: null, kind: undefined, pts: {} }); }
    else if (id === 0x1051 && depthSer && ch.series.length) {
      const s = ch.series[ch.series.length - 1], k = aiRef(d), t = d[0];
      if (k && k.lit) { if (t === 0) s.name = String(k.lit[0] ?? ""); else if (t === 1) s.valLit = k.lit.map(String); else if (t === 2) s.catLit = k.lit.map(String); continue; }
      if (t === 0) s.nameRef = k; else if (t === 1) s.val = k; else if (t === 2) s.cat = k; else if (t === 3) s.size = k;
    } else if (id === 0x100d) {
      const idx = u16(d, 0), { s } = plainStr(d, 2, false);
      if (depthSer && idx === 0 && ch.series.length && !ch.series[ch.series.length - 1].nameRef) ch.series[ch.series.length - 1].name = s;
      else { lastText = s; if (waitTitle) { ch.title = s; waitTitle = false; } }
    } else if (id === 0x1027 && u16(d, 0) === 1) { if (lastText) ch.title = lastText; else waitTitle = true; }
    else if (id === 0x1065) ck = u16(d, 0);
    else if ((id === 0x203 || id === 0x204 || id === 0x27e) && depthSer && ck && ch.series.length) { // cache des données (séries liées à un classeur externe)
      const s = ch.series[ch.series.length - 1], key = ck === 2 ? "catLit" : "valLit"; (s[key] = s[key] || []).push(id === 0x203 ? String(f64(d, 6)) : id === 0x204 ? plainStr(d, 6, true).s : "");
    }
    else if (id === 0x1014) { group++; cur = { type: null, list: [] }; groups.push(cur); depthSer = false; }
    else if (id === 0x1016 && cur) { const n = u16(d, 0); for (let i = 0; i < n; i++) cur.list.push(u16(d, 2 + i * 2) - 1); }
    else if (id === 0x1017) { if (cur) cur.type = "bar"; ch.dir = u16(d, 4) & 1 ? "bar" : "col"; ch.grouping = u16(d, 4) & 4 ? "percentStacked" : u16(d, 4) & 2 ? "stacked" : "clustered"; }
    else if (id === 0x1018 && cur) { cur.type = "line"; cur.grouping = u16(d, 0) & 2 ? "percentStacked" : u16(d, 0) & 1 ? "stacked" : "standard"; }
    else if (id === 0x101a && cur) { cur.type = "area"; cur.grouping = u16(d, 0) & 2 ? "percentStacked" : u16(d, 0) & 1 ? "stacked" : "standard"; }
    else if (id === 0x1019 && cur) cur.type = u16(d, 2) > 0 ? "doughnut" : "pie";
    else if (id === 0x101b && cur) cur.type = u16(d, 4) & 1 ? "bubble" : "scatter";
    else if (id === 0x103e && cur) cur.type = "radar";
    else if (id === 0x1040 && cur) cur.type = "radar";
    else if (id === 0x1015) ch.legend = ["bottom", "right", "top", "right", "left"][d[16]] || "bottom";
    else if (id === 0x1006) curSer = u16(d, 2) === 0xffff ? u16(d, 4) : -1;
    else if (id === 0x100a && curSer >= 0 && ch.series[curSer] && !(u16(d, 10) & 1) && u16(d, 8) > 0) ch.series[curSer].color = `#${[d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
    else if (id === 0x1007 && curSer >= 0 && ch.series[curSer] && !(u16(d, 8) & 1) && !ch.series[curSer].color) ch.series[curSer].lineColor = `#${[d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
  }
  void group;
  const main = groups.find((g) => g.type === "bar") || groups.find((g) => g.type);
  if (!main) return null;
  ch.type = main.type; if (main.grouping && main.type !== "bar") ch.grouping = main.grouping;
  groups.forEach((g) => { if (g !== main && g.type && ["line", "area", "scatter"].includes(g.type) && ch.type === "bar") g.list.forEach((i) => { if (ch.series[i]) ch.series[i].kind = "line"; }); });
  ch.series.forEach((s) => { if (!s.color && s.lineColor && (ch.type === "line" || s.kind === "line" || ch.type === "scatter" || ch.type === "radar")) s.color = s.lineColor; delete s.lineColor; });
  ch.series = ch.series.filter((s) => s.val || s.valLit);
  return ch.series.length ? ch : null;
}

// ---------- classeur ----------
export function parseXls(bytes, { nfFromCode, BUILTIN_NF, emptySheet }) {
  const wbs = cfbStream(bytes, ["Workbook", "Book"]), recs = records(wbs);
  const sst = [], sheets = [], xfs = [], fonts = [], fmts = {}, xti = [];
  let date1904 = false, xct = null, book = -1;
  const pal = [], ext = {}, defNames = [], externNames = {};
  const names = [];
  // globales (jusqu'au premier EOF)
  let i = 0;
  for (; i < recs.length; i++) {
    const r = recs[i], d = r.d;
    if (r.id === 0x0a) break;
    if (r.id === 0x85) { const p = plainStr(d, 6, false); sheets.push({ name: p.s, pos: u32(d, 0), type: d[5], hidden: d[4] }); }
    else if (r.id === 0xfc) {
      const rd = strReader([d.subarray(8), ...r.cont]), n = u32(d, 4);
      for (let k = 0; k < n; k++) { try { const cch = rd.w16(), fl = rd.byte(); sst.push(rd.string(cch, fl)); } catch { break; } }
    } else if (r.id === 0xe0) xfs.push({ font: u16(d, 0), fmt: u16(d, 2), fill: (u32(d, 10) >>> 26) & 0x3f, fc: u16(d, 12) & 0x7f });
    else if (r.id === 0x31) fonts.push({ b: u16(d, 6) >= 700, i: !!(u16(d, 2) & 2), ic: u16(d, 4) });
    else if (r.id === 0x41e) fmts[u16(d, 0)] = plainStr(d, 2, true).s;
    else if (r.id === 0x22) date1904 = !!u16(d, 0);
    else if (r.id === 0x17) { const n = u16(d, 0); for (let k = 0; k < n; k++) xti.push({ book: u16(d, 2 + k * 6), sheet: i16(d, 4 + k * 6) }); }
    else if (r.id === 0x1ae) { /* SUPBOOK : le classeur interne a cch = 0x0401 */ xti.books = (xti.books || []).concat({ internal: u16(d, 2) === 0x0401 }); book++; xct = null; }
    else if (r.id === 0x92) { for (let q = 0; q < u16(d, 0); q++) pal[q] = [d[2 + q * 4], d[3 + q * 4], d[4 + q * 4]].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase(); }
    else if (r.id === 0x18) { const cch = d[3], flag = d[14]; let nm = ""; if (!(u16(d, 0) & 0x20)) for (let q = 0; q < cch; q++) nm += flag & 1 ? String.fromCharCode(u16(d, 15 + q * 2)) : String.fromCharCode(d[15 + q]); defNames.push({ name: nm, cce: u16(d, 4), itab: u16(d, 8), off: 15 + cch * (flag & 1 ? 2 : 1), d }); }
    else if (r.id === 0x23) { const cch = d[6], fl = d[7]; let nm = ""; for (let q = 0; q < cch; q++) nm += fl & 1 ? String.fromCharCode(u16(d, 8 + q * 2)) : String.fromCharCode(d[8 + q]); (externNames[book] = externNames[book] || []).push(nm); }
    else if (r.id === 0x59) xct = { n: u16(d, 0), sheet: i16(d, 2) };
    else if (r.id === 0x5a && xct) {
      const key = `${book}:${xct.sheet}`, c = (ext[key] = ext[key] || {}); let o = 4;
      for (let col = d[1]; col <= d[0] && o < d.length; col++) {
        const t = d[o]; let v = "";
        if (t === 1) { v = f64(d, o + 1); o += 9; } else if (t === 2) { const q = plainStr(d, o + 1, true); v = q.s; o = q.end; } else if (t === 4) { v = !!d[o + 1]; o += 9; } else if (t === 16) { v = ERR[d[o + 1]] || "#N/A"; o += 9; } else o += 9;
        c[`${u16(d, 2)},${col}`] = v;
      }
    }
  }
  const books = xti.books || [];
  const xtiTab = xti.map((x) => ({ sheet: x.sheet, book: x.book, ext: books[x.book] ? !books[x.book].internal : false }));
  const nameOfIdx = sheets.map((s) => s.name);
  const color = (i) => { const h = i >= 8 && i <= 63 ? pal[i - 8] || PAL[i - 8] : null; return h ? "#" + h.toLowerCase() : null; };
  const styleOf = (xf) => {
    const x = xfs[xf]; if (!x) return null; const s = {};
    const code = fmts[x.fmt]; const nf = code != null ? nfFromCode(code) : BUILTIN_NF[x.fmt];
    if (nf && nf !== "g") s.nf = nf;
    const f = fonts[x.font > 3 ? x.font - 1 : x.font]; if (f?.b) s.b = true; if (f?.i) s.i = true;
    const fg = color(f?.ic); if (fg && fg !== "#000000") s.fg = fg;
    if (x.fill === 1) { const bg = color(x.fc); if (bg && bg !== "#ffffff") s.bg = bg; }
    return Object.keys(s).length ? s : null;
  };
  const styleCache = new Map(), sty = (xf) => { if (!styleCache.has(xf)) styleCache.set(xf, styleOf(xf)); return styleCache.get(xf); };
  const epoch = date1904 ? 1462 : 0;
  const out = [], wbNames = {}, localNames = [];
  const fctx = { row: 0, col: 0, shared: false, sheetNames: nameOfIdx, own: -1, xti: xtiTab, names: defNames.map((n) => n.name), externNames };
  for (const n of defNames) {
    if (!n.name || !n.cce) continue;
    try { const ref = decompile(n.d, n.off, n.cce, fctx); if (n.itab) localNames.push({ sheet: n.itab - 1, name: n.name, ref }); else wbNames[n.name] = ref; } catch { /* nom non converti */ }
  }

  for (const [si, sh] of sheets.entries()) {
    if (sh.type !== 0 && sh.type !== 2) continue;
    const start = recs.findIndex((r) => r.at === sh.pos); if (start < 0) continue;
    const sheet = emptySheet(sh.name); sheet.merges = []; sheet.xcharts = [];
    const ctx = { own: si, names: nameOfIdx, xti: xtiTab, ext };
    let anchor = null, pendingStr = null, depth = 0, lastF = null, cfGroup = null;
    sheet.cf = [];
    const formulas = [], shared = {};
    const colPx = (c) => sheet.colW[colName(c)] || 64, rowPx = (r) => (sheet.rowH && sheet.rowH[r]) || 20;
    for (let k = start; k < recs.length; k++) {
      const r = recs[k], d = r.d;
      if (r.id === 0x809) {
        const dt = u16(d, 2);
        if (dt === 0x20 || (sh.type === 2 && k === start)) {
          const sub = []; let dd = 0, e = k;
          for (; e < recs.length; e++) { sub.push(recs[e]); if (recs[e].id === 0x809) dd++; if (recs[e].id === 0x0a && --dd === 0) break; }
          let c = null; try { c = parseChartStream(sub, ctx); } catch { c = null; }
          if (c) {
            const a = anchor;
            let w = 560, h = 340, from = { c: 0, r: 0, x: 0, y: 0 };
            if (a) {
              from = { c: a.c1, r: a.r1, x: Math.round(a.dx1 / 1024 * colPx(a.c1)), y: Math.round(a.dy1 / 256 * rowPx(a.r1)) };
              let x2 = 0; for (let q = a.c1; q < a.c2; q++) x2 += colPx(q); x2 += Math.round(a.dx2 / 1024 * colPx(a.c2)) - from.x;
              let y2 = 0; for (let q = a.r1; q < a.r2; q++) y2 += rowPx(q); y2 += Math.round(a.dy2 / 256 * rowPx(a.r2)) - from.y;
              w = Math.max(160, x2); h = Math.max(120, y2);
            }
            sheet.xcharts.push({ ...c, from, w, h });
          }
          anchor = null; k = e; continue;
        }
        if (k !== start) depth++;
      } else if (r.id === 0x0a) { if (depth-- === 0) break; }
      else if (r.id === 0xec) {
        const dd = r.d; for (let o = 0; o + 8 <= dd.length; o++) if (u16(dd, o + 2) === 0xf010 && u32(dd, o + 4) >= 18 && o + 8 + 18 <= dd.length) {
          const q = o + 8; anchor = { c1: u16(dd, q + 2), dx1: u16(dd, q + 4), r1: u16(dd, q + 6), dy1: u16(dd, q + 8), c2: u16(dd, q + 10), dx2: u16(dd, q + 12), r2: u16(dd, q + 14), dy2: u16(dd, q + 16) }; break;
        }
      } else if (r.id === 0x7d) { const px = Math.round(u16(d, 4) / 256 * 7 + 5); for (let c = u16(d, 0); c <= Math.min(u16(d, 2), MAX_COLS - 1); c++) sheet.colW[colName(c)] = px; }
      else if (r.id === 0x208) { const hgt = u16(d, 6); if (!(hgt & 0x8000) && hgt) { sheet.rowH = sheet.rowH || {}; sheet.rowH[u16(d, 0)] = Math.round(hgt / 15); } }
      else if (r.id === 0xe5) { const n = u16(d, 0); for (let q = 0; q < n; q++) { const o = 2 + q * 8, a = addr(u16(d, o), u16(d, o + 4)), b = addr(u16(d, o + 2), u16(d, o + 6)); if (a !== b) sheet.merges.push(`${a}:${b}`); } }
      else {
        const put = (row, col, v, xf) => {
          if (row >= MAX_ROWS || col >= MAX_COLS || v === "" || v == null) return;
          const s = sty(xf); if (epoch && typeof v === "number" && (s?.nf === "d" || s?.nf === "dt")) v += epoch;
          const cell = { v: typeof v === "string" && /^[=']/.test(v) ? "'" + v : v }; if (s) cell.s = { ...s };
          sheet.cells[addr(row, col)] = cell;
        };
        if (r.id === 0x203) put(u16(d, 0), u16(d, 2), f64(d, 6), u16(d, 4));
        else if (r.id === 0x27e) put(u16(d, 0), u16(d, 2), decodeRk(u32(d, 6)), u16(d, 4));
        else if (r.id === 0xbd) { const c0 = u16(d, 2), n = (d.length - 6) / 6; for (let q = 0; q < n; q++) put(u16(d, 0), c0 + q, decodeRk(u32(d, 4 + q * 6 + 2)), u16(d, 4 + q * 6)); }
        else if (r.id === 0xfd) put(u16(d, 0), u16(d, 2), sst[u32(d, 6)] ?? "", u16(d, 4));
        else if (r.id === 0x204) put(u16(d, 0), u16(d, 2), plainStr(d, 6, true).s, u16(d, 4));
        else if (r.id === 0x205) put(u16(d, 0), u16(d, 2), d[7] ? (ERR[d[6]] || "#VALUE!") : !!d[6], u16(d, 4));
        else if (r.id === 0x1b0) { const n = u16(d, 12), rg = []; for (let q = 0; q < n; q++) { const b = 14 + q * 8; rg.push(`${addr(u16(d, b), u16(d, b + 4))}:${addr(u16(d, b + 2), u16(d, b + 6))}`); } cfGroup = { ranges: rg, top: { row: u16(d, 14), col: u16(d, 18) } }; }
        else if (r.id === 0x1b1 && cfGroup) {
          try {
            const ct = d[0], op = d[1], c1 = u16(d, 2), c2 = u16(d, 4), fl = u32(d, 6), fEnd = d.length - c1 - c2, dxf = {};
            let o = 12;
            const hasFont = !!(fl & 0x04000000), hasBorder = !!(fl & 0x10000000), hasPat = !!(fl & 0x20000000);
            if (hasFont) { if (u32(d, o + 68) & 2) dxf.i = 1; if (u16(d, o + 72) >= 700) dxf.b = 1; const ic = u32(d, o + 80); if (ic !== 0xffffffff && ic !== 0x7fff) { const col = color(ic); if (col) dxf.fg = col; } o += 118; }
            if (hasBorder) o += 8;
            if (hasPat) { const pt = u16(d, o) >> 10, cc = u16(d, o + 2); if (pt) { const col = color(cc & 0x7f) || color((cc >> 7) & 0x3f); const bk = color((cc >> 7) & 0x7f); const pick = pt === 1 ? (cc & 0x7f) : (cc >> 7) & 0x7f; const used = color(pick) || col || bk; if (used) dxf.bg = used; } o += 4; }
            const c = { ...fctx, own: si, row: cfGroup.top.row, col: cfGroup.top.col, shared: true };
            const f1 = c1 ? decompile(d, fEnd, c1, c) : null, f2 = c2 ? decompile(d, fEnd + c1, c2, c) : null;
            if (ct === 2) sheet.cf.push({ ranges: cfGroup.ranges, type: "expression", f: [f1], dxf, pri: sheet.cf.length + 1 });
            else if (ct === 1) { const opn = { 1: "between", 2: "notBetween", 3: "equal", 4: "notEqual", 5: "greaterThan", 6: "lessThan", 7: "greaterThanOrEqual", 8: "lessThanOrEqual" }[op]; if (opn) sheet.cf.push({ ranges: cfGroup.ranges, type: "cellIs", op: opn, f: f2 != null ? [f1, f2] : [f1], dxf, pri: sheet.cf.length + 1 }); }
          } catch { /* règle non convertie */ }
        }
        else if (r.id === 0x4bc && lastF) shared[`${lastF.row},${lastF.col}`] = { d, r1: u16(d, 0), r2: u16(d, 2), c1: d[4], c2: d[5], cce: u16(d, 8) };
        else if (r.id === 0x06) {
          lastF = { row: u16(d, 0), col: u16(d, 2) }; formulas.push({ ...lastF, d });
          if (d[6] === 0 && d[12] === 0xff && d[13] === 0xff) pendingStr = { row: u16(d, 0), col: u16(d, 2), xf: u16(d, 4) };
          else if (d[12] === 0xff && d[13] === 0xff) { if (d[6] === 1) put(u16(d, 0), u16(d, 2), !!d[8], u16(d, 4)); else if (d[6] === 2) put(u16(d, 0), u16(d, 2), ERR[d[8]] || "#VALUE!", u16(d, 4)); }
          else put(u16(d, 0), u16(d, 2), f64(d, 6), u16(d, 4));
        } else if (r.id === 0x207 && pendingStr) { put(pendingStr.row, pendingStr.col, plainStr(d, 0, true).s, pendingStr.xf); pendingStr = null; }
      }
    }
    for (const f of formulas) {
      const cce = u16(f.d, 20); if (!cce) continue;
      try {
        let txt;
        if (f.d[22] === 0x01) {
          const sh = shared[`${u16(f.d, 23)},${u16(f.d, 25)}`]; if (!sh) continue;
          txt = decompile(sh.d, 10, sh.cce, { ...fctx, own: si, row: f.row, col: f.col, shared: true });
        } else txt = decompile(f.d, 22, cce, { ...fctx, own: si, row: f.row, col: f.col });
        const key = addr(f.row, f.col), c = sheet.cells[key] || {}; c.v = "=" + txt; sheet.cells[key] = c;
      } catch { /* jeton non géré : on garde la valeur en cache */ }
    }
    if (!sheet.merges.length) delete sheet.merges;
    if (!sheet.cf.length) delete sheet.cf;
    out.push(sheet);
  }
  if (!out.length) throw new Error("classeur .xls vide");
  return { version: 1, active: 0, sheets: out, names: wbNames, localNames, tables: [], date1904 };
}
