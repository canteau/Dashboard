import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { chatApi, getMcps } from "./api.js";
import { useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";

const DataChart = lazy(() => import("./DataChart.jsx"));
const KEEP = 40; // messages conservés dans la tuile (layout.json)

// Tuile Chat : discussion avec le LLM actif. Un MCP (lecture seule) peut être choisi pour répondre à partir de ses données.
// Aucune logique métier ici : tout passe par POST /api/chat (Gateway).
export default function ChatTile({ chat, onChat, demo }) {
  const { t } = useI18n();
  const messages = chat?.messages || [];
  const mcp = chat?.mcp ?? "*"; // "*" = tous les MCP accessibles (choisis automatiquement)
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mcps, setMcps] = useState([]);
  const [down, setDown] = useState([]); // MCP rouges (coffre verrouillé, programme absent) : non proposés
  const end = useRef(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    if (demo) return;
    chatApi.mcps().then((l) => setMcps(Array.isArray(l) ? l : []));
    getMcps().then((all) => setDown(all.filter((m) => m.status !== "up").map((m) => m.name))).catch(() => {});
  }, [demo]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);

  const send = async () => {
    const q = text.trim();
    if (!q || busy) return;
    if (demo) { setErr(t("Mode démo : la conversation n'est pas envoyée au LLM.")); return; }
    const next = [...messages, { role: "user", content: q }].slice(-KEEP);
    onChat({ ...chat, messages: next });
    setText(""); setErr(""); setBusy(true);
    try {
      const r = await chatApi.send(next, mcp);
      if (live.current) onChat({ ...chat, messages: [...next, { role: "assistant", content: r.answer || t("(réponse vide)"), mcp: r.mcp || undefined,
        tools: [...new Set((r.steps || []).map((x) => x.tool))], raw: r.raw?.length ? r.raw : undefined, images: r.images?.length ? r.images : undefined }].slice(-KEEP) });
    } catch (e) { if (live.current) setErr(e.message || String(e)); }
    finally { if (live.current) setBusy(false); }
  };

  return (
    <div className="chat">
      <div className="chat-bar">
        <label>{t("Source")}
          <select value={mcp} onChange={(e) => onChat({ ...chat, messages, mcp: e.target.value })}>
            <option value="*">{t("Tous les MCP accessibles (auto)")}</option>
            <option value="">{t("LLM seul")}</option>
            {mcps.map((m) => <option key={m} value={m} disabled={down.includes(m)}>{t("MCP (lecture seule) :")} {m}{down.includes(m) ? ` (${t("indisponible")})` : ""}</option>)}
          </select>
        </label>
        <button type="button" disabled={!messages.length || busy} onClick={() => { setErr(""); onChat({ ...chat, messages: [] }); }}>{t("Nouvelle conversation")}</button>
      </div>
      <div className="chat-log">
        {!messages.length && <p className="muted">{t("Pose une question. Avec les MCP, la réponse vient de leurs données (lecture seule) et s'affiche avec tableau, graphique et images.")}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <span className="chat-who">{m.role === "user" ? t("Moi") : `${t("LLM")}${m.mcp ? ` · ${m.mcp === "*" ? t("MCP (auto)") : m.mcp}` : ""}`}</span>
            <div className="chat-txt">{m.content}</div>
            {m.images?.map((src, k) => <img key={k} className="chat-img" src={src} alt="" />)}
            {m.raw?.length > 0 && (
              <details className="chat-data">
                <summary>{t("Données lues ({n} lignes) : tableau et graphique", { n: m.raw.length })}</summary>
                <Suspense fallback={null}>
                  <DataChart data={{ raw: m.raw, fromRaw: true }} config={m.chart}
                    onConfig={(c) => onChat({ ...chat, messages: messages.map((x, j) => (j === i ? { ...x, chart: c } : x)) })} />
                </Suspense>
              </details>
            )}
            {m.tools?.length > 0 && <small className="muted">{t("Outils utilisés")} : {m.tools.join(", ")}</small>}
          </div>
        ))}
        {busy && <div className="chat-msg" aria-label={t("Le modèle réfléchit…")} title={t("Le modèle réfléchit…")}><span className="chat-dots"><i /><i /><i /></span></div>}
        <NetError error={err}><p className="err">{err}</p></NetError>
        <div ref={end} />
      </div>
      <form className="chat-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea value={text} rows={2} placeholder={t("Votre message (Entrée = envoyer, Maj+Entrée = ligne)")} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button type="submit" className="primary" disabled={busy || !text.trim()}>{t("Envoyer")}</button>
      </form>
    </div>
  );
}
