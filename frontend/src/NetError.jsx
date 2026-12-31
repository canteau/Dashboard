import { useT } from "./i18n.jsx";
import { isNetworkError } from "./net.js";

// Erreur d'un service : panne réseau = image et message clair (le détail reste au survol) ; sinon le message habituel.
export default function NetError({ error, compact, children }) {
  const t = useT();
  if (!error) return null;
  if (!isNetworkError(error) && navigator.onLine !== false) return children ?? <p className="err">{t("Erreur : {error}", { error })}</p>;
  return (
    <div className={compact ? "net-down compact" : "net-down"} role="alert" title={String(error)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0" /><circle cx="12" cy="19" r="1" /><path d="M3 3l18 18" />
      </svg>
      <span><strong>{t("Réseau coupé ou service injoignable")}</strong>{!compact && <small>{t("Les dernières données reçues restent affichées. Vérifiez la connexion.")}</small>}</span>
    </div>
  );
}
