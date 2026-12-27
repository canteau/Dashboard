import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API, excelApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import DataChart from "./DataChart.jsx";
import XChart from "./XChart.jsx";
import { Soft } from "./Boundary.jsx";
import {
  addr, colName, parseAddr, makeEvaluator, setTextLocale, display, emptySheet, emptyWorkbook, usedBounds, currentRegion, shiftFormula, adjustFormula,
  renameSheetInFormula, isErr, NUMBER_FORMATS, FUNCTIONS, MAX_ROWS, MAX_COLS, parseLiteral, parseCsv, toCsv,
} from "./sheet/engine.js";
import { importFile, exportXlsxBytes, exportCsv, exportJson } from "./sheet/files.js";

// Tableur : formules (≈ 90 fonctions, noms français ou anglais), formats, graphiques (DataChart), import / export Excel, LibreOffice, CSV.
// Le classeur est enregistré par la Gateway (gateway/data/sheets/<id>.json), jamais dans le DOM ni envoyé ailleurs.

const ROW_H = 24, HEAD_W = 46, COL_W = 96, BUFFER = 3;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const norm = (a, b) => ({ r1: Math.min(a.r, b.r), r2: Math.max(a.r, b.r), c1: Math.min(a.c, b.c), c2: Math.max(a.c, b.c) });

