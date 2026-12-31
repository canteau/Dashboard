import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { llmApi } from "./api.js";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";

// Présélections : toutes parlent le protocole OpenAI (/v1/models, /v1/chat/completions) ; seule l'URL change.
const OPENAI_PRESETS = [
  ["OpenAI", "https://api.openai.com/v1"], ["Ollama (local)", "http://127.0.0.1:11434/v1"], ["LM Studio (local)", "http://127.0.0.1:1234/v1"],
  ["vLLM / llama.cpp server (local)", "http://127.0.0.1:8080/v1"], ["Autre…", ""],
];
const fmtCtx = (n) => (n ? `${Math.round(n / 1000)}k` : "?");

// Panneau « Moteur LLM » (menu LLM) : local embarqué ou API compatible OpenAI. Déplaçable, fermable.
export default function LlmPanel({ onClose }) {
  const t = useT();
  const sealed = useVaultSealed();
  const [cfg, setCfg] = useState(null); // réglage enregistré (sans clé)
  const [prov, setProv] = useState("local");
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState([]);
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ x: 40, y: 60 });
  const box = useRef();
  const M = 8;
  const clamp = (p) => ({
    x: Math.min(Math.max(M, p.x), Math.max(M, window.innerWidth - (box.current?.offsetWidth || 340) - M)),
    y: Math.min(Math.max(M, p.y), Math.max(M, window.innerHeight - (box.current?.offsetHeight || 420) - M)),
  });
  const moved = useRef(false); // l'utilisateur a déplacé la fenêtre : on ne la recentre plus
  const center = () => { const w = box.current?.offsetWidth || 340, hh = box.current?.offsetHeight || 420; setPos(clamp({ x: (window.innerWidth - w) / 2, y: (window.innerHeight - hh) / 2 })); };
  useLayoutEffect(() => { // ouverte au milieu de l'écran ; recentrée tant qu'elle n'est pas déplacée (son contenu se charge après coup)
    center();
    const ro = typeof ResizeObserver !== "undefined" && box.current ? new ResizeObserver(() => { if (!moved.current) center(); }) : null;
    ro?.observe(box.current);
    return () => ro?.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const r = () => setPos(clamp); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);

  useEffect(() => {
    llmApi.get().then((c) => {
      setCfg(c); setProv(c.provider); setUrl(c.base_url || ""); setModel(c.model || "");
    }).catch((e) => setMsg({ kind: "err", text: e.message }));
  }, []);

  const drag = (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    const bar = e.currentTarget;
    try { bar.setPointerCapture(e.pointerId); } catch { /* geste poursuivi sans capture */ }
    moved.current = true;
    const x0 = e.clientX - pos.x, y0 = e.clientY - pos.y;
    const move = (ev) => setPos(clamp({ x: ev.clientX - x0, y: ev.clientY - y0 }));
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  };

  // Choisir un moteur ne fait que préparer le formulaire : l'activation se fait avec le bouton du bas (Sélectionner / Valider / Enregistrer).
  const choose = (p) => {
    setProv(p); setModels([]); setMsg({ kind: "", text: "" }); setKey("");
    if (p === "local") return;
    const sv = cfg?.saved?.[p];
    const dflt = OPENAI_PRESETS[1][1];
    setUrl(sv?.base_url || dflt); setModel(sv?.model || "");
  };
  const body = () => ({ provider: prov, base_url: url, api_key: key, model });
  const run = async (fn) => {
    setBusy(true); setMsg({ kind: "", text: "" });
    try { await fn(); } catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };

  // Enregistrement automatique dès que l'API est validée (liste des modèles chargée, modèle choisi, test réussi) :
  // rien à valider à la main, et le réglage survit au redémarrage (gateway/data/llm.json).
  const persist = async (over = {}) => {
    if (sealed && prov !== "local") return;
    const c = await llmApi.save(prov === "local" ? { provider: "local" } : { ...body(), ...over });
    setCfg(c); setKey("");
    return c;
  };
  const loadModels = () => run(async () => {
    const list = await llmApi.models(body());
    setModels(list);
    if (!list.length) throw new Error(t("aucun modèle de chat renvoyé par l'API"));
    const chosen = list.some((m) => m.id === model) ? model : list[0].id; // le plus grand contexte d'abord
    setModel(chosen);
    const c = await persist({ model: chosen });
    setMsg({ kind: "ok", text: t("{n} modèle(s). API validée et enregistrée — actif : {active}", { n: list.length, active: c.active }) });
  });
  const pickModel = (id) => { setModel(id); if (cfg?.keys_set?.[prov] || key) run(async () => { const c = await persist({ model: id }); setMsg({ kind: "ok", text: t("Enregistré — actif : {active}", { active: c.active }) }); }); };
  const test = () => run(async () => {
    const r = await llmApi.test(body());
    const c = await persist();
    setMsg({ kind: "ok", text: t("Connexion OK ({ms} ms), enregistré — actif : {active}", { ms: r.latency_ms, active: c.active }) });
  });
  const save = () => run(async () => {
    const c = await persist();
    setMsg({ kind: "ok", text: t("Enregistré — actif : {active}", { active: c.active }) });
  });

  // Bouton principal : son libellé dit ce qu'il fait.
  const remote = prov !== "local";
  const isActive = cfg?.provider === prov;
  const sv = cfg?.saved?.[prov];
  const keyOk = prov === "openai" || !!cfg?.keys_set?.[prov];
  const configured = !remote || !!(sv?.base_url && sv?.model && keyOk);
  const changed = remote && (!!key.trim() || url !== sv?.base_url || model !== sv?.model);
  const engineName = prov === "openai" ? t("Compatible OpenAI") : t("LLM local");
  let mainLabel, mainAct, mainOff = false;
  if (!remote) {
    mainLabel = isActive ? t("✓ LLM local actif") : t("Sélectionner le LLM local"); mainOff = isActive;
    mainAct = () => run(async () => { const c = await llmApi.save({ provider: "local" }); setCfg(c); setMsg({ kind: "ok", text: t("Actif : {active}", { active: c.active }) }); });
  } else if (configured && !changed) {
    mainLabel = isActive ? t("✓ {name} actif", { name: engineName }) : t("Sélectionner {name}", { name: engineName }); mainOff = isActive;
    mainAct = () => run(async () => { const c = await llmApi.save({ provider: prov, base_url: sv.base_url, model: sv.model }); setCfg(c); setMsg({ kind: "ok", text: t("Actif : {active}", { active: c.active }) }); });
  } else {
    mainLabel = isActive ? (key.trim() ? t("Mettre à jour le token") : t("Enregistrer les modifications")) : t("Enregistrer et activer");
    mainOff = !url || !model;
    mainAct = save;
  }
  return (
    <div className="bgp llmp" ref={box} style={{ left: pos.x, top: pos.y }}>
      <div className="pal-bar" onPointerDown={drag} title={t("Glisser pour déplacer")}>
        <span>{t("Moteur LLM")}</span>
        <button className="pal-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
      </div>
      {cfg && <p className="llmp-active"><span className="status on" /> {t("Actif : {active}", { active: cfg.active })}</p>}
      {cfg?.env_override && <p className="err">{t("Variables LLM_BASE_URL définies au lancement : elles priment sur ce réglage.")}</p>}

      <div className="llmp-choices">
        {[["local", "Local embarqué", "Qwen 2.5 3B, hors ligne, plus lent"], ["openai", "Compatible OpenAI", "OpenAI, Ollama, LM Studio, vLLM…"]].map(([id, name, sub]) => (
          <label key={id} className={prov === id ? "on" : ""}>
            <input type="radio" name="llm" checked={prov === id} onChange={() => choose(id)} />
            <span><strong>{t(name)}</strong><small>{t(sub)}</small></span>
          </label>
        ))}
      </div>

      {remote && (
        <>
          {prov === "openai" && (
            <label className="llmp-f">{t("Préréglage")}
              <select value={OPENAI_PRESETS.find(([, u]) => u && u === url)?.[1] ?? ""} onChange={(e) => { setUrl(e.target.value); setModels([]); }}>
                {OPENAI_PRESETS.map(([n, u]) => <option key={n} value={u}>{t(n)}</option>)}
              </select>
            </label>
          )}
          <label className="llmp-f">{t("URL de l'API")}
            <input value={url} onChange={(e) => { setUrl(e.target.value); setModels([]); }} placeholder="https://…/v1" autoComplete="off" />
          </label>
          <label className="llmp-f">{t("Clé API")}
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="new-password"
              placeholder={cfg?.keys_set?.[prov] ? t("✓ enregistrée ({hint}) : laisser vide pour la garder", { hint: cfg.key_hints?.[prov] || "…" }) : prov === "openai" ? t("(vide pour un serveur local)") : t("colle ta clé ici, puis clique sur le bouton du bas")} />
          </label>
          <div className="llmp-f">
            <span>{t("Modèle")}</span>
            <div className="bgp-row">
              {models.length ? (
                <select value={model} onChange={(e) => pickModel(e.target.value)}>
                  {models.map((m) => <option key={m.id} value={m.id}>{m.id} · {fmtCtx(m.context)}</option>)}
                </select>
              ) : <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={t("id du modèle")} autoComplete="off" />}
              <button onClick={loadModels} disabled={busy || !url}>{t("Charger la liste")}</button>
            </div>
          </div>
          <div className="bgp-row">
            <button onClick={test} disabled={busy || !configured || changed} title={configured && !changed ? t("Tester la connexion avec le réglage enregistré") : t("Enregistre d'abord le réglage pour activer le test")}>{t("Tester")}</button>
          </div>
        </>
      )}
      {remote && sealed && <SealedNotice />}
      <button className="llmp-save" onClick={mainAct} disabled={busy || mainOff || (remote && sealed)}>{busy ? <span className="spin" style={{ display: "inline-block" }}>↻</span> : mainLabel}</button>
      {msg.text && <p className={msg.kind === "err" ? "err" : "muted"}>{msg.text}</p>}
      {cfg?.local && <LocalSection cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />}
      {cfg && cfg.provider !== "local" && (
        <label className="llmp-toggle" title={t("Si le LLM distant ne répond pas, bascule sur le modèle local embarqué. Désactivé : le modèle local n'est jamais chargé (économie de RAM et de CPU).")}>
          <input type="checkbox" checked={!!cfg.local_fallback} disabled={busy}
            onChange={(e) => run(async () => { const c = await llmApi.save({ local_fallback: e.target.checked }); setCfg(c); setMsg({ kind: "ok", text: c.local_fallback ? t("LLM local de secours activé.") : t("LLM local désactivé : le LLM distant est seul utilisé.") }); })} />
          <span>{t("LLM local de secours")} <em>{cfg.local_fallback ? "ON" : "OFF"}</em><small>{t("OFF : le modèle embarqué n'est pas chargé tant que le LLM distant est actif")}</small></span>
        </label>
      )}
      {cfg && <RefreshSection cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />}
      <p className="muted llmp-note">{t("Les réglages valides sont enregistrés automatiquement. La clé et l'adresse de l'API sont chiffrées dans le coffre et ne sont jamais renvoyées à l'interface. Le modèle doit gérer les outils (tool calling).")}</p>
    </div>
  );
}

