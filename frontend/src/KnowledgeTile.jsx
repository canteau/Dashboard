import { useCallback, useEffect, useRef, useState } from "react";
import { knowledgeApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const ACCEPT = ".txt,.md,.rst,.csv,.json,.yaml,.yml,.xml,.html,.htm,.log,.pdf,.docx,.pptx,.xlsx,.odt,.odp,.ods,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.py,.js,.ts,.java,.c,.cpp,.cs,.go,.sh,.sql";
const MAX = 25_000_000;

const toB64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(new Error(file.name));
  r.readAsDataURL(file);
});
const fmtSize = (n) => (n < 1024 ? `${n} o` : n < 1048576 ? `${Math.round(n / 1024)} Ko` : `${(n / 1048576).toFixed(1)} Mo`);

// Bases de connaissances : on y dépose des documents (texte, PDF, Office, images par OCR) ; ils sont indexés en BM25 et
// l'index est conservé sur disque (gateway/data/knowledge, inclus dans la sauvegarde). Un clic sur un résultat ouvre le passage.
export default function KnowledgeTile({ onOpenDetail }) {
  const { t } = useI18n();
  const [bases, setBases] = useState([]);
  const [caps, setCaps] = useState({});
  const [base, setBase] = useState(() => { try { return localStorage.getItem("dashboard-kbase") || ""; } catch { return ""; } });
  const [docs, setDocs] = useState([]);
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const run = async (label, fn) => { setBusy(label); setMsg(""); try { return await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(""); } };

  const loadBases = useCallback(() => knowledgeApi.list().then((r) => {
    setBases(r.bases); setCaps(r.capabilities || {});
    setBase((b) => (r.bases.some((x) => x.name === b) ? b : r.bases[0]?.name || ""));
  }).catch((e) => setMsg(e.message)), []);
  const loadDocs = useCallback((b) => (b ? knowledgeApi.docs(b).then(setDocs).catch((e) => setMsg(e.message)) : setDocs([])), []);
  useEffect(() => { loadBases(); }, [loadBases]);
  useEffect(() => { try { localStorage.setItem("dashboard-kbase", base); } catch { /* sans stockage */ } setRes(null); loadDocs(base); }, [base, loadDocs]);

  const create = () => run("create", async () => {
    const r = await knowledgeApi.create(newName.trim());
    setNewName(""); await loadBases(); setBase(r.name);
  });
  const del = () => base && confirm(t("Supprimer la base « {base} » et tous ses documents ?", { base })) && run("del", async () => { await knowledgeApi.delete(base); await loadBases(); });
  const upload = (files) => run("add", async () => {
    const list = [...files];
    const notes = [];
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      setMsg(t("Indexation {i}/{n} : {name}…", { i: i + 1, n: list.length, name: f.name }));
      if (f.size > MAX) { notes.push(t("{name} : trop lourd (25 Mo maximum)", { name: f.name })); continue; }
      try {
        const r = await knowledgeApi.add(base, f.name, await toB64(f));
        if (r.note) notes.push(`${r.file} : ${t(r.note)}`);
      } catch (e) { notes.push(`${f.name} : ${e.message}`); }
    }
    await loadDocs(base); await loadBases();
    setMsg(notes.join(" · "));
  });
  const search = (e) => { e?.preventDefault(); if (q.trim() && base) run("search", async () => setRes((await knowledgeApi.search(base, q.trim())).results)); };
  const open = (file, chunk) => onOpenDetail?.({ key: `kdoc:${base}:${file}:${chunk ?? "all"}`, type: "kdoc", base, file, chunk, title: file });
  const cur = bases.find((b) => b.name === base);

  return (
    <div className="kb" onDragOver={(e) => { if (base) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (base && e.dataTransfer.files.length) upload(e.dataTransfer.files); }}>
      <div className="kb-row">
        <select value={base} onChange={(e) => setBase(e.target.value)} title={t("Base de connaissances")}>
          {!bases.length && <option value="">{t("(aucune base)")}</option>}
          {bases.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.docs})</option>)}
        </select>
        {base && <button onClick={del} title={t("Supprimer cette base")} disabled={!!busy}>🗑</button>}
        <form className="kb-new" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) create(); }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("Nouvelle base…")} maxLength={50} />
          <button disabled={!newName.trim() || !!busy}>＋</button>
        </form>
      </div>
      {base && <>
        <div className={`kb-drop${drag ? " on" : ""}`} onClick={() => fileRef.current?.click()} title={t("Texte, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images (OCR)")}>
          {busy === "add" ? t("Indexation en cours…") : t("Déposer des documents ici ou cliquer pour choisir")}
          <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { if (e.target.files.length) upload(e.target.files); e.target.value = ""; }} />
        </div>
        {(!caps.ocr || !caps.pdf) && <p className="muted kb-note">{!caps.pdf && t("PDF : installer pypdf (ou pdftotext). ")}{!caps.ocr && t("Images : installer tesseract pour lire leur texte.")}</p>}
        <form className="kb-row" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher (BM25)…")} />
          <button disabled={!q.trim() || !!busy}>{t("Chercher")}</button>
        </form>
      </>}
      {msg && <p className="kb-msg">{msg}</p>}
      <div className="kb-list">
        {res ? (res.length ? res.map((r) => (
          <button key={r.id} className="kb-hit" onClick={() => open(r.file, r.chunk)} title={t("Ouvrir le passage")}>
            <b>{r.file}</b> <em>#{r.chunk + 1} · {r.score}</em><span>{r.snippet}</span>
          </button>)) : <p className="muted">{t("Aucun résultat.")}</p>)
          : docs.map((d) => (
            <div key={d.file} className="kb-doc">
              <button onClick={() => open(d.file)} title={t("Ouvrir le texte indexé")}>{d.file}</button>
              <em>{fmtSize(d.size)} · {t("{n} passage(s)", { n: d.chunks })}</em>
              {d.note && <i title={t(d.note)}>⚠</i>}
              <button className="kb-x" onClick={() => run("rm", async () => { await knowledgeApi.remove(base, d.file); await loadDocs(base); await loadBases(); })} title={t("Retirer ce document")}>×</button>
            </div>))}
        {!res && base && !docs.length && <p className="muted">{t("Aucun document : dépose-en pour constituer la base.")}</p>}
      </div>
      {res && <button className="kb-back" onClick={() => setRes(null)}>← {t("Documents")}{cur ? ` (${cur.docs})` : ""}</button>}
    </div>
  );
}

// Détail : un passage (résultat de recherche) ou le texte indexé d'un document.
export function KnowledgeDetail({ base, file, chunk }) {
  const { t } = useI18n();
  const [text, setText] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    (chunk == null ? knowledgeApi.text(base, file) : knowledgeApi.chunk(base, file, chunk)).then((r) => setText(r.text)).catch((e) => setErr(e.message));
  }, [base, file, chunk]);
  if (err) return <p className="err" style={{ padding: 10 }}>{err}</p>;
  if (text == null) return <p className="muted" style={{ padding: 10 }}>{t("Chargement…")}</p>;
  return <pre className="kb-text">{text}</pre>;
}
