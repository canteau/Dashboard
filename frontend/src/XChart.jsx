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

const MON = (d) => d.toLocaleDateString(undefined, { month: "short" }).replace(".", "");
const axisLabel = (v, fmt, date) => {
  if (!date) return fmt;
  const d = new Date(Math.round((v - 25569) * 864e5)), f = (fmt || "").toLowerCase();
  if (f.includes("mmm") && f.includes("yyyy")) return `${MON(d)} ${d.getUTCFullYear()}`;
  if (f.includes("mmm") && f.includes("yy")) return `${MON(d)} '${String(d.getUTCFullYear()).slice(2)}`;
  if (f.includes("mmm")) return MON(d);
  if (f === "yyyy") return String(d.getUTCFullYear());
  return d.toLocaleDateString(undefined, { timeZone: "UTC" });
};
const colorAlpha = (c, a) => (a == null ? 1 : a);
// Graphique à bulles : x = date/nombre, y = rang, taille = aire de la bulle (la plus grande = 25 % de la zone, × bubbleScale).
function bubbleBody({ chart, data, px, py, pw, ph }) {
  const ax = chart.axes || [], xa = ax.find((a) => a.pos === "b" || a.pos === "t") || ax[0] || {}, ya = ax.find((a) => a.pos === "l" || a.pos === "r") || ax[1] || {};
  const bx = (s, i) => { const c = s.cats[i]; return c !== "" && c != null && isFinite(num(c)) ? num(c) : i + 1; };
  const xv = data.flatMap((s) => s.ys.map((_, i) => bx(s, i))), yv = data.flatMap((s) => s.ys).filter(isFinite), sz = data.flatMap((s) => s.sizes).filter((v) => isFinite(v) && v > 0);
  if (!xv.length || !yv.length) return null;
  const big = Math.max(...sz, 0) || 1, rmax = (Math.min(pw, ph) * 0.25 * (chart.bubbleScale || 100)) / 200;
  const x0 = xa.min ?? Math.min(...xv), x1 = xa.max ?? Math.max(...xv), y0 = ya.min ?? Math.min(...yv) - 0.5, y1 = ya.max ?? Math.max(...yv) + 0.5;
  const padX = rmax, X = (v) => px + padX + ((v - x0) / ((x1 - x0) || 1)) * (pw - 2 * padX), Y = (v) => (ya.rev ? py + ((v - y0) / ((y1 - y0) || 1)) * ph : py + ph - ((v - y0) / ((y1 - y0) || 1)) * ph);
  const date = /[dmy]/i.test((xa.fmt || "").replace(/\[[^\]]*\]|"[^"]*"/g, "")) && x0 > 20000 && x1 < 80000;
  const xt = []; 
  if (date) {
    const want = Math.max(2, Math.floor(pw / 70)), months = (x1 - x0) / 30.44, stepM = [1, 2, 3, 6, 12, 24, 60].find((m) => months / m <= want) || 60;
    const d0 = new Date(Math.round((x0 - 25569) * 864e5)); let y = d0.getUTCFullYear(), m = d0.getUTCMonth() + (d0.getUTCDate() > 1 ? 1 : 0);
    for (let k = 0; k < 200; k++) { const v = Date.UTC(y, m + k * stepM, 1) / 864e5 + 25569; if (v > x1) break; if (v >= x0) xt.push(v); }
  } else { const st = xa.unit || nice((x1 - x0) / 6); for (let v = Math.ceil(x0 / st) * st; v <= x1 + 1e-9 && xt.length < 24; v += st) xt.push(v); }
  const yt = []; const ys = ya.unit || Math.max(1, nice((y1 - y0) / 12)); for (let v = Math.ceil(y0 / ys) * ys; v <= y1 + 1e-9 && yt.length < 60; v += ys) yt.push(v);
  const top = xa.lblPos === "high" !== !!ya.rev;
  return (<g>
    {ya.grid !== false && yt.map((v, i) => <line key={i} x1={px} x2={px + pw} y1={Y(v)} y2={Y(v)} className="xc-grid" />)}
    {!xa.del && xt.map((v, i) => <g key={i}><line x1={X(v)} x2={X(v)} y1={top ? py - 3 : py + ph} y2={top ? py : py + ph + 3} className="xc-axis" /><text x={X(v)} y={top ? py - 6 : py + ph + 13} textAnchor="middle" className="xc-lbl">{date ? axisLabel(v, xa.fmt, true) : fmt(v)}</text></g>)}
    {!xa.del && <line x1={px} x2={px + pw} y1={top ? py : py + ph} y2={top ? py : py + ph} className="xc-axis" />}
    {!ya.del && yt.map((v, i) => <text key={i} x={px - 4} y={Y(v) + 3} textAnchor="end" className="xc-lbl">{fmt(v)}</text>)}
    {data.map((s, k) => <g key={k}>{s.ys.map((v, i) => {
      const xx = bx(s, i), z = s.sizes[i]; if (!isFinite(v) || !isFinite(xx) || !(z > 0)) return null;
      const r = rmax * Math.sqrt(z / big);
      return <circle key={i} cx={X(xx)} cy={Y(v)} r={r} fill={s.pts[i] || s.color} fillOpacity={colorAlpha(null, s.alpha)} stroke={s.line || s.color} strokeWidth="0.8"><title>{`${s.name} ${date ? axisLabel(xx, xa.fmt, true) : xx}: ${fmt(z)}`}</title></circle>;
    })}
      {s.labelSer && s.name && (() => { const i = s.ys.findIndex((v, j) => isFinite(v) && true && s.sizes[j] > 0); if (i < 0) return null; const r = rmax * Math.sqrt(s.sizes[i] / big), left = s.labelPos === "l" || !s.labelPos; return <text x={left ? X(bx(s, i)) - r - 3 : X(bx(s, i)) + r + 3} y={Y(s.ys[i]) + 3} textAnchor={left ? "end" : "start"} className="xc-lbl">{s.name}</text>; })()}
    </g>)}
  </g>);
}

