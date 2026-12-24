import { useId, useMemo } from "react";
import { useI18n } from "./i18n.jsx";

// Tableau + graphique construits à partir du JSON d'une réponse MCP (items[].fields : objets plats « clé -> texte »).
// Rien n'est codé en dur par MCP : les colonnes, leurs types (nombre / date / texte) et les valeurs viennent des données.
// Le réglage (filtres, type de graphique, colonnes) est enregistré dans la tuile (`tile.chart`).

const OPS = ["=", "≠", "<", "≤", ">", "≥", "~"]; // "~" = contient
const PALETTE_N = [1, 2, 3, 4, 5, 6, 7, 8];
const NUM = /^-?\d+([.,]\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;

// Aplatit une ligne JSON brute (profondeur 2) en champs « a.b » : objets {name|displayName|value|emailAddress} réduits à leur libellé,
// listes de scalaires jointes, nombres / booléens gardés tels quels (même logique que la Gateway, mais sur le JSON complet).
function flat(d, prefix = "", depth = 0, out = {}) {
  for (const [k, v] of Object.entries(d || {})) {
    const key = prefix + k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const label = v.name ?? v.displayName ?? v.value ?? v.emailAddress;
      if (label != null && typeof label !== "object") out[key] = String(label);
      else if (depth < 1) flat(v, key + ".", depth + 1, out);
    } else if (Array.isArray(v)) {
      if (v.length && v.every((x) => x === null || typeof x !== "object")) out[key] = v.join(", ");
    } else if (v !== null && v !== undefined && v !== "") out[key] = String(v);
  }
  return out;
}

const toNum = (v) => Number(String(v).replace(",", "."));
const toDate = (v) => Date.parse(String(v));

// Type d'une colonne déduit de ses valeurs non vides (80 % suffisent : une valeur isolée ne casse pas la colonne).
function typeOf(rows, col) {
  const vals = rows.map((r) => r[col]).filter((v) => v !== undefined && v !== "");
  if (!vals.length) return "text";
  const share = (re) => vals.filter((v) => re.test(String(v).trim())).length / vals.length;
  if (share(DATE) >= 0.8) return "date";
  if (share(NUM) >= 0.8) return "number";
  return "text";
}

const key = (type, v) => (type === "number" ? toNum(v) : type === "date" ? toDate(v) : String(v ?? "").toLowerCase());

function matches(row, f, types) {
  const raw = row[f.col];
  if (f.val === "" || f.val === undefined) return true;
  if (raw === undefined || raw === "") return false;
  if (f.op === "~") return String(raw).toLowerCase().includes(String(f.val).toLowerCase());
  const ty = types[f.col];
  const a = key(ty, raw), b = key(ty, f.val);
  if (typeof a === "number" && Number.isNaN(b)) return false;
  switch (f.op) {
    case "=": return a === b;
    case "≠": return a !== b;
    case "<": return a < b;
    case "≤": return a <= b;
    case ">": return a > b;
    case "≥": return a >= b;
    default: return true;
  }
}

// Regroupe par valeur de `x` ; la mesure est un comptage ou une somme / moyenne / min / max d'une colonne numérique.
function aggregate(rows, types, cfg) {
  const groups = new Map();
  for (const r of rows) {
    const g = r[cfg.x];
    if (g === undefined || g === "") continue;
    const label = types[cfg.x] === "date" ? String(g).slice(0, 10) : String(g);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(r);
  }
  let out = [...groups].map(([label, rs]) => {
    let value = rs.length;
    if (cfg.y && cfg.y !== "#") {
      const nums = rs.map((r) => toNum(r[cfg.y])).filter((n) => !Number.isNaN(n));
      value = !nums.length ? 0 : cfg.agg === "avg" ? nums.reduce((s, n) => s + n, 0) / nums.length
        : cfg.agg === "min" ? Math.min(...nums) : cfg.agg === "max" ? Math.max(...nums) : nums.reduce((s, n) => s + n, 0);
    }
    return { label, value };
  });
  if (cfg.type === "line") out.sort((a, b) => (types[cfg.x] === "number" ? toNum(a.label) - toNum(b.label) : a.label.localeCompare(b.label)));
  else out.sort((a, b) => b.value - a.value);
  if (cfg.type !== "line" && out.length > 10) { // pas plus de 10 parts / barres : le reste est regroupé
    const rest = out.slice(9).reduce((s, d) => s + d.value, 0);
    out = [...out.slice(0, 9), { label: "…", value: rest }];
  }
  return out;
}

