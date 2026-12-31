import { LockedNotice, SealedNotice, useLockedMcps, useVaultSealed } from "./VaultNotice.jsx";
import { asleep, whenAwake } from "./sleep.js";
import { resultTrigger } from "./alertRules.js";
import { Linkify, findLink, openExternal } from "./links.jsx";
import { getMcps, mcpAsk, mcpCreds } from "./api.js";
import { useEffect, useRef, useState } from "react";
import useLlm from "./useLlm.js";
import { enqueueLlm } from "./llmQueue.js";
import { useT } from "./i18n.jsx";
import NetError from "./NetError.jsx";
import { notify, newSince } from "./notify.js";
import { getRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";

// Zone de demande d'une tuile MCP. Le prompt validé est ENREGISTRÉ dans la tuile (`saved` = { text, rewritten, limit, allowWrite }) :
// il devient le prompt par défaut, relancé à chaque démarrage (sauf s'il autorise des modifications : lancement manuel).
// Il se modifie comme à la création : texte libre -> reformulation -> validation.
function Ask({ onProblem, rules, mcp, tileId, saved, onSave, onOpenDetail, onItems }) {
  const t = useT();
  const pulse = useRefreshPulse();
  const [editing, setEditing] = useState(!saved?.rewritten);
  const [text, setText] = useState(""); // saisie brute d'une première demande (jamais enregistrée)
  const [rewritten, setRewritten] = useState(saved?.rewritten || ""); // = le prompt par défaut, enregistré automatiquement
  const [allowWrite, setAllowWrite] = useState(!!saved?.allowWrite);
  const [limit, setLimit] = useState(saved?.limit || 10);
  const [refresh, setRefresh] = useState(saved?.refresh ?? getRefreshDefault()); // minutes entre deux relances automatiques (0 = manuel)
  const [ranAt, setRanAt] = useState(0); // epoch (s) de la dernière exécution ou du résultat en cache
  const [now, setNow] = useState(Date.now());
  const [phase, setPhase] = useState("idle"); // idle | rewriting | running | done
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const { active: engine, fallback } = useLlm(); // LLM utilisé : suit le choix du menu LLM (local, autre)
  const busy = phase === "rewriting" || phase === "running" || phase === "queued";
  const lastSig = useRef(""); // dernière signature de déclencheur (une alerte par changement)
  const rulesRef = useRef(rules); rulesRef.current = rules;
  const queued = useRef(false); // une demande de cette tuile attend déjà son tour

  // Enregistre le prompt courant comme défaut de la tuile (l'ancien est simplement remplacé).
  const save = (over = {}) => onSave({ rewritten, limit, allowWrite, refresh, ...over });
  const authFailure = (msg) => /\b(401|403)\b|unauthori|forbidden|authentification|identifiants?/i.test(msg || "");

  // maxAge (s) : au démarrage, un résultat de moins de `refresh` minutes est repris du cache (pas d'appel au LLM).
  // Toute exécution passe par la file FIFO globale (llmQueue) : une seule requête LLM à la fois, dans l'ordre d'arrivée.
  const execute = (req, write, lim, maxAge = 0) => {
    if (queued.current) return Promise.resolve();
    queued.current = true;
    setPhase("queued"); setError("");
    return enqueueLlm(async () => { queued.current = false; await runNow(req, write, lim, maxAge); });
  };
  const runNow = async (req, write, lim, maxAge = 0) => {
    setPhase("running"); setError("");
    setResult((r) => (r?.items?.length ? r : null)); // les dernières données restent si le réseau tombe ; un message seul est effacé
    try {
      const r = await mcpAsk.run(mcp, req, write, lim, tileId, maxAge);
      setResult(r); setRanAt(r.ran_at || Date.now() / 1000);
      if (mcp === "jira" && !r.cached && r.items?.length) { // notification : nouveaux tickets
        const key = (it) => String(it.fields?.key || it.fields?.id || it.title);
        const fresh = new Set(newSince(`mcp:${mcp}:${tileId}`, r.items.map(key)));
        r.items.filter((it) => fresh.has(key(it))).forEach((it) => { notify("ticket", key(it), t("Jira : nouveau ticket"), it.title); onProblem?.(); });
      }
      if (!r.cached && resultTrigger(rulesRef.current, r, lastSig)) onProblem?.();
      if (!r.cached) { pulse(); window.dispatchEvent(new Event("llm-changed")); }
      if (authFailure(r.answer) && /^L'action a échoué/.test(r.answer)) window.dispatchEvent(new CustomEvent("mcp-auth-error", { detail: tileId }));
    } catch (e) {
      onProblem?.(); setError(e.message); setRanAt(Date.now() / 1000); // en erreur aussi : on attend la temporisation avant de réessayer
      if (authFailure(e.message)) window.dispatchEvent(new CustomEvent("mcp-auth-error", { detail: tileId }));
    }
    setPhase("done");
  };

  // Au démarrage : le prompt enregistré est relancé (lecture seule uniquement), avec un léger décalage entre tuiles.
  useEffect(() => {
    if (!saved?.rewritten || saved.allowWrite) return;
    const id = setTimeout(() => execute(saved.rewritten, false, saved.limit || 10, (saved.refresh ?? getRefreshDefault()) * 60), Math.random() * 2500);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Bouton ↻ de l'en-tête de la tuile : relance le prompt enregistré (lecture seule uniquement).
  const manual = useRef();
  manual.current = () => (saved?.rewritten && !saved.allowWrite && !editing && !busy ? execute(saved.rewritten, false, limit) : undefined);
  useEffect(() => {
    const h = (e) => { if (e.detail === tileId) manual.current(); };
    window.addEventListener("mcp-refresh", h);
    return () => window.removeEventListener("mcp-refresh", h);
  }, [tileId]);

  // Changement de moteur LLM : le prompt enregistré (lecture seule) est relancé sans cache, à la suite des autres tuiles.
  const rerun = useRef();
  rerun.current = () => (saved?.rewritten && !saved.allowWrite && !editing ? execute(saved.rewritten, false, limit) : undefined);
  useEffect(() => {
    const h = () => rerun.current();
    window.addEventListener("llm-engine-changed", h);
    return () => window.removeEventListener("llm-engine-changed", h);
  }, []);

  // Actualisation automatique : UNE relance `refresh` minutes après la dernière réponse (jamais en boucle serrée), tant que
  // le prompt est enregistré en lecture seule. 0 = désactivée. Le compte à rebours repart après chaque réponse.
  useEffect(() => {
    if (!ranAt || !saved?.rewritten || saved.allowWrite || editing || !refresh) return;
    const wait = Math.max(5000, ranAt * 1000 + refresh * 60000 - Date.now());
    let cancel = () => {};
    const id = setTimeout(() => { cancel = whenAwake(() => execute(saved.rewritten, false, limit)); }, wait);
    return () => { clearTimeout(id); cancel(); };
  }, [ranAt, refresh, saved?.rewritten, saved?.allowWrite, editing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, 30000); return () => clearInterval(id); }, []);

  // Données du tableau / graphique : toujours celles de la dernière réponse (relance, cache, actualisation) et au même nombre
  // que la liste affichée (`limit`). On garde les anciennes pendant une relance : elles sont remplacées à l'arrivée de la réponse.
  useEffect(() => {
    if (!result) return;
    const raw = (result.raw?.length ? result.raw : result.items.map((it) => it.fields)).slice(0, limit);
    onItems?.({ raw, total: result.raw?.length || result.items.length, ranAt: ranAt || result.ran_at, cached: !!result.cached, fromRaw: !!result.raw?.length });
  }, [result, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  // Frappe dans le prompt : enregistrée toute seule après une courte pause.
  useEffect(() => {
    if (!editing || !rewritten.trim() || rewritten === saved?.rewritten) return;
    const id = setTimeout(() => save(), 700);
    return () => clearTimeout(id);
  }, [rewritten]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reformulation (LLM) d'un texte libre ou du prompt courant : le résultat REMPLACE le prompt et devient le défaut.
  const reformulate = async (source) => {
    if (!source.trim() || busy) return;
    setPhase("rewriting"); setError("");
    try {
      const r = await mcpAsk.rewrite(mcp, source);
      setRewritten(r.rewritten); setText("");
      save({ rewritten: r.rewritten });
      window.dispatchEvent(new Event("llm-changed"));
    } catch (er) { setError(er.message); }
    setPhase("idle");
  };
  const run = () => { save(); setEditing(false); execute(rewritten, allowWrite, limit); };
  const changeLimit = (n) => { setLimit(n); if (saved) save({ limit: n }); };
  const changeRefresh = (m) => { setRefresh(m); if (saved) save({ refresh: m }); };
  const changeWrite = (v) => { setAllowWrite(v); if (rewritten.trim()) save({ allowWrite: v }); };
  const mins = (ms) => Math.max(0, Math.round(ms / 60000));

  return (
    <section className="ask">
      {engine && <p className="muted ask-engine" title={t("Changer : menu LLM > Moteur LLM…")}>{t("LLM : {engine}", { engine })}</p>}
      {fallback && <p className="err ask-engine" title={fallback}>{t("⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé", { fallback })}</p>}

      {!editing && saved?.rewritten && (
        <div className="ask-saved">
          <span className="ask-label">{t("Demande par défaut")}</span>
          <p className="ask-quote">{saved.rewritten}</p>
          {saved.allowWrite && <p className="muted">{t("Autorise les actions qui modifient : lancement manuel uniquement.")}</p>}
          {!saved.allowWrite && (
            <div className="ask-tempo">
              <label title={t("Délai entre deux actualisations automatiques de cette tuile (0 = manuel). Évite de saturer le LLM distant.")}>{t("Actualiser toutes les")}
                <input type="number" min="0" max="1440" value={refresh} onChange={(e) => changeRefresh(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))} /> {t("min")}
              </label>
              <button onClick={() => execute(saved.rewritten, false, limit)} disabled={busy} title={phase === "running" ? t("Exécution en cours…") : t("Actualiser maintenant")}><span className={phase === "running" || phase === "queued" ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
              {ranAt > 0 && <span className="muted">
                {[result?.cached && t("en cache"), t("il y a {n} min", { n: mins(now - ranAt * 1000) }), refresh && t("prochaine dans {n} min", { n: mins(ranAt * 1000 + refresh * 60000 - now) })].filter(Boolean).join(" · ")}
              </span>}
            </div>
          )}
          <div className="ask-actions">
            <button onClick={() => { setRewritten(saved.rewritten); setEditing(true); }} disabled={busy}>{t("✎ Modifier")}</button>
            <button onClick={() => execute(saved.rewritten, saved.allowWrite, limit)} disabled={busy}>{phase === "running" ? t("Exécution…") : saved.allowWrite ? t("▶ Lancer") : t("↻ Actualiser")}</button>
          </div>
        </div>
      )}

      {editing && !rewritten && (
        <form onSubmit={(e) => { e.preventDefault(); reformulate(text); }}>
          <textarea rows={2} value={text} placeholder={t("Décris ce que tu veux obtenir de {mcp} (ex. : mes éléments ouverts du jour, par priorité)", { mcp })}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); reformulate(text); } }} />
          <button type="submit" disabled={busy || !text.trim()}>{phase === "rewriting" ? t("Reformulation…") : t("Reformuler")}</button>
        </form>
      )}

      {editing && rewritten && (
        <div className="ask-step">
          <span className="ask-label">{t("Demande par défaut (enregistrée automatiquement)")}</span>
          <textarea rows={3} value={rewritten} onChange={(e) => setRewritten(e.target.value)} disabled={busy} />
          <label className="ask-write" title={t("Par défaut, seules les actions de lecture sont possibles")}>
            <input type="checkbox" checked={allowWrite} onChange={(e) => changeWrite(e.target.checked)} /> {t("Autoriser les actions qui modifient")}
          </label>
          <div className="ask-actions">
            <button onClick={() => reformulate(rewritten)} disabled={busy || !rewritten.trim()} title={t("Faire corriger et reformuler ce texte par le LLM (il remplace la demande)")}>
              {phase === "rewriting" ? t("Reformulation…") : t("Corriger avec le LLM")}
            </button>
            <button className="primary" onClick={run} disabled={busy || !rewritten.trim()}>{phase === "running" ? t("Exécution…") : t("Exécuter")}</button>
            {saved?.rewritten && <button onClick={() => setEditing(false)} disabled={busy}>{t("Fermer")}</button>}
          </div>
        </div>
      )}

      {phase === "queued" && !editing && <p className="muted">{t("En attente de son tour (file d'attente LLM)…")}</p>}
      {phase === "running" && !editing && <p className="muted">{t("Exécution en cours…")}</p>}
      <NetError error={error} />
      {result && (
        <div className="ask-result">
          <div className="ask-head">
            <span className="ask-label">{t("Résultat")}{result.items.length ? ` (${Math.min(limit, result.items.length)} / ${result.items.length})` : ""}</span>
            <label className="ask-limit" title={t("Nombre d'éléments affichés (modifiable, enregistré)")}>{t("Afficher")}
              <input type="number" min="1" max="200" value={limit} onChange={(e) => changeLimit(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} />
            </label>
          </div>
          {result.items.length === 0 && <pre className="long ask-answer"><Linkify text={result.answer || t("(aucun résultat)")} /></pre>}
          <div className="cols">{result.items.slice(0, limit).map((it, i) => (
            <article key={i} className="item clickable low" title={t("Cliquer pour voir le détail")}
              onClick={() => onOpenDetail?.({ key: `ask:${mcp}:${it.title}:${i}`, type: "tool", title: it.title, data: it.fields })}>
              <strong>{it.title}</strong>
              {it.subtitle && <p><Linkify text={it.subtitle} /></p>}
              {findLink(it.fields) && <a href={findLink(it.fields)} className="ext-link" title={t("Ouvrir dans le navigateur")} onClick={(e) => { e.preventDefault(); e.stopPropagation(); openExternal(findLink(it.fields)); }}>{t("↗ Ouvrir dans le navigateur")}</a>}
            </article>
          ))}</div>
          {limit > result.items.length && result.items.length > 0 && <p className="muted">{t("Pour en voir plus, relance (↻ Actualiser).")}</p>}
        </div>
      )}
    </section>
  );
}

// Connexion du MCP (URL, email, jeton API) : le jeton est enregistré côté Gateway, masqué ici, et exploité par le MCP.
// Par défaut les identifiants sont PARTAGÉS par toutes les tuiles du MCP ; en cochant « Uniquement pour cette tuile », les
// valeurs saisies ne concernent que cette tuile (les autres gardent le partagé).
function Credentials({ mcp, tileId }) {
  const t = useT();
  const sealed = useVaultSealed();
  const [info, setInfo] = useState(null); // null = chargement ; { supported: false } = MCP sans identifiants
  const [vals, setVals] = useState({});
  const [own, setOwn] = useState(false); // saisie réservée à cette tuile
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null); // null = ouvert seulement si à configurer
  const [test, setTest] = useState(null); // { ok, message } du dernier test de connexion

  const load = () => mcpCreds.get(mcp, tileId).then((i) => { setInfo(i); setOwn(!!i.own); }).catch(() => setInfo({ supported: false }));
  useEffect(() => { load(); }, [mcp, tileId]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setVals((v) => ({ ...v, [k]: e.target.value }));
  const secretKey = info?.fields?.find((f) => f.secret)?.key;

  const save = async (values) => {
    if (sealed) return;
    setBusy(true); setMsg({ kind: "", text: "" });
    try {
      const r = await mcpCreds.save(mcp, values, tileId, own ? "tile" : "shared");
      setInfo(r); setVals({}); setOwn(!!r.own || own);
      setMsg({ kind: "ok", text: own ? t("Enregistré pour cette tuile seulement.") : t("Enregistré pour toutes les tuiles de ce MCP (sauf celles qui ont leurs propres identifiants).") });
    } catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };
  const runTest = async () => {
    setBusy(true); setTest(null);
    try { setTest(await mcpCreds.test(mcp, tileId)); } catch (e) { setTest({ ok: false, message: e.message }); } finally { setBusy(false); }
  };
  // Une demande échoue sur un refus d'authentification (401/403) : le paramétrage s'ouvre pour corriger le mot de passe/jeton.
  useEffect(() => {
    const h = (e) => { if (e.detail === tileId) { setOpen(true); setMsg({ kind: "err", text: t("La dernière demande a été refusée (authentification) : vérifie ou change le mot de passe / jeton ci-dessous.") }); } };
    window.addEventListener("mcp-auth-error", h);
    return () => window.removeEventListener("mcp-auth-error", h);
  }, [tileId]);
  const useShared = async () => {
    setBusy(true);
    try { await mcpCreds.reset(tileId); setVals({}); await load(); setMsg({ kind: "ok", text: t("Cette tuile utilise de nouveau les identifiants partagés.") }); }
    catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };
  // Le jeton collé est enregistré tout seul après une courte pause de frappe.
  useEffect(() => {
    if (!secretKey || (vals[secretKey] || "").trim().length < 8) return;
    const id = setTimeout(() => save(vals), 800);
    return () => clearTimeout(id);
  }, [vals[secretKey]]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info?.supported) return null;
  return (
    <details className="creds" open={open ?? !info.configured} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t("⚙ Paramètres de connexion")} — {info.configured ? (info.own ? t("propres à cette tuile") : t("partagés")) : t("à configurer")}</summary>
      <form onSubmit={(e) => { e.preventDefault(); save(vals); }} autoComplete="off">
        {info.fields.map((f) => (
          <label key={f.key}>{f.label}{f.own && <em className="creds-own"> · {t("propre à cette tuile")}</em>}
            {f.secret
              ? <input type="password" value={vals[f.key] || ""} onChange={set(f.key)} autoComplete="new-password"
                  placeholder={f.set ? t("✓ enregistré ({hint}) : laisser vide pour le garder", { hint: f.hint }) : t("colle ton jeton ici : enregistré automatiquement")} />
              : <input value={vals[f.key] ?? f.value} onChange={set(f.key)} autoComplete="off" />}
          </label>
        ))}
        <label className="creds-scope" title={t("Décoché : les valeurs saisies valent pour toutes les tuiles de ce MCP")}>
          <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} /> {t("Uniquement pour cette tuile")}
        </label>
        {sealed && <SealedNotice />}
        <div className="creds-actions">
          {info.own && <button type="button" onClick={useShared} disabled={busy || sealed}>{t("Revenir au partagé")}</button>}
          <button type="button" onClick={runTest} disabled={busy} title={t("Vérifie les identifiants enregistrés auprès du service")}>{t("Tester la connexion")}</button>
          <button type="submit" disabled={busy || sealed}>{t("Enregistrer")}</button>
        </div>
      </form>
      {test && <p className={test.ok ? "creds-ok" : "err"}>{test.ok ? t("✓ Connexion réussie") : t("✗ Connexion refusée")} : {test.message}</p>}
      {msg.text && <p className={msg.kind === "err" ? "err" : "muted"}>{msg.text}</p>}
    </details>
  );
}

// Tuile MCP : uniquement la demande en langage naturel, puis le résultat en dessous (liste limitée, modifiable).
export default function McpTile({ onProblem, rules, mcp, tileId, prompt, onPrompt, onOpenDetail, onItems }) {
  const t = useT();
  const [down, setDown] = useState(false);
  const lockedByVault = useLockedMcps().includes(mcp); // coffre verrouillé : ce MCP ne peut pas démarrer

  const rulesRef = useRef(rules); rulesRef.current = rules;
  const wasDown = useRef(false);
  useEffect(() => { // état du MCP en arrière-plan : la zone de demande reste utilisable pendant le chargement ; relu toutes les 2 min pour le déclencheur « MCP inactif »
    const check = () => getMcps().then((all) => {
      const d = all.find((m) => m.name === mcp)?.status === "down";
      setDown(d);
      if (d && !wasDown.current && rulesRef.current?.down) onProblem?.();
      wasDown.current = d;
    }).catch(() => {});
    check();
    const id = setInterval(() => { if (!asleep()) check(); }, 120000);
    return () => clearInterval(id);
  }, [mcp, onProblem]);

  if (lockedByVault) return <LockedNotice mcp={mcp} />;
  return (
    <>
      {down && <p className="err">{t("MCP inactif : aucun outil exposé (le serveur n'a pas démarré).")}</p>}
      <Credentials mcp={mcp} tileId={tileId} />
      <Ask onProblem={onProblem} rules={rules} mcp={mcp} tileId={tileId} saved={prompt} onSave={onPrompt} onOpenDetail={onOpenDetail} onItems={onItems} />
    </>
  );
}
