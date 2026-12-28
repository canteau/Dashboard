import Flag from "./Flag.jsx";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getMcps, getSkills, skillGen, vault } from "./api.js";
import useLlm from "./useLlm.js";
import { sleepEnabled, setSleepEnabled } from "./sleep.js";
import { useI18n } from "./i18n.jsx";
import { useDebug, start as startDebug, stop as stopDebug } from "./debug.js";
import { setNotifyPrefs, useNotifyPrefs } from "./notify.js";

// Menu unique, en capsule à droite. Réduit : pastille « + ». Clic : la capsule grandit (haut et bas) et montre une colonne d'icônes.
// Survol : elle s'élargit vers la gauche et montre libellés, actions (ouvrir, retirer, nouvelle tuile…) et champs d'ajout.
// La souris la quitte : elle redevient « + ». Elle remplace l'ancien panneau « Ajouter / gérer les tuiles ».

function normalizeUrl(raw) {
  const u = new URL(/^[a-z]+:\/\//i.test(raw) ? raw : `https://${raw}`);
  if (!["http:", "https:"].includes(u.protocol)) throw new Error("protocole non autorisé");
  return u.href;
}

const THEME_LIST = [["glass", "Liquid Glass"], ["zenith", "Zenith"], ["lightning", "Lightning"], ["mint", "Menthe"], ["ember", "Braise"]];
const P = { // icônes : tracés SVG 20x20, trait seul (couleur = thème)
  system: "M3 14l3-4 3 2 4-6 4 5M3 17h14", llm: "M10 3l1.8 4.2L16 9l-4.2 1.8L10 15l-1.8-4.2L4 9l4.2-1.8z", cal: "M4 5h12v11H4zM4 8h12M7 3v3M13 3v3",
  term: "M3 5h14v10H3zM6 8.5l2.5 2L6 12.5M10 13h4", mail: "M3 5h14v10H3zM3 6l7 5 7-5", note: "M5 3h10v14H5zM8 7h4M8 10h4M8 13h2",
  calc: "M5 3h10v14H5zM7.5 6h5M8 9.5h.01M10 9.5h.01M12 9.5h.01M8 12.5h.01M10 12.5h.01M12 12.5h.01", wx: "M6 14a3 3 0 010-6 4 4 0 017.5-1A3.5 3.5 0 0114 14z",
  app: "M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4zM11 11h5v5h-5z", health: "M3 10h3l2-5 3 10 2-5h4", vault: "M5 9V7a5 5 0 0110 0v2M4 9h12v8H4z",
  sheet: "M3 4h14v12H3zM3 8h14M3 12h14M8 4v12M13 4v12",
  chat: "M4 4h12v9H9l-4 3v-3H4z",
  report: "M3 17h14M5 17V10M9 17V5M13 17V8M17 17V12",
  doc: "M5 3h7l3 3v11H5zM12 3v3h3M8 10h4M8 13h4",
  skill: "M10 3v4M10 13v4M3 10h4M13 10h4M6 6l2 2M12 12l2 2M14 6l-2 2M8 12l-2 2", help: "M10 17a7 7 0 100-14 7 7 0 000 14zM8 8a2 2 0 114 0c0 1.5-2 1.5-2 3M10 14h.01",
  bell: "M6 14V9a4 4 0 118 0v5l1.5 2h-11zM8.5 17.5a1.5 1.5 0 003 0", clock: "M10 17a7 7 0 100-14 7 7 0 000 14zM10 6v4l3 2", ticket: "M3 6h14v3a1.5 1.5 0 000 3v3H3v-3a1.5 1.5 0 000-3zM11 6v9",
  plus: "M10 4v12M4 10h12", close: "M5 5l10 10M15 5L5 15", plug: "M7 3v4M13 3v4M5 7h10v3a5 5 0 01-10 0zM10 15v2",
  globe: "M10 17a7 7 0 100-14 7 7 0 000 14zM3 10h14M10 3c2 2 3 4.5 3 7s-1 5-3 7c-2-2-3-4.5-3-7s1-5 3-7", layers: "M10 3l7 4-7 4-7-4zM3 11l7 4 7-4",
  gpu: "M4 6h12v8H4zM7 9h6M7 11.5h4", edit: "M4 16l1-4 8-8 3 3-8 8zM12 5l3 3", power: "M10 3v7M5.6 5.8a6 6 0 108.8 0", palette: "M10 3a7 7 0 100 14c1.4 0 1.8-1 1.2-1.8-.7-1 0-2.2 1.3-2.2H15a2 2 0 002-2A7 7 0 0010 3zM6.5 9h.01M9 6.5h.01M12.5 7h.01", gear: "M16.1 8.7L17.9 9.1L17.9 10.9L16.1 11.3L15.2 13.3L16.3 15.0L15.0 16.3L13.3 15.2L11.3 16.1L10.9 17.9L9.1 17.9L8.7 16.1L6.7 15.2L5.0 16.3L3.7 15.0L4.8 13.3L3.9 11.3L2.1 10.9L2.1 9.1L3.9 8.7L4.8 6.7L3.7 5.0L5.0 3.7L6.7 4.8L8.7 3.9L9.1 2.1L10.9 2.1L11.3 3.9L13.3 4.8L15.0 3.7L16.3 5.0L15.2 6.7zM10 7.4a2.6 2.6 0 100 5.2 2.6 2.6 0 000-5.2z", save: "M4 4h10l2 2v10H4zM7 4v4h6V4M7 16v-5h6v5", full: "M4 8V4h4M16 8V4h-4M4 12v4h4M16 12v4h-4",
};
const Icon = ({ d }) => <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={d} /></svg>;

// Petits écrans [x, y, largeur, hauteur] dans le cadre 32×28 selon le nombre d'écrans.
const OVERVIEW = {
  1: [[5, 5, 22, 18]],
  2: [[4, 7, 11, 14], [17, 7, 11, 14]],
  3: [[4, 4, 11, 9], [17, 4, 11, 9], [10, 15, 11, 9]],
  4: [[4, 4, 11, 9], [17, 4, 11, 9], [4, 15, 11, 9], [17, 15, 11, 9]],
};

export default function Sidebar(p) {
  const { registry, openIds, workspaces, actions: a, display: dsp, screens, screenActions: sa } = p;
  const { t, pref, lang, setPref } = useI18n();
  const dbg = useDebug();
  const llm = useLlm();
  const np = useNotifyPrefs();
  const [open, setOpen] = useState(false); // toujours réduit en « + » au démarrage
  const [h, setH] = useState(420); // hauteur de la capsule = celle de son contenu (jamais plus que la fenêtre)
  const [skills, setSkills] = useState([]);
  const [status, setStatus] = useState({}); // nom MCP -> "on" | "off"
  const [vaultExists, setVaultExists] = useState(true);
  const [url, setUrl] = useState("");
  const [err, setErr] = useState("");
  const nav = useRef(null);
  const leave = useRef(null);

  const toggle = () => setOpen((v) => !v);
  // La souris quitte la capsule : elle redevient « + » (petit délai ; pas de fermeture pendant une saisie).
  const onLeave = () => {
    clearTimeout(leave.current);
    leave.current = setTimeout(() => { if (!nav.current?.contains(document.activeElement) || !/INPUT|SELECT/.test(document.activeElement?.tagName)) setOpen(false); }, 450);
  };
  const onEnter = () => clearTimeout(leave.current);
  useEffect(() => () => clearTimeout(leave.current), []);
  const close = () => setOpen(false);
  const readDemo = () => { try { return localStorage.getItem("dashboard-demo") === "on"; } catch { return false; } };
  const [demoOn, setDemoOn] = useState(readDemo);
  const [sleepOn, setSleepOn] = useState(sleepEnabled);
  useEffect(() => { const h = () => setSleepOn(sleepEnabled()); window.addEventListener("sleep-changed", h); return () => window.removeEventListener("sleep-changed", h); }, []); // après restauration
  useEffect(() => { const h = () => setDemoOn(readDemo()); window.addEventListener("demo-changed", h); return () => window.removeEventListener("demo-changed", h); }, []);

  // llm : vert = actif, orange = LLM local de secours, rouge = injoignable / en échec
  const llmState = llm.unreachable || llm.down ? "bad" : llm.fallback ? "warn" : llm.active ? "ok" : "unknown";
  const llmText = llm.unreachable ? t("Gateway injoignable") : llm.down ? t("En échec : {reason}", { reason: llm.down }) : llm.fallback ? t("Secours local — {reason}", { reason: llm.fallback }) : llm.active || t("Chargement…");
  const gpu = llm.gpu, gpuOn = !!gpu?.active, noGpu = gpu?.available === false; // Windows : pas de GPU Vulkan, rien à afficher
  const gpuKind = !gpu ? "unknown" : gpuOn ? "on" : gpu.needs_restart ? "bad" : "off";
  const gpuChip = !gpu ? "GPU ?" : gpuOn ? t("GPU actif") : gpu.needs_restart ? t("GPU absent") : t("CPU seul");
  const gpuText = !gpu ? "…" : gpuOn ? t("GPU actif : le calcul du LLM local passe par la carte graphique (Vulkan).") : gpu.needs_restart ? t("GPU absent : l'accélération est demandée mais ce build de llama.cpp est CPU seul (recompiler avec Vulkan puis redémarrer).") : t("CPU seul : l'accélération GPU n'est pas activée, le LLM local calcule sur le processeur (plus lent). Active-la dans les réglages du moteur.");

  useEffect(() => {
    if (!open) return;
    vault.status().then((v) => setVaultExists(v.exists)).catch(() => {});
    const loadSkills = () => getSkills().then(setSkills).catch(() => setSkills([]));
    loadSkills();
    window.addEventListener("skills-changed", loadSkills);
    loadStatus();
    return () => window.removeEventListener("skills-changed", loadSkills);
  }, [open]);

  // État des MCP (vert/rouge) : lu dès le démarrage (la liste relance l'agrégateur, lent) et relu tant que la Gateway ne répond pas
  const loadStatus = (refresh = false) => getMcps(refresh).then((all) => { setStatus(Object.fromEntries(all.map((m) => [m.name, m.status === "up" ? "on" : "off"]))); return true; }).catch(() => false);
  useEffect(() => {
    let stop = false, timer;
    const go = async (n) => { if (stop) return; if (!(await loadStatus()) && n < 20) timer = setTimeout(() => go(n + 1), 5000); };
    go(0);
    window.addEventListener("vault-changed", () => loadStatus(true));
    return () => { stop = true; clearTimeout(timer); };
  }, []);

  const addUrl = (e) => {
    e.preventDefault();
    try { a.addUrl(normalizeUrl(url.trim())); setUrl(""); setErr(""); } catch { setErr(t("URL invalide")); }
  };

  useLayoutEffect(() => {
    if (!nav.current) return;
    const kids = [...nav.current.children].filter((el) => !el.classList.contains("sb-bubble"));
    const measure = () => setH(Math.min(window.innerHeight - 40, kids.reduce((s, el) => s + (el.classList.contains("sb-scroll") ? el.scrollHeight + 8 : el.offsetHeight), 0) + 18));
    measure(); window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  });
  useEffect(() => { document.documentElement.dataset.sb = open ? "open" : "closed"; return () => { delete document.documentElement.dataset.sb; }; }, [open]);
  useEffect(() => { if (!open) return; const k = (e) => { if (e.key === "Escape") setOpen(false); }; window.addEventListener("keydown", k); return () => window.removeEventListener("keydown", k); }, [open]);

  // Ligne simple : icône (colonne de 48 px collée à droite) + libellé ; `st` = pastille d'état ; `acts` = petits boutons affichés au survol.
  const row = (key, icon, label, onClick, on, extra = {}) => (
    <div key={key} className={`sb-row${extra.acts ? " has-acts" : ""}`}>
      <button className={`sb-item${on ? " on" : ""}${extra.off ? " off" : ""}`} onClick={onClick} title={extra.title || label} aria-pressed={extra.toggle ? !!on : undefined}>
        <span className="sb-ico">{typeof icon === "string" ? <Icon d={P[icon]} /> : icon}</span><span className="sb-label">{label}</span>
        {extra.sw && <span className={`sb-sw${on ? " on" : ""}`} aria-hidden="true"><b>{on ? "ON" : "OFF"}</b><i /></span>}{extra.badge && <i className={`sb-vk ${extra.badge}`} aria-hidden="true" />}{extra.st && <i className={`sb-st ${extra.st}`} aria-hidden="true" />}{!extra.st && on && !extra.toggle && <i className="sb-dot" aria-hidden="true" />}
      </button>
      {extra.acts && <span className="sb-acts">{extra.acts}</span>}
    </div>
  );
  const act = (txt, title, onClick, disabled) => <button key={title} className="sb-act" title={title} onClick={onClick} disabled={disabled}>{txt}</button>;
  const sec = (txt) => <p className="sb-sec"><span>{txt}</span></p>;
  const hasType = (ty) => p.openTypes.has(ty);
  const [full, setFull] = useState(false);
  const [bar, setBar] = useState(true);
  useEffect(() => { window.dashboard?.fullscreen?.menubar?.get().then(setBar).catch(() => {}); }, []);
  useEffect(() => { const d = window.dashboard?.fullscreen; if (!d) return; d.get().then(setFull).catch(() => {}); return d.onChange(setFull); }, []);

  // Sections du menu : même contenu en mode classique (en-têtes + lignes) et en mode « fusion » (icône + fenêtre).
  // ---- Mode « fusion » (menu Thème) : colonne d'icônes de sections ; un clic ouvre une fenêtre au niveau du bouton, fondue avec lui
  // (filtre « goo » : cercle du bouton + languette + fenêtre ; contour hérité du thème, parfois lumineux).
  const PW = 330, RIGHT = 58;
  const [cur, setCur] = useState(null);      // section ouverte
  const [last, setLast] = useState("aff");   // dernier bouton utilisé (la fenêtre se replie dedans)
  const [geo, setGeo] = useState(null);
  const capsRef = useRef(null), innerRef = useRef(null);
  const [settled, setSettled] = useState(false); // fenêtre au repos : l'ascenseur n'apparaît qu'après l'animation (jamais pendant l'agrandissement)
  const settleT = useRef(null), geoRef = useRef(null);
  const [, setTick] = useState(0);              // défilement de la colonne d'icônes : repositionne la fenêtre
  // Didacticiel : le menu réel est piloté de l'extérieur (ouvert / section ouverte), sans interaction possible.
  useEffect(() => { if (!p.demo) return; setOpen(!!p.demo.open); setCur(p.demo.cur || null); if (p.demo.cur) setLast(p.demo.cur); }, [p.demo?.open, p.demo?.cur]);
  const fus = !!p.fusion && open;
  useLayoutEffect(() => {
    if (!fus || !capsRef.current) return;
    const caps = capsRef.current, btn = caps.querySelector(`[data-k="${cur || last}"]`);
    if (!btn) return;
    const capsH = caps.offsetHeight, bt = btn.offsetTop - caps.scrollTop, over = caps.scrollHeight > caps.clientHeight + 1, H = cur && innerRef.current ? Math.min(innerRef.current.offsetHeight + 24, window.innerHeight - 60) : 40;
    const abs = (window.innerHeight - capsH) / 2; // haut de la capsule dans la fenêtre
    let top = bt;
    if (cur) { top = Math.min(bt, window.innerHeight - 12 - abs - H); top = Math.max(top, bt + 40 - H, 12 - abs); }
    const g = { capsH, bt, top, H, open: !!cur, over };
    const o = geoRef.current;
    if (o && o.capsH === g.capsH && o.bt === g.bt && o.top === g.top && o.H === g.H && o.open === g.open && o.over === g.over) return;
    geoRef.current = g; setGeo(g);
    setSettled(false); clearTimeout(settleT.current); settleT.current = setTimeout(() => setSettled(true), 480);
  });
  useEffect(() => { if (!open) { clearTimeout(hoverT.current); setCur(null); } }, [open]);
  const hoverT = useRef(null);
  const hoverPick = (k) => { clearTimeout(hoverT.current); hoverT.current = setTimeout(() => pick(k), 90); }; // survol : ouvre la section (léger délai anti-clignotement)
  useEffect(() => () => clearTimeout(hoverT.current), []);
  const pick = (k) => {
    if (cur === k) return;
    if (!cur) { setLast(k); requestAnimationFrame(() => requestAnimationFrame(() => setCur(k))); } else { setLast(k); setCur(k); }
  };

  const blocks = [
    { k: "aff", icon: "gear", label: t("Réglages"), n: 0, body: (<>
        {sec(t("Affichage"))}
        {window.dashboard?.fullscreen && row("full", "full", t("Plein écran"), () => window.dashboard.fullscreen.set(!full), full, { toggle: true, sw: true, title: t("Plein écran : le menu du haut est caché, il apparaît quand la souris touche le haut de l'écran. Un nouveau clic revient à l'affichage normal. Le choix est mémorisé et appliqué à chaque démarrage (F11 fait la même chose).") })}
        {full && window.dashboard?.fullscreen?.menubar && row("menubar", "full", t("Afficher le menu de l'interface"), () => { const v = !bar; setBar(v); window.dashboard.fullscreen.menubar.set(v); }, bar, { toggle: true, sw: true, title: t("ON : le menu de l'interface (Fichier, Édition…) apparaît quand la souris touche le haut de l'écran. OFF : il n'est jamais affiché en plein écran. Choix mémorisé.") })}
        {screens && <>
          {sec(t("Écrans"))}
          <div className="sb-screens">
            <button className="scr-box scr-overview" onClick={() => window.dispatchEvent(new Event("align-tiles"))} title={t("Aligner les fenêtres de cet écran ({n} écran(s) : un petit écran chacun)", { n: screens.count })}>
              <svg viewBox="0 0 32 28" aria-hidden="true"><rect x="1.5" y="1.5" width="29" height="25" rx="3" />
                {OVERVIEW[Math.min(screens.count, 4)].map(([x, y, w, h], i) => <rect key={i} className={i + 1 === screens.active ? "act" : undefined} x={x} y={y} width={w} height={h} rx="1.2" />)}</svg>
            </button>
            {Array.from({ length: screens.count }, (_, i) => i + 1).map((n) => (
              <span key={n} className="scr-wrap">
                <button className={`scr-box${screens.active === n ? " on" : ""}`} onClick={() => sa.switchScreen(n)} title={t("Afficher l'écran {n} (F{n})", { n })} aria-pressed={screens.active === n}>
                  <svg viewBox="0 0 32 28" aria-hidden="true"><rect x="3" y="3" width="26" height="17" rx="2.5" /><path d="M12 25h8M16 20v5" /></svg><b>{n}</b>
                </button>
                {n === screens.count && n > 1 && <button className="scr-del" onClick={() => sa.removeScreen()} title={t("Supprimer l'écran {n}", { n })}>×</button>}
              </span>
            ))}
            {screens.count < sa.max && <button className="scr-box scr-add" onClick={() => sa.addScreen()} title={t("Ajouter un écran (4 au maximum)")}>
              <svg viewBox="0 0 32 28" aria-hidden="true"><rect x="3" y="3" width="26" height="17" rx="2.5" /><path d="M12 25h8M16 20v5M16 8v8M12 12h8" /></svg></button>}
          </div>
        </>}
        {dsp && <>
          {sec(t("Thème"))}
          {THEME_LIST.map(([id, name]) => row(`th-${id}`, "palette", t(name), () => dsp.setTheme(id), dsp.theme === id, { toggle: true }))}
          {row("th-waves", "palette", t("Ondulation d'arrière-plan (style PS3)"), () => dsp.setWaves(!dsp.waves), dsp.waves && !dsp.eco, { toggle: true, sw: true, off: dsp.eco, title: dsp.eco ? t("Indisponible en mode économique") : t("Ondulation d'arrière-plan (style PS3)") })}
          {row("th-fusion", "palette", t("Fusion des menus"), () => dsp.setFusion(!dsp.fusion), dsp.fusion, { toggle: true, sw: true, title: t("Fusion des menus (menu « + » en sections qui s'ouvrent)") })}
          {row("demo", "palette", t("Mode démo (didacticiel au démarrage)"), () => { const v = !demoOn; try { localStorage.setItem("dashboard-demo", v ? "on" : "off"); } catch { /* sans stockage */ } setDemoOn(v); if (v) { window.dispatchEvent(new Event("open-demo")); close(); } }, demoOn, { toggle: true, sw: true, title: t("Coché : le didacticiel s'affiche à chaque démarrage et se lance tout de suite. Décoché : il n'apparaît plus.") })}
          {row("th-eco", "palette", t("Mode économique (moins de CPU / GPU)"), () => dsp.setEco(!dsp.eco), dsp.eco, { toggle: true, sw: true })}
          {row("th-sleep", "palette", t("Mode sommeil des autres écrans"), () => { const v = !sleepOn; setSleepEnabled(v); setSleepOn(v); }, sleepOn, { toggle: true, sw: true, title: t("ON : quand la fenêtre est masquée (réduite, autre écran ou bureau), les tuiles suspendent leurs actualisations et les animations. OFF : comportement d'avant.") })}
          {row("th-transp", "palette", t("Transparence des tuiles"), () => dsp.setTransp({ ...dsp.transp, on: !dsp.transp.on }), dsp.transp.on, { toggle: true, sw: true })}
          {dsp.transp.on && <label className="sb-range"><span>{t("Seuil de transparence")} : {dsp.transp.level} %</span>
            <input type="range" min="5" max="15" step="5" value={dsp.transp.level} onChange={(e) => dsp.setTransp({ on: true, level: +e.target.value })} /></label>}
          {row("bgpanel", "palette", t("Fond : nuancier et angle…"), () => { window.dispatchEvent(new Event("open-bg-panel")); close(); }, false, { title: t("Couleurs et sens du dégradé du fond") })}
        </>}
        {window.dashboard?.backup && <>
          {sec(t("Sauvegarde"))}
          {row("bk-save", "save", t("Sauvegarder la configuration…"), () => window.dashboard.backup.save(), false, { title: t("Zip : tuiles, registre, thème, coffre chiffré, MCP ajoutés, skills générés") })}
          {row("bk-restore", "save", t("Restaurer une sauvegarde…"), () => window.dashboard.backup.restore(), false, { title: t("L'état actuel est d'abord archivé") })}
        </>}
        {sec(t("Diagnostic"))}
        {row("dbg", "gear", t("Mode débogage"), () => (dbg.on ? stopDebug() : startDebug()), dbg.on, { toggle: true, sw: true, title: t("Enregistre console, erreurs et appels réseau ; à la désactivation, une fenêtre propose d'enregistrer le rapport complet") })}
        {sec("LLM")}
        {row("cfg-llm", "llm", t("Moteur LLM…"), () => { window.dispatchEvent(new Event("open-llm-panel")); close(); }, false, { title: t("Moteur, modèle local, accélération GPU, threads, actualisation") })}
        {sec(t("Réseau"))}
        {row("cfg-net", "globe", t("Proxy et réseau…"), () => { window.dispatchEvent(new Event("open-net-panel")); close(); }, false, { title: t("Proxy sortant : système, manuel (identifiants dans le coffre) ou aucun") })}
        {sec("Language")}
        <div className="sb-flags" role="group" aria-label="Language">
          {[["auto", t("Automatique")], ["fr", "Français"], ["en", "English"]].map(([v, l]) => (
            <button key={v} className={`sb-flag${pref === v ? " on" : ""}`} onClick={() => setPref(v)} title={l} aria-label={l} aria-pressed={pref === v}>
              {v === "auto" ? <Icon d={P.globe} /> : <Flag lang={v} />}
            </button>
          ))}
        </div>
    </>) },
    { k: "llm", icon: "llm", label: "LLM", n: 0, body: (<>
        {/* Moteur LLM : le voyant rond (vert actif, orange LLM de secours, rouge injoignable) comme avant. Le GPU a son propre
            pictogramme (puce électronique) sur son coin : vert = GPU utilisé, orange = CPU seul (GPU non demandé), rouge = GPU demandé
            mais absent du build ; menu déployé, une puce de texte dit pourquoi. Clic : ouvre les réglages du moteur. */}
        {row("llm", <span className="sb-llmico"><i className={`sb-led ${llmState}`} />{!noGpu && <span className={`sb-vk chip ${gpuKind}`} aria-hidden="true"><Icon d={P.gpu} /></span>}</span>,
          <><span className="sb-name">{t("Moteur LLM")} · {llmText}</span>{!noGpu && <span className={`sb-chip ${gpuKind}`}>{gpuChip}</span>}<span className="sb-edit" title={noGpu ? t("Modifiable : clic pour changer de moteur ou de modèle") : t("Modifiable : clic pour changer de moteur, de modèle ou activer le GPU")}><Icon d={P.edit} /></span></>,
          () => { window.dispatchEvent(new Event("open-llm-panel")); close(); }, false, {
          title: t("LLM actif : {text} (clic : réglages du LLM)", { text: llmText }) + (noGpu ? "" : "\n" + gpuText + "\n" + t("Changer l'accélération à chaud ne demande PAS de redémarrage si ce build de llama.cpp gère le GPU ; sinon il faut le recompiler avec Vulkan puis redémarrer. (clic : réglages)")) })}
    </>) },
    { k: "mcp", icon: "plug", label: "MCP", n: registry.mcps.length, body: (<>
        {registry.mcps.length === 0 && <p className="sb-note">{t("Aucun MCP ajouté")}</p>}
        {registry.mcps.map((n) => row(`m-${n}`, "plug", n, () => { a.mcp(n); close(); }, p.openMcps.has(n), {
          st: status[n] || "unknown", title: t("Ouvrir"),
          acts: <>{act("⧉", t("Nouvelle tuile de ce MCP (avec son propre prompt)"), () => { a.newMcpTile(n); close(); })}{act("−", t("Retirer"), () => a.removeMcp(n))}</> }))}
        {row("mcpadd", "plus", t("＋ Ajouter un MCP…"), () => { a.mcpAdd(); close(); }, hasType("mcpadd"), { title: t("Valider un MCP (dossier local, commande stdio ou IP:port) puis l'intégrer à la Gateway à chaud") })}
        {row("skillgen", "plus", t("＋ Générateur de skill"), () => { a.skillGen(); close(); }, hasType("skillgen"), { title: t("Créer un skill : prompt + outils MCP en lecture seule") })}
    </>) },
    { k: "web", icon: "globe", label: t("Pages web"), n: registry.urls.length, body: (<>
        {registry.urls.map((u) => row(`u-${u.id}`, "globe", u.title, () => { a.openUrl(u); close(); }, openIds.has(`u-${u.id}`), { title: u.url, acts: act("−", t("Retirer"), () => a.removeUrl(u)) }))}
        <form className="sb-row sb-form" onSubmit={addUrl}>
          <span className="sb-item"><span className="sb-ico"><Icon d={P.plus} /></span><span className="sb-label"><input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" /></span></span>
        </form>
        {err && <p className="sb-note err">{err}</p>}
    </>) },
    { k: "sys", icon: "system", label: t("Système"), n: 0, body: (<>
        {row("sys", "system", t("Moniteur système"), () => { a.system(); close(); }, openIds.has("sys"), { title: t("CPU, mémoire, processus en temps réel") })}
        {row("health", "health", t("Santé de l'application"), () => { a.health(); close(); }, openIds.has("health"), { title: t("État de la Gateway, charge, LLM, processus orphelins ; Stop / Start pour tout remettre d'aplomb") })}
        {row("know", "doc", t("Bases de connaissances"), () => { a.knowledge(); close(); }, openIds.has("know") || openIds.has("knowledge"), { title: t("Documents (PDF, texte, Office, images) indexés en BM25 et conservés sur disque ; recherche et sauvegarde incluses") })}
        {row("llmact", "llm", t("Activité LLM"), () => { a.llmActivity(); close(); }, openIds.has("llmact"), { title: t("Appels au LLM : moteur, durée, erreurs, origine") })}
    </>) },
    { k: "not", icon: "bell", label: t("Notifications"), n: 0, body: (<>
        {row("n-on", "bell", t("Notifications de bureau"), () => setNotifyPrefs({ on: !np.on }), np.on, { toggle: true, title: t("Notifications de bureau, déclenchées par les tuiles ouvertes") })}
        {[["mail", "mail", "Mail urgent", "Mail urgent (skill mail-prioritizer)"], ["rdv", "clock", "Rendez-vous", "Rendez-vous dans 10 min (tuile Agenda)"], ["ticket", "ticket", "Ticket Jira", "Nouveau ticket Jira (tuile Jira)"]].map(([k, ic, label, tip]) =>
          row(`n-${k}`, ic, t(label), () => setNotifyPrefs({ [k]: !np[k] }), np.on && np[k], { toggle: true, off: !np.on, title: t(tip) }))}
    </>) },
    { k: "app", icon: "app", label: t("Apps"), n: 0, body: (<>
        {row("cal", "cal", t("Agenda Outlook (jour / semaine)"), () => { a.calendar(); close(); }, openIds.has("cal"), { title: t("Rendez-vous du jour ou de la semaine (Outlook)") })}
        {row("term", "term", window.dashboard?.platform === "win32" ? t("Terminal PowerShell") : t("Terminal Linux"), () => { a.terminal(); close(); }, false, { title: t("Shell du système (nouveau terminal à chaque clic)") })}
        {row("vault", "vault", vaultExists ? t("Coffre de secrets") : t("Créer le coffre de secrets"), () => { a.vault(); close(); }, openIds.has("vault"), { title: t("Mots de passe et secrets chiffrés") })}
        {row("note", "note", t("Note post-it"), () => { a.note(); close(); }, false, { title: t("Post-it (une nouvelle note à chaque clic)") })}
        {row("calc", "calc", t("Calculatrice"), () => { a.calc(); close(); }, false, { title: t("Calculatrice (clavier géré)") })}
        {row("sheet", "sheet", t("Tableur"), () => { a.sheet(); close(); }, false, { title: t("Tableur : formules, graphiques, import / export Excel et LibreOffice (une nouvelle tuile à chaque clic)") })}
        {row("chat", "chat", t("Chat LLM"), () => { a.chat(); close(); }, false, { title: t("Chat LLM : discuter avec le modèle actif, avec ou sans MCP en lecture seule (une nouvelle tuile à chaque clic)") })}
        {row("report", "report", t("Rapport"), () => { a.report(); close(); }, false, { title: t("Rapport : indicateurs et graphiques alimentés par une API, un MCP, une feuille ou du JSON (une nouvelle tuile à chaque clic)") })}
        {row("mail", "mail", t("Client mail"), () => { a.mail(); close(); }, false, { title: t("Client mail IMAP/POP3 + SMTP : lire, écrire, supprimer, déplacer… (une nouvelle tuile à chaque clic)") })}
        {row("wx", "wx", t("Météo"), () => { a.weather(); close(); }, false, { title: t("Météo : image, ville et température (°C / °F) d'après le MCP météo, une nouvelle tuile à chaque clic") })}
        {row("clock", "clock", t("Horloge"), () => { a.clock(); close(); }, false, { title: t("Horloge : l'heure d'une ville au choix, en numérique ou sur cadran (une nouvelle tuile à chaque clic)") })}
        {row("app", "app", t("Lanceur d'application"), () => { a.launcher(); close(); }, false, { title: t("Lanceur : une icône aux couleurs du thème qui démarre l'application choisie (une nouvelle tuile à chaque clic)") })}
    </>) },
    { k: "skl", icon: "skill", label: t("Skills"), n: skills.length, body: (<>
        {skills.map((s) => row(`s-${s.name}`, "skill", s.name, () => { a.addSkill(s.name); close(); }, openIds.has(`s-${s.name}`), {
          title: s.description,
          acts: <>{act("−", t("Retirer la tuile du dashboard (le skill reste disponible)"), () => a.removeSkill(s.name), !openIds.has(`s-${s.name}`))}
            {s.generated && act("🗑", t("Supprimer DÉFINITIVEMENT ce skill (son dossier est détruit sur le disque)"), async () => {
              if (!confirm(t("Supprimer définitivement le skill « {name} » ?\nSon dossier gateway/skills/{name}/ sera détruit sur le disque. Action irréversible.", { name: s.name }))) return;
              try { await skillGen.remove(s.name); a.removeSkill(s.name); setSkills((l) => l.filter((x) => x.name !== s.name)); } catch (e) { alert(e.message); }
            })}</> }))}
    </>) },
    { k: "aid", icon: "help", label: t("Aide"), n: 0, body: (<>
        {row("info", "help", t("Didacticiel"), () => { a.info(); close(); }, false, { title: t("Didacticiel illustré : tout ce que fait ce dashboard"),
          acts: <button className="sb-act" onClick={() => setPref(lang === "fr" ? "en" : "fr")} title={t("Langue : {lang} (clic pour changer ; Automatique = langue du système, réglable dans le menu Langue)", { lang: pref === "auto" ? `${t("Automatique")} → ${lang.toUpperCase()}` : lang.toUpperCase() })}><Flag lang={lang} /></button> })}
    </>) },
  ];

  if (fus) {
    const sepBefore = new Set(["mcp", "sys", "skl"]);
    const goo = (cls) => geo && (
      <div className={`goo ${cls}`} aria-hidden="true">
        <div className="circ" style={{ top: geo.bt }} />
        <div className="neck" style={{ top: geo.bt, right: 27, width: geo.open ? RIGHT - 27 + 6 : 0 }} />
        <div className="pane" style={{ top: geo.open ? geo.top : geo.bt, height: geo.open ? geo.H : 40, width: geo.open ? PW : 40, right: geo.open ? RIGHT : 7 }} />
      </div>
    );
    const cb = blocks.find((b) => b.k === cur);
    return (
      <nav ref={nav} onMouseLeave={onLeave} onMouseEnter={onEnter} className={`sbf${cur ? "" : " closed"}`} style={{ "--sbf-caps": geo ? `${geo.capsH}px` : "420px" }} aria-label={t("Ajouter / gérer les tuiles")}>
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true"><filter id="sbf-goo" x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feGaussianBlur in="SourceGraphic" stdDeviation="3.5" /><feColorMatrix values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" /></filter></svg>
        <div className="sbf-stage">
          {goo("line")}
          <div className="sbf-bar" style={{ height: geo ? geo.capsH : undefined }} />
          {goo("fill")}
          <div className={`sbf-caps${geo?.over ? " over" : ""}`} ref={capsRef} onScroll={() => setTick((n) => n + 1)}>
            <button className="sbf-btn" onClick={toggle} title={t("Replier le menu")}><Icon d={P.close} /></button>
            {full && <button className="sbf-btn sbf-power" onClick={() => window.dashboard?.quit?.()} title={t("Quitter le Dashboard (ferme l'application)")}><Icon d={P.power} /></button>}
            <div className="sbf-sep" />
            {blocks.map((b) => (
              <Fragment key={b.k}>
                {sepBefore.has(b.k) && <div className="sbf-sep" />}
                <button className={`sbf-btn${cur === b.k ? " on" : ""}`} data-k={b.k} data-l={b.label} onMouseEnter={() => hoverPick(b.k)} onFocus={() => pick(b.k)} title={b.label} aria-expanded={cur === b.k}>
                  <Icon d={P[b.icon]} />
                  {b.k === "llm" && <i className={`sb-led sbf-led ${llmState}`} />}
                </button>
              </Fragment>
            ))}
          </div>
          <div className={`sbf-in${cur ? " show" : ""}${settled ? " settled" : ""}`} style={geo ? { top: geo.top, height: geo.H } : undefined} inert={!cur ? "" : undefined}>
            <div ref={innerRef} className="sbf-inner">{cb && <><p className="sbf-title"><span>{cb.label}</span>{cb.n > 0 && <b>{cb.n}</b>}</p>{cb.body}</>}</div>
          </div>
        </div>
      </nav>
    );
  }

  return (
    <nav ref={nav} onMouseLeave={onLeave} onMouseEnter={onEnter} style={{ "--sb-h": `${h}px` }} className={`sidebar ${open ? "open" : "closed"}`} aria-label={t("Ajouter / gérer les tuiles")}>
      <button className="add-bubble sb-bubble" onClick={toggle} onMouseEnter={() => p.fusion && setOpen(true)} title={t("Ajouter / gérer les tuiles")} aria-expanded={open} tabIndex={open ? -1 : 0}>+</button>
      <div className="sb-head" inert={!open ? "" : undefined}>
        <button className="sb-item sb-toggle" onClick={toggle} title={t("Replier le menu")} aria-expanded={open}>
          <span className="sb-ico"><Icon d={P.close} /></span><span className="sb-label sb-brand">{t("Ajouter / gérer les tuiles")}</span>
        </button>
        {full && ( // plein écran : pas de barre de fenêtre, donc le bouton « éteindre » est ici
          <button className="sb-item sb-power" onClick={() => window.dashboard?.quit?.()} title={t("Quitter le Dashboard (ferme l'application)")}>
            <span className="sb-ico"><Icon d={P.power} /></span><span className="sb-label">{t("Quitter le Dashboard")}</span>
          </button>
        )}
      </div>
      <div className="sb-scroll" inert={!open ? "" : undefined}>
        {blocks.map((b) => <Fragment key={b.k}>{sec(b.label)}{b.body}</Fragment>)}
      </div>
    </nav>
  );
}