const fmt = (n, loc) => new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(n);

const color = (i) => `var(--dc-${(i % 8) + 1})`; // palette fournie par le thème actif (style.css + theme-*.css)

// Courbe lissée (Catmull-Rom -> Bézier) passant par tous les points.
function smooth(pts) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("");
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function Donut({ data, loc, caption }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
  const R = 100, r = 62;
  let a0 = -Math.PI / 2;
  const pt = (rad, a) => `${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)}`;
  return (
    <svg viewBox="-110 -110 220 220" className="dc-svg dc-donut" role="img">
      {data.map((d, i) => {
        const frac = Math.max(0, d.value) / total, a1 = a0 + Math.min(frac, 0.9999) * 2 * Math.PI, big = frac > 0.5 ? 1 : 0;
        const path = `M${pt(R, a0)}A${R} ${R} 0 ${big} 1 ${pt(R, a1)}L${pt(r, a1)}A${r} ${r} 0 ${big} 0 ${pt(r, a0)}Z`;
        a0 = a1;
        return <path key={i} className="dc-arc" d={path} style={{ fill: color(i), animationDelay: `${i * 60}ms` }}><title>{`${d.label} : ${fmt(d.value, loc)} (${Math.round(frac * 100)} %)`}</title></path>;
      })}
      <text className="dc-center" y="2" textAnchor="middle" fontSize="26" fontWeight="700">{fmt(total, loc)}</text>
      <text className="dc-center-sub" y="20" textAnchor="middle" fontSize="10">{caption}</text>
    </svg>
  );
}

function Axes({ data, kind, loc }) {
  const uid = useId().replace(/:/g, "");
  const W = 340, H = 200, L = 44, B = 34, T = 16, R = 12;
  const max = Math.max(...data.map((d) => d.value), 0), min = kind === "line" ? Math.min(...data.map((d) => d.value), 0) : Math.min(...data.map((d) => d.value), 0);
  const span = max - min || 1;
  const x = (i) => L + (kind === "line" ? (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1)) : ((i + 0.5) * (W - L - R)) / data.length);
  const y = (v) => T + (H - T - B) * (1 - (v - min) / span);
  const step = Math.ceil(data.length / 6);
  const pts = data.map((d, i) => [Number(x(i).toFixed(1)), Number(y(d.value).toFixed(1))]);
  const base = y(Math.max(min, 0));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dc-svg dc-axes" role="img">
      <defs>
        {PALETTE_N.map((n) => <linearGradient key={n} id={`${uid}g${n}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style={{ stopColor: `var(--dc-${n})` }} stopOpacity=".95" /><stop offset="100%" style={{ stopColor: `var(--dc-${n})` }} stopOpacity={kind === "line" ? 0 : 0.55} /></linearGradient>)}
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => { const v = min + span * f; return <g key={f}><line className="dc-grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="dc-tick" x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="9">{fmt(v, loc)}</text></g>; })}
      {kind === "bar" && data.map((d, i) => {
        const bw = Math.min(46, ((W - L - R) / data.length) * 0.66), top = Math.min(y(d.value), base), h = Math.max(2, Math.abs(base - y(d.value)));
        return (
          <g key={i} className="dc-bar-g" style={{ animationDelay: `${i * 45}ms` }}>
            <title>{`${d.label} : ${fmt(d.value, loc)}`}</title>
            <rect x={x(i) - bw / 2} y={top} width={bw} height={h} rx={Math.min(6, bw / 2)} fill={`url(#${uid}g${(i % 8) + 1})`} style={{ stroke: color(i), strokeWidth: 1 }} />
            {data.length <= 8 && <text className="dc-val" x={x(i)} y={top - 4} textAnchor="middle" fontSize="9" fontWeight="600">{fmt(d.value, loc)}</text>}
          </g>
        );
      })}
      {kind === "line" && <>
        <path d={`${smooth(pts)}L${pts[pts.length - 1][0]} ${base}L${pts[0][0]} ${base}Z`} fill={`url(#${uid}g1)`} opacity=".35" className="dc-area" />
        <path d={smooth(pts)} className="dc-line" fill="none" style={{ stroke: color(0) }} strokeWidth="2.5" strokeLinecap="round" pathLength="1" />
        {pts.map((p, i) => <g key={i}><title>{`${data[i].label} : ${fmt(data[i].value, loc)}`}</title><circle className="dc-dot" cx={p[0]} cy={p[1]} r="4" style={{ stroke: color(0) }} /></g>)}
      </>}
      {data.map((d, i) => i % step === 0 && <text key={i} className="dc-tick" x={x(i)} y={H - B + 14} textAnchor="middle" fontSize="9">{d.label.length > 10 ? d.label.slice(0, 9) + "…" : d.label}</text>)}
    </svg>
  );
}

