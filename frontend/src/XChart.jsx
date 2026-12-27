import { useMemo } from "react";
import { parseRef, isErr } from "./sheet/engine.js";

// Graphique importé d'Excel (barres/colonnes, courbes, aires, secteurs, anneau, nuage de points), en SVG.
// Les données sont relues à chaque calcul du classeur : le graphique suit donc les cellules (formules, import de données).
const MAXPTS = 400;
const readRef = (ev, own, ref) => {
  const a = ref && parseRef(ref.replace(/^=/, "")); if (!a) return null;
  const si = a.sheet != null ? ev.sheetIdx(a.sheet) : own; if (si < 0) return null;
  const g = ev.rangeOf(si, a.r, a.c, a.to ? a.to.r : a.r, a.to ? a.to.c : a.c); if (!g || isErr(g) || !g.rows) return null;
  return g.rows.flat();
};
const num = (v) => (typeof v === "number" && isFinite(v) ? v : typeof v === "boolean" ? +v : parseFloat(String(v).replace(",", ".")));
const nice = (max) => { if (!(max > 0)) return 1; const p = 10 ** Math.floor(Math.log10(max)), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const fmt = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + "k" : String(Math.round(v * 100) / 100));

export default function XChart({ chart, ev, si, w, h }) {
  const data = useMemo(() => {
    const series = chart.series.map((s, i) => {
      let ys = (readRef(ev, si, s.val) || s.valLit || []).map(num), cats = readRef(ev, si, s.cat) || s.catLit || [];
      const nm = s.nameRef ? readRef(ev, si, s.nameRef)?.[0] : s.name;
      if (ys.length > MAXPTS) { const k = Math.ceil(ys.length / MAXPTS); ys = ys.filter((_, j) => j % k === 0); cats = cats.filter((_, j) => j % k === 0); }
      return { name: nm == null || nm === "" ? "" : String(nm), ys, cats, color: s.color || `var(--dc-${(i % 8) + 1})`, pts: s.pts || {} };
    });
    return series;
  }, [chart, ev, si]);
  if (w < 60 || h < 50) return null;
  const type = chart.type, pie = type === "pie" || type === "doughnut";
  const title = chart.title ? 18 : 0, legend = data.length > 1 || pie ? 16 : 0;
  const padL = pie ? 6 : type === "bar" && chart.dir === "bar" ? 74 : 40, padB = pie ? 6 : 22, padT = 8 + title, padR = 8;
  const px = padL, py = padT, pw = Math.max(10, w - padL - padR), ph = Math.max(10, h - padT - padB - legend);
  const n = Math.max(0, ...data.map((s) => s.ys.length));
  const Frame = ({ children }) => (
    <svg className="xchart-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={chart.title || "chart"}>
      <rect width={w} height={h} className="xc-bg" rx="4" />
      {chart.title && <text x={w / 2} y={14} textAnchor="middle" className="xc-title">{chart.title}</text>}
      {children}
      {legend > 0 && !pie && <g>{data.map((s, i) => { const x = 8 + i * Math.min(110, (w - 16) / data.length); return <g key={i}><rect x={x} y={h - 12} width="8" height="8" fill={s.color} /><text x={x + 11} y={h - 4} className="xc-lbl">{s.name.slice(0, 14)}</text></g>; })}</g>}
    </svg>);
  if (!n) return <Frame><text x={w / 2} y={h / 2} textAnchor="middle" className="xc-lbl">—</text></Frame>;

  if (pie) {
    const s = data[0], vals = s.ys.map((v) => (isFinite(v) && v > 0 ? v : 0)), tot = vals.reduce((a, b) => a + b, 0) || 1;
    const R = Math.min(pw, ph) / 2 - 4, cx = w / 2, cy = padT + ph / 2, r0 = type === "doughnut" ? R * 0.55 : 0;
    let a0 = -Math.PI / 2;
    return (<Frame>{vals.map((v, i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const [x0, y0] = p(R, a0), [x1, y1] = p(R, Math.min(a1, a0 + Math.PI * 2 - 1e-4)), [xi, yi] = p(r0, a1), [xj, yj] = p(r0, a0);
      const d = v / tot >= 0.9999 && !r0 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0` : `M${x0},${y0}A${R},${R} 0 ${big} 1 ${x1},${y1}${r0 ? `L${xi},${yi}A${r0},${r0} 0 ${big} 0 ${xj},${yj}Z` : `L${cx},${cy}Z`}`;
      const mid = (a0 + a1) / 2; a0 = a1;
      return <g key={i}><path d={d} fill={s.pts[i] || `var(--dc-${(i % 8) + 1})`} className="xc-slice"><title>{`${s.cats[i] ?? i + 1}: ${fmt(v)}`}</title></path>
        {v / tot > 0.06 && <text x={cx + (R + r0) / 2 * Math.cos(mid)} y={cy + (R + r0) / 2 * Math.sin(mid) + 3} textAnchor="middle" className="xc-val">{Math.round((v / tot) * 100)}%</text>}</g>;
    })}
      {data[0].cats.length > 0 && <g>{vals.slice(0, 6).map((_, i) => <g key={i}><rect x={8 + i * Math.min(100, (w - 16) / Math.min(6, vals.length))} y={h - 12} width="8" height="8" fill={s.pts[i] || `var(--dc-${(i % 8) + 1})`} /><text x={19 + i * Math.min(100, (w - 16) / Math.min(6, vals.length))} y={h - 4} className="xc-lbl">{String(s.cats[i] ?? "").slice(0, 12)}</text></g>)}</g>}
    </Frame>);
  }

  const horiz = type === "bar" && chart.dir === "bar", stacked = chart.grouping === "stacked" || chart.grouping === "percentStacked", pct = chart.grouping === "percentStacked";
  const scatter = type === "scatter";
  const xs = scatter ? data[0].cats.map(num) : null;
  let lo = 0, hi = 0;
  if (stacked && (type === "bar" || type === "area")) {
    for (let i = 0; i < n; i++) { let pos = 0, neg = 0; for (const s of data) { const v = isFinite(s.ys[i]) ? s.ys[i] : 0; v >= 0 ? (pos += v) : (neg += v); } hi = Math.max(hi, pct ? 100 : pos); lo = Math.min(lo, neg); }
  } else for (const s of data) for (const v of s.ys) if (isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
  if (scatter) { const all = data.flatMap((s) => s.ys.filter(isFinite)); lo = Math.min(0, ...all); }
  const step = nice((hi - lo) / 4 || 1), top = Math.ceil(hi / step) * step || step, bot = lo < 0 ? Math.floor(lo / step) * step : 0, span = top - bot || 1;
  const ticks = []; for (let k = 0; k <= 12 && bot + k * step <= top + 1e-9; k++) ticks.push(bot + k * step);
  const vpos = (v) => (horiz ? px + ((v - bot) / span) * pw : py + ph - ((v - bot) / span) * ph);
  const xmin = scatter ? Math.min(...xs.filter(isFinite)) : 0, xmax = scatter ? Math.max(...xs.filter(isFinite)) : 1, xspan = xmax - xmin || 1;
  const cpos = (i) => (scatter ? px + (((xs[i] ?? i) - xmin) / xspan) * pw : horiz ? py + ((i + 0.5) / n) * ph : px + ((i + 0.5) / n) * pw);
  const band = (horiz ? ph : pw) / n, skip = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((horiz ? ph / 12 : pw / 48)))));
  const label = (i) => { const c = data[0].cats[i]; return c == null ? String(i + 1) : String(typeof c === "number" && c > 20000 && c < 80000 ? new Date((c - 25569) * 864e5).toLocaleDateString() : c); };
  return (<Frame>
    {ticks.map((v, i) => horiz
      ? <g key={i}><line x1={vpos(v)} x2={vpos(v)} y1={py} y2={py + ph} className="xc-grid" /><text x={vpos(v)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{fmt(v)}</text></g>
      : <g key={i}><line x1={px} x2={px + pw} y1={vpos(v)} y2={vpos(v)} className="xc-grid" /><text x={px - 4} y={vpos(v) + 3} textAnchor="end" className="xc-lbl">{fmt(v)}</text></g>)}
    {!scatter && Array.from({ length: n }, (_, i) => i).filter((i) => i % skip === 0).map((i) => horiz
      ? <text key={i} x={px - 4} y={cpos(i) + 3} textAnchor="end" className="xc-lbl">{label(i).slice(0, 8)}</text>
      : <text key={i} x={cpos(i)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{label(i).slice(0, 8)}</text>)}
    {type === "bar" && data.map((s, k) => s.ys.map((v, i) => {
      if (!isFinite(v)) return null;
      const col = s.pts[i] || s.color;
      let a, b;
      if (stacked) { let base = 0; for (let j = 0; j < k; j++) { const u = data[j].ys[i]; if (isFinite(u) && (u >= 0) === (v >= 0)) base += u; } const sc = pct ? 100 / (data.reduce((t, d) => t + (isFinite(d.ys[i]) ? Math.abs(d.ys[i]) : 0), 0) || 1) : 1; a = vpos(base * sc); b = vpos((base + v) * sc); }
      else { a = vpos(0); b = vpos(v); }
      const bw = stacked ? band * 0.7 : (band * 0.8) / data.length, off = stacked ? band * 0.15 : band * 0.1 + k * bw, c0 = (horiz ? py : px) + i * band + off;
      return horiz ? <rect key={`${k}-${i}`} x={Math.min(a, b)} y={c0} width={Math.abs(b - a)} height={bw} fill={col}><title>{`${s.name} ${label(i)}: ${fmt(v)}`}</title></rect>
        : <rect key={`${k}-${i}`} x={c0} y={Math.min(a, b)} width={bw} height={Math.abs(b - a)} fill={col}><title>{`${s.name} ${label(i)}: ${fmt(v)}`}</title></rect>;
    }))}
    {(type === "line" || type === "scatter" || type === "area") && data.map((s, k) => {
      const base = stacked && type === "area" ? Array.from({ length: n }, (_, i) => data.slice(0, k).reduce((t, d) => t + (isFinite(d.ys[i]) ? d.ys[i] : 0), 0)) : null;
      const pts = s.ys.map((v, i) => (isFinite(v) ? [cpos(i), vpos(v + (base ? base[i] : 0)), i] : null)).filter(Boolean); if (!pts.length) return null;
      const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
      return <g key={k}>{type === "area" && <path d={`${line}L${pts[pts.length - 1][0]},${vpos(0)}L${pts[0][0]},${vpos(0)}Z`} fill={s.color} opacity="0.55" />}
        <path d={line} fill="none" stroke={s.color} strokeWidth="1.6" />{pts.length <= 40 && type !== "area" && pts.map((p) => <circle key={p[2]} cx={p[0]} cy={p[1]} r="2.2" fill={s.color} />)}</g>;
    })}
    <line x1={px} x2={px + pw} y1={horiz ? py + ph : vpos(0)} y2={horiz ? py + ph : vpos(0)} className="xc-axis" />
  </Frame>);
}
