import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";
import NetError from "./NetError.jsx";

const REF_WIDTH = 1280; // largeur « bureau » à laquelle la page est mise en page ; le zoom = largeur de la tuile / REF_WIDTH
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Page web dans un <webview> Electron dont le zoom suit la taille de la tuile (ratio zoom).
export default function WebTile({ url, onZoom, onFocus }) {
  const t = useT();
  const wrap = useRef();
  const view = useRef();
  const [err, setErr] = useState(null);
  const onFocusRef = useRef(onFocus);
  onFocusRef.current = onFocus;
  const tRef = useRef(t);
  tRef.current = t;
  const ready = useRef(false); // setZoomFactor exige que le webview ait chargé (dom-ready)

  useEffect(() => {
    const v = view.current, w = wrap.current;
    const apply = () => {
      if (!ready.current || typeof v.setZoomFactor !== "function" || !w.clientWidth) return;
      const f = clamp(w.clientWidth / REF_WIDTH, 0.25, 3);
      v.setZoomFactor(f);
      onZoom?.(f);
    };
    const onReady = () => { ready.current = true; apply(); };
    v.addEventListener("dom-ready", onReady);
    v.addEventListener("did-navigate", apply);        // le zoom est perdu à la navigation
    v.addEventListener("did-navigate-in-page", apply);
    const onFail = (e) => { if (e.isMainFrame !== false && e.errorCode !== -3) setErr(`${e.errorDescription || tRef.current("échec")} (${e.errorCode}) : ${e.validatedURL || ""}`); };
    const onOk = () => setErr(null);
    // Un <webview> est un processus séparé : un clic dedans ne remonte pas à la page, seul son événement « focus » signale la sélection.
    const onFoc = () => onFocusRef.current?.();
    v.addEventListener("focus", onFoc);
    v.addEventListener("did-fail-load", onFail);
    v.addEventListener("did-finish-load", onOk);
    const ro = new ResizeObserver(apply);
    ro.observe(w);
    return () => {
      v.removeEventListener("dom-ready", onReady);
      v.removeEventListener("did-navigate", apply);
      v.removeEventListener("did-navigate-in-page", apply);
      v.removeEventListener("focus", onFoc);
      v.removeEventListener("did-fail-load", onFail);
      v.removeEventListener("did-finish-load", onOk);
      ro.disconnect();
    };
  }, []);

  // Réseau revenu : une page restée en échec se recharge seule.
  useEffect(() => {
    if (!err) return;
    const again = () => { setErr(null); view.current?.reload(); };
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [err]);

  return (
    <div ref={wrap} className="web-wrap">
      <webview ref={view} src={url} className="web" partition="persist:dashboard-web" allowpopups="true" />
      {err && <div className="web-err" style={{ position: "absolute", inset: "auto 8px 8px 8px", padding: "8px 10px", borderRadius: 8, background: "rgba(209,69,59,.92)", color: "#fff", fontSize: 12 }}><NetError error={err} compact>{t("Chargement impossible : {err}", { err })}</NetError> <button onClick={() => { setErr(null); view.current.reload(); }} style={{ marginLeft: 8 }}>{t("Réessayer")}</button></div>}
    </div>
  );
}