export default function DataChart({ data: source, config, onConfig }) {
  const { t, locale } = useI18n();
  const rows = useMemo(() => source.raw.map((r) => (source.fromRaw ? flat(r) : r)), [source]);
  const cols = useMemo(() => [...new Set(rows.flatMap((r) => Object.keys(r)))], [rows]);
  const types = useMemo(() => Object.fromEntries(cols.map((c) => [c, typeOf(rows, c)])), [rows, cols]);
  const numCols = cols.filter((c) => types[c] === "number");
  const cfg = {
    type: "bar", x: cols.find((c) => types[c] === "text") || cols[0], y: "#", agg: "sum", filters: [], table: true, ...config,
  };
  const set = (over) => onConfig({ ...cfg, ...over });
  const filters = cfg.filters.filter((f) => cols.includes(f.col));
  const shown = useMemo(() => rows.filter((r) => filters.every((f) => matches(r, f, types))), [rows, filters, types]);
  const data = useMemo(() => (cfg.x && cols.includes(cfg.x) ? aggregate(shown, types, cfg) : []), [shown, types, cfg.x, cfg.y, cfg.agg, cfg.type, cols]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tri du tableau (clic sur l'en-tête : croissant -> décroissant -> aucun) ; les valeurs vides restent en bas.
  const sort = cols.includes(cfg.sort?.col) ? cfg.sort : null;
  const tableRows = useMemo(() => {
    if (!sort) return shown;
    const ty = types[sort.col], sign = sort.dir === "desc" ? -1 : 1;
    const empty = (v) => v === undefined || v === "";
    return [...shown].sort((a, b) => {
      if (empty(a[sort.col]) || empty(b[sort.col])) return empty(a[sort.col]) - empty(b[sort.col]);
      const x = key(ty, a[sort.col]), y = key(ty, b[sort.col]);
      return sign * (typeof x === "string" ? x.localeCompare(y, locale, { numeric: true }) : x - y);
    });
  }, [shown, sort, types, locale]);
  const cycleSort = (col) => set({ sort: sort?.col !== col ? { col, dir: "asc" } : sort.dir === "asc" ? { col, dir: "desc" } : null });
  // Filtre depuis une cellule : « = valeur » ou « ≠ valeur » ; recliquer le même retire le filtre, l'autre opérateur le remplace.
  const cellFilter = (col, op, val) => {
    const same = filters.findIndex((f) => f.col === col && f.val === val && (f.op === "=" || f.op === "≠"));
    if (same >= 0 && filters[same].op === op) return set({ filters: filters.filter((_, j) => j !== same) });
    if (same >= 0) return setFilter(same, { op });
    set({ filters: [...filters, { col, op, val }] });
  };
  const hasFilter = (col, op, val) => filters.some((f) => f.col === col && f.op === op && f.val === val);
  const setFilter = (i, over) => set({ filters: filters.map((f, j) => (j === i ? { ...f, ...over } : f)) });

  if (!rows.length) return <p className="muted">{t("Aucune donnée tabulaire à représenter : lance d'abord une demande qui renvoie une liste.")}</p>;
  const typeIcon = { number: "123", date: "📅", text: "Abc" };
  const yLabel = cfg.y === "#" ? t("nombre de lignes") : `${t(cfg.agg === "avg" ? "moyenne" : cfg.agg === "min" ? "min" : cfg.agg === "max" ? "max" : "somme")} ${cfg.y}`;

  return (
    <section className="dc">
      <p className="muted dc-src">{[t("{n} lignes (sur {total})", { n: source.raw.length, total: source.total }), source.cached && t("en cache"), source.ranAt && new Date(source.ranAt * 1000).toLocaleTimeString(locale)].filter(Boolean).join(" · ")}</p>
      <div className="dc-bar">
        <label>{t("Graphique")}
          <select value={cfg.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="bar">{t("Barres")}</option><option value="pie">{t("Camembert")}</option><option value="line">{t("Courbe")}</option>
          </select>
        </label>
        <label>{t("Axe / catégorie")}
          <select value={cfg.x} onChange={(e) => set({ x: e.target.value })}>{cols.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </label>
        <label>{t("Valeur")}
          <select value={cfg.y} onChange={(e) => set({ y: e.target.value })}>
            <option value="#">{t("nombre de lignes")}</option>{numCols.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        {cfg.y !== "#" && (
          <select value={cfg.agg} onChange={(e) => set({ agg: e.target.value })} aria-label={t("Calcul")}>
            <option value="sum">{t("somme")}</option><option value="avg">{t("moyenne")}</option><option value="min">min</option><option value="max">max</option>
          </select>
        )}
      </div>

      <div className="dc-filters">
        {filters.map((f, i) => (
          <div key={i} className="dc-filter">
            <select value={f.col} onChange={(e) => setFilter(i, { col: e.target.value })}>{cols.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <select value={f.op} onChange={(e) => setFilter(i, { op: e.target.value })} title={t("Opérateur (~ = contient)")}>{OPS.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <input value={f.val} placeholder={types[f.col] === "date" ? "2026-01-31" : types[f.col] === "number" ? "0" : t("valeur")} onChange={(e) => setFilter(i, { val: e.target.value })} />
            <button className="tile-btn" onClick={() => set({ filters: filters.filter((_, j) => j !== i) })} title={t("Retirer ce filtre")}>×</button>
          </div>
        ))}
        <button onClick={() => set({ filters: [...filters, { col: cols[0], op: numCols.length ? ">" : "=", val: "" }] })}>{t("+ Filtre")}</button>
        <span className="muted">{t("{n} / {total} lignes", { n: shown.length, total: rows.length })}</span>
      </div>

      <div className="dc-chart">
        {data.length === 0 ? <p className="muted">{t("Rien à afficher avec ces filtres.")}</p> : cfg.type === "pie" ? (
          <div className="dc-pie"><Donut data={data} loc={locale} caption={cfg.y === "#" ? t("lignes") : cfg.y} />
            <ul className="dc-legend">{data.map((d, i) => <li key={i}><i style={{ background: color(i) }} /><span>{d.label}</span> <b>{fmt(d.value, locale)}</b> <em>{Math.round((Math.max(0, d.value) / (data.reduce((s, x) => s + Math.max(0, x.value), 0) || 1)) * 100)} %</em></li>)}</ul>
          </div>
        ) : <Axes data={data} kind={cfg.type} loc={locale} />}
        <p className="muted dc-cap">{cfg.x} · {yLabel}</p>
      </div>

      <details className="dc-json">
        <summary>{t("JSON brut")} ({source.raw.length})</summary>
        <button onClick={() => navigator.clipboard?.writeText(JSON.stringify(source.raw, null, 2))}>{t("Copier")}</button>
        <pre className="dc-scroll">{JSON.stringify(source.raw, null, 2)}</pre>
      </details>

      <details className="dc-table" open={cfg.table} onToggle={(e) => { if (e.currentTarget.open !== cfg.table) set({ table: e.currentTarget.open }); }}>
        <summary>{t("Tableau")} ({shown.length}) <span className="muted dc-hint">{t("clic en-tête = trier · = / ≠ sur une valeur = filtrer")}</span></summary>
        <div className="dc-scroll">
          <table>
            <thead><tr>{cols.map((c) => (
              <th key={c} title={`${types[c]} — ${t("trier")}`} className={sort?.col === c ? "sorted" : ""} onClick={() => cycleSort(c)}>
                <span className="muted">{typeIcon[types[c]]}</span> {c}<span className="dc-arrow">{sort?.col === c ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}</span>
                <button className="dc-fbtn" title={t("Ajouter un filtre sur cette colonne")} onClick={(e) => { e.stopPropagation(); set({ filters: [...filters, { col: c, op: types[c] === "text" ? "=" : ">", val: "" }] }); }}>⏷</button>
              </th>
            ))}</tr></thead>
            <tbody>{tableRows.slice(0, 200).map((r, i) => (
              <tr key={i}>{cols.map((c) => {
                const v = r[c] ?? "";
                return (
                  <td key={c} className="dc-cell" title={String(v)}>
                    <span className="dc-cv">{v}</span>
                    {v !== "" && <span className="dc-cb">
                      <button className={hasFilter(c, "=", String(v)) ? "on" : ""} title={t("Garder seulement cette valeur (=)")} onClick={() => cellFilter(c, "=", String(v))}>=</button>
                      <button className={hasFilter(c, "≠", String(v)) ? "on" : ""} title={t("Exclure cette valeur (≠)")} onClick={() => cellFilter(c, "≠", String(v))}>≠</button>
                    </span>}
                  </td>
                );
              })}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}
