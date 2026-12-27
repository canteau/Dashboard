// Actions du Tableur sur la sélection (menu Outils et clic droit) : transformations, texte, structure, totaux.
// Fonctions pures : `run(id, s, sel, ctx)` modifie la feuille `s` (copie déjà faite par l'appelant) et renvoie true si quelque chose a changé.
// ctx = { val(r, c) : valeur calculée, arg, arg2, parseLiteral, shiftFormula, colName, addr }.
// Sur une cellule-formule, une transformation enveloppe la formule (=ARRONDI(<formule>)) au lieu de la figer.

const noAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const proper = (t) => t.toLowerCase().replace(/(^|[^\p{L}\d'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const isFormula = (v) => typeof v === "string" && v[0] === "=" && v.length > 1;
const q = (t) => `"${String(t).replace(/"/g, '""')}"`;
const numArg = (a, d = 0) => { const n = parseFloat(String(a ?? "").replace(",", ".")); return Number.isFinite(n) ? n : d; };
const rnd = (x, d) => { const p = 10 ** d; return Math.round((x + Math.sign(x) * Number.EPSILON * Math.abs(x)) * p) / p; };

// id -> { js(valeur, arg) | undefined si non applicable, fx(formule, arg) -> formule enveloppée, kind: "n" (nombres) | "t" (texte) }
const OPS = {
  int: { kind: "n", js: (v) => Math.floor(v), fx: (f) => `=INT(${f})` },
  trunc: { kind: "n", js: (v) => Math.trunc(v), fx: (f) => `=TRUNC(${f})` },
  round: { kind: "n", js: (v, a) => rnd(v, numArg(a, 0)), fx: (f, a) => `=ROUND(${f},${numArg(a, 0)})` },
  roundup: { kind: "n", js: (v, a) => { const p = 10 ** numArg(a, 0); return Math.sign(v) * Math.ceil(Math.abs(v) * p) / p; }, fx: (f, a) => `=ROUNDUP(${f},${numArg(a, 0)})` },
  rounddown: { kind: "n", js: (v, a) => { const p = 10 ** numArg(a, 0); return Math.sign(v) * Math.floor(Math.abs(v) * p) / p; }, fx: (f, a) => `=ROUNDDOWN(${f},${numArg(a, 0)})` },
  abs: { kind: "n", js: (v) => Math.abs(v), fx: (f) => `=ABS(${f})` },
  neg: { kind: "n", js: (v) => -v, fx: (f) => `=-(${f})` },
  mul: { kind: "n", js: (v, a) => v * numArg(a, 1), fx: (f, a) => `=(${f})*${numArg(a, 1)}` },
  add: { kind: "n", js: (v, a) => v + numArg(a, 0), fx: (f, a) => `=(${f})+${numArg(a, 0)}` },
  percent: { kind: "n", js: (v) => v / 100, fx: (f) => `=(${f})/100` },
  upper: { kind: "t", js: (v) => String(v).toUpperCase(), fx: (f) => `=UPPER(${f})` },
  lower: { kind: "t", js: (v) => String(v).toLowerCase(), fx: (f) => `=LOWER(${f})` },
  proper: { kind: "t", js: (v) => proper(String(v)), fx: (f) => `=PROPER(${f})` },
  trim: { kind: "t", js: (v) => String(v).replace(/\s+/g, " ").trim(), fx: (f) => `=TRIM(${f})` },
  clean: { kind: "t", js: (v) => String(v).replace(/[\u0000-\u001f\u007f]/g, ""), fx: (f) => `=CLEAN(${f})` },
  noaccent: { kind: "t", js: (v) => noAccent(String(v)) },
  prefix: { kind: "t", js: (v, a) => String(a ?? "") + v, fx: (f, a) => `=${q(a ?? "")}&${f}` },
  suffix: { kind: "t", js: (v, a) => v + String(a ?? ""), fx: (f, a) => `=${f}&${q(a ?? "")}` },
  replace: { kind: "t", js: (v, a, b) => (a ? String(v).split(a).join(b ?? "") : v), fx: (f, a, b) => `=SUBSTITUTE(${f},${q(a)},${q(b ?? "")})` },
};

export const OP_IDS = Object.keys(OPS);

function eachCell(sel, fn) { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) fn(r, c); }

export function run(id, s, sel, ctx) {
  const { val, addr, colName, parseLiteral } = ctx; const cells = s.cells; let changed = false;
  const put = (r, c, v) => { const k = addr(r, c), o = cells[k]; if ((v === "" || v == null) && !(o && o.s)) delete cells[k]; else cells[k] = { ...o, v: v ?? "" }; changed = true; };
  const empty = (v) => v == null || v === "";

  if (OPS[id]) {
    const op = OPS[id];
    eachCell(sel, (r, c) => {
      const o = cells[addr(r, c)]; if (!o || empty(o.v)) return;
      if (isFormula(o.v)) { if (op.fx) put(r, c, op.fx(o.v.slice(1), ctx.arg, ctx.arg2)); return; }
      const v = val(r, c); if (v == null || typeof v === "object") return;
      if (op.kind === "n") { const n = typeof v === "number" ? v : Number(String(v).replace(",", ".")); if (!Number.isFinite(n) || String(v).trim() === "") return; put(r, c, op.js(n, ctx.arg, ctx.arg2)); }
      else put(r, c, op.js(typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v, ctx.arg, ctx.arg2));
    });
    return changed;
  }

  switch (id) {
    case "tonum": // texte -> nombre (espaces, virgule décimale, symboles monétaires)
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || typeof o.v !== "string" || isFormula(o.v)) return; const t = o.v.replace(/[\s\u00a0€$£%]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."); if (t !== "" && Number.isFinite(Number(t))) put(r, c, Number(t)); });
      return changed;
    case "totext": // nombre -> texte (apostrophe de tête)
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || isFormula(o.v) || empty(o.v) || typeof o.v === "string" && o.v[0] === "'") return; put(r, c, "'" + o.v); });
      return changed;
    case "tovalue": // formules -> valeurs calculées
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || !isFormula(o.v)) return; const v = val(r, c); if (v && typeof v === "object") return; put(r, c, v ?? ""); });
      return changed;
    case "clear": eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o) return; if (o.s) cells[addr(r, c)] = { ...o, v: "" }; else delete cells[addr(r, c)]; changed = true; }); return changed;
    case "clearfmt": eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o?.s) return; const n = { ...o }; delete n.s; if (empty(n.v)) delete cells[addr(r, c)]; else cells[addr(r, c)] = n; changed = true; }); return changed;
    case "clearall": eachCell(sel, (r, c) => { if (cells[addr(r, c)]) { delete cells[addr(r, c)]; changed = true; } }); return changed;

    case "dedupe": { // supprime les lignes en double de la sélection (les suivantes sont vidées, les lignes restantes remontent)
      const seen = new Set(), keep = [];
      for (let r = sel.r1; r <= sel.r2; r++) {
        const row = []; for (let c = sel.c1; c <= sel.c2; c++) { const v = val(r, c); row.push(v == null ? "" : String(v).trim().toLowerCase()); }
        const k = JSON.stringify(row); if (row.every((x) => x === "") || seen.has(k)) continue; seen.add(k); keep.push(r);
      }
      return compact(keep);
    }
    case "rmblank": { // retire les lignes entièrement vides de la sélection
      const keep = []; for (let r = sel.r1; r <= sel.r2; r++) { let any = false; for (let c = sel.c1; c <= sel.c2; c++) if (!empty(val(r, c))) any = true; if (any) keep.push(r); }
      return compact(keep);
    }
    case "transpose": {
      const h = sel.r2 - sel.r1 + 1, w = sel.c2 - sel.c1 + 1, grid = [];
      for (let r = 0; r < h; r++) { grid.push([]); for (let c = 0; c < w; c++) grid[r].push(cells[addr(sel.r1 + r, sel.c1 + c)] || null); }
      eachCell({ r1: sel.r1, c1: sel.c1, r2: sel.r1 + Math.max(h, w) - 1, c2: sel.c1 + Math.max(h, w) - 1 }, (r, c) => delete cells[addr(r, c)]);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const o = grid[r][c]; if (!o) continue; cells[addr(sel.r1 + c, sel.c1 + r)] = isFormula(o.v) ? { ...o, v: ctx.shiftFormula(o.v, c - r, r - c) } : o; }
      return true;
    }
    case "concat": { // joint les colonnes de la sélection dans une formule, colonne libre à droite
      const sep = ctx.arg ?? " "; const col = sel.c2 + 1; if (col > 199) return false;
      for (let r = sel.r1; r <= sel.r2; r++) {
        const parts = []; for (let c = sel.c1; c <= sel.c2; c++) parts.push(`${colName(c)}${r + 1}`);
        put(r, col, "=" + parts.join(sep === "" ? "&" : `&${q(sep)}&`));
      }
      return true;
    }
    case "split": { // sépare le texte de la 1re colonne de la sélection en colonnes (à partir de cette colonne)
      const sep = ctx.arg || ","; for (let r = sel.r1; r <= sel.r2; r++) {
        const v = val(r, sel.c1); if (typeof v !== "string" || !v.includes(sep)) continue;
        v.split(sep).forEach((p, i) => { if (sel.c1 + i < 200) put(r, sel.c1 + i, parseLiteral(p.trim()) ?? p.trim()); });
      }
      return changed;
    }
    case "series": { // série linéaire à partir des deux premières valeurs (ou +1) de chaque colonne
      for (let c = sel.c1; c <= sel.c2; c++) {
        const a = val(sel.r1, c), b = sel.r2 > sel.r1 + 1 ? val(sel.r1 + 1, c) : null;
        if (typeof a !== "number") continue; const step = typeof b === "number" ? b - a : 1;
        for (let r = sel.r1 + (typeof b === "number" ? 2 : 1); r <= sel.r2; r++) put(r, c, a + step * (r - sel.r1));
      }
      return changed;
    }
    case "autosum": { // SOMME/MOYENNE/NB/MIN/MAX : sous chaque colonne de la sélection, ou à droite si une seule colonne n'est pas numérique
      const fn = ctx.arg || "SUM"; const oneRow = sel.r1 === sel.r2 && sel.c2 > sel.c1;
      if (oneRow) { put(sel.r1, sel.c2 + 1, `=${fn}(${colName(sel.c1)}${sel.r1 + 1}:${colName(sel.c2)}${sel.r1 + 1})`); return true; }
      for (let c = sel.c1; c <= sel.c2; c++) put(sel.r2 + 1, c, `=${fn}(${colName(c)}${sel.r1 + 1}:${colName(c)}${sel.r2 + 1})`);
      if (sel.c2 > sel.c1 && ctx.arg2 === "rows") for (let r = sel.r1; r <= sel.r2; r++) put(r, sel.c2 + 1, `=${fn}(${colName(sel.c1)}${r + 1}:${colName(sel.c2)}${r + 1})`);
      return true;
    }
    default: return false;
  }

  // Replace les lignes conservées vers le haut de la sélection ; les lignes libérées sont vidées (mise en forme comprise).
  function compact(keep) {
    const rows = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) row.push(cells[addr(r, c)] || null); rows.push(row); }
    if (keep.length === sel.r2 - sel.r1 + 1 && keep.every((r, i) => r === sel.r1 + i)) return false;
    eachCell(sel, (r, c) => delete cells[addr(r, c)]);
    keep.forEach((src, i) => rows[src - sel.r1].forEach((o, j) => { if (!o) return; cells[addr(sel.r1 + i, sel.c1 + j)] = isFormula(o.v) ? { ...o, v: ctx.shiftFormula(o.v, i - (src - sel.r1), 0) } : o; }));
    return true;
  }
}

// Masquer / afficher : la taille d'origine est mémorisée dans `s.hid` ; 1 px = masqué.
export function setHidden(s, axis, indices, hide, colName) {
  const key = (i) => (axis === "c" ? colName(i) : i), map = axis === "c" ? "colW" : "rowH";
  s[map] = { ...(s[map] || {}) }; s.hid = { c: { ...(s.hid?.c || {}) }, r: { ...(s.hid?.r || {}) } };
  for (const i of indices) {
    const k = key(i);
    if (hide) { if (s.hid[axis][k] == null) s.hid[axis][k] = s[map][k] ?? 0; s[map][k] = 1; }
    else if (s.hid[axis][k] != null) { if (s.hid[axis][k]) s[map][k] = s.hid[axis][k]; else delete s[map][k]; delete s.hid[axis][k]; }
    else if (s[map][k] === 1) delete s[map][k];
  }
}

// Largeur ajustée au contenu de la colonne.
export const autoWidth = (texts) => Math.max(48, Math.min(420, Math.round(texts.reduce((m, t) => Math.max(m, String(t).length), 1) * 7.2 + 18)));
