import { useEffect, useRef, useState } from "react";
import { asleep, whenAwake } from "./sleep.js";
import { useRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { skillPrompt } from "./api.js";
import { API } from "./api.js";
import useLlm from "./useLlm.js";
import { enqueueLlm } from "./llmQueue.js";
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";
import { notify, newSince } from "./notify.js";

// Contenu générique : invoque un Skill via la Gateway, aucune logique métier ici.
// Le résultat est mis en cache côté Gateway : au démarrage, un résultat de moins de `refresh` minutes est repris sans relancer le LLM,
// puis UNE actualisation automatique a lieu `refresh` minutes après la dernière réponse (0 = manuel, ↻ pour forcer).
export default function SkillTile({ onProblem, skill, refresh: tileRefresh, onRefresh, onOpenDetail }) {
  const t = useT();
  const locked = useLockedMcps();
  const dflt = useRefreshDefault();
  const refresh = tileRefresh ?? dflt; // sans réglage propre : défaut global (panneau Moteur LLM)
  const [state, setState] = useState({ loading: true });
  const [ranAt, setRanAt] = useState(0); // epoch (s)
  const [now, setNow] = useState(Date.now());
  const [started, setStarted] = useState(0); // début du chargement en cours (secondes écoulées affichées)
  const { active: engine, fallback } = useLlm(); // le skill s'exécute avec le LLM choisi ; il est relancé si on en change
  const pulse = useRefreshPulse();
  // Édition du prompt (texte d'instructions du skill) : outils autorisés et format de sortie ne sont pas modifiables ici.
  const [pe, setPe] = useState(null); // null = fermé ; { prompt, default, custom, tools, max_steps, text, busy, err }
  const openPrompt = () => skillPrompt.get(skill).then((p) => setPe({ ...p, text: p.prompt })).catch((e) => setPe({ err: e.message, text: "", tools: [] }));
  const savePrompt = async (reset) => {
    setPe((p) => ({ ...p, busy: true, err: "" }));
    try {
      const r = reset ? await skillPrompt.reset(skill) : await skillPrompt.save(skill, pe.text);
      setPe(null);
      load(true); // nouveau prompt : on relance tout de suite (le cache est de toute façon propre à chaque prompt)
      return r;
    } catch (e) { setPe((p) => ({ ...p, busy: false, err: e.message })); }
  };
  const seq = useRef(0); // ignore les réponses d'un lancement périmé
  const [queued, setQueued] = useState(false); // en attente de son tour dans la file LLM

  // Passe par la file FIFO globale (llmQueue) : une seule requête LLM à la fois, dans l'ordre d'arrivée.
  const load = (force = false) => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    setQueued(true);
    return enqueueLlm(() => { setQueued(false); return id === seq.current ? runNow(id, force) : undefined; }); // relancé entre-temps : on saute
  };
  const runNow = (id, force) => {
    setStarted(Date.now());
    return fetch(`${API}/api/skills/${skill}/run?max_age=${force ? 0 : refresh * 60}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || r.statusText);
        return body;
      })
      .then((data) => {
        if (id !== seq.current) return;
        setState({ data }); setRanAt(data.ran_at || Date.now() / 1000);
        if (skill === "mail-prioritizer" && !data.cached) { // notification : nouveaux mails urgents
          const its = data.items || [];
          const fresh = new Set(newSince("skill:" + skill, its.map((i) => i.id)));
          its.filter((i) => i.priority === "high" && fresh.has(i.id)).forEach((i) => { notify("mail", i.id, t("Mail urgent"), i.subject); onProblem?.(); });
        }
        if (!data.cached) pulse(); // vraie actualisation (pas un résultat repris du cache)
        if (!data.cached) window.dispatchEvent(new Event("llm-changed")); // rafraîchit l'état (secours éventuel)
      })
      .catch((error) => { if (id === seq.current) { onProblem?.(); setState((s) => ({ ...s, loading: false, error: error.message })); setRanAt(Date.now() / 1000); } });
  };

  useEffect(() => {
    if (engine === null) return; // moteur pas encore connu : évite un double lancement au démarrage
    load();
  }, [skill, engine === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Changement de moteur LLM : relance forcée (sans cache), en file d'attente avec les autres tuiles.
  const reload = useRef();
  reload.current = () => load(true);
  useEffect(() => {
    const h = () => reload.current();
    window.addEventListener("llm-engine-changed", h);
    return () => window.removeEventListener("llm-engine-changed", h);
  }, []);

  // Une seule actualisation, `refresh` minutes après la dernière réponse (pas de boucle serrée : ménage le LLM distant).
  useEffect(() => {
    if (!refresh || !ranAt) return;
    let cancel = () => {};
    const id = setTimeout(() => { cancel = whenAwake(() => load(true)); }, Math.max(5000, ranAt * 1000 + refresh * 60000 - Date.now()));
    return () => { clearTimeout(id); cancel(); };
  }, [ranAt, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, state.loading ? 1000 : 30000); return () => clearInterval(id); }, [state.loading]);

  const mins = (ms) => Math.max(0, Math.round(ms / 60000));
  return (
    <>
      {engine && <p className="muted ask-engine" title={t("Changer : menu LLM > Moteur LLM…")}>{t("LLM : {engine}", { engine })}</p>}
      {fallback && <p className="err ask-engine" title={fallback}>{t("⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé", { fallback })}</p>}
      <div className="ask-tempo">
        <label title={t("Délai entre deux actualisations automatiques (0 = manuel). Évite de saturer le LLM.")}>{t("Actualiser toutes les")}
          <input type="number" min="0" max="1440" value={refresh} onChange={(e) => onRefresh?.(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))} /> {t("min")}
        </label>
        <button onClick={() => load(true)} disabled={state.loading} title={t("Relancer maintenant")}><span className={state.loading ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        <button onClick={() => (pe ? setPe(null) : openPrompt())} title={t("Voir / modifier le prompt de ce skill")}>✎ {t("Prompt")}</button>
        {ranAt > 0 && !state.loading && <span className="muted">{state.data?.cached ? t("en cache") + " · " : ""}{t("il y a {n} min", { n: mins(now - ranAt * 1000) })}{refresh ? " · " + t("prochaine dans {n} min", { n: mins(ranAt * 1000 + refresh * 60000 - now) }) : ""}</span>}
      </div>
      {pe && (
        <div className="prompt-edit">
          {pe.err && !pe.tools?.length && <p className="err">{pe.err}</p>}
          {pe.tools && (pe.prompt !== undefined) && <>
            <p className="muted">{t("{prompt} · outils autorisés (non modifiables) : {tools} · {steps} étapes max · le format de sortie (schema.json) est ajouté automatiquement.", { prompt: pe.custom ? t("Prompt personnalisé") : t("Prompt d'origine"), tools: pe.tools.join(", ") || t("aucun"), steps: pe.max_steps })}</p>
            <textarea value={pe.text} spellCheck={false} onChange={(e) => setPe({ ...pe, text: e.target.value })} />
            {pe.err && <p className="err">{pe.err}</p>}
            <div className="prompt-actions">
              <button className="primary" disabled={pe.busy || !pe.text.trim() || pe.text.trim() === pe.prompt.trim()} onClick={() => savePrompt(false)}>{t("Enregistrer et relancer")}</button>
              <button disabled={pe.busy || !pe.custom} onClick={() => savePrompt(true)} title={t("Revenir au prompt du SKILL.md")}>{t("Réinitialiser")}</button>
              <button onClick={() => setPe(null)}>{t("Fermer")}</button>
            </div>
          </>}
        </div>
      )}
      {state.loading && queued && <p className="muted">{t("En attente de son tour (file d'attente LLM)…")}</p>}
      {state.loading && !queued && <p>{t("Analyse en cours… {s} s", { s: Math.round((now - started) / 1000) })} <span className="muted">{t("(environ 1 min avec un LLM distant, 2 min en local)")}</span></p>}
      {state.error && locked.length > 0 && /introuvable|indisponible|inactif|401|403/i.test(state.error) && <LockedNotice />}
      {state.error && <p className="err">{t("Erreur : {error}", { error: state.error })}</p>}
      <div className="cols">{state.data?.items.map((i) => (
        <article key={i.id} className={`item clickable ${i.priority}`} title={t("Cliquer pour voir le détail")}
          onClick={() => onOpenDetail?.(state.data.has_detail === false
            ? { key: `${skill}:${i.id}`, type: "tool", title: i.subject, data: i } // pas de detail_tool : on montre l'élément tel que le skill l'a produit
            : { key: `${skill}:${i.id}`, type: "detail", skill, itemId: i.id, title: i.subject })}>
          <strong>{i.subject}</strong>
          <p>{i.summary}</p>
        </article>
      ))}</div>
    </>
  );
}
