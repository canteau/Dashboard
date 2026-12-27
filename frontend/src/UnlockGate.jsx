import { useEffect, useState } from "react";
import { vault } from "./api.js";
import { useT } from "./i18n.jsx";
import { getAskAtStart } from "./VaultNotice.jsx";

// Au démarrage : tant que le coffre est verrouillé, les MCP qui ont un mot de passe ou un jeton ne sont pas lancés.
// Cette fenêtre demande le mot de passe maître (ou crée le coffre) puis recharge l'interface pour relancer ces MCP.
export default function UnlockGate() {
  const t = useT();
  const [st, setSt] = useState(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);
  const [asked, setAsked] = useState(false); // demandé explicitement (tuile d'un MCP) : s'affiche même si l'ouverture au démarrage est désactivée

  useEffect(() => {
    let off = false, tries = 0;
    const load = () => vault.status().then((s) => { if (!off) setSt(s); }).catch(() => { if (!off && tries++ < 20) setTimeout(load, 1500); });
    load();
    return () => { off = true; };
  }, []);

  useEffect(() => {
    const h = () => { setAsked(true); setLater(false); };
    window.addEventListener("vault-unlock-request", h);
    return () => window.removeEventListener("vault-unlock-request", h);
  }, []);

  const shown = !!st && !st.unlocked && !later && (asked || (getAskAtStart() && !!st.locked_mcps?.length));
  // le menu « + » (au-dessus de la fenêtre) est flouté tant qu'elle est affichée
  useEffect(() => {
    const sb = () => document.querySelector(".sidebar");
    document.documentElement.classList.toggle("vault-gate", shown);
    if (shown) sb()?.setAttribute("inert", ""); // ni souris ni clavier tant qu'on n'a pas répondu
    return () => { document.documentElement.classList.remove("vault-gate"); sb()?.removeAttribute("inert"); };
  }, [shown]);

  if (!shown) return null;
  const creating = !st.exists;
  const submit = async (e) => {
    e.preventDefault();
    if (creating && pw !== pw2) return setMsg(t("Les deux mots de passe sont différents"));
    setBusy(true); setMsg("");
    try {
      await (creating ? vault.setup(pw) : vault.unlock(pw));
      window.location.reload(); // les tuiles relancent leurs MCP, maintenant démarrables
    } catch (x) { setMsg(x.message); setBusy(false); setPw(""); }
  };
  return (
    <div className="unlock-gate" role="dialog" aria-modal="true">
      <form className="unlock-box" onSubmit={submit} autoComplete="off">
        <button type="button" className="win-x" onClick={() => setLater(true)} title={t("Plus tard")} aria-label={t("Plus tard")}>×</button>
        <strong>🔒 {creating ? t("Création de ton coffre de secrets") : t("Coffre verrouillé")}</strong>
        <p className="muted">{creating
          ? t("Les mots de passe et jetons des MCP sont gardés uniquement dans le coffre chiffré. Choisis un mot de passe maître (8 caractères minimum).")
          : t("Les MCP qui utilisent un mot de passe ou un jeton démarrent après le déverrouillage du coffre.")}</p>
        <input type="password" autoFocus placeholder={creating ? t("Nouveau mot de passe maître (8 caractères min)") : t("Mot de passe maître")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        {creating && <input type="password" placeholder={t("Confirmer le mot de passe maître")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />}
        {msg && <p className="err">{msg}</p>}
        <div className="unlock-actions">
          <button type="submit" className="primary" disabled={busy || !pw || (creating && (pw.length < 8 || !pw2))}>{creating ? t("Créer le coffre") : t("Déverrouiller")}</button>
          <button type="button" onClick={() => setLater(true)}>{t("Plus tard")}</button>
        </div>
      </form>
    </div>
  );
}
