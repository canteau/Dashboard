import { useId } from "react";
import { aggregate, fmtNum, getPath, niceScale, num } from "./model.js";

// Rendu des blocs du rapport (SVG et HTML maison, aucune dépendance). Les couleurs viennent des variables --rp-1..4.

const C = (i) => `var(--rp-${(i % 4) + 1})`;
const val = (row, path) => getPath(row, path);
const text = (row, path) => { const v = val(row, path); return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); };
const F = (cfg, loc, extra = {}) => (v) => fmtNum(v, { fmt: cfg.fmt, prefix: cfg.prefix || "", suffix: cfg.suffix || "", locale: loc, ...extra });

export function Kpi({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const use = cfg.row != null && cfg.row !== "" ? rows.slice(+cfg.row, +cfg.row + 1) : rows;
  const v = aggregate(use.map((r) => val(r, cfg.value)), cfg.agg || "last");
  let pct = null;
  if (cfg.delta === "field") {
    const p = aggregate(use.map((r) => val(r, cfg.deltaPath)), cfg.agg || "last");
    if (p) pct = ((v - p) / Math.abs(p)) * 100;
  } else if (cfg.delta === "prev" && rows.length > 1) {
    const a = num(val(rows[rows.length - 1], cfg.value)), b = num(val(rows[rows.length - 2], cfg.value));
    if (b) pct = ((a - b) / Math.abs(b)) * 100;
  }
  const good = pct == null ? null : cfg.invert ? pct < 0 : pct > 0;
  return (
    <div className="rp-kpi">
      <div className="rp-kpi-row">
        <b className="rp-kpi-v">{F(cfg, loc)(v)}</b>
        {pct != null && <span className={`rp-pill ${good ? "up" : pct === 0 ? "" : "down"}`}>{(pct > 0 ? "+" : "") + fmtNum(pct, { fmt: "dec1", locale: loc })} %</span>}
      </div>
      {block.sub && <div className="rp-sub">{block.sub}</div>}
    </div>
  );
}

export function Combo({ block, rows, loc, t }) {
  const cfg = block.cfg, gid = useId().replace(/:/g, "");
  const series = (cfg.series || []).filter((s) => s.path);
  const W = 760, H = 270, L = 58, R = 58, T = 18, B = 30, pw = W - L - R, ph = H - T - B;
  if (!rows.length || !series.length) return <div className="rp-empty">{t("Choisissez les séries à tracer.")}</div>;
  const n = rows.length, band = pw / n;
  const axes = [0, 1].map((a) => {
    const vs = series.filter((s) => (s.axis || 0) === a).flatMap((s) => rows.map((r) => num(val(r, s.path)))).filter((x) => !Number.isNaN(x));
    if (!vs.length) return null;
    const hasBar = series.some((s) => (s.axis || 0) === a && s.kind === "bar");
    return niceScale(hasBar ? Math.min(0, ...vs) : Math.min(...vs), Math.max(...vs));
  });
  const y = (a, v) => { const sc = axes[a] || axes[0]; return T + ph - ((v - sc.min) / (sc.max - sc.min || 1)) * ph; };
  const x = (i) => L + band * (i + 0.5);
  const grid = axes[0] ? Array.from({ length: Math.round((axes[0].max - axes[0].min) / axes[0].step) + 1 }, (_, i) => axes[0].min + i * axes[0].step) : [];
  const ticksOf = (a) => (axes[a] ? Array.from({ length: Math.round((axes[a].max - axes[a].min) / axes[a].step) + 1 }, (_, i) => axes[a].min + i * axes[a].step) : []);
  const bars = series.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === "bar");
  const bw = Math.min(34, (band * 0.6) / Math.max(1, bars.length));
  const every = Math.ceil(n / 12);
  return (
    <div className="rp-combo">
      <div className="rp-legend">{series.map((s, i) => <span key={i}><i style={{ background: C(i) }} />{s.label || s.path}</span>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="rp-svg" role="img">
        <defs>{series.map((s, i) => (
          <linearGradient key={i} id={`g${gid}${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C(i)} stopOpacity=".28" /><stop offset="1" stopColor={C(i)} stopOpacity="0" /></linearGradient>))}</defs>
        {grid.map((g, i) => <line key={i} x1={L} x2={W - R} y1={y(0, g)} y2={y(0, g)} className="rp-gl" />)}
        {ticksOf(0).map((g, i) => <text key={i} x={L - 8} y={y(0, g) + 4} textAnchor="end" className="rp-ax">{F(series.find((s) => (s.axis || 0) === 0) || {}, loc, { fmt: (series.find((s) => (s.axis || 0) === 0) || {}).fmt || "compact" })(g)}</text>)}
        {axes[1] && ticksOf(1).map((g, i) => <text key={i} x={W - R + 8} y={y(1, g) + 4} className="rp-ax">{F(series.find((s) => s.axis === 1) || {}, loc, { fmt: (series.find((s) => s.axis === 1) || {}).fmt || "compact" })(g)}</text>)}
        {rows.map((r, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="rp-ax b">{text(r, cfg.x)}</text>)}
        {bars.map(({ s, i }, bi) => rows.map((r, k) => {
          const v = num(val(r, s.path)); if (Number.isNaN(v)) return null;
          const a = s.axis || 0, y0 = y(a, Math.max(0, axes[a]?.min ?? 0)), yy = y(a, v);
          return <rect key={`${i}-${k}`} x={x(k) - (bars.length * bw) / 2 + bi * bw + 1} y={Math.min(y0, yy)} width={Math.max(2, bw - 2)} height={Math.abs(y0 - yy)} rx="2" fill={C(i)} fillOpacity=".22" stroke={C(i)} />;
        }))}
        {series.map((s, i) => {
          if (s.kind === "bar") return null;
          const pts = rows.map((r, k) => [x(k), num(val(r, s.path))]).filter((p) => !Number.isNaN(p[1])).map(([px, v]) => [px, y(s.axis || 0, v), v]);
          if (!pts.length) return null;
          const d = pts.map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
          const last = pts[pts.length - 1], base = y(s.axis || 0, axes[s.axis || 0]?.min ?? 0);
          return (<g key={i}>
            {s.kind === "area" && <path d={`${d} L${last[0]},${base} L${pts[0][0]},${base} Z`} fill={`url(#g${gid}${i})`} />}
            <path d={d} fill="none" stroke={C(i)} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={last[0]} cy={last[1]} r="4.5" fill={C(i)} />
            {axes[1]
              ? <text x={Math.min(last[0], W - R - 4)} y={Math.max(T + 10, last[1] - 10)} textAnchor="end" className="rp-last" fill={C(i)}>{F(s, loc)(last[2])}</text>
              : <text x={Math.min(last[0] + 9, W - 2)} y={Math.min(H - B - 4, Math.max(T + 10, last[1] + 4))} textAnchor="start" className="rp-last" fill={C(i)}>{F(s, loc)(last[2])}</text>}
          </g>);
        })}
      </svg>
    </div>
  );
}

export function Rank({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)), grade: cfg.grade ? text(r, cfg.grade) : "" })).filter((x) => !Number.isNaN(x.v));
  const max = +cfg.max || Math.max(...items.map((i) => i.v), 1), hot = cfg.hot !== "" && cfg.hot != null ? +cfg.hot : null;
  if (!items.length) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  return (
    <div className="rp-rank">
      {items.map((it, i) => {
        const col = hot != null && it.v >= hot ? C(0) : it.v >= max * 0.5 ? C(1) : C(2);
        return (<div key={i} className="rp-rank-row">
          <span className="rp-rank-l">{it.label}</span>
          <span className="rp-track"><i style={{ width: `${Math.max(2, Math.min(100, (it.v / max) * 100))}%`, background: col }} /></span>
          {it.grade && <span className="rp-grade" style={{ color: col, borderColor: col }}>{it.grade}</span>}
          <b className="rp-rank-v">{F(cfg, loc)(it.v)}</b>
        </div>);
      })}
      {hot != null && <div className="rp-note"><i style={{ background: C(0) }} />{t("Valeurs au-dessus de {n} en évidence", { n: hot })}</div>}
    </div>
  );
}

