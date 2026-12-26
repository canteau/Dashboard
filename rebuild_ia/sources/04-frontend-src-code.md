# Sources — 04-frontend-src-code

Généré par `build_sources_bundle.py`. Chaque bloc = un fichier, à recréer à l'identique au chemin indiqué (relatif à la racine du projet).

<!-- FILE: frontend/src/AlertButton.jsx sha256=dfcf5a2facee03effa611a3f6c0fd540711edc590af654bc0c4fa117318d3bf7 -->
```jsx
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

```

<!-- FILE: frontend/src/App.jsx sha256=b0de259c4fac713d44d80acf5b717a2289e4bb1af1a26229c2ef02f64b42ee76 -->
```jsx
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Tile from "./Tile.jsx";
import { initSleep, sleepEnabled, setSleepEnabled } from "./sleep.js";
import { themeColors, colorize } from "./colors.js";
import Sidebar from "./Sidebar.jsx";
import WaveBackground from "./WaveBackground.jsx";
const LlmPanel = lazy(() => import("./LlmPanel.jsx"));
const DemoTour = lazy(() => import("./DemoTour.jsx")); // didacticiel de démarrage
const InfoPanel = lazy(() => import("./InfoPanel.jsx")); // tutoriel + captures : chargés à l'ouverture
import { useI18n, useT } from "./i18n.jsx";
import { alignTiles } from "./align.js";
import UnlockGate from "./UnlockGate.jsx";
import SearchPalette from "./SearchPalette.jsx";
import BackgroundPanel, { DEFAULT_BG, gradient } from "./BackgroundPanel.jsx";
import { getLayout, saveLayout, getRegistry, saveRegistry, getMcpCatalog, getBackground, saveBackground, getTheme, saveTheme, llmApi, mcpCreds, getWorkspaces, saveWorkspaces, getScreens, saveScreens } from "./api.js";

// 1er lancement (aucune disposition enregistrée) : horloge et météo de Paris, Google et le client mail, calculés pour tenir
// ENTIERS dans la fenêtre (marge 16, écart 12 comme align.js) : aucune tuile ne dépasse en bas ni à droite.
const PARIS = { name: "Paris", country: "France", country_code: "FR", region: "Île-de-France", lat: 48.8534, lon: 2.3488, tz: "Europe/Paris" };
function defaultTiles() {
  const M = 16, G = 12, W = Math.max(document.documentElement.clientWidth, 900), H = Math.max(document.documentElement.clientHeight, 560);
  const colW = 220, h = H - 2 * M, usable = h - G, clockH = Math.min(240, Math.floor(usable * 0.52)), wxH = Math.min(230, usable - clockH);
  const x0 = M + colW + G, right = W - 64 - x0 /* 64 = pastille « + » à droite */, botH = Math.max(190, Math.floor(h * 0.34)), topH = h - botH - G;
  const gW = Math.floor((right - G) / 2), mW = right - G - gW, yb = M + topH + G;
  const nW = Math.floor((right - 2 * G) * 0.22), vW = Math.floor((right - 2 * G) * 0.28), tW = right - 2 * G - nW - vW;
  return [
    { id: "clk-paris", type: "clock", title: "Paris", clock: { city: PARIS, mode: "digital", h12: false }, x: M, y: M, w: colW, h: clockH, z: 1 },
    { id: "wx-paris", type: "weather", title: "Paris", weather: { city: PARIS, unit: "celsius" }, x: M, y: M + clockH + G, w: colW, h: wxH, z: 2 },
    { id: "u-google", type: "url", url: "https://www.google.com/", title: "Google", x: x0, y: M, w: gW, h: topH, z: 3 },
    { id: "mail-client", type: "mail", title: "Client mail", x: x0 + gW + G, y: M, w: mW, h: topH, z: 4 },
    { id: "note-1", type: "note", title: "Note", text: "", bg: "#fff3a3", color: "#3a3320", x: x0, y: yb, w: nW, h: botH, z: 5 },
    { id: "vault", type: "vault", title: "Coffre de secrets", x: x0 + nW + G, y: yb, w: vW, h: botH, z: 6 },
    { id: "term-1", type: "terminal", title: window.dashboard?.platform === "win32" ? "PowerShell" : "Terminal", x: x0 + nW + vW + 2 * G, y: yb, w: tW, h: botH, z: 7 },
  ];
}
const EPHEMERAL = new Set(["detail", "tool", "secret", "kdoc"]); // tuiles de détail : jamais sauvegardées

export default function App() {
  const { setPref } = useI18n();
  const t = useT();
  const [demo, setDemo] = useState(false); // didacticiel de démarrage (réglage « Mode démo », localStorage dashboard-demo)
  useEffect(() => { const h = () => setDemo(true); window.addEventListener("open-demo", h); return () => window.removeEventListener("open-demo", h); }, []);
  const [infoPanel, setInfoPanel] = useState(false); // informations et didacticiel
  const [searchOpen, setSearchOpen] = useState(false);
  const [tiles, setTiles] = useState(null); // null = pas encore chargé
  const [screens, setScreens] = useState(null); // écrans : { count (1..4), active, saved: { n: tuiles } } ; layout.json = tuiles de l'écran actif
  const [ws, setWs] = useState(null); // espaces de travail : { current: nom actif, spaces: { nom: { tiles } } }
  const [registry, setRegistry] = useState(null); // { mcps: [noms], urls: [{id, url, title}] }
  const [bg, setBg] = useState(DEFAULT_BG); // dégradé de fond (menu « Fond » d'Electron)
  const [theme, setTheme] = useState("glass"); // « glass » (Liquid Glass), « zenith » (sombre, plat) ou « lightning » (clair, plat, indigo) : menu Thème d'Electron
  const [transp, setTransp] = useState({ on: true, level: 25 }); // transparence des tuiles (menu Thème) : active + % de transparence
  // Le menu LLM coche le modèle local et le GPU d'après la Gateway : resynchronisé à chaque changement de réglage LLM.
  useEffect(() => {
    const sync = () => llmApi.get().then((c) => window.dashboard?.setLlmLocal?.(c.local?.model, c.local?.gpu?.wanted)).catch(() => {});
    sync();
    window.addEventListener("llm-changed", sync);
    return () => window.removeEventListener("llm-changed", sync);
  }, []);
  const [eco, setEco] = useState(true); // mode économique (activé par défaut) (menu Thème) : moins d'effets, moins de CPU/GPU
  useEffect(() => { initSleep(); }, []);
  const [sleepTick, setSleepTick] = useState(0); // le réglage sommeil (Sidebar) est dans theme.json : sauvegardé/restauré avec data/
  useEffect(() => { const h = () => setSleepTick((n) => n + 1); window.addEventListener("sleep-changed", h); return () => window.removeEventListener("sleep-changed", h); }, []);
  const [fusion, setFusion] = useState(false); // menu « + » fusionné (menu Thème)
  const [waves, setWaves] = useState(false); // ondulation façon PS3 en arrière-plan (menu Thème)
  const themeLoaded = useRef(false);
  useEffect(() => { if (eco && waves) setWaves(false); }, [eco, waves]); // PS3 incompatible avec le mode économique
  useEffect(() => { const h = () => setLlmPanel(true); window.addEventListener("open-llm-panel", h); return () => window.removeEventListener("open-llm-panel", h); }, []);
  const [bgPanel, setBgPanel] = useState(false);
  const [llmPanel, setLlmPanel] = useState(false);
  useEffect(() => { const h = () => setBgPanel(true); window.addEventListener("open-bg-panel", h); return () => window.removeEventListener("open-bg-panel", h); }, []);
  const bgLoaded = useRef(false);
  const timers = useRef({});

  // Chargement : on réessaie tant que la Gateway ne répond pas. Ne JAMAIS retomber sur defaultTiles() en cas
  // d'erreur, sinon la sauvegarde écraserait la disposition enregistrée.
  useEffect(() => {
    let off = false;
    const retry = (fn, set) => {
      const go = () => fn().then((v) => !off && set(v)).catch(() => !off && setTimeout(go, 1000));
      go();
    };
    retry(getLayout, (l) => {
      if (!Array.isArray(l)) { try { localStorage.setItem("dashboard-demo", "on"); } catch { /* sans stockage */ } } // 1re installation : didacticiel
      setTiles(colorize(Array.isArray(l) ? l : defaultTiles()));
      try { if (localStorage.getItem("dashboard-demo") === "on") setDemo(true); } catch { /* sans stockage */ }
    });
    // 1er lancement : tous les MCP du catalogue sont ajoutés (retirables ensuite avec −).
    retry(getScreens, (s) => setScreens(s && s.count ? { saved: {}, looks: {}, ...s } : { count: 1, active: 1, saved: {}, looks: {} }));
    retry(getWorkspaces, (w) => setWs(w && w.spaces ? w : { current: "", spaces: {} }));
    retry(getRegistry, async (r) => setRegistry(r && r.mcps ? { urls: [], ...r } : { mcps: await getMcpCatalog().catch(() => []), urls: [] }));
    retry(getTheme, (t) => { if (t && (["glass", "zenith", "lightning", "mint", "ember"].includes(t.name))) setTheme(t.name); if (t) setWaves(!!t.waves); setFusion(t ? !!t.fusion : true); /* 1er lancement : menus fusionnés */ setEco(t ? t.eco !== false : true); if (t && typeof t.sleep === "boolean") setSleepEnabled(t.sleep); if (t && t.transp) setTransp({ on: t.transp.on !== false, level: Number(t.transp.level) || 25 }); themeLoaded.current = true; });
    retry(getBackground, (b) => { if (b && b.c1) setBg({ ...DEFAULT_BG, ...b }); bgLoaded.current = true; });
    return () => { off = true; };
  }, []);

  // Menu Electron « Fond » : sens du dégradé, panneau nuancier, réinitialisation.
  useEffect(() => window.dashboard?.onMenu?.((cmd) => {
    if (cmd.type === "angle") setBg((b) => ({ ...b, angle: cmd.value }));
    else if (cmd.type === "theme") setTheme(cmd.value);
    else if (cmd.type === "discard-pending") { Object.values(timers.current).forEach(clearTimeout); pending.current = {}; }
    else if (cmd.type === "eco") setEco(!!cmd.value);
    else if (cmd.type === "transp") setTransp({ on: !!cmd.on, level: cmd.level });
    else if (cmd.type === "waves") setWaves(!!cmd.value);
    else if (cmd.type === "fusion") setFusion(!!cmd.value);
    else if (cmd.type === "align") discreteAlign();
    else if (cmd.type === "panel") setBgPanel((v) => !v);
    else if (cmd.type === "reset") setBg(DEFAULT_BG);
    else if (cmd.type === "llm-panel") setLlmPanel((v) => !v);
    else if (cmd.type === "lang") setPref(cmd.value); // menu Langue : changement immédiat, sans rechargement
    else if (cmd.type === "help") setInfoPanel(true);
    else if (cmd.type === "llm-local") llmApi.save({ provider: "local" }).catch(() => {});
    else if (cmd.type === "llm-local-model") { setLlmPanel(true); llmApi.save({ local_model: cmd.value }).catch(() => {}); }
    else if (cmd.type === "llm-local-gpu") { setLlmPanel(true); llmApi.save({ local_gpu: !!cmd.value }).catch(() => {}); }
  }), []);
  // Le dégradé de fond ne concerne que le thème Liquid Glass ; Zenith a son propre fond uni (CSS).
  useEffect(() => {
    document.body.style.background = theme === "glass" ? gradient(bg) : "";
    document.body.style.backgroundAttachment = "fixed";
  }, [bg, theme]);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.dashboard?.setTheme?.(theme);
  }, [theme]);
  useEffect(() => {
    window.dashboard?.setWaves?.(waves);
    window.dashboard?.setFusion?.(fusion);
    window.dashboard?.setTransp?.(transp.on, transp.level);
    // --to = opacité des tuiles en % ; désactivée = tuiles pleines
    document.documentElement.style.setProperty("--to", String(transp.on ? 100 - transp.level : 100));
    document.documentElement.dataset.transp = transp.on ? "on" : "off";
    document.documentElement.dataset.eco = eco ? "on" : "off";
    window.dashboard?.setEco?.(eco);
    if (themeLoaded.current) { instant.current = false; persist("theme", saveTheme, { name: theme, waves, transp, eco, fusion, sleep: sleepEnabled() }); }
  }, [theme, waves, transp, eco, fusion, sleepTick]);
  useEffect(() => { if (bgLoaded.current) { instant.current = false; persist("background", saveBackground, bg); } }, [bg]);

  // Chaque modification est sauvegardée. Création/suppression/ouverture : immédiat. Déplacement/redimensionnement :
  // regroupé sur 300 ms. Échec : nouvel essai après 2 s. Fermeture de la fenêtre : écriture des changements en attente.
  const pending = useRef({}); // key -> { save, value }
  const instant = useRef(false); // vrai pendant une action discrète (pas un glissement)
  const run = (key) => {
    const job = pending.current[key];
    if (!job) return;
    delete pending.current[key];
    job.save(job.value).catch(() => {
      if (!pending.current[key]) { pending.current[key] = job; timers.current[key] = setTimeout(() => run(key), 2000); }
    });
  };
  const persist = (key, save, value) => {
    clearTimeout(timers.current[key]);
    pending.current[key] = { save, value };
    if (instant.current) run(key);
    else timers.current[key] = setTimeout(() => run(key), 300);
  };
  useEffect(() => { if (tiles) persist("layout", saveLayout, tiles.filter((t) => !EPHEMERAL.has(t.type))); }, [tiles]);
  useEffect(() => { if (registry) persist("registry", saveRegistry, registry); }, [registry]);
  useEffect(() => { if (screens) persist("screens", saveScreens, screens); }, [screens]);
  useEffect(() => { if (ws) persist("workspaces", saveWorkspaces, ws); }, [ws]);
  // L'espace actif suit les modifications de la disposition (déplacements, ajouts, retraits) : rien à « enregistrer ».
  useEffect(() => {
    if (!tiles || !ws || !ws.current || !ws.spaces[ws.current]) return;
    const snap = tiles.filter((t) => !EPHEMERAL.has(t.type));
    if (JSON.stringify(snap) !== JSON.stringify(ws.spaces[ws.current].tiles)) setWs((w) => ({ ...w, spaces: { ...w.spaces, [w.current]: { ...w.spaces[w.current], tiles: snap } } }));
  }, [tiles]); // eslint-disable-line react-hooks/exhaustive-deps
  // Invariant : toute tuile URL du dashboard figure dans le « + » ; fermer la tuile ne retire jamais l'URL (seul « − » le fait).
  useEffect(() => {
    if (!tiles || !registry) return;
    const miss = tiles.filter((t) => t.type === "url" && t.url && !registry.urls.some((u) => `u-${u.id}` === t.id || u.url === t.url));
    if (!miss.length) return;
    setRegistry((r) => ({ ...r, urls: [...r.urls, ...miss.map((t) => ({ id: t.id.startsWith("u-") ? t.id.slice(2) : t.id, url: t.url, title: t.title || t.url }))] }));
  }, [tiles, registry]);
  useEffect(() => { instant.current = false; }); // après les 2 effets ci-dessus : fin de l'action discrète
  useEffect(() => {
    const flush = () => Object.keys(pending.current).forEach(run);
    window.addEventListener("beforeunload", flush);
    window.addEventListener("pagehide", flush);
    return () => { window.removeEventListener("beforeunload", flush); window.removeEventListener("pagehide", flush); };
  }, []);
  // Actions discrètes : enveloppe qui force l'écriture immédiate.
  const discrete = (fn) => (...a) => { instant.current = true; try { return fn(...a); } finally { setTimeout(() => { instant.current = false; }, 100); } };
  const discreteAlign = discrete(() => setTiles((ts) => alignTiles(ts)));
  useEffect(() => { const h = () => discreteAlign(); window.addEventListener("align-tiles", h); return () => window.removeEventListener("align-tiles", h); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Plein écran : les tuiles s'étirent pour que les marges avec les quatre bords restent celles du dashboard normal (marge haut =
  // plus petit y, marge gauche = plus petit x ; bas et droite = les mêmes) et que les écarts entre tuiles ne changent pas.
  // Par axe : les intervalles couverts par les tuiles (union des projections) sont multipliés par un même facteur f, les vides
  // (écarts) gardent leur taille ; une coordonnée c devient margin + (c − margin) + (f − 1)·couvert_avant(c). Les mini-tuiles
  // (lanceur, météo) suivent les mêmes règles. Positions/tailles d'avant mémorisées et rendues à la sortie du plein écran
  // (sauf tuile modifiée entre-temps).
  useEffect(() => {
    const d = window.dashboard?.fullscreen;
    if (!d) return;
    let on = false, timer = null;
    const before = new Map(), applied = new Map(); // id -> {x, y, w, h}
    const box = (t) => ({ x: t.x, y: t.y, w: t.w, h: t.h });
    const same = (a, t) => a && a.x === t.x && a.y === t.y && a.w === t.w && a.h === t.h;
    // P/S = position/taille sur l'axe étiré, Q/R = position/taille de l'autre axe ; avail = taille de la fenêtre sur l'axe
    const fit = (ts, P, S, Q, R, avail) => {
      const margin = Math.max(0, Math.min(...ts.map((t) => t[P])));
      const end = Math.max(...ts.map((t) => t[P] + t[S]));
      const fixed = []; // écarts à garder tels quels : entre deux tuiles voisines (rien entre elles) et zones sans aucune tuile
      for (const a of ts) for (const b of ts) {
        const gs = a[P] + a[S], ge = b[P];
        if (ge <= gs) continue;
        const q0 = Math.max(a[Q], b[Q]), q1 = Math.min(a[Q] + a[R], b[Q] + b[R]);
        if (q1 <= q0) continue;
        if (ts.some((c) => c !== a && c !== b && c[Q] < q1 && c[Q] + c[R] > q0 && c[P] < ge && c[P] + c[S] > gs)) continue;
        fixed.push([gs, ge]);
      }
      const cover = ts.map((t) => [t[P], t[P] + t[S]]).sort((x, y) => x[0] - y[0]);
      let cur = margin;
      for (const [a, b] of cover) { if (a > cur) fixed.push([cur, a]); cur = Math.max(cur, b); }
      fixed.sort((x, y) => x[0] - y[0]);
      const merged = [];
      for (const [a, b] of fixed) { const l = merged[merged.length - 1]; if (l && a <= l[1]) l[1] = Math.max(l[1], b); else merged.push([a, b]); }
      const fixedLen = merged.reduce((n, [a, b]) => n + b - a, 0);
      const scalable = end - margin - fixedLen;
      if (scalable <= 0) return ts;
      const f = Math.max(0.4, (avail - 2 * margin - fixedLen) / scalable);
      const fixedBefore = (c) => merged.reduce((n, [a, b]) => n + Math.max(0, Math.min(c, b) - a), 0);
      const map = (c) => margin + (c - margin) + (f - 1) * (c - margin - fixedBefore(c));
      return ts.map((t) => { // toutes les tuiles (mini comprises) : mêmes règles, on ne recale aucun bord irrégulier (rôle du menu Alignement)
        const p = Math.round(map(t[P])), e = Math.round(map(t[P] + t[S]));
        return { ...t, [P]: p, [S]: Math.max(1, e - p) };
      });
    };
    const anchor = () => setTiles((ts) => {
      if (!ts || !ts.length) return ts;
      if (!on) { // sortie : on rend l'état d'avant aux tuiles qu'on avait modifiées
        const out = ts.map((t) => (same(applied.get(t.id), t) && before.get(t.id) ? { ...t, ...before.get(t.id) } : t));
        applied.clear(); before.clear();
        return out;
      }
      const base = ts.map((t) => { // repart de l'état d'avant (redimensionnement) sauf tuile modifiée par l'utilisateur
        if (same(applied.get(t.id), t) && before.get(t.id)) return { ...t, ...before.get(t.id) };
        before.set(t.id, box(t));
        return t;
      });
      const out = fit(fit(base, "y", "h", "x", "w", window.innerHeight), "x", "w", "y", "h", window.innerWidth);
      applied.clear();
      out.forEach((t) => { if (!same(before.get(t.id), t)) applied.set(t.id, box(t)); });
      return out;
    });
    const later = () => { clearTimeout(timer); timer = setTimeout(anchor, 350); }; // la fenêtre finit de se redimensionner
    const off = d.onChange((v) => { on = v; later(); });
    const onResize = () => { if (on) later(); };
    window.addEventListener("resize", onResize);
    d.get().then((v) => { on = v; if (v) later(); }).catch(() => {});
    return () => { off(); window.removeEventListener("resize", onResize); clearTimeout(timer); };
  }, []);

  const top = (ts) => Math.max(0, ...ts.map((t) => t.z || 0)) + 1;
  const patch = useCallback((id, p) => setTiles((ts) => ts.map((t) => (t.id === id ? { ...t, ...p } : t))), []);
  const focus = (id) => setTiles((ts) => {
    const me = ts.find((t) => t.id === id);
    if (!me || ts.every((t) => t === me || (t.z || 0) < (me.z || 0))) return ts; // déjà strictement au-dessus de toutes (les égalités de z sont départagées par l'ordre DOM : on les lève)
    return ts.map((t) => (t === me ? { ...t, z: top(ts) } : t));
  });
  const close = discrete((id) => {
    if (id.startsWith("m-")) mcpCreds.reset(id).catch(() => {}); // une tuile MCP fermée n'a plus de jeton propre
    setTiles((ts) => ts.filter((t) => t.id !== id));
  });

  // Ouvre une tuile d'identifiant stable : si elle existe déjà, la remet au premier plan (pas de doublon).
  const openTile = discrete((id, base, from) =>
    setTiles((ts) => {
      const exists = ts.find((t) => t.id === id);
      if (exists) return ts.map((t) => (t === exists ? { ...t, z: top(ts) } : t));
      const n = ts.length;
      const pos = from ? { x: from.x + 40, y: from.y + 40 } : { x: 40 + 30 * (n % 8), y: 40 + 30 * (n % 8) };
      const nt = { id, w: 420, h: 360, z: top(ts), ...pos, ...(EPHEMERAL.has(base.type) ? {} : themeColors([...ts, ...otherScreensTiles()], base.type)), ...base };
      { // la tuile reste entièrement dans la fenêtre (rabattue vers la gauche / le haut si elle déborde)
        const W = window.innerWidth, H = window.innerHeight, m = 8;
        nt.w = Math.min(nt.w, W - 2 * m); nt.h = Math.min(nt.h, H - 2 * m);
        nt.x = Math.max(m, Math.min(nt.x, W - nt.w - m)); nt.y = Math.max(m, Math.min(nt.y, H - nt.h - m));
      }
      return [...ts, nt];
    }));

  const openDetail = (from, d) => {
    const { key, ...rest } = d;
    openTile(`d-${key}`, { w: 520, h: 420, ...rest }, from);
  };
  // Un même MCP peut avoir plusieurs tuiles, chacune avec son prompt : la 1re garde l'id `m-<nom>`, les autres sont « fresh ».
  const openMcp = (name, fresh = false) => {
    if (!fresh) return openTile(`m-${name}`, { type: "mcp", mcp: name, title: name });
    const n = tiles.filter((t) => t.mcp === name).length + 1;
    return openTile(`m-${name}-${Date.now().toString(36)}`, { type: "mcp", mcp: name, title: `${name} (${n})` });
  };
  const openUrl = (u) => openTile(`u-${u.id}`, { type: "url", url: u.url, title: u.title, w: 640, h: 480 });

  const addMcp = discrete((name) => { setRegistry((r) => ({ ...r, mcps: [...new Set([...r.mcps, name])] })); openMcp(name); });
  const removeMcp = discrete((name) => { setRegistry((r) => ({ ...r, mcps: r.mcps.filter((n) => n !== name) })); tiles.filter((t) => t.mcp === name).forEach((t) => mcpCreds.reset(t.id).catch(() => {})); setTiles((ts) => ts.filter((t) => t.mcp !== name)); });
  useEffect(() => { // tuile « Ajouter un MCP » : intégré -> ajouté au registre ; supprimé -> retiré
    const a = (e) => addMcp(e.detail), r = (e) => removeMcp(e.detail);
    window.addEventListener("mcp-added", a); window.addEventListener("mcp-removed", r);
    return () => { window.removeEventListener("mcp-added", a); window.removeEventListener("mcp-removed", r); };
  });
  const addUrl = discrete((href) => {
    const u = { id: `${Date.now()}`, url: href, title: new URL(href).hostname };
    setRegistry((r) => ({ ...r, urls: [...r.urls, u] }));
    openUrl(u);
  });
  const removeUrl = discrete((u) => { setRegistry((r) => ({ ...r, urls: r.urls.filter((x) => x.id !== u.id) })); close(`u-${u.id}`); });
  const snapshot = () => tiles.filter((t) => !EPHEMERAL.has(t.type));
  const saveSpace = discrete((raw) => {
    const name = String(raw || "").trim().slice(0, 40);
    if (name) setWs((w) => ({ current: name, spaces: { ...w.spaces, [name]: { tiles: snapshot(), saved: Date.now() } } }));
  });
  const switchSpace = discrete((name) => {
    const target = ws?.spaces[name];
    if (!target) return;
    setWs((w) => ({ current: name, spaces: { ...w.spaces, ...(w.current && w.spaces[w.current] ? { [w.current]: { ...w.spaces[w.current], tiles: snapshot() } } : {}) } }));
    setTiles(colorize(target.tiles));
  });
  const MAX_SCREENS = 4;
  // Chaque écran a son apparence (thème, ondulation, transparence, fond) ; theme.json / background.json = celle de l'écran actif.
  const look = () => ({ name: theme, waves, transp, bg });
  const applyLook = (l) => { if (!l) return; setTheme(l.name); setWaves(!!l.waves); setTransp(l.transp); setBg(l.bg); };
  const otherScreensTiles = () => Object.values(screens?.saved || {}).flat(); // couleurs de tuile héritées d'un écran à l'autre
  const switchScreen = discrete((n) => {
    if (!screens || !tiles || n === screens.active || n < 1 || n > screens.count) return;
    setScreens({ ...screens, active: n, saved: { ...screens.saved, [screens.active]: snapshot() }, looks: { ...screens.looks, [screens.active]: look() } });
    applyLook(screens.looks?.[n]);
    setTiles(colorize(screens.saved[n] || [], snapshot()));
    setWs((w) => (w && w.current ? { ...w, current: "" } : w)); // un espace de travail suit UN écran : on le détache
  });
  const addScreen = discrete(() => {
    if (!screens || !tiles || screens.count >= MAX_SCREENS) return;
    const n = screens.count + 1;
    setScreens({ count: n, active: n, saved: { ...screens.saved, [screens.active]: snapshot(), [n]: [] }, looks: { ...screens.looks, [screens.active]: look(), [n]: look() } }); // le nouvel écran part de l'apparence courante
    setTiles([]);
    setWs((w) => (w && w.current ? { ...w, current: "" } : w));
  });
  const removeScreen = discrete(() => {
    if (!screens || !tiles || screens.count <= 1) return;
    const n = screens.count, onIt = screens.active === n, c = (onIt ? snapshot() : screens.saved[n] || []).length;
    if (c && !window.confirm(t("Supprimer l'écran {n} et ses {c} tuiles ?", { n, c }))) return;
    const saved = { ...screens.saved }, looks = { ...screens.looks }; delete saved[n]; delete looks[n];
    setScreens({ count: n - 1, active: onIt ? n - 1 : screens.active, saved, looks });
    if (onIt) { applyLook(looks[n - 1]); setTiles(colorize(saved[n - 1] || [], Object.values(saved).flat())); setWs((w) => (w && w.current ? { ...w, current: "" } : w)); }
  });
  const switchRef = useRef(null);
  switchRef.current = switchScreen;
  useEffect(() => { // F1..F4 : écran 1..4 (sans effet si l'écran n'existe pas)
    const onF = (e) => {
      const m = /^F([1-4])$/.exec(e.key);
      if (!m || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey) return;
      e.preventDefault(); switchRef.current(Number(m[1]));
    };
    window.addEventListener("keydown", onF);
    return () => window.removeEventListener("keydown", onF);
  }, []);
  const deleteSpace = discrete((name) => setWs((w) => { const spaces = { ...w.spaces }; delete spaces[name]; return { current: w.current === name ? "" : w.current, spaces }; }));
  const openKnowledge = () => openTile("knowledge", { type: "knowledge", title: "Bases de connaissances", w: 460, h: 520 });
  const openHealth = () => openTile("health", { type: "health", title: "Santé", w: 400, h: 440 });
  const openSystem = () => openTile("sys", { type: "system", title: "Système", interval: 5, w: 460, h: 520 });
  const openLlmActivity = () => openTile("llmact", { type: "llmactivity", title: "Activité LLM", w: 480, h: 520 });
  const openCalendar = () => openTile("cal", { type: "calendar", title: "Agenda Outlook", cal: { period: "day" }, w: 440, h: 520 });
  const openTerminal = () => openTile(`term-${Date.now().toString(36)}`, { type: "terminal", title: window.dashboard?.platform === "win32" ? "PowerShell" : "Terminal", w: 640, h: 400 });
  const openVault = () => openTile("vault", { type: "vault", title: "Coffre de secrets", w: 480, h: 520 });
  const openNote = () => openTile(`note-${Date.now().toString(36)}`, { type: "note", title: "Note", text: "", w: 260, h: 240, bg: "#fff3a3", color: "#3a3320" });
  const openLauncher = () => openTile(`launch-${Date.now().toString(36)}`, { type: "launcher", title: "Lanceur", launcher: null, w: 280, h: 400 });
  const openWeather = () => openTile(`wx-${Date.now().toString(36)}`, { type: "weather", title: "Météo", weather: null, w: 280, h: 380 });
  const openClock = () => openTile(`clk-${Date.now().toString(36)}`, { type: "clock", title: "Horloge", clock: null, w: 280, h: 400 });
  const openCalc = () => openTile(`calc-${Date.now().toString(36)}`, { type: "calc", title: "Calculatrice", w: 280, h: 400 });
  const openMail = () => openTile(`mail-${Date.now().toString(36)}`, { type: "mail", title: "Client mail", w: 760, h: 520 });
  const openMcpAdd = () => openTile("mcpadd", { type: "mcpadd", title: "Ajouter un MCP", w: 560, h: 680 });
  const openSkillGen = () => openTile("skillgen", { type: "skillgen", title: "Générateur de skill", w: 560, h: 640 });
  const removeSkill = discrete((name) => close(`s-${name}`)); // « − » : retire la tuile du dashboard (le skill reste disponible dans le menu)
  const addSkill = (skill) => openTile(`s-${skill}`, { type: "skill", skill, title: skill });

  // Échap ferme la tuile de détail la plus au-dessus : retour au dashboard.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o); return; }
      if (e.key !== "Escape") return;
      setTiles((ts) => {
        const ds = (ts || []).filter((t) => EPHEMERAL.has(t.type));
        if (!ds.length) return ts;
        const last = ds.reduce((a, b) => ((b.z || 0) > (a.z || 0) ? b : a));
        return ts.filter((t) => t !== last);
      });
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const actions = { system: openSystem, llmActivity: openLlmActivity, health: openHealth, knowledge: openKnowledge, calendar: openCalendar, mail: openMail, terminal: openTerminal, weather: openWeather, clock: openClock, launcher: openLauncher,
          note: openNote, calc: openCalc, vault: openVault, skillGen: openSkillGen, mcpAdd: openMcpAdd, mcp: openMcp, newMcpTile: (n) => openMcp(n, true), addMcp, removeMcp, addUrl, removeUrl, openUrl,
          addSkill, removeSkill, info: () => setInfoPanel(true), saveSpace, switchSpace, deleteSpace };

  if (!tiles || !registry) return null;
  return (
    <>
      <UnlockGate />
      {/* filtre de réfraction SVG du verre */}
      <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
        <filter id="liquid" x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3" result="soft" />
          <feDisplacementMap in="SourceGraphic" in2="soft" scale="26" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {waves && !eco && <WaveBackground theme={theme} />}
      <main className="canvas">
        {tiles.map((t) => (
          <Tile key={t.id} tile={t} look={`${theme}${eco}${transp.on}${transp.level}`} onChange={(p) => patch(t.id, p)} onFocus={() => focus(t.id)}
            onOpenDetail={(d) => openDetail(t, d)} onClose={() => close(t.id)} />
        ))}
      </main>
      {searchOpen && <SearchPalette tiles={tiles} registry={registry} actions={actions} onFocusTile={focus} onClose={() => setSearchOpen(false)}
        onOpenSecret={(e) => openDetail(undefined, { key: `secret:${e.id}`, type: "secret", secretId: e.id, title: e.name })} />}
      <Suspense fallback={null}>
        {llmPanel && <LlmPanel onClose={() => setLlmPanel(false)} />}
        {demo && <DemoTour fusion={fusion}
          onClose={(never) => { setDemo(false); try { localStorage.setItem("dashboard-demo", never ? "off" : "on"); } catch { /* sans stockage */ } window.dispatchEvent(new Event("demo-changed")); }} />}
        {infoPanel && <InfoPanel onClose={() => setInfoPanel(false)} />}
      </Suspense>
      {bgPanel && <BackgroundPanel theme={theme} bg={bg} onChange={(p) => setBg((b) => ({ ...b, ...p }))} onClose={() => setBgPanel(false)} />}
      <Sidebar fusion={fusion} display={{ theme, setTheme, waves, setWaves, eco, setEco, fusion, setFusion, transp, setTransp }} registry={registry} openIds={new Set(tiles.map((t) => t.id))} openTypes={new Set(tiles.map((t) => t.type))}
        openMcps={new Set(tiles.filter((t) => t.type === "mcp").map((t) => t.mcp))} workspaces={ws} screens={screens} screenActions={{ switchScreen, addScreen, removeScreen, max: MAX_SCREENS }}
        actions={actions} />
    </>
  );
}

```

<!-- FILE: frontend/src/BackgroundPanel.jsx sha256=a570d16f4f48d9fd1e8fe00ce5216be53baf187c29081ce316c4839aa1a26677 -->
```jsx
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

```

<!-- FILE: frontend/src/CalcTile.jsx sha256=43db9c16337013f830560c9976c2c2f9e276c043023b1de185b502fb688c396b -->
```jsx
import { useRef, useState } from "react";
import { useT } from "./i18n.jsx";

// Calculatrice : machine à états (aucun eval). Clavier : chiffres, + - * /, Entrée/=, Échap/C, Retour arrière, virgule/point.
const OPS = { "+": (a, b) => a + b, "−": (a, b) => a - b, "×": (a, b) => a * b, "÷": (a, b) => a / b };
const KEYMAP = { "-": "−", "*": "×", "/": "÷", ",": ".", Enter: "=", Escape: "C", Backspace: "⌫" };
const ERR = "Erreur"; // valeur interne (état), jamais affichée telle quelle
const fmt = (n) => (Number.isFinite(n) ? String(parseFloat(n.toPrecision(12))) : ERR);

export default function CalcTile() {
  const t = useT();
  const [s, setS] = useState({ cur: "0", acc: null, op: null, fresh: true });
  const ref = useRef(null);

  const press = (k) => setS((p) => {
    const val = parseFloat(p.cur);
    if (p.cur === "Erreur" && k !== "C") return p;
    if (/^\d$/.test(k)) return { ...p, cur: p.fresh || p.cur === "0" ? k : p.cur + k, fresh: false };
    if (k === ".") return p.fresh ? { ...p, cur: "0.", fresh: false } : p.cur.includes(".") ? p : { ...p, cur: p.cur + "." };
    if (k === "C") return { cur: "0", acc: null, op: null, fresh: true };
    if (k === "⌫") return p.fresh ? p : { ...p, cur: p.cur.length > 1 ? p.cur.slice(0, -1) : "0" };
    if (k === "±") return { ...p, cur: p.cur === "0" ? p.cur : p.cur.startsWith("-") ? p.cur.slice(1) : "-" + p.cur };
    if (k === "%") return { ...p, cur: fmt(p.acc !== null && p.op ? (p.acc * val) / 100 : val / 100), fresh: true };
    const done = p.op && !p.fresh ? fmt(OPS[p.op](p.acc, val)) : p.fresh && p.op ? fmt(p.acc) : p.cur;
    if (k === "=") return { cur: done, acc: null, op: null, fresh: true };
    return { cur: done, acc: parseFloat(done), op: k, fresh: true }; // opérateur
  });

  const keys = ["C", "±", "%", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "⌫", "="];
  return (
    <div className="calc" ref={ref} tabIndex={0} onPointerDown={() => ref.current?.focus()}
      onKeyDown={(e) => {
        const k = KEYMAP[e.key] || e.key;
        if (/^\d$/.test(k) || [".", "+", "×", "÷", "−", "=", "C", "⌫", "%"].includes(k)) { e.preventDefault(); press(k); }
      }}>
      <div className="calc-screen" title={s.op ? `${fmt(s.acc)} ${s.op}` : ""}>
        {s.op && <small>{fmt(s.acc)} {s.op}</small>}
        <span>{s.cur === ERR ? t("Erreur") : s.cur}</span>
      </div>
      <div className="calc-keys">
        {keys.map((k) => (
          <button key={k} className={`ck ${/[÷×−+=]/.test(k) ? "op" : ""} ${k === "0" ? "zero" : ""}`} onClick={() => press(k)}>{k}</button>
        ))}
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/CalendarTile.jsx sha256=9c99475a1dab199682ffe56bf7023d81bb084d24bf6cf36f84324cbe7154a2cf -->
```jsx
import { useEffect, useMemo, useState } from "react";
import { asleep } from "./sleep.js";
import { useRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { createPortal } from "react-dom";
import { secureGet } from "./api.js";
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { useT, useI18n } from "./i18n.jsx";
import { notify } from "./notify.js";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const hhmm = (s, locale) => new Date(s).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
const dayLabel = (d, opts, locale) => d.toLocaleDateString(locale, opts);

const mod = (s) => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes(); };

// Place les rendez-vous d'un jour côte à côte quand ils se chevauchent : renvoie [{e, col, cols}].
function layoutDay(events) {
  const evs = events.filter((e) => !e.all_day).map((e) => ({ e, s: mod(e.start), t: Math.max(mod(e.end), mod(e.start) + 15) })).sort((a, b) => a.s - b.s || b.t - a.t);
  const out = [];
  let cluster = [], clusterEnd = -1;
  const flush = () => { const cols = Math.max(1, ...cluster.map((x) => x.col + 1)); cluster.forEach((x) => out.push({ ...x, cols })); cluster = []; };
  for (const x of evs) {
    if (cluster.length && x.s >= clusterEnd) { flush(); clusterEnd = -1; }
    const used = new Set(cluster.filter((c) => c.t > x.s).map((c) => c.col));
    let col = 0; while (used.has(col)) col++;
    cluster.push({ ...x, col });
    clusterEnd = Math.max(clusterEnd, x.t);
  }
  flush();
  return out;
}

// Tuile agenda : rendez-vous du jour ou de la semaine d'Outlook, lus directement via le MCP (aucun LLM).
// Réglages enregistrés dans la tuile : `period` (day | week) et `refresh` (minutes entre deux actualisations, 0 = manuel).
export default function CalendarTile({ onProblem, settings, onSettings, onOpenDetail }) {
  const t = useT();
  const locked = useLockedMcps();
  const { locale } = useI18n();
  const period = settings?.period || "day";
  const dflt = useRefreshDefault();
  const refresh = settings?.refresh ?? dflt;
  const [anchor, setAnchor] = useState(() => new Date()); // jour affiché (navigation ◀ ▶)
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const pulse = useRefreshPulse();
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [ranAt, setRanAt] = useState(0);
  const [tip, setTip] = useState(null); // info-bulle au survol d'un rendez-vous de la grille
  const view = settings?.views?.[period] || (period === "week" ? "grid" : "list"); // grille horaire ou liste, au choix, pour le jour comme pour la semaine
  const grid = view === "grid";

  const start = period === "week" ? iso(monday(anchor)) : iso(anchor);
  const load = async (force = false) => {
    setLoading(true); setError("");
    try {
      const d = await secureGet(`/api/outlook/calendar?period=${period}&start=${start}${force ? "&force=1" : ""}`);
      setData(d);
      if (!d?.cached) pulse();
    } catch (e) { onProblem?.(); setError(e.message); }
    setRanAt(Date.now()); setLoading(false);
  };
  // Notification 10 min avant chaque rendez-vous (immédiate si on est déjà dans la fenêtre)
  useEffect(() => {
    const timers = [];
    for (const e of data?.events || []) {
      if (e.all_day || e.cancelled) continue;
      const st = new Date(e.start).getTime(), at = st - 10 * 60000, nowMs = Date.now();
      if (st <= nowMs) continue;
      const fire = () => notify("rdv", e.id + e.start, t("Rendez-vous dans {n} min", { n: Math.max(1, Math.round((st - Date.now()) / 60000)) }), `${e.subject} – ${hhmm(e.start, locale)}`);
      if (at <= nowMs) fire(); else if (at - nowMs < 2147000000) timers.push(setTimeout(fire, at - nowMs));
    }
    return () => timers.forEach(clearTimeout);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [period, start]); // eslint-disable-line react-hooks/exhaustive-deps

  // Actualisation espacée de `refresh` minutes après la dernière lecture (pas de boucle serrée : ménage Exchange).
  useEffect(() => {
    if (!refresh || !ranAt) return;
    const id = setTimeout(() => load(), Math.max(5000, ranAt + refresh * 60000 - Date.now()));
    return () => clearTimeout(id);
  }, [ranAt, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, 30000); return () => clearInterval(id); }, []);

  const step = period === "week" ? 7 : 1;
  const title = period === "week"
    ? `${dayLabel(monday(anchor), { day: "numeric", month: "short" }, locale)} – ${dayLabel(addDays(monday(anchor), 6), { day: "numeric", month: "short", year: "numeric" }, locale)}`
    : dayLabel(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, locale);

  // Rendez-vous groupés par jour (un événement sur plusieurs jours apparaît à son jour de début).
  const days = useMemo(() => {
    const first = period === "week" ? monday(anchor) : anchor;
    const n = period === "week" ? 7 : 1;
    const groups = Array.from({ length: n }, (_, i) => ({ date: addDays(first, i), events: [] }));
    for (const e of data?.events || []) {
      const k = e.start.slice(0, 10);
      (groups.find((g) => iso(g.date) === k) || groups[0]).events.push(e);
    }
    return groups;
  }, [data, anchor, period]);

  const isToday = (d) => iso(d) === iso(new Date());
  const live = (e) => !e.all_day && !e.cancelled && new Date(e.start) <= now && now < new Date(e.end);
  const open = (e) => onOpenDetail?.({
    key: `cal:${e.id}`, type: "tool", title: e.subject,
    data: { [t("sujet")]: e.subject, [t("début")]: new Date(e.start).toLocaleString(locale), [t("fin")]: new Date(e.end).toLocaleString(locale),
      [t("lieu")]: e.location, [t("organisateur")]: e.organizer ? `${e.organizer.name} <${e.organizer.email}>` : "", [t("participants")]: String(e.attendees),
      [t("statut")]: e.status, [t("annulé")]: e.cancelled ? t("oui") : t("non"), [t("récurrent")]: e.recurring ? t("oui") : t("non"), [t("catégories")]: e.categories.join(", ") },
  });
  const mins = Math.max(0, Math.round((ranAt + refresh * 60000 - now) / 60000));

  return (
    <div className={`cal ${grid ? "cal-fit" : ""}`}>
      <div className="cal-bar">
        <div className="cal-nav">
          <button onClick={() => setAnchor(addDays(anchor, -step))} title={t("Précédent")}>◀</button>
          <button onClick={() => setAnchor(new Date())} title={t("Revenir à aujourd'hui")}>{t("Aujourd'hui")}</button>
          <button onClick={() => setAnchor(addDays(anchor, step))} title={t("Suivant")}>▶</button>
        </div>
        <div className="cal-seg">
          {[["day", t("Jour")], ["week", t("Semaine")]].map(([p, label]) => (
            <button key={p} className={period === p ? "on" : ""} onClick={() => onSettings({ ...settings, period: p, refresh })}>{label}</button>
          ))}
        </div>
        <div className="cal-seg" title={period === "week" ? t("Affichage de la semaine") : t("Affichage du jour")}>
          {[["grid", t("Grille")], ["list", t("Liste")]].map(([v, label]) => (
            <button key={v} className={view === v ? "on" : ""} onClick={() => onSettings({ ...settings, period, refresh, views: { ...settings?.views, [period]: v } })}>{label}</button>
          ))}
        </div>
      </div>
      <div className="cal-title">{title}</div>
      <div className="cal-tempo muted">
        <label title={t("Délai entre deux lectures de l'agenda (0 = manuel)")}>{t("Actualiser toutes les")}
          <input type="number" min="0" max="1440" value={refresh} onChange={(e) => onSettings({ ...settings, period, refresh: Math.max(0, Math.min(1440, Number(e.target.value) || 0)) })} /> {t("min")}
        </label>
        <button onClick={() => load(true)} disabled={loading} title={t("Actualiser maintenant")}><span className={loading ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        {ranAt > 0 && <span>{data?.cached ? t("en cache") + " · " : ""}{refresh ? t("prochaine dans {mins} min", { mins }) : t("manuel")}</span>}
      </div>
      {error && locked.length > 0 && /introuvable|indisponible|inactif|401|403/i.test(error) && <LockedNotice />}
      {error && <p className="err">{t("Erreur : {error}", { error })}</p>}
      {!data && !error && <p>{t("Chargement de l'agenda…")}</p>}
      {data && grid && <WeekGrid locale={locale} days={days} now={now} isToday={isToday} live={live} open={open} setTip={setTip} />}
      {tip && createPortal(<Tip tip={tip} locale={locale} />, document.body)}
      {data && !grid && days.map((g) => (
        <section key={iso(g.date)} className={`cal-day ${isToday(g.date) ? "today" : ""}`}>
          {period === "week" && <h4>{dayLabel(g.date, { weekday: "long", day: "numeric", month: "long" }, locale)}{isToday(g.date) ? " · " + t("aujourd'hui") : ""}</h4>}
          {g.events.length === 0 && <p className="muted cal-empty">{t("Aucun rendez-vous")}</p>}
          <div className="cols">{g.events.map((e) => (
            <article key={e.id + e.start} className={`item clickable low cal-ev ${e.cancelled ? "cancelled" : ""} ${live(e) ? "live" : ""}`} title={t("Cliquer pour voir le détail")} onClick={() => open(e)}>
              <span className="cal-time">{e.all_day ? t("Journée") : `${hhmm(e.start, locale)}–${hhmm(e.end, locale)}`}</span>
              <span className="cal-subj"><strong>{e.subject}</strong>{e.location && <small>{e.location.startsWith("http") ? t("Visioconférence") : e.location}</small>}</span>
            </article>
          ))}</div>
        </section>
      ))}
    </div>
  );
}

const fmt = (s, locale) => new Date(s).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Info-bulle (portail dans <body> : une tuile survolée est transformée, ce qui décalerait un `position: fixed` interne).
function Tip({ tip, locale }) {
  const t = useT();
  const { e, x, y } = tip;
  const W = 300, left = Math.min(Math.max(8, x + 14), window.innerWidth - W - 8), top = Math.min(Math.max(8, y + 14), window.innerHeight - 190);
  return (
    <div className="cal-tip" style={{ left, top, width: W }}>
      <strong>{e.subject}</strong>
      <div>{e.all_day ? t("Journée entière") : `${fmt(e.start, locale)} → ${hhmm(e.end, locale)}`}</div>
      {e.location && <div>📍 {e.location.startsWith("http") ? t("Visioconférence") : e.location}</div>}
      {e.organizer && <div>👤 {e.organizer.name || e.organizer.email}</div>}
      {e.attendees ? <div>👥 {t("{n} participant(s)", { n: Array.isArray(e.attendees) ? e.attendees.length : e.attendees })}</div> : null}
      {(e.cancelled || e.recurring || e.status) && <div className="muted">{[e.cancelled && t("annulé"), e.recurring && t("récurrent"), e.status].filter(Boolean).join(" · ")}</div>}
      {e.categories?.length > 0 && <div className="muted">{e.categories.join(", ")}</div>}
      <div className="muted">{t("Clic : détail complet")}</div>
    </div>
  );
}

// Semaine en grille : colonnes = jours (lundi → vendredi, + week-end s'il y a des rendez-vous), lignes = heures ; une case par rendez-vous.
function WeekGrid({ days, now, isToday, live, open, setTip, locale }) {
  const t = useT();
  const shown = days.filter((g, i) => i < 5 || g.events.length);
  const timed = shown.flatMap((g) => g.events).filter((e) => !e.all_day);
  const from = Math.max(0, Math.min(8, ...timed.map((e) => Math.floor(mod(e.start) / 60))));
  const to = Math.min(24, Math.max(19, ...timed.map((e) => Math.ceil(Math.max(mod(e.end), mod(e.start) + 15) / 60))));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const allDay = shown.some((g) => g.events.some((e) => e.all_day));
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const track = { gridTemplateColumns: `2.6em repeat(${shown.length}, minmax(3.4em, 1fr))` };
  return (
    <div className="wk">
      <div className="wk-in">
        <div className="wk-head" style={track}>
          <span />
          {shown.map((g) => (
            <span key={iso(g.date)} className={isToday(g.date) ? "today" : ""}>
              {dayLabel(g.date, { weekday: "short" }, locale)}<small>{g.date.getDate()}</small>
            </span>
          ))}
        </div>
        {allDay && (
          <div className="wk-allday" style={track}>
            <span className="wk-h">{t("Jour")}</span>
            {shown.map((g) => (
              <div key={iso(g.date)}>
                {g.events.filter((e) => e.all_day).map((e) => (
                  <button key={e.id} className={`wk-ev ${e.cancelled ? "cancelled" : ""}`} onClick={() => open(e)}
                    onMouseMove={(ev) => setTip({ e, x: ev.clientX, y: ev.clientY })} onMouseLeave={() => setTip(null)}>{e.subject}</button>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="wk-body" style={{ ...track, minHeight: `${hours.length * 2.2}em` }}>
          <div className="wk-hours">
            {hours.map((h) => <span key={h} style={{ flex: 1 }}>{t("{h}h", { h: String(h).padStart(2, "0") })}</span>)}
          </div>
          {shown.map((g) => (
            <div key={iso(g.date)} className={`wk-col ${isToday(g.date) ? "today" : ""}`}
              style={{ backgroundSize: `100% ${100 / hours.length}%` }}>
              {isToday(g.date) && nowMin >= from * 60 && nowMin <= to * 60 && <i className="wk-now" style={{ top: `${((nowMin - from * 60) / (hours.length * 60)) * 100}%` }} />}
              {layoutDay(g.events).map(({ e, s, t, col, cols }) => (
                <button key={e.id + e.start} className={`wk-ev ${e.cancelled ? "cancelled" : ""} ${live(e) ? "live" : ""}`}
                  style={{ top: `${((s - from * 60) / (hours.length * 60)) * 100}%`, height: `${Math.max(((t - s) / (hours.length * 60)) * 100, 0.4)}%`, minHeight: "1.3em", left: `calc(${(col / cols) * 100}% + 1px)`, width: `calc(${100 / cols}% - 2px)` }}
                  onClick={() => open(e)} onMouseMove={(ev) => setTip({ e, x: ev.clientX, y: ev.clientY })} onMouseLeave={() => setTip(null)}>
                  <b>{e.subject}</b>
                  <small>{hhmm(e.start, locale)}–{hhmm(e.end, locale)}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/ClockTile.jsx sha256=6d3d77fc629dcea8c7869249046768099b4d3830eb7169940bfbf0e888fcc6dc -->
```jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { asleep } from "./sleep.js";
import { weatherApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import { Landmark } from "./landmarks.jsx";

// Tuile horloge : l'heure d'une ville au choix (fuseau IANA donné par la recherche Open-Meteo), en numérique ou sur cadran.
// Réglage dans la tuile (⚙) ; l'heure vient de l'horloge de la machine, convertie dans le fuseau de la ville (aucun appel réseau en marche).
const validTz = (tz) => { try { new Intl.DateTimeFormat("fr", { timeZone: tz }); return true; } catch { return false; } };

function useNow(ms) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(new Date()); }, ms); return () => clearInterval(id); }, [ms]);
  return now;
}

// h, m, s, date et décalage dans le fuseau demandé
function zoned(now, tz, locale, h12) {
  const tzOk = tz && validTz(tz) ? tz : undefined;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tzOk, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" })
    .formatToParts(now).filter((x) => x.type !== "literal").map((x) => [x.type, +x.value]));
  const date = new Intl.DateTimeFormat(locale, { timeZone: tzOk, weekday: "long", day: "numeric", month: "long" }).format(now);
  const pad = (n) => String(n).padStart(2, "0");
  const hh = h12 ? (p.hour % 12 || 12) : pad(p.hour);
  return { h: p.hour, m: p.minute, s: p.second, hh, mm: pad(p.minute), ss: pad(p.second), ampm: h12 ? (p.hour < 12 ? "AM" : "PM") : "", date };
}

export default function ClockTile({ clock, onClock, onEditing }) {
  const { t, locale } = useI18n();
  const city = clock?.city;
  const mode = clock?.mode || "digital";
  const [editing, setEditingRaw] = useState(!city);
  const setEditing = (v) => { setEditingRaw(v); onEditing?.(v); };
  useEffect(() => { onEditing?.(!city); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useNow(1000);
  const z = useMemo(() => (city ? zoned(now, city.tz, locale, !!clock?.h12) : null), [now, city, locale, clock?.h12]);

  if (editing) return <ClockForm initial={clock} onCancel={city ? () => setEditing(false) : null} onSave={(c) => { onClock(c, { resize: !city }); setEditing(false); }} />;

  return (
    <div className="clk" title={`${city.name} · ${city.tz || t("heure locale")}`}>
      {mode === "analog" ? <Dial z={z} /> : (
        <div className="clk-digital">
          <div className="clk-time">{z.hh}:{z.mm}<small>:{z.ss}</small>{z.ampm && <em>{z.ampm}</em>}</div>
        </div>
      )}
      <div className="clk-city"><Landmark city={city} className="clk-lm" />{city.name}</div>
      <div className="clk-date">{z.date}</div>
      <div className="clk-tools" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <button title={t("Cadran / numérique")} onClick={() => onClock({ ...clock, mode: mode === "analog" ? "digital" : "analog" })}>{mode === "analog" ? "12:34" : "🕐"}</button>
        <button title={t("Choisir la ville et l'affichage")} onClick={() => setEditing(true)}>⚙</button>
      </div>
    </div>
  );
}

function Dial({ z }) {
  const sec = z.s, min = z.m + sec / 60, hr = (z.h % 12) + min / 60;
  const hand = (deg, len, w, cls) => <line className={cls} x1="50" y1="50" x2="50" y2={50 - len} strokeWidth={w} strokeLinecap="round" transform={`rotate(${deg} 50 50)`} />;
  return (
    <svg className="clk-dial" viewBox="0 0 100 100" role="img">
      <circle className="clk-face" cx="50" cy="50" r="47" />
      {Array.from({ length: 60 }, (_, i) => {
        const big = i % 5 === 0;
        return <line key={i} className={big ? "clk-tick big" : "clk-tick"} x1="50" y1={big ? 6 : 5.5} x2="50" y2={big ? 12 : 8} transform={`rotate(${i * 6} 50 50)`} />;
      })}
      {[12, 3, 6, 9].map((n) => { const a = (n * 30 - 90) * Math.PI / 180; return <text key={n} className="clk-num" x={50 + 32 * Math.cos(a)} y={50 + 32 * Math.sin(a)} textAnchor="middle" dominantBaseline="central">{n}</text>; })}
      {hand(hr * 30, 24, 3.2, "clk-h")}
      {hand(min * 6, 36, 2.2, "clk-m")}
      {hand(sec * 6, 40, 0.9, "clk-s")}
      <circle className="clk-pin" cx="50" cy="50" r="2.4" />
    </svg>
  );
}

function ClockForm({ initial, onSave, onCancel }) {
  const { t } = useI18n();
  const [q, setQ] = useState(initial?.city?.name || "");
  const [results, setResults] = useState([]);
  const [city, setCity] = useState(initial?.city || null);
  const [mode, setMode] = useState(initial?.mode || "digital");
  const [h12, setH12] = useState(!!initial?.h12);
  const [state, setState] = useState({ kind: "", text: "" });
  const seq = useRef(0);

  useEffect(() => { // recherche différée : une requête par pause de frappe
    if (q.trim().length < 2 || q.trim() === city?.name) { setResults([]); return; }
    const n = ++seq.current;
    const id = setTimeout(async () => {
      setState({ kind: "", text: t("Recherche…") });
      try {
        const r = await weatherApi.search(q);
        if (n !== seq.current) return;
        setResults(r); setState({ kind: r.length ? "" : "err", text: r.length ? "" : t("Aucune ville trouvée") });
      } catch (e) { if (n === seq.current) setState({ kind: "err", text: e.message }); }
    }, 250);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (r) => { setCity({ name: r.name, country: r.country, country_code: r.country_code || "", region: r.region, tz: r.timezone || "" }); setQ(r.name); setResults([]); };
  return (
    <div className="wx-form" onPointerDown={(e) => e.stopPropagation()}>
      <input value={q} autoFocus placeholder={t("Ville (ex. Lyon, Montréal, Tokyo)")} onChange={(e) => { setQ(e.target.value); if (city && e.target.value !== city.name) setCity(null); }} />
      {state.text && <p className={state.kind === "err" ? "err" : "muted"}>{state.text}</p>}
      {results.length > 0 && (
        <ul className="wx-results">
          {results.map((r, i) => <li key={i}><button onClick={() => pick(r)}>{r.name}<small>{[r.region, r.country].filter(Boolean).join(", ")}{r.timezone ? ` · ${r.timezone}` : ""}</small></button></li>)}
        </ul>
      )}
      {city && <p className="wx-picked"><Landmark city={city} className="clk-lm-s" /> 📍 {[city.name, city.region, city.country].filter(Boolean).join(", ")}{city.tz ? ` · ${city.tz}` : ""}</p>}
      <div className="wx-units" role="radiogroup" aria-label={t("Affichage")}>
        {[["digital", t("Numérique")], ["analog", t("Cadran")]].map(([id, name]) => <button key={id} className={mode === id ? "on" : ""} onClick={() => setMode(id)}>{name}</button>)}
      </div>
      {mode === "digital" && (
        <div className="wx-units" role="radiogroup" aria-label={t("Format")}>
          {[[false, t("24 h")], [true, t("12 h (AM/PM)")]].map(([v, name]) => <button key={String(v)} className={h12 === v ? "on" : ""} onClick={() => setH12(v)}>{name}</button>)}
        </div>
      )}
      <div className="launch-row">
        <button className="launch-ok" disabled={!city} onClick={() => onSave({ city, mode, h12 })}>{t("Enregistrer")}</button>
        {onCancel && <button onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/DataChart.jsx sha256=124397e2f8e89bf8c2d272f9ea3615d7581e3a6dc924c9232bd0fb5d172650a8 -->
```jsx
import { useId, useMemo } from "react";
import { useI18n } from "./i18n.jsx";

// Tableau + graphique construits à partir du JSON d'une réponse MCP (items[].fields : objets plats « clé -> texte »).
// Rien n'est codé en dur par MCP : les colonnes, leurs types (nombre / date / texte) et les valeurs viennent des données.
// Le réglage (filtres, type de graphique, colonnes) est enregistré dans la tuile (`tile.chart`).

const OPS = ["=", "≠", "<", "≤", ">", "≥", "~"]; // "~" = contient
const PALETTE_N = [1, 2, 3, 4, 5, 6, 7, 8];
const NUM = /^-?\d+([.,]\d+)?$/;
const DATE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?(\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/;

// Aplatit une ligne JSON brute (profondeur 2) en champs « a.b » : objets {name|displayName|value|emailAddress} réduits à leur libellé,
// listes de scalaires jointes, nombres / booléens gardés tels quels (même logique que la Gateway, mais sur le JSON complet).
function flat(d, prefix = "", depth = 0, out = {}) {
  for (const [k, v] of Object.entries(d || {})) {
    const key = prefix + k;
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const label = v.name ?? v.displayName ?? v.value ?? v.emailAddress;
      if (label != null && typeof label !== "object") out[key] = String(label);
      else if (depth < 1) flat(v, key + ".", depth + 1, out);
    } else if (Array.isArray(v)) {
      if (v.length && v.every((x) => x === null || typeof x !== "object")) out[key] = v.join(", ");
    } else if (v !== null && v !== undefined && v !== "") out[key] = String(v);
  }
  return out;
}

const toNum = (v) => Number(String(v).replace(",", "."));
const toDate = (v) => Date.parse(String(v));

// Type d'une colonne déduit de ses valeurs non vides (80 % suffisent : une valeur isolée ne casse pas la colonne).
function typeOf(rows, col) {
  const vals = rows.map((r) => r[col]).filter((v) => v !== undefined && v !== "");
  if (!vals.length) return "text";
  const share = (re) => vals.filter((v) => re.test(String(v).trim())).length / vals.length;
  if (share(DATE) >= 0.8) return "date";
  if (share(NUM) >= 0.8) return "number";
  return "text";
}

const key = (type, v) => (type === "number" ? toNum(v) : type === "date" ? toDate(v) : String(v ?? "").toLowerCase());

function matches(row, f, types) {
  const raw = row[f.col];
  if (f.val === "" || f.val === undefined) return true;
  if (raw === undefined || raw === "") return false;
  if (f.op === "~") return String(raw).toLowerCase().includes(String(f.val).toLowerCase());
  const ty = types[f.col];
  const a = key(ty, raw), b = key(ty, f.val);
  if (typeof a === "number" && Number.isNaN(b)) return false;
  switch (f.op) {
    case "=": return a === b;
    case "≠": return a !== b;
    case "<": return a < b;
    case "≤": return a <= b;
    case ">": return a > b;
    case "≥": return a >= b;
    default: return true;
  }
}

// Regroupe par valeur de `x` ; la mesure est un comptage ou une somme / moyenne / min / max d'une colonne numérique.
function aggregate(rows, types, cfg) {
  const groups = new Map();
  for (const r of rows) {
    const g = r[cfg.x];
    if (g === undefined || g === "") continue;
    const label = types[cfg.x] === "date" ? String(g).slice(0, 10) : String(g);
    if (!groups.has(label)) groups.set(label, []);
    groups.get(label).push(r);
  }
  let out = [...groups].map(([label, rs]) => {
    let value = rs.length;
    if (cfg.y && cfg.y !== "#") {
      const nums = rs.map((r) => toNum(r[cfg.y])).filter((n) => !Number.isNaN(n));
      value = !nums.length ? 0 : cfg.agg === "avg" ? nums.reduce((s, n) => s + n, 0) / nums.length
        : cfg.agg === "min" ? Math.min(...nums) : cfg.agg === "max" ? Math.max(...nums) : nums.reduce((s, n) => s + n, 0);
    }
    return { label, value };
  });
  if (cfg.type === "line") out.sort((a, b) => (types[cfg.x] === "number" ? toNum(a.label) - toNum(b.label) : a.label.localeCompare(b.label)));
  else out.sort((a, b) => b.value - a.value);
  if (cfg.type !== "line" && out.length > 10) { // pas plus de 10 parts / barres : le reste est regroupé
    const rest = out.slice(9).reduce((s, d) => s + d.value, 0);
    out = [...out.slice(0, 9), { label: "…", value: rest }];
  }
  return out;
}

const fmt = (n, loc) => new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }).format(n);

const color = (i) => `var(--dc-${(i % 8) + 1})`; // palette fournie par le thème actif (style.css + theme-*.css)

// Courbe lissée (Catmull-Rom -> Bézier) passant par tous les points.
function smooth(pts) {
  if (pts.length < 3) return pts.map((p, i) => `${i ? "L" : "M"}${p[0]} ${p[1]}`).join("");
  let d = `M${pts[0][0]} ${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    d += `C${p1[0] + (p2[0] - p0[0]) / 6} ${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6} ${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]} ${p2[1]}`;
  }
  return d;
}

function Donut({ data, loc, caption }) {
  const total = data.reduce((s, d) => s + Math.max(0, d.value), 0) || 1;
  const R = 100, r = 62;
  let a0 = -Math.PI / 2;
  const pt = (rad, a) => `${(rad * Math.cos(a)).toFixed(2)} ${(rad * Math.sin(a)).toFixed(2)}`;
  return (
    <svg viewBox="-110 -110 220 220" className="dc-svg dc-donut" role="img">
      {data.map((d, i) => {
        const frac = Math.max(0, d.value) / total, a1 = a0 + Math.min(frac, 0.9999) * 2 * Math.PI, big = frac > 0.5 ? 1 : 0;
        const path = `M${pt(R, a0)}A${R} ${R} 0 ${big} 1 ${pt(R, a1)}L${pt(r, a1)}A${r} ${r} 0 ${big} 0 ${pt(r, a0)}Z`;
        a0 = a1;
        return <path key={i} className="dc-arc" d={path} style={{ fill: color(i), animationDelay: `${i * 60}ms` }}><title>{`${d.label} : ${fmt(d.value, loc)} (${Math.round(frac * 100)} %)`}</title></path>;
      })}
      <text className="dc-center" y="2" textAnchor="middle" fontSize="26" fontWeight="700">{fmt(total, loc)}</text>
      <text className="dc-center-sub" y="20" textAnchor="middle" fontSize="10">{caption}</text>
    </svg>
  );
}

function Axes({ data, kind, loc }) {
  const uid = useId().replace(/:/g, "");
  const W = 340, H = 200, L = 44, B = 34, T = 16, R = 12;
  const max = Math.max(...data.map((d) => d.value), 0), min = kind === "line" ? Math.min(...data.map((d) => d.value), 0) : Math.min(...data.map((d) => d.value), 0);
  const span = max - min || 1;
  const x = (i) => L + (kind === "line" ? (data.length === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (data.length - 1)) : ((i + 0.5) * (W - L - R)) / data.length);
  const y = (v) => T + (H - T - B) * (1 - (v - min) / span);
  const step = Math.ceil(data.length / 6);
  const pts = data.map((d, i) => [Number(x(i).toFixed(1)), Number(y(d.value).toFixed(1))]);
  const base = y(Math.max(min, 0));
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="dc-svg dc-axes" role="img">
      <defs>
        {PALETTE_N.map((n) => <linearGradient key={n} id={`${uid}g${n}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" style={{ stopColor: `var(--dc-${n})` }} stopOpacity=".95" /><stop offset="100%" style={{ stopColor: `var(--dc-${n})` }} stopOpacity={kind === "line" ? 0 : 0.55} /></linearGradient>)}
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((f) => { const v = min + span * f; return <g key={f}><line className="dc-grid" x1={L} x2={W - R} y1={y(v)} y2={y(v)} /><text className="dc-tick" x={L - 6} y={y(v) + 3} textAnchor="end" fontSize="9">{fmt(v, loc)}</text></g>; })}
      {kind === "bar" && data.map((d, i) => {
        const bw = Math.min(46, ((W - L - R) / data.length) * 0.66), top = Math.min(y(d.value), base), h = Math.max(2, Math.abs(base - y(d.value)));
        return (
          <g key={i} className="dc-bar-g" style={{ animationDelay: `${i * 45}ms` }}>
            <title>{`${d.label} : ${fmt(d.value, loc)}`}</title>
            <rect x={x(i) - bw / 2} y={top} width={bw} height={h} rx={Math.min(6, bw / 2)} fill={`url(#${uid}g${(i % 8) + 1})`} style={{ stroke: color(i), strokeWidth: 1 }} />
            {data.length <= 8 && <text className="dc-val" x={x(i)} y={top - 4} textAnchor="middle" fontSize="9" fontWeight="600">{fmt(d.value, loc)}</text>}
          </g>
        );
      })}
      {kind === "line" && <>
        <path d={`${smooth(pts)}L${pts[pts.length - 1][0]} ${base}L${pts[0][0]} ${base}Z`} fill={`url(#${uid}g1)`} opacity=".35" className="dc-area" />
        <path d={smooth(pts)} className="dc-line" fill="none" style={{ stroke: color(0) }} strokeWidth="2.5" strokeLinecap="round" pathLength="1" />
        {pts.map((p, i) => <g key={i}><title>{`${data[i].label} : ${fmt(data[i].value, loc)}`}</title><circle className="dc-dot" cx={p[0]} cy={p[1]} r="4" style={{ stroke: color(0) }} /></g>)}
      </>}
      {data.map((d, i) => i % step === 0 && <text key={i} className="dc-tick" x={x(i)} y={H - B + 14} textAnchor="middle" fontSize="9">{d.label.length > 10 ? d.label.slice(0, 9) + "…" : d.label}</text>)}
    </svg>
  );
}

export default function DataChart({ data: source, config, onConfig }) {
  const { t, locale } = useI18n();
  const rows = useMemo(() => source.raw.map((r) => (source.fromRaw ? flat(r) : r)), [source]);
  const cols = useMemo(() => [...new Set(rows.flatMap((r) => Object.keys(r)))], [rows]);
  const types = useMemo(() => Object.fromEntries(cols.map((c) => [c, typeOf(rows, c)])), [rows, cols]);
  const numCols = cols.filter((c) => types[c] === "number");
  const cfg = {
    type: "bar", x: cols.find((c) => types[c] === "text") || cols[0], y: "#", agg: "sum", filters: [], table: true, ...config,
  };
  const set = (over) => onConfig({ ...cfg, ...over });
  const filters = cfg.filters.filter((f) => cols.includes(f.col));
  const shown = useMemo(() => rows.filter((r) => filters.every((f) => matches(r, f, types))), [rows, filters, types]);
  const data = useMemo(() => (cfg.x && cols.includes(cfg.x) ? aggregate(shown, types, cfg) : []), [shown, types, cfg.x, cfg.y, cfg.agg, cfg.type, cols]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tri du tableau (clic sur l'en-tête : croissant -> décroissant -> aucun) ; les valeurs vides restent en bas.
  const sort = cols.includes(cfg.sort?.col) ? cfg.sort : null;
  const tableRows = useMemo(() => {
    if (!sort) return shown;
    const ty = types[sort.col], sign = sort.dir === "desc" ? -1 : 1;
    const empty = (v) => v === undefined || v === "";
    return [...shown].sort((a, b) => {
      if (empty(a[sort.col]) || empty(b[sort.col])) return empty(a[sort.col]) - empty(b[sort.col]);
      const x = key(ty, a[sort.col]), y = key(ty, b[sort.col]);
      return sign * (typeof x === "string" ? x.localeCompare(y, locale, { numeric: true }) : x - y);
    });
  }, [shown, sort, types, locale]);
  const cycleSort = (col) => set({ sort: sort?.col !== col ? { col, dir: "asc" } : sort.dir === "asc" ? { col, dir: "desc" } : null });
  // Filtre depuis une cellule : « = valeur » ou « ≠ valeur » ; recliquer le même retire le filtre, l'autre opérateur le remplace.
  const cellFilter = (col, op, val) => {
    const same = filters.findIndex((f) => f.col === col && f.val === val && (f.op === "=" || f.op === "≠"));
    if (same >= 0 && filters[same].op === op) return set({ filters: filters.filter((_, j) => j !== same) });
    if (same >= 0) return setFilter(same, { op });
    set({ filters: [...filters, { col, op, val }] });
  };
  const hasFilter = (col, op, val) => filters.some((f) => f.col === col && f.op === op && f.val === val);
  const setFilter = (i, over) => set({ filters: filters.map((f, j) => (j === i ? { ...f, ...over } : f)) });

  if (!rows.length) return <p className="muted">{t("Aucune donnée tabulaire à représenter : lance d'abord une demande qui renvoie une liste.")}</p>;
  const typeIcon = { number: "123", date: "📅", text: "Abc" };
  const yLabel = cfg.y === "#" ? t("nombre de lignes") : `${t(cfg.agg === "avg" ? "moyenne" : cfg.agg === "min" ? "min" : cfg.agg === "max" ? "max" : "somme")} ${cfg.y}`;

  return (
    <section className="dc">
      <p className="muted dc-src">{[t("{n} lignes (sur {total})", { n: source.raw.length, total: source.total }), source.cached && t("en cache"), source.ranAt && new Date(source.ranAt * 1000).toLocaleTimeString(locale)].filter(Boolean).join(" · ")}</p>
      <div className="dc-bar">
        <label>{t("Graphique")}
          <select value={cfg.type} onChange={(e) => set({ type: e.target.value })}>
            <option value="bar">{t("Barres")}</option><option value="pie">{t("Camembert")}</option><option value="line">{t("Courbe")}</option>
          </select>
        </label>
        <label>{t("Axe / catégorie")}
          <select value={cfg.x} onChange={(e) => set({ x: e.target.value })}>{cols.map((c) => <option key={c} value={c}>{c}</option>)}</select>
        </label>
        <label>{t("Valeur")}
          <select value={cfg.y} onChange={(e) => set({ y: e.target.value })}>
            <option value="#">{t("nombre de lignes")}</option>{numCols.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        {cfg.y !== "#" && (
          <select value={cfg.agg} onChange={(e) => set({ agg: e.target.value })} aria-label={t("Calcul")}>
            <option value="sum">{t("somme")}</option><option value="avg">{t("moyenne")}</option><option value="min">min</option><option value="max">max</option>
          </select>
        )}
      </div>

      <div className="dc-filters">
        {filters.map((f, i) => (
          <div key={i} className="dc-filter">
            <select value={f.col} onChange={(e) => setFilter(i, { col: e.target.value })}>{cols.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            <select value={f.op} onChange={(e) => setFilter(i, { op: e.target.value })} title={t("Opérateur (~ = contient)")}>{OPS.map((o) => <option key={o} value={o}>{o}</option>)}</select>
            <input value={f.val} placeholder={types[f.col] === "date" ? "2026-01-31" : types[f.col] === "number" ? "0" : t("valeur")} onChange={(e) => setFilter(i, { val: e.target.value })} />
            <button className="tile-btn" onClick={() => set({ filters: filters.filter((_, j) => j !== i) })} title={t("Retirer ce filtre")}>×</button>
          </div>
        ))}
        <button onClick={() => set({ filters: [...filters, { col: cols[0], op: numCols.length ? ">" : "=", val: "" }] })}>{t("+ Filtre")}</button>
        <span className="muted">{t("{n} / {total} lignes", { n: shown.length, total: rows.length })}</span>
      </div>

      <div className="dc-chart">
        {data.length === 0 ? <p className="muted">{t("Rien à afficher avec ces filtres.")}</p> : cfg.type === "pie" ? (
          <div className="dc-pie"><Donut data={data} loc={locale} caption={cfg.y === "#" ? t("lignes") : cfg.y} />
            <ul className="dc-legend">{data.map((d, i) => <li key={i}><i style={{ background: color(i) }} /><span>{d.label}</span> <b>{fmt(d.value, locale)}</b> <em>{Math.round((Math.max(0, d.value) / (data.reduce((s, x) => s + Math.max(0, x.value), 0) || 1)) * 100)} %</em></li>)}</ul>
          </div>
        ) : <Axes data={data} kind={cfg.type} loc={locale} />}
        <p className="muted dc-cap">{cfg.x} · {yLabel}</p>
      </div>

      <details className="dc-json">
        <summary>{t("JSON brut")} ({source.raw.length})</summary>
        <button onClick={() => navigator.clipboard?.writeText(JSON.stringify(source.raw, null, 2))}>{t("Copier")}</button>
        <pre className="dc-scroll">{JSON.stringify(source.raw, null, 2)}</pre>
      </details>

      <details className="dc-table" open={cfg.table} onToggle={(e) => { if (e.currentTarget.open !== cfg.table) set({ table: e.currentTarget.open }); }}>
        <summary>{t("Tableau")} ({shown.length}) <span className="muted dc-hint">{t("clic en-tête = trier · = / ≠ sur une valeur = filtrer")}</span></summary>
        <div className="dc-scroll">
          <table>
            <thead><tr>{cols.map((c) => (
              <th key={c} title={`${types[c]} — ${t("trier")}`} className={sort?.col === c ? "sorted" : ""} onClick={() => cycleSort(c)}>
                <span className="muted">{typeIcon[types[c]]}</span> {c}<span className="dc-arrow">{sort?.col === c ? (sort.dir === "asc" ? " ▲" : " ▼") : ""}</span>
                <button className="dc-fbtn" title={t("Ajouter un filtre sur cette colonne")} onClick={(e) => { e.stopPropagation(); set({ filters: [...filters, { col: c, op: types[c] === "text" ? "=" : ">", val: "" }] }); }}>⏷</button>
              </th>
            ))}</tr></thead>
            <tbody>{tableRows.slice(0, 200).map((r, i) => (
              <tr key={i}>{cols.map((c) => {
                const v = r[c] ?? "";
                return (
                  <td key={c} className="dc-cell" title={String(v)}>
                    <span className="dc-cv">{v}</span>
                    {v !== "" && <span className="dc-cb">
                      <button className={hasFilter(c, "=", String(v)) ? "on" : ""} title={t("Garder seulement cette valeur (=)")} onClick={() => cellFilter(c, "=", String(v))}>=</button>
                      <button className={hasFilter(c, "≠", String(v)) ? "on" : ""} title={t("Exclure cette valeur (≠)")} onClick={() => cellFilter(c, "≠", String(v))}>≠</button>
                    </span>}
                  </td>
                );
              })}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

```

<!-- FILE: frontend/src/DemoTour.jsx sha256=18f18b11472716bedfa53c8a183df02ad3ae163e6a643dfd9a472544d2f54e8a -->
```jsx
import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";
import Tile from "./Tile.jsx";
import Sidebar from "./Sidebar.jsx";
import { colorize } from "./colors.js";

// Didacticiel de démarrage : un faux curseur parcourt un écran virtuel qui réutilise les VRAIS composants (tuiles, menu « + »,
// même thème). Les tuiles y sont manipulables, mais rien n'est lu dans le dashboard ni enregistré : l'écran disparaît à la fermeture.
const STEPS = 8;
const PARIS = { name: "Paris", country: "France", country_code: "FR", region: "Île-de-France", lat: 48.8534, lon: 2.3488, tz: "Europe/Paris" };
const noop = () => {};
const noopActions = new Proxy({}, { get: () => noop });

function demoTiles(t) {
  // Même grille que la disposition par défaut : marge 16, écart 12, colonne de 220 px.
  return colorize([
    { id: "d-clk", type: "clock", title: "Paris", clock: { city: PARIS, mode: "digital", h12: false }, x: 16, y: 16, w: 220, h: 200, z: 1 },
    { id: "d-wx", type: "weather", title: "Paris", weather: { city: PARIS, unit: "celsius" }, x: 16, y: 228, w: 220, h: 210, z: 2 },
    { id: "d-note", type: "note", title: t("Bienvenue"), bg: "#fff3a3", color: "#3a3320", x: 248, y: 16, w: 360, h: 422, z: 3,
      text: t("Déplacez une tuile par son en-tête, redimensionnez-la par le coin en bas à droite.\n\n• Palette : couleurs de la tuile\n• ⤢ : agrandir sur tout l'écran\n• Double-clic sur le titre : renommer\n• × : fermer\n\nF1 à F4 : changer d'écran. Menu « + » : tout ajouter.") },
    { id: "d-calc", type: "calc", title: t("Calculatrice"), x: 620, y: 16, w: 260, h: 422, z: 4 },
  ], []);
}

export default function DemoTour({ onClose, fusion }) {
  const t = useT();
  const [step, setStep] = useState(0);
  const [cur, setCur] = useState({ x: -40, y: 300, click: false });
  const [bar, setBar] = useState(true); // barre de menus simulée
  const [menu, setMenu] = useState({ open: false, cur: null });
  const [tiles, setTiles] = useState(() => demoTiles(t));
  const [never, setNever] = useState(true);
  const hotEl = useRef(null);
  const bg = useRef({ i: getComputedStyle(document.body).backgroundImage, c: getComputedStyle(document.body).backgroundColor });

  useEffect(() => { document.body.classList.add("demo-on"); return () => document.body.classList.remove("demo-on"); }, []);

  const root = () => document.querySelector(".demo-ov");
  // Cherche un élément du faux écran : par sélecteur, éventuellement filtré par texte.
  const find = (sel, text) => [...(root()?.querySelectorAll(sel) || [])].find((e) => !text || e.textContent.includes(text));
  const mark = (el) => { hotEl.current?.classList.remove("demo-hot"); hotEl.current = el || null; el?.classList.add("demo-hot"); };

  useEffect(() => {
    const timers = [];
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    const to = (el, click = false, dx = 0) => {
      mark(el);
      const r = el?.getBoundingClientRect();
      setCur(r ? { x: r.left + r.width / 2 + dx, y: r.top + r.height / 2, click } : { x: window.innerWidth / 2, y: window.innerHeight / 2, click });
    };
    const top = { x: window.innerWidth / 2, y: 10 };
    const bubble = () => find(".sb-bubble, .sbf-btn[data-k]");
    const sec = (k) => find(`[data-k="${k}"]`);
    const sequence = (steps) => steps.forEach(([ms, fn]) => at(ms, fn));
    mark(null);
    setBar(step < 3);
    setMenu({ open: step === 1 || step === 2 || step === 5 || step === 6, cur: null });
    const tile = () => find(".tile", t("Bienvenue"));
    if (step === 0) {
      setCur({ x: window.innerWidth / 2, y: window.innerHeight / 2, click: false });
      at(900, () => setCur({ ...top, click: false }));
    } else if (step === 1) {
      setCur({ ...top, click: false });
      at(100, () => setMenu({ open: false, cur: null }));
      at(900, () => to(find(".add-bubble, .sbf-btn")));
      at(2000, () => { setCur((c) => ({ ...c, click: true })); setMenu({ open: true, cur: null }); });
    } else if (step === 2) {
      sequence([[400, () => setMenu({ open: true, cur: "aff" })], [1200, () => to(find(".sb-item", t("Plein écran")))], [2400, () => setCur((c) => ({ ...c, click: true }))]]);
    } else if (step === 3) {
      const loop = () => {
        setCur({ x: window.innerWidth / 2, y: window.innerHeight / 2, click: false }); setBar(false);
        at(1500, () => setCur({ ...top, click: false }));
        at(2600, () => setBar(true));
        at(5200, loop);
      };
      loop();
    } else if (step === 4) {
      sequence([[500, () => to(find(".tile-head", t("Bienvenue")), false, -60)], [1800, () => to(tile()?.querySelector(".pal, .pal-btn, .pal-row")?.closest("button, .pal") || tile()?.querySelector(".tile-head button"))],
        [3200, () => to(tile()?.querySelector(".tile-maxbtn"))], [4600, () => to(tile()?.querySelector(".tile-resize"))], [6000, () => to(tile()?.querySelector(".tile-close"))]]);
    } else if (step === 5) {
      sequence([[500, () => { setMenu({ open: true, cur: "aff" }); }], [1500, () => to(find(".sb-screens"))],
        [3300, () => { setMenu({ open: true, cur: "mcp" }); }], [4200, () => to(sec("mcp"))],
        [5300, () => { setMenu({ open: true, cur: "web" }); to(sec("web")); }], [7000, () => { setMenu({ open: true, cur: "skl" }); to(sec("skl")); }]]);
    } else if (step === 6) {
      sequence([[500, () => { setMenu({ open: true, cur: "aid" }); }], [1400, () => to(sec("aid"))], [2600, () => to(find(".sb-item", t("Didacticiel")), true)]]);
    } else {
      setCur({ x: window.innerWidth / 2, y: window.innerHeight / 2, click: false });
    }
    return () => timers.forEach(clearTimeout);
  }, [step]);

  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(never); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  });

  const finish = () => onClose(never);
  const last = step === STEPS - 1;
  const texts = [
    [t("Mode fenêtre"), t("Au premier lancement, le Dashboard s'ouvre en fenêtre : la barre de menus (Fichier, Affichage, Thème, Aide…) reste visible tout en haut. Vous pouvez déplacer et redimensionner les tuiles librement.")],
    [t("Le menu « + »"), t("Toutes les fonctions passent par la pastille « + » à droite : un clic la déploie. Les menus et tuiles de ce didacticiel sont de vrais composants sur un écran virtuel : essayez de les déplacer, rien n'est enregistré.")],
    [t("Passer en plein écran"), t("Dans le menu « + », section Réglages > Affichage, cliquez sur « Plein écran ». La fenêtre occupe tout l'écran et les tuiles s'étirent. F11 fait la même chose.")],
    [t("Plein écran sans la barre du haut"), t("En plein écran, la barre du haut disparaît. Elle réapparaît quand la souris touche le haut de l'écran et se cache à nouveau quand elle le quitte. Le commutateur « Afficher le menu de l'interface » la supprime complètement.")],
    [t("Les tuiles et leurs options"), t("Déplacez une tuile par son en-tête. Palette : couleurs du texte et du fond. ⤢ : agrandir sur tout le dashboard. Coin en bas à droite : redimensionner. Double-clic sur le titre : renommer. × : fermer.")],
    [t("Écrans, MCP, pages web et skills"), t("Écrans : jusqu'à 4 (F1 à F4), chacun avec ses tuiles et son thème. MCP : outils de vos applications (mail, Jira, GitLab…) ajoutés en un clic. Pages web : un site dans une tuile. Skills : des tâches prêtes à l'emploi, exécutées par l'IA locale.")],
    [t("L'aide est dans le menu « + »"), t("Dans le menu « + », la section Aide ouvre le didacticiel complet avec captures et explications de chaque fonction. Elle est aussi dans la barre du haut (Aide).")],
    [t("À vous de découvrir !"), t("Ce didacticiel est un écran virtuel : rien n'est enregistré. Relancez-le depuis le menu « + » > Réglages > Mode démo.")],
  ][step];

  return (
    <div className="demo-ov" role="dialog" aria-label={t("Didacticiel")} style={{ backgroundColor: bg.current.c, backgroundImage: bg.current.i }}>
      <main className="canvas">
        {tiles.map((tl) => (
          <Tile key={tl.id} tile={tl} look="demo" onFocus={noop} onOpenDetail={noop}
            onChange={(p) => setTiles((ts) => ts.map((x) => (x.id === tl.id ? { ...x, ...p } : x)))} onClose={() => setTiles((ts) => ts.filter((x) => x.id !== tl.id))} />
        ))}
      </main>
      <div className={`demo-bar${bar ? " on" : ""}`}>{["Fichier", "Édition", "Affichage", "Thème", "Aide"].map((m) => <span key={m}>{t(m)}</span>)}</div>
      <div className="demo-sbw">
        <Sidebar demo={menu} fusion={fusion} display={{ theme: "glass", setTheme: noop, waves: false, setWaves: noop, eco: false, setEco: noop, fusion, setFusion: noop, transp: { on: true, level: 25 }, setTransp: noop }}
          registry={{ mcps: ["jira", "gitlab"], urls: [] }} openIds={new Set(tiles.map((x) => x.id))} openTypes={new Set(tiles.map((x) => x.type))} openMcps={new Set()}
          workspaces={[]} screens={{ count: 3, active: 1, saved: {}, looks: {} }} screenActions={{ switchScreen: noop, addScreen: noop, removeScreen: noop, max: 4 }} actions={noopActions} />
      </div>
      <svg className={`demo-cur${cur.click ? " click" : ""}`} style={{ left: cur.x, top: cur.y }} width="26" height="26" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 2l15 9-6.5 1.6L9 19z" fill="#fff" stroke="#111" strokeWidth="1.4" strokeLinejoin="round" /></svg>
      <div className="demo-card">
        <div className="demo-dots">{Array.from({ length: STEPS }, (_, i) => <i key={i} className={i === step ? "on" : ""} />)}</div>
        <h3>{texts[0]}</h3>
        <p>{texts[1]}</p>
        <div className="demo-actions">
          <label><input type="checkbox" checked={never} onChange={(e) => setNever(e.target.checked)} /> {t("Ne plus afficher au démarrage")}</label>
          <span />
          <button onClick={finish}>{t("Passer")}</button>
          {step > 0 && <button onClick={() => setStep(step - 1)}>{t("Précédent")}</button>}
          <button className="pri" onClick={() => { if (last) finish(); else setStep(step + 1); }}>{last ? t("Terminer") : t("Suivant")}</button>
        </div>
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/DetailTile.jsx sha256=440be5fd584e56315bc4d9cd8455c9b5374d4798ca2b83bea8a5b0daafc8f0dd -->
```jsx
import { useEffect, useState } from "react";
import { getDetail } from "./api.js";
import { Linkify, findLink, openExternal } from "./links.jsx";
import { useT } from "./i18n.jsx";

const person = (v) => (v && typeof v === "object" && ("email" in v || "name" in v) ? `${v.name || ""} <${v.email || ""}>`.trim() : null);

function Value({ v }) {
  if (v == null || v === "") return <span className="muted">—</span>;
  if (Array.isArray(v)) return <>{v.map((x, i) => <div key={i}><Value v={x} /></div>)}</>;
  if (typeof v === "object") return <>{person(v) ?? JSON.stringify(v)}</>;
  return <Linkify text={v} />;
}

// Affichage générique : champs clé/valeur, texte long (corps du mail, schéma JSON) dans un bloc.
export function DetailView({ data }) {
  const t = useT();
  const entries = Object.entries(data).filter(([k]) => k !== "id");
  const isLong = ([, v]) => typeof v === "string" && (v.length > 200 || v.includes("\n"));
  return (
    <>
      {findLink(data) && <p><a href={findLink(data)} className="ext-link" onClick={(e) => { e.preventDefault(); openExternal(findLink(data)); }}>↗ {t("Ouvrir dans le navigateur")}</a></p>}
      <dl className="detail">
        {entries.filter((e) => !isLong(e)).map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd><Value v={v} /></dd></div>
        ))}
      </dl>
      {entries.filter(isLong).map(([k, v]) => (
        <section key={k}><h4>{k}</h4><pre className="long"><Linkify text={v} /></pre></section>
      ))}
    </>
  );
}

// Détail d'un élément d'un Skill (clic) : récupéré via le detail_tool du skill.
export default function DetailTile({ skill, itemId }) {
  const t = useT();
  const [state, setState] = useState({ loading: true });

  useEffect(() => {
    getDetail(skill, itemId).then((d) => setState({ data: d.message ?? d.item ?? d })).catch((e) => setState({ error: e.message }));
  }, [skill, itemId]);

  if (state.loading) return <p>{t("Chargement…")}</p>;
  if (state.error) return <p className="err">{t("Erreur : {error}", { error: state.error })}</p>;
  return <DetailView data={state.data} />;
}

```

<!-- FILE: frontend/src/Flag.jsx sha256=660bb685df377173fd1fd084cab053eb3f46a251318e4daf40ccab74adfd2d4a -->
```jsx
// Drapeaux en SVG (les emoji de drapeau ne s'affichent pas sous Windows) : langue courante de l'interface.
const Flag = ({ lang }) => lang === "fr" ? (
  <svg viewBox="0 0 30 20" width="22" height="15" aria-label="Français"><rect width="10" height="20" fill="#0055a4" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ef4135" /></svg>
) : (
  <svg viewBox="0 0 60 40" width="22" height="15" aria-label="English"><rect width="60" height="40" fill="#012169" /><path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" /><path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="3" /><path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" /><path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="8" /></svg>
);

export default Flag;

```

<!-- FILE: frontend/src/HealthTile.jsx sha256=256025df19158e1ac7079b2df3e8a9bf0354a387fcb95a590d2fc50f212508f2 -->
```jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { healthApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const fmtUp = (s) => (s < 90 ? `${s} s` : s < 5400 ? `${Math.round(s / 60)} min` : `${(s / 3600).toFixed(1)} h`);
const level = (ratio) => (ratio >= 1 ? "bad" : ratio >= 0.7 ? "warn" : "ok");

function Gauge({ label, value, max, text, title }) {
  const r = max ? value / max : 0;
  return (
    <div className="hl-gauge" title={title}>
      <span className="hl-gl">{label}</span>
      <div className={`hl-bar ${level(r)}`}><div style={{ width: `${Math.min(100, Math.round(r * 100))}%` }} /></div>
      <span className="hl-gv">{text}</span>
    </div>
  );
}

// Santé de l'application : Gateway, charge machine, LLM, processus enfants et ORPHELINS. « Stop / Start » remet tout
// d'aplomb (Gateway, MCP, LLM déchargé, orphelins) ; « Nettoyer » arrête seulement les orphelins sans toucher à la Gateway.
export default function HealthTile() {
  const { t } = useI18n();
  const [h, setH] = useState(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(() => healthApi.get().then((d) => { if (alive.current) { setH(d); setErr(""); } }).catch((e) => alive.current && setErr(e.message)), []);
  useEffect(() => { load(); const id = setInterval(() => { if (!document.hidden) load(); }, 4000); return () => clearInterval(id); }, [load]);

  const clean = async () => {
    setBusy("clean"); setMsg("");
    try { const r = await healthApi.cleanup(); setMsg(t("{n} processus orphelin(s) arrêté(s).", { n: r.stopped })); await load(); }
    catch (e) { setMsg(e.message); } finally { setBusy(""); }
  };
  const restart = async () => {
    if (!window.dashboard?.restartGateway) return setMsg(t("Stop / Start disponible seulement dans l'application Electron."));
    if (!confirm(t("Tout arrêter puis relancer (Gateway, MCP, LLM) ? Les calculs en cours seront perdus ; la fenêtre se recharge."))) return;
    setBusy("restart"); setMsg(t("Arrêt puis relance en cours…"));
    try { await window.dashboard.restartGateway(); } catch (e) { setMsg(e.message); setBusy(""); }
  };

  if (!h) return <p className={err ? "err" : "muted"} style={{ padding: 10 }}>{err ? t("Erreur : {error}", { error: err }) : t("Chargement…")}</p>;
  const { gateway: g, machine: m, llm, orphans, children } = h;
  const orph = orphans.length;
  const loadWarn = m.load[0] > m.cpus * 1.2;
  return (
    <div className="hl">
      <div className={`hl-status ${orph || loadWarn ? "warn" : "ok"}`}>
        <span className="hl-dot" />
        {orph ? t("{n} processus orphelin(s) détecté(s)", { n: orph }) : loadWarn ? t("Machine très chargée") : t("Tout est en ordre")}
      </div>
      <Gauge label={t("Charge")} value={m.load[0]} max={m.cpus} text={`${m.load[0]} / ${m.cpus}`} title={t("Charge moyenne sur 1 min / nombre de cœurs")} />
      <Gauge label={t("Gateway CPU")} value={g.cpu} max={m.cpus * 100} text={`${Math.round(g.cpu)} %`} title={t("100 % = un cœur ; le LLM peut en utiliser plusieurs")} />
      <Gauge label={t("Mémoire")} value={m.mem_percent} max={100} text={`${m.mem_percent} %`} title={`${m.mem_used_mb} / ${m.mem_total_mb} Mo`} />
      <dl className="hl-info">
        <div><dt>{t("Gateway")}</dt><dd>pid {g.pid} · {fmtUp(g.uptime)} · {g.rss_mb} Mo · {g.threads} threads{g.managed ? "" : ` · ${t("non surveillée")}`}</dd></div>
        <div><dt>LLM</dt><dd title={llm.engine}>{llm.engine}</dd></div>
        <div><dt>{t("Appels LLM")}</dt><dd>{llm.running ? `${llm.running} ${t("en cours")} · ` : ""}{llm.calls} · {t("moy.")} {(llm.avg_ms / 1000).toFixed(1)} s · {llm.errors} {t("erreur(s)")}</dd></div>
        {!llm.remote && <div><dt>{t("Threads LLM")}</dt><dd>{llm.threads} / {llm.threads_max}</dd></div>}
        <div><dt>{t("Processus MCP")}</dt><dd>{children.length}</dd></div>
      </dl>
      {orph > 0 && (
        <ul className="hl-orph">{orphans.map((o) => <li key={o.pid}>{o.kind === "gateway" ? "Gateway" : "MCP"} · pid {o.pid} · {o.cpu} % CPU</li>)}</ul>
      )}
      <div className="hl-actions">
        <button onClick={clean} disabled={!!busy || !orph} title={t("Arrête les processus orphelins du projet (autres Gateways, MCP sans parent)")}>{busy === "clean" ? "…" : t("Nettoyer les orphelins")}</button>
        <button className="hl-restart" onClick={restart} disabled={!!busy} title={t("Arrête puis relance la Gateway, les MCP et le LLM, supprime les orphelins, recharge la fenêtre")}>{busy === "restart" ? "…" : `⟳ ${t("Stop / Start")}`}</button>
      </div>
      {msg && <p className="muted hl-msg">{msg}</p>}
    </div>
  );
}

```

<!-- FILE: frontend/src/InfoPanel.jsx sha256=3ae43256ffa0424e2d1c34dc69f78e7207e0c4cfe79940c5f391252c6fc2f40c -->
```jsx
import Flag from "./Flag.jsx";
import { useEffect, useMemo, useState } from "react";
import { useI18n } from "./i18n.jsx";
import { CHAPTERS, THEME_SHOTS, TECH } from "./infoContent.js";

// Captures d'écran : src/assets/tutorial/<langue>-<nom>.jpg (générées par frontend/scripts/screenshots.cjs). Absentes : masquées.
const shotUrl = (lang, name) => new URL(`./assets/tutorial/${lang}-${name}.jpg`, import.meta.url).href;

function Shot({ lang, name, caption, onZoom }) {
  const [ok, setOk] = useState(true);
  useEffect(() => setOk(true), [lang, name]);
  if (!ok) return null;
  const src = shotUrl(lang, name);
  return (
    <figure className="info-shot">
      <img src={src} alt={caption || name} loading="lazy" onError={() => setOk(false)} onClick={() => onZoom(src)} />
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

// Informations et didacticiel : sommaire, chapitres illustrés, Précédent / Suivant, changement de langue en direct.
export default function InfoPanel({ onClose }) {
  const { t, lang, pref, setPref } = useI18n();
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(null);
  const ch = CHAPTERS[idx];
  const c = ch[lang] || ch.fr;
  const body = useMemo(() => document.getElementById("info-body"), [idx]);
  useEffect(() => { document.getElementById("info-body")?.scrollTo({ top: 0 }); }, [idx]);
  const label = (x) => (typeof x === "string" ? x : x[lang] || x.fr);

  return (
    <div className="bgp llmp info" role="dialog" aria-label={t("Informations et didacticiel")}>
      <header className="info-head">
        <strong>{t("Informations et didacticiel")}</strong>
        <div className="info-lang" role="group" aria-label={t("Langue")}>
          {[["auto", t("Auto")], ["fr", "Français"], ["en", "English"]].map(([v, l]) => (
            <button key={v} className={pref === v ? "on" : ""} onClick={() => setPref(v)} title={l} aria-label={l}>{v === "auto" ? "🌐" : <Flag lang={v} />}</button>
          ))}
        </div>
        <button className="info-x" onClick={onClose} title={t("Fermer")}>×</button>
      </header>
      <div className="info-main">
        <nav className="info-toc" aria-label={t("Sommaire")}>
          {CHAPTERS.map((x, i) => (
            <button key={x.id} className={i === idx ? "on" : ""} onClick={() => setIdx(i)}>
              <span>{x.icon}</span> {(x[lang] || x.fr).title}
            </button>
          ))}
        </nav>
        <article className="info-body" id="info-body">
          <p className="info-step">{t("Chapitre {n} sur {total}", { n: idx + 1, total: CHAPTERS.length })}</p>
          <h2>{ch.icon} {c.title}</h2>
          <p className="info-intro">{c.intro}</p>
          {ch.themeGallery && (
            <div className="info-gallery">
              {THEME_SHOTS.map(([n, cap]) => <Shot key={n} lang={lang} name={n} caption={label(cap)} onZoom={setZoom} />)}
            </div>
          )}
          {ch.imgs && <div className={ch.imgs.length > 1 ? "info-gallery" : ""}>{ch.imgs.map((n) => <Shot key={n} lang={lang} name={n} onZoom={setZoom} />)}</div>}
          <ul>{c.points.map((p, i) => <li key={i}>{p}</li>)}</ul>
          {TECH[ch.id] && (
            <aside className="info-tech">
              <h3>⚙ {t("Technologie utilisée")}</h3>
              <ul>{(TECH[ch.id][lang] || TECH[ch.id].fr).map((p, i) => <li key={i}>{p}</li>)}</ul>
            </aside>
          )}
        </article>
      </div>
      <footer className="info-foot">
        <button disabled={idx === 0} onClick={() => setIdx(idx - 1)}>← {t("Précédent")}</button>
        <span className="muted">{t("Cliquer sur une capture pour l'agrandir")}</span>
        <button className="info-next" disabled={idx === CHAPTERS.length - 1} onClick={() => setIdx(idx + 1)}>{t("Suivant")} →</button>
      </footer>
      {zoom && <div className="info-zoom" onClick={() => setZoom(null)}><img src={zoom} alt="" /></div>}
    </div>
  );
}

```

<!-- FILE: frontend/src/KnowledgeTile.jsx sha256=bb0602e8c760db7b603e7dd8cb7b1318d72edcfd15de4228806bb4da6d00924c -->
```jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { knowledgeApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const ACCEPT = ".txt,.md,.rst,.csv,.json,.yaml,.yml,.xml,.html,.htm,.log,.pdf,.docx,.pptx,.xlsx,.odt,.odp,.ods,.png,.jpg,.jpeg,.webp,.bmp,.tif,.tiff,.py,.js,.ts,.java,.c,.cpp,.cs,.go,.sh,.sql";
const MAX = 25_000_000;

const toB64 = (file) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result).split(",")[1] || "");
  r.onerror = () => rej(new Error(file.name));
  r.readAsDataURL(file);
});
const fmtSize = (n) => (n < 1024 ? `${n} o` : n < 1048576 ? `${Math.round(n / 1024)} Ko` : `${(n / 1048576).toFixed(1)} Mo`);

// Bases de connaissances : on y dépose des documents (texte, PDF, Office, images par OCR) ; ils sont indexés en BM25 et
// l'index est conservé sur disque (gateway/data/knowledge, inclus dans la sauvegarde). Un clic sur un résultat ouvre le passage.
export default function KnowledgeTile({ onOpenDetail }) {
  const { t } = useI18n();
  const [bases, setBases] = useState([]);
  const [caps, setCaps] = useState({});
  const [base, setBase] = useState(() => { try { return localStorage.getItem("dashboard-kbase") || ""; } catch { return ""; } });
  const [docs, setDocs] = useState([]);
  const [q, setQ] = useState("");
  const [res, setRes] = useState(null);
  const [newName, setNewName] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState("");
  const [drag, setDrag] = useState(false);
  const fileRef = useRef(null);
  const run = async (label, fn) => { setBusy(label); setMsg(""); try { return await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(""); } };

  const loadBases = useCallback(() => knowledgeApi.list().then((r) => {
    setBases(r.bases); setCaps(r.capabilities || {});
    setBase((b) => (r.bases.some((x) => x.name === b) ? b : r.bases[0]?.name || ""));
  }).catch((e) => setMsg(e.message)), []);
  const loadDocs = useCallback((b) => (b ? knowledgeApi.docs(b).then(setDocs).catch((e) => setMsg(e.message)) : setDocs([])), []);
  useEffect(() => { loadBases(); }, [loadBases]);
  useEffect(() => { try { localStorage.setItem("dashboard-kbase", base); } catch { /* sans stockage */ } setRes(null); loadDocs(base); }, [base, loadDocs]);

  const create = () => run("create", async () => {
    const r = await knowledgeApi.create(newName.trim());
    setNewName(""); await loadBases(); setBase(r.name);
  });
  const del = () => base && confirm(t("Supprimer la base « {base} » et tous ses documents ?", { base })) && run("del", async () => { await knowledgeApi.delete(base); await loadBases(); });
  const upload = (files) => run("add", async () => {
    const list = [...files];
    const notes = [];
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      setMsg(t("Indexation {i}/{n} : {name}…", { i: i + 1, n: list.length, name: f.name }));
      if (f.size > MAX) { notes.push(t("{name} : trop lourd (25 Mo maximum)", { name: f.name })); continue; }
      try {
        const r = await knowledgeApi.add(base, f.name, await toB64(f));
        if (r.note) notes.push(`${r.file} : ${t(r.note)}`);
      } catch (e) { notes.push(`${f.name} : ${e.message}`); }
    }
    await loadDocs(base); await loadBases();
    setMsg(notes.join(" · "));
  });
  const search = (e) => { e?.preventDefault(); if (q.trim() && base) run("search", async () => setRes((await knowledgeApi.search(base, q.trim())).results)); };
  const open = (file, chunk) => onOpenDetail?.({ key: `kdoc:${base}:${file}:${chunk ?? "all"}`, type: "kdoc", base, file, chunk, title: file });
  const cur = bases.find((b) => b.name === base);

  return (
    <div className="kb" onDragOver={(e) => { if (base) { e.preventDefault(); setDrag(true); } }} onDragLeave={() => setDrag(false)}
      onDrop={(e) => { e.preventDefault(); setDrag(false); if (base && e.dataTransfer.files.length) upload(e.dataTransfer.files); }}>
      <div className="kb-row">
        <select value={base} onChange={(e) => setBase(e.target.value)} title={t("Base de connaissances")}>
          {!bases.length && <option value="">{t("(aucune base)")}</option>}
          {bases.map((b) => <option key={b.name} value={b.name}>{b.name} ({b.docs})</option>)}
        </select>
        {base && <button onClick={del} title={t("Supprimer cette base")} disabled={!!busy}>🗑</button>}
        <form className="kb-new" onSubmit={(e) => { e.preventDefault(); if (newName.trim()) create(); }}>
          <input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder={t("Nouvelle base…")} maxLength={50} />
          <button disabled={!newName.trim() || !!busy}>＋</button>
        </form>
      </div>
      {base && <>
        <div className={`kb-drop${drag ? " on" : ""}`} onClick={() => fileRef.current?.click()} title={t("Texte, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images (OCR)")}>
          {busy === "add" ? t("Indexation en cours…") : t("Déposer des documents ici ou cliquer pour choisir")}
          <input ref={fileRef} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { if (e.target.files.length) upload(e.target.files); e.target.value = ""; }} />
        </div>
        {(!caps.ocr || !caps.pdf) && <p className="muted kb-note">{!caps.pdf && t("PDF : installer pypdf (ou pdftotext). ")}{!caps.ocr && t("Images : installer tesseract pour lire leur texte.")}</p>}
        <form className="kb-row" onSubmit={search}>
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher (BM25)…")} />
          <button disabled={!q.trim() || !!busy}>{t("Chercher")}</button>
        </form>
      </>}
      {msg && <p className="kb-msg">{msg}</p>}
      <div className="kb-list">
        {res ? (res.length ? res.map((r) => (
          <button key={r.id} className="kb-hit" onClick={() => open(r.file, r.chunk)} title={t("Ouvrir le passage")}>
            <b>{r.file}</b> <em>#{r.chunk + 1} · {r.score}</em><span>{r.snippet}</span>
          </button>)) : <p className="muted">{t("Aucun résultat.")}</p>)
          : docs.map((d) => (
            <div key={d.file} className="kb-doc">
              <button onClick={() => open(d.file)} title={t("Ouvrir le texte indexé")}>{d.file}</button>
              <em>{fmtSize(d.size)} · {t("{n} passage(s)", { n: d.chunks })}</em>
              {d.note && <i title={t(d.note)}>⚠</i>}
              <button className="kb-x" onClick={() => run("rm", async () => { await knowledgeApi.remove(base, d.file); await loadDocs(base); await loadBases(); })} title={t("Retirer ce document")}>×</button>
            </div>))}
        {!res && base && !docs.length && <p className="muted">{t("Aucun document : dépose-en pour constituer la base.")}</p>}
      </div>
      {res && <button className="kb-back" onClick={() => setRes(null)}>← {t("Documents")}{cur ? ` (${cur.docs})` : ""}</button>}
    </div>
  );
}

// Détail : un passage (résultat de recherche) ou le texte indexé d'un document.
export function KnowledgeDetail({ base, file, chunk }) {
  const { t } = useI18n();
  const [text, setText] = useState(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    (chunk == null ? knowledgeApi.text(base, file) : knowledgeApi.chunk(base, file, chunk)).then((r) => setText(r.text)).catch((e) => setErr(e.message));
  }, [base, file, chunk]);
  if (err) return <p className="err" style={{ padding: 10 }}>{err}</p>;
  if (text == null) return <p className="muted" style={{ padding: 10 }}>{t("Chargement…")}</p>;
  return <pre className="kb-text">{text}</pre>;
}

```

<!-- FILE: frontend/src/LauncherTile.jsx sha256=5bce81add7893b636f9784572a1bc39731922957ca69fe163884af1deda47a7b -->
```jsx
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

```

<!-- FILE: frontend/src/LlmActivityTile.jsx sha256=4b2316759bc35d4ff4c56d936f51ac3be4f1bad96f24afb25faa9e08984a406e -->
```jsx
import { useEffect, useState } from "react";
import { asleep } from "./sleep.js";
import { llmApi } from "./api.js";
import { useI18n } from "./i18n.jsx";

const KINDS = { local: "local", remote: "distant", fallback: "secours local" }; // clés françaises, traduites au rendu
const sec = (ms) => (ms >= 10000 ? `${Math.round(ms / 1000)} s` : `${(ms / 1000).toFixed(1)} s`);
const hhmmss = (t, loc) => new Date(t * 1000).toLocaleTimeString(loc);

// Tuile « Activité LLM » : appels au moteur en cours et récents (origine, moteur réellement utilisé, durée, erreurs, tokens).
// Données du journal de la Gateway (mémoire, sans contenu de prompt) ; relues toutes les 3 s tant que la fenêtre est visible.
export default function LlmActivityTile({ onOpenDetail }) {
  const { t: tt, locale } = useI18n();
  const kind = (k, dflt) => (KINDS[k] ? tt(KINDS[k]) : dflt);
  const [d, setD] = useState(null);
  const [error, setError] = useState("");
  const [gpuHist, setGpuHist] = useState([]); // dernières charges GPU (%), pour la courbe
  const [now, setNow] = useState(Date.now() / 1000);

  useEffect(() => {
    let off = false;
    const tick = () => (document.hidden || asleep()) ? null : llmApi.activity()
      .then((r) => { if (!off) { setD(r); setError(""); setGpuHist((h) => (r.gpu?.stats ? [...h, r.gpu.stats.load].slice(-40) : [])); setNow(Date.now() / 1000); } })
      .catch((e) => !off && setError(e.message));
    tick();
    const id = setInterval(tick, document.documentElement.dataset.eco === "on" ? 10000 : 3000);
    window.addEventListener("llm-changed", tick);
    return () => { off = true; clearInterval(id); window.removeEventListener("llm-changed", tick); };
  }, []);
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now() / 1000); }, 1000); return () => clearInterval(id); }, []);

  if (error && !d) return <p className="err">{tt("Erreur : {error}", { error })}</p>;
  if (!d) return <p>{tt("Chargement…")}</p>;
  const t = d.totals, avg = t.calls ? t.ms / t.calls : 0;
  const bars = [...d.calls].reverse().slice(-40); // du plus ancien au plus récent
  const max = Math.max(1, ...bars.map((c) => c.ms));
  const detail = (c) => onOpenDetail?.({
    key: `llm:${c.id}`, type: "tool", title: tt("Appel LLM #{id}", { id: c.id }),
    data: { [tt("heure")]: hhmmss(c.t, locale), [tt("origine")]: c.origin || tt("(inconnue)"), [tt("moteur")]: `${kind(c.kind, "?")} · ${c.engine}`, [tt("durée")]: sec(c.ms),
      [tt("statut")]: c.error ? tt("erreur : {error}", { error: c.error }) : "OK", [tt("messages / outils")]: tt("{m} / {o} (~{n} car.)", { m: c.messages, o: c.tools, n: c.chars }),
      [tt("appels d'outils demandés")]: String(c.tool_calls), tokens: c.prompt_tokens != null ? tt("{i} en entrée, {o} en sortie", { i: c.prompt_tokens, o: c.completion_tokens ?? "?" }) : tt("(non communiqués)") },
  });
  return (
    <>
      <p className="llmp-active"><span className={`status ${d.running.length ? "on" : ""}`} /> {d.active}</p>
      {d.gpu && (
        <div className="llma-gpu">
          <span className={`gpu-state ${d.gpu.stats ? "on" : "wait"}`}><i className="gpu-dot" aria-hidden="true" />GPU (Vulkan)</span>
          {d.gpu.stats ? (
            <>
              <span><b>{d.gpu.stats.load} %</b> {tt("charge")}</span>
              {d.gpu.stats.mem_total_mb > 0 && <span><b>{d.gpu.stats.mem_used_mb}</b> / {d.gpu.stats.mem_total_mb} {tt("Mo de mémoire")}</span>}
              <span className="muted">{d.gpu.stats.name}</span>
              {gpuHist.length > 1 && (
                <svg viewBox={`0 0 ${(gpuHist.length - 1) * 4} 30`} preserveAspectRatio="none" className="sys-spark" aria-label={tt("Charge du GPU")}>
                  <polyline fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" points={gpuHist.map((v, i) => `${i * 4},${30 - (v / 100) * 30}`).join(" ")} />
                </svg>
              )}
            </>
          ) : <span className="muted">{tt("Charge non mesurable sur ce GPU (nvidia-smi ou AMD requis).")}</span>}
        </div>
      )}
      <div className="llma-stats">
        <span><b>{t.calls}</b> {tt("appels")}</span>
        <span className={t.errors ? "err" : ""}><b>{t.errors}</b> {tt("erreurs")}</span>
        <span><b>{avg ? sec(avg) : "–"}</b> {tt("en moyenne")}</span>
        {(t.prompt_tokens || t.completion_tokens) > 0 && <span><b>{Math.round((t.prompt_tokens + t.completion_tokens) / 1000)}k</b> {tt("tokens")}</span>}
        <button onClick={() => llmApi.clearActivity().then(setD)} title={tt("Remettre le journal à zéro")}>{tt("Effacer")}</button>
      </div>
      {bars.length > 0 && (
        <svg viewBox={`0 0 ${bars.length * 4} 30`} preserveAspectRatio="none" className="sys-spark" aria-label={tt("Durée des derniers appels")}>
          {bars.map((c, i) => <rect key={c.id} x={i * 4 + 0.5} width="3" y={30 - (c.ms / max) * 30} height={(c.ms / max) * 30} fill={c.error ? "#c2403a" : "currentColor"} opacity=".7" />)}
        </svg>
      )}
      {d.running.length > 0 && <h4>{tt("En cours")}</h4>}
      {d.running.map((c) => (
        <article key={c.id} className="item low llma-row"><span className="sys-name">{c.origin || tt("appel LLM")}</span><span>{sec((now - c.t) * 1000)} …</span></article>
      ))}
      <h4>{tt("Récents")}</h4>
      {!d.calls.length && <p className="muted">{tt("Aucun appel depuis le démarrage de la Gateway.")}</p>}
      {d.calls.map((c) => (
        <article key={c.id} className={`item clickable llma-row ${c.error ? "high" : c.kind === "fallback" ? "medium" : "low"}`} title={c.error || tt("Cliquer pour voir le détail")} onClick={() => detail(c)}>
          <span className="sys-name">{c.origin || tt("appel LLM")}<small className="muted"> · {kind(c.kind, tt("erreur"))}</small></span>
          <span>{hhmmss(c.t, locale)}</span><span>{sec(c.ms)}</span>
        </article>
      ))}
    </>
  );
}

```

<!-- FILE: frontend/src/LlmPanel.jsx sha256=b75013bed188c63c186abda061c6c2f36e3b9645b58d6bcd5b806d64aaaa9c03 -->
```jsx
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { llmApi } from "./api.js";
import { useT } from "./i18n.jsx";

// Présélections : toutes parlent le protocole OpenAI (/v1/models, /v1/chat/completions) ; seule l'URL change.
const OPENAI_PRESETS = [
  ["OpenAI", "https://api.openai.com/v1"], ["Ollama (local)", "http://127.0.0.1:11434/v1"], ["LM Studio (local)", "http://127.0.0.1:1234/v1"],
  ["vLLM / llama.cpp server (local)", "http://127.0.0.1:8080/v1"], ["Autre…", ""],
];
const fmtCtx = (n) => (n ? `${Math.round(n / 1000)}k` : "?");

// Panneau « Moteur LLM » (menu LLM) : local embarqué ou API compatible OpenAI. Déplaçable, fermable.
export default function LlmPanel({ onClose }) {
  const t = useT();
  const [cfg, setCfg] = useState(null); // réglage enregistré (sans clé)
  const [prov, setProv] = useState("local");
  const [url, setUrl] = useState("");
  const [key, setKey] = useState("");
  const [model, setModel] = useState("");
  const [models, setModels] = useState([]);
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [pos, setPos] = useState({ x: 40, y: 60 });
  const box = useRef();
  const M = 8;
  const clamp = (p) => ({
    x: Math.min(Math.max(M, p.x), Math.max(M, window.innerWidth - (box.current?.offsetWidth || 340) - M)),
    y: Math.min(Math.max(M, p.y), Math.max(M, window.innerHeight - (box.current?.offsetHeight || 420) - M)),
  });
  const moved = useRef(false); // l'utilisateur a déplacé la fenêtre : on ne la recentre plus
  const center = () => { const w = box.current?.offsetWidth || 340, hh = box.current?.offsetHeight || 420; setPos(clamp({ x: (window.innerWidth - w) / 2, y: (window.innerHeight - hh) / 2 })); };
  useLayoutEffect(() => { // ouverte au milieu de l'écran ; recentrée tant qu'elle n'est pas déplacée (son contenu se charge après coup)
    center();
    const ro = typeof ResizeObserver !== "undefined" && box.current ? new ResizeObserver(() => { if (!moved.current) center(); }) : null;
    ro?.observe(box.current);
    return () => ro?.disconnect();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const r = () => setPos(clamp); window.addEventListener("resize", r); return () => window.removeEventListener("resize", r); }, []);

  useEffect(() => {
    llmApi.get().then((c) => {
      setCfg(c); setProv(c.provider); setUrl(c.base_url || ""); setModel(c.model || "");
    }).catch((e) => setMsg({ kind: "err", text: e.message }));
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

  // Choisir un moteur ne fait que préparer le formulaire : l'activation se fait avec le bouton du bas (Sélectionner / Valider / Enregistrer).
  const choose = (p) => {
    setProv(p); setModels([]); setMsg({ kind: "", text: "" }); setKey("");
    if (p === "local") return;
    const sv = cfg?.saved?.[p];
    const dflt = OPENAI_PRESETS[1][1];
    setUrl(sv?.base_url || dflt); setModel(sv?.model || "");
  };
  const body = () => ({ provider: prov, base_url: url, api_key: key, model });
  const run = async (fn) => {
    setBusy(true); setMsg({ kind: "", text: "" });
    try { await fn(); } catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };

  // Enregistrement automatique dès que l'API est validée (liste des modèles chargée, modèle choisi, test réussi) :
  // rien à valider à la main, et le réglage survit au redémarrage (gateway/data/llm.json).
  const persist = async (over = {}) => {
    const c = await llmApi.save(prov === "local" ? { provider: "local" } : { ...body(), ...over });
    setCfg(c); setKey("");
    return c;
  };
  const loadModels = () => run(async () => {
    const list = await llmApi.models(body());
    setModels(list);
    if (!list.length) throw new Error(t("aucun modèle de chat renvoyé par l'API"));
    const chosen = list.some((m) => m.id === model) ? model : list[0].id; // le plus grand contexte d'abord
    setModel(chosen);
    const c = await persist({ model: chosen });
    setMsg({ kind: "ok", text: t("{n} modèle(s). API validée et enregistrée — actif : {active}", { n: list.length, active: c.active }) });
  });
  const pickModel = (id) => { setModel(id); if (cfg?.keys_set?.[prov] || key) run(async () => { const c = await persist({ model: id }); setMsg({ kind: "ok", text: t("Enregistré — actif : {active}", { active: c.active }) }); }); };
  const test = () => run(async () => {
    const r = await llmApi.test(body());
    const c = await persist();
    setMsg({ kind: "ok", text: t("Connexion OK ({ms} ms), enregistré — actif : {active}", { ms: r.latency_ms, active: c.active }) });
  });
  const save = () => run(async () => {
    const c = await persist();
    setMsg({ kind: "ok", text: t("Enregistré — actif : {active}", { active: c.active }) });
  });

  // Bouton principal : son libellé dit ce qu'il fait.
  const remote = prov !== "local";
  const isActive = cfg?.provider === prov;
  const sv = cfg?.saved?.[prov];
  const keyOk = prov === "openai" || !!cfg?.keys_set?.[prov];
  const configured = !remote || !!(sv?.base_url && sv?.model && keyOk);
  const changed = remote && (!!key.trim() || url !== sv?.base_url || model !== sv?.model);
  const engineName = prov === "openai" ? t("Compatible OpenAI") : t("LLM local");
  let mainLabel, mainAct, mainOff = false;
  if (!remote) {
    mainLabel = isActive ? t("✓ LLM local actif") : t("Sélectionner le LLM local"); mainOff = isActive;
    mainAct = () => run(async () => { const c = await llmApi.save({ provider: "local" }); setCfg(c); setMsg({ kind: "ok", text: t("Actif : {active}", { active: c.active }) }); });
  } else if (configured && !changed) {
    mainLabel = isActive ? t("✓ {name} actif", { name: engineName }) : t("Sélectionner {name}", { name: engineName }); mainOff = isActive;
    mainAct = () => run(async () => { const c = await llmApi.save({ provider: prov, base_url: sv.base_url, model: sv.model }); setCfg(c); setMsg({ kind: "ok", text: t("Actif : {active}", { active: c.active }) }); });
  } else {
    mainLabel = isActive ? (key.trim() ? t("Mettre à jour le token") : t("Enregistrer les modifications")) : t("Enregistrer et activer");
    mainOff = !url || !model;
    mainAct = save;
  }
  return (
    <div className="bgp llmp" ref={box} style={{ left: pos.x, top: pos.y }}>
      <div className="pal-bar" onPointerDown={drag} title={t("Glisser pour déplacer")}>
        <span>{t("Moteur LLM")}</span>
        <button className="pal-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
      </div>
      {cfg && <p className="llmp-active"><span className="status on" /> {t("Actif : {active}", { active: cfg.active })}</p>}
      {cfg?.env_override && <p className="err">{t("Variables LLM_BASE_URL définies au lancement : elles priment sur ce réglage.")}</p>}

      <div className="llmp-choices">
        {[["local", "Local embarqué", "Qwen 2.5 3B, hors ligne, plus lent"], ["openai", "Compatible OpenAI", "OpenAI, Ollama, LM Studio, vLLM…"]].map(([id, name, sub]) => (
          <label key={id} className={prov === id ? "on" : ""}>
            <input type="radio" name="llm" checked={prov === id} onChange={() => choose(id)} />
            <span><strong>{t(name)}</strong><small>{t(sub)}</small></span>
          </label>
        ))}
      </div>

      {remote && (
        <>
          {prov === "openai" && (
            <label className="llmp-f">{t("Préréglage")}
              <select value={OPENAI_PRESETS.find(([, u]) => u && u === url)?.[1] ?? ""} onChange={(e) => { setUrl(e.target.value); setModels([]); }}>
                {OPENAI_PRESETS.map(([n, u]) => <option key={n} value={u}>{t(n)}</option>)}
              </select>
            </label>
          )}
          <label className="llmp-f">{t("URL de l'API")}
            <input value={url} onChange={(e) => { setUrl(e.target.value); setModels([]); }} placeholder="https://…/v1" autoComplete="off" />
          </label>
          <label className="llmp-f">{t("Clé API")}
            <input type="password" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="new-password"
              placeholder={cfg?.keys_set?.[prov] ? t("✓ enregistrée ({hint}) : laisser vide pour la garder", { hint: cfg.key_hints?.[prov] || "…" }) : prov === "openai" ? t("(vide pour un serveur local)") : t("colle ta clé ici, puis clique sur le bouton du bas")} />
          </label>
          <div className="llmp-f">
            <span>{t("Modèle")}</span>
            <div className="bgp-row">
              {models.length ? (
                <select value={model} onChange={(e) => pickModel(e.target.value)}>
                  {models.map((m) => <option key={m.id} value={m.id}>{m.id} · {fmtCtx(m.context)}</option>)}
                </select>
              ) : <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={t("id du modèle")} autoComplete="off" />}
              <button onClick={loadModels} disabled={busy || !url}>{t("Charger la liste")}</button>
            </div>
          </div>
          <div className="bgp-row">
            <button onClick={test} disabled={busy || !configured || changed} title={configured && !changed ? t("Tester la connexion avec le réglage enregistré") : t("Enregistre d'abord le réglage pour activer le test")}>{t("Tester")}</button>
          </div>
        </>
      )}
      <button className="llmp-save" onClick={mainAct} disabled={busy || mainOff}>{busy ? <span className="spin" style={{ display: "inline-block" }}>↻</span> : mainLabel}</button>
      {msg.text && <p className={msg.kind === "err" ? "err" : "muted"}>{msg.text}</p>}
      {cfg?.local && <LocalSection cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />}
      {cfg && cfg.provider !== "local" && (
        <label className="llmp-toggle" title={t("Si le LLM distant ne répond pas, bascule sur le modèle local embarqué. Désactivé : le modèle local n'est jamais chargé (économie de RAM et de CPU).")}>
          <input type="checkbox" checked={!!cfg.local_fallback} disabled={busy}
            onChange={(e) => run(async () => { const c = await llmApi.save({ local_fallback: e.target.checked }); setCfg(c); setMsg({ kind: "ok", text: c.local_fallback ? t("LLM local de secours activé.") : t("LLM local désactivé : le LLM distant est seul utilisé.") }); })} />
          <span>{t("LLM local de secours")} <em>{cfg.local_fallback ? "ON" : "OFF"}</em><small>{t("OFF : le modèle embarqué n'est pas chargé tant que le LLM distant est actif")}</small></span>
        </label>
      )}
      {cfg && <RefreshSection cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />}
      <p className="muted llmp-note">{t("Les réglages valides sont enregistrés automatiquement. La clé est stockée dans gateway/data/llm.json (droits 600, hors git) et n'est jamais renvoyée à l'interface. Le modèle doit gérer les outils (tool calling).")}</p>
    </div>
  );
}

// Modèle du LLM embarqué (3B qualité / 1.5B rapide, téléchargé à la demande) et accélération GPU Vulkan.
function LocalSection({ cfg, setCfg, busy, run, setMsg }) {
  // (threads : voir ThreadsRow)
  const t = useT();
  const L = cfg.local, dl = L.download, gpu = L.gpu;
  // Pendant un téléchargement : on relit l'état toutes les 1,5 s ; à la fin le modèle choisi s'active tout seul.
  useEffect(() => {
    if (!dl.running) return;
    const id = setInterval(() => llmApi.get().then(setCfg).catch(() => {}), 1500);
    return () => clearInterval(id);
  }, [dl.running]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = dl.total ? Math.round((dl.done / dl.total) * 100) : 0;
  const choose = (id) => run(async () => {
    const c = await llmApi.save({ local_model: id });
    setCfg(c);
    const m = c.local.models.find((x) => x.id === id);
    setMsg({ kind: "ok", text: m?.present ? t("Modèle local : {label}. Rechargé à la prochaine demande.", { label: m.label }) : t("Téléchargement de {label} (~{mb} Mo)…", { label: m?.label, mb: m?.mb }) });
  });
  const toggleGpu = (on) => run(async () => {
    const c = await llmApi.save({ local_gpu: on });
    setCfg(c);
    setMsg({ kind: "ok", text: !on ? t("Accélération GPU désactivée.") : c.local.gpu.supported ? t("Accélération GPU activée à chaud (rechargement à la prochaine demande).") : t("Le build actuel est CPU seul : recompilation Vulkan nécessaire, voir ci-dessous.") });
  });
  return (
    <div className="llmp-local">
      <h4>{t("LLM local embarqué")}</h4>
      {L.models.map((m) => (
        <label key={m.id} className={`llmp-model ${L.model === m.id ? "on" : ""}`}>
          <input type="radio" name="localmodel" checked={L.model === m.id} disabled={busy || dl.running} onChange={() => choose(m.id)} />
          <span>{m.label} <small>{m.present ? t("✓ installé") : t("à télécharger (~{mb} Mo)", { mb: m.mb })}</small></span>
        </label>
      ))}
      {dl.running && <div className="llmp-dl"><div style={{ width: `${pct}%` }} /><span>{t("Téléchargement {pct} % ({done} / {total} Mo)", { pct, done: Math.round(dl.done / 1048576), total: Math.round(dl.total / 1048576) })}</span></div>}
      {dl.error && !dl.running && <p className="err">{t("Téléchargement : {error}", { error: dl.error })} <button onClick={() => run(async () => setCfg(await llmApi.download(L.model)))}>{t("Réessayer")}</button></p>}
      <ThreadsRow cfg={cfg} setCfg={setCfg} busy={busy} run={run} setMsg={setMsg} />
      {gpu.available !== false && <label className="llmp-toggle" title={t("Délègue le calcul au GPU (Intel Iris Xe, AMD, NVIDIA) via Vulkan : plus rapide à lire les longs prompts.")}>
        <input type="checkbox" checked={gpu.wanted} disabled={busy} onChange={(e) => toggleGpu(e.target.checked)} />
        <span>{t("Accélération GPU (Vulkan)")} <em className={`gpu-state ${gpu.active ? "on" : gpu.wanted ? "wait" : "off"}`}><i className="gpu-dot" aria-hidden="true" />{gpu.active ? t("ACTIF") : gpu.wanted ? t("EN ATTENTE") : "OFF"}</em>
          <small>{gpu.supported ? t("Ce build de llama.cpp gère le GPU : appliqué à chaud.") : t("Ce build de llama.cpp est CPU seul.")}</small></span>
      </label>}
      {gpu.active && <button type="button" className="llmp-gpu-stop" disabled={busy} onClick={() => toggleGpu(false)}>{t("Arrêter l'accélération GPU")}</button>}
      {gpu.available === false && <p className="muted">{t("Windows : le LLM local tourne sur le processeur (pas d'accélération GPU Vulkan).")}</p>}
      {gpu.needs_restart && (
        <div className="llmp-restart">
          <p>{t("Le llama.cpp installé est un build CPU seul : redémarrer ne suffit pas. Il faut le recompiler avec Vulkan (./install.sh --vulkan, paquets libvulkan-dev et glslc requis), puis redémarrer l'application. La pastille passe au vert quand le GPU est actif.")}</p>
          <button onClick={() => window.dashboard?.relaunch?.()}>{t("Redémarrer maintenant")}</button>
        </div>
      )}
    </div>
  );
}

// Threads du LLM local : 0 = auto (cœurs - 2), borné entre 1 et le nombre de cœurs de la machine. Rechargement à chaud.
function ThreadsRow({ cfg, setCfg, busy, run, setMsg }) {
  const t = useT();
  const th = cfg.local.threads;
  const [v, setV] = useState(th.value || th.effective);
  useEffect(() => setV(th.value || th.effective), [th.value, th.effective]);
  const commit = (n) => run(async () => {
    const c = await llmApi.save({ local_threads: n });
    setCfg(c);
    setMsg({ kind: "ok", text: n ? t("{n} thread(s) pour le LLM local (rechargé à la prochaine demande).", { n }) : t("Threads en automatique ({n}).", { n: c.local.threads.auto }) });
  });
  return (
    <div className="llmp-threads" title={t("Moins de threads = machine plus fluide mais calcul plus long. Maximum : le nombre de cœurs ({max}).", { max: th.max })}>
      <label>{t("Threads CPU du LLM")} <em>{th.env ? t("imposé par LLM_THREADS : {n}", { n: th.effective }) : th.value ? v : t("auto ({n})", { n: th.auto })}</em></label>
      <div className="bgp-row">
        <input type="range" min="1" max={th.max} value={v} disabled={busy || th.env} onChange={(e) => setV(Number(e.target.value))} onPointerUp={() => v !== (th.value || 0) && commit(v)} onKeyUp={() => v !== (th.value || 0) && commit(v)} />
        <button disabled={busy || th.env || !th.value} onClick={() => commit(0)}>{t("Auto")}</button>
      </div>
      <small className="muted">{t("1 à {max} (cœurs de la machine)", { max: th.max })}</small>
    </div>
  );
}

// Délai d'actualisation automatique par défaut des tuiles (skills, MCP, agenda) sans réglage propre : 0 = manuel.
function RefreshSection({ cfg, setCfg, busy, run, setMsg }) {
  const t = useT();
  const [v, setV] = useState(cfg.refresh_default);
  useEffect(() => setV(cfg.refresh_default), [cfg.refresh_default]);
  const commit = (n) => run(async () => {
    const c = await llmApi.save({ refresh_default: n });
    setCfg(c);
    setMsg({ kind: "ok", text: n ? t("Actualisation automatique par défaut : toutes les {n} min.", { n }) : t("Actualisation automatique par défaut : manuelle (↻).") });
  });
  const ok = Math.max(0, Math.min(1440, Number(v) || 0));
  return (
    <label className="llmp-f" title={t("S'applique aux tuiles sans réglage propre. Chaque tuile garde son propre délai si tu le modifies. 0 = manuel (bouton ↻).")}>
      {t("Actualisation auto par défaut des tuiles (min, 0 = manuel)")}
      <input type="number" min="0" max="1440" value={v} disabled={busy} onChange={(e) => setV(e.target.value)} onBlur={() => ok !== cfg.refresh_default && commit(ok)} onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()} />
    </label>
  );
}

```

<!-- FILE: frontend/src/MailTile.jsx sha256=b3f242a6cfd105cb94b3352670a655be0df741c67e942c4bf8f8b0a55d398f0c -->
```jsx
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mail } from "./api.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { useT, useI18n } from "./i18n.jsx";

// Client mail. Mise en page dynamique selon la taille de la tuile :
//   étroite  : un seul volet (liste, puis message, puis retour) ; moyenne : liste | message ; large : dossiers | liste | message.
const EMPTY = { name: "", email: "", password: "", protocol: "imap", in_host: "", in_port: "", in_ssl: true, smtp_host: "", smtp_port: "", smtp_security: "starttls", username: "", download: false };
const fdate = (iso, locale) => {
  if (!iso) return "";
  const d = new Date(iso), now = new Date();
  return d.toDateString() === now.toDateString() ? d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" }) : d.toLocaleDateString(locale, { day: "2-digit", month: "short" });
};

function useWidth(ref) {
  const [size, setSize] = useState({ w: 600, h: 400 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return size;
}

function AccountForm({ initial, onDone, onCancel }) {
  const t = useT();
  const [f, setF] = useState({ ...EMPTY, ...initial, password: "" });
  const [touched, setTouched] = useState({});
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const editing = !!initial?.id;
  const set = (k, v) => { setF((p) => ({ ...p, [k]: v })); setTouched((x) => ({ ...x, [k]: true })); };
  // Suggestion des serveurs d'après le domaine de l'adresse, tant que le champ n'a pas été modifié à la main.
  const domain = f.email.split("@")[1] || "";
  const sugIn = domain && `${f.protocol === "imap" ? "imap" : "pop"}.${domain}`;
  const sugSmtp = domain && `smtp.${domain}`;
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const body = { ...f, in_host: f.in_host || sugIn, smtp_host: f.smtp_host || sugSmtp };
    try {
      onDone(editing ? await mail.updateAccount(initial.id, body) : await mail.addAccount(body));
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form className="mail-form" onSubmit={submit}>
      <h4>{editing ? t("Modifier le compte") : t("Nouveau compte mail")}</h4>
      <label>{t("Adresse e-mail")}<input type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="prenom@fai.fr" /></label>
      <label>{t("Mot de passe")}<input type="password" required={!editing} value={f.password} onChange={(e) => set("password", e.target.value)} placeholder={editing ? t("(inchangé si vide)") : ""} autoComplete="off" /></label>
      <label>{t("Identifiant")}<input value={f.username} onChange={(e) => set("username", e.target.value)} placeholder={t("(par défaut : l'adresse)")} /></label>
      <div className="mail-seg">
        <label><input type="radio" checked={f.protocol === "imap"} onChange={() => set("protocol", "imap")} /> IMAP</label>
        <label><input type="radio" checked={f.protocol === "pop3"} onChange={() => set("protocol", "pop3")} /> POP3</label>
      </div>
      <div className="mail-grid">
        <label>{t("Serveur {proto}", { proto: f.protocol === "imap" ? "IMAP" : "POP3" })}<input value={f.in_host} onChange={(e) => set("in_host", e.target.value)} placeholder={sugIn || "imap.fai.fr"} /></label>
        <label>{t("Port")}<input value={f.in_port} onChange={(e) => set("in_port", e.target.value)} placeholder={f.in_ssl ? (f.protocol === "imap" ? "993" : "995") : (f.protocol === "imap" ? "143" : "110")} inputMode="numeric" /></label>
      </div>
      <label className="mail-chk"><input type="checkbox" checked={f.in_ssl} onChange={(e) => set("in_ssl", e.target.checked)} /> {t("Connexion chiffrée (SSL/TLS)")}</label>
      <div className="mail-grid">
        <label>{t("Serveur SMTP (envoi)")}<input value={f.smtp_host} onChange={(e) => set("smtp_host", e.target.value)} placeholder={sugSmtp || "smtp.fai.fr"} /></label>
        <label>{t("Port")}<input value={f.smtp_port} onChange={(e) => set("smtp_port", e.target.value)} placeholder="587" inputMode="numeric" /></label>
      </div>
      <label>{t("Sécurité SMTP")}
        <select value={f.smtp_security} onChange={(e) => set("smtp_security", e.target.value)}>
          <option value="starttls">STARTTLS (587)</option><option value="ssl">SSL/TLS (465)</option><option value="none">{t("Aucune (25)")}</option>
        </select>
      </label>
      {f.protocol === "pop3" && (
        <label className="mail-chk"><input type="checkbox" checked={!!f.download} onChange={(e) => set("download", e.target.checked)} />
          {t("Rapatrier les mails (copie locale puis suppression sur le serveur). Décoché : lecture directe sur le serveur, rien n'est copié.")}</label>
      )}
      <p className="muted">{t("Le compte (serveurs, adresse, identifiant, mot de passe) est enregistré uniquement dans le coffre chiffré. La connexion est testée avant l'enregistrement.")}</p>
      {err && <p className="err">{err}</p>}
      <div className="mail-actions">
        <button className="primary" disabled={busy}>{busy ? t("Test de connexion…") : t("Enregistrer")}</button>
        {onCancel && <button type="button" onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </form>
  );
}

function Compose({ account, base, onClose, onSent }) {
  const t = useT();
  const [f, setF] = useState({ to: base?.to || "", cc: "", bcc: "", subject: base?.subject || "", body: base?.body || "" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [more, setMore] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    try { await mail.send({ account, ...f, in_reply_to: base?.inReplyTo }); onSent(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="mail-compose" onSubmit={send}>
      <input required value={f.to} onChange={on("to")} placeholder={t("À (séparer par des virgules)")} />
      {more && <><input value={f.cc} onChange={on("cc")} placeholder="Cc" /><input value={f.bcc} onChange={on("bcc")} placeholder={t("Cci")} /></>}
      <input value={f.subject} onChange={on("subject")} placeholder={t("Objet")} />
      <textarea value={f.body} onChange={on("body")} placeholder={t("Message")} />
      {err && <p className="err">{err}</p>}
      <div className="mail-actions">
        <button className="primary" disabled={busy}>{busy ? t("Envoi…") : t("Envoyer")}</button>
        <button type="button" onClick={() => setMore(!more)}>{t("Cc/Cci")}</button>
        <button type="button" onClick={onClose}>{t("Annuler")}</button>
      </div>
    </form>
  );
}

export default function MailTile({ account, onAccount }) {
  const t = useT();
  const { locale } = useI18n();
  const pulse = useRefreshPulse();
  const root = useRef(null);
  const { w } = useWidth(root);
  const mode = w < 520 ? "narrow" : w < 900 ? "mid" : "wide";
  const [accounts, setAccounts] = useState(null);
  const [form, setForm] = useState(null); // null | { initial? }
  const [folders, setFolders] = useState([]);
  const [folder, setFolder] = useState("INBOX");
  const [list, setList] = useState({ total: 0, messages: [] });
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(null); // uid ouvert
  const [msg, setMsg] = useState(null);
  const [compose, setCompose] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const acc = accounts?.find((a) => a.id === account); // pas de repli sur le 1er compte : une tuile neuve propose le choix
  const accId = acc?.id;

  useEffect(() => { // les comptes sont dans le coffre : rechargés quand il est (dé)verrouillé
    const reload = () => mail.accounts().then((a) => { setAccounts(a); setErr(""); }).catch((e) => { setAccounts([]); setErr(e.message); });
    reload();
    window.addEventListener("vault-changed", reload);
    return () => window.removeEventListener("vault-changed", reload);
  }, []);

  const load = useCallback(async (offset = 0, append = false) => {
    if (!accId) return;
    setBusy(true); setErr("");
    try {
      const r = await mail.messages(accId, folder, offset, q);
      setList((p) => (append ? { total: r.total, messages: [...p.messages, ...r.messages] } : r));
      if (!append) pulse();
    } catch (e) { setErr(e.message); } finally { setBusy(false); }
  }, [accId, folder, q]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { // changement de compte : dossiers + boîte de réception
    if (!accId) return;
    setFolder("INBOX"); setSel(null); setMsg(null); setList({ total: 0, messages: [] });
    mail.folders(accId).then(setFolders).catch((e) => setErr(e.message));
  }, [accId]);
  useEffect(() => { const h = setTimeout(() => load(), q ? 400 : 0); return () => clearTimeout(h); }, [load, q]);
  useEffect(() => { // relève périodique (1 min) quand la tuile est visible, hors saisie en cours
    const id = setInterval(() => { if (!document.hidden && !q && !compose) load(); }, 60000);
    return () => clearInterval(id);
  }, [load, q, compose]);

  const open = async (uid) => {
    setSel(uid); setMsg(null); setCompose(null); setErr("");
    try {
      setMsg(await mail.message(accId, folder, uid));
      setList((p) => ({ ...p, messages: p.messages.map((m) => (m.uid === uid ? { ...m, seen: true } : m)) }));
    } catch (e) { setErr(e.message); }
  };
  const act = async (fn, after) => { setErr(""); try { await fn(); after?.(); } catch (e) { setErr(e.message); } };
  const del = () => act(() => mail.remove(accId, folder, sel), () => { setList((p) => ({ total: p.total - 1, messages: p.messages.filter((m) => m.uid !== sel) })); setSel(null); setMsg(null); });
  const toggleSeen = () => act(() => mail.flag(accId, folder, sel, "seen", false), () => { setList((p) => ({ ...p, messages: p.messages.map((m) => (m.uid === sel ? { ...m, seen: false } : m)) })); setSel(null); setMsg(null); });
  const star = (m) => act(() => mail.flag(accId, folder, m.uid, "flagged", !m.flagged), () => setList((p) => ({ ...p, messages: p.messages.map((x) => (x.uid === m.uid ? { ...x, flagged: !x.flagged } : x)) })));
  const move = (to) => to && act(() => mail.move(accId, folder, sel, to), () => { setList((p) => ({ total: p.total - 1, messages: p.messages.filter((m) => m.uid !== sel) })); setSel(null); setMsg(null); });
  const sync = () => act(async () => { setBusy(true); try { await mail.sync(accId); } finally { setBusy(false); } }, () => load());
  const reply = (all) => setCompose({
    to: msg.from_addr ? `${msg.from} <${msg.from_addr}>` : "", subject: /^re:/i.test(msg.subject) ? msg.subject : `Re: ${msg.subject}`, inReplyTo: msg.message_id,
    body: `\n\n${t("— Le {date}, {from} a écrit :", { date: new Date(msg.date).toLocaleString(locale), from: msg.from })}\n${(msg.text || "").split("\n").map((l) => "> " + l).join("\n")}`, all,
  });
  const forward = () => setCompose({ to: "", subject: `Fwd: ${msg.subject}`, body: `\n\n${t("— Message transféré —")}\n${t("De : {from}", { from: `${msg.from} <${msg.from_addr}>` })}\n${t("Objet : {subject}", { subject: msg.subject })}\n\n${msg.text || ""}` });

  if (!accounts) return <div ref={root} className="mail">{t("Chargement…")}</div>;
  const formState = form || (!accounts.length ? {} : null); // aucun compte : formulaire direct (pas d'attente d'effet)
  if (formState) {
    return (
      <div ref={root} className="mail">
        <AccountForm initial={formState.initial} onCancel={accounts.length ? () => setForm(null) : null}
          onDone={(a) => { setAccounts((l) => [...l.filter((x) => x.id !== a.id), a]); onAccount(a.id); setForm(null); }} />
      </div>
    );
  }

  if (!acc) {
    return (
      <div ref={root} className="mail">
        <div className="mail-form">
          <h4>{t("Client mail")}</h4>
          <p className="muted">{t("Quel compte afficher dans cette tuile ?")}</p>
          {accounts.map((a) => (
            <div key={a.id} className="mail-actions">
              <button type="button" style={{ flex: 1 }} onClick={() => onAccount(a.id)}>{a.name}</button>
              <button type="button" title={t("Modifier IMAP/POP/SMTP, identifiants…")} onClick={() => setForm({ initial: a })}>⚙</button>
            </div>
          ))}
          <button type="button" className="primary" onClick={() => setForm({})}>{t("+ Nouveau compte")}</button>
        </div>
      </div>
    );
  }
  const showList = mode !== "narrow" || (!sel && !compose);
  const showRead = mode !== "narrow" || sel || compose;
  const trash = folders.find((f) => f.special === "trash");
  const reader = compose ? (
    <Compose account={accId} base={compose} onClose={() => setCompose(null)} onSent={() => { setCompose(null); if (folders.find((f) => f.special === "sent")?.name === folder) load(); }} />
  ) : msg ? (
    <article className="mail-read">
      <div className="mail-tools">
        {mode === "narrow" && <button onClick={() => { setSel(null); setMsg(null); }}>{t("← Retour")}</button>}
        <button onClick={() => reply()}>{t("Répondre")}</button>
        <button onClick={forward}>{t("Transférer")}</button>
        <button onClick={toggleSeen} title={t("Marquer comme non lu")}>{t("Non lu")}</button>
        {acc.protocol === "imap" && folders.length > 1 && (
          <select value="" onChange={(e) => move(e.target.value)} title={t("Déplacer vers…")}><option value="">{t("Déplacer…")}</option>
            {folders.filter((f) => f.name !== folder).map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}</select>
        )}
        <button className="danger" onClick={del} title={trash && trash.name !== folder ? t("Vers la corbeille") : t("Supprimer définitivement")}>{t("Supprimer")}</button>
      </div>
      <h3>{msg.subject}</h3>
      <p className="mail-meta">{t("De :")} {msg.from} &lt;{msg.from_addr}&gt;<br />{t("À :")} {msg.to}{msg.cc && <><br />Cc : {msg.cc}</>}<br />{msg.date && new Date(msg.date).toLocaleString(locale)}</p>
      {msg.attachments.length > 0 && <p className="mail-att">📎 {msg.attachments.map((a) => `${a.name} (${t("{n} Ko", { n: Math.max(1, Math.round(a.size / 1024)) })})`).join(", ")}</p>}
      <pre className="mail-text">{msg.text || t("(message vide)")}</pre>
    </article>
  ) : sel ? <p className="muted">{t("Chargement…")}</p> : <p className="muted mail-empty">{t("Sélectionne un message")}</p>;

  return (
    <div ref={root} className={`mail ${mode}`}>
      <div className="mail-top">
        <select value={accId} onChange={(e) => onAccount(e.target.value)} title={t("Compte")}>{accounts.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>
        <button onClick={() => setCompose({})} className="primary">{t("Écrire")}</button>
        <button onClick={() => (acc.download ? sync() : load())} disabled={busy} title={acc.download ? t("Relever (rapatrier) les nouveaux mails") : t("Actualiser")}><span className={busy ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        <button onClick={() => setForm({ initial: acc })} title={t("Modifier IMAP/POP/SMTP, identifiants…")}>⚙ {t("Réglages")}</button>
        <button onClick={() => setForm({})} title={t("Ajouter un compte")}>+</button>
        <button className="danger" title={t("Retirer ce compte (les mails restent sur le serveur)")}
          onClick={() => { if (confirm(t("Retirer le compte {name} du Dashboard ? Les mails sur le serveur ne sont pas touchés.", { name: acc.name }))) act(() => mail.removeAccount(accId), () => setAccounts((l) => l.filter((a) => a.id !== accId))); }}>−</button>
      </div>
      {err && <p className="err mail-err">{err}</p>}
      <div className="mail-panes">
        {mode === "wide" && (
          <nav className="mail-folders">
            {folders.map((f) => <button key={f.name} className={f.name === folder ? "on" : ""} onClick={() => { setFolder(f.name); setSel(null); setMsg(null); }}>{f.label}</button>)}
          </nav>
        )}
        {showList && (
          <div className="mail-list">
            {mode !== "wide" && folders.length > 1 && (
              <select value={folder} onChange={(e) => { setFolder(e.target.value); setSel(null); setMsg(null); }}>{folders.map((f) => <option key={f.name} value={f.name}>{f.label}</option>)}</select>
            )}
            <input className="mail-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher…")} />
            {list.messages.map((m) => (
              <div key={m.uid} className={`mail-row ${m.seen ? "" : "unread"} ${m.uid === sel ? "on" : ""}`} onClick={() => open(m.uid)}>
                <button className={`star ${m.flagged ? "on" : ""}`} onClick={(e) => { e.stopPropagation(); star(m); }} title={t("Suivi")}>{m.flagged ? "★" : "☆"}</button>
                <span className="mr-from">{m.from}</span><span className="mr-date">{fdate(m.date, locale)}</span>
                <span className="mr-subj">{m.subject}</span>
              </div>
            ))}
            {!busy && !list.messages.length && !err && <p className="muted mail-empty">{t("Aucun message")}</p>}
            {list.messages.length < list.total && <button className="mail-more" disabled={busy} onClick={() => load(list.messages.length, true)}>{t("Plus ({n})", { n: list.total - list.messages.length })}</button>}
          </div>
        )}
        {showRead && <div className="mail-reader">{reader}</div>}
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/McpAddTile.jsx sha256=3717509fcfde2a521ebf9e0087a021974675cbebd6e662b613f2cbe02fbf25e2 -->
```jsx
import { useEffect, useState } from "react";
import { mcpAdmin } from "./api.js";
import { useT } from "./i18n.jsx";

const EMPTY = { kind: "local", name: "", path: "", entry: "", command: "", args: "", url: "", transport: "", venv: "shared", install: true, env: "" };

// « KEY=valeur » par ligne -> objet
const parseEnv = (txt) => Object.fromEntries(txt.split("\n").map((l) => l.trim()).filter((l) => l && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1)]));

// Ajout d'un MCP : 1) on décrit (dossier local / commande stdio / URL IP:port), 2) « Valider » le lance pour de vrai et liste ses outils,
// 3) « Intégrer » le copie dans le projet (local), l'écrit dans l'agrégateur et vérifie qu'il est actif. Prise en compte à chaud.
export default function McpAddTile() {
  const t = useT();
  const [f, setF] = useState(EMPTY);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [probe, setProbe] = useState(null);   // résultat de « Valider » pour la saisie courante
  const [done, setDone] = useState(null);
  const [list, setList] = useState([]);
  const set = (p) => { setF((x) => ({ ...x, ...p })); setProbe(null); setDone(null); };
  const refresh = () => mcpAdmin.info().then(setList).catch(() => {});
  useEffect(() => { refresh(); }, []);

  const spec = () => ({ ...f, env: parseEnv(f.env), transport: f.transport || undefined });
  const slug = /^[a-z0-9][a-z0-9_-]{1,39}$/.test(f.name);
  const filled = slug && (f.kind === "local" ? f.path.trim() : f.kind === "command" ? f.command.trim() : f.url.trim());

  const validate = async () => {
    setBusy("validate"); setErr(""); setDone(null);
    try { setProbe(await mcpAdmin.validate(spec())); } catch (e) { setProbe(null); setErr(e.message); } finally { setBusy(""); }
  };
  const integrate = async () => {
    setBusy("add"); setErr("");
    try {
      const r = await mcpAdmin.add(spec());
      setDone(r); setProbe(null); setF(EMPTY); refresh();
      window.dispatchEvent(new CustomEvent("mcp-added", { detail: r.name }));
    } catch (e) { setErr(e.message); } finally { setBusy(""); }
  };
  const remove = async (name) => {
    if (!window.confirm(t("Supprimer le MCP « {name} » du projet ? Son dossier est effacé.", { name }))) return;
    try { await mcpAdmin.remove(name); window.dispatchEvent(new CustomEvent("mcp-removed", { detail: name })); refresh(); } catch (e) { setErr(e.message); }
  };

  const venvLabel = { shared: t("venv partagé"), own: t("venv propre"), none: t("sans venv"), remote: t("distant (pas de venv)") };
  const transLabel = (m) => (m.transport === "stdio" ? "stdio" : `${m.transport === "sse" ? "SSE" : "HTTP"} · ${m.url}`);

  return (
    <div className="sg">
      <div className="sg-row">
        {[["local", t("Dossier local")], ["command", t("Commande stdio")], ["url", t("IP : port (URL)")]].map(([k, l]) => (
          <label key={k} className="sg-tool"><input type="radio" checked={f.kind === k} onChange={() => set({ kind: k })} /> {l}</label>
        ))}
      </div>
      <p className="muted">
        {f.kind === "local" && t("Le dossier est COPIÉ dans le projet (mcp-one4all/Add-on-Mcp-Rag/<nom>) : intégration définitive, incluse dans les sauvegardes. Lancé en stdio.")}
        {f.kind === "command" && t("Commande déjà installée (npx, uvx, binaire…) lancée en stdio : rien n'est copié, seule la commande est mémorisée.")}
        {f.kind === "url" && t("Serveur MCP déjà à l'écoute sur une adresse IP:port (streamable-http ou SSE) : rien n'est copié, seule l'URL est mémorisée.")}
      </p>
      <label>{t("Nom (minuscules, chiffres, tiret)")}
        <input value={f.name} onChange={(e) => set({ name: e.target.value.toLowerCase() })} placeholder="mon-mcp" maxLength={40} />
        {f.name && !slug && <small className="err">{t("2 à 40 caractères : a-z, 0-9, tiret, souligné")}</small>}
      </label>

      {f.kind === "local" && <>
        <label>{t("Chemin du dossier")}<input value={f.path} onChange={(e) => set({ path: e.target.value })} placeholder="/home/moi/projets/mon-mcp" /></label>
        <div className="sg-grid">
          <label>{t("Fichier de démarrage (auto si vide)")}<input value={f.entry} onChange={(e) => set({ entry: e.target.value })} placeholder="server.py" /></label>
          <label>{t("Arguments (optionnel)")}<input value={f.args} onChange={(e) => set({ args: e.target.value })} /></label>
        </div>
        <label>{t("Environnement Python")}
          <select value={f.venv} onChange={(e) => set({ venv: e.target.value })}>
            <option value="shared">{t("Venv partagé de l'agrégateur (fastmcp déjà présent)")}</option>
            <option value="own">{t("Venv propre au MCP (créé dans son dossier)")}</option>
            <option value="none">{t("Aucun (Node, binaire) : lancé tel quel")}</option>
          </select>
        </label>
        {f.venv !== "none" && <label className="sg-tool"><input type="checkbox" checked={f.install} onChange={(e) => set({ install: e.target.checked })} /> {t("Installer requirements.txt (propre : crée le venv ; partagé : pip dans le venv commun)")}</label>}
      </>}
      {f.kind === "command" && (
        <div className="sg-grid">
          <label>{t("Commande")}<input value={f.command} onChange={(e) => set({ command: e.target.value })} placeholder="npx" /></label>
          <label>{t("Arguments")}<input value={f.args} onChange={(e) => set({ args: e.target.value })} placeholder="-y @modelcontextprotocol/server-memory" /></label>
        </div>
      )}
      {f.kind === "url" && (
        <div className="sg-grid">
          <label>{t("URL")}<input value={f.url} onChange={(e) => set({ url: e.target.value })} placeholder="http://127.0.0.1:8791/mcp" /></label>
          <label>{t("Protocole")}
            <select value={f.transport} onChange={(e) => set({ transport: e.target.value })}>
              <option value="">{t("Auto (SSE si l'URL finit par /sse)")}</option><option value="http">streamable-http</option><option value="sse">SSE</option>
            </select>
          </label>
        </div>
      )}
      <label>{t("Variables d'environnement (KEY=valeur, une par ligne)")}
        <textarea style={{ minHeight: 60 }} value={f.env} onChange={(e) => set({ env: e.target.value })} spellCheck={false} placeholder="API_TOKEN=…" />
      </label>

      {err && <p className="err" style={{ whiteSpace: "pre-wrap" }}>{err}</p>}
      {probe && <p className="sg-ok">{t("MCP valide : {n} outil(s) — {tools}", { n: probe.tools.length, tools: probe.tools.map((x) => x.name).join(", ") })}</p>}
      {done && <p className="sg-ok">{t("MCP « {name} » intégré et validé ({n} outils). Il est dans le menu + (section MCP) ; la Gateway le prend en compte à chaud.", { name: done.name, n: done.tools.length })}</p>}
      {busy === "add" && <p className="muted">{t("Copie, dépendances puis test dans le dossier définitif : cela peut prendre jusqu'à une minute (ne ferme pas la tuile).")}</p>}
      <div className="sg-row">
        <button type="button" disabled={!filled || !!busy} onClick={validate}>{busy === "validate" ? t("Test en cours…") : t("1. Valider (lancer et lister les outils)")}</button>
        <button type="button" className="primary" disabled={!filled || !probe || !!busy} onClick={integrate}>{busy === "add" ? t("Intégration…") : t("2. Intégrer à la Gateway")}</button>
      </div>

      <h4>{t("MCP intégrés ({n})", { n: list.length })}</h4>
      <p className="muted">{t("Transport : stdio (processus lancé par l'agrégateur) ou HTTP/SSE (serveur à l'écoute IP:port). Venv : partagé, propre au MCP, ou aucun.")}</p>
      {list.map((m) => (
        <div key={m.name} className="sg-row mcp-info" title={m.command || m.url}>
          <code>{m.name}</code>
          <span className="muted">{transLabel(m)} · {venvLabel[m.venv] || m.venv} · {m.added ? t("ajouté") : t("fourni")}</span>
          <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("mcp-added", { detail: m.name }))} title={t("Remettre dans le menu + (section MCP)")}>＋</button>
          {m.added && <button type="button" onClick={() => remove(m.name)} title={t("Supprimer du projet")}>🗑</button>}
        </div>
      ))}
    </div>
  );
}

```

<!-- FILE: frontend/src/McpTile.jsx sha256=7baf035cbb1b09fce4078731bd33c9e7ff2683f9a9cbc26f6101eee6f4e3d618 -->
```jsx
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { asleep, whenAwake } from "./sleep.js";
import { resultTrigger } from "./alertRules.js";
import { Linkify, findLink, openExternal } from "./links.jsx";
import { getMcps, mcpAsk, mcpCreds } from "./api.js";
import { useEffect, useRef, useState } from "react";
import useLlm from "./useLlm.js";
import { enqueueLlm } from "./llmQueue.js";
import { useT } from "./i18n.jsx";
import { notify, newSince } from "./notify.js";
import { getRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";

// Zone de demande d'une tuile MCP. Le prompt validé est ENREGISTRÉ dans la tuile (`saved` = { text, rewritten, limit, allowWrite }) :
// il devient le prompt par défaut, relancé à chaque démarrage (sauf s'il autorise des modifications : lancement manuel).
// Il se modifie comme à la création : texte libre -> reformulation -> validation.
function Ask({ onProblem, rules, mcp, tileId, saved, onSave, onOpenDetail, onItems }) {
  const t = useT();
  const pulse = useRefreshPulse();
  const [editing, setEditing] = useState(!saved?.rewritten);
  const [text, setText] = useState(""); // saisie brute d'une première demande (jamais enregistrée)
  const [rewritten, setRewritten] = useState(saved?.rewritten || ""); // = le prompt par défaut, enregistré automatiquement
  const [allowWrite, setAllowWrite] = useState(!!saved?.allowWrite);
  const [limit, setLimit] = useState(saved?.limit || 10);
  const [refresh, setRefresh] = useState(saved?.refresh ?? getRefreshDefault()); // minutes entre deux relances automatiques (0 = manuel)
  const [ranAt, setRanAt] = useState(0); // epoch (s) de la dernière exécution ou du résultat en cache
  const [now, setNow] = useState(Date.now());
  const [phase, setPhase] = useState("idle"); // idle | rewriting | running | done
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const { active: engine, fallback } = useLlm(); // LLM utilisé : suit le choix du menu LLM (local, autre)
  const busy = phase === "rewriting" || phase === "running" || phase === "queued";
  const lastSig = useRef(""); // dernière signature de déclencheur (une alerte par changement)
  const rulesRef = useRef(rules); rulesRef.current = rules;
  const queued = useRef(false); // une demande de cette tuile attend déjà son tour

  // Enregistre le prompt courant comme défaut de la tuile (l'ancien est simplement remplacé).
  const save = (over = {}) => onSave({ rewritten, limit, allowWrite, refresh, ...over });
  const authFailure = (msg) => /\b(401|403)\b|unauthori|forbidden|authentification|identifiants?/i.test(msg || "");

  // maxAge (s) : au démarrage, un résultat de moins de `refresh` minutes est repris du cache (pas d'appel au LLM).
  // Toute exécution passe par la file FIFO globale (llmQueue) : une seule requête LLM à la fois, dans l'ordre d'arrivée.
  const execute = (req, write, lim, maxAge = 0) => {
    if (queued.current) return Promise.resolve();
    queued.current = true;
    setPhase("queued"); setError("");
    return enqueueLlm(async () => { queued.current = false; await runNow(req, write, lim, maxAge); });
  };
  const runNow = async (req, write, lim, maxAge = 0) => {
    setPhase("running"); setError(""); setResult(null); // efface l'ancien message (ex. « L'action a échoué »)
    try {
      const r = await mcpAsk.run(mcp, req, write, lim, tileId, maxAge);
      setResult(r); setRanAt(r.ran_at || Date.now() / 1000);
      if (mcp === "jira" && !r.cached && r.items?.length) { // notification : nouveaux tickets
        const key = (it) => String(it.fields?.key || it.fields?.id || it.title);
        const fresh = new Set(newSince(`mcp:${mcp}:${tileId}`, r.items.map(key)));
        r.items.filter((it) => fresh.has(key(it))).forEach((it) => { notify("ticket", key(it), t("Jira : nouveau ticket"), it.title); onProblem?.(); });
      }
      if (!r.cached && resultTrigger(rulesRef.current, r, lastSig)) onProblem?.();
      if (!r.cached) { pulse(); window.dispatchEvent(new Event("llm-changed")); }
      if (authFailure(r.answer) && /^L'action a échoué/.test(r.answer)) window.dispatchEvent(new CustomEvent("mcp-auth-error", { detail: tileId }));
    } catch (e) {
      onProblem?.(); setError(e.message); setRanAt(Date.now() / 1000); // en erreur aussi : on attend la temporisation avant de réessayer
      if (authFailure(e.message)) window.dispatchEvent(new CustomEvent("mcp-auth-error", { detail: tileId }));
    }
    setPhase("done");
  };

  // Au démarrage : le prompt enregistré est relancé (lecture seule uniquement), avec un léger décalage entre tuiles.
  useEffect(() => {
    if (!saved?.rewritten || saved.allowWrite) return;
    const id = setTimeout(() => execute(saved.rewritten, false, saved.limit || 10, (saved.refresh ?? getRefreshDefault()) * 60), Math.random() * 2500);
    return () => clearTimeout(id);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Bouton ↻ de l'en-tête de la tuile : relance le prompt enregistré (lecture seule uniquement).
  const manual = useRef();
  manual.current = () => (saved?.rewritten && !saved.allowWrite && !editing && !busy ? execute(saved.rewritten, false, limit) : undefined);
  useEffect(() => {
    const h = (e) => { if (e.detail === tileId) manual.current(); };
    window.addEventListener("mcp-refresh", h);
    return () => window.removeEventListener("mcp-refresh", h);
  }, [tileId]);

  // Changement de moteur LLM : le prompt enregistré (lecture seule) est relancé sans cache, à la suite des autres tuiles.
  const rerun = useRef();
  rerun.current = () => (saved?.rewritten && !saved.allowWrite && !editing ? execute(saved.rewritten, false, limit) : undefined);
  useEffect(() => {
    const h = () => rerun.current();
    window.addEventListener("llm-engine-changed", h);
    return () => window.removeEventListener("llm-engine-changed", h);
  }, []);

  // Actualisation automatique : UNE relance `refresh` minutes après la dernière réponse (jamais en boucle serrée), tant que
  // le prompt est enregistré en lecture seule. 0 = désactivée. Le compte à rebours repart après chaque réponse.
  useEffect(() => {
    if (!ranAt || !saved?.rewritten || saved.allowWrite || editing || !refresh) return;
    const wait = Math.max(5000, ranAt * 1000 + refresh * 60000 - Date.now());
    let cancel = () => {};
    const id = setTimeout(() => { cancel = whenAwake(() => execute(saved.rewritten, false, limit)); }, wait);
    return () => { clearTimeout(id); cancel(); };
  }, [ranAt, refresh, saved?.rewritten, saved?.allowWrite, editing]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, 30000); return () => clearInterval(id); }, []);

  // Données du tableau / graphique : toujours celles de la dernière réponse (relance, cache, actualisation) et au même nombre
  // que la liste affichée (`limit`). On garde les anciennes pendant une relance : elles sont remplacées à l'arrivée de la réponse.
  useEffect(() => {
    if (!result) return;
    const raw = (result.raw?.length ? result.raw : result.items.map((it) => it.fields)).slice(0, limit);
    onItems?.({ raw, total: result.raw?.length || result.items.length, ranAt: ranAt || result.ran_at, cached: !!result.cached, fromRaw: !!result.raw?.length });
  }, [result, limit]); // eslint-disable-line react-hooks/exhaustive-deps

  // Frappe dans le prompt : enregistrée toute seule après une courte pause.
  useEffect(() => {
    if (!editing || !rewritten.trim() || rewritten === saved?.rewritten) return;
    const id = setTimeout(() => save(), 700);
    return () => clearTimeout(id);
  }, [rewritten]); // eslint-disable-line react-hooks/exhaustive-deps

  // Reformulation (LLM) d'un texte libre ou du prompt courant : le résultat REMPLACE le prompt et devient le défaut.
  const reformulate = async (source) => {
    if (!source.trim() || busy) return;
    setPhase("rewriting"); setError("");
    try {
      const r = await mcpAsk.rewrite(mcp, source);
      setRewritten(r.rewritten); setText("");
      save({ rewritten: r.rewritten });
      window.dispatchEvent(new Event("llm-changed"));
    } catch (er) { setError(er.message); }
    setPhase("idle");
  };
  const run = () => { save(); setEditing(false); execute(rewritten, allowWrite, limit); };
  const changeLimit = (n) => { setLimit(n); if (saved) save({ limit: n }); };
  const changeRefresh = (m) => { setRefresh(m); if (saved) save({ refresh: m }); };
  const changeWrite = (v) => { setAllowWrite(v); if (rewritten.trim()) save({ allowWrite: v }); };
  const mins = (ms) => Math.max(0, Math.round(ms / 60000));

  return (
    <section className="ask">
      {engine && <p className="muted ask-engine" title={t("Changer : menu LLM > Moteur LLM…")}>{t("LLM : {engine}", { engine })}</p>}
      {fallback && <p className="err ask-engine" title={fallback}>{t("⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé", { fallback })}</p>}

      {!editing && saved?.rewritten && (
        <div className="ask-saved">
          <span className="ask-label">{t("Demande par défaut")}</span>
          <p className="ask-quote">{saved.rewritten}</p>
          {saved.allowWrite && <p className="muted">{t("Autorise les actions qui modifient : lancement manuel uniquement.")}</p>}
          {!saved.allowWrite && (
            <div className="ask-tempo">
              <label title={t("Délai entre deux actualisations automatiques de cette tuile (0 = manuel). Évite de saturer le LLM distant.")}>{t("Actualiser toutes les")}
                <input type="number" min="0" max="1440" value={refresh} onChange={(e) => changeRefresh(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))} /> {t("min")}
              </label>
              <button onClick={() => execute(saved.rewritten, false, limit)} disabled={busy} title={phase === "running" ? t("Exécution en cours…") : t("Actualiser maintenant")}><span className={phase === "running" || phase === "queued" ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
              {ranAt > 0 && <span className="muted">
                {[result?.cached && t("en cache"), t("il y a {n} min", { n: mins(now - ranAt * 1000) }), refresh && t("prochaine dans {n} min", { n: mins(ranAt * 1000 + refresh * 60000 - now) })].filter(Boolean).join(" · ")}
              </span>}
            </div>
          )}
          <div className="ask-actions">
            <button onClick={() => { setRewritten(saved.rewritten); setEditing(true); }} disabled={busy}>{t("✎ Modifier")}</button>
            <button onClick={() => execute(saved.rewritten, saved.allowWrite, limit)} disabled={busy}>{phase === "running" ? t("Exécution…") : saved.allowWrite ? t("▶ Lancer") : t("↻ Actualiser")}</button>
          </div>
        </div>
      )}

      {editing && !rewritten && (
        <form onSubmit={(e) => { e.preventDefault(); reformulate(text); }}>
          <textarea rows={2} value={text} placeholder={t("Décris ce que tu veux obtenir de {mcp} (ex. : mes éléments ouverts du jour, par priorité)", { mcp })}
            onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); reformulate(text); } }} />
          <button type="submit" disabled={busy || !text.trim()}>{phase === "rewriting" ? t("Reformulation…") : t("Reformuler")}</button>
        </form>
      )}

      {editing && rewritten && (
        <div className="ask-step">
          <span className="ask-label">{t("Demande par défaut (enregistrée automatiquement)")}</span>
          <textarea rows={3} value={rewritten} onChange={(e) => setRewritten(e.target.value)} disabled={busy} />
          <label className="ask-write" title={t("Par défaut, seules les actions de lecture sont possibles")}>
            <input type="checkbox" checked={allowWrite} onChange={(e) => changeWrite(e.target.checked)} /> {t("Autoriser les actions qui modifient")}
          </label>
          <div className="ask-actions">
            <button onClick={() => reformulate(rewritten)} disabled={busy || !rewritten.trim()} title={t("Faire corriger et reformuler ce texte par le LLM (il remplace la demande)")}>
              {phase === "rewriting" ? t("Reformulation…") : t("Corriger avec le LLM")}
            </button>
            <button className="primary" onClick={run} disabled={busy || !rewritten.trim()}>{phase === "running" ? t("Exécution…") : t("Exécuter")}</button>
            {saved?.rewritten && <button onClick={() => setEditing(false)} disabled={busy}>{t("Fermer")}</button>}
          </div>
        </div>
      )}

      {phase === "queued" && !editing && <p className="muted">{t("En attente de son tour (file d'attente LLM)…")}</p>}
      {phase === "running" && !editing && <p className="muted">{t("Exécution en cours…")}</p>}
      {error && <p className="err">{t("Erreur : {error}", { error })}</p>}
      {result && (
        <div className="ask-result">
          <div className="ask-head">
            <span className="ask-label">{t("Résultat")}{result.items.length ? ` (${Math.min(limit, result.items.length)} / ${result.items.length})` : ""}</span>
            <label className="ask-limit" title={t("Nombre d'éléments affichés (modifiable, enregistré)")}>{t("Afficher")}
              <input type="number" min="1" max="200" value={limit} onChange={(e) => changeLimit(Math.max(1, Math.min(200, Number(e.target.value) || 1)))} />
            </label>
          </div>
          {result.items.length === 0 && <pre className="long ask-answer"><Linkify text={result.answer || t("(aucun résultat)")} /></pre>}
          <div className="cols">{result.items.slice(0, limit).map((it, i) => (
            <article key={i} className="item clickable low" title={t("Cliquer pour voir le détail")}
              onClick={() => onOpenDetail?.({ key: `ask:${mcp}:${it.title}:${i}`, type: "tool", title: it.title, data: it.fields })}>
              <strong>{it.title}</strong>
              {it.subtitle && <p><Linkify text={it.subtitle} /></p>}
              {findLink(it.fields) && <a href={findLink(it.fields)} className="ext-link" title={t("Ouvrir dans le navigateur")} onClick={(e) => { e.preventDefault(); e.stopPropagation(); openExternal(findLink(it.fields)); }}>{t("↗ Ouvrir dans le navigateur")}</a>}
            </article>
          ))}</div>
          {limit > result.items.length && result.items.length > 0 && <p className="muted">{t("Pour en voir plus, relance (↻ Actualiser).")}</p>}
        </div>
      )}
    </section>
  );
}

// Connexion du MCP (URL, email, jeton API) : le jeton est enregistré côté Gateway, masqué ici, et exploité par le MCP.
// Par défaut les identifiants sont PARTAGÉS par toutes les tuiles du MCP ; en cochant « Uniquement pour cette tuile », les
// valeurs saisies ne concernent que cette tuile (les autres gardent le partagé).
function Credentials({ mcp, tileId }) {
  const t = useT();
  const [info, setInfo] = useState(null); // null = chargement ; { supported: false } = MCP sans identifiants
  const [vals, setVals] = useState({});
  const [own, setOwn] = useState(false); // saisie réservée à cette tuile
  const [msg, setMsg] = useState({ kind: "", text: "" });
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null); // null = ouvert seulement si à configurer
  const [test, setTest] = useState(null); // { ok, message } du dernier test de connexion

  const load = () => mcpCreds.get(mcp, tileId).then((i) => { setInfo(i); setOwn(!!i.own); }).catch(() => setInfo({ supported: false }));
  useEffect(() => { load(); }, [mcp, tileId]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = (k) => (e) => setVals((v) => ({ ...v, [k]: e.target.value }));
  const secretKey = info?.fields?.find((f) => f.secret)?.key;

  const save = async (values) => {
    setBusy(true); setMsg({ kind: "", text: "" });
    try {
      const r = await mcpCreds.save(mcp, values, tileId, own ? "tile" : "shared");
      setInfo(r); setVals({}); setOwn(!!r.own || own);
      setMsg({ kind: "ok", text: own ? t("Enregistré pour cette tuile seulement.") : t("Enregistré pour toutes les tuiles de ce MCP (sauf celles qui ont leurs propres identifiants).") });
    } catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };
  const runTest = async () => {
    setBusy(true); setTest(null);
    try { setTest(await mcpCreds.test(mcp, tileId)); } catch (e) { setTest({ ok: false, message: e.message }); } finally { setBusy(false); }
  };
  // Une demande échoue sur un refus d'authentification (401/403) : le paramétrage s'ouvre pour corriger le mot de passe/jeton.
  useEffect(() => {
    const h = (e) => { if (e.detail === tileId) { setOpen(true); setMsg({ kind: "err", text: t("La dernière demande a été refusée (authentification) : vérifie ou change le mot de passe / jeton ci-dessous.") }); } };
    window.addEventListener("mcp-auth-error", h);
    return () => window.removeEventListener("mcp-auth-error", h);
  }, [tileId]);
  const useShared = async () => {
    setBusy(true);
    try { await mcpCreds.reset(tileId); setVals({}); await load(); setMsg({ kind: "ok", text: t("Cette tuile utilise de nouveau les identifiants partagés.") }); }
    catch (e) { setMsg({ kind: "err", text: e.message }); } finally { setBusy(false); }
  };
  // Le jeton collé est enregistré tout seul après une courte pause de frappe.
  useEffect(() => {
    if (!secretKey || (vals[secretKey] || "").trim().length < 8) return;
    const id = setTimeout(() => save(vals), 800);
    return () => clearTimeout(id);
  }, [vals[secretKey]]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!info?.supported) return null;
  return (
    <details className="creds" open={open ?? !info.configured} onToggle={(e) => setOpen(e.currentTarget.open)}>
      <summary>{t("⚙ Paramètres de connexion")} — {info.configured ? (info.own ? t("propres à cette tuile") : t("partagés")) : t("à configurer")}</summary>
      <form onSubmit={(e) => { e.preventDefault(); save(vals); }} autoComplete="off">
        {info.fields.map((f) => (
          <label key={f.key}>{f.label}{f.own && <em className="creds-own"> · {t("propre à cette tuile")}</em>}
            {f.secret
              ? <input type="password" value={vals[f.key] || ""} onChange={set(f.key)} autoComplete="new-password"
                  placeholder={f.set ? t("✓ enregistré ({hint}) : laisser vide pour le garder", { hint: f.hint }) : t("colle ton jeton ici : enregistré automatiquement")} />
              : <input value={vals[f.key] ?? f.value} onChange={set(f.key)} autoComplete="off" />}
          </label>
        ))}
        <label className="creds-scope" title={t("Décoché : les valeurs saisies valent pour toutes les tuiles de ce MCP")}>
          <input type="checkbox" checked={own} onChange={(e) => setOwn(e.target.checked)} /> {t("Uniquement pour cette tuile")}
        </label>
        <div className="creds-actions">
          {info.own && <button type="button" onClick={useShared} disabled={busy}>{t("Revenir au partagé")}</button>}
          <button type="button" onClick={runTest} disabled={busy} title={t("Vérifie les identifiants enregistrés auprès du service")}>{t("Tester la connexion")}</button>
          <button type="submit" disabled={busy}>{t("Enregistrer")}</button>
        </div>
      </form>
      {test && <p className={test.ok ? "creds-ok" : "err"}>{test.ok ? t("✓ Connexion réussie") : t("✗ Connexion refusée")} : {test.message}</p>}
      {msg.text && <p className={msg.kind === "err" ? "err" : "muted"}>{msg.text}</p>}
    </details>
  );
}

// Tuile MCP : uniquement la demande en langage naturel, puis le résultat en dessous (liste limitée, modifiable).
export default function McpTile({ onProblem, rules, mcp, tileId, prompt, onPrompt, onOpenDetail, onItems }) {
  const t = useT();
  const [down, setDown] = useState(false);
  const lockedByVault = useLockedMcps().includes(mcp); // coffre verrouillé : ce MCP ne peut pas démarrer

  const rulesRef = useRef(rules); rulesRef.current = rules;
  const wasDown = useRef(false);
  useEffect(() => { // état du MCP en arrière-plan : la zone de demande reste utilisable pendant le chargement ; relu toutes les 2 min pour le déclencheur « MCP inactif »
    const check = () => getMcps().then((all) => {
      const d = all.find((m) => m.name === mcp)?.status === "down";
      setDown(d);
      if (d && !wasDown.current && rulesRef.current?.down) onProblem?.();
      wasDown.current = d;
    }).catch(() => {});
    check();
    const id = setInterval(() => { if (!asleep()) check(); }, 120000);
    return () => clearInterval(id);
  }, [mcp, onProblem]);

  if (lockedByVault) return <LockedNotice mcp={mcp} />;
  return (
    <>
      {down && <p className="err">{t("MCP inactif : aucun outil exposé (le serveur n'a pas démarré).")}</p>}
      <Credentials mcp={mcp} tileId={tileId} />
      <Ask onProblem={onProblem} rules={rules} mcp={mcp} tileId={tileId} saved={prompt} onSave={onPrompt} onOpenDetail={onOpenDetail} onItems={onItems} />
    </>
  );
}

```

<!-- FILE: frontend/src/NoteTile.jsx sha256=a927f0cf09515b14a9d84072ccc403ac6c7c4db71f70c9c0865640798002b4c6 -->
```jsx
import { useT } from "./i18n.jsx";

// Post-it : texte libre, enregistré dans la tuile (donc dans layout.json), jamais envoyé ailleurs.
export default function NoteTile({ text, onText }) {
  const t = useT();
  return (
    <textarea className="note" value={text || ""} placeholder={t("Écris ta note…")} spellCheck
      onChange={(e) => onText(e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
  );
}

```

<!-- FILE: frontend/src/PalettePicker.jsx sha256=d802fcaf12087361f4f9d70a84a4e1b47f8a9be8c4938f2061a5297f8f7e80c6 -->
```jsx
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

```

<!-- FILE: frontend/src/SearchPalette.jsx sha256=b605cc3e6736328b70e63e17d8f0a7909bcc379534927d4ff64f275132f69cb8 -->
```jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { getSkills, vault } from "./api.js";
import { useT } from "./i18n.jsx";

// Recherche globale (Ctrl+K / Cmd+K) : tuiles ouvertes, nouvelles tuiles, MCP, pages web, Skills et secrets du coffre
// (nom / URL / identifiant seulement, jamais de mot de passe). Entrée exécute le résultat, ↑ ↓ naviguent, Échap ferme.
const NEW_TILES = [
  ["note", "Note"], ["calc", "Calculatrice"], ["weather", "Météo"], ["clock", "Horloge"], ["launcher", "Lanceur"], ["mail", "Client mail"],
  ["calendar", "Agenda Outlook"], ["terminal", "Terminal"], ["system", "Système"], ["health", "Santé"], ["knowledge", "Bases de connaissances"], ["vault", "Coffre de secrets"],
  ["skillGen", "Générateur de skill"], ["mcpAdd", "Ajouter un MCP"],
];
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export default function SearchPalette({ tiles, registry, actions, onFocusTile, onOpenSecret, onClose }) {
  const t = useT();
  const [q, setQ] = useState("");
  const [cur, setCur] = useState(0);
  const [skills, setSkills] = useState([]);
  const [secrets, setSecrets] = useState([]);
  const list = useRef(null);

  useEffect(() => {
    getSkills().then((s) => setSkills(Array.isArray(s) ? s : [])).catch(() => {});
    vault.status().then((s) => (s.unlocked ? vault.list() : [])).then(setSecrets).catch(() => {});
  }, []);

  const all = useMemo(() => {
    const out = [];
    for (const x of tiles) if (!["detail", "tool", "secret"].includes(x.type)) out.push({ g: "Tuiles ouvertes", label: t(x.title || x.type), hint: x.type, run: () => onFocusTile(x.id) });
    for (const [k, label] of NEW_TILES) if (actions[k]) out.push({ g: "Ajouter une tuile", label: t(label), run: () => actions[k]() });
    for (const n of registry.mcps || []) out.push({ g: "MCP", label: n, run: () => actions.mcp(n) });
    for (const u of registry.urls || []) out.push({ g: "Pages web", label: u.title || u.url, hint: u.url, run: () => actions.openUrl(u) });
    for (const s of skills) out.push({ g: "Skills", label: s.name, hint: s.description, run: () => actions.addSkill(s.name) });
    for (const s of secrets) if (!s.system) out.push({ g: "Coffre", label: s.name, hint: [s.username, s.url].filter(Boolean).join(" · "), run: () => onOpenSecret(s) });
    return out;
  }, [tiles, registry, actions, skills, secrets, t, onFocusTile, onOpenSecret]);

  const shown = useMemo(() => {
    const words = norm(q).split(/\s+/).filter(Boolean);
    const hit = all.filter((r) => words.every((w) => norm(`${r.label} ${r.hint || ""}`).includes(w)));
    return hit.slice(0, 40);
  }, [all, q]);

  useEffect(() => { setCur(0); }, [q]);
  useEffect(() => { list.current?.querySelector(".spal-row.on")?.scrollIntoView({ block: "nearest" }); }, [cur, shown]);

  const pick = (r) => { if (!r) return; onClose(); r.run(); };
  const onKey = (e) => {
    if (e.key === "Escape") { e.stopPropagation(); onClose(); }
    else if (e.key === "ArrowDown") { e.preventDefault(); setCur((c) => Math.min(c + 1, shown.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setCur((c) => Math.max(c - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); pick(shown[cur]); }
  };

  let lastGroup = "";
  return (
    <div className="spal-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()} role="dialog" aria-modal="true" aria-label={t("Recherche")}>
      <div className="spal" onKeyDown={onKey}>
        <button className="win-x" onClick={onClose} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
        <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("Rechercher une tuile, un MCP, un skill, un secret…")} autoComplete="off" spellCheck={false} />
        <div className="spal-list" ref={list} role="listbox">
          {shown.length === 0 && <p className="muted spal-empty">{t("Aucun résultat")}</p>}
          {shown.map((r, i) => {
            const head = r.g !== lastGroup ? (lastGroup = r.g, <p className="spal-g">{t(r.g)}</p>) : null;
            return (
              <div key={`${r.g}-${i}`}>
                {head}
                <button className={`spal-row${i === cur ? " on" : ""}`} role="option" aria-selected={i === cur} onMouseEnter={() => setCur(i)} onClick={() => pick(r)}>
                  <span>{r.label}</span>{r.hint && <small className="muted">{r.hint}</small>}
                </button>
              </div>
            );
          })}
        </div>
        <p className="muted spal-foot">{t("↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer")}</p>
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/SecretTile.jsx sha256=5b15658197ddb9da1c84da844f33c392506fd6e2e1218f5a0d201bd6762b549e -->
```jsx
import { useEffect, useState } from "react";
import { totpNow } from "./totp.js";
import { vault, notifyVaultChanged } from "./api.js";
import { useT } from "./i18n.jsx";

const EMPTY = { name: "", url: "", username: "", password: "", totp: "", note: "", category: "" };
const LABELS = { name: "Nom / application", url: "URL", username: "Identifiant", password: "Mot de passe", totp: "Clé TOTP (code 2FA)", category: "Catégorie", note: "Note" }; // clés françaises, traduites au rendu

function generate(n = 20) {
  const set = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%&*-_=+";
  const limit = Math.floor(2 ** 32 / set.length) * set.length; // rejet des tirages hors plage : pas de biais modulo
  let out = "";
  while (out.length < n) for (const v of crypto.getRandomValues(new Uint32Array(n))) if (v < limit && out.length < n) out += set[v % set.length];
  return out;
}

// Code à usage unique calculé à partir de la clé TOTP : se renouvelle seul, copiable.
function TotpCode({ secret, onCopy }) {
  const t = useT();
  const [c, setC] = useState(null);
  useEffect(() => {
    let off = false;
    const run = () => totpNow(secret).then((r) => { if (!off) setC(r); }).catch(() => { if (!off) setC(null); });
    run();
    const id = setInterval(() => { if (!document.hidden) run(); }, 1000);
    return () => { off = true; clearInterval(id); };
  }, [secret]);
  if (!secret.trim()) return null;
  if (!c) return <p className="err">{t("Clé TOTP invalide (Base32 ou adresse otpauth://)")}</p>;
  return (
    <div className="totp-row">
      <span className="totp-code" aria-label={t("Code TOTP")}>{c.code.replace(/(\d{3})(?=\d)/, "$1 ")}</span>
      <span className="muted">{t("{n} s", { n: c.left })}</span>
      <button type="button" onClick={() => onCopy(c.code)}>{t("Copier")}</button>
    </div>
  );
}

// Détail d'un secret (tuile éphémère, jamais sauvegardée dans la disposition) : voir, copier, modifier, supprimer.
export default function SecretTile({ secretId, onClose }) {
  const t = useT();
  const isNew = secretId === "new";
  const [form, setForm] = useState(isNew ? EMPTY : null);
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    if (!isNew) vault.get(secretId).then((e) => setForm({ ...EMPTY, ...e })).catch((e) => setMsg(e.message));
  }, [secretId, isNew]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const copy = async (v) => {
    await navigator.clipboard.writeText(v);
    setMsg(t("Copié (effacé du presse-papiers dans 20 s)"));
    setTimeout(() => navigator.clipboard.writeText("").catch(() => {}), 20000);
  };
  const save = async () => {
    try {
      if (isNew) { await vault.add(form); notifyVaultChanged(); onClose?.(); return; }
      await vault.update(secretId, form);
      notifyVaultChanged(); setMsg(t("Enregistré"));
    } catch (e) { setMsg(e.message); }
  };
  const remove = async () => {
    if (!window.confirm(t("Supprimer « {name} » ? Action irréversible.", { name: form.name }))) return;
    try { await vault.remove(secretId); notifyVaultChanged(); onClose?.(); } catch (e) { setMsg(e.message); }
  };

  if (!form) return <p>{msg ? <span className="err">{msg}</span> : t("Chargement…")}</p>;
  const sys = form.category === "__dashboard"; // entrée gérée par le Dashboard : seul le mot de passe se modifie
  return (
    <form className="secret" onSubmit={(e) => { e.preventDefault(); save(); }} autoComplete="off">
      {sys && <p className="muted">🔗 {t("Géré par le Dashboard : seul le mot de passe / la valeur est modifiable.")}</p>}
      {Object.keys(EMPTY).filter((k) => !(sys && (k === "category" || (k !== "password" && !form[k])))).map((k) => (
        <label key={k}>
          <span>{t(LABELS[k])}</span>
          {k === "note" ? <textarea rows={3} value={form[k]} onChange={set(k)} readOnly={sys} />
            : <div className="secret-field">
                <input type={(k === "password" || k === "totp") && !show ? "password" : "text"} value={form[k]} onChange={set(k)} readOnly={sys && k !== "password"} autoComplete="off" />
                {k === "password" && <>
                  <button type="button" onClick={() => setShow(!show)}>{show ? t("Masquer") : t("Voir")}</button>
                  <button type="button" onClick={() => setForm((f) => ({ ...f, password: generate() }))} title={t("Générer un mot de passe fort")}>{t("Générer")}</button>
                </>}
                {(k === "password" || k === "username") && form[k] && <button type="button" onClick={() => copy(form[k])}>{t("Copier")}</button>}
              </div>}
        </label>
      ))}
      <TotpCode secret={form.totp} onCopy={copy} />
      <div className="secret-actions">
        <button type="submit" className="primary">{isNew ? t("Créer") : t("Enregistrer")}</button>
        {!isNew && !sys && <button type="button" className="danger" onClick={remove}>{t("Supprimer")}</button>}
      </div>
      {msg && <p className={[t("Enregistré"), t("Copié (effacé du presse-papiers dans 20 s)")].includes(msg) ? "muted" : "err"}>{msg}</p>}
    </form>
  );
}

```

<!-- FILE: frontend/src/Sidebar.jsx sha256=85f96ca23f20dbf78987b0e1e2f7782c7d7f9179f7da1b8bca707592485f1ec6 -->
```jsx
import Flag from "./Flag.jsx";
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { getMcps, getSkills, skillGen, vault } from "./api.js";
import useLlm from "./useLlm.js";
import { sleepEnabled, setSleepEnabled } from "./sleep.js";
import { useI18n } from "./i18n.jsx";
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
    getMcps().then((all) => setStatus(Object.fromEntries(all.map((m) => [m.name, m.status === "up" ? "on" : "off"])))).catch(() => {});
    return () => window.removeEventListener("skills-changed", loadSkills);
  }, [open]);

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
            <input type="range" min="5" max="90" step="5" value={dsp.transp.level} onChange={(e) => dsp.setTransp({ on: true, level: +e.target.value })} /></label>}
          {row("bgpanel", "palette", t("Fond : nuancier et angle…"), () => { window.dispatchEvent(new Event("open-bg-panel")); close(); }, false, { title: t("Couleurs et sens du dégradé du fond") })}
        </>}
        {window.dashboard?.backup && <>
          {sec(t("Sauvegarde"))}
          {row("bk-save", "save", t("Sauvegarder la configuration…"), () => window.dashboard.backup.save(), false, { title: t("Zip : tuiles, registre, thème, coffre chiffré, MCP ajoutés, skills générés") })}
          {row("bk-restore", "save", t("Restaurer une sauvegarde…"), () => window.dashboard.backup.restore(), false, { title: t("L'état actuel est d'abord archivé") })}
        </>}
        {sec("LLM")}
        {row("cfg-llm", "llm", t("Moteur LLM…"), () => { window.dispatchEvent(new Event("open-llm-panel")); close(); }, false, { title: t("Moteur, modèle local, accélération GPU, threads, actualisation") })}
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

```

<!-- FILE: frontend/src/SkillGenTile.jsx sha256=c1da3a87e6f31b136184a9183fdbd1db34d0aa4ac5b314953657bda76049eb52 -->
```jsx
import { useEffect, useMemo, useState } from "react";
import { skillGen } from "./api.js";
import { useT } from "./i18n.jsx";

// Générateur de skill : nom + description, prompt (avec exemple), outils MCP présents (lecture seule), puis création du dossier skills/<nom>/.
export default function SkillGenTile() {
  const t = useT();
  const [opt, setOpt] = useState(null);
  const [loadErr, setLoadErr] = useState("");
  const [f, setF] = useState({ name: "", description: "", prompt: "", tools: [], max_steps: 3, detail_tool: "", detail_arg: "id" });
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");

  useEffect(() => { skillGen.options().then(setOpt).catch((e) => setLoadErr(e.message)); }, []);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const toggle = (n) => set({ tools: f.tools.includes(n) ? f.tools.filter((x) => x !== n) : [...f.tools, n], detail_tool: f.detail_tool === n && f.tools.includes(n) ? "" : f.detail_tool });
  const slug = useMemo(() => /^[a-z0-9][a-z0-9-]{1,39}$/.test(f.name), [f.name]);
  const ready = slug && f.prompt.trim() && f.tools.length && !busy;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr(""); setDone("");
    try {
      const r = await skillGen.create(f);
      window.dispatchEvent(new Event("skills-changed"));
      setDone(t("Skill « {name} » créé. Il est dans le menu + (section Skills) : clique dessus pour l'activer.", { name: r.name }));
      setF({ name: "", description: "", prompt: "", tools: [], max_steps: 3, detail_tool: "", detail_arg: "id" });
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };

  if (loadErr) return <p className="err">{t("Impossible de lister les MCP : {error}", { error: loadErr })}</p>;
  if (!opt) return <p>{t("Chargement des MCP (le premier appel démarre l'agrégateur, quelques secondes)…")}</p>;
  return (
    <form className="sg" onSubmit={submit}>
      <label>{t("Nom (minuscules, chiffres, tirets)")}
        <input value={f.name} onChange={(e) => set({ name: e.target.value.toLowerCase() })} placeholder="synthese-du-jour" maxLength={40} />
        {f.name && !slug && <small className="err">{t("2 à 40 caractères : a-z, 0-9, tiret")}</small>}
      </label>
      <label>{t("Description courte")}<input value={f.description} onChange={(e) => set({ description: e.target.value })} placeholder={t("Synthèse des éléments à traiter aujourd'hui")} maxLength={200} /></label>
      <label>{t("Prompt du skill")}
        <textarea value={f.prompt} onChange={(e) => set({ prompt: e.target.value })} spellCheck={false} maxLength={opt.max_prompt}
          placeholder={t("Explique ce que tu veux obtenir de ces outils (ex. : lister mes éléments ouverts du jour et les classer par priorité). Le format de sortie (JSON : id, subject, summary, priority) est ajouté automatiquement.")} />
      </label>
      <div className="sg-row">
        <button type="button" onClick={() => set({ prompt: opt.example })} title={t("Remplace le prompt par un modèle à adapter (remplace NOM_DE_L_OUTIL par un outil choisi ci-dessous)")}>{t("Insérer un prompt d'exemple")}</button>
        <span className="muted">{f.prompt.length} / {opt.max_prompt}</span>
      </div>

      <h4>{t("Outils MCP autorisés ({n})", { n: f.tools.length })}</h4>
      <p className="muted">{t("Lecture seule : les outils qui modifient des données sont grisés et refusés. Un seul outil de lecture suffit pour un skill simple.")}</p>
      {opt.mcps.map((m) => (
        <details key={m.name} open={m.tools.some((tl) => f.tools.includes(tl.name))}>
          <summary><span className={`status ${m.status === "up" ? "on" : "off"}`} /> {m.name} <span className="muted">({t("{r} lecture / {n}", { r: m.tools.filter((tl) => tl.read_only).length, n: m.tools.length })})</span></summary>
          {m.tools.map((tl) => (
            <label key={tl.name} className={`sg-tool ${tl.read_only ? "" : "ro"}`} title={tl.description}>
              <input type="checkbox" disabled={!tl.read_only} checked={f.tools.includes(tl.name)} onChange={() => toggle(tl.name)} />
              <code>{tl.name}</code>{!tl.read_only && <em> {t("modifie : non autorisé")}</em>}
            </label>
          ))}
          {m.tools.length === 0 && <p className="muted">{t("MCP inactif : aucun outil.")}</p>}
        </details>
      ))}

      <h4>{t("Options")}</h4>
      <div className="sg-grid">
        <label>{t("Étapes max")}<input type="number" min="1" max="8" value={f.max_steps} onChange={(e) => set({ max_steps: Number(e.target.value) || 3 })} /></label>
        <label>{t("Outil de détail (clic sur un élément)")}
          <select value={f.detail_tool} onChange={(e) => set({ detail_tool: e.target.value })}>
            <option value="">{t("Aucun : afficher l'élément tel quel")}</option>
            {f.tools.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>
        {f.detail_tool && <label>{t("Argument qui reçoit l'id")}<input value={f.detail_arg} onChange={(e) => set({ detail_arg: e.target.value })} placeholder="id" /></label>}
      </div>

      {err && <p className="err">{err}</p>}
      {done && <p className="sg-ok">{done}</p>}
      <div className="sg-row"><button className="primary" disabled={!ready}>{busy ? t("Création…") : t("Valider et créer le skill")}</button></div>
    </form>
  );
}

```

<!-- FILE: frontend/src/SkillTile.jsx sha256=3bb0ecbf6cc70b82adde99d462ea01683bc042ec46b4f33a21f0a4e7e83a7270 -->
```jsx
import { useEffect, useRef, useState } from "react";
import { asleep, whenAwake } from "./sleep.js";
import { useRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { skillPrompt } from "./api.js";
import { API } from "./api.js";
import useLlm from "./useLlm.js";
import { enqueueLlm } from "./llmQueue.js";
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";
import { notify, newSince } from "./notify.js";

// Contenu générique : invoque un Skill via la Gateway, aucune logique métier ici.
// Le résultat est mis en cache côté Gateway : au démarrage, un résultat de moins de `refresh` minutes est repris sans relancer le LLM,
// puis UNE actualisation automatique a lieu `refresh` minutes après la dernière réponse (0 = manuel, ↻ pour forcer).
export default function SkillTile({ onProblem, skill, refresh: tileRefresh, onRefresh, onOpenDetail }) {
  const t = useT();
  const locked = useLockedMcps();
  const dflt = useRefreshDefault();
  const refresh = tileRefresh ?? dflt; // sans réglage propre : défaut global (panneau Moteur LLM)
  const [state, setState] = useState({ loading: true });
  const [ranAt, setRanAt] = useState(0); // epoch (s)
  const [now, setNow] = useState(Date.now());
  const [started, setStarted] = useState(0); // début du chargement en cours (secondes écoulées affichées)
  const { active: engine, fallback } = useLlm(); // le skill s'exécute avec le LLM choisi ; il est relancé si on en change
  const pulse = useRefreshPulse();
  // Édition du prompt (texte d'instructions du skill) : outils autorisés et format de sortie ne sont pas modifiables ici.
  const [pe, setPe] = useState(null); // null = fermé ; { prompt, default, custom, tools, max_steps, text, busy, err }
  const openPrompt = () => skillPrompt.get(skill).then((p) => setPe({ ...p, text: p.prompt })).catch((e) => setPe({ err: e.message, text: "", tools: [] }));
  const savePrompt = async (reset) => {
    setPe((p) => ({ ...p, busy: true, err: "" }));
    try {
      const r = reset ? await skillPrompt.reset(skill) : await skillPrompt.save(skill, pe.text);
      setPe(null);
      load(true); // nouveau prompt : on relance tout de suite (le cache est de toute façon propre à chaque prompt)
      return r;
    } catch (e) { setPe((p) => ({ ...p, busy: false, err: e.message })); }
  };
  const seq = useRef(0); // ignore les réponses d'un lancement périmé
  const [queued, setQueued] = useState(false); // en attente de son tour dans la file LLM

  // Passe par la file FIFO globale (llmQueue) : une seule requête LLM à la fois, dans l'ordre d'arrivée.
  const load = (force = false) => {
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true, error: undefined }));
    setQueued(true);
    return enqueueLlm(() => { setQueued(false); return id === seq.current ? runNow(id, force) : undefined; }); // relancé entre-temps : on saute
  };
  const runNow = (id, force) => {
    setStarted(Date.now());
    return fetch(`${API}/api/skills/${skill}/run?max_age=${force ? 0 : refresh * 60}`)
      .then(async (r) => {
        const body = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(body.error || r.statusText);
        return body;
      })
      .then((data) => {
        if (id !== seq.current) return;
        setState({ data }); setRanAt(data.ran_at || Date.now() / 1000);
        if (skill === "mail-prioritizer" && !data.cached) { // notification : nouveaux mails urgents
          const its = data.items || [];
          const fresh = new Set(newSince("skill:" + skill, its.map((i) => i.id)));
          its.filter((i) => i.priority === "high" && fresh.has(i.id)).forEach((i) => { notify("mail", i.id, t("Mail urgent"), i.subject); onProblem?.(); });
        }
        if (!data.cached) pulse(); // vraie actualisation (pas un résultat repris du cache)
        if (!data.cached) window.dispatchEvent(new Event("llm-changed")); // rafraîchit l'état (secours éventuel)
      })
      .catch((error) => { if (id === seq.current) { onProblem?.(); setState((s) => ({ ...s, loading: false, error: error.message })); setRanAt(Date.now() / 1000); } });
  };

  useEffect(() => {
    if (engine === null) return; // moteur pas encore connu : évite un double lancement au démarrage
    load();
  }, [skill, engine === null]); // eslint-disable-line react-hooks/exhaustive-deps

  // Changement de moteur LLM : relance forcée (sans cache), en file d'attente avec les autres tuiles.
  const reload = useRef();
  reload.current = () => load(true);
  useEffect(() => {
    const h = () => reload.current();
    window.addEventListener("llm-engine-changed", h);
    return () => window.removeEventListener("llm-engine-changed", h);
  }, []);

  // Une seule actualisation, `refresh` minutes après la dernière réponse (pas de boucle serrée : ménage le LLM distant).
  useEffect(() => {
    if (!refresh || !ranAt) return;
    let cancel = () => {};
    const id = setTimeout(() => { cancel = whenAwake(() => load(true)); }, Math.max(5000, ranAt * 1000 + refresh * 60000 - Date.now()));
    return () => { clearTimeout(id); cancel(); };
  }, [ranAt, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, state.loading ? 1000 : 30000); return () => clearInterval(id); }, [state.loading]);

  const mins = (ms) => Math.max(0, Math.round(ms / 60000));
  return (
    <>
      {engine && <p className="muted ask-engine" title={t("Changer : menu LLM > Moteur LLM…")}>{t("LLM : {engine}", { engine })}</p>}
      {fallback && <p className="err ask-engine" title={fallback}>{t("⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé", { fallback })}</p>}
      <div className="ask-tempo">
        <label title={t("Délai entre deux actualisations automatiques (0 = manuel). Évite de saturer le LLM.")}>{t("Actualiser toutes les")}
          <input type="number" min="0" max="1440" value={refresh} onChange={(e) => onRefresh?.(Math.max(0, Math.min(1440, Number(e.target.value) || 0)))} /> {t("min")}
        </label>
        <button onClick={() => load(true)} disabled={state.loading} title={t("Relancer maintenant")}><span className={state.loading ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        <button onClick={() => (pe ? setPe(null) : openPrompt())} title={t("Voir / modifier le prompt de ce skill")}>✎ {t("Prompt")}</button>
        {ranAt > 0 && !state.loading && <span className="muted">{state.data?.cached ? t("en cache") + " · " : ""}{t("il y a {n} min", { n: mins(now - ranAt * 1000) })}{refresh ? " · " + t("prochaine dans {n} min", { n: mins(ranAt * 1000 + refresh * 60000 - now) }) : ""}</span>}
      </div>
      {pe && (
        <div className="prompt-edit">
          {pe.err && !pe.tools?.length && <p className="err">{pe.err}</p>}
          {pe.tools && (pe.prompt !== undefined) && <>
            <p className="muted">{t("{prompt} · outils autorisés (non modifiables) : {tools} · {steps} étapes max · le format de sortie (schema.json) est ajouté automatiquement.", { prompt: pe.custom ? t("Prompt personnalisé") : t("Prompt d'origine"), tools: pe.tools.join(", ") || t("aucun"), steps: pe.max_steps })}</p>
            <textarea value={pe.text} spellCheck={false} onChange={(e) => setPe({ ...pe, text: e.target.value })} />
            {pe.err && <p className="err">{pe.err}</p>}
            <div className="prompt-actions">
              <button className="primary" disabled={pe.busy || !pe.text.trim() || pe.text.trim() === pe.prompt.trim()} onClick={() => savePrompt(false)}>{t("Enregistrer et relancer")}</button>
              <button disabled={pe.busy || !pe.custom} onClick={() => savePrompt(true)} title={t("Revenir au prompt du SKILL.md")}>{t("Réinitialiser")}</button>
              <button onClick={() => setPe(null)}>{t("Fermer")}</button>
            </div>
          </>}
        </div>
      )}
      {state.loading && queued && <p className="muted">{t("En attente de son tour (file d'attente LLM)…")}</p>}
      {state.loading && !queued && <p>{t("Analyse en cours… {s} s", { s: Math.round((now - started) / 1000) })} <span className="muted">{t("(environ 1 min avec un LLM distant, 2 min en local)")}</span></p>}
      {state.error && locked.length > 0 && /introuvable|indisponible|inactif|401|403/i.test(state.error) && <LockedNotice />}
      {state.error && <p className="err">{t("Erreur : {error}", { error: state.error })}</p>}
      <div className="cols">{state.data?.items.map((i) => (
        <article key={i.id} className={`item clickable ${i.priority}`} title={t("Cliquer pour voir le détail")}
          onClick={() => onOpenDetail?.(state.data.has_detail === false
            ? { key: `${skill}:${i.id}`, type: "tool", title: i.subject, data: i } // pas de detail_tool : on montre l'élément tel que le skill l'a produit
            : { key: `${skill}:${i.id}`, type: "detail", skill, itemId: i.id, title: i.subject })}>
          <strong>{i.subject}</strong>
          <p>{i.summary}</p>
        </article>
      ))}</div>
    </>
  );
}

```

<!-- FILE: frontend/src/SystemTile.jsx sha256=582f3a7f1bcb55818fed04fa5c76d77ca9de0a4bd025a99a66a18696c634d9a2 -->
```jsx
import { useEffect, useState } from "react";
import { getSystem } from "./api.js";
import { useT } from "./i18n.jsx";

export const INTERVALS = [5, 10, 15, 20, 30, 60]; // secondes
const HISTORY = 60;
const gb = (b) => (b / 1024 ** 3).toFixed(1);
const mb = (b) => Math.round(b / 1024 ** 2);

// Courbe de l'historique (0–100 %).
function Spark({ values, label, value }) {
  const pts = values.map((v, i) => `${(i / (HISTORY - 1)) * 100},${30 - (Math.min(v, 100) / 100) * 30}`).join(" ");
  return (
    <div className="sys-card">
      <div className="sys-card-head"><span>{label}</span><strong>{value}</strong></div>
      <svg viewBox="0 0 100 30" preserveAspectRatio="none" className="sys-spark">
        <polyline points={pts} fill="none" stroke="currentColor" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
      </svg>
    </div>
  );
}

const PIE_COLORS = ["#4361ee", "#10b981", "#f59e0b", "#a855f7", "#f43f5e", "#06b6d4"]; // lisibles en thème clair comme sombre

// Camembert (anneau) SVG : la taille suit celle de la tuile (largeur 100 % du conteneur), donc redimensionnable à la volée.
// `slices` : [{ label, value, color }] ; le total = 100 % de l'anneau ; `center` : texte au centre.
function Pie({ title, slices, center, sub }) {
  const total = slices.reduce((a, b) => a + b.value, 0) || 1;
  let acc = 0;
  return (
    <div className="sys-pie">
      <div className="sys-pie-title">{title}</div>
      <svg viewBox="0 0 42 42" className="sys-pie-svg" role="img" aria-label={`${title} : ${center}`}>
        <circle cx="21" cy="21" r="15.9155" fill="none" stroke="currentColor" strokeOpacity=".12" strokeWidth="6" />
        {slices.map((sl, i) => {
          const len = (sl.value / total) * 100;
          const el = (
            <circle key={i} cx="21" cy="21" r="15.9155" fill="none" stroke={sl.color} strokeWidth="6"
              strokeDasharray={`${Math.max(0, len - 0.4)} ${100 - Math.max(0, len - 0.4)}`} strokeDashoffset={25 - acc} />
          );
          acc += len;
          return el;
        })}
        <text x="21" y="21.8" textAnchor="middle" className="sys-pie-center">{center}</text>
        {sub && <text x="21" y="27" textAnchor="middle" className="sys-pie-sub">{sub}</text>}
      </svg>
      <ul className="sys-pie-legend">
        {slices.filter((x) => x.value > 0).map((sl, i) => (
          <li key={i}><i style={{ background: sl.color }} />{sl.label}<b>{((sl.value / total) * 100).toFixed(0)} %</b></li>
        ))}
      </ul>
    </div>
  );
}

// Tuile système : CPU, mémoire, processus ; rafraîchie toutes les `interval` secondes (réglable dans la tuile).
export default function SystemTile({ interval = 5, view = "lines", onInterval, onView, onOpenDetail, eco = false }) {
  const t = useT();
  const every = eco ? Math.max(interval, 30) : interval; // mode économique : au plus une mesure toutes les 30 s
  const [snap, setSnap] = useState(null);
  const [hist, setHist] = useState({ cpu: [], mem: [] });
  const [error, setError] = useState("");
  const [sort, setSort] = useState("cpu");

  useEffect(() => {
    let off = false;
    const tick = () => document.hidden ? null : getSystem()
      .then((d) => {
        if (off) return;
        setSnap(d); setError("");
        setHist((h) => ({ cpu: [...h.cpu, d.cpu.percent].slice(-HISTORY), mem: [...h.mem, d.memory.percent].slice(-HISTORY) }));
      })
      .catch((e) => !off && setError(e.message));
    tick();
    const id = setInterval(() => { if (!document.hidden) tick(); }, every * 1000);
    return () => { off = true; clearInterval(id); };
  }, [every]);

  const procs = snap ? [...snap.processes].sort((a, b) => (sort === "cpu" ? b.cpu - a.cpu : b.rss - a.rss)).slice(0, 15) : [];
  return (
    <>
      <div className="sys-bar">
        <label>{t("Rafraîchir toutes les")}
          <select value={interval} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => onInterval?.(Number(e.target.value))}>
            {INTERVALS.map((s) => <option key={s} value={s}>{s} s</option>)}
          </select>
        </label>
        <div className="sys-view" title={t("Type de graphiques")}>
          <button className={view === "lines" ? "on" : ""} onClick={() => onView?.("lines")}>{t("Courbes")}</button>
          <button className={view === "pies" ? "on" : ""} onClick={() => onView?.("pies")}>{t("Camemberts")}</button>
        </div>
        {error && <span className="err">{t("Erreur : {error}", { error })}</span>}
      </div>
      {!snap && !error && <p>{t("Chargement…")}</p>}
      {snap && (
        <>
          {view === "pies" ? (
            <div className="sys-pies">
              <Pie title={t("CPU ({n} cœurs)", { n: snap.cpu.cores.length })} center={`${snap.cpu.percent.toFixed(0)} %`} sub={t("utilisé")}
                slices={[{ label: t("Utilisé"), value: snap.cpu.percent, color: PIE_COLORS[0] }, { label: t("Libre"), value: Math.max(0, 100 - snap.cpu.percent), color: "#64748b55" }]} />
              <Pie title={t("Mémoire")} center={`${snap.memory.percent.toFixed(0)} %`} sub={t("{used} / {total} Go", { used: gb(snap.memory.used), total: gb(snap.memory.total) })}
                slices={[{ label: t("Utilisée"), value: snap.memory.percent, color: PIE_COLORS[1] }, { label: t("Libre"), value: Math.max(0, 100 - snap.memory.percent), color: "#64748b55" }]} />
              {snap.memory.swap_total > 0 && (
                <Pie title={t("Swap")} center={`${snap.memory.swap_percent.toFixed(0)} %`} sub={t("utilisé")}
                  slices={[{ label: t("Utilisé"), value: snap.memory.swap_percent, color: PIE_COLORS[2] }, { label: t("Libre"), value: Math.max(0, 100 - snap.memory.swap_percent), color: "#64748b55" }]} />
              )}
              <Pie title={sort === "cpu" ? t("Processus : part du CPU") : t("Processus : part de la mémoire")} center={`${procs.length}`} sub={t("premiers")}
                slices={[...procs.slice(0, 5).map((p, i) => ({ label: p.name, value: sort === "cpu" ? p.cpu : p.mem, color: PIE_COLORS[i % PIE_COLORS.length] })),
                  { label: t("Autres"), value: Math.max(0, (sort === "cpu" ? snap.cpu.percent : snap.memory.percent) - procs.slice(0, 5).reduce((a, p) => a + (sort === "cpu" ? p.cpu : p.mem), 0)), color: "#64748b88" }]} />
            </div>
          ) : (
            <div className="sys-cards">
              <Spark values={hist.cpu} label={t("CPU ({n} cœurs)", { n: snap.cpu.cores.length })} value={`${snap.cpu.percent.toFixed(0)} %`} />
              <Spark values={hist.mem} label={t("Mémoire {used} / {total} Go", { used: gb(snap.memory.used), total: gb(snap.memory.total) })} value={`${snap.memory.percent.toFixed(0)} %`} />
            </div>
          )}
          <p className="muted">{t("Charge moyenne {load} · Swap {swap} % · {n} processus", { load: snap.cpu.load.map((l) => l.toFixed(2)).join(" · "), swap: snap.memory.swap_percent.toFixed(0), n: snap.process_count })}</p>
          <h4>{t("Processus")} <button className={`sys-sort ${sort === "cpu" ? "on" : ""}`} onClick={() => setSort("cpu")}>CPU</button>
            <button className={`sys-sort ${sort === "mem" ? "on" : ""}`} onClick={() => setSort("mem")}>{t("Mémoire")}</button></h4>
          {procs.map((p) => (
            <article key={p.pid} className="sys-proc item clickable low" title={t("Cliquer pour voir le détail")}
              onClick={() => onOpenDetail?.({
                key: `proc:${p.pid}`, type: "tool", title: `${p.name} (${p.pid})`,
                data: { pid: String(p.pid), name: p.name, user: p.user, status: p.status, threads: String(p.threads),
                  cpu: `${p.cpu} %`, memory: `${p.mem} % (${mb(p.rss)} ${t("Mo")})`, cmdline: p.cmdline || t("(aucune)") },
              })}>
              <span className="sys-name">{p.name}</span><span>{p.cpu.toFixed(1)} %</span><span>{mb(p.rss)} {t("Mo")}</span>
            </article>
          ))}
        </>
      )}
    </>
  );
}

```

<!-- FILE: frontend/src/TerminalTile.jsx sha256=234979942b7cc00045e57d7d218f36d5c27ebb91bc1eb2113204f407cfdfc37a -->
```jsx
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

```

<!-- FILE: frontend/src/Tile.jsx sha256=f72beb2e93910310da95f0148f2ae944ccd36443d6ea746d8240fe857cc513ef -->
```jsx
import { useCallback, useEffect, useRef, useState, lazy, memo, Suspense } from "react";
import { RefreshPulse } from "./refreshPulse.js";
import { useT } from "./i18n.jsx";
import SkillTile from "./SkillTile.jsx";
import DetailTile, { DetailView } from "./DetailTile.jsx";
import McpTile from "./McpTile.jsx";
const DataChart = lazy(() => import("./DataChart.jsx"));
import WebTile from "./WebTile.jsx";
import CalendarTile from "./CalendarTile.jsx";
const TerminalTile = lazy(() => import("./TerminalTile.jsx"));
const SystemTile = lazy(() => import("./SystemTile.jsx"));
const LlmActivityTile = lazy(() => import("./LlmActivityTile.jsx"));
import VaultTile from "./VaultTile.jsx";
import SecretTile from "./SecretTile.jsx";
import NoteTile from "./NoteTile.jsx";
const CalcTile = lazy(() => import("./CalcTile.jsx"));
import MailTile from "./MailTile.jsx";
const KnowledgeTile = lazy(() => import("./KnowledgeTile.jsx"));
const KnowledgeDetail = lazy(() => import("./KnowledgeTile.jsx").then((m) => ({ default: m.KnowledgeDetail })));
const HealthTile = lazy(() => import("./HealthTile.jsx"));
import WeatherTile from "./WeatherTile.jsx";
import ClockTile from "./ClockTile.jsx";
const LauncherTile = lazy(() => import("./LauncherTile.jsx"));
const SkillGenTile = lazy(() => import("./SkillGenTile.jsx"));
const McpAddTile = lazy(() => import("./McpAddTile.jsx"));
import PalettePicker from "./PalettePicker.jsx";
import AlertButton from "./AlertButton.jsx";
import { raiseAlert } from "./sound.js";

const MIN_W = 220;
const MIN_H = 120;

// Suit un geste de souris (déplacement ou redimensionnement) et appelle onMove(dx, dy) depuis l'état initial.
function useDrag(onStart, onMove) {
  return (e) => {
    e.preventDefault();
    e.stopPropagation();
    const target = e.currentTarget;
    try { target.setPointerCapture(e.pointerId); } catch { /* pointeur non capturable : le geste continue sur l'élément */ }
    const x0 = e.clientX, y0 = e.clientY;
    const init = onStart();
    document.body.classList.add("interacting"); // coupe les événements des <webview> pendant le geste
    const move = (ev) => onMove(init, ev.clientX - x0, ev.clientY - y0);
    const up = () => {
      document.body.classList.remove("interacting");
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
  };
}

function Tile({ tile, onChange, onClose, onFocus, onOpenDetail }) {
  const t = useT();
  const alertRef = useRef(tile.alert);
  alertRef.current = tile.alert;
  const problem = useCallback(() => raiseAlert(tile.id, alertRef.current), [tile.id]); // problème signalé par le contenu de la tuile
  const title = t(tile.title === "mail-prioritizer" ? "Mails prioritaires" : tile.title); // titres par défaut traduits en direct ; un titre renommé par l'utilisateur reste tel quel
  const cancelRename = useRef(false);
  const [renaming, setRenaming] = useState(false); // titre libre : double-clic sur l'en-tête
  const [zoom, setZoom] = useState(null); // ratio de zoom d'une page web, affiché dans l'en-tête
  const [sun, setSun] = useState(0); // compteur de « levers de soleil » (thème Braise) : la clé relance l'animation
  const pulse = useCallback(() => setSun((n) => n + 1), []);
  useEffect(() => { if (!sun) return; const t = setTimeout(() => setSun(0), 3200); return () => clearTimeout(t); }, [sun]);
  const [launchEdit, setLaunchEdit] = useState(false); // lanceur / météo en cours de réglage : la tuile reprend une taille de formulaire
  const mini = (tile.type === "launcher" ? !!tile.launcher?.target : tile.type === "weather" ? !!tile.weather?.city : tile.type === "clock" ? !!tile.clock?.city : false) && !launchEdit;
  const minW = mini ? 70 : MIN_W, minH = mini ? 70 : MIN_H;
  const [data, setData] = useState(null); // lignes (JSON plat) de la dernière réponse d'une tuile MCP : source du tableau / graphique
  const [chartOpen, setChartOpen] = useState(false);
  const [maxi, setMaxi] = useState(false); // plein écran du dashboard : état local, jamais sauvegardé
  const ref = useRef(tile);
  ref.current = tile;

  const startMove = useDrag(
    () => ({ x: ref.current.x, y: ref.current.y }),
    (i, dx, dy) => onChange({ x: Math.max(0, i.x + dx), y: Math.max(0, i.y + dy) })
  );
  const startResize = useDrag(
    () => ({ w: ref.current.w, h: ref.current.h }),
    (i, dx, dy) => onChange({ w: Math.max(minW, i.w + dx), h: Math.max(minH, i.h + dy) })
  );

  return (
    <section
      className={`tile${tile.type === "weather" ? " tile-wx" : ""}${mini ? " tile-mini" : ""}${maxi ? " tile-max" : ""}`}
      style={{ ...(maxi ? {} : { left: tile.x, top: tile.y, width: tile.w, height: tile.h }), zIndex: maxi ? 9000 : tile.z, "--tile-fg": tile.color || undefined, "--tile-bg": tile.bg || undefined }}
      onPointerDownCapture={onFocus}
      onPointerMove={(e) => { // le reflet spéculaire suit le curseur (coupé en mode économique)
        if (document.documentElement.dataset.eco === "on") return;
        const r = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
        e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
      }}
    >
      <header className="tile-head" onPointerDown={maxi ? undefined : startMove}
        onDoubleClick={(e) => { if (!e.target.closest(".pal, .tile-close, .tile-btn, input")) setRenaming(true); }}>
        {renaming ? (
          <input className="tile-title-input" autoFocus defaultValue={title} maxLength={80} aria-label={t("Titre de la tuile")}
            onPointerDown={(e) => e.stopPropagation()} onFocus={(e) => e.target.select()}
            onKeyDown={(e) => { if (e.key === "Escape") { cancelRename.current = true; e.currentTarget.blur(); } if (e.key === "Enter") e.currentTarget.blur(); }}
            onBlur={(e) => { const v = e.target.value.trim(); if (!cancelRename.current && v && v !== title) onChange({ title: v }); cancelRename.current = false; setRenaming(false); }} />
        ) : (
          <span className="tile-title" title={t("Double-clic pour renommer")}>{title}</span>
        )}
        {zoom && tile.type === "url" && <span className="tile-zoom" title={t("Zoom adapté à la taille de la tuile")}>{Math.round(zoom * 100)} %</span>}
        <PalettePicker color={tile.color} bg={tile.bg} onChange={onChange} />
        {["skill", "mcp", "calendar"].includes(tile.type) && <AlertButton tileId={tile.id} kind={tile.type} alert={tile.alert} onChange={onChange} />}
        {tile.type === "mcp" && (
          <button className={`tile-btn tile-chartbtn${data?.raw.length ? "" : " nodata"}`} onPointerDown={(e) => e.stopPropagation()} onClick={() => setChartOpen((v) => !v)}
            title={chartOpen ? t("Revenir à la demande") : data?.raw.length ? t("Tableau et graphiques des données") : t("Tableau et graphiques (disponibles après une réponse qui renvoie une liste)")} aria-pressed={chartOpen}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M1.5 12.5h11M3.5 12V7.5M7 12V2.5M10.5 12V5" />
            </svg>
          </button>
        )}
        {!mini && (
          <button className="tile-btn tile-maxbtn" onPointerDown={(e) => e.stopPropagation()} onClick={() => setMaxi((v) => !v)}
            title={maxi ? t("Reprendre la taille initiale") : t("Agrandir sur tout le dashboard")} aria-pressed={maxi}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              {maxi ? <path d="M5 1.5V5H1.5M9 12.5V9h3.5M9 1.5V5h3.5M5 12.5V9H1.5" /> : <path d="M1.5 5V1.5H5M12.5 5V1.5H9M1.5 9v3.5H5M12.5 9v3.5H9" />}
            </svg>
          </button>
        )}
        <button className="tile-close" onPointerDown={(e) => e.stopPropagation()} onClick={onClose} title={t("Fermer")}>
          ×
        </button>
      </header>
      {sun > 0 && <div className="tile-sun" key={sun} aria-hidden="true" />}
      <RefreshPulse.Provider value={pulse}>
      <div className="tile-body"><Suspense fallback={null}>
        {tile.type === "url" && <WebTile url={tile.url} onZoom={setZoom} onFocus={onFocus} />}
        {tile.type === "skill" && <SkillTile onProblem={problem} skill={tile.skill} refresh={tile.refresh} onRefresh={(refresh) => onChange({ refresh })} onOpenDetail={onOpenDetail} />}
        {tile.type === "detail" && <DetailTile skill={tile.skill} itemId={tile.itemId} />}
        {tile.type === "mcp" && <>
          {chartOpen && <DataChart data={data || { raw: [], total: 0 }} config={tile.chart} onConfig={(chart) => onChange({ chart })} />}
          <div hidden={chartOpen}> {/* masquée, jamais démontée : la demande en cours et ses minuteries continuent */}
            <McpTile onProblem={problem} rules={tile.alert?.rules} mcp={tile.mcp} tileId={tile.id} prompt={tile.prompt} onPrompt={(prompt) => onChange({ prompt })} onOpenDetail={onOpenDetail} onItems={setData} />
          </div>
        </>}
        {tile.type === "system" && <SystemTile eco={document.documentElement.dataset.eco === "on"} interval={tile.interval} view={tile.view} onInterval={(interval) => onChange({ interval })} onView={(view) => onChange({ view })} onOpenDetail={onOpenDetail} />}
        {tile.type === "llmactivity" && <LlmActivityTile onOpenDetail={onOpenDetail} />}
        {tile.type === "terminal" && <TerminalTile onFocus={onFocus} tileId={tile.id} theme={document.documentElement.dataset.theme} />}
        {tile.type === "calendar" && <CalendarTile onProblem={problem} settings={tile.cal} onSettings={(cal) => onChange({ cal })} onOpenDetail={onOpenDetail} />}
        {tile.type === "vault" && <VaultTile onOpenDetail={onOpenDetail} />}
        {tile.type === "secret" && <SecretTile secretId={tile.secretId} onClose={onClose} />}
        {tile.type === "note" && <NoteTile text={tile.text} onText={(text) => onChange({ text })} />}
        {tile.type === "calc" && <CalcTile />}
        {tile.type === "skillgen" && <SkillGenTile />}
        {tile.type === "mcpadd" && <McpAddTile />}
        {tile.type === "mail" && <MailTile account={tile.account} onAccount={(account) => onChange({ account })} />}
        {tile.type === "launcher" && <LauncherTile launcher={tile.launcher} onLauncher={(launcher) => onChange({ launcher, w: 130, h: 150 })} onTitle={(title) => onChange({ title })}
          onEditing={(v) => { setLaunchEdit(v); if (v) onChange({ w: Math.max(ref.current.w, 280), h: Math.max(ref.current.h, 400) }); }} />}
        {tile.type === "health" && <HealthTile />}
        {tile.type === "knowledge" && <KnowledgeTile onOpenDetail={onOpenDetail} />}
        {tile.type === "kdoc" && <KnowledgeDetail base={tile.base} file={tile.file} chunk={tile.chunk} />}
        {tile.type === "weather" && <WeatherTile weather={tile.weather} onWeather={(weather, opts) => onChange({ weather, ...(opts?.resize ? { w: 190, h: 230 } : {}), ...(weather.city.name !== tile.weather?.city?.name ? { title: weather.city.name } : {}) })} onOpenDetail={onOpenDetail}
          onEditing={(v) => { setLaunchEdit(v); if (v) onChange({ w: Math.max(ref.current.w, 280), h: Math.max(ref.current.h, 380) }); }} />}
        {tile.type === "clock" && <ClockTile clock={tile.clock} onClock={(clock, opts) => onChange({ clock, ...(opts?.resize ? { w: 220, h: 240 } : {}), ...(clock.city.name !== tile.clock?.city?.name ? { title: clock.city.name } : {}) })}
          onEditing={(v) => { setLaunchEdit(v); if (v) onChange({ w: Math.max(ref.current.w, 280), h: Math.max(ref.current.h, 400) }); }} />}
        {tile.type === "tool" && <DetailView data={tile.data} />}
      </Suspense></div>
      </RefreshPulse.Provider>
      {!maxi && <div className="tile-resize" onPointerDown={startResize} title={t("Redimensionner")} />}
    </section>
  );
}

// Les gestionnaires passés par App sont recréés à chaque rendu mais ne dépendent que de l'id de la tuile : on ne redessine que si la tuile
// elle-même (ou le thème / mode éco, lus dans le DOM par certaines tuiles) change. Déplacer une tuile ne redessine plus les autres.
export default memo(Tile, (a, b) => a.tile === b.tile && a.look === b.look);

```

<!-- FILE: frontend/src/UnlockGate.jsx sha256=2e0102400171381e79954a9bdafa005492780195954e8e5eeb565df6183ef100 -->
```jsx
import { useEffect, useState } from "react";
import { vault } from "./api.js";
import { useT } from "./i18n.jsx";
import { getAskAtStart } from "./VaultNotice.jsx";

// Au démarrage : tant que le coffre est verrouillé, les MCP qui ont un mot de passe ou un jeton ne sont pas lancés.
// Cette fenêtre demande le mot de passe maître (ou crée le coffre) puis recharge l'interface pour relancer ces MCP.
export default function UnlockGate() {
  const t = useT();
  const [st, setSt] = useState(null);
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [later, setLater] = useState(false);
  const [asked, setAsked] = useState(false); // demandé explicitement (tuile d'un MCP) : s'affiche même si l'ouverture au démarrage est désactivée

  useEffect(() => {
    let off = false, tries = 0;
    const load = () => vault.status().then((s) => { if (!off) setSt(s); }).catch(() => { if (!off && tries++ < 20) setTimeout(load, 1500); });
    load();
    return () => { off = true; };
  }, []);

  useEffect(() => {
    const h = () => { setAsked(true); setLater(false); };
    window.addEventListener("vault-unlock-request", h);
    return () => window.removeEventListener("vault-unlock-request", h);
  }, []);

  if (!st || st.unlocked || later) return null;
  if (!asked && !(getAskAtStart() && st.locked_mcps?.length)) return null;
  const creating = !st.exists;
  const submit = async (e) => {
    e.preventDefault();
    if (creating && pw !== pw2) return setMsg(t("Les deux mots de passe sont différents"));
    setBusy(true); setMsg("");
    try {
      await (creating ? vault.setup(pw) : vault.unlock(pw));
      window.location.reload(); // les tuiles relancent leurs MCP, maintenant démarrables
    } catch (x) { setMsg(x.message); setBusy(false); setPw(""); }
  };
  return (
    <div className="unlock-gate" role="dialog" aria-modal="true">
      <form className="unlock-box" onSubmit={submit} autoComplete="off">
        <button type="button" className="win-x" onClick={() => setLater(true)} title={t("Plus tard")} aria-label={t("Plus tard")}>×</button>
        <strong>🔒 {creating ? t("Création de ton coffre de secrets") : t("Coffre verrouillé")}</strong>
        <p className="muted">{creating
          ? t("Les mots de passe et jetons des MCP sont gardés uniquement dans le coffre chiffré. Choisis un mot de passe maître (8 caractères minimum).")
          : t("Les MCP qui utilisent un mot de passe ou un jeton démarrent après le déverrouillage du coffre.")}</p>
        <input type="password" autoFocus placeholder={creating ? t("Nouveau mot de passe maître (8 caractères min)") : t("Mot de passe maître")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        {creating && <input type="password" placeholder={t("Confirmer le mot de passe maître")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />}
        {msg && <p className="err">{msg}</p>}
        <div className="unlock-actions">
          <button type="submit" className="primary" disabled={busy || !pw || (creating && (pw.length < 8 || !pw2))}>{creating ? t("Créer le coffre") : t("Déverrouiller")}</button>
          <button type="button" onClick={() => setLater(true)}>{t("Plus tard")}</button>
        </div>
      </form>
    </div>
  );
}

```

<!-- FILE: frontend/src/VaultNotice.jsx sha256=3c04d93d5b5b9edcf008b42ae2dbf321a88a769cfe65dbdb0df013fee2d2b26d -->
```jsx
import { useEffect, useState } from "react";
import { vault } from "./api.js";
import { useT } from "./i18n.jsx";

// Coffre verrouillé : les MCP qui ont un secret ne démarrent pas. Ces briques informent l'utilisateur et lui permettent de déverrouiller.
const KEY = "dashboard-vault-startup";
export const getAskAtStart = () => localStorage.getItem(KEY) !== "0";
export const setAskAtStart = (on) => localStorage.setItem(KEY, on ? "1" : "0");
export const requestUnlock = () => window.dispatchEvent(new Event("vault-unlock-request"));

// Liste des MCP bloqués par le coffre verrouillé (vide si déverrouillé ou Gateway injoignable).
export function useLockedMcps() {
  const [locked, setLocked] = useState([]);
  useEffect(() => {
    let off = false;
    const load = () => vault.status().then((s) => { if (!off) setLocked(s.locked_mcps || []); }).catch(() => {});
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 20000);
    window.addEventListener("vault-changed", load);
    return () => { off = true; clearInterval(id); window.removeEventListener("vault-changed", load); };
  }, []);
  return locked;
}

export function LockedNotice({ mcp }) {
  const t = useT();
  return (
    <div className="locked-note" role="alert">
      <p className="err">🔒 {mcp ? t("Le MCP « {mcp} » ne démarre pas : le coffre n'est pas déverrouillé.", { mcp }) : t("Des MCP ne démarrent pas : le coffre n'est pas déverrouillé.")}</p>
      <button type="button" className="primary" onClick={requestUnlock}>{t("Déverrouiller le coffre")}</button>
    </div>
  );
}

// Réglage : demander le mot de passe maître dès le démarrage (utile si des MCP ont un mot de passe dans le coffre).
export function StartupToggle() {
  const t = useT();
  const [on, setOn] = useState(getAskAtStart);
  return (
    <label className="vault-show" title={t("Désactivé : le coffre n'est demandé que depuis la tuile d'un MCP qui en a besoin, ou depuis la tuile Coffre.")}>
      <input type="checkbox" checked={on} onChange={(e) => { setAskAtStart(e.target.checked); setOn(e.target.checked); }} /> {t("Demander le coffre au démarrage (MCP avec mot de passe)")}
    </label>
  );
}

```

<!-- FILE: frontend/src/VaultTile.jsx sha256=87114cb32c51d1d43bee13191d86c128ce68452b9eb3dd455d99e9fc7cda8406 -->
```jsx
import { useCallback, useEffect, useState } from "react";
import { vault } from "./api.js";
import { StartupToggle } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";

// Coffre de secrets : création du mot de passe maître, déverrouillage, liste (sans mots de passe).
export default function VaultTile({ onOpenDetail }) {
  const t = useT();
  const [st, setSt] = useState(null); // { exists, unlocked }
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState("");
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const s = await vault.status();
      setSt(s);
      setEntries(s.unlocked ? await vault.list() : []);
    } catch (e) {
      setMsg(e.message);
    }
  }, []);

  useEffect(() => {
    refresh();
    const id = setInterval(() => { if (!document.hidden) refresh(); }, 15000); // détecte le verrouillage automatique
    window.addEventListener("vault-changed", refresh);
    return () => { clearInterval(id); window.removeEventListener("vault-changed", refresh); };
  }, [refresh]);

  // Après un déverrouillage ou une création : rechargement de la page, les tuiles relancent leurs MCP désormais démarrables.
  const run = async (fn) => {
    setBusy(true); setMsg("");
    try { await fn(); } catch (e) { setMsg(e.message); } finally { setBusy(false); setPw(""); setPw2(""); }
    refresh();
  };

  if (!st) {
    return (
      <div className="vault-lock">
        <p>{msg ? <span className="err">{t("Coffre indisponible : {error}", { error: msg })}</span> : t("Chargement…")}</p>
        {msg && <p className="muted">{t("Ferme complètement le Dashboard puis relance-le avec ./launch.sh (la Gateway et la fenêtre doivent être de la même version).")}</p>}
      </div>
    );
  }

  if (!st.unlocked) {
    const creating = !st.exists;
    const weak = creating && pw.length > 0 && pw.length < 8;
    return (
      <form className="vault-lock" autoComplete="off"
        onSubmit={(e) => { e.preventDefault(); if (creating && pw !== pw2) return setMsg(t("Les deux mots de passe sont différents")); run(async () => { await (creating ? vault.setup(pw) : vault.unlock(pw)); window.location.reload(); }); }}>
        {creating ? (
          <>
            <p><strong>{t("Création de ton coffre de secrets")}</strong></p>
            <p className="muted">{t("Aucun coffre n'existe encore. Invente un mot de passe maître : il protège tous tes secrets et sera demandé à chaque ouverture du coffre. Il n'est enregistré nulle part : en cas d'oubli, les secrets sont irrécupérables.")}</p>
          </>
        ) : (
          <>
            <p><strong>🔒 {t("Coffre verrouillé")}</strong></p>
            <p className="muted">{t("Entre ton mot de passe maître pour afficher tes secrets.")}</p>
          </>
        )}
        <input type={show ? "text" : "password"} autoFocus placeholder={creating ? t("Nouveau mot de passe maître (8 caractères min)") : t("Mot de passe maître")} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
        {creating && <input type={show ? "text" : "password"} placeholder={t("Confirmer le mot de passe maître")} value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" />}
        <label className="vault-show"><input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} /> {t("Afficher la saisie")}</label>
        {weak && <p className="err">{t("8 caractères minimum")}</p>}
        <button type="submit" className="primary" disabled={busy || !pw || weak || (creating && !pw2)}>{creating ? t("Créer le coffre") : t("Déverrouiller")}</button>
        {msg && <p className="err">{msg}</p>}
        <StartupToggle />
      </form>
    );
  }

  const f = filter.trim().toLowerCase();
  const shown = entries.filter((e) => !f || `${e.name} ${e.url} ${e.username} ${e.category}`.toLowerCase().includes(f));
  return (
    <>
      <div className="vault-bar">
        <input placeholder={t("Rechercher…")} value={filter} onChange={(e) => setFilter(e.target.value)} />
        <button onClick={() => onOpenDetail?.({ key: "secret:new", type: "secret", secretId: "new", title: t("Nouveau secret") })}>{t("+ Nouveau")}</button>
        <button onClick={() => run(() => vault.lock())}>{t("Verrouiller")}</button>
      </div>
      {msg && <p className="err">{msg}</p>}
      <StartupToggle />
      <p className="muted">{t("{n} secret(s)", { n: entries.length })}</p>
      <div className="cols">{shown.map((e) => (
        <article key={e.id} className="item clickable low" title={t("Cliquer pour voir / modifier")}
          onClick={() => onOpenDetail?.({ key: `secret:${e.id}`, type: "secret", secretId: e.id, title: e.name })}>
          <strong>{e.name}</strong>
          {e.system && <span className="muted">🔗 {t("Géré par le Dashboard (MCP, mail, LLM)")}</span>}
          <p>{[e.username, e.url].filter(Boolean).join(" · ")}</p>
        </article>
      ))}</div>
    </>
  );
}

```

<!-- FILE: frontend/src/WaveBackground.jsx sha256=536caf0c26794abadc39ef5c5adef07e25166504d62c751fa8e5f9ffe0711b68 -->
```jsx
import { useEffect, useRef } from "react";

// Ondulation d'arrière-plan façon PS3 (XMB) : rubans de soie en dégradé qui ondulent lentement, derrière les tuiles.
// Canvas plein écran, ~30 images/s, en pause quand la fenêtre est masquée ; coupée si le système demande moins d'animations.
// Deux fines lignes ondulantes en dégradé (le reste du décor reste calme) : trait lumineux + très fin ruban translucide dessous.
const RIBBONS = [
  { amp: 0.07, freq: 1.3, speed: 0.14, base: 0.66, thick: 0.020, phase: 0.0, a: 0.95, line: 2.6 },
  { amp: 0.05, freq: 2.1, speed: -0.11, base: 0.75, thick: 0.012, phase: 2.4, a: 0.75, line: 1.6 },
];

export default function WaveBackground({ theme }) {
  const ref = useRef();
  useEffect(() => {
    const cv = ref.current, ctx = cv.getContext("2d");
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const dark = theme === "zenith" || theme === "ember";
    let raf, last = 0, w = 0, h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5); // plafonné : le fond ne doit pas coûter cher
      w = window.innerWidth; h = window.innerHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = (ts) => {
      raf = requestAnimationFrame(draw);
      if (document.hidden || ts - last < 33) return;
      last = ts;
      const t = ts / 1000;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = dark ? "lighter" : "source-over";
      RIBBONS.forEach((r, i) => {
        const y = (x, off) => h * (r.base + off) + Math.sin((x / w) * Math.PI * 2 * r.freq + t * r.speed * 2 + r.phase) * h * r.amp
          + Math.sin((x / w) * Math.PI * 2 * r.freq * 0.55 - t * r.speed * 1.3 + r.phase * 2) * h * r.amp * 0.55;
        const lower = (x) => y(x, r.thick) + Math.sin((x / w) * 5 + t * 0.3 + i) * h * 0.02; // bord inférieur décalé : ruban « soie »

        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x, 0));
        for (let x = w + 8; x >= 0; x -= 8) ctx.lineTo(x, lower(x));
        ctx.closePath();

        // Dégradé horizontal (bleu, cyan, violet, rose) dont la teinte dérive lentement ; transparent aux deux bords.
        const h0 = (dark ? 200 : 165) + i * 55 + Math.sin(t * 0.07 + i) * 30; // clair : sarcelle -> bleu ; sombre : bleu -> violet
        const [sat, lig] = dark ? [92, 64] : [95, 72];
        const grad = (alphaMax) => {
          const gx = ctx.createLinearGradient(0, 0, w, 0);
          [[0, 0], [0.2, 0.7], [0.5, 1], [0.8, 0.7], [1, 0]].forEach(([p, f], j) => gx.addColorStop(p, `hsla(${h0 + j * 40}, ${sat}%, ${lig}%, ${alphaMax * f})`));
          return gx;
        };
        // 1) très fin ruban translucide
        ctx.fillStyle = grad(r.a * (dark ? 0.28 : 0.40));
        ctx.fill();
        // 2) trait lumineux sur l'arête supérieure, avec halo
        ctx.beginPath();
        for (let x = 0; x <= w + 8; x += 8) ctx[x ? "lineTo" : "moveTo"](x, y(x, 0));
        ctx.shadowColor = `hsla(${h0 + 50}, ${sat}%, ${lig}%, ${dark ? 0.9 : 0.8})`;
        ctx.shadowBlur = 16;
        ctx.strokeStyle = grad(r.a * (dark ? 0.85 : 0.95));
        ctx.lineWidth = r.line;
        ctx.lineCap = "round";
        ctx.stroke();
        ctx.shadowBlur = 0;
      });
    };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
  }, [theme]);
  return <canvas ref={ref} className="waves" aria-hidden="true" />;
}

```

<!-- FILE: frontend/src/WeatherTile.jsx sha256=b05ca8ddb90cd64f845023579baaa7e594dc1d4548a879143dff8d0849c46a11 -->
```jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { asleep } from "./sleep.js";
import { weatherApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import { useRefreshPulse } from "./refreshPulse.js";
import { WEATHER_LABELS, WeatherIcon } from "./weatherIcons.jsx";

const REFRESH_MIN = 15; // la météo bouge lentement : une relance toutes les 15 min suffit (cache Gateway de 10 min)

// Tuile météo : image (soleil, nuage, pluie…), nom de la ville et température. Ville et unité (°C / °F) se règlent
// dans la tuile (⚙) ; un clic ouvre le détail (humidité, vent, prévisions). Données : MCP météo (Open-Meteo, sans clé).
export default function WeatherTile({ weather, onWeather, onOpenDetail, onEditing }) {
  const { t, locale } = useI18n();
  const pulse = useRefreshPulse();
  const city = weather?.city;
  const unit = weather?.unit || "celsius";
  const [editing, setEditingRaw] = useState(!city);
  const setEditing = (v) => { setEditingRaw(v); onEditing?.(v); };
  useEffect(() => { onEditing?.(!city); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(async (force = false, quiet = false) => {
    if (!city) return;
    setLoading(true); setErr("");
    try {
      const d = await weatherApi.get(city.lat, city.lon, unit, force);
      if (!alive.current) return;
      setData(d);
      if (!quiet) pulse();
    } catch (e) { if (alive.current) setErr(e.message); } finally { if (alive.current) setLoading(false); }
  }, [city?.lat, city?.lon, unit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setData(null); load(false, true); }, [load]);
  useEffect(() => { if (!city) return; const id = setInterval(() => { if (!asleep()) load(true); }, REFRESH_MIN * 60000); return () => clearInterval(id); }, [load, city]);

  const label = (k) => t(WEATHER_LABELS[k] || "Couvert");
  const openDetail = () => data && onOpenDetail?.({
    key: `wx:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`, type: "tool", title: `${t("Météo")} · ${city.name}`,
    data: {
      [t("ville")]: [city.name, city.region, city.country].filter(Boolean).join(", "),
      [t("conditions")]: label(data.icon),
      [t("température")]: `${data.temperature}${data.temperature_symbol}`,
      [t("ressenti")]: `${data.feels_like}${data.temperature_symbol}`,
      [t("aujourd'hui")]: `${data.today.min}${data.temperature_symbol} / ${data.today.max}${data.temperature_symbol} · ${t("pluie {p} %", { p: data.today.rain_probability ?? 0 })}`,
      [t("humidité")]: `${data.humidity} %`,
      [t("vent")]: `${data.wind} ${data.wind_symbol}`,
      [t("précipitations")]: `${data.precipitation} mm`,
      [t("prévisions")]: data.forecast.map((f) => `${new Date(f.date + "T12:00").toLocaleDateString(locale, { weekday: "short", day: "numeric" })} · ${label(f.icon)} · ${f.min}${data.temperature_symbol} / ${f.max}${data.temperature_symbol} · ${t("pluie {p} %", { p: f.rain_probability ?? 0 })}`),
      [t("mis à jour")]: new Date(data.updated).toLocaleString(locale),
      [t("source")]: "Open-Meteo",
    },
  });

  if (editing) return <CityForm initial={weather} onCancel={city ? () => setEditing(false) : null}
    onSave={(w) => { onWeather(w, { resize: true }); setEditing(false); }} />;

  return (
    <div className={`wx ${loading ? "busy" : ""}`} role="button" tabIndex={0} onClick={openDetail} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && openDetail()}
      title={data ? t("{city} : {cond}. Clic : détail et prévisions", { city: city.name, cond: label(data.icon) }) : city.name}>
      <div className="wx-img">{data ? <WeatherIcon kind={data.icon} size={96} /> : <span className="wx-wait">{err ? "⚠" : "…"}</span>}</div>
      <div className="wx-city">{city.name}</div>
      <div className="wx-temp">{data ? `${data.temperature}${data.temperature_symbol}` : "—"}</div>
      {data && <div className="wx-sub">{label(data.icon)} · {data.today.min}° / {data.today.max}°</div>}
      {err && <div className="wx-err" title={err}>{err}</div>}
      <div className="wx-tools" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <button title={t("Changer d'unité")} onClick={() => onWeather({ ...weather, unit: unit === "celsius" ? "fahrenheit" : "celsius" })}>{unit === "celsius" ? "°C" : "°F"}</button>
        <button title={t("Actualiser")} onClick={() => load(true)}>↻</button>
        <button title={t("Choisir la ville et l'unité")} onClick={() => setEditing(true)}>⚙</button>
      </div>
    </div>
  );
}

function CityForm({ initial, onSave, onCancel }) {
  const { t } = useI18n();
  const [q, setQ] = useState(initial?.city?.name || "");
  const [results, setResults] = useState([]);
  const [city, setCity] = useState(initial?.city || null);
  const [unit, setUnit] = useState(initial?.unit || "celsius");
  const [state, setState] = useState({ kind: "", text: "" });
  const seq = useRef(0);

  useEffect(() => { // recherche différée : une requête par pause de frappe
    if (q.trim().length < 2 || q.trim() === city?.name) { setResults([]); return; }
    const n = ++seq.current;
    const id = setTimeout(async () => {
      setState({ kind: "", text: t("Recherche…") });
      try {
        const r = await weatherApi.search(q);
        if (n !== seq.current) return;
        setResults(r); setState({ kind: r.length ? "" : "err", text: r.length ? "" : t("Aucune ville trouvée") });
      } catch (e) { if (n === seq.current) setState({ kind: "err", text: e.message }); }
    }, 250);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (r) => { setCity({ name: r.name, country: r.country, region: r.region, lat: r.latitude, lon: r.longitude }); setQ(r.name); setResults([]); };
  return (
    <div className="wx-form" onPointerDown={(e) => e.stopPropagation()}>
      <input value={q} autoFocus placeholder={t("Ville (ex. Lyon, Montréal, Tokyo)")} onChange={(e) => { setQ(e.target.value); if (city && e.target.value !== city.name) setCity(null); }} />
      {state.text && <p className={state.kind === "err" ? "err" : "muted"}>{state.text}</p>}
      {results.length > 0 && (
        <ul className="wx-results">
          {results.map((r, i) => <li key={i}><button onClick={() => pick(r)}>{r.name}<small>{[r.region, r.country].filter(Boolean).join(", ")}</small></button></li>)}
        </ul>
      )}
      {city && <p className="wx-picked">📍 {[city.name, city.region, city.country].filter(Boolean).join(", ")}</p>}
      <div className="wx-units" role="radiogroup" aria-label={t("Unité")}>
        {[["celsius", "°C Celsius"], ["fahrenheit", "°F Fahrenheit"]].map(([id, name]) => (
          <button key={id} className={unit === id ? "on" : ""} onClick={() => setUnit(id)}>{name}</button>
        ))}
      </div>
      <div className="launch-row">
        <button className="launch-ok" disabled={!city} onClick={() => onSave({ city, unit })}>{t("Enregistrer")}</button>
        {onCancel && <button onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/WebTile.jsx sha256=f4f438914501c7bc4081495f1d9d7af8348f18ba28f597c5180bd0552a2f449c -->
```jsx
import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.jsx";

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

  return (
    <div ref={wrap} className="web-wrap">
      <webview ref={view} src={url} className="web" partition="persist:dashboard-web" allowpopups="true" />
      {err && <div className="web-err" style={{ position: "absolute", inset: "auto 8px 8px 8px", padding: "8px 10px", borderRadius: 8, background: "rgba(209,69,59,.92)", color: "#fff", fontSize: 12 }}>{t("Chargement impossible : {err}", { err })} <button onClick={() => { setErr(null); view.current.reload(); }} style={{ marginLeft: 8 }}>{t("Réessayer")}</button></div>}
    </div>
  );
}

```

<!-- FILE: frontend/src/alertRules.js sha256=7dd51a1815944ec4ddcaf52e5bf9fb4b4eda7c6f10064acabaab7815bc068f57 -->
```javascript
// Déclencheurs personnalisés d'une tuile MCP : tile.alert.rules = { down, keyword, min }.
//  down    : le MCP passe « inactif » ;
//  keyword : un mot (insensible à la casse) apparaît dans le résultat ;
//  min     : le résultat compte au moins N lignes (0 = désactivé).
export const DEFAULT_RULES = { down: false, keyword: "", min: 0 };

// Renvoie la raison du déclenchement (texte) ou "" ; `last` mémorise la dernière signature pour ne sonner qu'une fois par changement.
export function resultTrigger(rules, result, last) {
  const r = { ...DEFAULT_RULES, ...rules };
  const rows = result?.raw?.length ? result.raw : result?.items || [];
  const hit = [];
  const kw = String(r.keyword || "").trim().toLowerCase();
  if (kw) {
    const matching = rows.filter((x) => JSON.stringify(x).toLowerCase().includes(kw));
    if (matching.length || String(result?.answer || "").toLowerCase().includes(kw)) hit.push(`kw:${kw}:${JSON.stringify(matching).length}`);
  }
  if (r.min > 0 && rows.length >= r.min) hit.push(`min:${rows.length}`);
  const sig = hit.join("|");
  if (!sig || sig === last.current) { if (!sig) last.current = ""; return false; }
  last.current = sig;
  return true;
}

```

<!-- FILE: frontend/src/align.js sha256=48c06722c82ec69a4ed52325d64ba13ceaff5f168394bfb8c319247d9292890f -->
```javascript
// Rangement à partir du coin haut-gauche : la tuile la plus proche de ce coin donne l'origine et la hauteur.
// Les tuiles sont rangées dans l'ordre de lecture (rangée puis gauche -> droite), en gardant chacune sa largeur,
// à la suite les unes des autres ; retour à la ligne quand la fenêtre est pleine. Marges et écarts égaux : rangées étirées jusqu aux marges droite et basse.
const GAP = 12, MARGIN = 16;

export function alignTiles(tiles, areaW = window.innerWidth) {
  const movable = tiles.filter((t) => t.type !== "detail" && t.type !== "tool");
  if (movable.length < 2) return tiles;
  const ref = [...movable].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  const x0 = Math.max(MARGIN, Math.min(ref.x, 60)), y0 = Math.max(MARGIN, Math.min(ref.y, 60));
  const h = ref.h;

  // Ordre de lecture : rangées regroupées par bord haut proche, puis x croissant.
  const byY = [...movable].sort((a, b) => a.y - b.y);
  const rows = [];
  for (const t of byY) {
    const r = rows[rows.length - 1];
    if (r && t.y - r.y0 <= h / 2) r.items.push(t); else rows.push({ y0: t.y, items: [t] });
  }
  const order = rows.flatMap((r) => r.items.sort((a, b) => a.x - b.x));

  const maxW = Math.max(220, areaW - x0 - MARGIN);
  const place = new Map();
  const rowsOut = []; // rangées après retour à la ligne : { items: [{t, w}] }
  let x = x0, cur = null;
  for (const t of order) {
    const w = Math.min(t.w, maxW);
    if (!cur || (x > x0 && x + w > x0 + maxW)) { cur = []; rowsOut.push(cur); x = x0; }
    cur.push({ t, w });
    x += w + GAP;
  }
  // Bordures égales tout autour et même écart entre tuiles : chaque rangée assez remplie s'étire en largeur jusqu'à la marge droite
  // (mini-tuiles lanceur/météo gardent leur largeur), et les rangées s'étirent en hauteur jusqu'à la marge du bas (hauteur égale pour toutes).
  const mini = (t) => (t.type === "launcher" && t.launcher?.target) || (t.type === "weather" && t.weather?.city) || (t.type === "clock" && t.clock?.city);
  for (const r of rowsOut) {
    const used = r.reduce((n, o) => n + o.w, 0) + GAP * (r.length - 1);
    const flex = r.filter((o) => !mini(o.t));
    const flexW = flex.reduce((n, o) => n + o.w, 0);
    if (flex.length && used >= 0.6 * maxW && used !== maxW) {
      const k = (flexW + (maxW - used)) / flexW;
      let acc = 0;
      flex.forEach((o, i) => { const w = i === flex.length - 1 ? flexW + (maxW - used) - acc : Math.round(o.w * k); o.w = w; acc += w; });
    }
  }
  const areaH = window.innerHeight;
  const rowH = Math.max(h, Math.floor((areaH - y0 - MARGIN - GAP * (rowsOut.length - 1)) / rowsOut.length));
  rowsOut.forEach((r, ri) => {
    let xx = x0;
    for (const { t, w } of r) { place.set(t.id, { x: xx, y: y0 + ri * (rowH + GAP), w, h: rowH }); xx += w + GAP; }
  });
  return tiles.map((t) => (place.has(t.id) ? { ...t, ...place.get(t.id) } : t));
}

```

<!-- FILE: frontend/src/api.js sha256=21be227af8bada3e8696209d680398697d7ac53e7c24d9bdd18e411c164e32e1 -->
```javascript
// En dev, le proxy Vite sert /api ; en prod (file:// dans Electron) on vise la Gateway directement.
export const API = import.meta.env.DEV ? "" : "http://127.0.0.1:8000";

export const getSkills = () => fetch(`${API}/api/skills`).then((r) => r.json());
export const getLayout = () => fetch(`${API}/api/layout`).then((r) => r.json());
// keepalive : la requête part même si la fenêtre se ferme. Rejette si la Gateway répond une erreur HTTP.
const put = (path, value) =>
  fetch(`${API}${path}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(value), keepalive: true })
    .then((r) => { if (!r.ok) throw new Error(`PUT ${path} : ${r.status}`); });
export const saveLayout = (tiles) => put("/api/layout", tiles);
export const getDetail = (skill, id) =>
  fetch(`${API}/api/skills/${skill}/detail?id=${encodeURIComponent(id)}`).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || r.statusText);
    return body;
  });

export const getRegistry = () => fetch(`${API}/api/registry`).then((r) => r.json());
export const saveRegistry = (reg) => put("/api/registry", reg);
export const getTheme = () => fetch(`${API}/api/theme`).then((r) => r.json());
export const saveTheme = (t) => put("/api/theme", t);
export const getBackground = () => fetch(`${API}/api/background`).then((r) => r.json());
export const saveBackground = (bg) => put("/api/background", bg);
export const getMcpCatalog = () => fetch(`${API}/api/mcps/catalog`).then((r) => r.json());
// Prompt d'un Skill (texte seul : outils autorisés et schéma de sortie restent ceux du dossier du skill)
export const skillPrompt = {
  get: (name) => secureCall(`/api/skills/prompt?name=${encodeURIComponent(name)}`),
  save: (name, prompt) => secureCall(`/api/skills/prompt/save?name=${encodeURIComponent(name)}`, "PUT", { prompt }),
  reset: (name) => secureCall(`/api/skills/prompt/reset?name=${encodeURIComponent(name)}`, "POST", {}),
};
// Générateur de skills : options (MCP + outils présents), création et suppression physique d'un skill généré
export const skillGen = {
  options: () => secureCall("/api/skills/generator/options"),
  create: (d) => secureCall("/api/skills/generator/create", "POST", d),
  remove: (name) => secureCall(`/api/skills/delete?name=${encodeURIComponent(name)}`, "POST", {}),
};
export const getMcps = (refresh = false) =>
  fetch(`${API}/api/mcps${refresh ? "?refresh=1" : ""}`).then(async (r) => {
    const body = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(body.error || r.statusText);
    return body;
  });
export const getSystem = () => fetch(`${API}/api/system`).then((r) => { if (!r.ok) throw new Error(r.statusText); return r.json(); });

// Coffre de secrets : chaque appel porte le jeton du lancement (exposé par le preload d'Electron).
async function secureCall(path, method = "GET", body) {
  const r = await fetch(`${API}${path}`, {
    method,
    headers: { "Content-Type": "application/json", "X-Dashboard-Token": window.dashboard?.token || "" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || r.statusText), { status: r.status });
  return data;
}
export const secureGet = (path) => secureCall(path);
export const soundsApi = {
  list: () => secureCall("/api/sounds"),
  add: (name, data) => secureCall("/api/sounds/add", "POST", { name, data }),
  get: (name) => secureCall(`/api/sounds/get?name=${encodeURIComponent(name)}`),
  remove: (name) => secureCall("/api/sounds/remove", "POST", { name }),
};
const vaultCall = (path, method, body) => secureCall(`/api/vault/${path}`, method, body);
const q = (id) => `?id=${encodeURIComponent(id)}`;
export const vault = {
  status: () => vaultCall("status"),
  setup: (password) => vaultCall("setup", "POST", { password }),
  unlock: (password) => vaultCall("unlock", "POST", { password }),
  lock: () => vaultCall("lock", "POST", {}),
  list: () => vaultCall("entries"),
  get: (id) => vaultCall(`entry${q(id)}`),
  add: (e) => vaultCall("entries/add", "POST", e),
  update: (id, e) => vaultCall(`entry/update${q(id)}`, "PUT", e),
  remove: (id) => vaultCall(`entry/remove${q(id)}`, "POST", {}),
};
export const notifyVaultChanged = () => window.dispatchEvent(new Event("vault-changed"));

// Ajout d'un MCP : validation (essai réel), intégration (copie + agrégateur), liste documentée, suppression des MCP ajoutés.
export const mcpAdmin = {
  info: () => secureCall("/api/mcps/info"),
  validate: (spec) => secureCall("/api/mcps/validate", "POST", spec),
  add: (spec) => secureCall("/api/mcps/add", "POST", spec),
  remove: (name) => secureCall("/api/mcps/remove", "POST", { name }),
};

// Demande en langage naturel sur un MCP : 1) reformulation, 2) exécution (lecture seule sauf autorisation explicite).
export const mcpAsk = {
  rewrite: (mcp, request) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/rewrite`, "POST", { request }),
  // max_age (s) : un résultat en cache plus récent est renvoyé sans solliciter le LLM ; 0 = forcer
  run: (mcp, request, allow_write, limit, tile, max_age = 0) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/run`, "POST", { request, allow_write, limit, tile, max_age }),
};

// Moteur LLM (local embarqué ou API compatible OpenAI : OpenAI, Ollama...). La clé n'est jamais relue côté front.
let lastEngine = null; // dernier moteur actif connu (description)
import { setRefreshDefault } from "./refreshDefault.js";
export const llmApi = {
  get: () => secureCall("/api/llm").then((c) => { setRefreshDefault(c.refresh_default); if (lastEngine === null) lastEngine = c.active; return c; }),
  // après chaque enregistrement réussi, toutes les tuiles sont prévenues (« llm-changed ») ; si le moteur actif a changé,
  // « llm-engine-changed » : les tuiles relancent alors leur demande, l'une après l'autre (voir llmQueue.js)
  save: (cfg) => secureCall("/api/llm/save", "PUT", cfg).then((c) => {
    const changed = lastEngine !== null && c.active !== lastEngine;
    lastEngine = c.active;
    setRefreshDefault(c.refresh_default);
    window.dispatchEvent(new Event("llm-changed"));
    if (changed) window.dispatchEvent(new Event("llm-engine-changed"));
    return c;
  }),
  models: (cfg) => secureCall("/api/llm/models", "POST", cfg),
  download: (model) => secureCall("/api/llm/local/download", "POST", { model }),
  test: (cfg) => secureCall("/api/llm/test", "POST", cfg),
  activity: () => secureCall("/api/llm/activity"),
  clearActivity: () => secureCall("/api/llm/activity/clear", "POST", {}),
};

// Identifiants d'un MCP (Jira, Confluence) : le jeton est enregistré côté Gateway et jamais relu (seulement « enregistré » + 4 car.).
export const mcpCreds = {
  get: (mcp, tile) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials?tile=${encodeURIComponent(tile || "")}`),
  // scope : "shared" = identifiants communs à toutes les tuiles du MCP ; "tile" = propres à cette tuile
  save: (mcp, values, tile, scope) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials/save`, "PUT", { values, tile, scope }),
  reset: (tile) => secureCall("/api/mcps/credentials/reset", "POST", { tile }),
  test: (mcp, tile) => secureCall(`/api/mcps/${encodeURIComponent(mcp)}/credentials/test`, "POST", { tile }),
};

// Client mail (IMAP/POP3 + SMTP) : les mots de passe de compte restent côté Gateway, jamais relus.
const mq = (o) => "?" + new URLSearchParams(Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== ""))).toString();
export const mail = {
  accounts: () => secureCall("/api/mail/accounts"),
  addAccount: (a) => secureCall("/api/mail/accounts/add", "POST", a),
  updateAccount: (id, a) => secureCall(`/api/mail/accounts/update${mq({ id })}`, "PUT", a),
  removeAccount: (id) => secureCall(`/api/mail/accounts/remove${mq({ id })}`, "POST", {}),
  folders: (account) => secureCall(`/api/mail/folders${mq({ account })}`),
  messages: (account, folder, offset, q) => secureCall(`/api/mail/messages${mq({ account, folder, offset, q })}`),
  message: (account, folder, uid) => secureCall(`/api/mail/message${mq({ account, folder, uid })}`),
  send: (m) => secureCall("/api/mail/send", "POST", m),
  remove: (account, folder, uid) => secureCall("/api/mail/delete", "POST", { account, folder, uid }),
  flag: (account, folder, uid, flag, on) => secureCall("/api/mail/flag", "POST", { account, folder, uid, flag, on }),
  move: (account, folder, uid, to) => secureCall("/api/mail/move", "POST", { account, folder, uid, to }),
  sync: (account) => secureCall("/api/mail/sync", "POST", { account }),
};

// Météo (MCP météo via la Gateway, Open-Meteo : sans clé)
export const weatherApi = {
  search: (q) => secureCall(`/api/weather/search?q=${encodeURIComponent(q)}`),
  get: (lat, lon, unit, force) => secureCall(`/api/weather?lat=${lat}&lon=${lon}&unit=${unit}${force ? "&force=1" : ""}`),
};

// Bases de connaissances (documents indexés en BM25, persistants)
export const knowledgeApi = {
  list: () => secureCall("/api/knowledge"),
  create: (name) => secureCall("/api/knowledge/create", "POST", { name }),
  delete: (name) => secureCall("/api/knowledge/delete", "POST", { name }),
  docs: (base) => secureCall(`/api/knowledge/docs?base=${encodeURIComponent(base)}`),
  add: (base, name, data) => secureCall("/api/knowledge/add", "POST", { base, name, data }),
  remove: (base, file) => secureCall("/api/knowledge/remove", "POST", { base, file }),
  search: (base, q, k = 8) => secureCall(`/api/knowledge/search?base=${encodeURIComponent(base)}&q=${encodeURIComponent(q)}&k=${k}`),
  chunk: (base, file, n) => secureCall(`/api/knowledge/chunk?base=${encodeURIComponent(base)}&file=${encodeURIComponent(file)}&n=${n}`),
  text: (base, file) => secureCall(`/api/knowledge/text?base=${encodeURIComponent(base)}&file=${encodeURIComponent(file)}`),
};

// Santé de l'application (tuile « Santé ») et espaces de travail (jeux de tuiles nommés)
export const healthApi = {
  get: () => secureCall("/api/health"),
  cleanup: () => secureCall("/api/health/cleanup", "POST", {}),
};
export const getScreens = () => fetch(`${API}/api/screens`).then((r) => r.json());
export const saveScreens = (s) => put("/api/screens", s);
export const getWorkspaces = () => fetch(`${API}/api/workspaces`).then((r) => r.json());
export const saveWorkspaces = (ws) => put("/api/workspaces", ws);

```

<!-- FILE: frontend/src/colors.js sha256=5864ad569131d8082c5bce77fb9f05a8c6a5f683311a810575baf8bb53a60821 -->
```javascript
// Couleurs automatiques d'une nouvelle tuile : fond pastel de teinte variée + texte de même teinte, assez contrasté (WCAG AA ≥ 4.5).
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// Une teinte par type de tuile (thème) : toutes les tuiles du même type partagent les mêmes couleurs.
const HUES = { skill: 160, mcp: 190, url: 212, system: 85, vault: 235, calendar: 175, terminal: 200 }; // famille sarcelle / bleu doux (esprit Clinova)
export function autoColors(type) {
  const hue = HUES[type] ?? 280;
  const bg = hslToHex(hue, 42, 93);
  let color = hslToHex(hue, 60, 14);
  if (contrast(bg, color) < 4.5) color = "#111111";
  return { bg, color };
}

// Couleurs d'une tuile `type` : on reprend celles d'une tuile existante du même type (même thème, y compris
// personnalisé), sinon couleurs générées.
export function themeColors(tiles, type) {
  const same = tiles.find((t) => t.type === type && t.bg && t.color);
  return same ? { bg: same.bg, color: same.color } : autoColors(type);
}

// Complète les tuiles sans couleurs (anciennes sauvegardes) avec le thème de leur type.
export function colorize(tiles, others = []) {
  const out = [];
  for (const t of tiles) out.push(t.bg && t.color ? t : { ...t, ...themeColors([...tiles, ...out, ...others], t.type) });
  return out;
}

```

<!-- FILE: frontend/src/i18n.jsx sha256=ea102df882842c301a54c26b3013c583553d4c0919e390df3f090b9e3b0cdcc7 -->
```jsx
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "./locales/en/index.js";

// i18n français / anglais, sans dépendance. La CLÉ d'une traduction est le texte FRANÇAIS lui-même :
//   const t = useT();   t("Fermer")   t("{n} messages", { n: 3 })
// Français = le texte tel quel ; anglais = locales/en/*.js (clé manquante : le français s'affiche et, en dev, un avertissement est émis).
// Langue : préférence « auto » (langue du système : français si elle commence par « fr », sinon anglais), « fr » ou « en »,
// mémorisée (localStorage) ; le changement est immédiat (tout le contexte se met à jour, sans rechargement).
const KEY = "dashboard-lang";
const detect = () => (String((navigator.languages && navigator.languages[0]) || navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en");
const readPref = () => { try { const v = localStorage.getItem(KEY); return v === "fr" || v === "en" ? v : "auto"; } catch { return "auto"; } };

let current = readPref() === "auto" ? detect() : readPref(); // langue effective, lisible hors React (tr, locale)
const warned = new Set();

function translate(lang, fr, vars) {
  let s = fr;
  if (lang === "en") {
    s = en[fr];
    if (s === undefined) {
      s = fr;
      if (import.meta.env.DEV && !warned.has(fr)) { warned.add(fr); console.warn(`[i18n] traduction anglaise manquante : « ${fr} »`); }
    }
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

export const tr = (fr, vars) => translate(current, fr, vars); // hors composant (rendu non réactif : à éviter dans l'interface)
export const localeOf = (lang) => (lang === "en" ? "en-US" : "fr-FR");
export const locale = () => localeOf(current);

const Ctx = createContext({ lang: current, pref: "auto", setPref: () => {}, t: tr, locale: locale() });

export function I18nProvider({ children }) {
  const [pref, setPrefState] = useState(readPref);
  const [sys, setSys] = useState(detect);
  const lang = pref === "auto" ? sys : pref;
  current = lang;
  const setPref = useCallback((p) => {
    const v = p === "fr" || p === "en" ? p : "auto";
    try { v === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch { /* stockage indisponible : préférence non mémorisée */ }
    setPrefState(v);
  }, []);
  useEffect(() => { const h = () => setSys(detect()); window.addEventListener("languagechange", h); return () => window.removeEventListener("languagechange", h); }, []);
  useEffect(() => { document.documentElement.lang = lang; window.dashboard?.setLang?.(lang, pref); }, [lang, pref]);
  const value = useMemo(() => ({ lang, pref, setPref, t: (fr, vars) => translate(lang, fr, vars), locale: localeOf(lang) }), [lang, pref, setPref]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx); // { lang, pref, setPref, t, locale }
export const useT = () => useContext(Ctx).t;

```

<!-- FILE: frontend/src/infoContent.js sha256=f3f483d586cb8127329c44528556596acaa173a2f66cb48601068aba647e1567 -->
```javascript
// Contenu du didacticiel, FR et EN côte à côte (aucune clé de traduction à synchroniser).
// imgs : noms de captures (src/assets/tutorial/<langue>-<nom>.jpg, générées par scripts/screenshots).
// themeGallery : affiche la galerie des 5 thèmes.
export const THEME_SHOTS = [
  ["theme-glass", "Liquid Glass"], ["theme-zenith", "Zenith"], ["theme-lightning", "Lightning"], ["theme-mint", { fr: "Menthe", en: "Mint" }], ["theme-ember", { fr: "Braise", en: "Ember" }],
];

export const CHAPTERS = [
  {
    id: "welcome", icon: "👋",
    fr: { title: "Bienvenue", intro: "Ce dashboard est un tableau de bord modulaire fait de tuiles que tu places où tu veux. Chaque tuile est un petit outil : un skill qui tourne tout seul (tri de mails…), une demande libre à un MCP (Jira, Confluence, Outlook…), une page web, un terminal, une note, une calculatrice, un client mail…", points: [
      "Tout est local : l'application, la Gateway (Python) et le LLM embarqué tournent sur ta machine. Rien n'est envoyé ailleurs sauf si tu choisis un LLM distant ou une page web.",
      "Tout se règle depuis le menu « + » à droite, une capsule qui s'ouvre au clic (ajouter, retirer, ouvrir) et depuis les menus de la fenêtre (Thème, Fond, LLM, Langue, Aide).",
      "Ta disposition (position, taille, couleur de chaque tuile) est enregistrée automatiquement dans le dossier du projet et retrouvée au prochain lancement.",
      "Ce didacticiel suit l'ordre naturel : tuiles, menu +, MCP, skills, applications, thèmes, LLM, données. Utilise le sommaire à gauche ou les boutons Précédent / Suivant."] },
    en: { title: "Welcome", intro: "This dashboard is a modular board made of tiles you place wherever you like. Each tile is a small tool: a skill that runs by itself (mail triage…), a free-form request to an MCP (Jira, Confluence, Outlook…), a web page, a terminal, a note, a calculator, a mail client…", points: [
      "Everything is local: the app, the Gateway (Python) and the embedded LLM run on your machine. Nothing is sent elsewhere unless you pick a remote LLM or open a web page.",
      "Everything is managed from the “+” menu on the right, a capsule that opens on click (add, remove, open) and from the window menus (Theme, Background, LLM, Language, Help).",
      "Your layout (position, size and colour of every tile) is saved automatically in the project folder and restored at the next launch.",
      "This tutorial follows the natural order: tiles, + menu, MCPs, skills, apps, themes, LLM, data. Use the table of contents on the left or the Previous / Next buttons."] },
  },
  {
    id: "tiles", icon: "🧩", imgs: ["tiles"],
    fr: { title: "Les tuiles", intro: "Une tuile est une fenêtre flottante sur le canevas.", points: [
      "Déplacer : glisse l'en-tête de la tuile. Redimensionner : tire le triangle en bas à droite.",
      "Renommer : double-clic sur le titre (Entrée pour valider, Échap pour annuler).",
      "Couleurs : le bouton palette de l'en-tête règle la couleur du texte et du fond de cette tuile.",
      "Fermer : le × de l'en-tête. Fermer une tuile ne supprime ni un skill, ni un MCP, ni une page web : ils restent dans le menu « + ».",
      "Détail : tout élément affiché (un mail, un événement, un processus…) s'ouvre en cliquant dessus dans une tuile de détail. Échap ferme la tuile de détail la plus haute.",
      "Alignement : Affichage > Alignement (Ctrl+Maj+A) range les tuiles : mêmes bordures tout autour (haut, gauche, bas, droite), même écart entre chaque tuile, rangées étirées jusqu'aux marges. C'est le seul endroit qui recale les bords : ailleurs tes dispositions ne sont jamais modifiées.",
      "Les tuiles se rafraîchissent d'elles-mêmes quand elles sont de type skill, agenda ou mail ; avec le thème Braise, un lever de soleil orange l'indique."] },
    en: { title: "Tiles", intro: "A tile is a floating window on the canvas.", points: [
      "Move: drag the tile header. Resize: drag the triangle at the bottom right.",
      "Rename: double-click the title (Enter to confirm, Esc to cancel).",
      "Colours: the palette button in the header sets the text and background colour of that tile.",
      "Close: the × in the header. Closing a tile never deletes a skill, an MCP or a web page: they stay in the “+” menu.",
      "Detail: every displayed item (a mail, an event, a process…) opens in a detail tile when you click it. Esc closes the topmost detail tile.",
      "Align: View > Align (Ctrl+Shift+A) tidies the tiles: same borders all around (top, left, bottom, right), same gap between tiles, rows stretched up to the margins. It is the only place that realigns edges: elsewhere your layouts are never modified.",
      "Skill, calendar and mail tiles refresh by themselves; with the Ember theme an orange sunrise shows it."] },
  },
  {
    id: "menu", icon: "➕", imgs: ["menu"],
    fr: { title: "Le menu « + »", intro: "Une pastille « + » à droite de l'écran, centrée en hauteur. Elle se déploie en capsule, sans jamais masquer le dashboard :", points: [
      "Clic sur « + » : la pastille grandit vers le haut et le bas et affiche une colonne d'icônes. Survole-la : la capsule s'élargit et montre tous les libellés, les actions de chaque ligne (⧉ − 🗑) et les champs d'ajout. Quand la souris la quitte, elle redevient un « + ». × en haut ou Échap la referme.",
      "Moteur LLM : un clic ouvre la fenêtre des réglages, au milieu de l'écran. Le voyant rond indique l'état (vert = actif, orange = LLM local de secours, rouge = injoignable). À côté, le pictogramme de puce électronique est le GPU : vert = le LLM local utilise la carte graphique (Vulkan), orange = « CPU seul » (accélération non activée : calcul sur le processeur, plus lent ; l'activer dans les réglages), rouge = « GPU absent » (demandé mais ce build de llama.cpp est CPU seul : recompiler avec Vulkan et redémarrer). Menu déployé, une puce de texte remplace le pictogramme et l'infobulle de la ligne donne la raison. Le petit crayon en bout de ligne signale qu'elle est modifiable : un clic ouvre les réglages (moteur, modèle, GPU).",
      "MCP : un par ligne ; le nom ouvre la tuile, la pastille verte/rouge indique si le MCP répond, ⧉ ouvre une autre tuile du même MCP (avec son propre prompt), − le retire ; une liste permet d'en ajouter.",
      "Pages web : ajoute une adresse https:// ; la ligne est marquée quand la tuile est ouverte. Système, Écrans, Notifications (4 interrupteurs), Apps, Skills : voir les chapitres suivants.",
      "Affichage : « Plein écran » cache la barre de fenêtre et le menu du haut ; le menu réapparaît quand la souris touche le haut de l'écran. Un nouveau clic (ou F11) revient à l'affichage normal. Le choix est mémorisé et réappliqué à chaque démarrage. En plein écran, une ligne rouge « Quitter le Dashboard » (icône éteindre) apparaît en haut du menu pour fermer l'application. Les tuiles s'étirent (hauteur et largeur) pour garder, avec les bords haut, gauche, bas et droite, la même marge que dans le dashboard normal, tout en conservant les écarts entre tuiles ; en quittant le plein écran, tailles et positions d'avant reviennent.",
      "Aide : « Didacticiel » ouvre ce panneau, et le drapeau (au survol) change la langue immédiatement.",
      "Recherche globale : Ctrl+K (Cmd+K sous macOS) ouvre une barre de recherche. Tape quelques lettres pour trouver une tuile ouverte, une tuile à ajouter, un MCP, une page web, un Skill ou une entrée du coffre (nom, URL et identifiant seulement, jamais le mot de passe) ; ↑ ↓ pour choisir, Entrée ouvre, Échap ferme."] },
    en: { title: "The “+” menu", intro: "A “+” pill on the right of the screen, vertically centred. It unfolds into a capsule without ever hiding the dashboard:", points: [
      "Click “+”: the pill grows up and down and shows a column of icons. Hover it: the capsule widens and shows every label, each row's actions (⧉ − 🗑) and the add fields. When the mouse leaves, it goes back to a “+”. × at the top or Esc closes it.",
      "LLM engine: a click opens the settings window, in the middle of the screen. The round dot shows the state (green = active, orange = local fallback LLM, red = unreachable). Next to it, the chip-shaped pictogram is the GPU: green = the local LLM uses the graphics card (Vulkan), orange = “CPU only” (acceleration not enabled: computing on the processor, slower; enable it in the settings), red = “GPU missing” (requested but this llama.cpp build is CPU-only: rebuild with Vulkan and restart). When the menu is expanded, a text chip replaces the pictogram and the row tooltip gives the reason. The small pencil at the end of the row means it is editable: a click opens the settings (engine, model, GPU).",
      "MCP: one per line; the name opens its tile, the green/red dot tells whether the MCP answers, ⧉ opens another tile for the same MCP (with its own prompt), − removes it; a list lets you add more.",
      "Web pages: add an https:// address; the row is marked while the tile is open. System, Screens, Notifications (4 switches), Apps, Skills: see the next chapters.",
      "Display: “Full screen” hides the window frame and the top menu; the menu comes back when the mouse touches the top of the screen. Click again (or F11) to return to the normal display. The choice is remembered and reapplied at every start. In full screen, a red “Quit the Dashboard” row (power icon) appears at the top of the menu to close the application. Tiles stretch (height and width) to keep the same margin as in the normal dashboard to the top, left, bottom and right edges, while keeping the gaps between tiles; when leaving full screen, the previous sizes and positions come back.",
      "Help: “Tutorial” opens this panel, and the flag (on hover) switches the language instantly.",
      "Global search: Ctrl+K (Cmd+K on macOS) opens a search bar. Type a few letters to find an open tile, a tile to add, an MCP, a web page, a Skill or a vault entry (name, URL and user name only, never the password); ↑ ↓ choose, Enter opens, Esc closes."] },
  },
  {
    id: "mcp", icon: "🔌",
    fr: { title: "Les MCP : poser une question", intro: "Un MCP est un connecteur vers un outil (Outlook, Jira, Confluence, GitLab, SSH…). Sa tuile te laisse lui poser une demande en langage naturel.", points: [
      "Tu écris ta demande ; le LLM la reformule d'abord sans rien lire ni appeler, et tu valides la reformulation. Ensuite seulement il exécute.",
      "Lecture seule par défaut : seuls les outils qui lisent sont proposés au LLM. Créer, déplacer ou supprimer demande une autorisation explicite de ta part, à chaque fois.",
      "Les résultats sont présentés en cartes cliquables (détail dans une tuile) et mis en cache : un résultat récent n'est pas recalculé.",
      "Jira et Confluence demandent des identifiants : ils se saisissent dans la tuile, restent sur ta machine et ne sont jamais relus à l'écran.",
      "Tu peux ouvrir plusieurs tuiles du même MCP, chacune avec sa demande."] },
    en: { title: "MCPs: ask a question", intro: "An MCP is a connector to a tool (Outlook, Jira, Confluence, GitLab, SSH…). Its tile lets you ask it a request in plain language.", points: [
      "You write your request; the LLM first rewrites it without reading or calling anything, and you approve the rewrite. Only then does it run.",
      "Read-only by default: only tools that read are offered to the LLM. Creating, moving or deleting needs your explicit permission, every time.",
      "Results are shown as clickable cards (detail in a tile) and cached: a recent result is not recomputed.",
      "Jira and Confluence need credentials: you enter them in the tile, they stay on your machine and are never shown again.",
      "You can open several tiles for the same MCP, each with its own request."] },
  },
  {
    id: "promcp", icon: "🛰️",
    fr: { title: "MCP professionnels livrés", intro: "Exploitation et supervision, en lecture seule.", points: [
      "Cinq MCP professionnels sont livrés, tous en lecture seule : OpenSearch (logs), Prometheus (alertes, métriques), SQL (SQLite, PostgreSQL, MySQL), Slack et Conteneurs (Docker, Kubernetes).",
      "Configuration : déverrouille le coffre, ouvre la tuile du MCP, déplie « ⚙ Paramètres de connexion », saisis les champs puis « Tester la connexion ». Un tiret « - » signifie « sans authentification ». Les identifiants restent dans le coffre.",
      "SQL : une seule requête de lecture, mots-clés d'écriture refusés et session en lecture seule côté base ; prends quand même un compte en lecture seule. Conteneurs : utilise les commandes docker et kubectl déjà configurées sur le poste.",
      "Linux comme Windows : le guide docs/MCP_PROFESSIONNELS.md donne chaque commande de vérification en bash ET en PowerShell (la tuile Terminal est PowerShell sous Windows), avec les formes de chaîne SQL, le proxy et le dépannage.",
      "Deux skills d'exemple : alerts-digest (alertes Prometheus) et containers-health (conteneurs Docker)."] },
    en: { title: "Bundled professional MCPs", intro: "Operations and monitoring, read-only.", points: [
      "Five professional MCPs ship with the Dashboard, all read-only: OpenSearch (logs), Prometheus (alerts, metrics), SQL (SQLite, PostgreSQL, MySQL), Slack and Containers (Docker, Kubernetes).",
      "Setup: unlock the vault, open the MCP's tile, expand “⚙ Connection settings”, fill in the fields then “Test the connection”. A dash “-” means “no authentication”. Credentials stay in the vault.",
      "SQL: a single read query, write keywords refused and a read-only session on the database side; still use a read-only account. Containers: uses the docker and kubectl commands already configured on the machine.",
      "Linux and Windows alike: the guide docs/MCP_PROFESSIONNELS.md gives every check command in bash AND PowerShell (the Terminal tile is PowerShell on Windows), with SQL connection string forms, proxy and troubleshooting.",
      "Two example skills: alerts-digest (Prometheus alerts) and containers-health (Docker containers)."] },
  },
  {
    id: "addmcp", icon: "🧩",
    fr: { title: "Ajouter un MCP", intro: "Menu « + » > MCP > « ＋ Ajouter un MCP… ». Le MCP est d'abord TESTÉ pour de vrai, puis intégré à la Gateway à chaud, sans redémarrage.", points: [
      "Trois façons : un dossier local (copié dans le projet, intégration définitive, lancé en stdio), une commande stdio déjà installée (npx, uvx…, rien n'est copié) ou une URL IP:port (serveur à l'écoute en streamable-http ou SSE, rien n'est copié).",
      "1. Valider : le MCP est lancé (ou contacté), la session MCP est initialisée et ses outils sont listés. Rien n'est écrit sur le disque. En cas d'échec, la dernière sortie d'erreur du MCP est affichée.",
      "2. Intégrer : un dossier mcp-one4all/Add-on-Mcp-Rag/<nom>/ est créé avec son mcp.json ; l'agrégateur le monte tout seul (surveillance du dossier) et la Gateway vérifie qu'il est actif. En cas d'échec, tout est annulé : jamais de dossier à moitié intégré. Aucun écrasement d'un MCP existant.",
      "Environnement Python d'un MCP local : venv partagé de l'agrégateur (fastmcp déjà présent), venv propre (créé dans le dossier du MCP, requirements.txt installé) ou aucun (Node, binaire). La liste « MCP intégrés » affiche pour chacun le transport (stdio, ou HTTP/SSE avec son IP:port), le venv (partagé, propre, sans, distant) et l'origine (fourni ou ajouté). Seuls les MCP ajoutés sont supprimables (🗑).",
      "Sauvegarde : « Sauvegarder la configuration » inclut les MCP ajoutés (hors venv, recréés à la restauration), les skills générés, les tuiles et espaces, les thèmes, le coffre chiffré, les comptes mail et les profils MCP. Les secrets saisis sont dans le coffre chiffré, jamais en clair dans le mcp.json.",
      "MCP et coffre : tout nom de variable ou d'en-tête contenant token, secret, pass, api_key, auth, bearer, cookie ou credential est rangé automatiquement dans le coffre (entrée « MCP · variable… »), et le mcp.json ne garde que ${NOM}. Pour bien faire : lis tes identifiants dans des variables d'environnement (os.environ), jamais dans un fichier de ton MCP ; donne-leur de tels noms (MON_API_TOKEN, DB_PASSWORD…) ; ne mets aucun secret dans les arguments ni dans le code. Coffre verrouillé, le MCP n'est pas monté : déverrouille-le (menu « + » > Coffre de secrets) puis il démarre. Les valeurs se modifient dans la tuile Coffre (seule la valeur est éditable)."] },
    en: { title: "Add an MCP", intro: "“+” menu > MCP > “＋ Add an MCP…”. The MCP is first really TESTED, then integrated into the Gateway on the fly, with no restart.", points: [
      "Three ways: a local folder (copied into the project, permanent integration, run over stdio), an already-installed stdio command (npx, uvx…, nothing is copied) or an IP:port URL (server listening over streamable-http or SSE, nothing is copied).",
      "1. Validate: the MCP is started (or contacted), the MCP session is initialised and its tools are listed. Nothing is written to disk. On failure, the MCP's last error output is shown.",
      "2. Integrate: a mcp-one4all/Add-on-Mcp-Rag/<name>/ folder is created with its mcp.json; the aggregator mounts it by itself (folder watching) and the Gateway checks that it is active. On failure everything is rolled back: never a half-integrated folder. An existing MCP is never overwritten.",
      "Python environment of a local MCP: the aggregator's shared venv (fastmcp already there), its own venv (created in the MCP folder, requirements.txt installed) or none (Node, binary). The “Integrated MCPs” list shows for each one the transport (stdio, or HTTP/SSE with its IP:port), the venv (shared, own, none, remote) and the origin (built-in or added). Only added MCPs can be deleted (🗑).",
      "Backup: “Back up configuration” includes added MCPs (without venv, recreated on restore), generated skills, tiles and workspaces, themes, the encrypted vault, mail accounts and MCP profiles. Secrets you type live in the encrypted vault, never in clear in mcp.json.",
      "MCP and vault: any variable or header name containing token, secret, pass, api_key, auth, bearer, cookie or credential is automatically stored in the vault (entry “MCP · variable…”), and mcp.json only keeps ${NAME}. To do it right: read your credentials from environment variables (os.environ), never from a file in your MCP; give them such names (MY_API_TOKEN, DB_PASSWORD…); put no secret in arguments or code. With the vault locked the MCP is not mounted: unlock it (“+” menu > Secrets vault, or the start-up window), then it starts. Values are edited in the Vault tile (only the value is editable)."] },
  },
  {
    id: "charts", icon: "📈", imgs: ["chart-glass", "chart-ember", "chart-table"],
    fr: { title: "Tableau et graphiques d'un MCP", intro: "Quand la réponse d'un MCP est une liste (tickets, mails, pages…), son JSON devient un tableau filtrable et un graphique, sans rien reconfigurer.", points: [
      "L'icône graphique de l'en-tête de la tuile (près de ×) bascule entre la demande et la vue données ; la demande continue de tourner en arrière-plan.",
      "Les colonnes viennent du JSON brut de la réponse, typées automatiquement : nombre, date ou texte. Le JSON brut est conservé avec le résultat et consultable (bouton Copier).",
      "Chaque colonne se filtre avec =, ≠, <, ≤, >, ≥ ou ~ (contient) : comparaison numérique, par date ou textuelle selon le type.",
      "Trois graphiques : barres, anneau (camembert) et courbe. Tu choisis la colonne de catégorie et la valeur : nombre de lignes, somme, moyenne, min ou max d'une colonne numérique.",
      "Les données suivent le cycle de la tuile : à chaque réponse (lancement, actualisation, cache) et selon le nombre « Afficher ». Les couleurs reprennent celles du thème actif.",
      "Dans le tableau : clique sur l'en-tête d'une colonne pour trier (croissant, décroissant, aucun ; alphabétique, numérique ou chronologique). Au survol d'une cellule, = garde seulement cette valeur et ≠ l'exclut : le filtre s'ajoute tout seul, un second clic le retire. Tuile agrandie : le tableau occupe toute la hauteur.",
      "Le choix de colonnes, de filtres, de tri et de graphique est enregistré dans la tuile."] },
    en: { title: "MCP table and charts", intro: "When an MCP answer is a list (tickets, mails, pages…), its JSON becomes a filterable table and a chart, with no extra setup.", points: [
      "The chart icon in the tile header (next to ×) switches between the request and the data view; the request keeps running in the background.",
      "Columns come from the raw JSON of the answer and are typed automatically: number, date or text. The raw JSON is kept with the result and can be viewed (Copy button).",
      "Each column can be filtered with =, ≠, <, ≤, >, ≥ or ~ (contains): numeric, date or text comparison depending on the type.",
      "Three charts: bars, donut (pie) and line. You pick the category column and the value: row count, or sum, average, min or max of a numeric column.",
      "Data follow the tile's cycle: on every answer (run, refresh, cache) and according to the “Show” count. Colours follow the active theme.",
      "In the table: click a column header to sort (ascending, descending, none; alphabetical, numeric or chronological). Hover a cell: = keeps only this value and ≠ excludes it: the filter is added for you, a second click removes it. Enlarged tile: the table uses the full height.",
      "Your column, filter, sort and chart choices are saved in the tile."] },
  },
  {
    id: "knowledge", icon: "📚", imgs: [],
    fr: { title: "Bases de connaissances", intro: "Dépose des documents (texte, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images) : ils sont indexés en BM25 et conservés sur disque.", points: [
      "Menu « + » > Système > Bases de connaissances (ou Ctrl+K). Crée une base nommée, puis dépose les fichiers dans la zone pointillée ou clique pour les choisir (25 Mo maximum chacun).",
      "La recherche est lexicale (BM25), sans LLM : insensible aux accents, elle accepte pluriels et débuts de mot. Un clic sur un résultat ouvre le passage, un clic sur un document ouvre son texte indexé.",
      "Les images sont lues par OCR (tesseract à installer) ; un PDF scanné sans texte est signalé par ⚠. Les PDF demandent pypdf (installé avec la Gateway) ou pdftotext.",
      "Tout est dans gateway/data/knowledge/<base>/ (documents d'origine + index) : les index survivent aux redémarrages et sont inclus dans la sauvegarde / restauration.",
      "Pour interroger tes documents en langage naturel : ouvre la tuile du MCP « documents » (outils list_bases, search, read_passage, lecture seule) et pose ta question."] },
    en: { title: "Knowledge bases", intro: "Drop documents (text, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images): they are indexed with BM25 and kept on disk.", points: [
      "“+” menu > System > Knowledge bases (or Ctrl+K). Create a named base, then drop files in the dashed area or click to pick them (25 MB max each).",
      "Search is lexical (BM25), with no LLM: accent-insensitive, it accepts plurals and word beginnings. Click a result to open the passage, click a document to open its indexed text.",
      "Images are read by OCR (install tesseract); a scanned PDF with no text is flagged with ⚠. PDFs need pypdf (installed with the Gateway) or pdftotext.",
      "Everything lives in gateway/data/knowledge/<base>/ (original documents + index): indexes survive restarts and are included in backup / restore.",
      "To question your documents in natural language: open the “documents” MCP tile (tools list_bases, search, read_passage, read-only) and ask your question."] },
  },
  {
    id: "skills", icon: "🧠", imgs: ["skill", "skillgen"],
    fr: { title: "Les skills", intro: "Un skill est une recette figée : un objectif, des outils précis, un format de sortie strict. Exemple livré : mail-prioritizer, qui lit tes 10 derniers mails Outlook et les classe par priorité.", points: [
      "La tuile d'un skill s'actualise toute seule (délai réglable, 0 = manuel) et propose ↻ pour relancer. Elle indique l'âge du résultat et le LLM utilisé.",
      "✎ Prompt : voir et modifier le texte d'instructions du skill, puis « Enregistrer et relancer ». Seul le texte change : les outils autorisés, le nombre d'étapes et le format de sortie restent imposés. « Réinitialiser » rétablit l'original.",
      "Générateur de skill (menu +, section Skills) : donne un nom, colle ou écris un prompt (un exemple est proposé), coche les outils MCP présents puis valide. Le skill est créé et apparaît dans le menu +.",
      "Garde-fous : seuls des outils existants et en lecture seule sont acceptés ; un nom ne peut pas écraser un skill existant.",
      "Dans le menu + : clic sur le nom = activer, − = retirer la tuile (le skill reste), 🗑 = supprimer définitivement le dossier du skill (uniquement pour les skills générés, avec confirmation, irréversible).",
      "Sur un LLM local de petite taille, un skill prend environ 2 minutes ; un LLM distant est beaucoup plus rapide."] },
    en: { title: "Skills", intro: "A skill is a fixed recipe: one goal, specific tools, a strict output format. Shipped example: mail-prioritizer, which reads your last 10 Outlook mails and ranks them by priority.", points: [
      "A skill tile refreshes by itself (adjustable delay, 0 = manual) and offers ↻ to rerun. It shows the age of the result and the LLM used.",
      "✎ Prompt: view and edit the skill's instruction text, then “Save and rerun”. Only the text changes: allowed tools, step limit and output format stay enforced. “Reset” restores the original.",
      "Skill generator (+ menu, Skills section): give it a name, paste or write a prompt (an example is offered), tick the available MCP tools, then confirm. The skill is created and shows up in the + menu.",
      "Safeguards: only existing, read-only tools are accepted; a name cannot overwrite an existing skill.",
      "In the + menu: click the name = activate, − = remove the tile (the skill stays), 🗑 = permanently delete the skill folder (generated skills only, with confirmation, irreversible).",
      "On a small local LLM a skill takes about 2 minutes; a remote LLM is much faster."] },
  },
  {
    id: "web", icon: "🌐",
    fr: { title: "Pages web", intro: "Ajoute n'importe quelle adresse https:// dans le menu + : elle s'ouvre dans une tuile.", points: [
      "La page est affichée dans un navigateur intégré (beaucoup de sites interdisent les iframes). Tes connexions sont conservées entre les lancements, dans le dossier du projet.",
      "Le zoom s'adapte tout seul à la largeur de la tuile ; le ratio est affiché dans l'en-tête.",
      "Fermer la tuile garde l'adresse dans le menu + ; − l'enlève pour de bon."] },
    en: { title: "Web pages", intro: "Add any https:// address in the + menu: it opens in a tile.", points: [
      "The page is shown in an embedded browser (many sites forbid iframes). Your logins are kept between launches, in the project folder.",
      "Zoom adapts to the tile width by itself; the ratio is shown in the header.",
      "Closing the tile keeps the address in the + menu; − removes it for good."] },
  },
  {
    id: "apps", icon: "🧰", imgs: ["mail", "mailform", "launch-ember", "meteo-glass"],
    fr: { title: "Applications : note, calculatrice, mail, lanceur, météo", intro: "Section « Apps » du menu +. Chaque clic ouvre une nouvelle tuile : tu peux en avoir autant que tu veux.", points: [
      "Note post-it : texte libre enregistré avec la tuile.",
      "Calculatrice : clavier géré (chiffres, + − * /, Entrée, Échap, Retour arrière).",
      "Client mail : une tuile neuve demande quel compte afficher ou en crée un (adresse, mot de passe, IMAP ou POP3 avec serveur et port, SMTP avec sécurité). Les serveurs sont suggérés d'après ton adresse et la connexion est testée avant l'enregistrement.",
      "Il sait lire, écrire, répondre, transférer, supprimer (vers la corbeille en IMAP), marquer non lu, mettre une étoile, rechercher, déplacer vers un dossier (IMAP) et paginer. Un clic sur ⚙ Réglages modifie les serveurs si ton fournisseur change.",
      "POP3 : option « Rapatrier ». Cochée, ↻ copie les nouveaux mails sur ta machine puis les supprime du serveur ; décochée, la lecture se fait directement sur le serveur, rien n'est copié. IMAP ne rapatrie jamais rien.",
      "La mise en page s'adapte à la taille de la tuile : un volet, deux volets, ou dossiers + liste + message.",
      "Le compte (serveurs, adresse, identifiant, mot de passe) n'existe que dans le coffre chiffré : aucun fichier du projet ne le contient.",
      "Lanceur d'application : mini-tuile (icône + nom) qui démarre l'application pointée, choisie avec « Parcourir… » (exécutable, raccourci .desktop, document) ou tapée (nom de commande du PATH). L'icône se choisit dans une liste livrée avec le dashboard (ou reprend celle de l'application) et prend les couleurs du thème ; elle réagit comme les tuiles : halo au survol, contour tournant et lever de soleil à chaque lancement en thème Braise. Le lancement est fait par Electron, sans shell, uniquement pour la cible enregistrée dans la tuile.",
      "Horloge : l'heure d'une ville au choix, en numérique (24 h ou AM/PM) ou sur cadran, dans une mini-tuile. La ville se choisit avec ⚙ (fuseau donné par la recherche) ; le bouton 🕐 bascule cadran / numérique. Un petit monument du pays à gauche du nom de la ville (cathédrale pour la France, Big Ben, Colisée, torii, pyramides…). Menu + > Apps > Horloge.",
      "Météo : mini-tuile avec une image (soleil, nuage, pluie, neige, orage…), le nom de la ville et la température. Au survol seulement, l'image s'anime : nuage qui arrive, pluie ou neige qui tombe, soleil qui tourne et brille, éclair, brouillard qui glisse, lune qui luit (coupé en mode économique). Le ⚙ de la tuile permet de chercher une ville et de choisir l'unité (Celsius ou Fahrenheit) ; le bouton °C/°F la change d'un clic. Un clic sur la tuile ouvre le détail : ressenti, humidité, vent, précipitations et prévisions sur 5 jours. Données : Open-Meteo, gratuit, sans compte ni clé.",
      "Santé de l'application : charge machine, CPU/mémoire de la Gateway, moteur LLM, processus MCP et orphelins. « Nettoyer les orphelins » les arrête ; « Stop / Start » arrête tout (Gateway, MCP, LLM) puis relance proprement et recharge la fenêtre.",
      "Écrans (menu + > ⚙ Réglages > Écrans) : jusqu'à 4 écrans, chacun avec ses tuiles et son thème. Le « + » à côté du dessin d'écran en crée un, un clic sur une boîte (ou F1 à F4) bascule, le « × » supprime le dernier.",
      "Didacticiel de démarrage et Mode démo : à la première installation, un écran virtuel présente le mode fenêtre, le plein écran (avec ou sans la barre du haut), les tuiles et leurs options, les écrans, MCP, pages web, skills et l'aide. Il réutilise les vrais menus et tuiles, mais rien n'est enregistré. Menu + > Thème > Mode démo le relance et le réactive à chaque démarrage.",
      "Notifications de bureau : mail urgent, rendez-vous dans 10 min, nouveau ticket Jira (réglables dans le menu +). Elles partent des tuiles ouvertes, sans doublon. Secrets : mots de passe et jetons des MCP, comptes mail et clés d'API ne sont gardés que dans le coffre chiffré ; au démarrage, une fenêtre demande le mot de passe maître et les MCP concernés ne démarrent qu'après. Coffre verrouillé : un MCP qui a un secret ne démarre pas et sa tuile le dit, avec un bouton pour déverrouiller ; la demande au démarrage se règle dans la tuile Coffre. Alerte sonore : le bouton cloche de l'en-tête d'une tuile Skill, MCP ou Agenda l'active en cas de problème (erreur, mail urgent, nouveau ticket), en boucle ou non, avec un son embarqué ou ajouté (mp3, wav, ogg…), sauvegardé avec la configuration. Le même panneau règle tous les sons : coupure générale, volume et plage « ne pas déranger » (qui peut passer minuit). Sur une tuile MCP, des déclencheurs au choix : le MCP devient inactif, un mot apparaît dans le résultat, ou le résultat compte au moins N lignes."] },
    en: { title: "Apps: note, calculator, mail, launcher, weather", intro: "“Apps” section of the + menu. Each click opens a new tile: you can have as many as you like.", points: [
      "Sticky note: free text saved with the tile.",
      "Calculator: keyboard supported (digits, + − * /, Enter, Esc, Backspace).",
      "Mail client: a new tile asks which account to show or creates one (address, password, IMAP or POP3 with server and port, SMTP with security). Servers are suggested from your address and the connection is tested before saving.",
      "It can read, write, reply, forward, delete (to Trash on IMAP), mark unread, star, search, move to a folder (IMAP) and paginate. ⚙ Settings edits the servers if your provider changes.",
      "POP3: “Download” option. Ticked, ↻ copies new mails to your machine then deletes them from the server; unticked, mails are read straight from the server and nothing is copied. IMAP never downloads anything.",
      "The layout adapts to the tile size: one pane, two panes, or folders + list + message.",
      "The account (servers, address, username, password) exists only in the encrypted vault: no project file contains it.",
      "App launcher: a mini tile (icon + name) that starts the pointed application, chosen with “Browse…” (executable, .desktop shortcut, document) or typed (a command name from PATH). The icon comes from a list shipped with the dashboard (or reuses the application's own) and takes the theme colors; it reacts like tiles do: glow on hover, rotating outline and sunrise at each launch in the Braise theme. Launching is done by Electron, without a shell, only for the target saved in the tile.",
      "Clock: the time in a city of your choice, digital (24 h or AM/PM) or on a dial, in a mini tile. Pick the city with ⚙ (time zone given by the search); the 🕐 button switches between dial and digital. A small landmark of the country appears left of the city name (cathedral for France, Big Ben, Colosseum, torii, pyramids…). Menu + > Apps > Clock.",
      "Weather: a mini tile with an image (sun, cloud, rain, snow, thunderstorm…), the city name and the temperature. On hover only, the image animates: a cloud drifts in, rain or snow falls, the sun spins and shines, lightning flashes, fog slides, the moon glows (off in eco mode). The tile's ⚙ lets you search a city and pick the unit (Celsius or Fahrenheit); the °C/°F button switches it in one click. Clicking the tile opens the details: feels-like, humidity, wind, precipitation and a 5-day forecast. Data: Open-Meteo, free, no account or key.",
      "Application health: machine load, Gateway CPU/memory, LLM engine, MCP and orphan processes. “Clean up orphans” stops them; “Stop / Start” stops everything (Gateway, MCP, LLM), restarts cleanly and reloads the window.",
      "Screens (+ menu > ⚙ Settings > Screens): up to 4 screens, each with its own tiles and theme. The « + » next to the screen drawing creates one, click a box (or F1 to F4) to switch, the « × » deletes the last one.",
      "Startup tutorial and Demo mode: on first install a virtual screen walks through window mode, full screen (with or without the top bar), tiles and their options, screens, MCPs, web pages, skills and help. It reuses the real menus and tiles, but nothing is saved. Menu + > Settings > Theme > Demo mode relaunches it and re-enables it at every startup.",
      "Desktop notifications: urgent mail, meeting in 10 min, new Jira ticket (configurable in the + menu). They come from open tiles, never repeated. Secrets: MCP passwords and tokens, mail accounts and API keys are kept only in the encrypted vault; at startup a window asks for the master password and the MCPs concerned start only afterwards. Locked vault: an MCP that has a secret does not start and its tile says so, with a button to unlock; the startup prompt is set in the Vault tile. Sound alert: the bell button in the header of a Skill, MCP or Calendar tile turns it on for problems (error, urgent mail, new ticket), looping or not, with a built-in or added sound (mp3, wav, ogg…), saved with the configuration. The same panel sets all sounds: global mute, volume and a “do not disturb” time range (it may cross midnight). On an MCP tile, custom triggers: the MCP goes down, a word appears in the result, or the result has at least N rows."] },
  },
  {
    id: "system", icon: "📊",
    fr: { title: "Système, activité LLM, agenda", intro: "Trois tuiles de suivi.", points: [
      "Moniteur système : CPU, mémoire et principaux processus en temps réel ; un clic sur un processus ouvre son détail.",
      "Activité LLM : chaque appel au LLM (moteur, durée, erreurs, origine : quel skill ou quelle tuile).",
      "Agenda Outlook : tes rendez-vous du jour ou de la semaine, en liste ou en grille horaire, avec navigation ◀ ▶ et actualisation espacée (réglable) pour ménager le serveur."] },
    en: { title: "System, LLM activity, calendar", intro: "Three monitoring tiles.", points: [
      "System monitor: CPU, memory and top processes in real time; click a process to open its detail.",
      "LLM activity: every LLM call (engine, duration, errors, origin: which skill or tile).",
      "Outlook calendar: today's or this week's appointments, as a list or a time grid, with ◀ ▶ navigation and spaced (adjustable) refresh to spare the server."] },
  },
  {
    id: "secrets", icon: "🔐",
    fr: { title: "Terminal et coffre de secrets", intro: "Deux outils pour le quotidien technique.", points: [
      "Terminal : un vrai shell de ton système (Linux ou PowerShell) dans une tuile ; chaque clic en ouvre un nouveau.",
      "Coffre de secrets : mots de passe et notes chiffrés (AES-256-GCM, clé dérivée de ton mot de passe maître). Il se verrouille tout seul après 5 minutes d'inactivité ; les listes ne montrent jamais les mots de passe, il faut ouvrir l'entrée.",
      "Codes à usage unique (TOTP, la double authentification à 6 chiffres) : colle la clé fournie par le site (ou son adresse otpauth://) dans le champ « Clé TOTP » d'une entrée ; le code se calcule sur ton poste, se renouvelle toutes les 30 s et se copie d'un clic. La clé reste chiffrée comme un mot de passe.",
      "Le mot de passe maître n'est stocké nulle part : s'il est perdu, le coffre est irrécupérable.",
      "Protection contre l'injection de prompt : un mail, un ticket ou une page peut contenir des ordres cachés destinés à l'IA. Tout ce que renvoient les outils est traité comme une donnée non fiable : jetons de contrôle et phrases d'ordre (« ignore les instructions précédentes »…) sont neutralisés avant d'atteindre le LLM, qui reçoit aussi la consigne de ne jamais leur obéir. Les outils restent en lecture seule."] },
    en: { title: "Terminal and secrets vault", intro: "Two tools for technical daily work.", points: [
      "Terminal: a real shell of your system (Linux or PowerShell) in a tile; each click opens a new one.",
      "Secrets vault: encrypted passwords and notes (AES-256-GCM, key derived from your master password). It locks itself after 5 minutes of inactivity; lists never show passwords, you have to open the entry.",
      "One-time codes (TOTP, the 6-digit two-factor authentication): paste the key given by the site (or its otpauth:// address) into the “TOTP key” field of an entry; the code is computed on your machine, renews every 30 s and copies in one click. The key stays encrypted like a password.",
      "The master password is stored nowhere: if it is lost, the vault cannot be recovered.",
      "Prompt-injection protection: an email, ticket or page may hide orders aimed at the AI. Everything tools return is treated as untrusted data: control tokens and order phrases (“ignore previous instructions”…) are neutralised before reaching the LLM, which is also told never to obey them. Tools stay read-only."] },
  },
  {
    id: "themes", icon: "🎨", themeGallery: true,
    fr: { title: "Thèmes et affichage", intro: "Cinq thèmes, à choisir dans le menu + > Réglages (engrenage). Le changement est immédiat et mémorisé.", points: [
      "Liquid Glass (clair, verre dépoli), Zenith (sombre, cartes plates), Lightning (fond vert-bleu, gros panneaux arrondis, menus bleu nuit), Menthe (clair, panneaux plats, teal et indigo), Braise (charbon, ambre et orange).",
      "Braise a deux effets : un contour de braise qui tourne autour d'une tuile au survol, et un lever de soleil orange quand une tuile se rafraîchit.",
      "Transparence des tuiles (menu + > Réglages) : on/off et seuil de 10 à 85 %, valable dans tous les thèmes.",
      "Mode économique : coupe flou, reflets et animations pour moins de CPU/GPU (Braise garde ses deux effets).",
      "Ondulation d'arrière-plan style PS3 : fond animé, indisponible en mode économique (un message l'explique).",
      "Fusion des menus : le menu « + » devient une colonne d'icônes de sections ; le survol d'une icône ouvre une fenêtre à la hauteur du bouton (aucun clic), fondue avec lui (le contour de la fenêtre entoure le bouton). Elle reprend les couleurs du thème, avec un contour qui s'illumine dans Ember.",
      "Fond (menu + > Réglages) : dégradé personnalisé (couleurs et angle). Il ne s'applique qu'au thème Liquid Glass ; les autres thèmes imposent leur propre fond."] },
    en: { title: "Themes and display", intro: "Five themes, picked in the + menu > Settings (gear). The change is instant and remembered.", points: [
      "Liquid Glass (light, frosted glass), Zenith (dark, flat cards), Lightning (green-blue background, big rounded panels, navy menus), Mint (light, flat panels, teal and indigo), Ember (charcoal, amber and orange).",
      "Ember has two effects: a glowing ember outline turning around a tile on hover, and an orange sunrise when a tile refreshes.",
      "Tile transparency (+ menu > Settings): on/off and a 10 to 85 % level, available in every theme.",
      "Economy mode: turns off blur, reflections and animations for less CPU/GPU (Ember keeps its two effects).",
      "PS3-style animated background waves: unavailable in economy mode (a message explains why).",
      "Merged menus: the \"+\" menu becomes a column of section icons; hovering an icon opens a window level with the button (no click), fused with it (the window outline wraps around the button). It uses the theme colours, with an outline that lights up in Ember.",
      "Background (+ menu > Settings): custom gradient (colours and angle). It only applies to the Liquid Glass theme; the other themes enforce their own background."] },
  },
  {
    id: "llm", icon: "⚡",
    fr: { title: "Le LLM et Vulkan", intro: "Les skills et les MCP s'appuient sur un LLM. Menu LLM, ou clic sur la ligne « Moteur LLM » du menu +, pour ouvrir ses réglages.", points: [
      "LLM local embarqué (Qwen, plusieurs tailles, téléchargé une fois) : privé et hors ligne, mais lent sur CPU.",
      "LLM distant : OpenAI ou toute API compatible (Ollama, LM Studio, vLLM…). La clé API est enregistrée côté Gateway et jamais relue.",
      "LLM local de secours : si le LLM distant ne répond pas, le local prend le relais (voyant orange) ; désactivé, le voyant devient rouge.",
      "Vulkan : accélération GPU du LLM local (Linux uniquement : sous Windows le LLM local tourne sur le processeur et l'option n'est pas proposée). Changer le réglage ne demande pas de redémarrage si ton build de llama.cpp gère le GPU ; sinon il faut le recompiler avec Vulkan puis redémarrer l'application.",
      "Changer de moteur relance les skills un par un pour ne pas saturer le LLM."] },
    en: { title: "The LLM and Vulkan", intro: "Skills and MCPs rely on an LLM. Click “LLM engine” in the + menu (Settings or LLM section), to open its settings.", points: [
      "Embedded local LLM (Qwen, several sizes, downloaded once): private and offline, but slow on CPU.",
      "Remote LLM: OpenAI or any compatible API (Ollama, LM Studio, vLLM…). The API key is stored on the Gateway side and never shown again.",
      "Local fallback LLM: if the remote LLM does not answer, the local one takes over (orange indicator); disabled, the indicator turns red.",
      "Vulkan: GPU acceleration of the local LLM (Linux only: on Windows the local LLM runs on the CPU and the option is not offered). Changing the setting needs no restart if your llama.cpp build supports the GPU; otherwise rebuild it with Vulkan and restart the app.",
      "Changing engine reruns skills one by one so the LLM is not overloaded."] },
  },
  {
    id: "data", icon: "💾",
    fr: { title: "Données, sauvegardes, confidentialité", intro: "Tout vit dans le dossier du projet.", points: [
      "gateway/data/ contient ta disposition, tes MCP et pages web, ton thème, les réglages du LLM, le coffre chiffré, les comptes mail et les prompts personnalisés.",
      "Fichier > Sauvegarder crée un zip de ces données (il contient le coffre chiffré et la clé API : garde-le en lieu sûr) ; Restaurer le recharge.",
      "Les identifiants (Jira, Confluence, comptes mail, clé API) ne sont jamais versionnés.",
      "La Gateway n'écoute que sur 127.0.0.1, et les actions sensibles exigent un jeton généré à chaque lancement."] },
    en: { title: "Data, backups, privacy", intro: "Everything lives in the project folder.", points: [
      "gateway/data/ holds your layout, MCPs and web pages, theme, LLM settings, encrypted vault, mail accounts and custom prompts.",
      "File > Backup creates a zip of this data (it contains the encrypted vault and the API key: keep it safe); Restore reloads it.",
      "Credentials (Jira, Confluence, mail accounts, API key) are never versioned.",
      "The Gateway only listens on 127.0.0.1, and sensitive actions require a token generated at each launch."] },
  },
  {
    id: "lang", icon: "🌍",
    fr: { title: "Langue et raccourcis", intro: "L'interface existe en français et en anglais.", points: [
      "Automatique : la langue de ton système est détectée (français si elle commence par « fr », sinon anglais).",
      "Tu peux forcer Français ou English dans l'en-tête de ce panneau, en cliquant sur le drapeau du menu +, ou dans menu + > Réglages > Langue : le changement est instantané, sans rechargement.",
      "Sont traduits : l'interface, les menus et ce didacticiel. Ne le sont pas : les messages d'erreur venant de la Gateway et les prompts des skills (modifiables à ta guise).",
      "Raccourcis : Ctrl+Maj+A aligne les tuiles, Ctrl+B ouvre le nuancier du fond, Échap ferme la tuile de détail la plus haute."] },
    en: { title: "Language and shortcuts", intro: "The interface comes in French and English.", points: [
      "Automatic: your system language is detected (French if it starts with “fr”, otherwise English).",
      "You can force Français or English in this panel's header, by clicking the flag in the + menu, or in + menu > Settings > Language: the change is instant, no reload.",
      "Translated: the interface, the menus and this tutorial. Not translated: error messages coming from the Gateway and skill prompts (edit them as you like).",
      "Shortcuts: Ctrl+Shift+A aligns tiles, Ctrl+B opens the background palette, Esc closes the topmost detail tile."] },
  },
  {
    id: "stack", icon: "🛠️",
    fr: { title: "Pile technique (pour développeurs)", intro: "Les technologies du projet, d'un coup d'œil.", points: [
      "Interface : React 18.3 + Vite 5.4 (JavaScript, pas de TypeScript), CSS pur sans framework, composants fonctionnels et hooks ; i18n et état partagé via contextes React.",
      "Application de bureau : Electron 33 (Chromium + Node.js). Processus principal (electron/main.cjs, en CommonJS car package.json est en type module), pont sécurisé preload.cjs (contextBridge, contextIsolation activé, nodeIntegration désactivé), pages web dans des <webview>.",
      "Terminal : xterm.js + node-pty (pseudo-terminal natif). Archives : fflate. Polices : Inter Variable (@fontsource).",
      "Gateway : Python 3.10+, SDK MCP officiel (FastMCP, mcp < 2) en HTTP streamable sur 127.0.0.1:8000, routes REST ajoutées par @mcp.custom_route, jeton X-Dashboard-Token pour les routes sensibles.",
      "Outils MCP : projet mcp-one4all (fastmcp 4 / mcp 2.x) lancé en stdio dans son propre venv, volontairement séparé de celui de la Gateway (versions incompatibles).",
      "IA : llama-cpp-python (llama.cpp) avec modèles Qwen 2.5 GGUF Q4_K_M, ou toute API compatible OpenAI via httpx ; appels d'outils au format Hermes gérés à la main (le function-calling natif d'un 3B est trop peu fiable) ; sorties validées par jsonschema.",
      "Données : fichiers JSON dans gateway/data/ (écriture atomique), chiffrement AES-256-GCM + scrypt avec la bibliothèque cryptography, mail avec imaplib / poplib / smtplib, métriques avec psutil.",
      "Flux : tuile React → fetch REST (127.0.0.1:8000) → Gateway → LLM local ou distant ↔ outils MCP (stdio). Le front n'embarque aucune logique métier : changer un skill ne touche pas React.",
      "Électron ↔ page : IPC (ipcMain.handle / ipcRenderer.invoke, send / on) exposé par preload.cjs : thème, langue, terminal, lanceur, sauvegarde.",
      "Étendre : un skill = un dossier dans gateway/skills/ (SKILL.md + schema.json), sans code ; un thème = un fichier theme-*.css (variables + surcharges) ; un type de tuile = un composant dans Tile.jsx ; un texte = t(\"…\") + une entrée dans src/locales/en/.",
      "Distribution : paquet .deb (./packaging/build-deb.sh) versionné ; l'installation crée les venv Python, compile llama-cpp-python et télécharge le modèle 1.5B.",
      "Commandes : npm run build (front), npm run app (Electron), ./launch.sh (tout installer et lancer), ./packaging/build-deb.sh --bump patch (paquet)."] },
    en: { title: "Tech stack (for developers)", intro: "The project's technologies at a glance.", points: [
      "UI: React 18.3 + Vite 5.4 (JavaScript, no TypeScript), plain CSS with no framework, function components and hooks; i18n and shared state through React contexts.",
      "Desktop app: Electron 33 (Chromium + Node.js). Main process (electron/main.cjs, CommonJS because package.json is type module), secure bridge preload.cjs (contextBridge, contextIsolation on, nodeIntegration off), web pages in <webview>.",
      "Terminal: xterm.js + node-pty (native pseudo-terminal). Archives: fflate. Fonts: Inter Variable (@fontsource).",
      "Gateway: Python 3.10+, the official MCP SDK (FastMCP, mcp < 2) over streamable HTTP on 127.0.0.1:8000, REST routes added with @mcp.custom_route, X-Dashboard-Token header for sensitive routes.",
      "MCP tools: the mcp-one4all project (fastmcp 4 / mcp 2.x) started over stdio in its own venv, deliberately separate from the Gateway's (incompatible versions).",
      "AI: llama-cpp-python (llama.cpp) with Qwen 2.5 GGUF Q4_K_M models, or any OpenAI-compatible API through httpx; Hermes-format tool calls handled by hand (native function calling is too unreliable on a 3B); outputs validated with jsonschema.",
      "Data: JSON files in gateway/data/ (atomic writes), AES-256-GCM + scrypt encryption with the cryptography library, mail with imaplib / poplib / smtplib, metrics with psutil.",
      "Flow: React tile → REST fetch (127.0.0.1:8000) → Gateway → local or remote LLM ↔ MCP tools (stdio). The front carries no business logic: changing a skill never touches React.",
      "Electron ↔ page: IPC (ipcMain.handle / ipcRenderer.invoke, send / on) exposed by preload.cjs: theme, language, terminal, launcher, backup.",
      "Extend: a skill = a folder in gateway/skills/ (SKILL.md + schema.json), no code; a theme = a theme-*.css file (variables + overrides); a tile type = a component in Tile.jsx; a text = t(\"…\") + an entry in src/locales/en/.",
      "Distribution: versioned .deb package (./packaging/build-deb.sh); installation creates the Python venvs, compiles llama-cpp-python and downloads the 1.5B model.",
      "Commands: npm run build (front), npm run app (Electron), ./launch.sh (install everything and run), ./packaging/build-deb.sh --bump patch (package)."] },
  },
];

// Encadré « Technologie utilisée » de chaque chapitre (clé = id du chapitre).
export const TECH = {
  stack: {
    fr: ["Build et paquet : vite build (dist/ chargé en file:// par Electron), packaging/build-deb.sh (dpkg-deb, version dans le fichier VERSION, garde-fous contre les données personnelles).", "Vérifications : captures du didacticiel générées par Electron hors écran (scripts/screenshots.cjs + API factice), contrôle de cohérence docs / interface / annexes / .deb par le skill verifier-coherence (check.py), annexes de régénération par rebuild_ia/build_sources_bundle.py."],
    en: ["Build and package: vite build (dist/ loaded over file:// by Electron), packaging/build-deb.sh (dpkg-deb, version in the VERSION file, guards against personal data).", "Checks: tutorial screenshots produced by off-screen Electron (scripts/screenshots.cjs + mock API), consistency check of docs / interface / appendices / .deb by the verifier-coherence skill (check.py), regeneration appendices by rebuild_ia/build_sources_bundle.py."],
  },
  promcp: {
    fr: ["Serveurs FastMCP en Python (stdio) avec un helper commun .shared/dash_common.py ; HTTP via urllib (proxy système respecté), SQL via sqlite3 / pg8000 / PyMySQL, conteneurs via les CLI docker et kubectl.", "Identifiants dans le coffre chiffré, injectés à l'exécution par gateway/mcp_runtime.py dans un dossier en mémoire."],
    en: ["Python FastMCP servers (stdio) with a shared helper .shared/dash_common.py; HTTP through urllib (system proxy honoured), SQL through sqlite3 / pg8000 / PyMySQL, containers through the docker and kubectl CLIs.", "Credentials live in the encrypted vault, injected at run time by gateway/mcp_runtime.py into an in-memory folder."],
  },
  addmcp: {
    fr: ["Validation : client MCP du SDK Python (stdio_client, streamablehttp_client, sse_client) : initialize puis tools/list, délai de 45 s ; module gateway/mcp_manager.py, routes protégées par le jeton /api/mcps/validate|add|remove|info|repair.", "Intégration à chaud : l'agrégateur (mcp-one4all/gateway/gateway_server.py, FastMCP 4) surveille Add-on-Mcp-Rag/ (watchdog) et monte chaque mcp.json ; stdio (StdioTransport) ou réseau (StreamableHttpTransport / SSETransport) ; une commande relative comme .venv/bin/python désigne le venv propre du MCP.", "Marqueur .dashboard-added.json par MCP ajouté ; la sauvegarde (zip fflate dans Electron) l'embarque sans venv ni node_modules et /api/mcps/repair recrée les venv après restauration."],
    en: ["Validation: the Python SDK MCP client (stdio_client, streamablehttp_client, sse_client): initialize then tools/list, 45 s timeout; module gateway/mcp_manager.py, token-protected routes /api/mcps/validate|add|remove|info|repair.", "Hot integration: the aggregator (mcp-one4all/gateway/gateway_server.py, FastMCP 4) watches Add-on-Mcp-Rag/ (watchdog) and mounts every mcp.json; stdio (StdioTransport) or network (StreamableHttpTransport / SSETransport); a relative command such as .venv/bin/python designates the MCP's own venv.", "A .dashboard-added.json marker per added MCP; the backup (fflate zip in Electron) embeds it without venv or node_modules and /api/mcps/repair recreates the venvs after a restore."],
  },
  welcome: {
    fr: ["Application de bureau : Electron 33 (Chromium + Node.js) qui embarque l'interface React 18 construite avec Vite 5.", "Cerveau : une Gateway en Python (SDK MCP / FastMCP) qui écoute en local sur 127.0.0.1:8000 et lance elle-même les outils et le LLM."],
    en: ["Desktop app: Electron 33 (Chromium + Node.js) embedding a React 18 interface built with Vite 5.", "Brain: a Python Gateway (MCP SDK / FastMCP) listening locally on 127.0.0.1:8000, which itself starts the tools and the LLM."],
  },
  tiles: {
    fr: ["Chaque tuile est un composant React positionné en absolu ; déplacement et redimensionnement par événements Pointer (setPointerCapture).", "La disposition est un fichier JSON (gateway/data/layout.json) écrit par l'API REST de la Gateway, avec écriture groupée à 300 ms, nouvel essai en cas d'échec et écriture forcée à la fermeture."],
    en: ["Each tile is an absolutely positioned React component; move and resize use Pointer events (setPointerCapture).", "The layout is a JSON file (gateway/data/layout.json) written through the Gateway REST API, batched at 300 ms, retried on failure and flushed on close."],
  },
  menu: {
    fr: ["Un seul composant React (Sidebar.jsx) : capsule en position fixe, hauteur mesurée sur son contenu (scrollHeight) puis animée en CSS (top / height / width), pastille « + » habillée par le thème via la classe .add-bubble.", "Survol géré en CSS (:hover élargit la capsule) ; la fermeture à la sortie de la souris est un minuteur de 450 ms, suspendu pendant une saisie. Couleurs : variables --sb-* définies dans chaque thème.", "Les pastilles LLM et Vulkan lisent /api/llm ; celles des MCP viennent d'un sondage de l'agrégateur (cache de 60 s, car lister les outils relance les serveurs). La pulsation Vulkan est une animation CSS (vk-wave, vk-glow, vk-heat)."],
    en: ["A single React component (Sidebar.jsx): fixed-position capsule, height measured from its content (scrollHeight) then animated in CSS (top / height / width), “+” pill styled by the theme through the .add-bubble class.", "Hover is pure CSS (:hover widens the capsule); closing when the mouse leaves is a 450 ms timer, paused while typing. Colours: --sb-* variables defined in every theme.", "The LLM and Vulkan dots read /api/llm; MCP dots come from probing the aggregator (60 s cache, since listing tools restarts the servers). The Vulkan pulse is a CSS animation (vk-wave, vk-glow, vk-heat)."],
  },
  mcp: {
    fr: ["MCP (Model Context Protocol) : standard ouvert qui expose des outils à un LLM. Ici, le projet mcp-one4all agrège Outlook, Jira, Confluence, GitLab, SSH… et est lancé en stdio.", "Le LLM appelle les outils au format « Hermes » (<tool_call>) géré à la main : fiable même avec un petit modèle. Liste blanche d'outils imposée à l'appel, lecture seule par défaut.", "Les identifiants Jira/Confluence sont enregistrés côté Gateway ; les longs identifiants Exchange sont remplacés par des alias courts puis restitués."],
    en: ["MCP (Model Context Protocol): an open standard that exposes tools to an LLM. Here the mcp-one4all project aggregates Outlook, Jira, Confluence, GitLab, SSH… and runs over stdio.", "The LLM calls tools in the “Hermes” format (<tool_call>) handled by hand: reliable even with a small model. Tool allow-list enforced at call time, read-only by default.", "Jira/Confluence credentials are stored on the Gateway side; long Exchange ids are replaced with short aliases, then restored."],
  },
  knowledge: {
    fr: ["Index BM25 écrit en Python standard (gateway/knowledge.py) : morceaux de ~1200 caractères avec recouvrement, fréquences de termes, k1=1,5 et b=0,75 ; index JSON persistant par base.", "Extraction : pypdf (ou pdftotext) pour les PDF, zipfile + XML pour docx/pptx/xlsx/odt, tesseract pour l'OCR des images.", "Le MCP « documents » (mcp-documents) relit les mêmes index en lecture seule."],
    en: ["BM25 index written in standard Python (gateway/knowledge.py): ~1200-character chunks with overlap, term frequencies, k1=1.5 and b=0.75; one persistent JSON index per base.", "Extraction: pypdf (or pdftotext) for PDFs, zipfile + XML for docx/pptx/xlsx/odt, tesseract for image OCR.", "The “documents” MCP (mcp-documents) reads the same indexes, read-only."],
  },
  charts: {
    fr: ["Graphiques en SVG écrits à la main (DataChart.jsx), sans bibliothèque : anneau, barres à dégradé, courbe lissée (Catmull-Rom → Bézier).", "Palette --dc-1..8 définie par thème en CSS : le graphique hérite du thème par variables CSS ; animations coupées en mode économique.", "Le JSON brut (champ raw) est extrait côté Gateway (mcp_chat.py) et mis en cache dans data/mcp_cache.json."],
    en: ["Hand-written SVG charts (DataChart.jsx), no library: donut, gradient bars, smoothed line (Catmull-Rom → Bézier).", "A --dc-1..8 palette is defined per theme in CSS: charts inherit the theme through CSS variables; animations are off in eco mode.", "The raw JSON (raw field) is extracted on the Gateway side (mcp_chat.py) and cached in data/mcp_cache.json."],
  },
  skills: {
    fr: ["Un skill = un dossier : SKILL.md (prompt + liste d'outils + nombre d'étapes), schema.json (JSON Schema de sortie) et scripts/.", "Le moteur (runner.py) boucle LLM → outil MCP jusqu'à max_steps, puis valide la sortie avec jsonschema (un rejeu si elle est invalide) et rejette une sortie sans appel d'outil (anti-hallucination).", "Le générateur écrit ces fichiers lui-même ; la suppression est protégée par un fichier marqueur .generated."],
    en: ["A skill = a folder: SKILL.md (prompt + tool list + step limit), schema.json (output JSON Schema) and scripts/.", "The engine (runner.py) loops LLM → MCP tool up to max_steps, then validates the output with jsonschema (one retry if invalid) and rejects an output with no tool call (anti-hallucination).", "The generator writes those files itself; deletion is protected by a .generated marker file."],
  },
  web: {
    fr: ["Balise <webview> d'Electron (webviewTag) : un processus de rendu isolé par page, avec session persistante dans gateway/data/electron-profile.", "Le zoom est calculé (largeur de tuile / 1280 px) puis appliqué avec setZoomFactor."],
    en: ["Electron <webview> tag (webviewTag): one isolated renderer process per page, with a persistent session in gateway/data/electron-profile.", "Zoom is computed (tile width / 1280 px) then applied with setZoomFactor."],
  },
  apps: {
    fr: ["Note post-it : un simple <textarea> React dont le texte est stocké dans la tuile (donc dans layout.json).", "Calculatrice : machine à états en React, sans eval() ; clavier géré par les événements keydown.", "Client mail : bibliothèques standard de Python, imaplib (IMAP), poplib (POP3), smtplib (SMTP) et email, derrière des routes REST protégées par jeton. Copie locale POP3 en fichiers .eml (gateway/data/mail/), comptes dans un JSON en droits 600.", "Mise en page adaptative : un ResizeObserver mesure la tuile et choisit 1, 2 ou 3 volets.", "Lanceur : composant React + IPC Electron (ipcRenderer.invoke exposé par contextBridge dans preload.cjs) ; le processus principal valide la cible, puis child_process.spawn détaché, sans shell (pas d'injection) ; raccourcis .desktop via gio launch, documents via shell.openPath ; icône d'application lue dans les thèmes d'icônes freedesktop (Icon=) ou app.getFileIcon.", "Icônes livrées : 28 tracés SVG 24×24 en currentColor (launcherIcons.jsx), habillés par les variables CSS --lc / --lc2 de chaque thème ; la mini-tuile adapte l'icône à sa taille avec les container queries CSS (cqw / cqh).", "Météo : MCP dédié (mcp-meteo, FastMCP) qui interroge l'API gratuite Open-Meteo (géocodage + prévisions) avec urllib ; la Gateway importe directement sa logique (meteo_core.py, stdlib) sans lancer de sous-processus, d'où une réponse en ~0,3 s (cache de 10 min) via /api/weather ; les images sont des SVG livrés (soleil, lune, nuage, pluie, neige, éclair) qui s'adaptent au thème par variables CSS.", "Santé / anti-orphelins : psutil côté Gateway (/api/health) ; la Gateway est lancée dans son propre groupe de processus (kill de groupe), reçoit DASHBOARD_PARENT_PID, utilise prctl(PR_SET_PDEATHSIG) sous Linux et un thread qui vérifie que le parent existe : elle ne survit jamais à Electron.", "Notifications : API Notification d'Electron via ipcMain, dédoublonnage persistant en localStorage. Alerte sonore : sons embarqués synthétisés avec Web Audio (OscillatorNode + GainNode), sons ajoutés stockés dans gateway/data/sounds/ et lus par un élément Audio.", "Espaces de travail : instantanés de la disposition dans gateway/data/workspaces.json."],
    en: ["Sticky note: a plain React <textarea> whose text is stored in the tile (hence in layout.json).", "Calculator: a React state machine, no eval(); keyboard handled with keydown events.", "Mail client: Python standard libraries, imaplib (IMAP), poplib (POP3), smtplib (SMTP) and email, behind token-protected REST routes. POP3 local copy as .eml files (gateway/data/mail/), accounts in a mode-600 JSON.", "Adaptive layout: a ResizeObserver measures the tile and picks 1, 2 or 3 panes.", "Launcher: React component + Electron IPC (ipcRenderer.invoke exposed through contextBridge in preload.cjs); the main process validates the target, then a detached child_process.spawn without a shell (no injection); .desktop shortcuts through gio launch, documents through shell.openPath; the application icon is read from freedesktop icon themes (Icon=) or app.getFileIcon.", "Bundled icons: 28 24×24 SVG paths in currentColor (launcherIcons.jsx), styled by each theme's --lc / --lc2 CSS variables; the mini tile scales its icon with CSS container queries (cqw / cqh).", "Weather: dedicated MCP (mcp-meteo, FastMCP) querying the free Open-Meteo API (geocoding + forecast) with urllib; the Gateway imports its logic directly (meteo_core.py, stdlib) with no subprocess, hence a ~0.3 s response (10-minute cache) through /api/weather; images are bundled SVGs (sun, moon, cloud, rain, snow, bolt) that adapt to the theme through CSS variables.", "Health / anti-orphan: psutil on the Gateway side (/api/health); the Gateway runs in its own process group (group kill), receives DASHBOARD_PARENT_PID, uses prctl(PR_SET_PDEATHSIG) on Linux plus a thread checking the parent still exists: it never outlives Electron.", "Notifications: Electron Notification API through ipcMain, persistent dedupe in localStorage. Sound alert: built-in sounds synthesised with Web Audio (OscillatorNode + GainNode), added sounds stored in gateway/data/sounds/ and played through an Audio element.", "Workspaces: layout snapshots in gateway/data/workspaces.json."],
  },
  system: {
    fr: ["Moniteur système : bibliothèque Python psutil (CPU, mémoire, processus), servie par /api/system.", "Agenda : appel direct de l'outil Outlook du MCP (Exchange), sans LLM, avec cache de 2 minutes.", "Activité LLM : journal tenu par la Gateway à chaque appel au modèle."],
    en: ["System monitor: Python psutil library (CPU, memory, processes), served by /api/system.", "Calendar: direct call of the MCP Outlook tool (Exchange), no LLM, with a 2-minute cache.", "LLM activity: a log kept by the Gateway on every model call."],
  },
  secrets: {
    fr: ["Terminal : xterm.js (@xterm/xterm + addon fit) pour l'affichage et node-pty dans Electron pour le vrai pseudo-terminal, un par tuile.", "Coffre : chiffrement AES-256-GCM (bibliothèque cryptography), clé dérivée du mot de passe maître par scrypt (N=2^15, r=8, p=1). La clé n'existe qu'en mémoire, effacée au verrouillage ; le fichier gateway/data/vault.enc est en droits 600.", "Les routes du coffre exigent un jeton aléatoire par lancement (en-tête X-Dashboard-Token, comparaison à temps constant), transmis à la seule fenêtre principale, jamais aux pages web."],
    en: ["Terminal: xterm.js (@xterm/xterm + fit addon) for display and node-pty in Electron for the real pseudo-terminal, one per tile.", "Vault: AES-256-GCM encryption (cryptography library), key derived from the master password with scrypt (N=2^15, r=8, p=1). The key only exists in memory, wiped on lock; the gateway/data/vault.enc file is mode 600.", "Vault routes require a random per-launch token (X-Dashboard-Token header, constant-time comparison), handed to the main window only, never to web pages."],
  },
  themes: {
    fr: ["Thèmes en CSS pur : l'attribut data-theme de <html> et des variables CSS ; color-mix() pour la transparence, backdrop-filter pour le flou, filtre SVG (feTurbulence) pour le verre liquide.", "Contour de braise : conic-gradient animé grâce à @property (--em-angle), découpé en anneau par un masque CSS. Lever de soleil : un calque animé par @keyframes.", "Le thème, la transparence, le mode économique et le fond sont sauvegardés dans gateway/data/theme.json et background.json.", "Chaque thème déclare ses couleurs d'accent dans des variables CSS (--lc, --lc2 pour les icônes du lanceur) : un nouveau composant s'habille sans code par thème."],
    en: ["Pure CSS themes: the data-theme attribute on <html> and CSS variables; color-mix() for transparency, backdrop-filter for blur, an SVG filter (feTurbulence) for liquid glass.", "Ember outline: a conic-gradient animated through @property (--em-angle), cut into a ring by a CSS mask. Sunrise: a layer animated with @keyframes.", "Theme, transparency, economy mode and background are saved in gateway/data/theme.json and background.json.", "Each theme declares its accent colors in CSS variables (--lc, --lc2 for launcher icons): a new component is styled without per-theme code."],
  },
  llm: {
    fr: ["LLM local : llama.cpp via llama-cpp-python, modèles Qwen 2.5 au format GGUF quantifié Q4, exécutés dans le processus de la Gateway.", "LLM distant : tout service compatible avec l'API OpenAI (/v1/chat/completions) via httpx.", "Vulkan : back-end GPU de llama.cpp ; il faut un build compilé avec Vulkan (n_gpu_layers) pour qu'il soit actif.", "Threads : paramètre n_threads de llama.cpp (curseur 1 à nombre de cœurs, auto = cœurs − 2, LLM_THREADS prioritaire), le modèle est rechargé à chaud quand le réglage change.", "Actualisation : un délai par défaut (refresh_default) dans data/llm.json, relayé aux tuiles par un petit module React (refreshDefault.js, événement DOM) ; chaque tuile garde son propre délai si elle en a un.", "Arrêt propre : Electron envoie SIGTERM puis SIGKILL après 2 s à la Gateway, pour ne jamais laisser de processus de calcul orphelin."],
    en: ["Local LLM: llama.cpp through llama-cpp-python, Qwen 2.5 models in quantised Q4 GGUF format, run inside the Gateway process.", "Remote LLM: any OpenAI-compatible service (/v1/chat/completions) through httpx.", "Vulkan: llama.cpp's GPU backend; a Vulkan-enabled build (n_gpu_layers) is needed for it to be active.", "Threads: llama.cpp's n_threads parameter (slider 1 to core count, auto = cores − 2, LLM_THREADS takes priority); the model is hot-reloaded when the setting changes.", "Refresh: a default delay (refresh_default) in data/llm.json, relayed to tiles by a small React module (refreshDefault.js, DOM event); each tile keeps its own delay if it has one.", "Clean shutdown: Electron sends SIGTERM then SIGKILL after 2 s to the Gateway, so no orphan compute process is ever left."],
  },
  data: {
    fr: ["Stockage : de simples fichiers JSON dans gateway/data/, écrits de façon atomique (fichier temporaire puis remplacement).", "Sauvegarde : archive zip créée et relue avec fflate.", "Sécurité réseau : la Gateway n'écoute que sur la boucle locale ; le CORS est ouvert pour l'interface, d'où le jeton exigé pour les actions sensibles."],
    en: ["Storage: plain JSON files in gateway/data/, written atomically (temporary file then replace).", "Backup: a zip archive created and read with fflate.", "Network security: the Gateway only listens on the loopback interface; CORS is open for the UI, hence the token required for sensitive actions."],
  },
  lang: {
    fr: ["i18n maison, sans dépendance : un contexte React fournit la fonction t() ; la clé de traduction est le texte français lui-même, l'anglais vit dans des dictionnaires par groupe de composants.", "Langue automatique : navigator.language (français si « fr »), préférence mémorisée dans localStorage ; le menu Electron est reconstruit dans la langue active.", "Drapeaux : SVG en ligne (les emoji de drapeau ne s'affichent pas sous Windows)."],
    en: ["Home-grown i18n, dependency-free: a React context provides t(); the translation key is the French text itself, English lives in dictionaries per component group.", "Automatic language: navigator.language (French if “fr”), preference stored in localStorage; the Electron menu is rebuilt in the active language.", "Flags: inline SVG (flag emoji do not render on Windows)."],
  },
};

```

<!-- FILE: frontend/src/landmarks.jsx sha256=3f4a77ad933ddd70170eda5033dc343c920a8535092c00a6d89286789187b790 -->
```jsx
// Monuments évocateurs par pays (tracés SVG maison, viewBox 48×36) : l'horloge affiche celui du pays de la ville choisie.
const D = {
  cathedral: "M6 34V14h8v20M34 34V14h8v20M6 14l4-6 4 6M34 14l4-6 4 6M14 34V20h20v14M18 34v-6a6 6 0 0112 0v6M24 8v6M21 11h6M4 34h40",
  bigben: "M20 34V10h8v24M19 10h10l-5-7zM22 15h4v5h-4zM20 34h8M14 34h20",
  colosseum: "M4 34V14c0-3 40-3 40 0v20M4 34h40M10 34v-8a2 2 0 014 0v8M20 34v-8a2 2 0 014 0v8M30 34v-8a2 2 0 014 0v8M4 22h40",
  brandenburg: "M6 34V12h36v22M4 12h40M8 8h32M12 12v22M20 12v22M28 12v22M36 12v22M4 34h40",
  sagrada: "M6 34V16l2-10 2 10v18M14 34V12l2-9 2 9v22M22 34V8l2-6 2 6v26M30 34V12l2-9 2 9v22M38 34V16l2-10 2 10v18",
  parthenon: "M4 12h40L24 4zM8 14h32M10 14v20M18 14v20M26 14v20M34 14v20M4 34h40",
  windmill: "M24 34V16M18 34l3-18h6l3 18zM24 16L10 8M24 16l14 8M24 16l-8 14M24 16l8-14",
  torii: "M4 8c8 3 32 3 40 0M8 14h32M12 12v22M36 12v22M24 11v3",
  pagoda: "M24 3v4M14 11h20l-3-4H17zM16 19h16l-3-4H19zM12 27h24l-3-4H15zM8 34h32l-3-4H11z",
  taj: "M14 34V20h20v14M16 20a8 8 0 0116 0M24 6v4M4 34V16M44 34V16M4 12v4M44 12v4M20 34v-6h8v6",
  pyramids: "M2 34L20 8l18 26zM24 34L34 20l12 14zM2 34h44",
  onion: "M24 3v4M24 7c-5 4-6 8-6 13h12c0-5-1-9-6-13zM11 14v3M11 17c-3 2-4 5-4 8h8c0-3-1-6-4-8zM37 14v3M37 17c-3 2-4 5-4 8h8c0-3-1-6-4-8zM6 34V25h36v9",
  liberty: "M14 34h20M17 34v-6h14v6M20 28l2-11h4l2 11M24 17v-3M21 14h6M21 14l-2-4M24 14v-5M27 14l2-4M27 18l6-7V7M31 7h4l-1-4h-2z",
  cntower: "M24 3v26M22 29h4M18 21h12v4H18zM20 34h8M22 34l2-8 2 8",
  opera: "M4 34h40M6 34c0-12 8-20 16-24-2 8-2 16 0 24M22 34c0-10 4-18 14-22-1 8 0 16 2 22M30 34c4-6 8-8 12-8",
  mosque: "M10 34V18h28v16M14 18a10 10 0 0120 0M24 4v4M6 34V12M6 8v4M42 34V12M42 8v4M20 34v-6a4 4 0 018 0v6",
  christ: "M24 3v8M10 11h28M24 11v11M20 34l4-12 4 12zM14 34h20",
  globe: "M24 4a15 15 0 100 30 15 15 0 000-30zM9 19h30M24 4c-8 8-8 22 0 30M24 4c8 8 8 22 0 30",
};

const BY_CODE = {};
const add = (k, codes) => codes.split(" ").forEach((c) => { BY_CODE[c] = k; });
add("cathedral", "FR BE LU CH AT PL IE PT");
add("bigben", "GB"); add("colosseum", "IT VA"); add("brandenburg", "DE"); add("sagrada", "ES"); add("parthenon", "GR");
add("windmill", "NL"); add("torii", "JP"); add("pagoda", "CN TW HK KR VN TH SG"); add("taj", "IN"); add("pyramids", "EG");
add("onion", "RU UA BY"); add("liberty", "US"); add("cntower", "CA"); add("opera", "AU NZ"); add("christ", "BR");
add("mosque", "MA TN DZ TR SA AE IQ IR JO LB SY PK QA KW");

// Anciens réglages sans code pays : on retrouve le pays par son nom français ou anglais
const NAMES = {
  FR: "france", GB: "royaume-uni|united kingdom|angleterre|england", IT: "italie|italy", DE: "allemagne|germany", ES: "espagne|spain", GR: "grece|greece",
  NL: "pays-bas|netherlands", JP: "japon|japan", CN: "chine|china", IN: "inde|india", EG: "egypte|egypt", RU: "russie|russia",
  US: "etats-unis|united states", CA: "canada", AU: "australie|australia", BR: "bresil|brazil", MA: "maroc|morocco", TR: "turquie|turkey",
  BE: "belgique|belgium", CH: "suisse|switzerland", AT: "autriche|austria", PL: "pologne|poland", PT: "portugal", IE: "irlande|ireland",
  TN: "tunisie|tunisia", DZ: "algerie|algeria", SA: "arabie saoudite|saudi arabia", AE: "emirats arabes unis|united arab emirates",
  KR: "coree du sud|south korea", TW: "taiwan", VN: "vietnam", TH: "thailande|thailand", UA: "ukraine", LU: "luxembourg", NZ: "nouvelle-zelande|new zealand",
};
const norm = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export function landmarkKey(city) {
  let code = String(city?.country_code || "").toUpperCase();
  if (!code && city?.country) {
    const n = norm(city.country);
    code = Object.keys(NAMES).find((c) => NAMES[c].split("|").some((x) => x === n)) || (n.length === 2 ? n.toUpperCase() : "");
  }
  return BY_CODE[code] || "globe";
}

export function Landmark({ city, className = "" }) {
  const k = landmarkKey(city);
  return (
    <svg className={`lm ${className}`} viewBox="0 0 48 36" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={D[k]} />
    </svg>
  );
}

```

<!-- FILE: frontend/src/launcherIcons.jsx sha256=d514107e0e50079b92a00296de7202332b92239d2e500ac930f86df132ceeeff -->
```jsx
// Icônes livrées avec le Dashboard (tracés SVG 24×24 sans couleur propre) : la tuile « Lanceur » les propose et chaque
// thème les habille (dégradé, halo, filet…) via CSS : voir `.launch-badge` dans style.css et les fichiers theme-*.css.
export const LAUNCH_ICONS = [
  { id: "rocket", label: "Fusée", svg: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>' },
  { id: "globe", label: "Web", svg: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>' },
  { id: "terminal", label: "Terminal", svg: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>' },
  { id: "code", label: "Code", svg: '<path d="m16 18 6-6-6-6"/><path d="m8 6-6 6 6 6"/>' },
  { id: "folder", label: "Dossier", svg: '<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>' },
  { id: "doc", label: "Document", svg: '<path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 9H8"/><path d="M16 13H8"/><path d="M16 17H8"/>' },
  { id: "edit", label: "Éditeur", svg: '<path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z"/>' },
  { id: "mail", label: "Mail", svg: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/>' },
  { id: "chat", label: "Messagerie", svg: '<path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>' },
  { id: "calendar", label: "Agenda", svg: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4"/><path d="M8 2v4"/><path d="M3 10h18"/>' },
  { id: "calc", label: "Calcul", svg: '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M8 6h8"/><path d="M8 10h.01"/><path d="M12 10h.01"/><path d="M16 10h.01"/><path d="M8 14h.01"/><path d="M12 14h.01"/><path d="M8 18h.01"/><path d="M12 18h.01"/><path d="M16 14v4"/>' },
  { id: "chart", label: "Tableau", svg: '<path d="M3 3v18h18"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>' },
  { id: "database", label: "Base de données", svg: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/>' },
  { id: "cloud", label: "Cloud", svg: '<path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z"/>' },
  { id: "download", label: "Téléchargement", svg: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5"/><path d="M12 15V3"/>' },
  { id: "music", label: "Musique", svg: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>' },
  { id: "video", label: "Vidéo", svg: '<rect x="3" y="3" width="18" height="18" rx="2"/><path d="m10 8 6 4-6 4Z"/>' },
  { id: "camera", label: "Photo", svg: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>' },
  { id: "game", label: "Jeu", svg: '<path d="M6 11h4"/><path d="M8 9v4"/><path d="M15 12h.01"/><path d="M18 10h.01"/><path d="M17.32 5H6.68a4 4 0 0 0-3.978 3.59C2.604 9.416 2 14.456 2 16a3 3 0 0 0 3 3c1 0 1.5-.5 2-1l1.414-1.414A2 2 0 0 1 9.828 16h4.344a2 2 0 0 1 1.414.586L17 18c.5.5 1 1 2 1a3 3 0 0 0 3-3c0-1.545-.604-6.584-.685-7.258A4 4 0 0 0 17.32 5z"/>' },
  { id: "book", label: "Lecture", svg: '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H19a1 1 0 0 1 1 1v18a1 1 0 0 1-1 1H6.5a1 1 0 0 1 0-5H20"/>' },
  { id: "monitor", label: "Écran", svg: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8"/><path d="M12 17v4"/>' },
  { id: "search", label: "Recherche", svg: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>' },
  { id: "shield", label: "Sécurité", svg: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>' },
  { id: "settings", label: "Réglages", svg: '<path d="M4 21v-7"/><path d="M4 10V3"/><path d="M12 21v-9"/><path d="M12 8V3"/><path d="M20 21v-5"/><path d="M20 12V3"/><path d="M1 14h6"/><path d="M9 8h6"/><path d="M17 16h6"/>' },
  { id: "home", label: "Accueil", svg: '<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>' },
  { id: "star", label: "Favori", svg: '<path d="m12 2 3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z"/>' },
  { id: "bolt", label: "Éclair", svg: '<path d="M13 2 3 14h9l-1 8 10-12h-9l1-8z"/>' },
];
const BY_ID = Object.fromEntries(LAUNCH_ICONS.map((i) => [i.id, i]));

export function LauncherIcon({ id, size = 24 }) {
  const ic = BY_ID[id] || BY_ID.rocket;
  return <svg className="launch-svg" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ic.svg }} />;
}

```

<!-- FILE: frontend/src/links.jsx sha256=8ca53c4d0f38563aa6e55f11af51f5f68cbb07437c9639d2636b3c9c4abeaf3e -->
```jsx
// Liens cliquables : ouverts dans le navigateur du système (Electron intercepte window.open).
const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;
export const openExternal = (url) => window.open(url, "_blank", "noopener");

// Texte avec URL http(s) rendues cliquables.
export function Linkify({ text }) {
  const parts = String(text ?? "").split(URL_RE);
  return parts.map((p, i) => (i % 2
    ? <a key={i} href={p} className="ext-link" onClick={(e) => { e.preventDefault(); e.stopPropagation(); openExternal(p); }}>{p}</a>
    : p));
}

// Cherche dans les champs d'un item une URL web (webui Confluence/Jira, url, html_url, web_url, webLink…), relative résolue avec `base`.
export function findLink(fields) {
  let base = "", rel = "", abs = "";
  const walk = (o, d = 0) => {
    if (!o || typeof o !== "object" || d > 4) return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string") {
        const key = k.toLowerCase().split(".").pop(); // clés aplaties possibles : « _links.webui »
        if (key === "base" && /^https?:/.test(v)) base = base || v;
        else if (key === "webui" && v) rel = rel || v;
        else if (key === "self" && /^https?:\/\/.+\/rest\/api\//.test(v)) base = base || v.replace(/\/rest\/api\/.*$/, ""); // base Confluence/Jira = avant /rest/api
        else if (!abs && /^https?:\/\//.test(v) && /(url|link|href|web)/.test(key) && !/api|avatar|icon|self/.test(key)) abs = v;
      } else walk(v, d + 1);
    }
  };
  walk(fields);
  if (rel && base) return base.replace(/\/$/, "") + rel;
  if (abs) return abs;
  if (rel && /^https?:/.test(rel)) return rel;
  return "";
}

```

<!-- FILE: frontend/src/llmQueue.js sha256=6c49cdb424ae97aad6026e672d2017ae6111dfca6e1d0984870cdb09b0bea7c7 -->
```javascript
// File d'attente FIFO globale : une seule requête LLM (tuile MCP ou skill) à la fois, dans l'ordre d'arrivée.
// Démarrage, actualisation automatique, bouton ↻ et changement de moteur passent tous par ici : jamais de rafale sur le LLM.
let chain = Promise.resolve();
export const enqueueLlm = (job) => { chain = chain.then(job).catch(() => {}); return chain; };

```

<!-- FILE: frontend/src/locales/en/core.js sha256=1081f4b677f849b84d5df1be4209cbb22752aac754667f05c6edfb3a40145a28 -->
```javascript
// App, Tile, AddMenu (menu « + ») et titres de tuiles par défaut.
export default {
  // Tile
  "Titre de la tuile": "Tile title",
  "Double-clic pour renommer": "Double-click to rename",
  "Zoom adapté à la taille de la tuile": "Zoom fitted to the tile size",
  "Fermer": "Close",
  "Redimensionner": "Resize",
  "Mails prioritaires": "Priority mails",
  "Agrandir sur tout le dashboard": "Maximize over the whole dashboard",
  "Reprendre la taille initiale": "Restore original size",
  // titres par défaut (affichés via t(tile.title))
  "Système": "System",
  "Activité LLM": "LLM activity",
  "Agenda Outlook": "Outlook calendar",
  "Terminal": "Terminal",
  "PowerShell": "PowerShell",
  "Coffre de secrets": "Secrets vault",
  "Note": "Note",
  "Calculatrice": "Calculator",
  "Client mail": "Mail client",
  "Générateur de skill": "Skill generator",
  // AddMenu
  "actif": "active",
  "inactif": "inactive",
  "Gateway injoignable": "Gateway unreachable",
  "En échec : {reason}": "Failed: {reason}",
  "Secours local — {reason}": "Local fallback — {reason}",
  "Chargement…": "Loading…",
  "actif (GPU)": "active (GPU)",
  "OFF — demandé, mais build CPU seul (recompiler avec Vulkan + redémarrer)": "OFF — requested, but CPU-only build (rebuild with Vulkan + restart)",
  "OFF (CPU)": "OFF (CPU)",
  "URL invalide": "Invalid URL",
  "LLM actif : {text} (clic : réglages du LLM)": "Active LLM: {text} (click: LLM settings)",
  "Vulkan : {text}. Changer l'accélération à chaud ne demande PAS de redémarrage si ce build de llama.cpp gère le GPU ; sinon il faut le recompiler avec Vulkan puis redémarrer. (clic : réglages)": "Vulkan: {text}. Switching acceleration on the fly does NOT need a restart if this llama.cpp build supports the GPU; otherwise rebuild it with Vulkan then restart. (click: settings)",
  "Aucun MCP ajouté": "No MCP added",
  "Ouvrir": "Open",
  "Nouvelle tuile de ce MCP (avec son propre prompt)": "New tile for this MCP (with its own prompt)",
  "Retirer": "Remove",
  "Ajouter un MCP…": "Add an MCP…",
  "Ajouter": "Add",
  "Pages web": "Web pages",
  "Moniteur système": "System monitor",
  "CPU, mémoire, processus en temps réel": "CPU, memory, processes in real time",
  "Appels au LLM : moteur, durée, erreurs, origine": "LLM calls: engine, duration, errors, origin",
  "Agenda": "Calendar",
  "Agenda Outlook (jour / semaine)": "Outlook calendar (day / week)",
  "Rendez-vous du jour ou de la semaine (Outlook)": "Today's or this week's appointments (Outlook)",
  "Shell du système (nouveau terminal à chaque clic)": "System shell (a new terminal on every click)",
  "Terminal PowerShell": "PowerShell terminal",
  "Terminal Linux": "Linux terminal",
  "Secrets": "Secrets",
  "Mots de passe et secrets chiffrés": "Encrypted passwords and secrets",
  "Créer le coffre de secrets": "Create the secrets vault",
  "Apps": "Apps",
  "Note post-it": "Sticky note",
  "Post-it (une nouvelle note à chaque clic)": "Sticky note (a new note on every click)",
  "Calculatrice (clavier géré)": "Calculator (keyboard supported)",
  "Client mail IMAP/POP3 + SMTP : lire, écrire, supprimer, déplacer… (une nouvelle tuile à chaque clic)": "IMAP/POP3 + SMTP mail client: read, write, delete, move… (a new tile on every click)",
  "Skills": "Skills",
  "＋ Générateur de skill": "＋ Skill generator",
  "Créer un skill : prompt + outils MCP en lecture seule": "Create a skill: prompt + read-only MCP tools",
  "Retirer la tuile du dashboard (le skill reste disponible)": "Remove the tile from the dashboard (the skill stays available)",
  "Supprimer DÉFINITIVEMENT ce skill (son dossier est détruit sur le disque)": "Permanently DELETE this skill (its folder is destroyed on disk)",
  "Supprimer définitivement le skill « {name} » ?\nSon dossier gateway/skills/{name}/ sera détruit sur le disque. Action irréversible.": "Permanently delete the skill “{name}”?\nIts folder gateway/skills/{name}/ will be destroyed on disk. This cannot be undone.",
  "Aide": "Help",
  "ℹ Informations et didacticiel": "ℹ Information and tutorial",
  "Didacticiel illustré : tout ce que fait ce dashboard": "Illustrated tutorial: everything this dashboard does",
  "Langue : {lang} (clic pour changer ; Automatique = langue du système, réglable dans le menu Langue)": "Language: {lang} (click to switch; Automatic = system language, adjustable in the Language menu)",
  "Automatique": "Automatic",
  "Ajouter / gérer les tuiles": "Add / manage tiles",
};

```

<!-- FILE: frontend/src/locales/en/g1.js sha256=d19eb601d1fa3e5ede1881f22900effb488eb0f00b88bd4fa64daa1b5c83201e -->
```javascript
// Dictionnaire anglais : McpTile, LlmPanel, LlmActivityTile (clé = texte français exact).
export default {
  // McpTile : demande
  "Changer : menu LLM > Moteur LLM…": "Change: LLM menu > LLM engine…",
  "LLM : {engine}": "LLM: {engine}",
  "⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé": "⚠ Remote LLM unavailable ({fallback}): using the local fallback LLM",
  "Demande par défaut": "Default request",
  "Autorise les actions qui modifient : lancement manuel uniquement.": "Allows actions that modify data: manual launch only.",
  "Délai entre deux actualisations automatiques de cette tuile (0 = manuel). Évite de saturer le LLM distant.": "Delay between two automatic refreshes of this tile (0 = manual). Avoids overloading the remote LLM.",
  "Actualiser toutes les": "Refresh every",
  "min": "min",
  "en cache": "cached",
  "il y a {n} min": "{n} min ago",
  "prochaine dans {n} min": "next in {n} min",
  "✎ Modifier": "✎ Edit",
  "Exécution…": "Running…",
  "▶ Lancer": "▶ Run",
  "↻ Actualiser": "↻ Refresh",
  "Décris ce que tu veux obtenir de {mcp} (ex. : mes éléments ouverts du jour, par priorité)": "Describe what you want from {mcp} (e.g. my open items of the day, by priority)",
  "Reformulation…": "Rewording…",
  "Reformuler": "Reword",
  "Demande par défaut (enregistrée automatiquement)": "Default request (saved automatically)",
  "Par défaut, seules les actions de lecture sont possibles": "By default, only read actions are allowed",
  "Autoriser les actions qui modifient": "Allow actions that modify data",
  "Faire corriger et reformuler ce texte par le LLM (il remplace la demande)": "Have the LLM correct and reword this text (it replaces the request)",
  "Corriger avec le LLM": "Fix with the LLM",
  "Exécuter": "Run",
  "Fermer": "Close",
  "Exécution en cours…": "Running…",
  "Erreur : {error}": "Error: {error}",
  "Résultat": "Result",
  "Nombre d'éléments affichés (modifiable, enregistré)": "Number of items shown (editable, saved)",
  "Afficher": "Show",
  "(aucun résultat)": "(no result)",
  "Cliquer pour voir le détail": "Click to see details",
  "Ouvrir dans le navigateur": "Open in browser",
  "↗ Ouvrir dans le navigateur": "↗ Open in browser",
  "Pour en voir plus, relance (↻ Actualiser).": "To see more, run again (↻ Refresh).",
  // McpTile : connexion
  "Enregistré pour cette tuile seulement.": "Saved for this tile only.",
  "Enregistré pour toutes les tuiles de ce MCP (sauf celles qui ont leurs propres identifiants).": "Saved for all tiles of this MCP (except those with their own credentials).",
  "La dernière demande a été refusée (authentification) : vérifie ou change le mot de passe / jeton ci-dessous.": "The last request was rejected (authentication): check or change the password / token below.",
  "Cette tuile utilise de nouveau les identifiants partagés.": "This tile uses the shared credentials again.",
  "⚙ Paramètres de connexion": "⚙ Connection settings",
  "propres à cette tuile": "specific to this tile",
  "partagés": "shared",
  "à configurer": "to be configured",
  "propre à cette tuile": "specific to this tile",
  "✓ enregistré ({hint}) : laisser vide pour le garder": "✓ saved ({hint}): leave empty to keep it",
  "colle ton jeton ici : enregistré automatiquement": "paste your token here: saved automatically",
  "Décoché : les valeurs saisies valent pour toutes les tuiles de ce MCP": "Unchecked: the values entered apply to all tiles of this MCP",
  "Uniquement pour cette tuile": "For this tile only",
  "Revenir au partagé": "Back to shared",
  "Vérifie les identifiants enregistrés auprès du service": "Checks the saved credentials with the service",
  "Tester la connexion": "Test connection",
  "Enregistrer": "Save",
  "✓ Connexion réussie": "✓ Connection successful",
  "✗ Connexion refusée": "✗ Connection refused",
  "MCP inactif : aucun outil exposé (le serveur n'a pas démarré).": "MCP inactive: no tool exposed (the server did not start).",

  // LlmPanel
  "Actif : {active}": "Active: {active}",
  "Réactivé — actif : {active}": "Reactivated — active: {active}",
  "Clé enregistrée ({hint}).": "Key saved ({hint}).",
  "Charge la liste pour choisir un modèle et activer.": "Load the list to pick a model and activate.",
  "aucun modèle de chat renvoyé par l'API": "no chat model returned by the API",
  "{n} modèle(s). API validée et enregistrée — actif : {active}": "{n} model(s). API validated and saved — active: {active}",
  "Enregistré — actif : {active}": "Saved — active: {active}",
  "Connexion OK ({ms} ms), enregistré — actif : {active}": "Connection OK ({ms} ms), saved — active: {active}",
  "Glisser pour déplacer": "Drag to move",
  "Moteur LLM": "LLM engine",
  "Variables LLM_BASE_URL définies au lancement : elles priment sur ce réglage.": "LLM_BASE_URL variables set at launch: they override this setting.",
  "Local embarqué": "Embedded local",
  "Qwen 2.5 3B, hors ligne, plus lent": "Qwen 2.5 3B, offline, slower",
  "LLM Service, modèles puissants": "LLM Service, powerful models",
  "Compatible OpenAI": "OpenAI-compatible",
  "OpenAI, Ollama, LM Studio, vLLM…": "OpenAI, Ollama, LM Studio, vLLM…",
  "Préréglage": "Preset",
  "OpenAI": "OpenAI",
  "Ollama (local)": "Ollama (local)",
  "LM Studio (local)": "LM Studio (local)",
  "vLLM / llama.cpp server (local)": "vLLM / llama.cpp server (local)",
  "Autre…": "Other…",
  "URL de l'API": "API URL",
  "Clé API": "API key",
  "✓ enregistrée ({hint}) : laisser vide pour la garder": "✓ saved ({hint}): leave empty to keep it",
  "(vide pour un serveur local)": "(empty for a local server)",
  "colle ta clé ici : enregistrée automatiquement": "paste your key here: saved automatically",
  "Modèle": "Model",
  "id du modèle": "model id",
  "Charger la liste": "Load list",
  "Tester": "Test",
  "Utiliser le LLM local": "Use the local LLM",
  "Enregistrer et activer": "Save and activate",
  "Tester la connexion avec le réglage enregistré": "Test the connection with the saved setting",
  "Enregistre d'abord le réglage pour activer le test": "Save the setting first to enable the test",
  "En attente de son tour (file d'attente LLM)…": "Waiting for its turn (LLM queue)…",
  "✓ LLM local actif": "✓ Local LLM active",
  "Sélectionner le LLM local": "Select the local LLM",
  "LLM local": "Local LLM",
  "✓ {name} actif": "✓ {name} active",
  "Sélectionner {name}": "Select {name}",
  "Mettre à jour le token": "Update the token",
  "Enregistrer les modifications": "Save changes",
  "colle ta clé ici, puis clique sur le bouton du bas": "paste your key here, then click the button below",
  "Si le LLM distant ne répond pas, bascule sur le modèle local embarqué. Désactivé : le modèle local n'est jamais chargé (économie de RAM et de CPU).": "If the remote LLM does not respond, falls back to the embedded local model. Off: the local model is never loaded (saves RAM and CPU).",
  "LLM local de secours activé.": "Local fallback LLM enabled.",
  "LLM local désactivé : le LLM distant est seul utilisé.": "Local LLM disabled: only the remote LLM is used.",
  "LLM local de secours": "Local fallback LLM",
  "OFF : le modèle embarqué n'est pas chargé tant que le LLM distant est actif": "OFF: the embedded model is not loaded while the remote LLM is active",
  "Les réglages valides sont enregistrés automatiquement. La clé est stockée dans gateway/data/llm.json (droits 600, hors git) et n'est jamais renvoyée à l'interface. Le modèle doit gérer les outils (tool calling).": "Valid settings are saved automatically. The key is stored in gateway/data/llm.json (permissions 600, not in git) and is never sent back to the interface. The model must support tools (tool calling).",
  "Modèle local : {label}. Rechargé à la prochaine demande.": "Local model: {label}. Reloaded on the next request.",
  "Téléchargement de {label} (~{mb} Mo)…": "Downloading {label} (~{mb} MB)…",
  "Accélération GPU désactivée.": "GPU acceleration disabled.",
  "Accélération GPU activée à chaud (rechargement à la prochaine demande).": "GPU acceleration enabled on the fly (reloads on the next request).",
  "Vulkan demande un redémarrage : voir ci-dessous.": "Vulkan requires a restart: see below.",
  "LLM local embarqué": "Embedded local LLM",
  "✓ installé": "✓ installed",
  "à télécharger (~{mb} Mo)": "to download (~{mb} MB)",
  "Téléchargement {pct} % ({done} / {total} Mo)": "Downloading {pct}% ({done} / {total} MB)",
  "Téléchargement : {error}": "Download: {error}",
  "Réessayer": "Retry",
  "Délègue le calcul au GPU (Intel Iris Xe, AMD, NVIDIA) via Vulkan : plus rapide à lire les longs prompts.": "Offloads computation to the GPU (Intel Iris Xe, AMD, NVIDIA) via Vulkan: faster at reading long prompts.",
  "Accélération GPU (Vulkan)": "GPU acceleration (Vulkan)",
  "ACTIVE": "ACTIVE",
  "EN ATTENTE": "PENDING",
  "Ce build de llama.cpp gère le GPU : appliqué à chaud.": "This llama.cpp build supports the GPU: applied on the fly.",
  "Ce build de llama.cpp est CPU seul.": "This llama.cpp build is CPU only.",
  "Vulkan ne peut pas être activé à chaud : il faut compiler llama.cpp avec Vulkan (./install.sh --vulkan, paquets libvulkan-dev et glslc requis), puis redémarrer l'application.": "Vulkan cannot be enabled on the fly: llama.cpp must be built with Vulkan (./install.sh --vulkan, packages libvulkan-dev and glslc required), then restart the application.",
  "Redémarrer maintenant": "Restart now",

  // LlmActivityTile
  "local": "local",
  "distant": "remote",
  "secours local": "local fallback",
  "erreur": "error",
  "Chargement…": "Loading…",
  "Appel LLM #{id}": "LLM call #{id}",
  "heure": "time",
  "origine": "origin",
  "(inconnue)": "(unknown)",
  "moteur": "engine",
  "durée": "duration",
  "statut": "status",
  "erreur : {error}": "error: {error}",
  "messages / outils": "messages / tools",
  "{m} / {o} (~{n} car.)": "{m} / {o} (~{n} chars)",
  "appels d'outils demandés": "tool calls requested",
  "{i} en entrée, {o} en sortie": "{i} in, {o} out",
  "(non communiqués)": "(not provided)",
  "appels": "calls",
  "erreurs": "errors",
  "en moyenne": "on average",
  "tokens": "tokens",
  "Remettre le journal à zéro": "Reset the log",
  "Effacer": "Clear",
  "Durée des derniers appels": "Duration of the latest calls",
  "En cours": "In progress",
  "appel LLM": "LLM call",
  "Récents": "Recent",
  "Aucun appel depuis le démarrage de la Gateway.": "No calls since the Gateway started.",
};

```

<!-- FILE: frontend/src/locales/en/g2.js sha256=2ae69c95dcd8ae9cbb68f004ad1698041fc54487fa18ea9db2c99c843d073408 -->
```javascript
// Groupe 2 : MailTile, SkillTile, SkillGenTile, CalcTile, NoteTile, DetailTile, VaultTile, SecretTile.
export default {
  // MailTile
  "Modifier le compte": "Edit account",
  "Nouveau compte mail": "New mail account",
  "Adresse e-mail": "Email address",
  "Mot de passe": "Password",
  "(inchangé si vide)": "(unchanged if empty)",
  "Identifiant": "Username",
  "(par défaut : l'adresse)": "(default: the address)",
  "Serveur {proto}": "{proto} server",
  "Port": "Port",
  "Connexion chiffrée (SSL/TLS)": "Encrypted connection (SSL/TLS)",
  "Serveur SMTP (envoi)": "SMTP server (outgoing)",
  "Sécurité SMTP": "SMTP security",
  "Aucune (25)": "None (25)",
  "Rapatrier les mails (copie locale puis suppression sur le serveur). Décoché : lecture directe sur le serveur, rien n'est copié.": "Download mails (local copy, then deleted from the server). Unchecked: read directly on the server, nothing is copied.",
  "Le compte (serveurs, adresse, identifiant, mot de passe) est enregistré uniquement dans le coffre chiffré. La connexion est testée avant l'enregistrement.": "The account (servers, address, username, password) is stored only in the encrypted vault. The connection is tested before saving.",
  "Test de connexion…": "Testing connection…",
  "Enregistrer": "Save",
  "Annuler": "Cancel",
  "À (séparer par des virgules)": "To (separate with commas)",
  "Cci": "Bcc",
  "Objet": "Subject",
  "Message": "Message",
  "Envoi…": "Sending…",
  "Envoyer": "Send",
  "Cc/Cci": "Cc/Bcc",
  "— Le {date}, {from} a écrit :": "— On {date}, {from} wrote:",
  "— Message transféré —": "— Forwarded message —",
  "De : {from}": "From: {from}",
  "Objet : {subject}": "Subject: {subject}",
  "Chargement…": "Loading…",
  "Client mail": "Mail client",
  "Quel compte afficher dans cette tuile ?": "Which account should this tile show?",
  "Modifier IMAP/POP/SMTP, identifiants…": "Edit IMAP/POP/SMTP, credentials…",
  "+ Nouveau compte": "+ New account",
  "← Retour": "← Back",
  "Répondre": "Reply",
  "Transférer": "Forward",
  "Marquer comme non lu": "Mark as unread",
  "Non lu": "Unread",
  "Déplacer vers…": "Move to…",
  "Déplacer…": "Move…",
  "Vers la corbeille": "Move to trash",
  "Supprimer définitivement": "Delete permanently",
  "Supprimer": "Delete",
  "De :": "From:",
  "À :": "To:",
  "{n} Ko": "{n} KB",
  "(message vide)": "(empty message)",
  "Sélectionne un message": "Select a message",
  "Compte": "Account",
  "Écrire": "Compose",
  "Relever (rapatrier) les nouveaux mails": "Fetch (download) new mails",
  "Actualiser": "Refresh",
  "Réglages": "Settings",
  "Ajouter un compte": "Add an account",
  "Retirer ce compte (les mails restent sur le serveur)": "Remove this account (mails stay on the server)",
  "Retirer le compte {name} du Dashboard ? Les mails sur le serveur ne sont pas touchés.": "Remove the account {name} from the Dashboard? Mails on the server are not affected.",
  "Rechercher…": "Search…",
  "Suivi": "Flag",
  "Aucun message": "No messages",
  "Plus ({n})": "More ({n})",

  // SkillTile
  "Changer : menu LLM > Moteur LLM…": "Change: LLM menu > LLM engine…",
  "LLM : {engine}": "LLM: {engine}",
  "⚠ LLM distant indisponible ({fallback}) : LLM local de secours utilisé": "⚠ Remote LLM unavailable ({fallback}): using the local fallback LLM",
  "Délai entre deux actualisations automatiques (0 = manuel). Évite de saturer le LLM.": "Delay between automatic refreshes (0 = manual). Avoids overloading the LLM.",
  "Actualiser toutes les": "Refresh every",
  "min": "min",
  "Relancer maintenant": "Run again now",
  "Voir / modifier le prompt de ce skill": "View / edit this skill's prompt",
  "Prompt": "Prompt",
  "en cache": "cached",
  "il y a {n} min": "{n} min ago",
  "prochaine dans {n} min": "next in {n} min",
  "{prompt} · outils autorisés (non modifiables) : {tools} · {steps} étapes max · le format de sortie (schema.json) est ajouté automatiquement.": "{prompt} · allowed tools (not editable): {tools} · {steps} steps max · the output format (schema.json) is added automatically.",
  "Prompt personnalisé": "Custom prompt",
  "Prompt d'origine": "Original prompt",
  "aucun": "none",
  "Enregistrer et relancer": "Save and run again",
  "Revenir au prompt du SKILL.md": "Revert to the SKILL.md prompt",
  "Réinitialiser": "Reset",
  "Fermer": "Close",
  "Analyse en cours… {s} s": "Analyzing… {s} s",
  "(environ 1 min avec un LLM distant, 2 min en local)": "(about 1 min with a remote LLM, 2 min locally)",
  "Erreur : {error}": "Error: {error}",
  "Cliquer pour voir le détail": "Click to see details",

  // SkillGenTile
  "Skill « {name} » créé. Il est dans le menu + (section Skills) : clique dessus pour l'activer.": "Skill “{name}” created. It is in the + menu (Skills section): click it to enable it.",
  "Impossible de lister les MCP : {error}": "Unable to list MCPs: {error}",
  "Chargement des MCP (le premier appel démarre l'agrégateur, quelques secondes)…": "Loading MCPs (the first call starts the aggregator, a few seconds)…",
  "Nom (minuscules, chiffres, tirets)": "Name (lowercase, digits, hyphens)",
  "2 à 40 caractères : a-z, 0-9, tiret": "2 to 40 characters: a-z, 0-9, hyphen",
  "Description courte": "Short description",
  "Synthèse des éléments à traiter aujourd'hui": "Summary of items to handle today",
  "Prompt du skill": "Skill prompt",
  "Explique ce que tu veux obtenir de ces outils (ex. : lister mes éléments ouverts du jour et les classer par priorité). Le format de sortie (JSON : id, subject, summary, priority) est ajouté automatiquement.": "Explain what you want from these tools (e.g. list my open items of the day and sort them by priority). The output format (JSON: id, subject, summary, priority) is added automatically.",
  "Remplace le prompt par un modèle à adapter (remplace NOM_DE_L_OUTIL par un outil choisi ci-dessous)": "Replaces the prompt with a template to adapt (replace NOM_DE_L_OUTIL with a tool chosen below)",
  "Insérer un prompt d'exemple": "Insert an example prompt",
  "Outils MCP autorisés ({n})": "Allowed MCP tools ({n})",
  "Lecture seule : les outils qui modifient des données sont grisés et refusés. Un seul outil de lecture suffit pour un skill simple.": "Read-only: tools that modify data are greyed out and refused. A single read tool is enough for a simple skill.",
  "{r} lecture / {n}": "{r} read / {n}",
  "modifie : non autorisé": "modifies data: not allowed",
  "MCP inactif : aucun outil.": "Inactive MCP: no tools.",
  "Options": "Options",
  "Étapes max": "Max steps",
  "Outil de détail (clic sur un élément)": "Detail tool (click on an item)",
  "Aucun : afficher l'élément tel quel": "None: show the item as is",
  "Argument qui reçoit l'id": "Argument receiving the id",
  "Création…": "Creating…",
  "Valider et créer le skill": "Confirm and create the skill",

  // CalcTile
  "Erreur": "Error",

  // NoteTile
  "Écris ta note…": "Write your note…",

  // DetailTile
  "Ouvrir dans le navigateur": "Open in browser",

  // VaultTile
  "Coffre indisponible : {error}": "Vault unavailable: {error}",
  "Ferme complètement le Dashboard puis relance-le avec ./launch.sh (la Gateway et la fenêtre doivent être de la même version).": "Fully close the Dashboard, then restart it with ./launch.sh (the Gateway and the window must be the same version).",
  "Les deux mots de passe sont différents": "The two passwords do not match",
  "Création de ton coffre de secrets": "Creating your secrets vault",
  "Aucun coffre n'existe encore. Invente un mot de passe maître : il protège tous tes secrets et sera demandé à chaque ouverture du coffre. Il n'est enregistré nulle part : en cas d'oubli, les secrets sont irrécupérables.": "No vault exists yet. Choose a master password: it protects all your secrets and will be asked every time you open the vault. It is stored nowhere: if you forget it, the secrets cannot be recovered.",
  "Coffre verrouillé": "Vault locked",
  "Entre ton mot de passe maître pour afficher tes secrets.": "Enter your master password to show your secrets.",
  "Nouveau mot de passe maître (8 caractères min)": "New master password (8 characters min)",
  "Mot de passe maître": "Master password",
  "Confirmer le mot de passe maître": "Confirm the master password",
  "Afficher la saisie": "Show input",
  "8 caractères minimum": "8 characters minimum",
  "Créer le coffre": "Create the vault",
  "Déverrouiller": "Unlock",
  "Nouveau secret": "New secret",
  "+ Nouveau": "+ New",
  "Verrouiller": "Lock",
  "{n} secret(s)": "{n} secret(s)",
  "Cliquer pour voir / modifier": "Click to view / edit",

  // SecretTile
  "Nom / application": "Name / application",
  "URL": "URL",
  "Catégorie": "Category",
  "Note": "Note",
  "Copié (effacé du presse-papiers dans 20 s)": "Copied (cleared from the clipboard in 20 s)",
  "Enregistré": "Saved",
  "Supprimer « {name} » ? Action irréversible.": "Delete “{name}”? This cannot be undone.",
  "Masquer": "Hide",
  "Voir": "Show",
  "Générer un mot de passe fort": "Generate a strong password",
  "Générer": "Generate",
  "Copier": "Copy",
  "Créer": "Create",
};

```

<!-- FILE: frontend/src/locales/en/g3.js sha256=d487712fc4e05916d667b2c85ac576ad9ce0743c7ef1405dd4993739b7ecb3fb -->
```javascript
export default {
  // CalendarTile
  "sujet": "subject", "début": "start", "fin": "end", "lieu": "location", "organisateur": "organizer", "participants": "attendees",
  "statut": "status", "annulé": "cancelled", "récurrent": "recurring", "catégories": "categories", "oui": "yes", "non": "no",
  "Précédent": "Previous",
  "Revenir à aujourd'hui": "Back to today",
  "Aujourd'hui": "Today",
  "Suivant": "Next",
  "Jour": "Day",
  "Semaine": "Week",
  "Affichage de la semaine": "Week view",
  "Affichage du jour": "Day view",
  "Grille": "Grid",
  "Liste": "List",
  "Délai entre deux lectures de l'agenda (0 = manuel)": "Delay between two calendar reads (0 = manual)",
  "Actualiser toutes les": "Refresh every",
  "min": "min",
  "Actualiser maintenant": "Refresh now",
  "en cache": "cached",
  "prochaine dans {mins} min": "next in {mins} min",
  "manuel": "manual",
  "Erreur : {error}": "Error: {error}",
  "Chargement de l'agenda…": "Loading calendar…",
  "aujourd'hui": "today",
  "Aucun rendez-vous": "No appointments",
  "Cliquer pour voir le détail": "Click to see details",
  "Journée": "All day",
  "Visioconférence": "Video conference",
  "Journée entière": "All day",
  "{n} participant(s)": "{n} attendee(s)",
  "Clic : détail complet": "Click: full details",
  "{h}h": "{h}:00",
  // SystemTile
  "Rafraîchir toutes les": "Refresh every",
  "Type de graphiques": "Chart type",
  "Courbes": "Lines",
  "Camemberts": "Pies",
  "Chargement…": "Loading…",
  "CPU ({n} cœurs)": "CPU ({n} cores)",
  "utilisé": "used",
  "Utilisé": "Used",
  "Libre": "Free",
  "Mémoire": "Memory",
  "{used} / {total} Go": "{used} / {total} GB",
  "Utilisée": "Used",
  "Swap": "Swap",
  "Processus : part du CPU": "Processes: CPU share",
  "Processus : part de la mémoire": "Processes: memory share",
  "premiers": "top",
  "Autres": "Others",
  "Mémoire {used} / {total} Go": "Memory {used} / {total} GB",
  "Charge moyenne {load} · Swap {swap} % · {n} processus": "Load average {load} · Swap {swap} % · {n} processes",
  "Processus": "Processes",
  "(aucune)": "(none)",
  "Mo": "MB",
  // WebTile
  "échec": "failed",
  "Chargement impossible : {err}": "Unable to load: {err}",
  "Réessayer": "Retry",
  // TerminalTile
  "Terminal disponible uniquement dans l'application Electron.": "Terminal is only available in the Electron app.",
  "Session terminée (code {code}).": "Session ended (code {code}).",
  "Relancer": "Restart",
  // BackgroundPanel
  "Glisser pour déplacer": "Drag to move",
  "Fond : dégradé": "Background: gradient",
  "Fermer": "Close",
  "Le dégradé s'applique au thème Liquid Glass (menu Thème). Le thème actuel a son propre fond.": "The gradient applies to the Liquid Glass theme (Theme menu). The current theme has its own background.",
  "Nuancier": "Swatches",
  "Clinova": "Clinova", "Verre bleu": "Blue glass", "Glace": "Ice", "Océan": "Ocean", "Lavande": "Lavender", "Menthe": "Mint", "Aurore": "Aurora",
  "Coucher de soleil": "Sunset", "Forêt": "Forest", "Ardoise": "Slate", "Nuit": "Night",
  "Couleurs": "Colors",
  "Couleur de départ": "Start color",
  "Couleur d'arrivée": "End color",
  "Inverser les deux couleurs": "Swap the two colors",
  "Inverser": "Swap",
  "Sens": "Direction",
  "Horizontal →": "Horizontal →", "Vertical ↓": "Vertical ↓", "Diagonale ↘": "Diagonal ↘", "Diagonale ↗": "Diagonal ↗",
  "Angle": "Angle",
  "Réinitialiser": "Reset",
  // PalettePicker
  "Par défaut": "Default",
  "Couleur personnalisée": "Custom color",
  "Palette : couleur et fond": "Palette: color and background",
  "Fermer le nuancier": "Close swatches",
  "Couleur": "Color",
  "Fond": "Background",
  "{n} thread(s) pour le LLM local (rechargé à la prochaine demande).": "{n} thread(s) for the local LLM (reloaded on next request).",
  "Threads en automatique ({n}).": "Threads set to automatic ({n}).",
  "Moins de threads = machine plus fluide mais calcul plus long. Maximum : le nombre de cœurs ({max}).": "Fewer threads = smoother machine but slower inference. Maximum: number of cores ({max}).",
  "Threads CPU du LLM": "LLM CPU threads",
  "imposé par LLM_THREADS : {n}": "forced by LLM_THREADS: {n}",
  "auto ({n})": "auto ({n})",
  "Auto": "Auto",
  "1 à {max} (cœurs de la machine)": "1 to {max} (machine cores)",
  "Actualisation automatique par défaut : toutes les {n} min.": "Default auto refresh: every {n} min.",
  "Actualisation automatique par défaut : manuelle (↻).": "Default auto refresh: manual (↻).",
  "S'applique aux tuiles sans réglage propre. Chaque tuile garde son propre délai si tu le modifies. 0 = manuel (bouton ↻).": "Applies to tiles without their own setting. Each tile keeps its own delay if you change it. 0 = manual (↻ button).",
  "Actualisation auto par défaut des tuiles (min, 0 = manuel)": "Default tile auto refresh (min, 0 = manual)",
  "Jeu": "Game",
  "Cloud": "Cloud",
  "Recherche": "Search",
  "Vidéo": "Video",
  "Tableau": "Table",
  "Mail": "Mail",
  "Lancé": "Launched",
  "Lancement…": "Launching…",
  "Lecture": "Reading",
  "Arguments (facultatif)": "Arguments (optional)",
  "Favori": "Favorite",
  "Icône de l'application": "Application icon",
  "Musique": "Music",
  "Accueil": "Home",
  "Lanceur d'application": "App launcher",
  "Lanceur": "Launcher",
  "Sécurité": "Security",
  "Code": "Code",
  "Photo": "Photo",
  "Éditeur": "Editor",
  "Modifier le lanceur": "Edit launcher",
  "Écran": "Screen",
  "Chemin ou commande (ex. firefox)": "Path or command (e.g. firefox)",
  "Icône : habillée aux couleurs du thème actif": "Icon: styled with the active theme's colors",
  "Parcourir…": "Browse…",
  "Web": "Web",
  "Dossier": "Folder",
  "Calcul": "Calculation",
  "Messagerie": "Messaging",
  "Choisir une application ou un raccourci .desktop": "Choose an application or a .desktop shortcut",
  "Fusée": "Rocket",
  "Téléchargement": "Download",
  "Éclair": "Bolt",
  "Base de données": "Database",
  "Document": "Document",
  "Nom affiché": "Display name",
  "Lancement disponible seulement dans l'application Electron.": "Launching is only available in the Electron app.",
  "Lanceur : une icône aux couleurs du thème qui démarre l'application choisie (une nouvelle tuile à chaque clic)": "Launcher: a theme-colored icon that starts the chosen application (a new tile on each click)",
  "Lancer {name}\n{target}": "Launch {name}\n{target}",
  "Alias (vide : {name})": "Alias (empty: {name})",
  "Alias (vide : nom de l'application)": "Alias (empty: application name)",
  "Nom affiché sous l'icône ; s'il est vide, le nom de l'application est utilisé": "Name shown under the icon; if empty, the application name is used",
  "Aucune ville trouvée": "No city found",
  "Brouillard": "Fog",
  "Bruine": "Drizzle",
  "Changer d'unité": "Switch unit",
  "Choisir la ville et l'unité": "Choose city and unit",
  "Ciel dégagé": "Clear sky",
  "Couvert": "Overcast",
  "Météo": "Weather",
  "Météo : image, ville et température (°C / °F) d'après le MCP météo, une nouvelle tuile à chaque clic": "Weather: image, city and temperature (°C / °F) from the weather MCP, a new tile on each click",
  "Neige": "Snow",
  "Nuit claire": "Clear night",
  "Nuit nuageuse": "Cloudy night",
  "Orage": "Thunderstorm",
  "Pluie": "Rain",
  "Recherche…": "Searching…",
  "Unité": "Unit",
  "Ville (ex. Lyon, Montréal, Tokyo)": "City (e.g. Lyon, Montreal, Tokyo)",
  "conditions": "conditions",
  "humidité": "humidity",
  "mis à jour": "updated",
  "pluie {p} %": "rain {p} %",
  "précipitations": "precipitation",
  "prévisions": "forecast",
  "ressenti": "feels like",
  "source": "source",
  "température": "temperature",
  "vent": "wind",
  "ville": "city",
  "{city} : {cond}. Clic : détail et prévisions": "{city}: {cond}. Click: details and forecast",
  "Éclaircies": "Sunny spells",
  "100 % = un cœur ; le LLM peut en utiliser plusieurs": "100% = one core; the LLM can use several",
  "Afficher cet espace ({n} tuiles)": "Show this workspace ({n} tiles)",
  "Appels LLM": "LLM calls",
  "Arrêt puis relance en cours…": "Stopping then restarting…",
  "Arrête les processus orphelins du projet (autres Gateways, MCP sans parent)": "Stops the project's orphan processes (other Gateways, parentless MCP)",
  "Arrête puis relance la Gateway, les MCP et le LLM, supprime les orphelins, recharge la fenêtre": "Stops then restarts the Gateway, MCPs and LLM, removes orphans, reloads the window",
  "Aucun espace : enregistre la disposition actuelle ci-dessous": "No workspace: save the current layout below",
  "Charge": "Load",
  "Charge moyenne sur 1 min / nombre de cœurs": "1-min load average / number of cores",
  "Enregistre la disposition actuelle sous ce nom ; elle suit ensuite tes modifications": "Saves the current layout under this name; it then follows your changes",
  "Enregistrer la disposition actuelle": "Save the current layout",
  "Espaces de travail": "Workspaces",
  "Gateway": "Gateway",
  "Gateway CPU": "Gateway CPU",
  "Jira : nouveau ticket": "Jira: new ticket",
  "Machine très chargée": "Machine heavily loaded",
  "Mail urgent": "Urgent mail",
  "Nettoyer les orphelins": "Clean up orphans",
  "Nom (ex. Matin, Dev, Réunion)": "Name (e.g. Morning, Dev, Meeting)",
  "Notifications": "Notifications",
  "Notifications de bureau": "Desktop notifications",
  "Notifications de bureau, déclenchées par les tuiles ouvertes": "Desktop notifications, triggered by open tiles",
  "Processus MCP": "MCP processes",
  "Rendez-vous dans {n} min": "Meeting in {n} min",
  "Santé de l'application": "Application health",
  "Stop / Start": "Stop / Start",
  "Stop / Start disponible seulement dans l'application Electron.": "Stop / Start is only available in the Electron app.",
  "Supprimer cet espace (les tuiles affichées ne changent pas)": "Delete this workspace (displayed tiles stay unchanged)",
  "Threads LLM": "LLM threads",
  "Tout arrêter puis relancer (Gateway, MCP, LLM) ? Les calculs en cours seront perdus ; la fenêtre se recharge.": "Stop everything then restart (Gateway, MCP, LLM)? Running computations will be lost; the window reloads.",
  "Tout est en ordre": "All good",
  "en cours": "running",
  "erreur(s)": "error(s)",
  "moy.": "avg.",
  "non surveillée": "not monitored",
  "{n} processus orphelin(s) arrêté(s).": "{n} orphan process(es) stopped.",
  "{n} processus orphelin(s) détecté(s)": "{n} orphan process(es) detected",
  "État de la Gateway, charge, LLM, processus orphelins ; Stop / Start pour tout remettre d'aplomb": "Gateway state, load, LLM, orphan processes; Stop / Start to reset everything",
};

```

<!-- FILE: frontend/src/locales/en/g4.js sha256=d0808e4f199f74b8eaeb9272312c14c0ea3d279040f53f5a5380dd21b15c37fe -->
```javascript
export default {
  // Recherche globale et TOTP
  "Recherche": "Search", "Rechercher une tuile, un MCP, un skill, un secret…": "Search a tile, an MCP, a skill, a secret…", "Aucun résultat": "No result",
  "↑ ↓ pour choisir · Entrée pour ouvrir · Échap pour fermer": "↑ ↓ to choose · Enter to open · Esc to close",
  "Tuiles ouvertes": "Open tiles", "Ajouter une tuile": "Add a tile", "Pages web": "Web pages", "Skills": "Skills", "Coffre": "Vault",
  "Clé TOTP (code 2FA)": "TOTP key (2FA code)", "Clé TOTP invalide (Base32 ou adresse otpauth://)": "Invalid TOTP key (Base32 or otpauth:// address)", "Code TOTP": "TOTP code", "{n} s": "{n} s",
  // DataChart (tableau + graphiques d'une tuile MCP)
  "Revenir à la demande": "Back to the request", "Tableau et graphiques des données": "Table and charts of the data",
  "Aucune donnée tabulaire à représenter : lance d'abord une demande qui renvoie une liste.": "No tabular data to chart: first run a request that returns a list.",
  "Graphique": "Chart", "Barres": "Bars", "Camembert": "Pie", "Courbe": "Line", "Axe / catégorie": "Axis / category", "Valeur": "Value",
  "nombre de lignes": "row count", "Calcul": "Calculation", "somme": "sum", "moyenne": "average",
  "Opérateur (~ = contient)": "Operator (~ = contains)", "valeur": "value", "Retirer ce filtre": "Remove this filter", "+ Filtre": "+ Filter",
  "{n} / {total} lignes": "{n} / {total} rows", "Rien à afficher avec ces filtres.": "Nothing to show with these filters.", "Tableau": "Table", "Tickets par statut": "Tickets by status", "Répartition par priorité": "Split by priority", "Points par jour": "Points per day", "lignes": "rows", "{n} lignes (sur {total})": "{n} rows (of {total})", "JSON brut": "Raw JSON", "Copier": "Copy",
  // Sidebar
  "Menu latéral": "Side menu", "Replier le menu": "Collapse the menu", "Ouvrir le menu": "Open the menu", "Outils": "Tools", "Système": "System",
  "Activité LLM": "LLM activity", "Santé": "Health", "Agenda": "Calendar", "Mail": "Mail", "Terminal": "Terminal", "Météo": "Weather", "Lanceur": "Launcher", "Note": "Note",
  "Calculatrice": "Calculator", "Coffre": "Vault", "Générateur de skill": "Skill generator", "Aide": "Help",
  "Mail urgent": "Urgent mail", "Rendez-vous": "Appointment", "Ticket Jira": "Jira ticket",
  "Tableau et graphiques (disponibles après une réponse qui renvoie une liste)": "Table and charts (available after an answer that returns a list)",
  "clic en-tête = trier · = / ≠ sur une valeur = filtrer": "click header = sort · = / ≠ on a value = filter", "trier": "sort", "Ajouter un filtre sur cette colonne": "Add a filter on this column",
  "Garder seulement cette valeur (=)": "Keep only this value (=)", "Exclure cette valeur (≠)": "Exclude this value (≠)",
  "Menu des tuiles": "Tiles menu",
  "Didacticiel": "Tutorial",
  "Affichage": "Display",
  "Plein écran": "Full screen",
  "Afficher le menu de l'interface": "Show interface menu",
  "ON : le menu de l'interface (Fichier, Édition…) apparaît quand la souris touche le haut de l'écran. OFF : il n'est jamais affiché en plein écran. Choix mémorisé.": "ON: the interface menu (File, Edit…) appears when the mouse touches the top of the screen. OFF: it is never shown in full screen. Remembered.",
  "Plein écran : le menu du haut est caché, il apparaît quand la souris touche le haut de l'écran. Un nouveau clic revient à l'affichage normal. Le choix est mémorisé et appliqué à chaque démarrage (F11 fait la même chose).": "Full screen: the top menu is hidden and appears when the mouse touches the top of the screen. Click again to return to the normal display. The choice is remembered and applied at every start (F11 does the same).",
  "＋ Ajouter un MCP…": "＋ Add an MCP…",
  "Valider un MCP (dossier local, commande stdio ou IP:port) puis l'intégrer à la Gateway à chaud": "Validate an MCP (local folder, stdio command or IP:port) then integrate it into the Gateway on the fly",
  "Ajouter un MCP": "Add an MCP",
  "Supprimer le MCP « {name} » du projet ? Son dossier est effacé.": "Delete MCP “{name}” from the project? Its folder is erased.",
  "venv partagé": "shared venv",
  "venv propre": "own venv",
  "sans venv": "no venv",
  "distant (pas de venv)": "remote (no venv)",
  "Dossier local": "Local folder",
  "Commande stdio": "stdio command",
  "IP : port (URL)": "IP : port (URL)",
  "Le dossier est COPIÉ dans le projet (mcp-one4all/Add-on-Mcp-Rag/<nom>) : intégration définitive, incluse dans les sauvegardes. Lancé en stdio.": "The folder is COPIED into the project (mcp-one4all/Add-on-Mcp-Rag/<name>): permanent integration, included in backups. Run over stdio.",
  "Commande déjà installée (npx, uvx, binaire…) lancée en stdio : rien n'est copié, seule la commande est mémorisée.": "Already-installed command (npx, uvx, binary…) run over stdio: nothing is copied, only the command is remembered.",
  "Serveur MCP déjà à l'écoute sur une adresse IP:port (streamable-http ou SSE) : rien n'est copié, seule l'URL est mémorisée.": "MCP server already listening on an IP:port address (streamable-http or SSE): nothing is copied, only the URL is remembered.",
  "Nom (minuscules, chiffres, tiret)": "Name (lowercase, digits, hyphen)",
  "2 à 40 caractères : a-z, 0-9, tiret, souligné": "2 to 40 characters: a-z, 0-9, hyphen, underscore",
  "Chemin du dossier": "Folder path",
  "Fichier de démarrage (auto si vide)": "Start file (auto if empty)",
  "Arguments (optionnel)": "Arguments (optional)",
  "Environnement Python": "Python environment",
  "Venv partagé de l'agrégateur (fastmcp déjà présent)": "Aggregator's shared venv (fastmcp already there)",
  "Venv propre au MCP (créé dans son dossier)": "MCP's own venv (created in its folder)",
  "Aucun (Node, binaire) : lancé tel quel": "None (Node, binary): run as is",
  "Installer requirements.txt (propre : crée le venv ; partagé : pip dans le venv commun)": "Install requirements.txt (own: creates the venv; shared: pip into the common venv)",
  "Commande": "Command",
  "Arguments": "Arguments",
  "Protocole": "Protocol",
  "Auto (SSE si l'URL finit par /sse)": "Auto (SSE if the URL ends with /sse)",
  "Variables d'environnement (KEY=valeur, une par ligne)": "Environment variables (KEY=value, one per line)",
  "MCP valide : {n} outil(s) — {tools}": "Valid MCP: {n} tool(s) — {tools}",
  "MCP « {name} » intégré et actif ({n} outils). Il est dans le menu + (section MCP).": "MCP “{name}” integrated and active ({n} tools). It is in the + menu (MCP section).",
  "MCP « {name} » copié mais inactif : vérifie ses dépendances.": "MCP “{name}” copied but inactive: check its dependencies.",
  "Test en cours…": "Testing…",
  "1. Valider (lancer et lister les outils)": "1. Validate (start and list tools)",
  "Intégration…": "Integrating…",
  "2. Intégrer à la Gateway": "2. Integrate into the Gateway",
  "MCP intégrés ({n})": "Integrated MCPs ({n})",
  "Transport : stdio (processus lancé par l'agrégateur) ou HTTP/SSE (serveur à l'écoute IP:port). Venv : partagé, propre au MCP, ou aucun.": "Transport: stdio (process started by the aggregator) or HTTP/SSE (server listening on IP:port). Venv: shared, MCP's own, or none.",
  "ajouté": "added",
  "fourni": "built-in",
  "Supprimer du projet": "Delete from project",
  "Quitter le Dashboard (ferme l'application)": "Quit the Dashboard (closes the application)",
  "Quitter le Dashboard": "Quit the Dashboard",
  "GPU actif": "GPU on",
  "GPU absent": "GPU missing",
  "CPU seul": "CPU only",
  "GPU actif : le calcul du LLM local passe par la carte graphique (Vulkan).": "GPU on: the local LLM computes on the graphics card (Vulkan).",
  "GPU absent : l'accélération est demandée mais ce build de llama.cpp est CPU seul (recompiler avec Vulkan puis redémarrer).": "GPU missing: acceleration is requested but this llama.cpp build is CPU-only (rebuild with Vulkan, then restart).",
  "CPU seul : l'accélération GPU n'est pas activée, le LLM local calcule sur le processeur (plus lent). Active-la dans les réglages du moteur.": "CPU only: GPU acceleration is not enabled, the local LLM computes on the processor (slower). Enable it in the engine settings.",
  "Changer l'accélération à chaud ne demande PAS de redémarrage si ce build de llama.cpp gère le GPU ; sinon il faut le recompiler avec Vulkan puis redémarrer. (clic : réglages)": "Changing the acceleration on the fly does NOT need a restart if this llama.cpp build supports the GPU; otherwise rebuild it with Vulkan and restart. (click: settings)",
  "Modifiable : clic pour changer de moteur, de modèle ou activer le GPU": "Editable: click to change the engine, the model or enable the GPU",
  "MCP « {name} » intégré et validé ({n} outils). Il est dans le menu + (section MCP) ; la Gateway le prend en compte à chaud.": "MCP “{name}” integrated and validated ({n} tools). It is in the + menu (MCP section); the Gateway picks it up on the fly.",
  "Copie, dépendances puis test dans le dossier définitif : cela peut prendre jusqu'à une minute (ne ferme pas la tuile).": "Copy, dependencies, then test in the final folder: this can take up to a minute (do not close the tile).",
  "Remettre dans le menu + (section MCP)": "Put back in the + menu (MCP section)",
  "Alerte sonore": "Sound alert",
  "Alerte sonore activée": "Sound alert on",
  "Couper l'alerte sonore": "Stop the sound alert",
  "Alerte sonore en cas de problème": "Sound alert when a problem appears",
  "En boucle jusqu'à acquittement": "Loop until acknowledged",
  "Son": "Sound",
  "Sons embarqués": "Built-in sounds",
  "Mes sons": "My sounds",
  "Écouter": "Listen",
  "Supprimer ce son": "Delete this sound",
  "Ajouter un son…": "Add a sound…",
  "Carillon": "Chime",
  "Alarme": "Alarm",
  "Sonar": "Sonar",
  "Bip": "Beep",
  "Cloche": "Bell",
  "Les mots de passe et jetons des MCP sont gardés uniquement dans le coffre chiffré. Choisis un mot de passe maître (8 caractères minimum).": "MCP passwords and tokens are kept only in the encrypted vault. Choose a master password (8 characters minimum).",
  "Les MCP qui utilisent un mot de passe ou un jeton démarrent après le déverrouillage du coffre.": "MCPs that use a password or token start once the vault is unlocked.",
  "Plus tard": "Later",
  "Géré par le Dashboard : seul le mot de passe / la valeur est modifiable.": "Managed by the Dashboard: only the password / value can be edited.",
  "Géré par le Dashboard (MCP, mail, LLM)": "Managed by the Dashboard (MCP, mail, LLM)",
  // Thème dans le menu « + » > Affichage
  "Fond : nuancier et angle…": "Background: swatches and angle…", "Couleurs et sens du dégradé du fond": "Background colors and gradient direction",
  "Sauvegarde": "Backup", "Sauvegarder la configuration…": "Back up the configuration…", "Restaurer une sauvegarde…": "Restore a backup…",
  "Zip : tuiles, registre, thème, coffre chiffré, MCP ajoutés, skills générés": "Zip: tiles, registry, theme, encrypted vault, added MCPs, generated skills", "L'état actuel est d'abord archivé": "The current state is archived first",
  "Moteur LLM…": "LLM engine…", "Moteur, modèle local, accélération GPU, threads, actualisation": "Engine, local model, GPU acceleration, threads, refresh",
  "Windows : le LLM local tourne sur le processeur (pas d'accélération GPU Vulkan).": "Windows: the local LLM runs on the CPU (no Vulkan GPU acceleration).",
  "Modifiable : clic pour changer de moteur ou de modèle": "Editable: click to change engine or model",
  // Horloge
  "Horloge": "Clock", "Cadran / numérique": "Dial / digital", "Choisir la ville et l'affichage": "Choose the city and display", "heure locale": "local time",
  "Numérique": "Digital", "Cadran": "Dial", "Format": "Format", "24 h": "24 h", "12 h (AM/PM)": "12 h (AM/PM)",
  "Horloge : l'heure d'une ville au choix, en numérique ou sur cadran (une nouvelle tuile à chaque clic)": "Clock: the time in a city of your choice, digital or on a dial (a new tile on each click)",
  "Thème": "Theme", "Menthe": "Mint", "Braise": "Ember",
  "Ondulation d'arrière-plan (style PS3)": "Background waves (PS3 style)", "Indisponible en mode économique": "Unavailable in eco mode",
  "Fusion des menus": "Merged menus", "Fusion des menus (menu « + » en sections qui s'ouvrent)": "Merged menus (the + menu as sections that open)",
  "Aligner les fenêtres de cet écran ({n} écran(s) : un petit écran chacun)": "Align the windows of this screen ({n} screen(s): one small screen each)",
  "Bases de connaissances": "Knowledge bases", "Base de connaissances": "Knowledge base", "(aucune base)": "(no base)",
  "Supprimer la base « {base} » et tous ses documents ?": "Delete the base “{base}” and all its documents?",
  "Indexation {i}/{n} : {name}…": "Indexing {i}/{n}: {name}…", "{name} : trop lourd (25 Mo maximum)": "{name}: too large (25 MB max)",
  "Supprimer cette base": "Delete this base", "Nouvelle base…": "New base…",
  "Texte, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images (OCR)": "Text, PDF, Word/Excel/PowerPoint/LibreOffice, HTML, images (OCR)",
  "Indexation en cours…": "Indexing…", "Déposer des documents ici ou cliquer pour choisir": "Drop documents here or click to choose",
  "PDF : installer pypdf (ou pdftotext). ": "PDF: install pypdf (or pdftotext). ", "Images : installer tesseract pour lire leur texte.": "Images: install tesseract to read their text.",
  "Rechercher (BM25)…": "Search (BM25)…", "Chercher": "Search", "Ouvrir le passage": "Open the passage", "Aucun résultat.": "No result.",
  "Ouvrir le texte indexé": "Open the indexed text", "{n} passage(s)": "{n} passage(s)", "Retirer ce document": "Remove this document", "Documents": "Documents",
  "Aucun document : dépose-en pour constituer la base.": "No document: drop some to build the base.",
  "PDF sans texte extractible (scanné ?)": "PDF without extractable text (scanned?)", "aucun texte reconnu dans l'image": "no text recognised in the image",
  "OCR indisponible : installer tesseract pour lire le texte des images": "OCR unavailable: install tesseract to read the text of images",
  "Documents (PDF, texte, Office, images) indexés en BM25 et conservés sur disque ; recherche et sauvegarde incluses": "Documents (PDF, text, Office, images) indexed with BM25 and kept on disk; search and backup included",
  "Mode sommeil des autres écrans": "Sleep mode for other screens",
  "ON : quand la fenêtre est masquée (réduite, autre écran ou bureau), les tuiles suspendent leurs actualisations et les animations. OFF : comportement d'avant.": "ON: when the window is hidden (minimised, other screen or desktop), tiles pause their refreshes and animations. OFF: previous behaviour.",
  "Mode économique (moins de CPU / GPU)": "Eco mode (less CPU / GPU)", "Transparence des tuiles": "Tile transparency", "Seuil de transparence": "Transparency level",
  "Réglages de tous les sons": "Settings for all sounds", "Couper tous les sons": "Mute all sounds", "Volume": "Volume",
  "Ne pas déranger de": "Do not disturb from", "à": "to",
  "Déclencheurs de ce MCP": "Triggers for this MCP", "Le MCP devient inactif": "The MCP goes down", "Mot dans le résultat": "Word in the result",
  "ex. urgent": "e.g. urgent", "Au moins N lignes (0 = non)": "At least N rows (0 = off)",
  "Le MCP « {mcp} » ne démarre pas : le coffre n'est pas déverrouillé.": "The MCP “{mcp}” does not start: the vault is not unlocked.",
  "Des MCP ne démarrent pas : le coffre n'est pas déverrouillé.": "Some MCPs do not start: the vault is not unlocked.",
  "Déverrouiller le coffre": "Unlock the vault",
  "Demander le coffre au démarrage (MCP avec mot de passe)": "Ask for the vault at startup (MCPs with a password)",
  "Désactivé : le coffre n'est demandé que depuis la tuile d'un MCP qui en a besoin, ou depuis la tuile Coffre.": "Off: the vault is only requested from the tile of an MCP that needs it, or from the Vault tile.",
  "ACTIF": "ACTIVE", "Arrêter l'accélération GPU": "Stop GPU acceleration",
  "Le llama.cpp installé est un build CPU seul : redémarrer ne suffit pas. Il faut le recompiler avec Vulkan (./install.sh --vulkan, paquets libvulkan-dev et glslc requis), puis redémarrer l'application. La pastille passe au vert quand le GPU est actif.": "The installed llama.cpp is a CPU-only build: restarting is not enough. Rebuild it with Vulkan (./install.sh --vulkan, libvulkan-dev and glslc packages required), then restart the app. The dot turns green when the GPU is active.",
  "Le build actuel est CPU seul : recompilation Vulkan nécessaire, voir ci-dessous.": "The current build is CPU-only: a Vulkan rebuild is required, see below.",
  "charge": "load", "Mo de mémoire": "MB of memory", "Charge du GPU": "GPU load",
  "Charge non mesurable sur ce GPU (nvidia-smi ou AMD requis).": "Load cannot be measured on this GPU (nvidia-smi or AMD required).",
  "Écrans": "Screens", "Afficher l'écran {n} (F{n})": "Show screen {n} (F{n})", "Supprimer l'écran {n}": "Delete screen {n}", "Ajouter un écran (4 au maximum)": "Add a screen (4 at most)",
  "Supprimer l'écran {n} et ses {c} tuiles ?": "Delete screen {n} and its {c} tiles?",
  // Didacticiel de démarrage
  "Didacticiel": "Tutorial", "Mode fenêtre": "Window mode", "Le menu « + »": "The “+” menu", "Passer en plein écran": "Switch to full screen",
  "Plein écran sans la barre du haut": "Full screen without the top bar", "Une première tuile pour commencer": "A first tile to get started",
  "Au premier lancement, le Dashboard s'ouvre en fenêtre : la barre de menus (Fichier, Affichage, Thème, Aide…) reste visible tout en haut. Vous pouvez déplacer et redimensionner les tuiles librement.": "On first launch the Dashboard opens in a window: the menu bar (File, View, Theme, Help…) stays visible at the top. You can move and resize tiles freely.",
  "Toutes les fonctions passent par la pastille « + » à droite : tuiles, MCP, pages web, skills, écrans et réglages. Un clic la déploie, le survol affiche les libellés.": "Everything goes through the “+” bubble on the right: tiles, MCPs, web pages, skills, screens and settings. Click to expand it, hover to show the labels.",
  "Dans le menu « + », section Affichage, cliquez sur « Plein écran ». La fenêtre occupe tout l'écran et les tuiles s'étirent. F11 fait la même chose.": "In the “+” menu, Display section, click “Full screen”. The window fills the screen and tiles stretch. F11 does the same.",
  "En plein écran, la barre du haut disparaît. Elle réapparaît quand la souris touche le haut de l'écran et se cache à nouveau quand elle le quitte. Le commutateur « Afficher le menu de l'interface » la supprime complètement.": "In full screen the top bar disappears. It comes back when the mouse touches the top of the screen and hides again when it leaves. The “Show the interface menu” switch removes it completely.",
  "Une tuile Note avec quelques conseils va être ajoutée. Les écrans F1 à F4, le thème par écran et la sauvegarde se règlent dans le menu « + ». Ce didacticiel se relance depuis Réglages > Mode démo.": "A Note tile with a few tips will be added. Screens F1 to F4, per-screen theme and backup are set in the “+” menu. Relaunch this tutorial from Settings > Demo mode.",
  "Fichier": "File", "Édition": "Edit", "Ne plus afficher au démarrage": "Don't show at startup",
  "Passer": "Skip", "Précédent": "Previous", "Suivant": "Next", "Terminer": "Finish", "Mode démo (didacticiel au démarrage)": "Demo mode (tutorial at startup)",
  "Coché : le didacticiel s'affiche à chaque démarrage et se lance tout de suite. Décoché : il n'apparaît plus.": "Checked: the tutorial shows at every startup and starts now. Unchecked: it no longer appears.",
  "Bienvenue": "Welcome",
  "Bienvenue dans le Dashboard !\n\n• Déplacez une tuile par son en-tête, redimensionnez-la par le coin en bas à droite.\n• Menu « + » : ajouter tuiles, MCP, pages web, skills.\n• F1 à F4 : changer d'écran, chacun a ses tuiles et son thème.\n• Plein écran : « + » > Affichage (ou F11).\n• Aide > Didacticiel pour tout le détail.\n\nSupprimez cette note quand vous voulez (×).": "Welcome to the Dashboard!\n\n• Move a tile by its header, resize it with the bottom-right corner.\n• “+” menu: add tiles, MCPs, web pages, skills.\n• F1 to F4: switch screen, each has its own tiles and theme.\n• Full screen: “+” > Display (or F11).\n• Help > Tutorial for all the details.\n\nDelete this note whenever you like (×).",
  "Une tuile simple suffit pour commencer : ici une note avec quelques conseils (déplacer, redimensionner, F1 à F4). Ce didacticiel est un écran virtuel : rien n'est enregistré. Relancez-le depuis le menu « + » > Thème > Mode démo.": "A simple tile is enough to get started: here a note with a few tips (move, resize, F1 to F4). This tutorial runs on a virtual screen: nothing is saved. Relaunch it from the “+” menu > Theme > Demo mode.",
  "Déplacez une tuile par son en-tête, redimensionnez-la par son coin. F1 à F4 : changer d'écran. Menu « + » : tout ajouter.": "Move a tile by its header, resize it by its corner. F1 to F4: switch screen. “+” menu: add anything.",
  "Page web": "Web page",
  "Toutes les fonctions passent par la pastille « + » à droite : un clic la déploie, le survol affiche les libellés. Les menus de ce didacticiel sont factices.": "Everything goes through the “+” bubble on the right: click to expand it, hover to show the labels. The menus in this tutorial are mock-ups.",
  "Écrans, MCP, pages web et skills": "Screens, MCPs, web pages and skills",
  "Écrans : jusqu'à 4 (F1 à F4), chacun avec ses tuiles et son thème. MCP : outils de vos applications (mail, Jira, GitLab…) ajoutés en un clic. Pages web : un site dans une tuile. Skills : des tâches prêtes à l'emploi, exécutées par l'IA locale.": "Screens: up to 4 (F1 to F4), each with its own tiles and theme. MCPs: tools for your applications (mail, Jira, GitLab…) added in one click. Web pages: a site in a tile. Skills: ready-made tasks run by the local AI.",
  "L'aide est dans le menu « + »": "Help is in the “+” menu",
  "En bas du menu, la section Aide ouvre le didacticiel complet avec captures et explications de chaque fonction. Elle est aussi dans la barre du haut (Aide).": "At the bottom of the menu, the Help section opens the full tutorial with screenshots and an explanation of every feature. It is also in the top bar (Help).",
  "À vous de découvrir !": "Over to you to explore!",
  "Voici une première tuile Note pour commencer. Ce didacticiel est un écran virtuel : rien n'est enregistré. Relancez-le depuis le menu « + » > Thème > Mode démo.": "Here is a first Note tile to get you started. This tutorial runs on a virtual screen: nothing is saved. Relaunch it from the “+” menu > Theme > Demo mode.",
  "Déplacez une tuile par son en-tête, redimensionnez-la par le coin en bas à droite.\n\n• Palette : couleurs de la tuile\n• ⤢ : agrandir sur tout l'écran\n• Double-clic sur le titre : renommer\n• × : fermer\n\nF1 à F4 : changer d'écran. Menu « + » : tout ajouter.": "Move a tile by its header, resize it with the bottom-right corner.\n\n• Palette: tile colours\n• ⤢: enlarge to the whole screen\n• Double-click the title: rename\n• ×: close\n\nF1 to F4: switch screen. “+” menu: add anything.",
  "Toutes les fonctions passent par la pastille « + » à droite : un clic la déploie. Les menus et tuiles de ce didacticiel sont de vrais composants sur un écran virtuel : essayez de les déplacer, rien n'est enregistré.": "Everything goes through the “+” bubble on the right: click to expand it. The menus and tiles in this tutorial are the real components on a virtual screen: try moving them, nothing is saved.",
  "Dans le menu « + », section Réglages > Affichage, cliquez sur « Plein écran ». La fenêtre occupe tout l'écran et les tuiles s'étirent. F11 fait la même chose.": "In the “+” menu, Settings > Display, click “Full screen”. The window fills the screen and tiles stretch. F11 does the same.",
  "Les tuiles et leurs options": "Tiles and their options",
  "Déplacez une tuile par son en-tête. Palette : couleurs du texte et du fond. ⤢ : agrandir sur tout le dashboard. Coin en bas à droite : redimensionner. Double-clic sur le titre : renommer. × : fermer.": "Move a tile by its header. Palette: text and background colours. ⤢: enlarge over the whole dashboard. Bottom-right corner: resize. Double-click the title: rename. ×: close.",
  "Dans le menu « + », la section Aide ouvre le didacticiel complet avec captures et explications de chaque fonction. Elle est aussi dans la barre du haut (Aide).": "In the “+” menu, the Help section opens the full tutorial with screenshots and an explanation of every feature. It is also in the top bar (Help).",
  "Ce didacticiel est un écran virtuel : rien n'est enregistré. Relancez-le depuis le menu « + » > Réglages > Mode démo.": "This tutorial runs on a virtual screen: nothing is saved. Relaunch it from the “+” menu > Settings > Demo mode.",
}

```

<!-- FILE: frontend/src/locales/en/index.js sha256=b76fe5d3905681ea3d10d7dab69af7c2eecd7dd2173252d68c216c9b71ed44ee -->
```javascript
// Dictionnaire français -> anglais. La clé est le texte français tel qu'écrit dans le code (t("Fermer")).
// Un fichier par groupe de composants : plusieurs personnes peuvent y travailler sans conflit.
import core from "./core.js";
import info from "./info.js";
import g1 from "./g1.js";
import g2 from "./g2.js";
import g3 from "./g3.js";
import g4 from "./g4.js";

export default { ...core, ...info, ...g1, ...g2, ...g3, ...g4 };

```

<!-- FILE: frontend/src/locales/en/info.js sha256=b5b700daaab6bad7196a71bc23c28c08c11bae8b3ada94cbe2951d853e232c42 -->
```javascript
// Panneau « Informations et didacticiel » (les chapitres sont bilingues dans infoContent.js).
export default {
  "Informations et didacticiel": "Information and tutorial",
  "Langue": "Language",
  "Auto": "Auto",
  "Sommaire": "Contents",
  "Chapitre {n} sur {total}": "Chapter {n} of {total}",
  "Précédent": "Previous",
  "Suivant": "Next",
  "Cliquer sur une capture pour l'agrandir": "Click a screenshot to enlarge it",
  "Technologie utilisée": "Technology used",
};

```

<!-- FILE: frontend/src/main.jsx sha256=6d939318efb0882a58c97520a4d493faca91389a4317d3f73405ed68bab0609c -->
```jsx
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { I18nProvider } from "./i18n.jsx";
import "@fontsource-variable/inter"; // police Inter embarquée (hors ligne)
import "./style.css";
import "./theme-zenith.css";
import "./theme-lightning.css";
import "./theme-mint.css";
import "./theme-ember.css";

createRoot(document.getElementById("root")).render(<I18nProvider><App /></I18nProvider>);

```

<!-- FILE: frontend/src/notify.js sha256=48b45cfddbb93344c303c0befae50fd2ddb7c385498198520b50f0cc2902f209 -->
```javascript
import { useEffect, useState } from "react";

// Notifications de bureau : mail urgent, rendez-vous imminent, nouveau ticket Jira. Déclenchées par les tuiles ouvertes
// (qui connaissent déjà les données : aucun appel supplémentaire). Réglages dans le menu + (localStorage), dédoublonnage
// persistant (une notification n'est jamais répétée, même après un redémarrage).
const PREFS = "dashboard-notify", SEEN = "dashboard-notified", BASE = "dashboard-seen-";
const DEFAULTS = { on: true, mail: true, rdv: true, ticket: true };

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const getNotifyPrefs = () => ({ ...DEFAULTS, ...read(PREFS, {}) });
export function setNotifyPrefs(p) {
  localStorage.setItem(PREFS, JSON.stringify({ ...getNotifyPrefs(), ...p }));
  window.dispatchEvent(new Event("notify-prefs"));
}
export function useNotifyPrefs() {
  const [p, setP] = useState(getNotifyPrefs);
  useEffect(() => { const f = () => setP(getNotifyPrefs()); window.addEventListener("notify-prefs", f); return () => window.removeEventListener("notify-prefs", f); }, []);
  return p;
}

// cat : "mail" | "rdv" | "ticket". key : identifiant stable de l'événement (dédoublonnage).
export function notify(cat, key, title, body = "") {
  const p = getNotifyPrefs();
  if (!p.on || !p[cat]) return false;
  const id = `${cat}:${key}`;
  const seen = read(SEEN, []);
  if (seen.includes(id)) return false;
  localStorage.setItem(SEEN, JSON.stringify([...seen, id].slice(-300)));
  if (window.dashboard?.notify) window.dashboard.notify(title, body);
  else if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body }); // navigateur de dev
  return true;
}

// Éléments apparus depuis la dernière fois pour `source` (liste d'identifiants). 1re fois : on mémorise sans rien signaler.
export function newSince(source, ids) {
  const k = BASE + source;
  const old = read(k, null);
  localStorage.setItem(k, JSON.stringify(ids.slice(-500)));
  if (old === null) return [];
  const had = new Set(old);
  return ids.filter((i) => !had.has(i));
}

```

<!-- FILE: frontend/src/refreshDefault.js sha256=056685db07f4ff596265d27a71a1b32b5fbce22d7aec6b7a5e472092bf476574 -->
```javascript
import { useEffect, useState } from "react";

// Délai (minutes) d'actualisation automatique des tuiles qui n'ont pas de réglage propre (0 = manuel).
// Réglé dans le panneau « Moteur LLM », enregistré côté Gateway (data/llm.json) ; ici une copie en mémoire.
let value = 30;
export const getRefreshDefault = () => value;
export function setRefreshDefault(v) {
  const n = Number.isFinite(Number(v)) ? Number(v) : 30;
  if (n === value) return;
  value = n;
  window.dispatchEvent(new Event("refresh-default-changed"));
}
export function useRefreshDefault() {
  const [v, setV] = useState(value);
  useEffect(() => {
    const f = () => setV(value);
    window.addEventListener("refresh-default-changed", f);
    f();
    return () => window.removeEventListener("refresh-default-changed", f);
  }, []);
  return v;
}

```

<!-- FILE: frontend/src/refreshPulse.js sha256=f62da352005a8d122419575fd9bd910c49c912cadf5c6cecd194310680d4f315 -->
```javascript
import { createContext, useContext } from "react";

// Chaque tuile fournit une fonction « pulse » : une tuile qui vient de se rafraîchir l'appelle (le thème Braise joue alors un lever de soleil).
export const RefreshPulse = createContext(() => {});
export const useRefreshPulse = () => useContext(RefreshPulse);

```

<!-- FILE: frontend/src/sleep.js sha256=e1b1b872c3c424ed221753fd5763ea9ec1e5b48307be3755c0479c6f70bf96a0 -->
```javascript
// Mode sommeil des autres écrans : quand la fenêtre est masquée (réduite, autre bureau/écran), les tuiles
// suspendent leurs minuteries et les animations CSS sont gelées. Réglage localStorage `dashboard-sleep`
// (défaut ON ; OFF = comportement d'avant).
const KEY = "dashboard-sleep";

export function sleepEnabled() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setSleepEnabled(on) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* sans stockage */ }
  applySleep();
  window.dispatchEvent(new Event("sleep-changed"));
}

// Vrai si les tâches de fond doivent être suspendues.
export const asleep = () => sleepEnabled() && document.hidden;

// Exécute `fn` tout de suite, ou au réveil si la fenêtre dort ; renvoie une fonction d'annulation.
export function whenAwake(fn) {
  if (!asleep()) { fn(); return () => {}; }
  const h = () => { if (!asleep()) { document.removeEventListener("visibilitychange", h); window.removeEventListener("sleep-changed", h); fn(); } };
  document.addEventListener("visibilitychange", h);
  window.addEventListener("sleep-changed", h);
  return () => { document.removeEventListener("visibilitychange", h); window.removeEventListener("sleep-changed", h); };
}

export function applySleep() {
  document.documentElement.dataset.sleep = asleep() ? "on" : "off";
}

export function initSleep() {
  applySleep();
  document.addEventListener("visibilitychange", applySleep);
}

```

<!-- FILE: frontend/src/sound.js sha256=5d1f777bd8bacaf0c83fb65f35fe2c158f64034e17e27889081f21dbfc0b5f55 -->
```javascript
import { soundsApi } from "./api.js";

// Alerte sonore d'une tuile : sons embarqués (synthétisés, aucun fichier) ou ajoutés par l'utilisateur (gateway/data/sounds/).
// Réglage par tuile : tile.alert = { on, loop, sound } ; sound = clé d'un son embarqué ou "file:<nom>".
export const BUILTIN = {
  chime: { label: "Carillon", notes: [[880, 0], [1320, 0.18]], dur: 0.5, type: "sine" },
  alarm: { label: "Alarme", notes: [[740, 0], [988, 0.2], [740, 0.4], [988, 0.6]], dur: 0.25, type: "square" },
  sonar: { label: "Sonar", notes: [[660, 0]], dur: 0.9, type: "sine" },
  beep: { label: "Bip", notes: [[1000, 0], [1000, 0.25]], dur: 0.12, type: "square" },
  bell: { label: "Cloche", notes: [[523, 0], [784, 0.02], [1046, 0.04]], dur: 1.2, type: "triangle" },
};
export const DEFAULT_ALERT = { on: false, loop: false, sound: "chime" };
const CYCLE = 1.6; // secondes entre deux répétitions en boucle

// Réglages globaux (tous les sons) : { muted, volume 0..1, dnd, from, to } ; mémorisés en localStorage.
const PREFS_KEY = "dashboard-sound";
const DEFAULT_PREFS = { muted: false, volume: 1, dnd: false, from: "22:00", to: "07:00" };
export function getSoundPrefs() {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") }; } catch { return { ...DEFAULT_PREFS }; }
}
export const setSoundPrefs = (patch) => localStorage.setItem(PREFS_KEY, JSON.stringify({ ...getSoundPrefs(), ...patch }));
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
// Silence demandé : interrupteur général ou plage « ne pas déranger » (peut passer minuit).
export function isSilenced(now = new Date()) {
  const p = getSoundPrefs();
  if (p.muted) return true;
  if (!p.dnd) return false;
  const n = now.getHours() * 60 + now.getMinutes(), a = toMin(p.from), b = toMin(p.to);
  return a <= b ? n >= a && n < b : n >= a || n < b;
}

let ctx = null;
const active = new Map(); // tileId -> { stop }
const cache = new Map(); // nom de fichier -> URL d'objet

const audioCtx = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());

function playBuiltin(key) {
  const def = BUILTIN[key] || BUILTIN.chime, ac = audioCtx(), t0 = ac.currentTime + 0.02;
  if (ac.state === "suspended") ac.resume();
  for (const [f, at] of def.notes) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = def.type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * getSoundPrefs().volume), t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + def.dur);
    o.connect(g).connect(ac.destination);
    o.start(t0 + at); o.stop(t0 + at + def.dur + 0.05);
  }
}

async function fileUrl(name) {
  if (!cache.has(name)) {
    const r = await soundsApi.get(name);
    const bin = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
    cache.set(name, URL.createObjectURL(new Blob([bin], { type: r.mime })));
  }
  return cache.get(name);
}

// Joue une fois (aperçu). Renvoie une fonction d'arrêt pour les sons-fichiers.
export async function playOnce(sound) {
  if (sound?.startsWith("file:")) {
    const a = new Audio(await fileUrl(sound.slice(5)));
    a.volume = Math.min(1, Math.max(0, getSoundPrefs().volume));
    await a.play();
    return () => a.pause();
  }
  playBuiltin(sound);
  return () => {};
}

export const isAlerting = (tileId) => active.has(tileId);

// Problème détecté sur la tuile : joue le son choisi, en boucle jusqu'à acquittement si demandé.
export function raiseAlert(tileId, alert) {
  if (!alert?.on || active.has(tileId) || isSilenced()) return;
  let stopOne = () => {}, timer = null, dead = false;
  const cycle = async () => {
    try { stopOne = await playOnce(alert.sound); } catch { /* lecture refusée : on abandonne en silence */ }
    if (alert.loop && !dead && !isSilenced()) timer = setTimeout(cycle, CYCLE * 1000);
    else stop();
  };
  const stop = () => { dead = true; clearTimeout(timer); stopOne(); active.delete(tileId); window.dispatchEvent(new CustomEvent("alert-state", { detail: tileId })); };
  active.set(tileId, { stop });
  window.dispatchEvent(new CustomEvent("alert-state", { detail: tileId }));
  cycle();
}

export function ackAlert(tileId) { active.get(tileId)?.stop(); }

export const fileToBase64 = (file) => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onload = () => res(String(fr.result).split(",")[1] || "");
  fr.onerror = () => rej(fr.error);
  fr.readAsDataURL(file);
});
export const forgetSound = (name) => { const u = cache.get(name); if (u) URL.revokeObjectURL(u); cache.delete(name); };

```

<!-- FILE: frontend/src/totp.js sha256=f0a6a3088af742cc320d5eb8d40085a8715b9f18151e75dd785b1b14cb3d4dea -->
```javascript
// Codes à usage unique TOTP (RFC 6238 : HMAC-SHA1, 6 chiffres, pas de 30 s), calculés dans l'interface avec WebCrypto.
// La clé n'est jamais envoyée ailleurs qu'au coffre. Accepte une clé Base32 (espaces permis) ou une adresse otpauth://.

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

// Extrait les paramètres d'une clé ou d'une adresse otpauth://totp/...?secret=…&digits=…&period=…
export function parseTotp(input) {
  let secret = String(input || "").trim(), digits = 6, period = 30;
  if (/^otpauth:\/\//i.test(secret)) {
    try {
      const q = new URL(secret).searchParams;
      secret = q.get("secret") || "";
      digits = [6, 7, 8].includes(Number(q.get("digits"))) ? Number(q.get("digits")) : 6;
      period = Number(q.get("period")) > 0 ? Number(q.get("period")) : 30;
    } catch { return null; }
  }
  secret = secret.replace(/[\s-]/g, "").replace(/=+$/, "").toUpperCase();
  return secret && [...secret].every((c) => B32.includes(c)) ? { secret, digits, period } : null;
}

function base32Bytes(s) {
  let bits = 0, value = 0;
  const out = [];
  for (const c of s) {
    value = (value << 5) | B32.indexOf(c); bits += 5;
    if (bits >= 8) { out.push((value >>> (bits - 8)) & 255); bits -= 8; }
  }
  return new Uint8Array(out);
}

// Renvoie { code, left } : le code actuel et le nombre de secondes avant son changement, ou null si la clé est invalide.
export async function totpNow(input, now = Date.now()) {
  const p = parseTotp(input);
  if (!p) return null;
  const counter = Math.floor(now / 1000 / p.period);
  const msg = new Uint8Array(8);
  new DataView(msg.buffer).setUint32(4, counter);
  const key = await crypto.subtle.importKey("raw", base32Bytes(p.secret), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const h = new Uint8Array(await crypto.subtle.sign("HMAC", key, msg));
  const o = h[h.length - 1] & 15;
  const bin = ((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3];
  const code = String(bin % 10 ** p.digits).padStart(p.digits, "0");
  return { code, left: p.period - (Math.floor(now / 1000) % p.period) };
}

```

<!-- FILE: frontend/src/useLlm.js sha256=8ee58a7194d7c9ed346baa50aed25dd3da7731a7c68354d80a119d2f88916e5b -->
```javascript
import { useEffect, useState } from "react";
import { llmApi } from "./api.js";

// Moteur LLM actif { active, fallback } : `active` = « openai · modèle · url » ou « LLM local embarqué… » (null tant que non chargé) ;
// `fallback` = raison si le LLM distant n'a pas répondu et que le LLM local de secours a pris le relais.
// `down` = raison si le LLM distant est en échec sans secours ; `unreachable` = la Gateway ne répond pas.
// Se met à jour dès que le moteur change (événement « llm-changed » émis après chaque enregistrement).
export default function useLlm() {
  const [state, setState] = useState({ active: null, fallback: null, down: null, gpu: null, unreachable: false });
  useEffect(() => {
    let off = false;
    const load = () => llmApi.get().then((c) => !off && setState({ active: c.active, fallback: c.fallback, down: c.down, gpu: c.local?.gpu || null, unreachable: false })).catch(() => !off && setState((s) => ({ ...s, active: s.active ?? "", unreachable: true })));
    load();
    window.addEventListener("llm-changed", load);
    return () => { off = true; window.removeEventListener("llm-changed", load); };
  }, []);
  return state;
}

```

<!-- FILE: frontend/src/weatherIcons.jsx sha256=6bc261c65de6c6befd9bfbb8e1d3bbe35ba409c5883ec537ab35024ef3fd590f -->
```jsx
// Images météo livrées avec le Dashboard (SVG 64×64, couleurs propres : soleil, lune, nuage, pluie, neige, éclair).
// Le nuage s'adapte au thème (variable CSS --wx-cloud). `kind` = clé d'icône renvoyée par le MCP météo.
export const WEATHER_LABELS = {
  "clear-day": "Ciel dégagé", "clear-night": "Nuit claire", "partly-day": "Éclaircies", "partly-night": "Nuit nuageuse", cloudy: "Couvert",
  fog: "Brouillard", drizzle: "Bruine", rain: "Pluie", snow: "Neige", thunder: "Orage",
};

const Sun = ({ cx = 32, cy = 32, r = 11, rays = true }) => (
  <g>
    {rays && <g className="wx-rays">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <line key={a} x1={cx} y1={cy - r - 5} x2={cx} y2={cy - r - 10} stroke="#ffb703" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} ${cx} ${cy})`} />
    ))}</g>}
    <circle className="wx-core" cx={cx} cy={cy} r={r} fill="#ffc933" stroke="#ffb703" strokeWidth="2" />
  </g>
);
const Moon = ({ x = 0, y = 0, s = 1 }) => (
  <path className="wx-moon" transform={`translate(${x} ${y}) scale(${s})`} d="M40 12a20 20 0 1 0 12 34A16 16 0 0 1 40 12z" fill="#dfe6f5" stroke="#b8c4e0" strokeWidth="2" strokeLinejoin="round" />
);
const Cloud = ({ x = 0, y = 0, s = 1 }) => (
  <g className="wx-cloudg"> {/* le <g> porte l'animation (le transform du <path> reste libre) */}
    <path transform={`translate(${x} ${y}) scale(${s})`} className="wx-cloud" strokeWidth="2.2" strokeLinejoin="round"
      d="M18 46a10 10 0 0 1-1.2-19.9A14 14 0 0 1 44 22.5 11.5 11.5 0 0 1 46 46z" />
  </g>
);
const Drops = ({ n = 3, color = "#4aa3df" }) => (
  <g stroke={color} strokeWidth="3.2" strokeLinecap="round">
    {Array.from({ length: n }, (_, i) => <line key={i} className="wx-drop" style={{ animationDelay: `${i * 0.28}s` }} x1={21 + i * 10} y1="50" x2={18 + i * 10} y2="58" />)}
  </g>
);
const Flakes = () => (
  <g fill="#bfe4ff" stroke="#8fc9f0" strokeWidth="1">
    {[22, 32, 42].map((x, i) => <circle key={x} className="wx-flake" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={54 + (i % 2) * 3} r="2.8" />)}
  </g>
);

export function WeatherIcon({ kind, size = 64 }) {
  let body;
  switch (kind) {
    case "clear-day": body = <Sun />; break;
    case "clear-night": body = <Moon />; break;
    case "partly-day": body = <><Sun cx={21} cy={21} r={8} /><Cloud x={8} y={9} s={0.85} /></>; break;
    case "partly-night": body = <><Moon x={-8} y={-6} s={0.7} /><Cloud x={8} y={9} s={0.85} /></>; break;
    case "fog": body = <><Cloud y={-6} /><g stroke="#9fb0c3" strokeWidth="3" strokeLinecap="round"><line className="wx-fog1" x1="14" y1="50" x2="50" y2="50" /><line className="wx-fog2" x1="20" y1="57" x2="46" y2="57" /></g></>; break;
    case "drizzle": body = <><Cloud y={-4} /><Drops n={2} /></>; break;
    case "rain": body = <><Cloud y={-4} /><Drops n={3} /></>; break;
    case "snow": body = <><Cloud y={-4} /><Flakes /></>; break;
    case "thunder": body = <><Cloud y={-4} /><polygon className="wx-bolt" points="34,44 26,56 32,56 29,64 41,50 34,50 38,44" fill="#ffd23f" stroke="#e8a900" strokeWidth="1.5" strokeLinejoin="round" /></>; break;
    default: body = <Cloud />; // cloudy
  }
  return <svg className="wx-svg" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">{body}</svg>;
}

```