export default function SheetTile({ sheetId }) {
  const { t, locale } = useI18n();
  const [wb, setWb] = useState(null);
  const [loadErr, setLoadErr] = useState(null);
  const [saved, setSaved] = useState("");
  const [anchor, setAnchor] = useState({ r: 0, c: 0 });
  const [focus, setFocus] = useState({ r: 0, c: 0 });
  const [edit, setEdit] = useState(null); // {text, from: "cell" | "bar"}
  const [view, setView] = useState({ top: 0, left: 0, w: 600, h: 300 });
  const [msg, setMsg] = useState("");
  const [showCharts, setShowCharts] = useState(false);
  const [menu, setMenu] = useState(null); // "export" | "fn"
  const undo = useRef([]), redo = useRef([]), clip = useRef(null), gridRef = useRef(null), fileRef = useRef(null), dirty = useRef(false), wbRef = useRef(null), editRef = useRef(null);

  // Chargement : on ne sauvegarde jamais avant d'avoir lu (sinon on écraserait le classeur).
  useEffect(() => {
    let off = false, tries = 0;
    const load = () => fetch(`${API}/api/sheets/${encodeURIComponent(sheetId)}`).then((r) => r.json()).then((j) => { if (!off) setWb(j && Array.isArray(j.sheets) && j.sheets.length ? j : emptyWorkbook()); })
      .catch(() => { if (off) return; if (++tries < 30) setTimeout(load, 2000); else setLoadErr(true); });
    load();
    return () => { off = true; };
  }, [sheetId]);
  wbRef.current = wb;
  editRef.current = edit;

  const flush = useCallback((keep) => {
    if (!dirty.current || !wbRef.current) return Promise.resolve();
    return fetch(`${API}/api/sheets/${encodeURIComponent(sheetId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wbRef.current), keepalive: !!keep })
      .then((r) => { if (!r.ok) throw new Error(); dirty.current = false; setSaved("ok"); }).catch(() => { setSaved("err"); setTimeout(() => flush(), 2000); });
  }, [sheetId]);
  useEffect(() => { if (!wb || !dirty.current) return; setSaved("…"); const id = setTimeout(() => flush(), 700); return () => clearTimeout(id); }, [wb, flush]);
  useEffect(() => { const f = () => flush(true); window.addEventListener("beforeunload", f); return () => { window.removeEventListener("beforeunload", f); f(); }; }, [flush]);

  const si = wb ? Math.min(wb.active || 0, wb.sheets.length - 1) : 0;
  const sh = wb?.sheets[si];
  const ev = useMemo(() => { setTextLocale(locale); return wb ? makeEvaluator(wb) : null; }, [wb, locale]);

  // Modification du classeur : l'ancien état part dans la pile d'annulation (les objets cellule ne sont jamais modifiés sur place).
  const commit = useCallback((fn, opts = {}) => {
    const cur = wbRef.current; if (!cur) return;
    const next = { ...cur, sheets: cur.sheets.slice() };
    const i = Math.min(cur.active || 0, cur.sheets.length - 1);
    next.sheets[i] = { ...cur.sheets[i], cells: { ...cur.sheets[i].cells } };
    const r = fn(next, next.sheets[i], i); if (r === false) return;
    undo.current.push(cur); if (undo.current.length > 60) undo.current.shift(); redo.current = [];
    dirty.current = true; setWb(next);
    void opts;
  }, []);
  const doUndo = () => { const p = undo.current.pop(); if (!p) return; redo.current.push(wbRef.current); dirty.current = true; setWb(p); };
  const doRedo = () => { const p = redo.current.pop(); if (!p) return; undo.current.push(wbRef.current); dirty.current = true; setWb(p); };

  const colW = (c) => sh?.colW?.[colName(c)] || COL_W;
  const sel = norm(anchor, focus);
  const cellAt = (r, c) => sh?.cells[addr(r, c)];
  const setRaw = (s, r, c, v) => { const k = addr(r, c), old = s.cells[k]; if ((v === "" || v == null) && !(old && old.s)) delete s.cells[k]; else s.cells[k] = { ...old, v: v ?? "" }; };
  const patchStyle = (s, r, c, p) => { const k = addr(r, c), old = s.cells[k] || { v: "" }; const st = { ...old.s, ...p }; for (const x of Object.keys(st)) if (st[x] == null || st[x] === "" || st[x] === 0) delete st[x]; s.cells[k] = { ...old, s: Object.keys(st).length ? st : undefined }; if (!s.cells[k].s) { delete s.cells[k].s; if (s.cells[k].v === "") delete s.cells[k]; } };
  const eachSel = (fn) => { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) fn(r, c); };

  // ---- géométrie / fenêtrage ----
  const offsets = useMemo(() => { const o = [0]; for (let c = 0; c < MAX_COLS; c++) o.push(o[c] + (sh?.colW?.[colName(c)] || COL_W)); return o; }, [sh?.colW]);
  const nRows = Math.min(MAX_ROWS, Math.max(100, usedBounds(sh || { cells: {} }).rows + 40));
  const c1 = Math.max(0, offsets.findIndex((x) => x > view.left) - 1 - BUFFER), c2 = Math.min(MAX_COLS - 1, (offsets.findIndex((x) => x > view.left + view.w) + BUFFER) || MAX_COLS - 1);
  const rowOff = useMemo(() => { const o = [0]; for (let r = 0; r < nRows; r++) o.push(o[r] + (sh?.rowH?.[r] || ROW_H)); return o; }, [sh?.rowH, nRows]);
  const rowAt = (y) => { let lo = 0, hi = nRows; while (lo < hi) { const m = (lo + hi) >> 1; if (rowOff[m + 1] <= y) lo = m + 1; else hi = m; } return lo; };
  const r1 = Math.max(0, rowAt(view.top) - BUFFER), r2 = Math.min(nRows - 1, rowAt(view.top + view.h) + BUFFER);
  const rowH = (r) => rowOff[r + 1] - rowOff[r];
  const rect = (rg) => { const [a, b] = rg.split(":"), p = parseAddr(a), q = parseAddr(b || a); return p && q ? norm(p, q) : null; };
  // Cellules fusionnées : ancre -> étendue ; cellules couvertes ignorées.
  const mergeInfo = useMemo(() => { const anchors = new Map(), covered = new Set(); for (const m of sh?.merges || []) { const R = rect(m); if (!R) continue; anchors.set(addr(R.r1, R.c1), R); for (let r = R.r1; r <= Math.min(R.r2, R.r1 + 300); r++) for (let c = R.c1; c <= Math.min(R.c2, R.c1 + 300); c++) if (r !== R.r1 || c !== R.c1) covered.add(addr(r, c)); } return { anchors, covered }; }, [sh?.merges]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfRules = useMemo(() => (sh?.cf || []).map((x) => ({ ...x, rects: x.ranges.map(rect).filter(Boolean) })).filter((x) => x.rects.length), [sh?.cf]); // eslint-disable-line react-hooks/exhaustive-deps
  const dvRules = useMemo(() => (sh?.dv || []).map((x) => ({ ...x, rects: x.ranges.map(rect).filter(Boolean) })), [sh?.dv]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = gridRef.current; if (!el) return; const f = () => setView({ top: el.scrollTop, left: el.scrollLeft, w: el.clientWidth, h: el.clientHeight }); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, [wb === null]);
  const reveal = (r, c) => {
    const el = gridRef.current; if (!el) return;
    const top = rowOff[r], left = offsets[c], bot = rowOff[r + 1], right = left + colW(c);
    if (top < el.scrollTop) el.scrollTop = top; else if (bot > el.scrollTop + el.clientHeight - ROW_H) el.scrollTop = bot - el.clientHeight + ROW_H;
    if (left < el.scrollLeft) el.scrollLeft = left; else if (right > el.scrollLeft + el.clientWidth - HEAD_W) el.scrollLeft = right - el.clientWidth + HEAD_W;
  };
  const moveTo = (r, c, extend) => {
    r = Math.max(0, Math.min(MAX_ROWS - 1, r)); c = Math.max(0, Math.min(MAX_COLS - 1, c));
    setFocus({ r, c }); if (!extend) setAnchor({ r, c }); reveal(r, c);
  };

  // ---- édition ----
  const rawOf = (r, c) => { const v = cellAt(r, c)?.v; return v == null ? "" : String(v); };
  const startEdit = (text, from = "cell") => setEdit({ text: text ?? rawOf(focus.r, focus.c), from });
  const finishEdit = (apply, dr = 0, dc = 0) => {
    const e = editRef.current; editRef.current = null;
    if (e && apply) {
      const { r, c } = focus, text = e.text;
      commit((_, s) => { setRaw(s, r, c, text); });
    }
    setEdit(null);
    if (dr || dc) moveTo(focus.r + dr, focus.c + dc, false);
    setTimeout(() => gridRef.current?.focus(), 0);
  };
  const formulaMode = edit && edit.text.startsWith("=") && /[=(,;+\-*/^&<>:]$/.test(edit.text);
  const insertRef = (text) => setEdit((e) => ({ ...e, text: e.text + text }));

  // ---- presse-papiers ----
  const selTsv = () => { const rows = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) { const v = ev.value(si, r, c); row.push(v == null ? "" : isErr(v) ? v.code : display(v, cellAt(r, c)?.s, locale)); } rows.push(row.join("\t")); } return rows.join("\n"); };
  const doCopy = (e, cut) => {
    if (edit) return;
    e.preventDefault();
    const cells = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) row.push(cellAt(r, c) || null); cells.push(row); }
    const tsv = selTsv(); clip.current = { cells, r: sel.r1, c: sel.c1, tsv };
    e.clipboardData.setData("text/plain", tsv);
    if (cut) commit((_, s) => eachSel((r, c) => { const o = s.cells[addr(r, c)]; if (o) { if (o.s) s.cells[addr(r, c)] = { ...o, v: "" }; else delete s.cells[addr(r, c)]; } }));
  };
  const doPaste = (e) => {
    if (edit) return;
    e.preventDefault();
    const txt = e.clipboardData.getData("text/plain");
    const own = clip.current && clip.current.tsv === txt;
    const { r, c } = { r: sel.r1, c: sel.c1 };
    commit((_, s) => {
      if (own) {
        clip.current.cells.forEach((row, i) => row.forEach((cell, j) => {
          const k = addr(r + i, c + j);
          if (!cell) { delete s.cells[k]; return; }
          const v = typeof cell.v === "string" && cell.v[0] === "=" ? shiftFormula(cell.v, r - clip.current.r, c - clip.current.c) : cell.v;
          s.cells[k] = { ...cell, v };
        }));
      } else {
        const rows = txt.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((l) => l.split("\t"));
        rows.forEach((row, i) => row.forEach((v, j) => setRaw(s, r + i, c + j, v)));
      }
    });
  };
  const fill = (dr, dc) => commit((_, s) => {
    if (dr) for (let c = sel.c1; c <= sel.c2; c++) { const src = s.cells[addr(sel.r1, c)]; for (let r = sel.r1 + 1; r <= sel.r2; r++) { if (src) s.cells[addr(r, c)] = { ...src, v: typeof src.v === "string" && src.v[0] === "=" ? shiftFormula(src.v, r - sel.r1, 0) : src.v }; else delete s.cells[addr(r, c)]; } }
    if (dc) for (let r = sel.r1; r <= sel.r2; r++) { const src = s.cells[addr(r, sel.c1)]; for (let c = sel.c1 + 1; c <= sel.c2; c++) { if (src) s.cells[addr(r, c)] = { ...src, v: typeof src.v === "string" && src.v[0] === "=" ? shiftFormula(src.v, 0, c - sel.c1) : src.v }; else delete s.cells[addr(r, c)]; } }
  });

  const style = (p) => commit((_, s) => eachSel((r, c) => patchStyle(s, r, c, p)));
  const toggle = (k) => style({ [k]: cellAt(focus.r, focus.c)?.s?.[k] ? 0 : 1 });

  // ---- structure : lignes / colonnes ----
  const adjustAll = (n0, axis, at, n) => {
    const name = wbRef.current.sheets[si].name;
    n0.sheets.forEach((s, i) => { if (i === si) return; s.cells = { ...s.cells }; for (const [k, cell] of Object.entries(s.cells)) if (typeof cell.v === "string" && cell.v[0] === "=") s.cells[k] = { ...cell, v: adjustFormula(cell.v, axis, at, n, s.name, name) }; });
  };
  const shiftCells = (axis, at, n) => commit((nb, s) => {
    const out = {};
    for (const [k, cell] of Object.entries(s.cells)) {
      const p = parseAddr(k); const v = axis === "r" ? p.r : p.c;
      let nv = v; if (v >= at) { if (n < 0 && v < at - n) continue; nv = v + n; }
      let cc = cell; if (typeof cell.v === "string" && cell.v[0] === "=") cc = { ...cell, v: adjustFormula(cell.v, axis, at, n, s.name, s.name) };
      out[axis === "r" ? addr(nv, p.c) : addr(p.r, nv)] = cc;
    }
    s.cells = out; adjustAll(nb, axis, at, n);
  });
  const insRow = () => shiftCells("r", sel.r1, sel.r2 - sel.r1 + 1), delRow = () => shiftCells("r", sel.r1, -(sel.r2 - sel.r1 + 1));
  const insCol = () => shiftCells("c", sel.c1, sel.c2 - sel.c1 + 1), delCol = () => shiftCells("c", sel.c1, -(sel.c2 - sel.c1 + 1));

  const sortSel = (dir) => commit((_, s) => {
    let reg = sel.r1 === sel.r2 ? currentRegion(s, focus.r, focus.c) : sel; if (!reg) return false;
    reg = reg.r1 != null ? reg : sel;
    const col = focus.c, num = (v) => (typeof v === "number" ? v : null);
    const valOf = (r) => ev.value(si, r, col);
    const first = valOf(reg.r1), second = reg.r2 > reg.r1 ? valOf(reg.r1 + 1) : null;
    const header = typeof first === "string" && num(second) != null;
    const rows = []; for (let r = reg.r1 + (header ? 1 : 0); r <= reg.r2; r++) rows.push(r);
    const sorted = [...rows].sort((a, b) => { const x = valOf(a), y = valOf(b); const ex = x == null || x === "", ey = y == null || y === ""; if (ex || ey) return ex - ey; const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), locale, { numeric: true }); return dir * d; });
    const old = rows.map((r) => { const o = {}; for (let c = reg.c1; c <= reg.c2; c++) o[c] = s.cells[addr(r, c)]; return o; });
    sorted.forEach((src, i) => { for (let c = reg.c1; c <= reg.c2; c++) { const cell = old[rows.indexOf(src)][c], k = addr(rows[i], c); if (cell) s.cells[k] = cell; else delete s.cells[k]; } });
  });

  // ---- feuilles ----
  const setActive = (i) => { setWb((w) => ({ ...w, active: i })); dirty.current = true; setAnchor({ r: 0, c: 0 }); setFocus({ r: 0, c: 0 }); setEdit(null); };
  const addSheet = () => commit((nb) => { let n = nb.sheets.length + 1; while (nb.sheets.some((s) => s.name === `Feuille ${n}`)) n++; nb.sheets.push(emptySheet(`Feuille ${n}`)); nb.active = nb.sheets.length - 1; });
  const renameSheet = (i) => {
    const old = wb.sheets[i].name, name = (window.prompt(t("Nom de la feuille"), old) || "").trim().slice(0, 31);
    if (!name || name === old || wb.sheets.some((s, j) => j !== i && s.name.toLowerCase() === name.toLowerCase()) || /[[\]:*?/\\]/.test(name)) return;
    commit((nb) => { nb.sheets[i] = { ...nb.sheets[i], name }; nb.sheets.forEach((s, j) => { s.cells = { ...s.cells }; for (const [k, cell] of Object.entries(s.cells)) if (typeof cell.v === "string" && cell.v[0] === "=") s.cells[k] = { ...cell, v: renameSheetInFormula(cell.v, old, name) }; void j; }); });
  };
  const delSheet = (i) => { if (wb.sheets.length < 2 || !window.confirm(t("Supprimer la feuille « {name} » ?", { name: wb.sheets[i].name }))) return; commit((nb) => { nb.sheets.splice(i, 1); nb.active = Math.min(nb.active || 0, nb.sheets.length - 1); }); };

  // ---- graphiques ----
  const rangeRows = (rg) => {
    const m = /^\s*(?:'?([^'!]+)'?!)?\$?([A-Za-z]+\$?\d+)(?::\$?([A-Za-z]+\$?\d+))?\s*$/.exec(rg || ""); if (!m) return [];
    const a = parseAddr(m[2]), b = parseAddr(m[3] || m[2]); if (!a || !b) return [];
    const si = m[1] ? ev.sheetIdx(m[1]) : wb.active || 0; if (si < 0) return [];
    const R = norm(a, b), head = [];
    for (let c = R.c1; c <= R.c2; c++) { const v = ev.value(si, R.r1, c); head.push(v == null || v === "" ? colName(c) : String(isErr(v) ? v.code : v)); }
    const rows = [];
    for (let r = R.r1 + 1; r <= R.r2 && rows.length < 500; r++) { const o = {}; head.forEach((h, j) => { const v = ev.value(si, r, R.c1 + j); if (v != null && v !== "") o[h] = isErr(v) ? v.code : String(v); }); if (Object.keys(o).length) rows.push(o); }
    return rows;
  };
  const addChart = () => {
    const reg = sel.r1 === sel.r2 && sel.c1 === sel.c2 ? currentRegion(sh, focus.r, focus.c) : sel;
    const rg = reg ? `${addr(reg.r1, reg.c1)}:${addr(reg.r2, reg.c2)}` : "A1:B10";
    commit((_, s) => { s.charts = [...(s.charts || []), { id: Date.now().toString(36), range: rg, cfg: {} }]; }); setShowCharts(true);
  };
  const patchChart = (id, p) => commit((_, s) => { s.charts = s.charts.map((x) => (x.id === id ? { ...x, ...p } : x)); });

  // ---- fichiers ----
  // Impression : tableau de la feuille active (fusions, bordures, couleurs) + graphiques ouverts, dans un cadre masqué.
  const doPrint = () => {
    const B = usedBounds(sh); if (!B.rows) return note(t("Feuille vide : rien à imprimer"));
    const merged = new Map(); for (const m of sh.merges || []) { const R = rect(m); if (R) merged.set(addr(R.r1, R.c1), R); }
    const covered = new Set(); for (const R of merged.values()) for (let r = R.r1; r <= R.r2; r++) for (let c = R.c1; c <= R.c2; c++) if (r !== R.r1 || c !== R.c1) covered.add(addr(r, c));
    const esc = (x) => String(x).replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[ch]));
    let html = "<table>" + "<colgroup>" + Array.from({ length: B.cols }, (_, c) => `<col style="width:${colW(c)}px">`).join("") + "</colgroup>";
    for (let r = 0; r < B.rows; r++) {
      html += `<tr style="height:${sh.rowH?.[r] || ROW_H}px">`;
      for (let c = 0; c < B.cols; c++) {
        const k = addr(r, c); if (covered.has(k)) continue;
        const cell = cellAt(r, c), v = cell || ev.hasSpill(si, r, c) ? ev.value(si, r, c) : null, M = merged.get(k), s = { ...cell?.s, ...cfStyle(r, c, v) }, bd = s.bd || {};
        const al = s.al === "l" ? "left" : s.al === "c" ? "center" : s.al === "r" ? "right" : typeof v === "number" ? "right" : "left";
        const st = `text-align:${al};vertical-align:${s.va === "t" ? "top" : s.va === "m" ? "middle" : "bottom"};${s.b ? "font-weight:700;" : ""}${s.i ? "font-style:italic;" : ""}${s.sz ? `font-size:${s.sz}px;` : ""}${s.bg ? `background:${s.bg};` : ""}${s.fg ? `color:${s.fg};` : ""}${bd.t ? `border-top:1px solid ${bd.t};` : ""}${bd.r ? `border-right:1px solid ${bd.r};` : ""}${bd.b ? `border-bottom:1px solid ${bd.b};` : ""}${bd.l ? `border-left:1px solid ${bd.l};` : ""}${s.w ? "white-space:pre-wrap;" : "white-space:nowrap;"}`;
        html += `<td${M ? ` colspan="${M.c2 - M.c1 + 1}" rowspan="${M.r2 - M.r1 + 1}"` : ""} style="${st}">${v == null ? "" : esc(display(v, s, locale))}</td>`;
      }
      html += "</tr>";
    }
    html += "</table>";
    const charts = showCharts ? [...document.querySelectorAll(".sh-chart")].map((n) => `<div class="pc">${n.querySelector(".dc")?.outerHTML || ""}</div>`).join("") : "";
    const css = [...document.styleSheets].map((ss) => { try { return [...ss.cssRules].map((x) => x.cssText).join("\n"); } catch { return ""; } }).join("\n");
    const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;left:-9999px;width:1100px;height:800px;border:0";
    document.body.appendChild(fr);
    const d = fr.contentDocument; d.open();
    d.write(`<!doctype html><html data-theme="${document.documentElement.dataset.theme || ""}"><head><meta charset="utf-8"><title>${esc(sh.name)}</title><style>${css}</style><style>
      @page{size:landscape;margin:10mm} html,body{background:#fff!important;color:#111!important;margin:0;font:12px sans-serif;overflow:visible!important;height:auto!important}
      table{border-collapse:collapse;table-layout:fixed} td{border:1px solid #d6d6d6;padding:0 5px;overflow:hidden;height:inherit} .pc{margin:14px 0;page-break-inside:avoid;max-width:900px}</style></head><body>${html}${charts}</body></html>`);
    d.close();
    setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 4000); }, 400);
  };
  const note = (m) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };
  const empty = !wb || wb.sheets.every((s) => !Object.keys(s.cells).length);
  const doImport = async (file) => {
    if (!file) return;
    try {
      if (!empty && !window.confirm(t("Remplacer le classeur actuel par « {name} » ? (annulable avec Ctrl+Z)", { name: file.name }))) return;
      const nb = await importFile(file); nb.fileName = file.name;
      nb.sheets = nb.sheets.map((s) => ({ ...emptySheet(s.name), ...s })); if (!nb.sheets.length) throw new Error(t("classeur vide"));
      undo.current.push(wbRef.current); redo.current = []; dirty.current = true; setWb({ ...nb, active: 0 }); setAnchor({ r: 0, c: 0 }); setFocus({ r: 0, c: 0 });
      note(t("Importé : {n} feuille(s)", { n: nb.sheets.length }));
    } catch (e) { note(t("Import impossible : {m}", { m: e.message })); }
  };
  // ---- dossier Excel du Dashboard (gateway/data/excel, sauvegardé et restauré avec les réglages) ----
  const [xlFiles, setXlFiles] = useState(null), [xlName, setXlName] = useState("");
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
  const xlRefresh = () => excelApi.list().then(setXlFiles).catch((e) => { setXlFiles([]); note(t("Dossier Excel indisponible : {m}", { m: e.message })); });
  const openXl = (e) => { e.stopPropagation(); const o = menu === "xl" ? null : "xl"; setMenu(o); if (o) { setXlName((n) => n || (wb?.fileName || sh?.name || "classeur").replace(/\.[A-Za-z]+$/, "")); xlRefresh(); } };
  const xlSave = async () => {
    const base = (xlName || "classeur").replace(/\.(xlsx|xltx|ods|ots|csv)$/i, "");
    try { await excelApi.save(`${base}.xlsx`, b64(exportXlsxBytes(wb))); note(t("Enregistré dans le dossier Excel : {n}", { n: `${base}.xlsx` })); xlRefresh(); }
    catch (e) { note(t("Enregistrement impossible : {m}", { m: e.message })); }
  };
  const xlFile = async (name) => { const r = await excelApi.get(name); return new File([fromB64(r.data)], name); };
  const xlOpen = async (name) => { setMenu(null); try { await doImport(await xlFile(name)); } catch (e) { note(t("Import impossible : {m}", { m: e.message })); } };
  const xlDownload = async (name) => { try { const f = await xlFile(name); download(f, name, f.type || "application/octet-stream"); } catch (e) { note(t("Téléchargement impossible : {m}", { m: e.message })); } };
  const xlRemove = async (name) => { if (!window.confirm(t("Supprimer « {name} » du dossier Excel ?", { name }))) return; try { await excelApi.remove(name); xlRefresh(); } catch (e) { note(t("Suppression impossible : {m}", { m: e.message })); } };
  const download = (data, name, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const doExport = (kind) => {
    setMenu(null); const base = (sh.name || "tableur").replace(/[^\w-]+/g, "_");
    try {
      if (kind === "xlsx") download(exportXlsxBytes(wb), `${base}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      else if (kind === "csv") download(exportCsv(wb, si), `${base}.csv`, "text/csv;charset=utf-8");
      else download(exportJson(wb), `${base}.json`, "application/json");
    } catch (e) { note(t("Export impossible : {m}", { m: e.message })); }
  };

  // ---- clavier ----
  const onKey = (e) => {
    if (edit) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && k.toLowerCase() === "k") return; // palette de recherche globale
    const nav = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
    if (nav) { e.preventDefault(); if (mod) { const R = currentRegion(sh, focus.r, focus.c); if (R) return moveTo(nav[0] < 0 ? R.r1 : nav[0] > 0 ? R.r2 : focus.r, nav[1] < 0 ? R.c1 : nav[1] > 0 ? R.c2 : focus.c, e.shiftKey); } return moveTo(focus.r + nav[0], focus.c + nav[1], e.shiftKey); }
    if (mod) {
      const x = k.toLowerCase();
      if (x === "z") { e.preventDefault(); return e.shiftKey ? doRedo() : doUndo(); }
      if (x === "y") { e.preventDefault(); return doRedo(); }
      if (x === "b") { e.preventDefault(); return toggle("b"); }
      if (x === "i") { e.preventDefault(); return toggle("i"); }
      if (x === "d") { e.preventDefault(); return fill(1, 0); }
      if (x === "r") { e.preventDefault(); return fill(0, 1); }
      if (x === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); const b = usedBounds(sh); return setFocus({ r: Math.max(0, b.rows - 1), c: Math.max(0, b.cols - 1) }); }
      return;
    }
    if (k === "Enter") { e.preventDefault(); return e.shiftKey ? moveTo(focus.r - 1, focus.c) : (startEdit(), undefined); }
    if (k === "F2") { e.preventDefault(); return startEdit(); }
    if (k === "Tab") { e.preventDefault(); return moveTo(focus.r, focus.c + (e.shiftKey ? -1 : 1)); }
    if (k === "Delete" || k === "Backspace") { e.preventDefault(); return commit((_, s) => eachSel((r, c) => { const o = s.cells[addr(r, c)]; if (o) { if (o.s) s.cells[addr(r, c)] = { ...o, v: "" }; else delete s.cells[addr(r, c)]; } })); }
    if (k === "Home") { e.preventDefault(); return moveTo(e.ctrlKey ? 0 : focus.r, 0, e.shiftKey); }
    if (k === "PageDown") { e.preventDefault(); return moveTo(focus.r + 15, focus.c, e.shiftKey); }
    if (k === "PageUp") { e.preventDefault(); return moveTo(focus.r - 15, focus.c, e.shiftKey); }
    if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
  };
  const onEditKey = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); finishEdit(true, e.shiftKey ? -1 : 1, 0); }
    else if (e.key === "Tab") { e.preventDefault(); finishEdit(true, 0, e.shiftKey ? -1 : 1); }
    else if (e.key === "Escape") { e.preventDefault(); finishEdit(false); }
  };

  // ---- souris ----
  const drag = useRef(false);
  const cellDown = (e, r, c) => {
    if (e.button !== 0) return;
    if (formulaMode) { e.preventDefault(); insertRef(addr(r, c)); return; }
    if (edit) finishEdit(true);
    drag.current = true; moveTo(r, c, e.shiftKey);
    const up = () => { drag.current = false; window.removeEventListener("pointerup", up); }; window.addEventListener("pointerup", up);
    setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0);
  };
  const cellEnter = (r, c) => { if (drag.current) { setFocus({ r, c }); } };
  const resizeCol = (e, c) => {
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, w0 = colW(c);
    const mv = (ev2) => { const w = Math.max(30, Math.min(600, w0 + ev2.clientX - x0)); setWb((cur) => ({ ...cur, sheets: cur.sheets.map((s, i) => (i === si ? { ...s, colW: { ...s.colW, [colName(c)]: w } } : s)) })); dirty.current = true; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };

  // ---- statistiques de la sélection ----
  const stats = useMemo(() => {
    if (!ev || (sel.r1 === sel.r2 && sel.c1 === sel.c2)) return null;
    let n = 0, sum = 0, cnt = 0, min = Infinity, max = -Infinity;
    for (let r = sel.r1; r <= Math.min(sel.r2, sel.r1 + 5000); r++) for (let c = sel.c1; c <= sel.c2; c++) { const v = ev.value(si, r, c); if (v != null && v !== "") cnt++; if (typeof v === "number") { n++; sum += v; min = Math.min(min, v); max = Math.max(max, v); } }
    return { n, sum, cnt, avg: n ? sum / n : 0, min, max };
  }, [ev, sel.r1, sel.r2, sel.c1, sel.c2, si]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadErr) return <p className="muted">{t("Impossible de lire le classeur (Gateway injoignable).")}</p>;
  if (!wb) return <p className="muted">{t("Chargement…")}</p>;

  const cur = cellAt(focus.r, focus.c);
  const barText = edit ? edit.text : rawOf(focus.r, focus.c);
  const fmt = (n) => (Number.isFinite(n) ? display(n, { nf: "th" }, locale) : "");
  const cfStyle = (r, c, v) => {
    let out = null;
    for (const x of cfRules) {
      const R = x.rects.find((q) => r >= q.r1 && r <= q.r2 && c >= q.c1 && c <= q.c2); if (!R) continue;
      const top = x.rects.reduce((m, q) => ({ r: Math.min(m.r, q.r1), c: Math.min(m.c, q.c1) }), { r: 1e9, c: 1e9 });
      let ok = false;
      if (x.type === "cellIs") { const w = ev.evalExpr(si, shiftFormula("=" + (x.f[0] || "0"), r - top.r, c - top.c), r, c); const d = typeof v === "number" && typeof w === "number" ? v - w : String(v ?? "").localeCompare(String(w ?? "")); ok = { equal: d === 0, notEqual: d !== 0, greaterThan: d > 0, lessThan: d < 0, greaterThanOrEqual: d >= 0, lessThanOrEqual: d <= 0 }[x.op] ?? false; }
      else if (x.f[0]) { const w = ev.evalExpr(si, shiftFormula("=" + x.f[0], r - top.r, c - top.c), r, c); ok = w === true || (typeof w === "number" && w !== 0); if (x.type === "containsBlanks") ok = ok || (v == null || v === ""); }
      else ok = x.type === "containsBlanks" ? v == null || v === "" : v != null && v !== "";
      if (ok) out = { ...x.dxf, ...out };
    }
    return out;
  };
  const dvOptions = (r, c) => {
    const x = dvRules.find((q) => q.rects.some((R) => r >= R.r1 && r <= R.r2 && c >= R.c1 && c <= R.c2)); if (!x) return null;
    if (x.list) return x.list;
    const m = /^(?:('?)([^'!]+)\1!)?\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(x.ref || ""); if (!m) return null;
    const i = m[2] ? ev.sheetIdx(m[2]) : si, a = parseAddr(m[3] + m[4]), b = parseAddr((m[5] || m[3]) + (m[6] || m[4])); if (i < 0 || !a || !b) return null;
    const out = []; for (let rr = a.r; rr <= b.r && out.length < 200; rr++) for (let cc = a.c; cc <= b.c; cc++) { const w = ev.value(i, rr, cc); if (w != null && w !== "") out.push(String(w)); } return out;
  };
  const drawCell = (r, c) => {
    const k = addr(r, c), cell = cellAt(r, c), editing = edit?.from === "cell" && focus.r === r && focus.c === c, M = mergeInfo.anchors.get(k);
    const inSel = r >= sel.r1 && r <= sel.r2 && c >= sel.c1 && c <= sel.c2, act = focus.r === r && focus.c === c;
    const w = M ? offsets[M.c2 + 1] - offsets[c] : colW(c), h = M ? rowOff[M.r2 + 1] - rowOff[r] : rowH(r);
    const base = { top: rowOff[r], left: offsets[c], width: w, height: h };
    if (!cell && !inSel && !editing && !M && !cfRules.length) return <div key={k} className="sh-c" style={{ ...base, lineHeight: `${h - 1}px` }} onPointerDown={(e) => cellDown(e, r, c)} onPointerEnter={() => cellEnter(r, c)} />;
    const v = cell || ev.hasSpill(si, r, c) ? ev.value(si, r, c) : null, s = { ...cell?.s, ...cfStyle(r, c, v) };
    const isNum = typeof v === "number", al = s.al === "l" ? "left" : s.al === "c" ? "center" : s.al === "r" ? "right" : isNum || isErr(v) ? "right" : "left";
    const bd = s.bd || {}, line = (x) => (x ? `1px solid ${x}` : undefined);
    const opts = act && !editing ? dvOptions(r, c) : null;
    // Comme Excel : un texte à gauche déborde sur les cellules voisines vides de la même ligne
    let spill = 0;
    if (!editing && !M && !s.w && typeof v === "string" && v !== "" && al === "left") {
      let e = c + 1;
      while (e < MAX_COLS && e < c + 40 && !mergeInfo.covered.has(addr(r, e)) && !mergeInfo.anchors.has(addr(r, e)) && ((cellAt(r, e)?.v ?? "") === "")) e++;
      if (e > c + 1) spill = offsets[e] - offsets[c] - 10;
    }
    return (
      <div key={k} className={`sh-c${inSel ? " sel" : ""}${act ? " act" : ""}${isErr(v) ? " err" : ""}${s.w ? " wrap" : ""}${spill ? " spill" : ""}`}
        style={{ ...base, lineHeight: s.w ? undefined : `${h - 1}px`, alignItems: s.va === "m" ? "center" : s.va === "t" ? "flex-start" : undefined, justifyContent: al === "center" ? "center" : al === "right" ? "flex-end" : undefined, textAlign: al,
          fontWeight: s.b ? 700 : undefined, fontStyle: s.i ? "italic" : undefined, fontSize: s.sz || undefined, background: s.bg || undefined, color: s.fg || undefined,
          borderTop: line(bd.t), borderRight: line(bd.r), borderBottom: line(bd.b), borderLeft: line(bd.l) }}
        onPointerDown={(e) => cellDown(e, r, c)} onPointerEnter={() => cellEnter(r, c)} onDoubleClick={() => startEdit()}>
        {editing ? <input className="sh-in" autoFocus value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} onKeyDown={onEditKey} onBlur={() => { if (!formulaMode) finishEdit(true); }} />
          : <span className="sh-t" style={spill ? { maxWidth: spill } : undefined}>{v == null ? "" : display(v, s, locale)}</span>}
        {opts && <select className="sh-dv" value="" title={t("Liste de choix")} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => { const x = e.target.value; commit((_, sh2) => { setRaw(sh2, r, c, x); }); }}>
          <option value="" disabled />{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>}
      </div>);
  };
  const cells = [], seen = new Set();
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const k = addr(r, c); if (mergeInfo.covered.has(k)) continue; seen.add(k); cells.push(drawCell(r, c)); }
  const images = (sh.images || []).map((im, i) => {
    if (!im.from) return null;
    const left = offsets[im.from.c] + im.from.x, top = rowOff[Math.min(im.from.r, nRows)] + im.from.y;
    const w = im.to ? offsets[im.to.c] + im.to.x - left : im.w, h = im.to ? rowOff[Math.min(im.to.r, nRows)] + im.to.y - top : im.h;
    return w > 4 && h > 4 ? <img key={`im${i}`} className="sh-img" src={im.src} alt="" draggable={false} style={{ left, top, width: w, height: h }} /> : null;
  });
  const xcharts = (sh.xcharts || []).map((xc, i) => {
    if (!xc.from) return null;
    const left = offsets[xc.from.c] + xc.from.x, top = rowOff[Math.min(xc.from.r, nRows)] + xc.from.y;
    const w = xc.to ? offsets[xc.to.c] + xc.to.x - left : xc.w, h = xc.to ? rowOff[Math.min(xc.to.r, nRows)] + xc.to.y - top : xc.h;
    return w > 60 && h > 50 ? <div key={`xc${i}`} className="sh-xchart" style={{ left, top, width: w, height: h }}><Soft label={t("Graphique")}><XChart chart={xc} ev={ev} si={si} w={w} h={h} /></Soft></div> : null;
  });
  for (const [k, R] of mergeInfo.anchors) if (!seen.has(k) && R.r1 <= r2 && R.r2 >= r1 && R.c1 <= c2 && R.c2 >= c1) cells.push(drawCell(R.r1, R.c1));
  const chartDock = showCharts && (
    <div className="sh-charts">
      {(sh.charts || []).map((ch) => (
        <div className="sh-chart" key={ch.id}>
          <div className="sh-chart-h"><span>{t("Plage")}</span><input value={ch.range} onChange={(e) => patchChart(ch.id, { range: e.target.value.toUpperCase() })} />
            <button className="sh-b" title={t("Supprimer le graphique")} onClick={() => commit((_, s) => { s.charts = s.charts.filter((x) => x.id !== ch.id); })}>×</button></div>
          <DataChart data={{ raw: rangeRows(ch.range), fromRaw: false }} config={ch.cfg} onConfig={(cfg) => patchChart(ch.id, { cfg })} />
        </div>))}
      {!(sh.charts || []).length && <p className="muted">{t("Sélectionne des cellules (la première ligne = les titres de colonnes) puis clique sur « Graphique ».")}</p>}
    </div>);

  return (
    <div className="sheet" onPointerDown={(e) => e.stopPropagation()} onClick={() => menu && setMenu(null)}>
      <div className="sh-tools">
        <button className="sh-b" title={t("Annuler (Ctrl+Z)")} onClick={doUndo}>↶</button>
        <button className="sh-b" title={t("Rétablir (Ctrl+Y)")} onClick={doRedo}>↷</button>
        <span className="sh-sep" />
        <button className={`sh-b${cur?.s?.b ? " on" : ""}`} title={t("Gras (Ctrl+B)")} onClick={() => toggle("b")}><b>G</b></button>
        <button className={`sh-b${cur?.s?.i ? " on" : ""}`} title={t("Italique (Ctrl+I)")} onClick={() => toggle("i")}><i>I</i></button>
        {["l", "c", "r"].map((a) => <button key={a} className={`sh-b${cur?.s?.al === a ? " on" : ""}`} title={t("Alignement")} onClick={() => style({ al: cur?.s?.al === a ? 0 : a })}>{a === "l" ? "⇤" : a === "c" ? "↔" : "⇥"}</button>)}
        <label className="sh-col" title={t("Couleur de fond")}>▩<input type="color" onChange={(e) => style({ bg: e.target.value })} /></label>
        <label className="sh-col" title={t("Couleur du texte")}>A<input type="color" onChange={(e) => style({ fg: e.target.value })} /></label>
        <button className="sh-b" title={t("Retirer fond et couleur")} onClick={() => style({ bg: 0, fg: 0 })}>⌫</button>
        <select className="sh-sel" value={cur?.s?.nf || "g"} title={t("Format des nombres")} onChange={(e) => style({ nf: e.target.value === "g" ? 0 : e.target.value })}>
          {NUMBER_FORMATS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
        </select>
        <span className="sh-sep" />
        <button className="sh-b" title={t("Trier A→Z (la colonne active)")} onClick={() => sortSel(1)}>A↓</button>
        <button className="sh-b" title={t("Trier Z→A")} onClick={() => sortSel(-1)}>Z↓</button>
        <button className="sh-b" title={t("Insérer une ligne")} onClick={insRow}>＋≡</button>
        <button className="sh-b" title={t("Supprimer la ligne")} onClick={delRow}>−≡</button>
        <button className="sh-b" title={t("Insérer une colonne")} onClick={insCol}>＋‖</button>
        <button className="sh-b" title={t("Supprimer la colonne")} onClick={delCol}>−‖</button>
        <span className="sh-sep" />
        <button className={`sh-b${showCharts ? " on" : ""}`} title={t("Ajouter un graphique d'après la sélection")} onClick={addChart}>📊 {t("Graphique")}</button>
        <button className={`sh-b${showCharts ? " on" : ""}`} title={t("Afficher / masquer les graphiques")} onClick={() => setShowCharts((v) => !v)}>▤</button>
        <span className="sh-sep" />
        <button className="sh-b" title={t("Importer Excel (.xlsx), LibreOffice (.ods), CSV ou JSON")} onClick={() => fileRef.current?.click()}>⤒ {t("Importer")}</button>
        <span className="sh-menu"><button className="sh-b" onClick={(e) => { e.stopPropagation(); setMenu(menu === "export" ? null : "export"); }}>⤓ {t("Exporter")} ▾</button>
          {menu === "export" && <div className="sh-pop">
            <button onClick={() => doExport("xlsx")}>{t("Excel (.xlsx) — toutes les feuilles")}</button>
            <button onClick={() => doExport("csv")}>{t("CSV — feuille active")}</button>
            <button onClick={() => doExport("json")}>{t("JSON — classeur complet")}</button></div>}</span>
        <span className="sh-menu"><button className="sh-b" title={t("Classeurs enregistrés dans le dossier Excel du Dashboard (sauvegardé et restauré)")} onClick={openXl}>🗂 {t("Dossier Excel")} ▾</button>
          {menu === "xl" && <div className="sh-pop sh-xl" onClick={(e) => e.stopPropagation()}>
            <div className="sh-xl-save"><input value={xlName} onChange={(e) => setXlName(e.target.value)} placeholder={t("Nom du classeur")} onKeyDown={(e) => e.key === "Enter" && xlSave()} /><button onClick={xlSave}>{t("Enregistrer")}</button></div>
            {xlFiles === null ? <div className="sh-xl-empty">…</div> : !xlFiles.length ? <div className="sh-xl-empty">{t("Aucun classeur dans le dossier Excel.")}</div>
              : xlFiles.map((f) => <div key={f.name} className="sh-xl-row"><span className="sh-xl-n" title={f.name}>{f.name}</span><span className="sh-xl-s">{Math.max(1, Math.round(f.size / 1024))} Ko</span>
                <button title={t("Ouvrir dans le tableur")} onClick={() => xlOpen(f.name)}>⤒</button><button title={t("Télécharger")} onClick={() => xlDownload(f.name)}>⤓</button><button title={t("Supprimer")} onClick={() => xlRemove(f.name)}>🗑</button></div>)}</div>}</span>
        <button className="sh-b" title={t("Imprimer la feuille active (et les graphiques affichés)")} onClick={doPrint}>🖨 {t("Imprimer")}</button>
        <input ref={fileRef} type="file" hidden accept=".xlsx,.xlsm,.xltx,.ods,.ots,.xls,.csv,.tsv,.txt,.json" onChange={(e) => { doImport(e.target.files[0]); e.target.value = ""; }} />
      </div>
      <div className="sh-bar">
        <input className="sh-name" value={`${colName(focus.c)}${focus.r + 1}`} readOnly title={t("Cellule active")} />
        <span className="sh-fx" title={`${t("Fonctions")} : ${FUNCTIONS.slice(0, 40).join(", ")}…`}>ƒx</span>
        <input className="sh-formula" value={barText} placeholder={t("Valeur ou formule, ex. =SOMME(A1:A10)")}
          onFocus={() => { if (!edit) startEdit(undefined, "bar"); }} onChange={(e) => setEdit({ text: e.target.value, from: "bar" })} onKeyDown={onEditKey} onBlur={() => { if (!formulaMode) finishEdit(true); }} />
      </div>
      <div className="sh-body">
        <div className="sh-grid" ref={gridRef} tabIndex={0} onKeyDown={onKey} onCopy={(e) => doCopy(e, false)} onCut={(e) => doCopy(e, true)} onPaste={doPaste}
          onScroll={(e) => setView((v) => ({ ...v, top: e.currentTarget.scrollTop, left: e.currentTarget.scrollLeft }))}>
          <div className="sh-canvas" style={{ width: HEAD_W + offsets[MAX_COLS] }}>
            <div className="sh-top" style={{ height: ROW_H }}>
              <div className="sh-corner" style={{ width: HEAD_W, height: ROW_H }} onClick={() => { setAnchor({ r: 0, c: 0 }); const b = usedBounds(sh); setFocus({ r: Math.max(0, b.rows - 1), c: Math.max(0, b.cols - 1) }); }} />
              <div className="sh-colh" style={{ width: offsets[MAX_COLS], height: ROW_H }}>
                {Array.from({ length: c2 - c1 + 1 }, (_, i) => c1 + i).map((c) => (
                  <div key={c} className={`sh-h${c >= sel.c1 && c <= sel.c2 ? " on" : ""}`} style={{ left: offsets[c], width: colW(c), height: ROW_H }} onClick={() => { setAnchor({ r: 0, c }); setFocus({ r: Math.max(0, usedBounds(sh).rows - 1), c }); }}>
                    {colName(c)}<i className="sh-rz" onPointerDown={(e) => resizeCol(e, c)} />
                  </div>))}
              </div>
            </div>
            <div className="sh-main">
              <div className="sh-rowh" style={{ width: HEAD_W, height: rowOff[nRows] }}>
                {Array.from({ length: r2 - r1 + 1 }, (_, i) => r1 + i).map((r) => <div key={r} className={`sh-h${r >= sel.r1 && r <= sel.r2 ? " on" : ""}`} style={{ top: rowOff[r], height: rowH(r), width: HEAD_W }}
                  onClick={() => { setAnchor({ r, c: 0 }); setFocus({ r, c: Math.max(0, usedBounds(sh).cols - 1) }); }}>{r + 1}</div>)}
              </div>
              <div className="sh-cells" style={{ width: offsets[MAX_COLS], height: rowOff[nRows] }}>{cells}{images}{xcharts}</div>
            </div>
          </div>
        </div>
        {chartDock}
      </div>
      <div className="sh-foot">
        <div className="sh-tabs">
          {wb.sheets.map((s, i) => <button key={i} className={`sh-tab${i === si ? " on" : ""}`} onClick={() => setActive(i)} onDoubleClick={() => renameSheet(i)} onContextMenu={(e) => { e.preventDefault(); delSheet(i); }}
            title={t("Double-clic : renommer · clic droit : supprimer")}>{s.name}</button>)}
          <button className="sh-tab add" title={t("Nouvelle feuille")} onClick={addSheet}>＋</button>
        </div>
        <span className="sh-stat">{msg || (stats ? `${t("Somme")} ${fmt(stats.sum)} · ${t("Moyenne")} ${fmt(stats.avg)} · ${t("Nb")} ${stats.cnt}${stats.n ? ` · min ${fmt(stats.min)} · max ${fmt(stats.max)}` : ""}` : "")}</span>
        <span className={`sh-save ${saved}`} title={saved === "err" ? t("Échec de l'enregistrement, nouvel essai…") : t("Enregistré dans le projet")}>{saved === "ok" ? "✓" : saved === "err" ? "⚠" : saved}</span>
      </div>
    </div>
  );
}
void cmp; void parseLiteral; void parseCsv; void toCsv;
