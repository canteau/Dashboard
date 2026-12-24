import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useT } from "./i18n.jsx";

// Nuancier : `null` = couleur par défaut du thème.
const TEXT = ["#222222", "#555555", "#1565c0", "#2e7d32", "#c62828", "#ef6c00", "#6a1b9a", "#00838f", "#ffd54f", "#f5f5f5", "#ffffff"];
const BACK = ["#ffffff", "#fff8e1", "#fde8e8", "#e8f5e9", "#e3f2fd", "#f3e5f5", "#fff3e0", "#e0f7fa", "#eceff1", "#263238", "#1e1e2e", "#1b3a2d", "#3b1f2b"];

function Row({ label, colors, value, onPick }) {
  const t = useT();
  return (
    <div className="pal-row">
      <span className="pal-label">{label}</span>
      <div className="pal-grid">
        <button className={`pal-sw pal-none ${!value ? "sel" : ""}`} title={t("Par défaut")} onClick={() => onPick(null)} />
        {colors.map((c) => (
          <button key={c} className={`pal-sw ${value === c ? "sel" : ""}`} style={{ background: c }} title={c} onClick={() => onPick(c)} />
        ))}
        <input type="color" className="pal-custom" value={value || "#ffffff"} title={t("Couleur personnalisée")} onChange={(e) => onPick(e.target.value)} />
      </div>
    </div>
  );
}

const M = 8; // marge minimale avec le bord de la fenêtre
const clampPos = (p, el) => {
  const w = el?.offsetWidth || 236, h = el?.offsetHeight || 260;
  return { x: Math.min(Math.max(M, p.x), Math.max(M, window.innerWidth - w - M)), y: Math.min(Math.max(M, p.y), Math.max(M, window.innerHeight - h - M)) };
};

// Bouton palette (dans l'en-tête de la tuile) + nuancier : couleur du texte et fond.
// Le nuancier est un panneau flottant (portail dans <body>, position fixe) : déplaçable par sa barre,
// toujours contenu dans la fenêtre, quel que soit l'emplacement de la tuile.
export default function PalettePicker({ color, bg, onChange }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const btn = useRef();
  const pop = useRef();

  const toggle = () => {
    if (!open) { const r = btn.current.getBoundingClientRect(); setPos({ x: r.right - 236, y: r.bottom + 4 }); }
    setOpen(!open);
  };
  // Une fois affiché (taille réelle connue), on le replace dans la fenêtre ; idem au redimensionnement de la fenêtre.
  useLayoutEffect(() => { if (open) setPos((p) => clampPos(p, pop.current)); }, [open]);
  useEffect(() => {
    if (!open) return;
    const onResize = () => setPos((p) => clampPos(p, pop.current));
    const away = (e) => { if (!pop.current?.contains(e.target) && !btn.current?.contains(e.target)) setOpen(false); };
    window.addEventListener("resize", onResize);
    document.addEventListener("pointerdown", away, true);
    return () => { window.removeEventListener("resize", onResize); document.removeEventListener("pointerdown", away, true); };
  }, [open]);

  const startDrag = (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    const bar = e.currentTarget;
    try { bar.setPointerCapture(e.pointerId); } catch { /* geste poursuivi sans capture */ }
    const x0 = e.clientX - pos.x, y0 = e.clientY - pos.y;
    const move = (ev) => setPos(clampPos({ x: ev.clientX - x0, y: ev.clientY - y0 }, pop.current));
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  };

  return (
    <div className="pal" onPointerDown={(e) => e.stopPropagation()}>
      <button ref={btn} className="tile-btn" onClick={toggle} title={t("Palette : couleur et fond")}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12 3a9 9 0 0 0 0 18c1.1 0 1.8-.9 1.5-1.9-.3-1 .4-2.1 1.5-2.1H17a4 4 0 0 0 4-4c0-5-4-10-9-10zM7.5 12a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm3-4a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
        </svg>
      </button>
      {open && createPortal(
        <div className="pal-pop" ref={pop} style={{ left: pos.x, top: pos.y }} onPointerDown={(e) => e.stopPropagation()}>
          <div className="pal-bar" onPointerDown={startDrag} title={t("Glisser pour déplacer")}>
            <span>{t("Nuancier")}</span>
            <button className="pal-x" onClick={() => setOpen(false)} title={t("Fermer le nuancier")} aria-label={t("Fermer le nuancier")}>×</button>
          </div>
          <Row label={t("Couleur")} colors={TEXT} value={color} onPick={(c) => onChange({ color: c })} />
          <Row label={t("Fond")} colors={BACK} value={bg} onPick={(c) => onChange({ bg: c })} />
          <button className="pal-reset" onClick={() => onChange({ color: null, bg: null })}>{t("Réinitialiser")}</button>
        </div>,
        document.body
      )}
    </div>
  );
}
