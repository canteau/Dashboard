import { createPortal } from "react-dom";
import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";
import { DEFAULT_RULES } from "./alertRules.js";
import { soundsApi } from "./api.js";
import { BUILTIN, DEFAULT_ALERT, playOnce, ackAlert, isAlerting, fileToBase64, forgetSound, getSoundPrefs, setSoundPrefs } from "./sound.js";

// Bouton 🔔 d'en-tête + panneau de réglage de l'alerte sonore d'une tuile (activée ou non, en boucle ou non, son au choix).
export default function AlertButton({ tileId, kind, alert, onChange }) {
  const t = useT();
  const a = { ...DEFAULT_ALERT, ...alert };
  const [open, setOpen] = useState(false);
  const [ringing, setRinging] = useState(() => isAlerting(tileId));
  const [files, setFiles] = useState([]);
  const [err, setErr] = useState("");
  const [prefs, setPrefs] = useState(getSoundPrefs);
  const setPref = (p) => { setSoundPrefs(p); setPrefs(getSoundPrefs()); };
  const input = useRef(null);
  const box = useRef(null);
  const pop = useRef(null);
  const [pos, setPos] = useState(null); // position fixe du panneau + couleurs reprises de la tuile (il est rendu hors d'elle)

  useEffect(() => {
    const h = (e) => { if (e.detail === tileId) setRinging(isAlerting(tileId)); };
    window.addEventListener("alert-state", h);
    return () => window.removeEventListener("alert-state", h);
  }, [tileId]);
  useEffect(() => {
    if (!open) return;
    const place = () => {
      const b = box.current?.getBoundingClientRect(), tl = box.current?.closest(".tile");
      if (!b) return;
      const cs = tl ? getComputedStyle(tl) : null, page = getComputedStyle(document.body).backgroundColor;
      const bg = cs && cs.backgroundColor !== "rgba(0, 0, 0, 0)" ? cs.backgroundColor : "#fff";
      const h = pop.current?.offsetHeight || 0, w = pop.current?.offsetWidth || 280;
      setPos({ top: Math.max(8, Math.min(b.bottom + 6, window.innerHeight - h - 8)), left: Math.max(8, Math.min(b.right - w, window.innerWidth - w - 8)), color: cs?.color, background: `linear-gradient(${bg},${bg}), ${page}` });
    };
    place();
    const raf = requestAnimationFrame(place); // 2e passage : la hauteur réelle du panneau est connue
    window.addEventListener("resize", place);
    soundsApi.list().then(setFiles).catch(() => setFiles([]));
    const h = (e) => { if (!box.current?.contains(e.target) && !pop.current?.contains(e.target)) setOpen(false); };
    const k = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", h); document.addEventListener("keydown", k);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", place); document.removeEventListener("pointerdown", h); document.removeEventListener("keydown", k); };
  }, [open]);

  const rules = { ...DEFAULT_RULES, ...a.rules };
  const setRule = (patch) => set({ rules: { ...rules, ...patch } });
  const set = (patch) => onChange({ alert: { ...a, ...patch } });
  const upload = async (e) => {
    const f = e.target.files?.[0]; e.target.value = "";
    if (!f) return;
    setErr("");
    try {
      const r = await soundsApi.add(f.name, await fileToBase64(f));
      forgetSound(r.name); setFiles(await soundsApi.list()); set({ sound: `file:${r.name}` });
    } catch (x) { setErr(x.message); }
  };
  const del = async (name) => {
    await soundsApi.remove(name).catch((x) => setErr(x.message));
    forgetSound(name); setFiles(await soundsApi.list());
    if (a.sound === `file:${name}`) set({ sound: "chime" });
  };
  const preview = () => playOnce(a.sound).catch((x) => setErr(x.message));

  return (
    <span className="alert-wrap" ref={box} onPointerDown={(e) => e.stopPropagation()}>
      <button className={`tile-btn tile-alertbtn${a.on ? " on" : ""}${ringing ? " ringing" : ""}`}
        onClick={() => (ringing ? ackAlert(tileId) : setOpen((v) => !v))}
        title={ringing ? t("Couper l'alerte sonore") : a.on ? t("Alerte sonore activée") : t("Alerte sonore")} aria-pressed={a.on}>
        <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 10V6.5a4 4 0 0 1 8 0V10l1 1.2H2L3 10ZM5.5 12.6a1.6 1.6 0 0 0 3 0" />
        </svg>
      </button>
      {open && createPortal(
        <div ref={pop} className="alert-pop" role="dialog" aria-label={t("Alerte sonore")} style={pos ? { ...pos, visibility: "visible" } : undefined}>
          <button className="win-x" onClick={() => setOpen(false)} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
          <label className="alert-row"><input type="checkbox" checked={a.on} onChange={(e) => set({ on: e.target.checked })} /> {t("Alerte sonore en cas de problème")}</label>
          <label className="alert-row"><input type="checkbox" checked={a.loop} disabled={!a.on} onChange={(e) => set({ loop: e.target.checked })} /> {t("En boucle jusqu'à acquittement")}</label>
          <div className="alert-row">
            <select value={a.sound} onChange={(e) => set({ sound: e.target.value })} aria-label={t("Son")}>
              <optgroup label={t("Sons embarqués")}>
                {Object.entries(BUILTIN).map(([k, v]) => <option key={k} value={k}>{t(v.label)}</option>)}
              </optgroup>
              {files.length > 0 && <optgroup label={t("Mes sons")}>{files.map((f) => <option key={f} value={`file:${f}`}>{f}</option>)}</optgroup>}
            </select>
            <button className="alert-mini" onClick={preview} title={t("Écouter")}>▶</button>
            {a.sound.startsWith("file:") && <button className="alert-mini" onClick={() => del(a.sound.slice(5))} title={t("Supprimer ce son")}>🗑</button>}
          </div>
          <button className="alert-add" onClick={() => input.current?.click()}>＋ {t("Ajouter un son…")}</button>
          <input ref={input} type="file" accept=".mp3,.wav,.ogg,.m4a,.flac,audio/*" hidden onChange={upload} />
          {kind === "mcp" && (
            <div className="alert-global">
              <b>{t("Déclencheurs de ce MCP")}</b>
              <label className="alert-row"><input type="checkbox" checked={rules.down} disabled={!a.on} onChange={(e) => setRule({ down: e.target.checked })} /> {t("Le MCP devient inactif")}</label>
              <label className="alert-row">{t("Mot dans le résultat")} <input type="text" value={rules.keyword} disabled={!a.on} placeholder={t("ex. urgent")} onChange={(e) => setRule({ keyword: e.target.value })} aria-label={t("Mot dans le résultat")} /></label>
              <label className="alert-row">{t("Au moins N lignes (0 = non)")} <input type="number" min="0" value={rules.min} disabled={!a.on} onChange={(e) => setRule({ min: Math.max(0, Number(e.target.value) || 0) })} aria-label={t("Au moins N lignes (0 = non)")} /></label>
            </div>
          )}
          <div className="alert-global">
            <b>{t("Réglages de tous les sons")}</b>
            <label className="alert-row"><input type="checkbox" checked={prefs.muted} onChange={(e) => setPref({ muted: e.target.checked })} /> {t("Couper tous les sons")}</label>
            <label className="alert-row">{t("Volume")} <input type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={(e) => setPref({ volume: Number(e.target.value) })} aria-label={t("Volume")} /></label>
            <label className="alert-row"><input type="checkbox" checked={prefs.dnd} onChange={(e) => setPref({ dnd: e.target.checked })} /> {t("Ne pas déranger de")}
              <input type="time" value={prefs.from} disabled={!prefs.dnd} onChange={(e) => setPref({ from: e.target.value })} /> {t("à")}
              <input type="time" value={prefs.to} disabled={!prefs.dnd} onChange={(e) => setPref({ to: e.target.value })} /></label>
          </div>
          {err && <div className="alert-err">{err}</div>}
        </div>, document.body)}
    </span>
  );
}
