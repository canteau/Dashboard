import { useEffect, useState } from "react";
import { getSystem } from "./api.js";
import { useT } from "./i18n.jsx";

export const INTERVALS = [5, 10, 15, 20, 30, 60]; // secondes
const HISTORY = 60;
const gb = (b) => (b / 1024 ** 3).toFixed(1);
const mb = (b) => Math.round(b / 1024 ** 2);

// Courbe de l'historique (0–100 %).
function Spark({ values, label, value }) {
  const pts = values.map((v, i) => `${(i / (HISTORY - 1)) * 100},${30 - (Math.min(v, 100) / 100) * 30}`).join(" ");
  return (
    <div className="sys-card">
      <div className="sys-card-head"><span>{label}</span><strong>{value}</strong></div>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="sys-spark">
        <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

const PIE_COLORS = ["#4361ee", "#10b981", "#f59e0b", "#a855f7", "#f43f5e", "#06b6d4"]; // lisibles en thème clair comme sombre

// Camembert (anneau) SVG : la taille suit celle de la tuile (largeur 100 % du conteneur), donc redimensionnable à la volée.
// `slices` : [{ label, value, color }] ; le total = 100 % de l'anneau ; `center` : texte au centre.
function Pie({ title, slices, center, sub }) {
  const total = slices.reduce((a, b) => a + b.value, 0) || 1;
  let acc = 0;
  return (
    <div className="sys-pie">
      <div className="sys-pie-title">{title}</div>
      <svg viewBox="0 0 42 42" className="sys-pie-svg" role="img" aria-label={`${title} : ${center}`}>
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="6" />
        {slices.map((sl, i) => {
          const len = (sl.value / total) * 100;
          const el = (
            <circle key={i} cx="21" cy="21" r="15.9155" fill="none" stroke={sl.color} strokeWidth="6"
              strokeDasharray={`${Math.max(0, len - 0.4)} ${100 - Math.max(0, len - 0.4)}`} strokeDashoffset={25 - acc} />
          );
          acc += len;
          return el;
        })}
        <text x="21" y="21.8" textAnchor="middle" className="sys-pie-center">{center}</text>
        {sub && <text x="21" y="27" textAnchor="middle" className="sys-pie-sub">{sub}</text>}
      </svg>
      <ul className="sys-pie-legend">
        {slices.filter((x) => x.value > 0).map((sl, i) => (
          <li key={i}><i style={{ background: sl.color }} />{sl.label}<b>{((sl.value / total) * 100).toFixed(0)} %</b></li>
        ))}
      </ul>
    </div>
  );
}

// Tuile système : CPU, mémoire, processus ; rafraîchie toutes les `interval` secondes (réglable dans la tuile).
export default function SystemTile({ interval = 5, view = "lines", onInterval, onView, onOpenDetail, eco = false }) {
  const t = useT();
  const every = eco ? Math.max(interval, 30) : interval; // mode économique : au plus une mesure toutes les 30 s
  const [snap, setSnap] = useState(null);
  const [hist, setHist] = useState({ cpu: [], mem: [] });
  const [error, setError] = useState("");
  const [sort, setSort] = useState("cpu");

  useEffect(() => {
    let off = false;
    const tick = () => document.hidden ? null : getSystem()
      .then((d) => {
        if (off) return;
        setSnap(d); setError("");
        setHist((h) => ({ cpu: [...h.cpu, d.cpu.percent].slice(-HISTORY), mem: [...h.mem, d.memory.percent].slice(-HISTORY) }));
      })
      .catch((e) => !off && setError(e.message));
    tick();
    const id = setInterval(() => { if (!document.hidden) tick(); }, every * 1000);
    return () => { off = true; clearInterval(id); };
  }, [every]);

  const procs = snap ? [...snap.processes].sort((a, b) => (sort === "cpu" ? b.cpu - a.cpu : b.rss - a.rss)).slice(0, 15) : [];
  return (
    <>
      <div className="sys-bar">
        <label>{t("Rafraîchir toutes les")}
          <select value={interval} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => onInterval?.(Number(e.target.value))}>
            {INTERVALS.map((s) => <option key={s} value={s}>{s} s</option>)}
          </select>
        </label>
        <div className="sys-view" title={t("Type de graphiques")}>
          <button className={view === "lines" ? "on" : ""} onClick={() => onView?.("lines")}>{t("Courbes")}</button>
          <button className={view === "pies" ? "on" : ""} onClick={() => onView?.("pies")}>{t("Camemberts")}</button>
        </div>
        {error && <span className="err">{t("Erreur : {error}", { error })}</span>}
      </div>
      {!snap && !error && <p>{t("Chargement…")}</p>}
      {snap && (
        <>
          {view === "pies" ? (
            <div className="sys-pies">
              <Pie title={t("CPU ({n} cœurs)", { n: snap.cpu.cores.length })} center={`${snap.cpu.percent.toFixed(0)} %`} sub={t("utilisé")}
                slices={[{ label: t("Utilisé"), value: snap.cpu.percent, color: PIE_COLORS[0] }, { label: t("Libre"), value: Math.max(0, 100 - snap.cpu.percent), color: "#64748b55" }]} />
              <Pie title={t("Mémoire")} center={`${snap.memory.percent.toFixed(0)} %`} sub={t("{used} / {total} Go", { used: gb(snap.memory.used), total: gb(snap.memory.total) })}
                slices={[{ label: t("Utilisée"), value: snap.memory.percent, color: PIE_COLORS[1] }, { label: t("Libre"), value: Math.max(0, 100 - snap.memory.percent), color: "#64748b55" }]} />
              {snap.memory.swap_total > 0 && (
                <Pie title={t("Swap")} center={`${snap.memory.swap_percent.toFixed(0)} %`} sub={t("utilisé")}
                  slices={[{ label: t("Utilisé"), value: snap.memory.swap_percent, color: PIE_COLORS[2] }, { label: t("Libre"), value: Math.max(0, 100 - snap.memory.swap_percent), color: "#64748b55" }]} />
              )}
              <Pie title={sort === "cpu" ? t("Processus : part du CPU") : t("Processus : part de la mémoire")} center={`${procs.length}`} sub={t("premiers")}
                slices={[...procs.slice(0, 5).map((p, i) => ({ label: p.name, value: sort === "cpu" ? p.cpu : p.mem, color: PIE_COLORS[i % PIE_COLORS.length] })),
                  { label: t("Autres"), value: Math.max(0, (sort === "cpu" ? snap.cpu.percent : snap.memory.percent) - procs.slice(0, 5).reduce((a, p) => a + (sort === "cpu" ? p.cpu : p.mem), 0)), color: "#64748b88" }]} />
            </div>
          ) : (
            <div className="sys-cards">
              <Spark values={hist.cpu} label={t("CPU ({n} cœurs)", { n: snap.cpu.cores.length })} value={`${snap.cpu.percent.toFixed(0)} %`} />
              <Spark values={hist.mem} label={t("Mémoire {used} / {total} Go", { used: gb(snap.memory.used), total: gb(snap.memory.total) })} value={`${snap.memory.percent.toFixed(0)} %`} />
            </div>
          )}
          <p className="muted">{t("Charge moyenne {load} · Swap {swap} % · {n} processus", { load: snap.cpu.load.map((l) => l.toFixed(2)).join(" · "), swap: snap.memory.swap_percent.toFixed(0), n: snap.process_count })}</p>
          <h4>{t("Processus")} <button className={`sys-sort ${sort === "cpu" ? "on" : ""}`} onClick={() => setSort("cpu")}>CPU</button>
            <button className={`sys-sort ${sort === "mem" ? "on" : ""}`} onClick={() => setSort("mem")}>{t("Mémoire")}</button></h4>
          {procs.map((p) => (
            <article key={p.pid} className="sys-proc item clickable low" title={t("Cliquer pour voir le détail")}
              onClick={() => onOpenDetail?.({
                key: `proc:${p.pid}`, type: "tool", title: `${p.name} (${p.pid})`,
                data: { pid: String(p.pid), name: p.name, user: p.user, status: p.status, threads: String(p.threads),
                  cpu: `${p.cpu} %`, memory: `${p.mem} % (${mb(p.rss)} ${t("Mo")})`, cmdline: p.cmdline || t("(aucune)") },
              })}>
              <span className="sys-name">{p.name}</span><span>{p.cpu.toFixed(1)} %</span><span>{mb(p.rss)} {t("Mo")}</span>
            </article>
          ))}
        </>
      )}
    </>
  );
}
