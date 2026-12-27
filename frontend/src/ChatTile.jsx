import { useEffect, useRef, useState } from "react";
import { chatApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const KEEP = 40; // messages conservés dans la tuile (layout.json)

// Tuile Chat : discussion avec le LLM actif. Un MCP (lecture seule) peut être choisi pour répondre à partir de ses données.
// Aucune logique métier ici : tout passe par POST /api/chat (Gateway).
export default function ChatTile({ chat, onChat }) {
  const { t } = useI18n();
  const messages = chat?.messages || [];
  const mcp = chat?.mcp || "";
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mcps, setMcps] = useState([]);
  const end = useRef(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => { chatApi.mcps().then((l) => setMcps(Array.isArray(l) ? l : [])); }, []);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);

  const send = async () => {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...messages, { role: "user", content: q }].slice(-KEEP);
    onChat({ ...chat, messages: next });
    setText(""); setErr(""); setBusy(true);
    try {
      const r = await chatApi.send(next, mcp);
      if (live.current) onChat({ ...chat, messages: [...next, { role: "assistant", content: r.answer || t("(réponse vide)"), mcp: r.mcp || undefined }].slice(-KEEP) });
    } catch (e) { if (live.current) setErr(e.message || String(e)); }
    finally { if (live.current) setBusy(false); }
  };

  return (
    <div className="chat">
      <div className="chat-bar">
        <label>{t("Source")}
          <select value={mcp} onChange={(e) => onChat({ ...chat, messages, mcp: e.target.value })}>
            <option value="">{t("LLM seul")}</option>
            {mcps.map((m) => <option key={m} value={m}>{t("MCP (lecture seule) :")} {m}</option>)}
          </select>
        </label>
        <button type="button" disabled={!messages.length || busy} onClick={() => { setErr(""); onChat({ ...chat, messages: [] }); }}>{t("Nouvelle conversation")}</button>
      </div>
      <div className="chat-log">
        {!messages.length && <p className="muted">{t("Pose une question. Avec un MCP choisi, la réponse vient de ses données (lecture seule).")}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <span className="chat-who">{m.role === "user" ? t("Moi") : `${t("LLM")}${m.mcp ? ` · ${m.mcp}` : ""}`}</span>
            <div className="chat-txt">{m.content}</div>
          </div>
        ))}
        {busy && <div className="chat-msg" aria-label={t("Le modèle réfléchit…")} title={t("Le modèle réfléchit…")}><span className="chat-dots"><i /><i /><i /></span></div>}
        {err && <p className="err">{err}</p>}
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
