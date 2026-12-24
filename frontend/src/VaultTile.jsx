import { useCallback, useEffect, useState } from "react";
import { vault } from "./api.js";
import { StartupToggle } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";

// Coffre de secrets : création du mot de passe maître, déverrouillage, liste (sans mots de passe).
export default function VaultTile({ onOpenDetail }) {
  const t = useT();
  const [st, setSt] = useState(null); // { exists, unlocked }
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await vault.status();
      setSt(s);
      setEntries(s.unlocked ? await vault.list() : []);
    } catch (e) {
      setMsg(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => { if (!document.hidden) refresh(); }, 15000); // détecte le verrouillage automatique
    window.addEventListener("vault-changed", refresh);
    return () => { clearInterval(id); window.removeEventListener("vault-changed", refresh); };
  }, [refresh]);

  // Après un déverrouillage ou une création : rechargement de la page, les tuiles relancent leurs MCP désormais démarrables.
  const run = async (fn) => {
    setBusy(true); setMsg("");
    try { await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(false); setPw(""); setPw2(""); }
    refresh();
  };

  if (!st) {
    return (
      <div className="vault-lock">
        <p>{msg ? <span className="err">{t("Coffre indisponible : {error}", { error: msg })}</span> : t("Chargement…")}</p>
        {msg && <p className="muted">{t("Ferme complètement le Dashboard puis relance-le avec ./launch.sh (la Gateway et la fenêtre doivent être de la même version).")}</p>}
      </div>
    );
  }

  if (!st.unlocked) {
    const creating = !st.exists;
    const weak = creating && pw.length > 0 && pw.length < 8;
    return (
      <form className="vault-lock" autoComplete="off"
        onSubmit={(e) => { e.preventDefault(); if (creating && pw !== pw2) return setMsg(t("Les deux mots de passe sont différents")); run(async () => { await (creating ? vault.setup(pw) : vault.unlock(pw)); window.location.reload(); }); }}>
        {creating ? (
          <>
            <p><strong>{t("Création de ton coffre de secrets")}</strong></p>
            <p className="muted">{t("Aucun coffre n'existe encore. Invente un mot de passe maître : il protège tous tes secrets et sera demandé à chaque ouverture du coffre. Il n'est enregistré nulle part : en cas d'oubli, les secrets sont irrécupérables.")}</p>
          </>
        ) : (
          <>
            <p><strong>🔒 {t("Coffre verrouillé")}</strong></p>
            <p className="muted">{t("Entre ton mot de passe maître pour afficher tes secrets.")}</p>
          </>
        )}
        <input type={show ? "text" : "password"} autoFocus placeholder={creating ? t("Nouveau mot de passe maître (8 caractères min)") : t("Mot de passe maître")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        {creating && <input type={show ? "text" : "password"} placeholder={t("Confirmer le mot de passe maître")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />}
        <label className="vault-show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t("Afficher la saisie")}</label>
        {weak && <p className="err">{t("8 caractères minimum")}</p>}
        <button type="submit" className="primary" disabled={busy || !pw || weak || (creating && !pw2)}>{creating ? t("Créer le coffre") : t("Déverrouiller")}</button>
        {msg && <p className="err">{msg}</p>}
        <StartupToggle />
      </form>
    );
  }

  const f = filter.trim().toLowerCase();
  const shown = entries.filter((e) => !f || `${e.name} ${e.url} ${e.username} ${e.category}`.toLowerCase().includes(f));
  return (
    <>
      <div className="vault-bar">
        <input placeholder={t("Rechercher…")} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button onClick={() => onOpenDetail?.({ key: "secret:new", type: "secret", secretId: "new", title: t("Nouveau secret") })}>{t("+ Nouveau")}</button>
        <button onClick={() => run(() => vault.lock())}>{t("Verrouiller")}</button>
      </div>
      {msg && <p className="err">{msg}</p>}
      <StartupToggle />
      <p className="muted">{t("{n} secret(s)", { n: entries.length })}</p>
      <div className="cols">{shown.map((e) => (
        <article key={e.id} className="item clickable low" title={t("Cliquer pour voir / modifier")}
          onClick={() => onOpenDetail?.({ key: `secret:${e.id}`, type: "secret", secretId: e.id, title: e.name })}>
          <strong>{e.name}</strong>
          {e.system && <span className="muted">🔗 {t("Géré par le Dashboard (MCP, mail, LLM)")}</span>}
          <p>{[e.username, e.url].filter(Boolean).join(" · ")}</p>
        </article>
      ))}</div>
    </>
  );
}