// Modèle du LLM embarqué (3B qualité / 1.5B rapide, téléchargé à la demande) et accélération GPU Vulkan.
function LocalSection({ cfg, setCfg, busy, run, setMsg }) {
  // (threads : voir ThreadsRow)
  const t = useT();
  const L = cfg.local, dl = L.download, gpu = L.gpu;
  // Pendant un téléchargement : on relit l'état toutes les 1,5 s ; à la fin le modèle choisi s'active tout seul.
  useEffect(() => {
    if (!dl.running) return;
    const id = setInterval(() => llmApi.get().then(setCfg).catch(() => {}), 1500);
    return () => clearInterval(id);
  }, [dl.running]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = dl.total ? Math.round((dl.done / dl.total) * 100) : 0;
  const choose = (id) => run(async () => {
    const c = await llmApi.save({ local_model: id });
    setCfg(c);
    const m = c.local.models.find((x) => x.id === id);
    setMsg({ kind: "ok", text: m?.present ? t("Modèle local : {label}. Rechargé à la prochaine demande.", { label: m.label }) : t("Téléchargement de {label} (~{mb} Mo)…", { label: m?.label, mb: m?.mb }) });
  });
  const toggleGpu = (on) => run(async () => {
    const c = await llmApi.save({ local_gpu: on });
    setCfg(c);
    setMsg({ kind: "ok", text: !on ? t("Accélération GPU désactivée.") : c.local.gpu.supported ? t("Accélération GPU activée à chaud (rechargement à la prochaine demande).") : t("Le build actuel est CPU seul : recompilation Vulkan nécessaire, voir ci-dessous.") });
  });
  return (
    <div className="llmp-local">
      <h4>{t("LLM local embarqué")}</h4>
      {L.models.map((m) => (
        <label key={m.id} className={`llmp-model ${L.model === m.id ? "on" : ""}`}>
          <input type="radio" name="localmodel" checked={L.model === m.id} disabled={busy || dl.running} onChange={() => choose(m.id)} />
          <span>{m.label} <small>{m.present ? t("✓ installé") : t("à télécharger (~{mb} Mo)", { mb: m.mb })}</small></span>
        </label>
      ))}
      {dl.running && <div className="llmp-dl"><div style={{ width: `${pct}%` }} /><span>{t("Téléchargement {pct} % ({done} / {total} Mo)", { pct, done: Math.round(dl.done / 1048576), total: Math.round(dl.total / 1048576) })}</span></div>}
      {dl.error && !dl.running && <p className="err">{t("Téléchargement : {error}", { error: dl.error })} <button onClick={() => run(async () => setCfg(await llmApi.download(L.model)))}>{t("Réessayer")}</button></p>}
      <ThreadsRow cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />
      {gpu.available !== false && <label className="llmp-toggle" title={t("Délègue le calcul au GPU (Intel Iris Xe, AMD, NVIDIA) via Vulkan : plus rapide à lire les longs prompts.")}>
        <input type="checkbox" checked={gpu.wanted} disabled={busy} onChange={(e) => toggleGpu(e.target.checked)} />
        <span>{t("Accélération GPU (Vulkan)")} <em className={`gpu-state ${gpu.active ? "on" : gpu.wanted ? "wait" : "off"}`}><i className="gpu-dot" aria-hidden="true" />{gpu.active ? t("ACTIF") : gpu.wanted ? t("EN ATTENTE") : "OFF"}</em>
          <small>{gpu.supported ? t("Ce build de llama.cpp gère le GPU : appliqué à chaud.") : t("Ce build de llama.cpp est CPU seul.")}</small></span>
      </label>}
      {gpu.active && <button type="button" className="llmp-gpu-stop" disabled={busy} onClick={() => toggleGpu(false)}>{t("Arrêter l'accélération GPU")}</button>}
      {gpu.available === false && <p className="muted">{t("Windows : le LLM local tourne sur le processeur (pas d'accélération GPU Vulkan).")}</p>}
      {gpu.needs_restart && (
        <div className="llmp-restart">
          <p>{t("Le llama.cpp installé est un build CPU seul : redémarrer ne suffit pas. Il faut le recompiler avec Vulkan (./install.sh --vulkan, paquets libvulkan-dev et glslc requis), puis redémarrer l'application. La pastille passe au vert quand le GPU est actif.")}</p>
          <button onClick={() => window.dashboard?.relaunch?.()}>{t("Redémarrer maintenant")}</button>
        </div>
      )}
    </div>
  );
}

// Threads du LLM local : 0 = auto (cœurs - 2), borné entre 1 et le nombre de cœurs de la machine. Rechargement à chaud.
function ThreadsRow({ cfg, setCfg, busy, run, setMsg }) {
  const t = useT();
  const th = cfg.local.threads;
  const [v, setV] = useState(th.value || th.effective);
  useEffect(() => setV(th.value || th.effective), [th.value, th.effective]);
  const commit = (n) => run(async () => {
    const c = await llmApi.save({ local_threads: n });
    setCfg(c);
    setMsg({ kind: "ok", text: n ? t("{n} thread(s) pour le LLM local (rechargé à la prochaine demande).", { n }) : t("Threads en automatique ({n}).", { n: c.local.threads.auto }) });
  });
  return (
    <div className="llmp-threads" title={t("Moins de threads = machine plus fluide mais calcul plus long. Maximum : le nombre de cœurs ({max}).", { max: th.max })}>
      <label>{t("Threads CPU du LLM")} <em>{th.env ? t("imposé par LLM_THREADS : {n}", { n: th.effective }) : th.value ? v : t("auto ({n})", { n: th.auto })}</em></label>
      <div className="bgp-row">
        <input type="range" min="1" max={th.max} value={v} disabled={busy || th.env} onChange={(e) => setV(Number(e.target.value))} onPointerUp={() => v !== (th.value || 0) && commit(v)} onKeyUp={() => v !== (th.value || 0) && commit(v)} />
        <button disabled={busy || th.env || !th.value} onClick={() => commit(0)}>{t("Auto")}</button>
      </div>
      <small className="muted">{t("1 à {max} (cœurs de la machine)", { max: th.max })}</small>
    </div>
  );
}

// Délai d'actualisation automatique par défaut des tuiles (skills, MCP, agenda) sans réglage propre : 0 = manuel.
function RefreshSection({ cfg, setCfg, busy, run, setMsg }) {
  const t = useT();
  const [v, setV] = useState(cfg.refresh_default);
  useEffect(() => setV(cfg.refresh_default), [cfg.refresh_default]);
  const commit = (n) => run(async () => {
    const c = await llmApi.save({ refresh_default: n });
    setCfg(c);
    setMsg({ kind: "ok", text: n ? t("Actualisation automatique par défaut : toutes les {n} min.", { n }) : t("Actualisation automatique par défaut : manuelle (↻).") });
  });
  const ok = Math.max(0, Math.min(1440, Number(v) || 0));
  return (
    <label className="llmp-f" title={t("S'applique aux tuiles sans réglage propre. Chaque tuile garde son propre délai si tu le modifies. 0 = manuel (bouton ↻).")}>
      {t("Actualisation auto par défaut des tuiles (min, 0 = manuel)")}
      <input type="number" min="0" max="1440" value={v} disabled={busy} onChange={(e) => setV(e.target.value)} onBlur={() => ok !== cfg.refresh_default && commit(ok)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </label>
  );
}
