import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";

export const DEFAULT_BG = { c1: "#f2f9f8", c2: "#bfe2e0", angle: 150 }; // blanc cassé teinté sarcelle (esprit Clinova)
export const gradient = (bg) => `linear-gradient(${bg.angle}deg, ${bg.c1}, ${bg.c2})`;

const PRESETS = [
  ["Clinova", "#f2f9f8", "#bfe2e0"], ["Verre bleu", "#d6ecff", "#5fb0ff"], ["Glace", "#e8f6ff", "#a9d6f5"], ["Océan", "#4facfe", "#00f2fe"], ["Lavande", "#e0c3fc", "#8ec5fc"],
  ["Menthe", "#84fab0", "#8fd3f4"], ["Aurore", "#8fb4ff", "#d6a8ff"], ["Coucher de soleil", "#ffb36b", "#ff6f91"], ["Forêt", "#56ab2f", "#a8e063"],
  ["Ardoise", "#cfd9df", "#e2ebf0"], ["Nuit", "#232526", "#414345"],
];
const SENS = [["Horizontal →", 90], ["Vertical ↓", 180], ["Diagonale ↘", 135], ["Diagonale ↗", 45]];

// Panneau « Nuancier et angle » (ouvert par le menu Fond) : presets, 2 couleurs, sens, angle libre ; déplaçable, fermable.
export default function BackgroundPanel({ theme, bg, onChange, onClose }) {
  const t = useT();
  const [pos, setPos] = useState({ x: 40, y: 60 });
  const box = useRef();
  const M = 8;
  const clamp = (p) => ({
    x: Math.min(Math.max(M, p.x), Math.max(M, window.innerWidth - (box.current?.offsetWidth || 280) - M)),
    y: Math.min(Math.max(M, p.y), Math.max(M, window.innerHeight - (box.current?.offsetHeight || 360) - M)),
  });
  useLayoutEffect(() => setPos((p) => clamp({ x: window.innerWidth - 320, y: 60 })), []);
  useEffect(() => {
    const r = () => setPos(clamp);
    window.addEventListener("resize", r);
    return () => window.removeEventListener("resize", r);
  }, []);

  const drag = (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    const bar = e.currentTarget;
    try { bar.setPointerCapture(e.pointerId); } catch { /* geste poursuivi sans capture */ }
    const x0 = e.clientX - pos.x, y0 = e.clientY - pos.y;
    const move = (ev) => setPos(clamp({ x: ev.clientX - x0, y: ev.clientY - y0 }));
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  };

  return (
    <div className="bgp" ref={box} style={{ left: pos.x, top: pos.y }}>
      <div className="pal-bar" onPointerDown={drag} title={t("Glisser pour déplacer")}>
        <span>{t("Fond : dégradé")}</span>
        <button className="pal-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
      </div>
      {theme !== "glass" && <p className="muted bgp-note">{t("Le dégradé s'applique au thème Liquid Glass (menu Thème). Le thème actuel a son propre fond.")}</p>}
      <div className="bgp-preview" style={{ background: gradient(bg) }} />
      <span className="pal-label">{t("Nuancier")}</span>
      <div className="pal-grid">
        {PRESETS.map(([name, a, b]) => (
          <button key={name} className={`pal-sw bgp-sw ${bg.c1 === a && bg.c2 === b ? "sel" : ""}`} title={t(name)}
            style={{ background: `linear-gradient(135deg, ${a}, ${b})` }} onClick={() => onChange({ c1: a, c2: b })} />
        ))}
      </div>
      <span className="pal-label">{t("Couleurs")}</span>
      <div className="bgp-row">
        <input type="color" value={bg.c1} onChange={(e) => onChange({ c1: e.target.value })} title={t("Couleur de départ")} />
        <input type="color" value={bg.c2} onChange={(e) => onChange({ c2: e.target.value })} title={t("Couleur d'arrivée")} />
        <button onClick={() => onChange({ c1: bg.c2, c2: bg.c1 })} title={t("Inverser les deux couleurs")}>⇄ {t("Inverser")}</button>
      </div>
      <span className="pal-label">{t("Sens")}</span>
      <div className="bgp-row bgp-wrap">
        {SENS.map(([label, a]) => <button key={a} className={bg.angle === a ? "on" : ""} onClick={() => onChange({ angle: a })}>{t(label)}</button>)}
      </div>
      <label className="bgp-angle">{t("Angle")}
        <input type="range" min="0" max="360" value={bg.angle} onChange={(e) => onChange({ angle: Number(e.target.value) })} />
        <input type="number" min="0" max="360" value={bg.angle} onChange={(e) => onChange({ angle: Math.max(0, Math.min(360, Number(e.target.value) || 0)) })} /> °
      </label>
      <button className="pal-reset" onClick={() => onChange(DEFAULT_BG)}>{t("Réinitialiser")}</button>
    </div>
  );
}
