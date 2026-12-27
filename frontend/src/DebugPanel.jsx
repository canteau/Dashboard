import { useState } from "react";
import { useI18n } from "./i18n.jsx";
import { useDebug, dismissReport, reportText } from "./debug.js";

// Fenêtre affichée à la désactivation du mode débogage : enregistrer le rapport complet (JSON, secrets masqués) ou l'ignorer.
export default function DebugPanel() {
  const { t } = useI18n();
  const { report } = useDebug();
  const [msg, setMsg] = useState("");
  if (!report) return null;
  const text = reportText(report);
  const save = async () => {
    try {
      if (window.dashboard?.debug?.save) {
        const file = await window.dashboard.debug.save(text);
        if (!file) return;
        setMsg(t("Rapport enregistré : {file}", { file }));
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        a.download = `dashboard-debug-${new Date().toISOString().slice(0, 10)}.json`;
        a.click(); URL.revokeObjectURL(a.href);
      }
    } catch (e) { setMsg(String(e.message || e)); }
  };
  const { counts } = report;
  return (
    <div className="unlock-gate" role="dialog" aria-modal="true">
      <div className="unlock-box">
        <button type="button" className="win-x" onClick={dismissReport} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
        <strong>🐞 {t("Mode débogage terminé")}</strong>
        <p className="muted">{t("{n} événements, dont {e} erreur(s) et {r} appel(s) réseau, sur {s} s. Enregistre le rapport pour le joindre à un signalement : les mots de passe, jetons et corps de requêtes en sont exclus.", { n: counts.events, e: counts.errors, r: counts.net, s: report.durationS })}</p>
        {msg && <p className="muted">{msg}</p>}
        <div className="unlock-actions">
          <button type="button" className="primary" onClick={save}>{t("Enregistrer le rapport…")}</button>
          <button type="button" onClick={dismissReport}>{t("Ignorer")}</button>
        </div>
      </div>
    </div>
  );
}