export default function XChart({ chart, ev, si, w, h }) {
  const data = useMemo(() => {
    const series = chart.series.map((s, i) => {
      let ys = (readRef(ev, si, s.val) || s.valLit || []).map(num), cats = readRef(ev, si, s.cat) || s.catLit || [];
      const nm = s.nameRef ? readRef(ev, si, s.nameRef)?.[0] : s.name;
      if (ys.length > MAXPTS) { const k = Math.ceil(ys.length / MAXPTS); ys = ys.filter((_, j) => j % k === 0); cats = cats.filter((_, j) => j % k === 0); }
      const sizes = s.size ? (readRef(ev, si, s.size) || []).map(num) : [];
      if (sizes.length > MAXPTS) { const k = Math.ceil(sizes.length / MAXPTS); sizes.splice(0, sizes.length, ...sizes.filter((_, j) => j % k === 0)); }
      return { sizes, alpha: s.alpha, line: s.line, labelSer: s.labelSer, labelPos: s.labelPos, kind: s.kind, name: nm == null || nm === "" ? s.name || "" : String(nm), ys, cats, color: s.color || `var(--dc-${(i % 8) + 1})`, pts: s.pts || {} };
    });
    return series;
  }, [chart, ev, si]);
  if (w < 60 || h < 50) return null;
  const type = chart.type, pie = type === "pie" || type === "doughnut", bubble = type === "bubble", radar = type === "radar";
  const horiz = type === "bar" && chart.dir === "bar", n = Math.max(0, ...data.map((s) => s.ys.length));
  // légende : position choisie, sinon comportement d'origine (en bas si plusieurs séries ou secteurs)
  const lgPos = chart.legend || ((data.length > 1 || pie) && !bubble ? "bottom" : "none");
  const lgItems = lgPos === "none" ? [] : pie ? (data[0]?.cats || []).slice(0, 12).map((c, i) => ({ name: String(c ?? i + 1), color: data[0].pts[i] || `var(--dc-${(i % 8) + 1})` })) : data.map((s, i) => ({ name: s.name || `${i + 1}`, color: s.color }));
  const lgSide = lgPos === "left" || lgPos === "right", lgW = lgSide && lgItems.length ? Math.min(130, 24 + Math.max(...lgItems.map((x) => x.name.length)) * 5.6) : 0, lgH = !lgSide && lgItems.length ? 16 : 0;
  const title = chart.title ? 18 : 0, xT = chart.xTitle && !pie ? 14 : 0, yT = chart.yTitle && !pie ? 14 : 0;
  const padL = (pie || radar ? 6 : bubble ? 96 : horiz ? 74 : 40) + yT + (lgPos === "left" ? lgW : 0), padB = (pie || radar ? 6 : 22) + xT + (lgPos === "bottom" ? lgH : 0);
  const padT = 8 + title + (bubble ? 14 : 0) + (lgPos === "top" ? lgH : 0), padR = 8 + (lgPos === "right" ? lgW : 0);
  const px = padL, py = padT, pw = Math.max(10, w - padL - padR), ph = Math.max(10, h - padT - padB);
  const Frame = ({ children }) => (
    <svg className="xchart-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={chart.title || "chart"}>
      <rect width={w} height={h} className="xc-bg" rx="4" />
      {chart.title && <text x={w / 2} y={14} textAnchor="middle" className="xc-title">{chart.title}</text>}
      {children}
      {chart.xTitle && !pie && <text x={px + pw / 2} y={h - 4 - (lgPos === "bottom" ? lgH : 0)} textAnchor="middle" className="xc-ax-title">{chart.xTitle}</text>}
      {chart.yTitle && !pie && <text transform={`translate(${10 + (lgPos === "left" ? lgW : 0)},${py + ph / 2}) rotate(-90)`} textAnchor="middle" className="xc-ax-title">{chart.yTitle}</text>}
      {lgItems.length > 0 && (lgSide
        ? <g>{lgItems.slice(0, Math.max(1, Math.floor((ph + 8) / 14))).map((x, i) => <g key={i}><rect x={lgPos === "left" ? 6 : w - lgW + 2} y={py + i * 14} width="8" height="8" fill={x.color} /><text x={(lgPos === "left" ? 6 : w - lgW + 2) + 11} y={py + i * 14 + 8} className="xc-lbl">{x.name.slice(0, 18)}</text></g>)}</g>
        : <g>{lgItems.map((x, i) => { const sp = Math.min(120, (w - 16) / lgItems.length); return <g key={i}><rect x={8 + i * sp} y={lgPos === "top" ? 6 + title : h - 12} width="8" height="8" fill={x.color} /><text x={19 + i * sp} y={lgPos === "top" ? 14 + title : h - 4} className="xc-lbl">{x.name.slice(0, Math.max(4, Math.floor(sp / 5.6) - 3))}</text></g>; })}</g>)}
    </svg>);
  if (!n) return <Frame><text x={w / 2} y={h / 2} textAnchor="middle" className="xc-lbl">—</text></Frame>;

  if (pie) {
    const s = data[0], vals = s.ys.map((v) => (isFinite(v) && v > 0 ? v : 0)), tot = vals.reduce((a, b) => a + b, 0) || 1;
    const R = Math.max(8, Math.min(pw, ph) / 2 - 4), cx = px + pw / 2, cy = py + ph / 2, r0 = type === "doughnut" ? R * 0.55 : 0;
    let a0 = -Math.PI / 2;
    return (<Frame>{vals.map((v, i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const [x0, y0] = p(R, a0), [x1, y1] = p(R, Math.min(a1, a0 + Math.PI * 2 - 1e-4)), [xi, yi] = p(r0, a1), [xj, yj] = p(r0, a0);
      const d = v / tot >= 0.9999 && !r0 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0` : `M${x0},${y0}A${R},${R} 0 ${big} 1 ${x1},${y1}${r0 ? `L${xi},${yi}A${r0},${r0} 0 ${big} 0 ${xj},${yj}Z` : `L${cx},${cy}Z`}`;
      const mid = (a0 + a1) / 2; a0 = a1;
      return <g key={i}><path d={d} fill={s.pts[i] || `var(--dc-${(i % 8) + 1})`} className="xc-slice"><title>{`${s.cats[i] ?? i + 1}: ${fmt(v)}`}</title></path>
        {v / tot > 0.06 && <text x={cx + (R + r0) / 2 * Math.cos(mid)} y={cy + (R + r0) / 2 * Math.sin(mid) + 3} textAnchor="middle" className="xc-val">{chart.labels ? `${fmt(v)} (${Math.round((v / tot) * 100)}%)` : `${Math.round((v / tot) * 100)}%`}</text>}</g>;
    })}</Frame>);
  }
  if (bubble) return <Frame>{bubbleBody({ chart, data, px, py, pw, ph })}</Frame>;

  const catLabel = (i) => { const c = data[0].cats[i]; return c == null ? String(i + 1) : String(typeof c === "number" && c > 20000 && c < 80000 ? new Date((c - 25569) * 864e5).toLocaleDateString() : c); };
  const stacked = (chart.grouping === "stacked" || chart.grouping === "percentStacked") && (type === "bar" || type === "area"), pct = chart.grouping === "percentStacked" && stacked;
  const scatter = type === "scatter", bars = type === "bar" ? data.filter((s) => s.kind !== "line") : [], lined = type === "bar" ? data.filter((s) => s.kind === "line") : data;
  const xs = scatter ? Array.from({ length: n }, (_, i) => (isFinite(num(data[0].cats[i])) && data[0].cats[i] !== "" && data[0].cats[i] != null ? num(data[0].cats[i]) : i + 1)) : null;
  let lo = 0, hi = 0;
  const stackSet = type === "bar" ? bars : data;
  if (stacked) {
    for (let i = 0; i < n; i++) { let pos = 0, neg = 0; for (const s of stackSet) { const v = isFinite(s.ys[i]) ? s.ys[i] : 0; v >= 0 ? (pos += v) : (neg += v); } hi = Math.max(hi, pct ? 100 : pos); lo = Math.min(lo, neg); }
    if (type === "bar") for (const s of lined) for (const v of s.ys) if (isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
  } else for (const s of data) for (const v of s.ys) if (isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
  if (scatter) { const all = data.flatMap((s) => s.ys.filter(isFinite)); lo = Math.min(0, ...all); }
  const step = nice((hi - lo) / 4 || 1);
  let top = Math.ceil(hi / step) * step || step, bot = lo < 0 ? Math.floor(lo / step) * step : 0;
  if (isFinite(chart.yMin) && chart.yMin !== null && chart.yMin !== "") bot = +chart.yMin;
  if (isFinite(chart.yMax) && chart.yMax !== null && chart.yMax !== "") top = +chart.yMax;
  if (top <= bot) top = bot + step;
  const span = top - bot || 1, st2 = (top - bot) / 4 > 0 ? nice((top - bot) / 4) : step;
  const ticks = []; for (let k = 0, v = Math.ceil(bot / st2) * st2; k <= 12 && v <= top + 1e-9; k++, v += st2) ticks.push(v);

  if (radar) {
    const cx = px + pw / 2, cy = py + ph / 2, R = Math.max(10, Math.min(pw, ph) / 2 - 18), m = Math.max(3, n), ang = (i) => -Math.PI / 2 + (i / m) * Math.PI * 2, rv = (v) => ((v - Math.min(0, bot)) / ((top - Math.min(0, bot)) || 1)) * R;
    return (<Frame>
      {[1, 2, 3, 4].map((k) => <polygon key={k} points={Array.from({ length: m }, (_, i) => `${cx + (R * k / 4) * Math.cos(ang(i))},${cy + (R * k / 4) * Math.sin(ang(i))}`).join(" ")} fill="none" className="xc-grid" />)}
      {Array.from({ length: m }, (_, i) => <g key={i}><line x1={cx} y1={cy} x2={cx + R * Math.cos(ang(i))} y2={cy + R * Math.sin(ang(i))} className="xc-grid" />
        <text x={cx + (R + 9) * Math.cos(ang(i))} y={cy + (R + 9) * Math.sin(ang(i)) + 3} textAnchor="middle" className="xc-lbl">{catLabel(i).slice(0, 10)}</text></g>)}
      {data.map((s, k) => { const pts = Array.from({ length: m }, (_, i) => { const v = isFinite(s.ys[i]) ? s.ys[i] : 0; return [cx + rv(v) * Math.cos(ang(i)), cy + rv(v) * Math.sin(ang(i))]; });
        return <g key={k}><polygon points={pts.map((p) => p.join(",")).join(" ")} fill={s.color} fillOpacity="0.18" stroke={s.color} strokeWidth="1.6" />{pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.2" fill={s.color}><title>{`${s.name} ${catLabel(i)}: ${fmt(s.ys[i])}`}</title></circle>)}</g>; })}
    </Frame>);
  }

  const vpos = (v) => (horiz ? px + ((v - bot) / span) * pw : py + ph - ((v - bot) / span) * ph);
  const xv = scatter ? xs.filter(isFinite) : [], xmin = scatter ? Math.min(...xv) : 0, xmax = scatter ? Math.max(...xv) : 1, xspan = xmax - xmin || 1;
  const cpos = (i) => (scatter ? px + (((xs[i] ?? i) - xmin) / xspan) * pw : horiz ? py + ((i + 0.5) / n) * ph : px + ((i + 0.5) / n) * pw);
  const band = (horiz ? ph : pw) / n, skip = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((horiz ? ph / 12 : pw / 48)))));
  const grid = chart.grid !== false, lab = chart.labels;
  return (<Frame>
    {ticks.map((v, i) => horiz
      ? <g key={i}>{grid && <line x1={vpos(v)} x2={vpos(v)} y1={py} y2={py + ph} className="xc-grid" />}<text x={vpos(v)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{fmt(v)}</text></g>
      : <g key={i}>{grid && <line x1={px} x2={px + pw} y1={vpos(v)} y2={vpos(v)} className="xc-grid" />}<text x={px - 4} y={vpos(v) + 3} textAnchor="end" className="xc-lbl">{fmt(v)}</text></g>)}
    {!scatter && Array.from({ length: n }, (_, i) => i).filter((i) => i % skip === 0).map((i) => horiz
      ? <text key={i} x={px - 4} y={cpos(i) + 3} textAnchor="end" className="xc-lbl">{catLabel(i).slice(0, 10)}</text>
      : <text key={i} x={cpos(i)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{catLabel(i).slice(0, 10)}</text>)}
    {scatter && [0, 1, 2, 3, 4].map((k) => { const v = xmin + (xspan * k) / 4; return <text key={k} x={px + (pw * k) / 4} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{fmt(v)}</text>; })}
    {bars.map((s, k) => s.ys.map((v, i) => {
      if (!isFinite(v)) return null;
      const col = s.pts[i] || s.color;
      let a, b;
      if (stacked) { let base = 0; for (let j = 0; j < k; j++) { const u = bars[j].ys[i]; if (isFinite(u) && (u >= 0) === (v >= 0)) base += u; } const sc = pct ? 100 / (bars.reduce((t, d) => t + (isFinite(d.ys[i]) ? Math.abs(d.ys[i]) : 0), 0) || 1) : 1; a = vpos(base * sc); b = vpos((base + v) * sc); }
      else { a = vpos(Math.max(bot, Math.min(0, top))); b = vpos(Math.min(top, Math.max(bot, v))); }
      const bw = stacked ? band * 0.7 : (band * 0.8) / bars.length, off = stacked ? band * 0.15 : band * 0.1 + k * bw, c0 = (horiz ? py : px) + i * band + off;
      const tx = horiz ? Math.max(a, b) + 3 : c0 + bw / 2, ty = horiz ? c0 + bw / 2 + 3 : Math.min(a, b) - 3;
      return <g key={`${k}-${i}`}>{horiz ? <rect x={Math.min(a, b)} y={c0} width={Math.abs(b - a)} height={bw} fill={col}><title>{`${s.name} ${catLabel(i)}: ${fmt(v)}`}</title></rect>
        : <rect x={c0} y={Math.min(a, b)} width={bw} height={Math.abs(b - a)} fill={col}><title>{`${s.name} ${catLabel(i)}: ${fmt(v)}`}</title></rect>}
        {lab && !stacked && band > 14 && <text x={tx} y={ty} textAnchor={horiz ? "start" : "middle"} className="xc-lbl">{fmt(v)}</text>}</g>;
    }))}
    {lined.map((s, k) => {
      const base = stacked && type === "area" ? Array.from({ length: n }, (_, i) => data.slice(0, data.indexOf(s)).reduce((t, d) => t + (isFinite(d.ys[i]) ? d.ys[i] : 0), 0)) : null;
      const pts = s.ys.map((v, i) => (isFinite(v) ? [cpos(i), vpos(v + (base ? base[i] : 0)), i, v] : null)).filter(Boolean); if (!pts.length) return null;
      if (scatter) pts.sort((p, q) => p[0] - q[0]);
      const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
      const noLine = scatter && chart.lines === false, dots = noLine || (pts.length <= 40 && type !== "area");
      return <g key={k}>{type === "area" && <path d={`${line}L${pts[pts.length - 1][0]},${vpos(Math.max(bot, 0))}L${pts[0][0]},${vpos(Math.max(bot, 0))}Z`} fill={s.color} opacity="0.55" />}
        {!noLine && <path d={line} fill="none" stroke={s.color} strokeWidth="1.6" />}
        {dots && pts.map((p) => <circle key={p[2]} cx={p[0]} cy={p[1]} r="2.6" fill={s.color}><title>{`${s.name} ${scatter ? fmt(xs[p[2]]) : catLabel(p[2])}: ${fmt(p[3])}`}</title></circle>)}
        {lab && pts.length <= 60 && pts.map((p) => <text key={`l${p[2]}`} x={p[0]} y={p[1] - 5} textAnchor="middle" className="xc-lbl">{fmt(p[3])}</text>)}</g>;
    })}
    <line x1={px} x2={px + pw} y1={horiz ? py + ph : vpos(Math.max(bot, Math.min(0, top)))} y2={horiz ? py + ph : vpos(Math.max(bot, Math.min(0, top)))} className="xc-axis" />
  </Frame>);
}