export function Mix({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)), d: cfg.detail ? num(val(r, cfg.detail)) : NaN, e: cfg.extra ? text(r, cfg.extra) : "" })).filter((x) => !Number.isNaN(x.v) && x.v > 0);
  const total = items.reduce((a, b) => a + b.v, 0);
  if (!total) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  let acc = 0;
  const R = 52, CIRC = 2 * Math.PI * R;
  return (
    <div className="rp-mix">
      {cfg.mode === "donut"
        ? <svg viewBox="0 0 140 140" className="rp-donut"><g transform="rotate(-90 70 70)">{items.map((it, i) => {
          const len = (it.v / total) * CIRC, el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={C(i)} strokeWidth="22" strokeDasharray={`${len} ${CIRC - len}`} strokeDashoffset={-acc} />;
          acc += len; return el;
        })}</g><text x="70" y="76" textAnchor="middle" className="rp-donut-t">{fmtNum(total, { fmt: "compact", locale: loc })}</text></svg>
        : <div className="rp-stack">{items.map((it, i) => <i key={i} style={{ flex: it.v, background: C(i) }} title={`${it.label} ${F(cfg, loc)(it.v)}`} />)}</div>}
      <div className="rp-mix-list">
        {items.map((it, i) => (<div key={i} className="rp-mix-row">
          <i className="rp-dot" style={{ background: C(i) }} />
          <span className="rp-mix-l">{it.label} <small>({fmtNum((it.v / total) * 100, { fmt: "int", locale: loc })} %)</small></span>
          {!Number.isNaN(it.d) && <b>{fmtNum(it.d, { fmt: cfg.detailFmt || "int", prefix: cfg.detailPrefix || "", suffix: cfg.detailSuffix || "", locale: loc })}</b>}
          {it.e && <span className="rp-mut">{it.e}</span>}
        </div>))}
      </div>
    </div>
  );
}

