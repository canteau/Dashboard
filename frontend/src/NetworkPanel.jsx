import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { networkApi } from "./api.js";
import { useT } from "./i18n.jsx";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";

// Panneau « Réseau » (⚙ Réglages) : proxy sortant du Dashboard, de ses MCP et des tuiles web. Déplaçable, fermable.
export default function NetworkPanel({ onClose }) {
  const t = useT();
  const sealed = useVaultSealed();
  const [cfg, setCfg] = useState(null);
  const [mode, setMode] = useState("system");
  const [f, setF] = useState({ url: "", username: "", password: "", no_proxy: "", ca_file: "" });
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ x: 40, y: 60 });
  const box = useRef();
  const M = 8;
  const clamp = (p) => ({
    x: Math.min(Math.max(M, p.x), Math.max(M, window.innerWidth - (box.current?.offsetWidth || 340) - M)),
    y: Math.min(Math.max(M, p.y), Math.max(M, window.innerHeight - (box.current?.offsetHeight || 420) - M)),
  });
  const moved = useRef(false);
  const center = () => { const w = box.current?.offsetWidth || 340, h = box.current?.offsetHeight || 420; setPos(clamp({ x: (window.innerWidth - w) / 2, y: (window.innerHeight - h) / 2 })); };
  useLayoutEffect(() => {
    center();
    const ro = typeof ResizeObserver !== "undefined" && box.current ? new ResizeObserver(() => { if (!moved.current) center(); }) : null;
    ro?.observe(box.current);
    return () => ro?.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const r = () => setPos(clamp); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);
  useEffect(() => {
    networkApi.get().then((c) => { setCfg(c); setMode(c.mode); setF((x) => ({ ...x, url: c.url, username: c.username, no_proxy: c.no_proxy, ca_file: c.ca_file })); })
      .catch((e) => setMsg({ kind: "err", text: e.message }));
  }, []);

  const drag = (e) => {
    if (e.target.closest("button")) return;
    e.preventDefault();
    const bar = e.currentTarget;
    try { bar.setPointerCapture(e.pointerId); } catch { /* geste poursuivi sans capture */ }
    moved.current = true;
    const x0 = e.clientX - pos.x, y0 = e.clientY - pos.y;
    const move = (ev) => setPos(clamp({ x: ev.clientX - x0, y: ev.clientY - y0 }));
    const up = () => { bar.removeEventListener("pointermove", move); bar.removeEventListener("pointerup", up); };
    bar.addEventListener("pointermove", move);
    bar.addEventListener("pointerup", up);
  };

  const set = (k) => (e) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = async (andTest) => {
    setBusy(true); setMsg({ kind: "", text: "" });
    try {
      const c = await networkApi.save({ mode, ...f });
      setCfg(c); setF((x) => ({ ...x, password: "" }));
      if (andTest) {
        const r = await networkApi.test();
        setMsg(r.ok ? { kind: "ok", text: t("Connexion à Internet réussie.") } : { kind: "err", text: r.error });
      } else setMsg({ kind: "ok", text: t("Enregistré. Les MCP déjà lancés le prennent au prochain démarrage.") });
    } catch (e) { setMsg({ kind: "err", text: e.message }); }
    setBusy(false);
  };
  const choices = [["system", t("Système"), t("Utilise le proxy du système ou des variables HTTP_PROXY / HTTPS_PROXY")], ["manual", t("Manuel"), t("Adresse, identifiants et certificat ci-dessous, chiffrés dans le coffre")], ["none", t("Aucun"), t("Connexion directe")]];

  return (
    <div className="bgp llmp" ref={box} style={{ left: pos.x, top: pos.y }}>
      <div className="pal-bar" onPointerDown={drag} title={t("Glisser pour déplacer")}>
        <span>{t("Réseau : proxy")}</span>
        <button className="pal-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
      </div>
      {cfg?.locked && <p className="err">{t("Réglage manuel enregistré, mais le coffre est verrouillé : le proxy ne s'applique qu'une fois déverrouillé.")}</p>}
      <div className="llmp-choices">
        {choices.map(([id, l, d]) => (
          <label key={id} className={mode === id ? "on" : ""}>
            <input type="radio" name="net-mode" checked={mode === id} onChange={() => setMode(id)} />
            <span><b>{l}</b><small>{d}</small></span>
          </label>
        ))}
      </div>
      {mode === "manual" && <>
        <label className="llmp-f">{t("Adresse du proxy")}<input value={f.url} onChange={set("url")} placeholder="http://proxy.example.com:3128" spellCheck={false} /></label>
        <label className="llmp-f">{t("Identifiant (facultatif)")}<input value={f.username} onChange={set("username")} autoComplete="off" spellCheck={false} /></label>
        <label className="llmp-f">{t("Mot de passe (facultatif)")}<input type="password" value={f.password} onChange={set("password")} autoComplete="new-password"
          placeholder={cfg?.password_set ? t("enregistré : laisser vide pour le garder") : ""} /></label>
        <label className="llmp-f">{t("Sans proxy pour (séparés par des virgules)")}<input value={f.no_proxy} onChange={set("no_proxy")} placeholder="*.example.com, 10.0.0.0/8" spellCheck={false} /></label>
        <label className="llmp-f">{t("Certificat racine de l'entreprise (fichier .pem, facultatif)")}<input value={f.ca_file} onChange={set("ca_file")} placeholder="/chemin/vers/ca.pem" spellCheck={false} /></label>
      </>}
      {mode === "manual" && sealed && <SealedNotice />}
      <button className="llmp-save" onClick={() => save(true)} disabled={busy || (mode === "manual" && sealed)}>{busy ? <span className="spin" style={{ display: "inline-block" }}>↻</span> : t("Enregistrer et tester")}</button>
      {msg.text && <p className={msg.kind === "ok" ? "muted" : "err"}>{msg.kind === "ok" ? "✓ " : ""}{msg.text}</p>}
      <p className="muted llmp-note">{t("127.0.0.1 et localhost ne passent jamais par le proxy. Adresse, identifiants et certificat vivent dans le coffre ; le test interroge Internet avec ce réglage.")}</p>
    </div>
  );
}
