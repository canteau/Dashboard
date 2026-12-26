import { useEffect, useState } from "react";
import { asleep } from "./sleep.js";
import { llmApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const KINDS = { local: "local", remote: "distant", fallback: "secours local" }; // clés françaises, traduites au rendu
const sec = (ms) => (ms >= 10000 ? `${Math.round(ms / 1000)} s` : `${(ms / 1000).toFixed(1)} s`);
const hhmmss = (t, loc) => new Date(t * 1000).toLocaleTimeString(loc);

// Tuile « Activité LLM » : appels au moteur en cours et récents (origine, moteur réellement utilisé, durée, erreurs, tokens).
// Données du journal de la Gateway (mémoire, sans contenu de prompt) ; relues toutes les 3 s tant que la fenêtre est visible.
export default function LlmActivityTile({ onOpenDetail }) {
  const { t: tt, locale } = useI18n();
  const kind = (k, dflt) => (KINDS[k] ? tt(KINDS[k]) : dflt);
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [gpuHist, setGpuHist] = useState([]); // dernières charges GPU (%), pour la courbe
  const [now, setNow] = useState(Date.now() / 1000);

  useEffect(() => {
    let off = false;
    const tick = () => (document.hidden || asleep()) ? null : llmApi.activity()
      .then((r) => { if (!off) { setD(r); setError(""); setGpuHist((h) => (r.gpu?.stats ? [...h, r.gpu.stats.load].slice(-40) : [])); setNow(Date.now() / 1000); } })
      .catch((e) => !off && setError(e.message));
    tick();
    const id = setInterval(tick, document.documentElement.dataset.eco === "on" ? 10000 : 3000);
    window.addEventListener("llm-changed", tick);
    return () => { off = true; clearInterval(id); window.removeEventListener("llm-changed", tick); };
  }, []);
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now() / 1000); }, 1000); return () => clearInterval(id); }, []);

  if (error && !d) return <p className="err">{tt("Erreur : {error}", { error })}</p>;
  if (!d) return <p>{tt("Chargement…")}</p>;
  const t = d.totals, avg = t.calls ? t.ms / t.calls : 0;
  const bars = [...d.calls].reverse().slice(-40); // du plus ancien au plus récent
  const max = Math.max(1, ...bars.map((c) => c.ms));
  const detail = (c) => onOpenDetail?.({
    key: `llm:${c.id}`, type: "tool", title: tt("Appel LLM #{id}", { id: c.id }),
    data: { [tt("heure")]: hhmmss(c.t, locale), [tt("origine")]: c.origin || tt("(inconnue)"), [tt("moteur")]: `${kind(c.kind, "?")} · ${c.engine}`, [tt("durée")]: sec(c.ms),
      [tt("statut")]: c.error ? tt("erreur : {error}", { error: c.error }) : "OK", [tt("messages / outils")]: tt("{m} / {o} (~{n} car.)", { m: c.messages, o: c.tools, n: c.chars }),
      [tt("appels d'outils demandés")]: String(c.tool_calls), tokens: c.prompt_tokens != null ? tt("{i} en entrée, {o} en sortie", { i: c.prompt_tokens, o: c.completion_tokens ?? "?" }) : tt("(non communiqués)") },
  });
  return (
    <>
      <p className="llmp-active"><span className={`status ${d.running.length ? "on" : ""}`} /> {d.active}</p>
      {d.gpu && (
        <div className="llma-gpu">
          <span className={`gpu-state ${d.gpu.stats ? "on" : "wait"}`}><i className="gpu-dot" aria-hidden="true" />GPU (Vulkan)</span>
          {d.gpu.stats ? (
            <>
              <span><b>{d.gpu.stats.load} %</b> {tt("charge")}</span>
              {d.gpu.stats.mem_total_mb > 0 && <span><b>{d.gpu.stats.mem_used_mb}</b> / {d.gpu.stats.mem_total_mb} {tt("Mo de mémoire")}</span>}
              <span className="muted">{d.gpu.stats.name}</span>
              {gpuHist.length > 1 && (
                <svg viewBox={`0 0 ${(gpuHist.length - 1) * 4} 30`} preserveAspectRatio="none" className="sys-spark" aria-label={tt("Charge du GPU")}>
                  <polyline fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={gpuHist.map((v, i) => `${i * 4},${30 - (v / 100) * 30}`).join(" ")} />
                </svg>
              )}
            </>
          ) : <span className="muted">{tt("Charge non mesurable sur ce GPU (nvidia-smi ou AMD requis).")}</span>}
        </div>
      )}
      <div className="llma-stats">
        <span><b>{t.calls}</b> {tt("appels")}</span>
        <span className={t.errors ? "err" : ""}><b>{t.errors}</b> {tt("erreurs")}</span>
        <span><b>{avg ? sec(avg) : "–"}</b> {tt("en moyenne")}</span>
        {(t.prompt_tokens || t.completion_tokens) > 0 && <span><b>{Math.round((t.prompt_tokens + t.completion_tokens) / 1000)}k</b> {tt("tokens")}</span>}
        <button onClick={() => llmApi.clearActivity().then(setD)} title={tt("Remettre le journal à zéro")}>{tt("Effacer")}</button>
      </div>
      {bars.length > 0 && (
        <svg viewBox={`0 0 ${bars.length * 4} 30`} preserveAspectRatio="none" className="sys-spark" aria-label={tt("Durée des derniers appels")}>
          {bars.map((c, i) => <rect key={c.id} x={i * 4 + 0.5} width="3" y={30 - (c.ms / max) * 30} height={(c.ms / max) * 30} fill={c.error ? "#c2403a" : "currentColor"} opacity=".7" />)}
        </svg>
      )}
      {d.running.length > 0 && <h4>{tt("En cours")}</h4>}
      {d.running.map((c) => (
        <article key={c.id} className="item low llma-row"><span className="sys-name">{c.origin || tt("appel LLM")}</span><span>{sec((now - c.t) * 1000)} …</span></article>
      ))}
      <h4>{tt("Récents")}</h4>
      {!d.calls.length && <p className="muted">{tt("Aucun appel depuis le démarrage de la Gateway.")}</p>}
      {d.calls.map((c) => (
        <article key={c.id} className={`item clickable llma-row ${c.error ? "high" : c.kind === "fallback" ? "medium" : "low"}`} title={c.error || tt("Cliquer pour voir le détail")} onClick={() => detail(c)}>
          <span className="sys-name">{c.origin || tt("appel LLM")}<small className="muted"> · {kind(c.kind, tt("erreur"))}</small></span>
          <span>{hhmmss(c.t, locale)}</span><span>{sec(c.ms)}</span>
        </article>
      ))}
    </>
  );
}