export function Table({ block, rows, loc, t }) {
  const cfg = block.cfg, cols = (cfg.cols || []).filter((c) => c.path);
  if (!cols.length) return <div className="rp-empty">{t("Ajoutez des colonnes.")}</div>;
  const shown = rows.slice(0, +cfg.limit || 50);
  return (
    <div className="rp-tbl-wrap"><table className="rp-tbl">
      <thead><tr>{cols.map((c, i) => <th key={i} className={i ? "n" : ""}>{c.label || c.path}</th>)}</tr></thead>
      <tbody>{shown.map((r, k) => (<tr key={k}>{cols.map((c, i) => {
        const raw = val(r, c.path), n = num(raw), isN = typeof raw === "number" || (!Number.isNaN(n) && String(raw).trim() !== "" && /^[-+\d.,\s$€£%]+[kKmMbB]?$/.test(String(raw)));
        const cls = c.trend && isN ? (n > 0 ? "up" : n < 0 ? "down" : "") : "";
        const s = isN && (c.fmt || c.prefix || c.suffix || c.trend) ? (c.trend && n > 0 ? "+" : "") + fmtNum(n, { fmt: c.fmt || "auto", prefix: c.prefix || "", suffix: c.suffix || "", locale: loc }) : raw == null ? "" : String(raw);
        return <td key={i} className={`${i ? "n" : "f"} ${cls}`}>{s}</td>;
      })}</tr>))}</tbody>
    </table></div>
  );
}

export function Funnel({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)) })).filter((x) => !Number.isNaN(x.v));
  if (!items.length) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  return (
    <div className="rp-funnel">{items.map((it, i) => (<div key={i} className="rp-fstep">
      {i > 0 && <span className="rp-farrow" title={t("Conversion")}>▸<small>{items[i - 1].v ? fmtNum((it.v / items[i - 1].v) * 100, { fmt: "int", locale: loc }) : "—"} %</small></span>}
      <div className="rp-fbox" style={{ background: C(i) }}><b>{F(cfg, loc)(it.v)}</b><span>{it.label}</span></div>
    </div>))}</div>
  );
}

export const RENDERERS = { kpi: Kpi, combo: Combo, rank: Rank, mix: Mix, table: Table, funnel: Funnel };
