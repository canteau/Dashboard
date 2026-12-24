import { useCallback, useEffect, useRef, useState } from "react";
import { healthApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const fmtUp = (s) => (s < 90 ? `${s} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const level = (ratio) => (ratio >= 1 ? "bad" : ratio >= 0.7 ? "warn" : "ok");

function Gauge({ label, value, max, text, title }) {
  const r = max ? value / max : 0;
  return (
    <div className="hl-gauge" title={title}>
      <span className="hl-gl">{label}</span>
      <div className={`hl-bar ${level(r)}`}><div style={{ width: `${Math.min(100, Math.round(r * 100))}%` }} /></div>
      <span className="hl-gv">{text}</span>
    </div>
  );
}

// Santé de l'application : Gateway, charge machine, LLM, processus enfants et ORPHELINS. « Stop / Start » remet tout
// d'aplomb (Gateway, MCP, LLM déchargé, orphelins) ; « Nettoyer » arrête seulement les orphelins sans toucher à la Gateway.
export default function HealthTile() {
  const { t } = useI18n();
  const [h, setH] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(() => healthApi.get().then((d) => { if (alive.current) { setH(d); setErr(""); } }).catch((e) => alive.current && setErr(e.message)), []);
  useEffect(() => { load(); const id = setInterval(() => { if (!document.hidden) load(); }, 4000); return () => clearInterval(id); }, [load]);

  const clean = async () => {
    setBusy("clean"); setMsg("");
    try { const r = await healthApi.cleanup(); setMsg(t("{n} processus orphelin(s) arrêté(s).", { n: r.stopped })); await load(); }
    catch (e) { setMsg(e.message); } finally { setBusy(""); }
  };
  const restart = async () => {
    if (!window.dashboard?.restartGateway) return setMsg(t("Stop / Start disponible seulement dans l'application Electron."));
    if (!confirm(t("Tout arrêter puis relancer (Gateway, MCP, LLM) ? Les calculs en cours seront perdus ; la fenêtre se recharge."))) return;
    setBusy("restart"); setMsg(t("Arrêt puis relance en cours…"));
    try { await window.dashboard.restartGateway(); } catch (e) { setMsg(e.message); setBusy(""); }
  };

  if (!h) return <p className={err ? "err" : "muted"} style={{ padding: 10 }}>{err ? t("Erreur : {error}", { error: err }) : t("Chargement…")}</p>;
  const { gateway: g, machine: m, llm, orphans, children } = h;
  const orph = orphans.length;
  const loadWarn = m.load[0] > m.cpus * 1.2;
  return (
    <div className="hl">
      <div className={`hl-status ${orph || loadWarn ? "warn" : "ok"}`}>
        <span className="hl-dot" />
        {orph ? t("{n} processus orphelin(s) détecté(s)", { n: orph }) : loadWarn ? t("Machine très chargée") : t("Tout est en ordre")}
      </div>
      <Gauge label={t("Charge")} value={m.load[0]} max={m.cpus} text={`${m.load[0]} / ${m.cpus}`} title={t("Charge moyenne sur 1 min / nombre de cœurs")} />
      <Gauge label={t("Gateway CPU")} value={g.cpu} max={m.cpus * 100} text={`${Math.round(g.cpu)} %`} title={t("100 % = un cœur ; le LLM peut en utiliser plusieurs")} />
      <Gauge label={t("Mémoire")} value={m.mem_percent} max={100} text={`${m.mem_percent} %`} title={`${m.mem_used_mb} / ${m.mem_total_mb} Mo`} />
      <dl className="hl-info">
        <div><dt>{t("Gateway")}</dt><dd>pid {g.pid} · {fmtUp(g.uptime)} · {g.rss_mb} Mo · {g.threads} threads{g.managed ? "" : ` · ${t("non surveillée")}`}</dd></div>
        <div><dt>LLM</dt><dd title={llm.engine}>{llm.engine}</dd></div>
        <div><dt>{t("Appels LLM")}</dt><dd>{llm.running ? `${llm.running} ${t("en cours")} · ` : ""}{llm.calls} · {t("moy.")} {(llm.avg_ms / 1000).toFixed(1)} s · {llm.errors} {t("erreur(s)")}</dd></div>
        {!llm.remote && <div><dt>{t("Threads LLM")}</dt><dd>{llm.threads} / {llm.threads_max}</dd></div>}
        <div><dt>{t("Processus MCP")}</dt><dd>{children.length}</dd></div>
      </dl>
      {orph > 0 && (
        <ul className="hl-orph">{orphans.map((o) => <li key={o.pid}>{o.kind === "gateway" ? "Gateway" : "MCP"} · pid {o.pid} · {o.cpu} % CPU</li>)}</ul>
      )}
      <div className="hl-actions">
        <button onClick={clean} disabled={!!busy || !orph} title={t("Arrête les processus orphelins du projet (autres Gateways, MCP sans parent)")}>{busy === "clean" ? "…" : t("Nettoyer les orphelins")}</button>
        <button className="hl-restart" onClick={restart} disabled={!!busy} title={t("Arrête puis relance la Gateway, les MCP et le LLM, supprime les orphelins, recharge la fenêtre")}>{busy === "restart" ? "…" : `⟳ ${t("Stop / Start")}`}</button>
      </div>
      {msg && <p className="muted hl-msg">{msg}</p>}
    </div>
  );
}
