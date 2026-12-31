import { useEffect, useState } from "react";
import { vault } from "./api.js";
import { useT } from "./i18n.jsx";

// Coffre verrouillé : les MCP qui ont un secret ne démarrent pas. Ces briques informent l'utilisateur et lui permettent de déverrouiller.
const KEY = "dashboard-vault-startup";
export const getAskAtStart = () => localStorage.getItem(KEY) !== "0";
export const setAskAtStart = (on) => localStorage.setItem(KEY, on ? "1" : "0");
export const requestUnlock = () => window.dispatchEvent(new Event("vault-unlock-request"));

// Liste des MCP bloqués par le coffre verrouillé (vide si déverrouillé ou Gateway injoignable).
export function useLockedMcps() {
  const [locked, setLocked] = useState([]);
  useEffect(() => {
    let off = false;
    const load = () => vault.status().then((s) => { if (!off) setLocked(s.locked_mcps || []); }).catch(() => {});
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 20000);
    window.addEventListener("vault-changed", load);
    return () => { off = true; clearInterval(id); window.removeEventListener("vault-changed", load); };
  }, []);
  return locked;
}

export function LockedNotice({ mcp }) {
  const t = useT();
  return (
    <div className="locked-note" role="alert">
      <p className="err">🔒 {mcp ? t("Le MCP « {mcp} » ne démarre pas : le coffre n'est pas déverrouillé.", { mcp }) : t("Des MCP ne démarrent pas : le coffre n'est pas déverrouillé.")}</p>
      <button type="button" className="primary" onClick={requestUnlock}>{t("Déverrouiller le coffre")}</button>
    </div>
  );
}

// Coffre non descellé (verrouillé ou pas encore créé) : aucune écriture possible. Gateway injoignable = on ne bloque rien, elle refusera.
export function useVaultSealed() {
  const [sealed, setSealed] = useState(false);
  useEffect(() => {
    let off = false;
    const load = () => vault.status().then((s) => { if (!off) setSealed(!s.unlocked); }).catch(() => {});
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 3000);
    window.addEventListener("vault-changed", load);
    return () => { off = true; clearInterval(id); window.removeEventListener("vault-changed", load); };
  }, []);
  return sealed;
}

export function SealedNotice() {
  const t = useT();
  return (
    <div className="sealed-note" role="alert">
      <span>🔒 {t("Toute écriture dans le coffre n'est possible que s'il est descellé.")}</span>
      <button type="button" onClick={requestUnlock}>{t("Desceller ou créer le coffre")}</button>
    </div>
  );
}

// Réglage : demander le mot de passe maître dès le démarrage (utile si des MCP ont un mot de passe dans le coffre).
export function StartupToggle() {
  const t = useT();
  const [on, setOn] = useState(getAskAtStart);
  return (
    <label className="vault-show" title={t("Désactivé : le coffre n'est demandé que depuis la tuile d'un MCP qui en a besoin, ou depuis la tuile Coffre.")}>
      <input type="checkbox" checked={on} onChange={(e) => { setAskAtStart(e.target.checked); setOn(e.target.checked); }} /> {t("Demander le coffre au démarrage (MCP avec mot de passe)")}
    </label>
  );
}
