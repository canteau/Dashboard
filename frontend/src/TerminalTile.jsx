import { useEffect, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import "@xterm/xterm/css/xterm.css";
import { useT } from "./i18n.jsx";

// Terminal du système (Linux/macOS : shell de l'utilisateur ; Windows : PowerShell) dans un pty lancé par Electron.
// La session vit tant que la tuile est ouverte ; fermer la tuile termine le shell.
export default function TerminalTile({ tileId, theme, onFocus }) {
  const t = useT();
  const tRef = useRef(t);
  tRef.current = t;
  const box = useRef();
  const [dead, setDead] = useState(null);
  const [run, setRun] = useState(0); // incrémenté pour relancer un shell

  useEffect(() => {
    const api = window.dashboard?.term;
    if (!api) { setDead(tRef.current("Terminal disponible uniquement dans l'application Electron.")); return; }
    setDead(null);
    const dark = theme === "zenith" || theme === "ember";
    const term = new Terminal({
      fontFamily: "ui-monospace, 'JetBrains Mono', Menlo, Consolas, monospace", fontSize: 13, cursorBlink: true, scrollback: 5000,
      theme: dark ? { background: "#0d1117", foreground: "#d6e2f0" } : { background: "#10211f", foreground: "#d8efec", cursor: "#7fd6d0" },
    });
    const fit = new FitAddon();
    term.loadAddon(fit);
    term.open(box.current);
    const sid = `${tileId}#${run}-${Math.random().toString(36).slice(2, 7)}`; // unique par montage : l'événement de sortie d'un ancien pty ne doit pas toucher le nouveau
    const doFit = () => { try { fit.fit(); api.resize(sid, term.cols, term.rows); } catch {} };
    doFit();
    api.open(sid, term.cols, term.rows);
    const offData = api.onData((id, d) => { if (id === sid) term.write(d); });
    const offExit = api.onExit((id, code) => { if (id === sid) setDead(tRef.current("Session terminée (code {code}).", { code })); });
    const sub = term.onData((d) => api.write(sid, d));
    const ro = new ResizeObserver(() => doFit());
    ro.observe(box.current);
    term.textarea?.addEventListener("focus", () => onFocus?.());
    term.focus();
    return () => { ro.disconnect(); sub.dispose(); offData(); offExit(); api.kill(sid); term.dispose(); };
  }, [tileId, run, theme]);

  return (
    <div className="term-wrap">
      <div ref={box} className="term" onPointerDown={(e) => e.stopPropagation()} />
      {dead && <div className="term-dead">{dead} <button onClick={() => setRun((n) => n + 1)}>{t("Relancer")}</button></div>}
    </div>
  );
}
