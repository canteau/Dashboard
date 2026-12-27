import { Component } from "react";
import { push } from "./debug.js";
import { useI18n } from "./i18n.jsx";

// Filet de sécurité : une erreur de rendu dans une tuile n'emporte jamais le Dashboard.
// Le message est consigné (mode débogage) ; l'utilisateur peut réessayer ou fermer la tuile.
function Fallback({ error, onRetry, onClose, app }) {
  const { t } = useI18n();
  return (
    <div className="boundary" role="alert">
      <strong>{app ? t("Le Dashboard a rencontré une erreur") : t("Cette tuile a rencontré une erreur")}</strong>
      <p className="muted">{String(error?.message || error).slice(0, 300)}</p>
      <div className="boundary-actions">
        <button type="button" className="primary" onClick={onRetry}>{app ? t("Recharger") : t("Réessayer")}</button>
        {onClose && <button type="button" onClick={onClose}>{t("Fermer la tuile")}</button>}
      </div>
    </div>
  );
}

export default class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) {
    push("error", { source: this.props.app ? "app" : `tile:${this.props.id || ""}`, msg: `${error?.name}: ${error?.message}`, stack: String(error?.stack || "").slice(0, 1500), component: String(info?.componentStack || "").slice(0, 800) });
    console.error("[boundary]", error);
  }
  componentDidUpdate(prev) { if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null }); }
  render() {
    if (!this.state.error) return this.props.children;
    return <Fallback error={this.state.error} app={this.props.app} onClose={this.props.onClose}
      onRetry={() => (this.props.app ? location.reload() : this.setState({ error: null }))} />;
  }
}

// Élément secondaire (graphique importé…) : en cas d'erreur, un simple repli discret, le reste de la tuile continue.
export class Soft extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error) { push("error", { source: `soft:${this.props.label || ""}`, msg: `${error?.name}: ${error?.message}`, stack: String(error?.stack || "").slice(0, 800) }); }
  render() { return this.state.error ? <div className="soft-err" title={String(this.state.error?.message || "")}>⚠ {this.props.label || ""}</div> : this.props.children; }
}
