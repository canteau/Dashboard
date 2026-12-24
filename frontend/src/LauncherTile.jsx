import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";
import { useRefreshPulse } from "./refreshPulse.js";
import { LAUNCH_ICONS, LauncherIcon } from "./launcherIcons.jsx";


// Lanceur : une grosse icône aux couleurs du thème actif ; un clic lance l'application pointée (exécutable, raccourci
// .desktop, document). Le lancement est fait par Electron (sans shell) : la tuile ne stocke que la cible, le nom,
// l'icône et d'éventuels arguments.  Hors Electron (navigateur de dev), le lancement n'est pas disponible.
export default function LauncherTile({ launcher, onLauncher, onTitle, onEditing }) {
  const t = useT();
  const pulse = useRefreshPulse(); // « lever de soleil » du thème Braise (et équivalent des autres thèmes) à chaque lancement
  const api = window.dashboard?.launcher;
  const [editing, setEditingRaw] = useState(!launcher?.target);
  const setEditing = (v) => { setEditingRaw(v); onEditing?.(v); };
  useEffect(() => { onEditing?.(!launcher?.target); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [draft, setDraft] = useState({ target: "", args: "", name: "", icon: null, iconId: "rocket", ...launcher });
  const [state, setState] = useState({ kind: "", text: "" }); // "", busy, ok, err
  const timer = useRef();
  useEffect(() => () => clearTimeout(timer.current), []);

  const lookup = async (target) => {
    if (!api || !target.trim()) return;
    setState({ kind: "busy", text: "…" });
    try {
      const i = await api.info(target.trim());
      setDraft((d) => ({ ...d, target: i.path, name: i.name, icon: i.icon }));
      setState({ kind: "", text: "" });
    } catch (e) { setState({ kind: "err", text: e.message }); }
  };
  const pick = async () => { const f = await api?.pick(); if (f) await lookup(f); };
  const save = () => {
    if (!draft.target) return;
    const name = (draft.name || draft.target.split(/[\\/]/).pop()).slice(0, 60);
    const alias = (draft.alias || "").trim().slice(0, 60);
    const useApp = draft.iconId === "app" && draft.icon;
    onLauncher({ target: draft.target, args: draft.args || "", iconId: useApp ? "app" : (draft.iconId === "app" ? "rocket" : draft.iconId), icon: useApp ? draft.icon : null, name, alias });
    onTitle?.(alias || name);
    setEditing(false); setState({ kind: "", text: "" });
  };
  const run = async () => {
    if (!api) return setState({ kind: "err", text: t("Lancement disponible seulement dans l'application Electron.") });
    setState({ kind: "busy", text: t("Lancement…") });
    pulse();
    try {
      await api.run(launcher.target, launcher.args);
      setState({ kind: "ok", text: t("Lancé") });
    } catch (e) { setState({ kind: "err", text: e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, "") }); }
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setState({ kind: "", text: "" }), 3000);
  };

  if (editing) {
    return (
      <div className="launch-form" onPointerDown={(e) => e.stopPropagation()}>
        <div className="launch-row">
          <input value={draft.target} placeholder={t("Chemin ou commande (ex. firefox)")} onChange={(e) => setDraft({ ...draft, target: e.target.value })}
            onBlur={(e) => lookup(e.target.value)} onKeyDown={(e) => e.key === "Enter" && lookup(e.currentTarget.value)} spellCheck={false} />
          <button onClick={pick} title={t("Choisir une application ou un raccourci .desktop")}>{t("Parcourir…")}</button>
        </div>
        <input value={draft.alias || ""} placeholder={draft.name ? t("Alias (vide : {name})", { name: draft.name }) : t("Alias (vide : nom de l'application)")} maxLength={60} title={t("Nom affiché sous l'icône ; s'il est vide, le nom de l'application est utilisé")} onChange={(e) => setDraft({ ...draft, alias: e.target.value })} />
        <input value={draft.args} placeholder={t("Arguments (facultatif)")} onChange={(e) => setDraft({ ...draft, args: e.target.value })} spellCheck={false} />
        <div className="launch-icons" title={t("Icône : habillée aux couleurs du thème actif")}>
          {draft.icon && <button className={draft.iconId === "app" ? "on" : ""} title={t("Icône de l'application")} onClick={() => setDraft({ ...draft, iconId: "app" })}><img src={draft.icon} alt="" /></button>}
          {LAUNCH_ICONS.map((i) => <button key={i.id} className={draft.iconId === i.id ? "on" : ""} title={t(i.label)} onClick={() => setDraft({ ...draft, iconId: i.id })}><LauncherIcon id={i.id} size={20} /></button>)}
        </div>
        {state.text && <p className={state.kind === "err" ? "err" : "muted"}>{state.text}</p>}
        <div className="launch-row">
          <button className="launch-ok" disabled={!draft.target} onClick={save}>{t("Enregistrer")}</button>
          {launcher?.target && <button onClick={() => { setDraft({ ...draft, ...launcher }); setEditing(false); }}>{t("Annuler")}</button>}
        </div>
      </div>
    );
  }
  // Mini-tuile : toute la surface est le bouton ; l'icône et la bordure suivent les effets du thème (survol, lever de soleil).
  return (
    <div className={`launch ${state.kind}`} role="button" tabIndex={0} onClick={run} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && run()}
      title={t("Lancer {name}\n{target}", { name: launcher.alias || launcher.name, target: launcher.target })}>
      <div className="launch-badge">
        {launcher.iconId === "app" && launcher.icon ? <img src={launcher.icon} alt="" draggable={false} /> : <LauncherIcon id={launcher.iconId} size={64} />}
      </div>
      <div className="launch-name">{launcher.alias || launcher.name}</div>
      <div className={`launch-state ${state.kind}`}>{state.text}</div>
      <button className="launch-gear" onClick={(e) => { e.stopPropagation(); setEditing(true); }} onPointerDown={(e) => e.stopPropagation()} title={t("Modifier le lanceur")}>⚙</button>
    </div>
  );
}
