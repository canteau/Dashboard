import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mail } from "./api.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { useT, useI18n } from "./i18n.jsx";

// Client mail. Mise en page dynamique selon la taille de la tuile :
//   étroite  : un seul volet (liste, puis message, puis retour) ; moyenne : liste | message ; large : dossiers | liste | message.
const EMPTY = { name: "", email: "", password: "", protocol: "imap", in_host: "", in_port: "", in_ssl: true, smtp_host: "", smtp_port: "", smtp_security: "starttls", username: "", download: false };
const fdate = (iso, locale) => {
  if (!iso) return "";
  const d = new Date(iso), now = new Date();
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString(locale, { day: "2-digit", month: "short" });
};

function useWidth(ref) {
  const [size, setSize] = useState({ w: 600, h: 400 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

function AccountForm({ initial, onDone, onCancel }) {
  const t = useT();
  const [f, setF] = useState({ ...EMPTY, ...initial, password: "" });
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const editing = !!initial?.id;
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setTouched((x) => ({ ...x, [k]: true })); };
  // Suggestion des serveurs d'après le domaine de l'adresse, tant que le champ n'a pas été modifié à la main.
  const domain = f.email.split("@")[1] || "";
  const sugIn = domain && `${f.protocol === "imap" ? "imap" : "pop"}.${domain}`;
  const sugSmtp = domain && `smtp.${domain}`;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const body = { ...f, in_host: f.in_host || sugIn, smtp_host: f.smtp_host || sugSmtp };
    try {
      onDone(editing ? await mail.updateAccount(initial.id, body) : await mail.addAccount(body));
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form className="mail-form" onSubmit={submit}>
      <h4>{editing ? t("Modifier le compte") : t("Nouveau compte mail")}</h4>
      <label>{t("Adresse e-mail")}<input type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="prenom@fai.fr" /></label>
      <label>{t("Mot de passe")}<input type="password" required={!editing} value={f.password} onChange={(e) => set("password", e.target.value)} placeholder={editing ? t("(inchangé si vide)") : ""} autoComplete="off" /></label>
      <label>{t("Identifiant")}<input value={f.username} onChange={(e) => set("username", e.target.value)} placeholder={t("(par défaut : l'adresse)")} /></label>
      <div className="mail-seg">
        <label><input type="radio" checked={f.protocol === "imap"} onChange={() => set("protocol", "imap")} /> IMAP</label>
        <label><input type="radio" checked={f.protocol === "pop3"} onChange={() => set("protocol", "pop3")} /> POP3</label>
      </div>
      <div className="mail-grid">
        <label>{t("Serveur {proto}", { proto: f.protocol === "imap" ? "IMAP" : "POP3" })}<input value={f.in_host} onChange={(e) => set("in_host", e.target.value)} placeholder={sugIn || "imap.fai.fr"} /></label>
        <label>{t("Port")}<input value={f.in_port} onChange={(e) => set("in_port", e.target.value)} placeholder={f.in_ssl ? (f.protocol === "imap" ? "993" : "995") : (f.protocol === "imap" ? "143" : "110")} inputMode="numeric" /></label>
      </div>
      <label className="mail-chk"><input type="checkbox" checked={f.in_ssl} onChange={(e) => set("in_ssl", e.target.checked)} /> {t("Connexion chiffrée (SSL/TLS)")}</label>
      <div className="mail-grid">
        <label>{t("Serveur SMTP (envoi)")}<input value={f.smtp_host} onChange={(e) => set("smtp_host", e.target.value)} placeholder={sugSmtp || "smtp.fai.fr"} /></label>
        <label>{t("Port")}<input value={f.smtp_port} onChange={(e) => set("smtp_port", e.target.value)} placeholder="587" inputMode="numeric" /></label>
      </div>
      <label>{t("Sécurité SMTP")}
        <select value={f.smtp_security} onChange={(e) => set("smtp_security", e.target.value)}>
          <option value="starttls">STARTTLS (587)</option><option value="ssl">SSL/TLS (465)</option><option value="none">{t("Aucune (25)")}</option>
        </select>
      </label>
      {f.protocol === "pop3" && (
        <label className="mail-chk"><input type="checkbox" checked={!!f.download} onChange={(e) => set("download", e.target.checked)} />
          {t("Rapatrier les mails (copie locale puis suppression sur le serveur). Décoché : lecture directe sur le serveur, rien n'est copié.")}</label>
      )}
      <p className="muted">{t("Le compte (serveurs, adresse, identifiant, mot de passe) est enregistré uniquement dans le coffre chiffré. La connexion est testée avant l'enregistrement.")}</p>
      {err && <p className="err">{err}</p>}
      <div className="mail-actions">
        <button className="primary" disabled={busy}>{busy ? t("Test de connexion…") : t("Enregistrer")}</button>
        {onCancel && <button type="button" onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </form>
  );
}

function Compose({ account, base, onClose, onSent }) {
  const t = useT();
  const [f, setF] = useState({ to: base?.to || "", cc: "", bcc: "", subject: base?.subject || "", body: base?.body || "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [more, setMore] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await mail.send({ account, ...f, in_reply_to: base?.inReplyTo }); onSent(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="mail-compose" onSubmit={send}>
      <input required value={f.to} onChange={on("to")} placeholder={t("À (séparer par des virgules)")} />
      {more && <><input value={f.cc} onChange={on("cc")} placeholder="Cc" /><input value={f.bcc} onChange={on("bcc")} placeholder={t("Cci")} /></>}
      <input value={f.subject} onChange={on("subject")} placeholder={t("Objet")} />
      <textarea value={f.body} onChange={on("body")} placeholder={t("Message")} />
      {err && <p className="err">{err}</p>}
      <div className="mail-actions">
        <button className="primary" disabled={busy}>{busy ? t("Envoi…") : t("Envoyer")}</button>
        <button type="button" onClick={() => setMore(!more)}>{t("Cc/Cci")}</button>
        <button type="button" onClick={onClose}>{t("Annuler")}</button>
      </div>
    </form>
  );
}

export default function MailTile({ account, onAccount }) {
  const t = useT();
  const { locale } = useI18n();
  const pulse = useRefreshPulse();
  const root = useRef(null);
  const { w } = useWidth(root);
  const mode = w < 520 ? "narrow" : w < 900 ? "mid" : "wide";
  const [accounts, setAccounts] = useState(null);
  const [form, setForm] = useState(null); // null | { initial? }
  const [folders, setFolders] = useState([]);
  const [folder, setFolder] = useState("INBOX");
  const [list, setList] = useState({ total: 0, messages: [] });
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null); // uid ouvert
  const [msg, setMsg] = useState(null);
  const [compose, setCompose] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const acc = accounts?.find((a) => a.id === account); // pas de repli sur le 1er compte : une tuile neuve propose le choix
  const accId = acc?.id;

  useEffect(() => { // les comptes sont dans le coffre : rechargés quand il est (dé)verrouillé
    const reload = () => mail.accounts().then((a) => { setAccounts(a); setErr(""); }).catch((e) => { setAccounts([]); setErr(e.message); });
    reload();
    window.addEventListener("vault-changed", reload);
    return () => window.removeEventListener("vault-changed", reload);
  }, []);

  const load = useCallback(async (offset = 0, append = false) => {
    if (!accId) return;
    setBusy(true); setErr("");
    try {
      const r = await mail.messages(accId, folder, offset, q);
      setList((p) => (append ? { total: r.total, messages: [...p.messages, ...r.messages] } : r));
      if (!append) pulse();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }, [accId, folder, q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // changement de compte : dossiers + boîte de réception
    if (!accId) return;
    setFolder("INBOX"); setSel(null); setMsg(null); setList({ total: 0, messages: [] });
    mail.folders(accId).then(setFolders).catch((e) => setErr(e.message));
  }, [accId]);
  useEffect(() => { const h = setTimeout(() => load(), q ? 400 : 0); return () => clearTimeout(h); }, [load, q]);
  useEffect(() => { // relève périodique (1 min) quand la tuile est visible, hors saisie en cours
    const id = setInterval(() => { if (!document.hidden && !q && !compose) load(); }, 60000);
    return () => clearInterval(id);
  }, [load, q, compose]);

  const open = async (uid) => {
    setSel(uid); setMsg(null); setCompose(null); setErr("");
    try {
      setMsg(await mail.message(accId, folder, uid));
      setList((p) => ({ ...p, messages: p.messages.map((m) => (m.uid === uid ? { ...m, seen: true } : m)) }));
    } catch (e) { setErr(e.message); }
  };
  const act = async (fn, after) => { setErr(""); try { await fn(); after?.(); } catch (e) { setErr(e.message); } };
  const del = () => act(() => mail.remove(accId, folder, sel), () => { setList((p) => ({ total: p.total - 1, messages: p.messages.filter((m) => m.uid !== sel) })); setSel(null); setMsg(null); });
  const toggleSeen = () => act(() => mail.flag(accId, folder, sel, "seen", false), () => { setList((p) => ({ ...p, messages: p.messages.map((m) => (m.uid === sel ? { ...m, seen: false } : m)) })); setSel(null); setMsg(null); });
  const star = (m) => act(() => mail.flag(accId, folder, m.uid, "flagged", !m.flagged), () => setList((p) => ({ ...p, messages: p.messages.map((x) => (x.uid === m.uid ? { ...x, flagged: !x.flagged } : x)) })));
  const move = (to) => to && act(() => mail.move(accId, folder, sel, to), () => { setList((p) => ({ total: p.total - 1, messages: p.messages.filter((m) => m.uid !== sel) })); setSel(null); setMsg(null); });
  const sync = () => act(async () => { setBusy(true); try { await mail.sync(accId); } finally { setBusy(false); } }, () => load());
  const reply = (all) => setCompose({
    to: msg.from_addr ? `${msg.from} <${msg.from_addr}>` : "", subject: /^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`, inReplyTo: msg.message_id,
    body: `\n\n${t("— Le {date}, {from} a écrit :", { date: new Date(msg.date).toLocaleString(locale), from: msg.from })}\n${(msg.text || "").split("\n").map((l) => "> " + l).join("\n")}`, all,
  });
  const forward = () => setCompose({ to: "", subject: `Fwd: ${msg.subject}`, body: `\n\n${t("— Message transféré —")}\n${t("De : {from}", { from: `${msg.from} <${msg.from_addr}>` })}\n${t("Objet : {subject}", { subject: msg.subject })}\n\n${msg.text || ""}` });

  if (!accounts) return <div ref={root} className="mail">{t("Chargement…")}</div>;
  const formState = form || (!accounts.length ? {} : null); // aucun compte : formulaire direct (pas d'attente d'effet)
  if (formState) {
    return (
      <div ref={root} className="mail">
        <AccountForm initial={formState.initial} onCancel={accounts.length ? () => setForm(null) : null}
          onDone={(a) => { setAccounts((l) => [...l.filter((x) => x.id !== a.id), a]); onAccount(a.id); setForm(null); }} />
      </div>
    );
  }

  if (!acc) {
    return (
      <div ref={root} className="mail">
        <div className="mail-form">
          <h4>{t("Client mail")}</h4>
          <p className="muted">{t("Quel compte afficher dans cette tuile ?")}</p>
          {accounts.map((a) => (
            <div key={a.id} className="mail-actions">
              <button type="button" style={{ flex: 1 }} onClick={() => onAccount(a.id)}>{a.name}</button>
              <button type="button" title={t("Modifier IMAP/POP/SMTP, identifiants…")} onClick={() => setForm({ initial: a })}>⚙</button>
            </div>
          ))}
          <button type="button" className="primary" onClick={() => setForm({})}>{t("+ Nouveau compte")}</button>
        </div>
      </div>
    );
  }
  const showList = mode !== "narrow" || (!sel && !compose);
  const showRead = mode !== "narrow" || sel || compose;
  const trash = folders.find((f) => f.special === "trash");
  const reader = compose ? (
    <Compose account={accId} base={compose} onClose={() => setCompose(null)} onSent={() => { setCompose(null); if (folders.find((f) => f.special === "sent")?.name === folder) load(); }} />
  ) : msg ? (
    <article className="mail-read">
      <div className="mail-tools">
        {mode === "narrow" && <button onClick={() => { setSel(null); setMsg(null); }}>{t("← Retour")}</button>}
        <button onClick={() => reply()}>{t("Répondre")}</button>
        <button onClick={forward}>{t("Transférer")}</button>
        <button onClick={toggleSeen} title={t("Marquer comme non lu")}>{t("Non lu")}</button>
        {acc.protocol === "imap" && folders.length > 1 && (
          <select value="" onChange={(e) => move(e.target.value)} title={t("Déplacer vers…")}><option value="">{t("Déplacer…")}</option>
            {folders.filter((f) => f.name !== folder).map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}</select>
        )}
        <button className="danger" onClick={del} title={trash && trash.name !== folder ? t("Vers la corbeille") : t("Supprimer définitivement")}>{t("Supprimer")}</button>
      </div>
      <h3>{msg.subject}</h3>
      <p className="mail-meta">{t("De :")} {msg.from} &lt;{msg.from_addr}&gt;<br />{t("À :")} {msg.to}{msg.cc && <><br />Cc : {msg.cc}</>}<br />{msg.date && new Date(msg.date).toLocaleString(locale)}</p>
      {msg.attachments.length > 0 && <p className="mail-att">📎 {msg.attachments.map((a) => `${a.name} (${t("{n} Ko", { n: Math.max(1, Math.round(a.size / 1024)) })})`).join(", ")}</p>}
      <pre className="mail-text">{msg.text || t("(message vide)")}</pre>
    </article>
  ) : sel ? <p className="muted">{t("Chargement…")}</p> : <p className="muted mail-empty">{t("Sélectionne un message")}</p>;

  return (
    <div ref={root} className={`mail ${mode}`}>
      <div className="mail-top">
        <select value={accId} onChange={(e) => onAccount(e.target.value)} title={t("Compte")}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <button onClick={() => setCompose({})} className="primary">{t("Écrire")}</button>
        <button onClick={() => (acc.download ? sync() : load())} disabled={busy} title={acc.download ? t("Relever (rapatrier) les nouveaux mails") : t("Actualiser")}><span className={busy ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        <button onClick={() => setForm({ initial: acc })} title={t("Modifier IMAP/POP/SMTP, identifiants…")}>⚙ {t("Réglages")}</button>
        <button onClick={() => setForm({})} title={t("Ajouter un compte")}>+</button>
        <button className="danger" title={t("Retirer ce compte (les mails restent sur le serveur)")}
          onClick={() => { if (confirm(t("Retirer le compte {name} du Dashboard ? Les mails sur le serveur ne sont pas touchés.", { name: acc.name }))) act(() => mail.removeAccount(accId), () => setAccounts((l) => l.filter((a) => a.id !== accId))); }}>−</button>
      </div>
      {err && <p className="err mail-err">{err}</p>}
      <div className="mail-panes">
        {mode === "wide" && (
          <nav className="mail-folders">
            {folders.map((f) => <button key={f.name} className={f.name === folder ? "on" : ""} onClick={() => { setFolder(f.name); setSel(null); setMsg(null); }}>{f.label}</button>)}
          </nav>
        )}
        {showList && (
          <div className="mail-list">
            {mode !== "wide" && folders.length > 1 && (
              <select value={folder} onChange={(e) => { setFolder(e.target.value); setSel(null); setMsg(null); }}>{folders.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}</select>
            )}
            <input className="mail-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher…")} />
            {list.messages.map((m) => (
              <div key={m.uid} className={`mail-row ${m.seen ? "" : "unread"} ${m.uid === sel ? "on" : ""}`} onClick={() => open(m.uid)}>
                <button className={`star ${m.flagged ? "on" : ""}`} onClick={(e) => { e.stopPropagation(); star(m); }} title={t("Suivi")}>{m.flagged ? "★" : "☆"}</button>
                <span className="mr-from">{m.from}</span><span className="mr-date">{fdate(m.date, locale)}</span>
                <span className="mr-subj">{m.subject}</span>
              </div>
            ))}
            {!busy && !list.messages.length && !err && <p className="muted mail-empty">{t("Aucun message")}</p>}
            {list.messages.length < list.total && <button className="mail-more" disabled={busy} onClick={() => load(list.messages.length, true)}>{t("Plus ({n})", { n: list.total - list.messages.length })}</button>}
          </div>
        )}
        {showRead && <div className="mail-reader">{reader}</div>}
      </div>
    </div>
  );
}
