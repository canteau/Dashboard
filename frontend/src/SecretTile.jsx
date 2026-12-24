import { useEffect, useState } from "react";
import { totpNow } from "./totp.js";
import { vault, notifyVaultChanged } from "./api.js";
import { useT } from "./i18n.jsx";

const EMPTY = { name: "", url: "", username: "", password: "", totp: "", note: "", category: "" };
const LABELS = { name: "Nom / application", url: "URL", username: "Identifiant", password: "Mot de passe", totp: "Clé TOTP (code 2FA)", category: "Catégorie", note: "Note" }; // clés françaises, traduites au rendu

function generate(n = 20) {
  const set = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*-_=+";
  const limit = Math.floor(2 ** 32 / set.length) * set.length; // rejet des tirages hors plage : pas de biais modulo
  let out = "";
  while (out.length < n) for (const v of crypto.getRandomValues(new Uint32Array(n))) if (v < limit && out.length < n) out += set[v % set.length];
  return out;
}

// Code à usage unique calculé à partir de la clé TOTP : se renouvelle seul, copiable.
function TotpCode({ secret, onCopy }) {
  const t = useT();
  const [c, setC] = useState(null);
  useEffect(() => {
    let off = false;
    const run = () => totpNow(secret).then((r) => { if (!off) setC(r); }).catch(() => { if (!off) setC(null); });
    run();
    const id = setInterval(() => { if (!document.hidden) run(); }, 1000);
    return () => { off = true; clearInterval(id); };
  }, [secret]);
  if (!secret.trim()) return null;
  if (!c) return <p className="err">{t("Clé TOTP invalide (Base32 ou adresse otpauth://)")}</p>;
  return (
    <div className="totp-row">
      <span className="totp-code" aria-label={t("Code TOTP")}>{c.code.replace(/(\d{3})(?=\d)/, "$1 ")}</span>
      <span className="muted">{t("{n} s", { n: c.left })}</span>
      <button type="button" onClick={() => onCopy(c.code)}>{t("Copier")}</button>
    </div>
  );
}

// Détail d'un secret (tuile éphémère, jamais sauvegardée dans la disposition) : voir, copier, modifier, supprimer.
export default function SecretTile({ secretId, onClose }) {
  const t = useT();
  const isNew = secretId === "new";
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!isNew) vault.get(secretId).then((e) => setForm({ ...EMPTY, ...e })).catch((e) => setMsg(e.message));
  }, [secretId, isNew]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const copy = async (v) => {
    await navigator.clipboard.writeText(v);
    setMsg(t("Copié (effacé du presse-papiers dans 20 s)"));
    setTimeout(() => navigator.clipboard.writeText("").catch(() => {}), 20000);
  };
  const save = async () => {
    try {
      if (isNew) { await vault.add(form); notifyVaultChanged(); onClose?.(); return; }
      await vault.update(secretId, form);
      notifyVaultChanged(); setMsg(t("Enregistré"));
    } catch (e) { setMsg(e.message); }
  };
  const remove = async () => {
    if (!window.confirm(t("Supprimer « {name} » ? Action irréversible.", { name: form.name }))) return;
    try { await vault.remove(secretId); notifyVaultChanged(); onClose?.(); } catch (e) { setMsg(e.message); }
  };

  if (!form) return <p>{msg ? <span className="err">{msg}</span> : t("Chargement…")}</p>;
  const sys = form.category === "__dashboard"; // entrée gérée par le Dashboard : seul le mot de passe se modifie
  return (
    <form className="secret" onSubmit={(e) => { e.preventDefault(); save(); }} autoComplete="off">
      {sys && <p className="muted">🔗 {t("Géré par le Dashboard : seul le mot de passe / la valeur est modifiable.")}</p>}
      {Object.keys(EMPTY).filter((k) => !(sys && (k === "category" || (k !== "password" && !form[k])))).map((k) => (
        <label key={k}>
          <span>{t(LABELS[k])}</span>
          {k === "note" ? <textarea rows={3} value={form[k]} onChange={set(k)} readOnly={sys} />
            : <div className="secret-field">
                <input type={(k === "password" || k === "totp") && !show ? "password" : "text"} value={form[k]} onChange={set(k)} readOnly={sys && k !== "password"} autoComplete="off" />
                {k === "password" && <>
                  <button type="button" onClick={() => setShow(!show)}>{show ? t("Masquer") : t("Voir")}</button>
                  <button type="button" onClick={() => setForm((f) => ({ ...f, password: generate() }))} title={t("Générer un mot de passe fort")}>{t("Générer")}</button>
                </>}
                {(k === "password" || k === "username") && form[k] && <button type="button" onClick={() => copy(form[k])}>{t("Copier")}</button>}
              </div>}
        </label>
      ))}
      <TotpCode secret={form.totp} onCopy={copy} />
      <div className="secret-actions">
        <button type="submit" className="primary">{isNew ? t("Créer") : t("Enregistrer")}</button>
        {!isNew && !sys && <button type="button" className="danger" onClick={remove}>{t("Supprimer")}</button>}
      </div>
      {msg && <p className={[t("Enregistré"), t("Copié (effacé du presse-papiers dans 20 s)")].includes(msg) ? "muted" : "err"}>{msg}</p>}
    </form>
  );
}
