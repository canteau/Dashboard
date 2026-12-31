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

<!-- FILE: frontend/src/App.jsx sha256=ce6412820ed624f72faa22031c6bd84ee04c02362f86a2fbaaa763ca71abfce2 -->
```jsx
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import Tile from "./Tile.jsx";
import { initSleep, sleepEnabled, setSleepEnabled } from "./sleep.js";
import { themeColors, colorize } from "./colors.js";
import Sidebar from "./Sidebar.jsx";
import DebugPanel from "./DebugPanel.jsx";
import WaveBackground from "./WaveBackground.jsx";
const LlmPanel = lazy(() => import("./LlmPanel.jsx"));
const DemoTour = lazy(() => import("./DemoTour.jsx")); // didacticiel de démarrage
const InfoPanel = lazy(() => import("./InfoPanel.jsx")); // tutoriel + captures : chargés à l'ouverture
import { useI18n, useT } from "./i18n.jsx";
import { alignTiles } from "./align.js";
import UnlockGate from "./UnlockGate.jsx";
import SearchPalette from "./SearchPalette.jsx";
import NetworkPanel from "./NetworkPanel.jsx";
import BackgroundPanel, { DEFAULT_BG, gradient } from "./BackgroundPanel.jsx";
import { getLayout, saveLayout, getRegistry, saveRegistry, getMcpCatalog, getBackground, saveBackground, getTheme, saveTheme, llmApi, mcpCreds, getWorkspaces, saveWorkspaces, getScreens, saveScreens, networkApi } from "./api.js";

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
  const [infoPanel, setInfoPanel] = useState(false); // informations et didacticiel (false | true | id de chapitre à ouvrir)
  useEffect(() => { const h = (e) => setInfoPanel(typeof e.detail === "string" ? e.detail : true); window.addEventListener("open-help", h); return () => window.removeEventListener("open-help", h); }, []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [tiles, setTiles] = useState(null); // null = pas encore chargé
  const [screens, setScreens] = useState(null); // écrans : { count (1..4), active, saved: { n: tuiles } } ; layout.json = tuiles de l'écran actif
  const [ws, setWs] = useState(null); // espaces de travail : { current: nom actif, spaces: { nom: { tiles } } }
  const [registry, setRegistry] = useState(null); // { mcps: [noms], urls: [{id, url, title}] }
  const [bg, setBg] = useState(DEFAULT_BG); // dégradé de fond (menu « Fond » d'Electron)
  const [theme, setTheme] = useState("glass"); // « glass » (Liquid Glass), « zenith » (sombre, plat) ou « lightning » (clair, plat, indigo) : menu Thème d'Electron
  const [transp, setTransp] = useState({ on: false, level: 15 }); // transparence des tuiles (menu Thème) : active + % de transparence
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
  useEffect(() => { const h = () => setNetPanel(true); window.addEventListener("open-net-panel", h); return () => window.removeEventListener("open-net-panel", h); }, []);
  useEffect(() => { // proxy d'Electron aligné sur le réglage Réseau (la Gateway peut mettre un moment à répondre)
    let n = 0, stop = false;
    const go = () => networkApi.get().then(() => networkApi.sync()).catch(() => { if (!stop && n++ < 20) setTimeout(go, 2000); });
    go();
    return () => { stop = true; };
  }, []);
  useEffect(() => { const h = () => setLlmPanel(true); window.addEventListener("open-llm-panel", h); return () => window.removeEventListener("open-llm-panel", h); }, []);
  const [bgPanel, setBgPanel] = useState(false);
  const [llmPanel, setLlmPanel] = useState(false);
  const [netPanel, setNetPanel] = useState(false);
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
    retry(getTheme, (t) => { if (t && (["glass", "zenith", "lightning", "mint", "ember"].includes(t.name))) setTheme(t.name); if (t) setWaves(!!t.waves); setFusion(t ? !!t.fusion : true); /* 1er lancement : menus fusionnés */ setEco(t ? t.eco !== false : true); if (t && typeof t.sleep === "boolean") setSleepEnabled(t.sleep); if (t && t.transp) setTransp({ on: !!t.transp.on, level: Math.min(15, Number(t.transp.level) || 15) }); themeLoaded.current = true; });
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
    document.documentElement.style.setProperty("--to", String(transp.on ? 100 - Math.min(15, transp.level) : 100));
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
  const openReport = () => openTile(`report-${Date.now().toString(36)}`, { type: "report", title: "Rapport", w: 1000, h: 680 });
  const openChat = () => openTile(`chat-${Date.now().toString(36)}`, { type: "chat", title: "Chat LLM", w: 460, h: 560 });
  const openSheet = () => openTile(`sheet-${Date.now().toString(36)}`, { type: "sheet", title: "Tableur", w: 820, h: 560 });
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
          note: openNote, calc: openCalc, sheet: openSheet, chat: openChat, report: openReport, vault: openVault, skillGen: openSkillGen, mcpAdd: openMcpAdd, mcp: openMcp, newMcpTile: (n) => openMcp(n, true), addMcp, removeMcp, addUrl, removeUrl, openUrl,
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
        {netPanel && <NetworkPanel onClose={() => setNetPanel(false)} />}
        {demo && <DemoTour fusion={fusion}
          onClose={(never) => { setDemo(false); try { localStorage.setItem("dashboard-demo", never ? "off" : "on"); } catch { /* sans stockage */ } window.dispatchEvent(new Event("demo-changed")); }} />}
        {infoPanel && <InfoPanel initial={typeof infoPanel === "string" ? infoPanel : undefined} onClose={() => setInfoPanel(false)} />}
      </Suspense>
      <DebugPanel />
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

<!-- FILE: frontend/src/Boundary.jsx sha256=5da794e848297c9a243124e9b2e894ee601cca5a7f5d73345ecd64d38524bcdb -->
```jsx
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

<!-- FILE: frontend/src/CalendarTile.jsx sha256=5e92d89a5d8dc8178ab7b9e6f0b47d74a5f1c95719a04837290af7cc01e836c0 -->
```jsx
import { useEffect, useMemo, useState } from "react";
import { asleep } from "./sleep.js";
import { useRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { createPortal } from "react-dom";
import { secureGet } from "./api.js";
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { useT, useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";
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
      <NetError error={error} />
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

<!-- FILE: frontend/src/ChartWizard.jsx sha256=d8733ac678df4af6e6bc61d5edcabee124b7b1919b1b686b74010ea9bae3f35f -->
```jsx
import { useState } from "react";
import { useT } from "./i18n.jsx";
import XChart from "./XChart.jsx";
import { parseRef } from "./sheet/engine.js";
import { CHART_KINDS, GROUPINGS, LEGENDS, kindOf, retype, buildSeries, buildChart } from "./sheet/charts.js";

const ICON = { col: "▥", bar: "☰", line: "📈", area: "◿", pie: "◔", doughnut: "◎", scatter: "∴", bubble: "◯", radar: "✱", colline: "▥╱" };

// Assistant de graphique façon LibreOffice : type, données (plage et séries), éléments (titres, légende, axes), aperçu en direct.
export default function ChartWizard({ initial, range, sheetName, ev, si, onSave, onClose }) {
  const t = useT();
  const [ch, setCh] = useState(() => initial || buildChart(range, "col", { sheet: sheetName }));
  const opts = { byCols: true, firstRow: true, firstCol: true, sheet: sheetName, ...(ch.opts || {}) };
  const kind = CHART_KINDS.find((k) => k.id === kindOf(ch)) || CHART_KINDS[0];
  const patch = (p) => setCh((c) => ({ ...c, ...p }));
  const rebuild = (rg, o) => setCh((c) => { const kid = kindOf(c), s = buildSeries(rg, kid, o); return { ...c, range: rg, opts: o, series: s.map((x, i) => ({ ...x, color: c.series?.[i]?.color })) }; });
  const setSeries = (i, p) => setCh((c) => ({ ...c, series: c.series.map((s, j) => (j === i ? { ...s, ...p } : s)) }));
  const rangeOk = !!parseRef(String(ch.range || "").replace(/^=/, ""));
  const canKind = kind.type === "bar" || kind.type === "line" || kind.type === "area";
  const num = (v) => (v === "" || v == null ? null : isFinite(+v) ? +v : null);
  return (
    <div className="cw" role="dialog" aria-label={t("Assistant graphique")} onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); onClose(); } }}>
      <button className="win-x" title={t("Fermer")} onClick={onClose}>×</button>
      <div className="cw-h">{t("Assistant graphique")}</div>
      <div className="cw-body">
        <div className="cw-left">
          <div className="cw-sec">{t("Type de graphique")}</div>
          <div className="cw-kinds">{CHART_KINDS.map((k) => <button key={k.id} className={`cw-kind${kind.id === k.id ? " on" : ""}`} title={t(k.label)} onClick={() => setCh((c) => retype(c, k.id))}><span>{ICON[k.id]}</span>{t(k.label)}</button>)}</div>
          {kind.groupings && <label className="cw-row">{t("Variante")}<select value={ch.grouping || "clustered"} onChange={(e) => patch({ grouping: e.target.value })}>{GROUPINGS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></label>}
          {kind.type === "scatter" && <label className="cw-row"><input type="checkbox" checked={ch.lines !== false} onChange={(e) => patch({ lines: e.target.checked })} />{t("Relier les points")}</label>}
          {kind.type === "bubble" && <label className="cw-row">{t("Taille des bulles")} %<input type="number" min="10" max="300" value={ch.bubbleScale || 100} onChange={(e) => patch({ bubbleScale: Math.max(10, Math.min(300, +e.target.value || 100)) })} /></label>}

          <div className="cw-sec">{t("Plage de données")}</div>
          <div className="cw-row"><input className={rangeOk ? "" : "bad"} value={ch.range || ""} onChange={(e) => { const v = e.target.value; patch({ range: v }); if (parseRef(v.replace(/^=/, ""))) rebuild(v, opts); }} placeholder="A1:D10" /></div>
          <label className="cw-row">{t("Séries en")}<select value={opts.byCols ? "c" : "r"} onChange={(e) => rebuild(ch.range, { ...opts, byCols: e.target.value === "c" })}><option value="c">{t("colonnes")}</option><option value="r">{t("lignes")}</option></select></label>
          <label className="cw-row"><input type="checkbox" checked={opts.firstRow} onChange={(e) => rebuild(ch.range, { ...opts, firstRow: e.target.checked })} />{t("Première ligne comme étiquette")}</label>
          <label className="cw-row"><input type="checkbox" checked={opts.firstCol} onChange={(e) => rebuild(ch.range, { ...opts, firstCol: e.target.checked })} />{t("Première colonne comme étiquette")}</label>

          <div className="cw-sec">{t("Séries")}</div>
          <div className="cw-series">{(ch.series || []).map((s, i) => (
            <div key={i} className="cw-s">
              <input type="color" value={/^#[0-9a-f]{6}$/i.test(s.color || "") ? s.color : ["#3a5d9c", "#4b913b", "#c04e4e", "#7860b4", "#e68422", "#846648", "#2a9d8f", "#b5179e"][i % 8]} onChange={(e) => setSeries(i, { color: e.target.value })} title={t("Couleur")} />
              <input value={s.nameRef || s.name || ""} placeholder={t("Nom ou cellule")} title={t("Nom (texte ou cellule, ex. B1)")} onChange={(e) => { const v = e.target.value; setSeries(i, parseRef(v) ? { nameRef: v, name: s.name } : { nameRef: "", name: v }); }} />
              <input value={s.val || ""} placeholder={kind.type === "scatter" || kind.type === "bubble" ? t("Valeurs Y") : t("Valeurs")} onChange={(e) => setSeries(i, { val: e.target.value })} />
              <input value={s.cat || ""} placeholder={kind.type === "scatter" || kind.type === "bubble" ? t("Valeurs X") : t("Catégories")} onChange={(e) => setSeries(i, { cat: e.target.value })} />
              {kind.type === "bubble" && <input value={s.size || ""} placeholder={t("Tailles")} onChange={(e) => setSeries(i, { size: e.target.value })} />}
              {kind.type === "bar" && <select value={s.kind || "bar"} onChange={(e) => setSeries(i, { kind: e.target.value === "line" ? "line" : undefined })} title={t("Représentation")}><option value="bar">{t("Colonne")}</option><option value="line">{t("Ligne")}</option></select>}
              <button className="sh-b" title={t("Retirer la série")} onClick={() => setCh((c) => ({ ...c, series: c.series.filter((_, j) => j !== i) }))}>×</button>
            </div>))}
            <button className="sh-b" disabled={kind.type === "pie" || kind.type === "doughnut"} onClick={() => setCh((c) => ({ ...c, series: [...(c.series || []), { name: `${t("Série")} ${(c.series || []).length + 1}`, nameRef: "", cat: c.series?.[0]?.cat || "", val: "", size: "" }] }))}>＋ {t("Série")}</button>
          </div>

          <div className="cw-sec">{t("Éléments du graphique")}</div>
          <label className="cw-row">{t("Titre")}<input value={ch.title || ""} onChange={(e) => patch({ title: e.target.value })} /></label>
          {!["pie", "doughnut", "radar"].includes(kind.type) && <>
            <label className="cw-row">{t("Titre de l'axe X")}<input value={ch.xTitle || ""} onChange={(e) => patch({ xTitle: e.target.value })} /></label>
            <label className="cw-row">{t("Titre de l'axe Y")}<input value={ch.yTitle || ""} onChange={(e) => patch({ yTitle: e.target.value })} /></label>
          </>}
          <label className="cw-row">{t("Légende")}<select value={ch.legend || "bottom"} onChange={(e) => patch({ legend: e.target.value })}>{LEGENDS.map(([v, l]) => <option key={v} value={v}>{t(l)}</option>)}</select></label>
          {kind.type !== "bubble" && <label className="cw-row"><input type="checkbox" checked={!!ch.labels} onChange={(e) => patch({ labels: e.target.checked })} />{t("Afficher les valeurs")}</label>}
          {!["pie", "doughnut", "radar"].includes(kind.type) && <label className="cw-row"><input type="checkbox" checked={ch.grid !== false} onChange={(e) => patch({ grid: e.target.checked })} />{t("Quadrillage")}</label>}
          {canKind && <div className="cw-row">{t("Axe Y")}<input type="number" placeholder="min" value={ch.yMin ?? ""} onChange={(e) => patch({ yMin: num(e.target.value) })} /><input type="number" placeholder="max" value={ch.yMax ?? ""} onChange={(e) => patch({ yMax: num(e.target.value) })} /></div>}
        </div>
        <div className="cw-prev">
          <div className="cw-sec">{t("Aperçu")}</div>
          <div className="cw-canvas"><XChart chart={ch} ev={ev} si={si} w={460} h={340} /></div>
        </div>
      </div>
      <div className="cw-f">
        <button className="sh-b" onClick={onClose}>{t("Annuler")}</button>
        <button className="sh-b on" disabled={!ch.series?.length} onClick={() => onSave(ch)}>{initial ? t("Appliquer") : t("Insérer")}</button>
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/ChatTile.jsx sha256=a976042635366ca6b6521565453c84061b0d4fb39a923c1cce18cb8d2caed9b9 -->
```jsx
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { chatApi, getMcps } from "./api.js";
import { useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";

const DataChart = lazy(() => import("./DataChart.jsx"));
const KEEP = 40; // messages conservés dans la tuile (layout.json)

// Tuile Chat : discussion avec le LLM actif. Un MCP (lecture seule) peut être choisi pour répondre à partir de ses données.
// Aucune logique métier ici : tout passe par POST /api/chat (Gateway).
export default function ChatTile({ chat, onChat, demo }) {
  const { t } = useI18n();
  const messages = chat?.messages || [];
  const mcp = chat?.mcp ?? "*"; // "*" = tous les MCP accessibles (choisis automatiquement)
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [mcps, setMcps] = useState([]);
  const [down, setDown] = useState([]); // MCP rouges (coffre verrouillé, programme absent) : non proposés
  const end = useRef(null);
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; }; }, []);
  useEffect(() => {
    if (demo) return;
    chatApi.mcps().then((l) => setMcps(Array.isArray(l) ? l : []));
    getMcps().then((all) => setDown(all.filter((m) => m.status !== "up").map((m) => m.name))).catch(() => {});
  }, [demo]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, busy]);

  const send = async () => {
    const q = text.trim();
    if (!q || busy) return;
    if (demo) { setErr(t("Mode démo : la conversation n'est pas envoyée au LLM.")); return; }
    const next = [...messages, { role: "user", content: q }].slice(-KEEP);
    onChat({ ...chat, messages: next });
    setText(""); setErr(""); setBusy(true);
    try {
      const r = await chatApi.send(next, mcp);
      if (live.current) onChat({ ...chat, messages: [...next, { role: "assistant", content: r.answer || t("(réponse vide)"), mcp: r.mcp || undefined,
        tools: [...new Set((r.steps || []).map((x) => x.tool))], raw: r.raw?.length ? r.raw : undefined, images: r.images?.length ? r.images : undefined }].slice(-KEEP) });
    } catch (e) { if (live.current) setErr(e.message || String(e)); }
    finally { if (live.current) setBusy(false); }
  };

  return (
    <div className="chat">
      <div className="chat-bar">
        <label>{t("Source")}
          <select value={mcp} onChange={(e) => onChat({ ...chat, messages, mcp: e.target.value })}>
            <option value="*">{t("Tous les MCP accessibles (auto)")}</option>
            <option value="">{t("LLM seul")}</option>
            {mcps.map((m) => <option key={m} value={m} disabled={down.includes(m)}>{t("MCP (lecture seule) :")} {m}{down.includes(m) ? ` (${t("indisponible")})` : ""}</option>)}
          </select>
        </label>
        <button type="button" disabled={!messages.length || busy} onClick={() => { setErr(""); onChat({ ...chat, messages: [] }); }}>{t("Nouvelle conversation")}</button>
      </div>
      <div className="chat-log">
        {!messages.length && <p className="muted">{t("Pose une question. Avec les MCP, la réponse vient de leurs données (lecture seule) et s'affiche avec tableau, graphique et images.")}</p>}
        {messages.map((m, i) => (
          <div key={i} className={`chat-msg ${m.role}`}>
            <span className="chat-who">{m.role === "user" ? t("Moi") : `${t("LLM")}${m.mcp ? ` · ${m.mcp === "*" ? t("MCP (auto)") : m.mcp}` : ""}`}</span>
            <div className="chat-txt">{m.content}</div>
            {m.images?.map((src, k) => <img key={k} className="chat-img" src={src} alt="" />)}
            {m.raw?.length > 0 && (
              <details className="chat-data">
                <summary>{t("Données lues ({n} lignes) : tableau et graphique", { n: m.raw.length })}</summary>
                <Suspense fallback={null}>
                  <DataChart data={{ raw: m.raw, fromRaw: true }} config={m.chart}
                    onConfig={(c) => onChat({ ...chat, messages: messages.map((x, j) => (j === i ? { ...x, chart: c } : x)) })} />
                </Suspense>
              </details>
            )}
            {m.tools?.length > 0 && <small className="muted">{t("Outils utilisés")} : {m.tools.join(", ")}</small>}
          </div>
        ))}
        {busy && <div className="chat-msg" aria-label={t("Le modèle réfléchit…")} title={t("Le modèle réfléchit…")}><span className="chat-dots"><i /><i /><i /></span></div>}
        <NetError error={err}><p className="err">{err}</p></NetError>
        <div ref={end} />
      </div>
      <form className="chat-in" onSubmit={(e) => { e.preventDefault(); send(); }}>
        <textarea value={text} rows={2} placeholder={t("Votre message (Entrée = envoyer, Maj+Entrée = ligne)")} onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }} />
        <button type="submit" className="primary" disabled={busy || !text.trim()}>{t("Envoyer")}</button>
      </form>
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

<!-- FILE: frontend/src/DebugPanel.jsx sha256=79af5c5e75c0fa297239803f2631b33e30a2fbbbe77e0cfe997ef61b4a64f35c -->
```jsx
import { useState } from "react";
import { useI18n } from "./i18n.jsx";
import { useDebug, dismissReport, reportText } from "./debug.js";

// Fenêtre affichée à la désactivation du mode débogage : enregistrer le rapport complet (JSON, secrets masqués) ou l'ignorer.
export default function DebugPanel() {
  const { t } = useI18n();
  const { report } = useDebug();
  const [msg, setMsg] = useState("");
  if (!report) return null;
  const text = reportText(report);
  const save = async () => {
    try {
      if (window.dashboard?.debug?.save) {
        const file = await window.dashboard.debug.save(text);
        if (!file) return;
        setMsg(t("Rapport enregistré : {file}", { file }));
      } else {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([text], { type: "application/json" }));
        a.download = `dashboard-debug-${new Date().toISOString().slice(0, 10)}.json`;
        a.click(); URL.revokeObjectURL(a.href);
      }
    } catch (e) { setMsg(String(e.message || e)); }
  };
  const { counts } = report;
  return (
    <div className="unlock-gate" role="dialog" aria-modal="true">
      <div className="unlock-box">
        <button type="button" className="win-x" onClick={dismissReport} title={t("Fermer")} aria-label={t("Fermer")}>×</button>
        <strong>🐞 {t("Mode débogage terminé")}</strong>
        <p className="muted">{t("{n} événements, dont {e} erreur(s) et {r} appel(s) réseau, sur {s} s. Enregistre le rapport pour le joindre à un signalement : les mots de passe, jetons et corps de requêtes en sont exclus.", { n: counts.events, e: counts.errors, r: counts.net, s: report.durationS })}</p>
        {msg && <p className="muted">{msg}</p>}
        <div className="unlock-actions">
          <button type="button" className="primary" onClick={save}>{t("Enregistrer le rapport…")}</button>
          <button type="button" onClick={dismissReport}>{t("Ignorer")}</button>
        </div>
      </div>
    </div>
  );
}

```

<!-- FILE: frontend/src/DemoTour.jsx sha256=401ab17e849905f35678a65fb4e2549591f8993970bd6dbf57ce6642dec87c3c -->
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

// Conversation d'exemple : la réponse du LLM s'accompagne des lignes lues, d'où le tableau et le graphique du bouton « Données lues ».
function demoChat(t) {
  const raw = [["Oakridge", 94], ["Pinecrest", 86], ["Silverlake", 71], ["Riverview", 54], ["Highlands", 48]].map(([quartier, indice]) => ({ [t("quartier")]: quartier, [t("indice")]: indice }));
  return { messages: [
    { role: "user", content: t("Quels quartiers ont la plus forte demande ?") },
    { role: "assistant", content: t("Oakridge arrive en tête avec un indice de 94, suivi de Pinecrest (86) et de Silverlake (71). Dépliez « Données lues » pour voir le tableau et choisir un graphique."), mcp: "*", tools: ["sql_query"], raw, chart: { type: "bar", x: t("quartier"), y: t("indice"), agg: "sum", filters: [], table: false } },
  ] };
}

function demoTiles(t) {
  // Même grille que la disposition par défaut : marge 16, écart 12, colonne de 220 px.
  return colorize([
    { id: "d-clk", type: "clock", title: "Paris", clock: { city: PARIS, mode: "digital", h12: false }, x: 16, y: 44, w: 220, h: 200, z: 1 },
    { id: "d-wx", type: "weather", title: "Paris", weather: { city: PARIS, unit: "celsius" }, x: 16, y: 256, w: 220, h: 210, z: 2 },
    { id: "d-note", type: "note", title: t("Bienvenue"), bg: "#fff3a3", color: "#3a3320", x: 248, y: 44, w: 300, h: 422, z: 3,
      text: t("Déplacez une tuile par son en-tête, redimensionnez-la par le coin en bas à droite.\n\n• Palette : couleurs de la tuile\n• ⤢ : agrandir sur tout l'écran\n• Double-clic sur le titre : renommer\n• × : fermer\n\nF1 à F4 : changer d'écran. Menu « + » : tout ajouter.") },
    { id: "d-calc", type: "calc", title: t("Calculatrice"), x: 560, y: 44, w: 240, h: 422, z: 4 },
    { id: "d-sheet", type: "sheet", title: t("Tableur"), demo: true, x: 812, y: 44, w: 720, h: 422, z: 5 },
    { id: "d-chat", type: "chat", title: t("Chat LLM"), demo: true, x: 16, y: 478, w: 592, h: 400, z: 6, chat: demoChat(t) },
    { id: "d-rep", type: "report", title: t("Rapport"), demo: true, x: 620, y: 478, w: 912, h: 400, z: 7 },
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

<!-- FILE: frontend/src/InfoPanel.jsx sha256=b337d273631d00cc465a92885cdc3c8a70869139d3ffcfaeef6bf78d639ffa6e -->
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
export default function InfoPanel({ onClose, initial }) {
  const { t, lang, pref, setPref } = useI18n();
  const [idx, setIdx] = useState(() => Math.max(0, CHAPTERS.findIndex((x) => x.id === initial)));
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

<!-- FILE: frontend/src/LlmPanel.jsx sha256=9138c52edd3219a44c03fa1e9a66e4251bff59f8fefddbff08615a33664cf989 -->
```jsx
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { llmApi } from "./api.js";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";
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
  const sealed = useVaultSealed();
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
    if (sealed && prov !== "local") return;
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
      {remote && sealed && <SealedNotice />}
      <button className="llmp-save" onClick={mainAct} disabled={busy || mainOff || (remote && sealed)}>{busy ? <span className="spin" style={{ display: "inline-block" }}>↻</span> : mainLabel}</button>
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
      <p className="muted llmp-note">{t("Les réglages valides sont enregistrés automatiquement. La clé et l'adresse de l'API sont chiffrées dans le coffre et ne sont jamais renvoyées à l'interface. Le modèle doit gérer les outils (tool calling).")}</p>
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

<!-- FILE: frontend/src/MailTile.jsx sha256=1a2be0a03f27b73f4f231f90e5958923f86665e9fd9b4096039bcabcbc3f5388 -->
```jsx
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { mail } from "./api.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { useT, useI18n } from "./i18n.jsx";
import { openExternal } from "./links.jsx";
import MailBody from "./mail/MailBody.jsx";
import Editor from "./mail/Editor.jsx";
import { outgoing } from "./mail/compose.js";
import { buildMailDoc, cleanMail } from "./mail/html.js";
import NetError from "./NetError.jsx";
import { followAddress } from "./mail/presets.js";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";

// Client mail. Mise en page dynamique selon la taille de la tuile :
//   étroite  : un seul volet (liste, puis message, puis retour) ; moyenne : liste | message ; large : dossiers | liste | message.
const APP_PASSWORDS = "https://myaccount.google.com/apppasswords";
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
  const [showPw, setShowPw] = useState(false);
  const sealed = useVaultSealed();
  const editing = !!initial?.id;
  const set = (k, v) => {
    const marks = { ...touched, [k]: true };
    setTouched(marks);
    setF((p) => (k === "email" || k === "protocol" ? followAddress({ ...p, [k]: v }, marks) : { ...p, [k]: v }));
  };
  // Suggestion des serveurs d'après le domaine de l'adresse, tant que le champ n'a pas été modifié à la main.
  const domain = f.email.split("@")[1] || "";
  const sugIn = domain && `${f.protocol === "imap" ? "imap" : "pop"}.${domain}`;
  const sugSmtp = domain && `smtp.${domain}`;
  // Gmail (y compris un domaine d'entreprise hébergé par Google) refuse le mot de passe habituel en IMAP/SMTP.
  const isGoogle = /^(gmail|googlemail)\.com$/i.test(domain.trim()) || /\.(gmail|googlemail)\.com$/i.test((f.in_host || "").trim());
  const submit = async (e) => {
    e.preventDefault();
    if (sealed) return;
    setBusy(true); setErr("");
    const body = { ...f, in_host: f.in_host || sugIn, smtp_host: f.smtp_host || sugSmtp };
    try {
      onDone(editing ? await mail.updateAccount(initial.id, body) : await mail.addAccount(body));
    } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <form className="mail-form" onSubmit={submit}>
      <h4>{editing ? t("Modifier le compte") : t("Nouveau compte mail")}</h4>
      {sealed && <SealedNotice />}
      <label>{t("Adresse e-mail")}<input type="email" required value={f.email} onChange={(e) => set("email", e.target.value)} placeholder="prenom@fai.fr" /></label>
      <label>{t("Mot de passe")}<span className="mail-pw"><input type={showPw ? "text" : "password"} required={!editing} value={f.password} onChange={(e) => set("password", e.target.value)} placeholder={editing ? t("(inchangé si vide)") : ""} autoComplete="off" spellCheck="false" />
        <button type="button" onClick={() => setShowPw(!showPw)} aria-pressed={showPw}
          title={showPw ? t("Masquer le mot de passe") : t("Afficher le mot de passe")} aria-label={showPw ? t("Masquer le mot de passe") : t("Afficher le mot de passe")}>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" />{showPw && <path d="M3 3l18 18" />}
          </svg>
        </button></span></label>
      {isGoogle && (
        <p className="mail-warn" role="note">
          {t("Compte Google : votre mot de passe habituel sera refusé. Autorisez l'application en créant un « mot de passe d'application », puis collez-le ci-dessus.")}{" "}
          <a href={APP_PASSWORDS} className="ext-link" onClick={(e) => { e.preventDefault(); openExternal(APP_PASSWORDS); }}>{APP_PASSWORDS}</a>
        </p>
      )}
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
      <NetError error={err}><p className="err">{err}</p></NetError>
      <div className="mail-actions">
        <button className="primary" disabled={busy || sealed}>{busy ? t("Test de connexion…") : t("Enregistrer")}</button>
        {onCancel && <button type="button" onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </form>
  );
}

function Compose({ account, base, onClose, onSent }) {
  const t = useT();
  const [f, setF] = useState({ to: base?.to || "", cc: "", bcc: "", subject: base?.subject || "" });
  const editor = useRef(null);
  const [keepQuote, setKeepQuote] = useState(true);
  const quote = useMemo(() => (base?.quote ? { ...base.quote, html: base.quote.html ? cleanMail(base.quote.html) : "" } : null), [base]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [more, setMore] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    setBusy(true); setErr("");
    const typed = { html: cleanMail(editor.current.innerHTML), text: editor.current.innerText.replace(/\n$/, "") };
    try { await mail.send({ account, ...f, ...outgoing(typed, keepQuote ? quote : null), in_reply_to: base?.inReplyTo }); onSent(); } catch (x) { setErr(x.message); setBusy(false); }
  };
  const on = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <form className="mail-compose" onSubmit={send}>
      <input required value={f.to} onChange={on("to")} placeholder={t("À (séparer par des virgules)")} />
      {more && <><input value={f.cc} onChange={on("cc")} placeholder="Cc" /><input value={f.bcc} onChange={on("bcc")} placeholder={t("Cci")} /></>}
      <input value={f.subject} onChange={on("subject")} placeholder={t("Objet")} />
      <Editor editorRef={editor} />
      {quote && <div className="mail-quote">
        <label className="mail-chk"><input type="checkbox" checked={keepQuote} onChange={(e) => setKeepQuote(e.target.checked)} /> {t("Joindre le message d'origine")}</label>
        {keepQuote && <><small className="muted">{quote.header}</small>
          {quote.html ? <iframe className="mail-html" title={t("Message d'origine")} sandbox="" referrerPolicy="no-referrer" srcDoc={buildMailDoc(quote.html)} /> : <pre className="mail-text">{quote.text}</pre>}</>}
      </div>}
      <NetError error={err}><p className="err">{err}</p></NetError>
      <div className="mail-actions">
        <button className="primary" disabled={busy}>{busy ? t("Envoi…") : t("Envoyer")}</button>
        <button type="button" onClick={() => setMore(!more)}>{t("Cc/Cci")}</button>
        <button type="button" onClick={onClose}>{t("Annuler")}</button>
      </div>
    </form>
  );
}

export default function MailTile({ account, onAccount }) {
  const sealed = useVaultSealed();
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
    quote: { header: t("— Le {date}, {from} a écrit :", { date: new Date(msg.date).toLocaleString(locale), from: msg.from }), text: msg.text || "", html: msg.html }, all,
  });
  const forward = () => setCompose({ to: "", subject: `Fwd: ${msg.subject}`, quote: { header: `${t("— Message transféré —")}\n${t("De : {from}", { from: `${msg.from} <${msg.from_addr}>` })}\n${t("Objet : {subject}", { subject: msg.subject })}`, text: msg.text || "", html: msg.html } });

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
    <Compose key={compose.inReplyTo || compose.subject || "new"} account={accId} base={compose} onClose={() => setCompose(null)} onSent={() => { setCompose(null); if (folders.find((f) => f.special === "sent")?.name === folder) load(); }} />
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
      <MailBody key={`${accId}/${folder}/${sel}`} text={msg.text} html={msg.html} />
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
        <button className="danger" disabled={sealed} title={sealed ? t("Toute écriture dans le coffre n'est possible que s'il est descellé.") : t("Retirer ce compte (les mails restent sur le serveur)")}
          onClick={() => { if (confirm(t("Retirer le compte {name} du Dashboard ? Les mails sur le serveur ne sont pas touchés.", { name: acc.name }))) act(() => mail.removeAccount(accId), () => setAccounts((l) => l.filter((a) => a.id !== accId))); }}>−</button>
      </div>
      <NetError error={err}><p className="err mail-err">{err}</p></NetError>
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

<!-- FILE: frontend/src/McpAddTile.jsx sha256=ea687b4e38cd0c8d38280b272a93f1696eac515a5feb58b246e2812066bddb67 -->
```jsx
import { useEffect, useState } from "react";
import { mcpAdmin } from "./api.js";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";
import { useT } from "./i18n.jsx";

const EMPTY = { kind: "local", name: "", path: "", entry: "", command: "", args: "", url: "", transport: "", venv: "shared", install: true, env: "" };

// « KEY=valeur » par ligne -> objet
const parseEnv = (txt) => Object.fromEntries(txt.split("\n").map((l) => l.trim()).filter((l) => l && l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")).trim(), l.slice(l.indexOf("=") + 1)]));

// Ajout d'un MCP : 1) on décrit (dossier local / commande stdio / URL IP:port), 2) « Valider » le lance pour de vrai et liste ses outils,
// 3) « Intégrer » le copie dans le projet (local), l'écrit dans l'agrégateur et vérifie qu'il est actif. Prise en compte à chaud.
export default function McpAddTile() {
  const t = useT();
  const sealed = useVaultSealed();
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

  const needsVault = sealed && !!f.env.trim(); // les variables sont des secrets : elles vont dans le coffre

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

      {needsVault && <SealedNotice />}
      {err && <p className="err" style={{ whiteSpace: "pre-wrap" }}>{err}</p>}
      {probe && <p className="sg-ok">{t("MCP valide : {n} outil(s) — {tools}", { n: probe.tools.length, tools: probe.tools.map((x) => x.name).join(", ") })}</p>}
      {done && <p className="sg-ok">{t("MCP « {name} » intégré et validé ({n} outils). Il est dans le menu + (section MCP) ; la Gateway le prend en compte à chaud.", { name: done.name, n: done.tools.length })}</p>}
      {busy === "add" && <p className="muted">{t("Copie, dépendances puis test dans le dossier définitif : cela peut prendre jusqu'à une minute (ne ferme pas la tuile).")}</p>}
      <div className="sg-row">
        <button type="button" disabled={!filled || !!busy} onClick={validate}>{busy === "validate" ? t("Test en cours…") : t("1. Valider (lancer et lister les outils)")}</button>
        <button type="button" className="primary" disabled={!filled || !probe || !!busy || needsVault} onClick={integrate}>{busy === "add" ? t("Intégration…") : t("2. Intégrer à la Gateway")}</button>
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

<!-- FILE: frontend/src/McpTile.jsx sha256=03d63995376a142f81cbb1cbad71cb3189de25fc49a8c58be014a53962356751 -->
```jsx
import { LockedNotice, SealedNotice, useLockedMcps, useVaultSealed } from "./VaultNotice.jsx";
import { asleep, whenAwake } from "./sleep.js";
import { resultTrigger } from "./alertRules.js";
import { Linkify, findLink, openExternal } from "./links.jsx";
import { getMcps, mcpAsk, mcpCreds } from "./api.js";
import { useEffect, useRef, useState } from "react";
import useLlm from "./useLlm.js";
import { enqueueLlm } from "./llmQueue.js";
import { useT } from "./i18n.jsx";
import NetError from "./NetError.jsx";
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
    setPhase("running"); setError("");
    setResult((r) => (r?.items?.length ? r : null)); // les dernières données restent si le réseau tombe ; un message seul est effacé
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
      <NetError error={error} />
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
  const sealed = useVaultSealed();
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
    if (sealed) return;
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
        {sealed && <SealedNotice />}
        <div className="creds-actions">
          {info.own && <button type="button" onClick={useShared} disabled={busy || sealed}>{t("Revenir au partagé")}</button>}
          <button type="button" onClick={runTest} disabled={busy} title={t("Vérifie les identifiants enregistrés auprès du service")}>{t("Tester la connexion")}</button>
          <button type="submit" disabled={busy || sealed}>{t("Enregistrer")}</button>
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

<!-- FILE: frontend/src/NetError.jsx sha256=a85c502c40a609913fea46b754ce07cac8e582ed75f034c70de02048ce837df6 -->
```jsx
import { useT } from "./i18n.jsx";
import { isNetworkError } from "./net.js";

// Erreur d'un service : panne réseau = image et message clair (le détail reste au survol) ; sinon le message habituel.
export default function NetError({ error, compact, children }) {
  const t = useT();
  if (!error) return null;
  if (!isNetworkError(error) && navigator.onLine !== false) return children ?? <p className="err">{t("Erreur : {error}", { error })}</p>;
  return (
    <div className={compact ? "net-down compact" : "net-down"} role="alert" title={String(error)}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
        <path d="M2 8.5a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 15.5a5 5 0 0 1 6 0" /><circle cx="12" cy="19" r="1" /><path d="M3 3l18 18" />
      </svg>
      <span><strong>{t("Réseau coupé ou service injoignable")}</strong>{!compact && <small>{t("Les dernières données reçues restent affichées. Vérifiez la connexion.")}</small>}</span>
    </div>
  );
}

```

<!-- FILE: frontend/src/NetworkPanel.jsx sha256=7dc3b59c14451904641b4fcd71d5e63ac66a03d61452bc70a45d5f7d4ad2f50b -->
```jsx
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

<!-- FILE: frontend/src/ReportTile.jsx sha256=43aa798f4fa9aee8b751423c08f99849499b0ee99b276818dd4d72b2e2cdb23c -->
```jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { API, securePost } from "./api.js";
import { useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";
import { SealedNotice, useVaultSealed } from "./VaultNotice.jsx";
import { printNode } from "./printHtml.js";
import { RENDERERS } from "./report/blocks.jsx";
import DataExplorer from "./report/DataExplorer.jsx";
import { AGGS, BLOCK_TYPES, FORMATS, REFRESH_MAX, REPORT_STYLES, SOURCE_KINDS, SPANS, demoReport, everyMinutes, fieldsOf, listPaths, loadSource, opsReport, refreshMode, rowsOf, styleOf, uid } from "./report/model.js";
import { useRefreshDefault } from "./refreshDefault.js";

// Tuile Rapport : un tableau de bord de données à blocs (KPI, courbes + colonnes, classements, répartitions, tableaux, entonnoir)
// alimenté par une API HTTP (JSON/CSV), un outil MCP en lecture seule, une feuille du Tableur ou un JSON/CSV collé.
// La définition est enregistrée par la Gateway (data/reports/<id>.json) ; les jetons d'API vont dans le coffre (rpt:<id>:<en-tête>).

const EMPTY = () => ({ version: 1, title: "", subtitle: "", style: "paper", refresh: null, accent: ["#c0143c", "#0d9488", "#b45309", "#15803d"], sources: [], blocks: [] });
const DEFAULT_CFG = {
  kpi: { rows: "", value: "", agg: "last", delta: "none", fmt: "auto" },
  combo: { rows: "", x: "", series: [{ path: "", kind: "line", axis: 0 }] },
  rank: { rows: "", label: "", value: "", grade: "", max: "", hot: "", fmt: "auto" },
  mix: { rows: "", label: "", value: "", detail: "", mode: "stack" },
  table: { rows: "", cols: [{ path: "" }], limit: 20 },
  funnel: { rows: "", label: "", value: "", fmt: "compact" },
};
const TYPE_LABEL = { kpi: "Indicateur (KPI)", combo: "Courbes / colonnes", rank: "Classement", mix: "Répartition", table: "Tableau", funnel: "Entonnoir" };
const LBL = {
  fmt: { auto: "Auto", int: "Entier", dec1: "1 décimale", dec2: "2 décimales", compact: "Compact (1,5 M)", percent: "Pourcentage" },
  agg: { last: "Dernière valeur", first: "Première valeur", sum: "Somme", avg: "Moyenne", min: "Minimum", max: "Maximum", count: "Nombre de lignes" },
  delta: { none: "Aucune", field: "Vs un champ", prev: "Vs ligne précédente" },
  mode: { stack: "Barre empilée", donut: "Anneau" },
  src: { http: "API HTTP (JSON / CSV)", mcp: "Outil MCP", sheet: "Feuille du Tableur", paste: "JSON / CSV collé" },
};
const SPAN_LABEL = { 3: "¼", 4: "⅓", 6: "½", 8: "⅔", 12: "1/1" };

function everyLabel(n, t) {
  if (n % 1440 === 0) return n === 1440 ? t("tous les jours") : t("tous les {n} jours", { n: n / 1440 });
  if (n % 60 === 0) return n === 60 ? t("toutes les heures") : t("toutes les {n} h", { n: n / 60 });
  return t("toutes les {n} min", { n });
}
// Mini-aide par champ : une bulle « ? » (survol ou focus) explique le champ ; HELP_MAP (libellé affiché -> aide) est reconstruit à chaque rendu dans la langue courante.
let HELP_MAP = {};
const HELP = {
  "Adresse (http / https)": "Adresse web du service qui renvoie vos données, par exemple https://exemple.fr/api/ventes. Si « Tester » échoue, lisez le message affiché sous le bouton, ou ouvrez l'aide.",
  "Certificat de confiance (.pem, facultatif)": "Seulement si le service utilise un certificat qu'il a signé lui-même (réseau d'entreprise, service de test). Indiquez le fichier .pem de ce certificat.",
  "Liste de lignes (chemin, vide = auto)": "Où se trouve la liste des lignes dans la réponse. Laissez vide : le Dashboard cherche tout seul. Sinon cliquez sur une liste dans « Données reçues » (par exemple jours).",
  "Champ valeur": "Le champ (la colonne) dont vous voulez lire la valeur dans chaque ligne, par exemple prix_unitaire. Cliquez sur un champ dans « Données reçues » pour le renseigner.",
  "Champ axe X": "Le champ qui sert d'axe horizontal du graphique, souvent une date ou un mois.",
  "Champ libellé": "Le champ qui donne le nom de chaque ligne (un mois, un produit, une étape).",
  "Calcul": "Comment obtenir un seul nombre à partir de toutes les lignes : dernière valeur, somme, moyenne, minimum, maximum.",
  "Tracé": "La forme de la série : courbe, aire (dégradé sous la courbe) ou colonnes.",
  "Axe": "Axe gauche ou droit. Utilisez l'axe droit quand l'échelle est très différente (des euros et des unités, par exemple).",
  "Actualisation automatique": "À quel rythme le rapport interroge de nouveau la source. Sans réglage propre, il suit le réglage du Dashboard.",
  "Toutes les … minutes": "Saisissez la durée de votre choix, de 1 minute à une semaine.",
};
function Field({ label, children, wide, help }) {
  const h = help || HELP_MAP[label];
  return <label className={`rp-f${wide ? " wide" : ""}`}><span>{label}{h && <i className="rp-q" tabIndex={0} title={h} aria-label={h}>?</i>}</span>{children}</label>;
}

export default function ReportTile({ reportId, onOpenDetail, demo }) {
  const { t, locale } = useI18n();
  const dflt = useRefreshDefault();
  const [customOn, setCustomOn] = useState(false);
  HELP_MAP = useMemo(() => Object.fromEntries(Object.entries(HELP).map(([k, v]) => [t(k), t(v)])), [t]);
  const openHelp = () => window.dispatchEvent(new CustomEvent("open-help", { detail: "report" }));
  const [refreshText, setRefreshText] = useState(null); // texte en cours de saisie de la durée libre : un champ vide ne doit pas se recaler à 1
  const [rep, setRep] = useState(() => (demo ? demoReport(locale) : null));
  const [loadErr, setLoadErr] = useState(false);
  const [data, setData] = useState({}); // id source -> {data} | {error} | {loading}
  const [edit, setEdit] = useState(false);
  const [tab, setTab] = useState("blocks");
  const [sel, setSel] = useState(null);
  const [saved, setSaved] = useState("");
  const sealed = useVaultSealed();
  const [secrets, setSecrets] = useState([]);
  const dirty = useRef(false), repRef = useRef(null), pageRef = useRef(null);
  repRef.current = rep;

  useEffect(() => {
    if (demo) return undefined;
    let off = false, tries = 0;
    const load = () => fetch(`${API}/api/reports/${encodeURIComponent(reportId)}`).then((r) => r.json()).then((j) => { if (!off) setRep(j && Array.isArray(j.blocks) ? j : EMPTY()); })
      .catch(() => { if (off) return; if (++tries < 30) setTimeout(load, 2000); else setLoadErr(true); });
    load();
    return () => { off = true; };
  }, [reportId, demo]);

  const flush = useCallback((keep) => {
    if (demo || !dirty.current || !repRef.current) return Promise.resolve();
    return fetch(`${API}/api/reports/${encodeURIComponent(reportId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(repRef.current), keepalive: !!keep })
      .then((r) => { if (!r.ok) throw new Error(); dirty.current = false; setSaved("ok"); }).catch(() => { setSaved("err"); setTimeout(() => flush(), 2000); });
  }, [reportId, demo]);
  useEffect(() => { if (!rep || !dirty.current) return; setSaved("…"); const id = setTimeout(() => flush(), 700); return () => clearTimeout(id); }, [rep, flush]);
  useEffect(() => { const f = () => flush(true); window.addEventListener("beforeunload", f); return () => { window.removeEventListener("beforeunload", f); f(); }; }, [flush]);

  const update = (fn) => setRep((r) => { dirty.current = true; return fn(r); });
  const patchBlock = (id, p) => update((r) => ({ ...r, blocks: r.blocks.map((b) => (b.id === id ? { ...b, ...p } : b)) }));
  const patchCfg = (id, p) => update((r) => ({ ...r, blocks: r.blocks.map((b) => (b.id === id ? { ...b, cfg: { ...b.cfg, ...p } } : b)) }));
  const patchSource = (id, p) => update((r) => ({ ...r, sources: r.sources.map((s) => (s.id === id ? { ...s, ...p } : s)) }));

  const refresh = useCallback((only) => {
    const r = repRef.current; if (!r) return;
    for (const s of r.sources) {
      if (only && s.id !== only) continue;
      setData((d) => ({ ...d, [s.id]: { ...d[s.id], loading: true } }));
      loadSource(s, reportId).then((x) => setData((d) => ({ ...d, [s.id]: { data: x, at: Date.now() } })))
        .catch((e) => setData((d) => ({ ...d, [s.id]: { error: e.status === 423 ? t("Coffre verrouillé : déverrouillez-le pour lire les jetons de ce rapport.") : e.message || String(e), data: d[s.id]?.data, at: d[s.id]?.at } })));
    }
  }, [reportId, t]);
  const srcKey = rep ? JSON.stringify(rep.sources.map((s) => [s.id, s.kind, s.url, s.method, s.headers, s.secret_headers, s.ca_file, s.body, s.tool, s.args, s.sheetId, s.sheetName, s.text])) : "";
  useEffect(() => { if (rep) refresh(); }, [srcKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const every = rep ? everyMinutes(rep, dflt) : 0; // minutes ; 0 = manuelle
  useEffect(() => {
    if (!every) return undefined;
    const id = setInterval(() => refresh(), every * 60000);
    return () => clearInterval(id);
  }, [every, refresh]);
  // Service en panne : on garde les dernières données affichées et on retente toutes les 2 minutes (sauf actualisation manuelle).
  const failing = rep ? rep.sources.some((s) => data[s.id]?.error && !data[s.id]?.loading) : false;
  useEffect(() => {
    if (!failing || !every) return undefined;
    const id = setTimeout(() => refresh(), 120000);
    return () => clearTimeout(id);
  }, [failing, every, data, refresh]);
  useEffect(() => { if (rep && edit) securePost("/api/reports/secrets", { id: reportId }).then((r) => setSecrets(r.names || [])).catch(() => {}); }, [rep, edit, reportId]);

  const style = useMemo(() => (rep ? Object.fromEntries(rep.accent.map((c, i) => [`--rp-${i + 1}`, c])) : {}), [rep]);
  if (loadErr) return <div className="rp-empty">{t("Impossible de lire le rapport (Gateway indisponible).")}</div>;
  if (!rep) return <div className="rp-empty">{t("Chargement…")}</div>;

  const blockRows = (b) => rowsOf(data[b.src]?.data, b.cfg.rows);
  const selected = rep.blocks.find((b) => b.id === sel);
  const move = (id, d) => update((r) => { const i = r.blocks.findIndex((b) => b.id === id), j = i + d; if (j < 0 || j >= r.blocks.length) return r; const bs = r.blocks.slice(); [bs[i], bs[j]] = [bs[j], bs[i]]; return { ...r, blocks: bs }; });
  const remove = (id) => { update((r) => ({ ...r, blocks: r.blocks.filter((b) => b.id !== id) })); if (sel === id) setSel(null); };
  const addBlock = (type) => {
    const b = { id: uid(), type, span: type === "kpi" ? 3 : type === "combo" ? 12 : 6, title: t(TYPE_LABEL[type]), sub: "", src: rep.sources[0]?.id || "", cfg: structuredClone(DEFAULT_CFG[type]) };
    update((r) => ({ ...r, blocks: [...r.blocks, b] })); setSel(b.id); setTab("blocks");
  };
  const addSource = (kind) => {
    const s = { id: uid(), name: `${t("Source")} ${rep.sources.length + 1}`, kind, ...(kind === "http" ? { url: "", method: "GET", headers: {}, secret_headers: [] } : kind === "mcp" ? { tool: "", args: {} } : kind === "sheet" ? { sheetId: "", sheetName: "" } : { text: "" }) };
    update((r) => ({ ...r, sources: [...r.sources, s] }));
  };
  const loadDemo = (make = demoReport) => { update(() => make(locale)); setEdit(false); };
  const openBlock = (b) => {
    const rows = blockRows(b);
    onOpenDetail?.({
      key: `rpt:${reportId}:${b.id}`, type: "tool", title: b.title || t(TYPE_LABEL[b.type]),
      data: { source: rep.sources.find((s) => s.id === b.src)?.name || "—", [t("lignes")]: String(rows.length), ...Object.fromEntries(rows.slice(0, 30).map((r, i) => [`#${i + 1}`, Object.entries(r).slice(0, 12).map(([k, v]) => `${k}=${typeof v === "object" ? JSON.stringify(v) : v}`).join(" · ")])) },
    });
  };
  const doPrint = () => {
    if (!pageRef.current) return;
    printNode(pageRef.current, { title: rep.title || t("Rapport"), landscape: rep.blocks.some((b) => b.span >= 8), extraCss: ".rp { color: #1b2333 !important; background: #fff !important; } .rp-x { display: none !important; }" });
  };
  const setSecret = (name, value) => securePost("/api/reports/secret", { id: reportId, name, value }).then(() => securePost("/api/reports/secrets", { id: reportId })).then((r) => { setSecrets(r.names || []); refresh(); }).catch((e) => alert(e.status === 423 ? t("Déverrouillez le coffre d'abord.") : e.message));

  const lastAt = Math.max(0, ...Object.values(data).map((d) => d?.at || 0));
  const stale = rep.sources.filter((s) => data[s.id]?.error && data[s.id]?.data != null);
  const listId = (b) => `rp-f-${b.id}`;

  const blockEditor = (b) => {
    const c = b.cfg, set = (p) => patchCfg(b.id, p);
    const F = (label, key, props = {}) => <Field label={label}><input list={listId(b)} value={c[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })} {...props} /></Field>;
    const Sel = (label, key, opts, fmtLabel = (x) => x) => <Field label={label}><select value={c[key] ?? ""} onChange={(e) => set({ [key]: e.target.value })}>{opts.map((o) => <option key={o} value={o}>{fmtLabel(o)}</option>)}</select></Field>;
    const Fmt = () => <>{Sel(t("Format"), "fmt", FORMATS, (x) => t(LBL.fmt[x]))}{F(t("Préfixe"), "prefix", { placeholder: "$" })}{F(t("Suffixe"), "suffix", { placeholder: "%" })}</>;
    const ser = (i, p) => set({ series: c.series.map((x, k) => (k === i ? { ...x, ...p } : x)) });
    const col = (i, p) => set({ cols: c.cols.map((x, k) => (k === i ? { ...x, ...p } : x)) });
    return (<div className="rp-ed" key={b.id}>
      <datalist id={listId(b)}>{fieldsOf(blockRows(b)).map((f) => <option key={f} value={f} />)}</datalist>
      <datalist id={`${listId(b)}-l`}>{listPaths(data[b.src]?.data).map((f) => <option key={f} value={f} />)}</datalist>
      <Field label={t("Titre")} wide><input value={b.title || ""} onChange={(e) => patchBlock(b.id, { title: e.target.value })} /></Field>
      <Field label={t("Sous-titre")} wide><input value={b.sub || ""} onChange={(e) => patchBlock(b.id, { sub: e.target.value })} /></Field>
      <Field label={t("Source")}><select value={b.src} onChange={(e) => patchBlock(b.id, { src: e.target.value })}><option value="" />{rep.sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
      <Field label={t("Largeur")}><select value={b.span} onChange={(e) => patchBlock(b.id, { span: +e.target.value })}>{SPANS.map((s) => <option key={s} value={s}>{SPAN_LABEL[s]}</option>)}</select></Field>
      <Field label={t("Liste de lignes (chemin, vide = auto)")} wide><input list={`${listId(b)}-l`} value={c.rows ?? ""} onChange={(e) => set({ rows: e.target.value })} placeholder="data.items" /></Field>
      {b.type === "kpi" && <>
        {F(t("Champ valeur"), "value")}{Sel(t("Calcul"), "agg", AGGS, (x) => t(LBL.agg[x]))}
        <Field label={t("Ligne n° (vide = toutes)")}><input type="number" min="0" value={c.row ?? ""} onChange={(e) => set({ row: e.target.value })} /></Field>
        {Sel(t("Variation"), "delta", ["none", "field", "prev"], (x) => t(LBL.delta[x]))}{c.delta === "field" && F(t("Champ de comparaison"), "deltaPath")}
        <label className="rp-chk"><input type="checkbox" checked={!!c.invert} onChange={(e) => set({ invert: e.target.checked })} />{t("Une baisse est positive")}</label>
        <Fmt />
      </>}
      {b.type === "combo" && <>
        {F(t("Champ axe X"), "x")}
        {(c.series || []).map((s, i) => (<div key={i} className="rp-sub-ed">
          <Field label={`${t("Série")} ${i + 1}`}><input list={listId(b)} value={s.path || ""} onChange={(e) => ser(i, { path: e.target.value })} /></Field>
          <Field label={t("Libellé")}><input value={s.label || ""} onChange={(e) => ser(i, { label: e.target.value })} /></Field>
          <Field label={t("Tracé")}><select value={s.kind} onChange={(e) => ser(i, { kind: e.target.value })}><option value="line">{t("Courbe")}</option><option value="area">{t("Aire")}</option><option value="bar">{t("Colonnes")}</option></select></Field>
          <Field label={t("Axe")}><select value={s.axis || 0} onChange={(e) => ser(i, { axis: +e.target.value })}><option value={0}>{t("Gauche")}</option><option value={1}>{t("Droite")}</option></select></Field>
          <Field label={t("Préfixe")}><input value={s.prefix || ""} onChange={(e) => ser(i, { prefix: e.target.value })} /></Field>
          <button className="rp-mini" title={t("Retirer")} onClick={() => set({ series: c.series.filter((_, k) => k !== i) })}>×</button>
        </div>))}
        <button className="rp-btn" onClick={() => set({ series: [...(c.series || []), { path: "", kind: "line", axis: 0 }] })}>＋ {t("Série")}</button>
      </>}
      {b.type === "rank" && <>{F(t("Champ libellé"), "label")}{F(t("Champ valeur"), "value")}{F(t("Champ note (optionnel)"), "grade")}{F(t("Maximum (vide = auto)"), "max")}{F(t("Mettre en évidence à partir de"), "hot")}<Fmt /></>}
      {b.type === "mix" && <>{F(t("Champ libellé"), "label")}{F(t("Champ valeur"), "value")}{F(t("Champ détail (optionnel)"), "detail")}{F(t("Préfixe du détail"), "detailPrefix")}{Sel(t("Forme"), "mode", ["stack", "donut"], (x) => t(LBL.mode[x]))}</>}
      {b.type === "funnel" && <>{F(t("Champ libellé"), "label")}{F(t("Champ valeur"), "value")}<Fmt /></>}
      {b.type === "table" && <>
        <Field label={t("Lignes max")}><input type="number" min="1" value={c.limit ?? 20} onChange={(e) => set({ limit: e.target.value })} /></Field>
        {(c.cols || []).map((cl, i) => (<div key={i} className="rp-sub-ed">
          <Field label={`${t("Colonne")} ${i + 1}`}><input list={listId(b)} value={cl.path || ""} onChange={(e) => col(i, { path: e.target.value })} /></Field>
          <Field label={t("Titre")}><input value={cl.label || ""} onChange={(e) => col(i, { label: e.target.value })} /></Field>
          <Field label={t("Format")}><select value={cl.fmt || ""} onChange={(e) => col(i, { fmt: e.target.value })}><option value="">{t("texte / auto")}</option>{FORMATS.map((f) => <option key={f} value={f}>{t(LBL.fmt[f])}</option>)}</select></Field>
          <Field label={t("Suffixe")}><input value={cl.suffix || ""} onChange={(e) => col(i, { suffix: e.target.value })} /></Field>
          <label className="rp-chk"><input type="checkbox" checked={!!cl.trend} onChange={(e) => col(i, { trend: e.target.checked })} />{t("Tendance (vert / rouge)")}</label>
          <button className="rp-mini" title={t("Retirer")} onClick={() => set({ cols: c.cols.filter((_, k) => k !== i) })}>×</button>
        </div>))}
        <button className="rp-btn" onClick={() => set({ cols: [...(c.cols || []), { path: "" }] })}>＋ {t("Colonne")}</button>
      </>}
    </div>);
  };

  const sourceEditor = (s) => {
    const st = data[s.id], p = (o) => patchSource(s.id, o);
    return (<div className="rp-src" key={s.id}>
      <div className="rp-src-h">
        <input className="rp-src-n" value={s.name} onChange={(e) => p({ name: e.target.value })} />
        <select value={s.kind} onChange={(e) => p({ kind: e.target.value })}>{SOURCE_KINDS.map((k) => <option key={k} value={k}>{t(LBL.src[k])}</option>)}</select>
        <button className="rp-mini" title={t("Retirer cette source")} onClick={() => update((r) => ({ ...r, sources: r.sources.filter((x) => x.id !== s.id), blocks: r.blocks.map((b) => (b.src === s.id ? { ...b, src: "" } : b)) }))}>×</button>
      </div>
      {s.kind === "http" && <div className="rp-ed">
        <Field label={t("Adresse (http / https)")} wide><input value={s.url || ""} onChange={(e) => p({ url: e.target.value })} placeholder="https://api.example.com/v1/stats" /></Field>
        <Field label={t("Certificat de confiance (.pem, facultatif)")} wide><input value={s.ca_file || ""} onChange={(e) => p({ ca_file: e.target.value })} placeholder="/chemin/vers/cert.pem" /></Field>
        <Field label={t("Méthode")}><select value={s.method || "GET"} onChange={(e) => p({ method: e.target.value })}><option>GET</option><option>POST</option></select></Field>
        {s.method === "POST" && <Field label={t("Corps de la requête")} wide><textarea rows="2" value={s.body || ""} onChange={(e) => p({ body: e.target.value })} /></Field>}
        {Object.entries(s.headers || {}).map(([k, v]) => (<div key={k} className="rp-sub-ed">
          <Field label={t("En-tête")}><input value={k} readOnly /></Field>
          <Field label={t("Valeur")}><input value={v} onChange={(e) => p({ headers: { ...s.headers, [k]: e.target.value } })} /></Field>
          <button className="rp-mini" onClick={() => { const h = { ...s.headers }; delete h[k]; p({ headers: h }); }}>×</button>
        </div>))}
        {(s.secret_headers || []).map((k) => (<div key={k} className="rp-sub-ed">
          <Field label={`${t("En-tête secret")} 🔒`}><input value={k} readOnly /></Field>
          <Field label={secrets.includes(k) ? t("Enregistré dans le coffre — saisir pour remplacer") : t("Valeur (stockée dans le coffre)")}>
            <input type="password" disabled={sealed} placeholder={secrets.includes(k) ? "••••••••" : ""} onKeyDown={(e) => { if (e.key === "Enter" && e.target.value) { setSecret(k, e.target.value); e.target.value = ""; } }}
              onBlur={(e) => { if (e.target.value) { setSecret(k, e.target.value); e.target.value = ""; } }} /></Field>
          <button className="rp-mini" disabled={sealed} onClick={() => { setSecret(k, ""); p({ secret_headers: s.secret_headers.filter((x) => x !== k) }); }}>×</button>
        </div>))}
        {sealed && <SealedNotice />}
        <AddHeader t={t} sealed={sealed} onAdd={(name, secret) => (secret ? p({ secret_headers: [...new Set([...(s.secret_headers || []), name])] }) : p({ headers: { ...s.headers, [name]: "" } }))} />
        <div className="rp-hint">{t("Les jetons et clés sont chiffrés dans le coffre, jamais dans le fichier du rapport.")}</div>
      </div>}
      {s.kind === "mcp" && <div className="rp-ed">
        <Field label={t("Outil MCP (lecture seule)")} wide><input value={s.tool || ""} onChange={(e) => p({ tool: e.target.value })} placeholder="prometheus_query" /></Field>
        <Field label={t("Arguments (JSON)")} wide><textarea rows="3" value={s.argsText ?? JSON.stringify(s.args || {}, null, 1)}
          onChange={(e) => { let a = null; try { a = JSON.parse(e.target.value || "{}"); } catch { /* en cours de saisie */ } p({ argsText: e.target.value, ...(a && typeof a === "object" ? { args: a } : {}) }); }} /></Field>
      </div>}
      {s.kind === "sheet" && <div className="rp-ed">
        <Field label={t("Identifiant de la tuile Tableur")} wide><input value={s.sheetId || ""} onChange={(e) => p({ sheetId: e.target.value })} placeholder="sheet-xxxx" /></Field>
        <Field label={t("Nom de la feuille")} wide><input value={s.sheetName || ""} onChange={(e) => p({ sheetName: e.target.value })} /></Field>
        <div className="rp-hint">{t("La 1re ligne de la feuille donne les noms de colonnes.")}</div>
      </div>}
      {s.kind === "paste" && <div className="rp-ed"><Field label={t("JSON ou CSV")} wide><textarea rows="6" value={s.text || ""} onChange={(e) => p({ text: e.target.value })} spellCheck="false" /></Field></div>}
      <div className="rp-src-s">
        <button className="rp-btn" onClick={() => refresh(s.id)}>⟳ {t("Tester / actualiser")}</button>
        {st?.loading && <span className="rp-mut">{t("Chargement…")}</span>}
        {st?.error && <span className="rp-err">{st.error}</span>}{st?.error && <button type="button" className="rp-btn" onClick={openHelp}>{t("Voir l'aide")}</button>}
        {st?.data != null && !st.error && <span className="rp-ok">✓ {t("{n} ligne(s) détectée(s)", { n: rowsOf(st.data, "").length })}</span>}
      </div>
      {st?.data != null && !st.error && <DataExplorer data={st.data} block={rep.blocks.find((b) => b.id === sel) || null} onPatch={(patch) => patchCfg(sel, patch)} t={t} />}
    </div>);
  };

  return (
    <div className={`rp-root${edit ? " editing" : ""}`}>
      <div className="rp-bar">
        <button className={`rp-btn${edit ? " on" : ""}`} onClick={() => setEdit(!edit)}>{edit ? `✓ ${t("Terminer")}` : `✎ ${t("Configurer")}`}</button>
        <button className="rp-btn" onClick={() => refresh()} title={t("Recharger toutes les sources")}>⟳ {t("Actualiser")}</button>
        <button className="rp-btn" onClick={doPrint} title={t("Imprimer ou enregistrer en PDF")}>🖨 {t("Imprimer")}</button>
        {edit && <>
          <select className="rp-btn" value="" onChange={(e) => { if (e.target.value) addBlock(e.target.value); }}><option value="">＋ {t("Bloc")}</option>{BLOCK_TYPES.map((b) => <option key={b} value={b}>{t(TYPE_LABEL[b])}</option>)}</select>
          <button className="rp-btn" onClick={() => loadDemo()} title={t("Remplace le rapport par un exemple complet")}>{t("Exemple ventes")}</button>
          <button className="rp-btn" onClick={() => loadDemo(opsReport)} title={t("Remplace le rapport par un exemple complet")}>{t("Exemple informatique")}</button>
        </>}
        <span className="rp-grow" />
        <span className="rp-mut rp-every" title={t("Fréquence d'actualisation (Options)")}>{every ? t("actualisé {d}", { d: everyLabel(every, t) }) : t("actualisation manuelle")}{lastAt ? ` · ${new Date(lastAt).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}` : ""}</span>
        <span className="rp-mut">{saved === "…" ? t("enregistrement…") : saved === "err" ? t("échec d'enregistrement") : saved === "ok" ? "✓" : ""}</span>
      </div>
      <div className="rp-main">
        <div className="rp-scroll">
          <div ref={pageRef} className={`rp ${rep.style === "paper" ? "paper" : "themed"}`} style={style}>
            {(rep.title || edit) && <header className="rp-head">
              {edit ? <><input className="rp-title-in" value={rep.title} placeholder={t("Titre du rapport")} onChange={(e) => update((r) => ({ ...r, title: e.target.value }))} />
                <input className="rp-sub-in" value={rep.subtitle} placeholder={t("Sous-titre")} onChange={(e) => update((r) => ({ ...r, subtitle: e.target.value }))} /></>
                : <><h2>{rep.title}</h2>{rep.subtitle && <p>{rep.subtitle}</p>}</>}
            </header>}
            {!rep.blocks.length && <div className="rp-empty rp-welcome"><p>{t("Ce rapport est vide. Ajoutez des sources de données (API, MCP, feuille, JSON) puis des blocs.")}</p>
              <button className="rp-btn" onClick={() => { setEdit(true); setTab("sources"); }}>{t("Configurer")}</button> <button className="rp-btn" onClick={() => loadDemo()}>{t("Exemple ventes")}</button> <button className="rp-btn" onClick={() => loadDemo(opsReport)}>{t("Exemple informatique")}</button></div>}
            {stale.length > 0 && <div className="rp-warn" role="status">{t("Un service n'a pas répondu : les dernières données reçues restent affichées. Nouvel essai automatique dans 2 minutes.")} <span className="rp-mut">{stale.map((s) => `${s.name} : ${data[s.id].error}`).join(" · ").slice(0, 220)}</span></div>}
            <div className="rp-grid">
              {rep.blocks.map((b, i) => {
                const R = RENDERERS[b.type], st = data[b.src];
                return (<section key={b.id} className={`rp-card t-${b.type}${sel === b.id && edit ? " sel" : ""}`} style={{ gridColumn: `span ${b.span || 6}` }}
                  onClick={() => (edit ? (setSel(b.id), setTab("blocks")) : openBlock(b))} title={edit ? t("Cliquer pour configurer") : t("Cliquer pour voir les données")}>
                  {b.title && <h3 className="rp-ct">{b.title}</h3>}
                  {b.type !== "kpi" && b.sub && <div className="rp-sub">{b.sub}</div>}
                  {st?.error && !st.data ? <NetError error={st.error}><div className="rp-err">{st.error}</div></NetError>
                    : !b.src ? <div className="rp-empty">{t("Choisissez une source.")}</div>
                      : st?.data == null ? <div className="rp-empty">{t("Chargement…")}</div>
                        : <R block={b} rows={blockRows(b)} loc={locale} t={t} />}
                  {edit && <div className="rp-x" onClick={(e) => e.stopPropagation()}>
                    <button disabled={!i} onClick={() => move(b.id, -1)} title={t("Monter")}>▲</button>
                    <button disabled={i === rep.blocks.length - 1} onClick={() => move(b.id, 1)} title={t("Descendre")}>▼</button>
                    <button onClick={() => remove(b.id)} title={t("Supprimer ce bloc")}>×</button>
                  </div>}
                </section>);
              })}
            </div>
          </div>
        </div>
        {edit && <aside className="rp-side">
          <div className="rp-tabs"><button className={tab === "blocks" ? "on" : ""} onClick={() => setTab("blocks")}>{t("Bloc")}</button><button className={tab === "sources" ? "on" : ""} onClick={() => setTab("sources")}>{t("Sources")} ({rep.sources.length})</button><button className={tab === "opts" ? "on" : ""} onClick={() => setTab("opts")}>{t("Options")}</button><button type="button" className="rp-help" onClick={openHelp} title={t("Ouvrir l'aide : configurer une API, lire les données reçues, choisir un graphique")}>? {t("Aide")}</button></div>
          <div className="rp-side-b">
            {tab === "blocks" && (selected ? blockEditor(selected) : <div className="rp-hint">{t("Cliquez sur un bloc du rapport pour le configurer, ou ajoutez-en un avec « ＋ Bloc ».")}</div>)}
            {tab === "sources" && <>{rep.sources.map(sourceEditor)}<div className="rp-add">{SOURCE_KINDS.map((k) => <button key={k} className="rp-btn" onClick={() => addSource(k)}>＋ {t(LBL.src[k])}</button>)}</div></>}
            {tab === "opts" && <div className="rp-ed">
              <div className="rp-f wide"><span>{t("Style visuel (n'agit que sur l'habillage, jamais sur les données)")}</span>
                <div className="rp-styles">{REPORT_STYLES.map((x) => (
                  <button key={x.id} type="button" className={`rp-sty${styleOf(rep) === x.id ? " on" : ""}`} onClick={() => update((r) => ({ ...r, style: x.style, accent: x.accent.slice() }))} title={t(x.label)}>
                    <span className="rp-sty-dots">{x.accent.map((c) => <i key={c} style={{ background: c }} />)}</span>{t(x.label)}
                  </button>))}</div></div>
              <Field label={t("Style")}><select value={rep.style} onChange={(e) => update((r) => ({ ...r, style: e.target.value }))}><option value="themed">{t("Thème du Dashboard")}</option><option value="paper">{t("Papier clair")}</option></select></Field>
              <Field label={t("Actualisation automatique")}><select value={customOn ? "custom" : refreshMode(rep)} onChange={(e) => {
                const v = e.target.value; setCustomOn(v === "custom");
                update((r) => ({ ...r, refresh: v === "default" ? null : v === "manual" ? 0 : v === "custom" ? (Number(r.refresh) > 0 ? Number(r.refresh) : 180) : Number(v) }));
              }}>
                <option value="default">{t("Réglage du Dashboard ({n} min)", { n: dflt })}</option>
                <option value="5">{t("Toutes les 5 minutes")}</option><option value="15">{t("Toutes les 15 minutes")}</option><option value="30">{t("Toutes les 30 minutes")}</option>
                <option value="60">{t("Toutes les heures")}</option><option value="240">{t("Toutes les 4 heures")}</option><option value="1440">{t("Tous les jours")}</option>
                <option value="manual">{t("Manuelle (bouton Actualiser)")}</option><option value="custom">{t("Autre durée…")}</option>
              </select></Field>
              {(customOn || refreshMode(rep) === "custom") && <Field label={t("Toutes les … minutes")}><input type="number" min="1" max={REFRESH_MAX} value={refreshText ?? (rep.refresh ?? "")}
                onChange={(e) => { const txt = e.target.value; setRefreshText(txt); const n = Math.round(+txt); if (txt !== "" && n >= 1) update((r) => ({ ...r, refresh: Math.min(REFRESH_MAX, n) })); }}
                onBlur={() => setRefreshText(null)} /></Field>}
              <div className="rp-hint">{t("Sans réglage propre, le rapport suit l'actualisation par défaut du Dashboard. Vous pouvez saisir n'importe quelle durée.")}</div>
              <div className="rp-colors">{rep.accent.map((c, i) => <label key={i} title={`${t("Couleur")} ${i + 1}`}><input type="color" value={c} onChange={(e) => update((r) => ({ ...r, accent: r.accent.map((x, k) => (k === i ? e.target.value : x)) }))} /></label>)}</div>
              <div className="rp-hint">{t("Vous pouvez ensuite changer chaque couleur librement. L'impression utilise toujours le fond clair.")}</div>
            </div>}
          </div>
        </aside>}
      </div>
    </div>
  );
}

function AddHeader({ t, onAdd, sealed }) {
  const [name, setName] = useState(""), [secret, setSecret] = useState(true);
  const ok = /^[A-Za-z0-9-]{1,64}$/.test(name);
  return (<div className="rp-sub-ed">
    <Field label={t("Nouvel en-tête")}><input value={name} onChange={(e) => setName(e.target.value)} placeholder="Authorization" /></Field>
    <label className="rp-chk"><input type="checkbox" checked={secret} onChange={(e) => setSecret(e.target.checked)} />{t("secret")}</label>
    <button className="rp-btn" disabled={!ok || (secret && sealed)} onClick={() => { onAdd(name, secret); setName(""); }}>＋</button>
  </div>);
}

```

<!-- FILE: frontend/src/SearchPalette.jsx sha256=21b83f764fbd13b45306048ddab6a691653f0e1846f547e139f29133e23e63d9 -->
```jsx
import { useEffect, useMemo, useRef, useState } from "react";
import { getSkills, vault } from "./api.js";
import { useT } from "./i18n.jsx";

// Recherche globale (Ctrl+K / Cmd+K) : tuiles ouvertes, nouvelles tuiles, MCP, pages web, Skills et secrets du coffre
// (nom / URL / identifiant seulement, jamais de mot de passe). Entrée exécute le résultat, ↑ ↓ naviguent, Échap ferme.
const NEW_TILES = [
  ["note", "Note"], ["calc", "Calculatrice"], ["sheet", "Tableur"], ["chat", "Chat LLM"], ["report", "Rapport"], ["weather", "Météo"], ["clock", "Horloge"], ["launcher", "Lanceur"], ["mail", "Client mail"],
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

<!-- FILE: frontend/src/SheetTile.jsx sha256=bfa7412e3d448c2ca150fa03a582144a3d71bd20834d97cff42f1b27c20fc9c8 -->
```jsx
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { API, excelApi } from "./api.js";
import { demoWorkbook } from "./sheet/demo.js";
import { useI18n } from "./i18n.jsx";
import DataChart from "./DataChart.jsx";
import XChart from "./XChart.jsx";
import ChartWizard from "./ChartWizard.jsx";
import { fnList, FN_CATEGORIES } from "./sheet/fnlist.js";
import { Soft } from "./Boundary.jsx";
import {
  addr, colName, parseAddr, makeEvaluator, setTextLocale, display, emptySheet, emptyWorkbook, usedBounds, currentRegion, shiftFormula, adjustFormula,
  renameSheetInFormula, isErr, colIndex, NUMBER_FORMATS, FUNCTIONS, MAX_ROWS, MAX_COLS, parseLiteral, parseCsv, toCsv,
} from "./sheet/engine.js";
import { run as runAction, setHidden, autoWidth } from "./sheet/actions.js";
import { LIMITS, countCells, undoDepth, capCells, level } from "./sheet/memory.js";
import { importFile, exportXlsxBytes, exportCsv, exportJson } from "./sheet/files.js";

// Tableur : formules (≈ 90 fonctions, noms français ou anglais), formats, graphiques (DataChart), import / export Excel, LibreOffice, CSV.
// Le classeur est enregistré par la Gateway (gateway/data/sheets/<id>.json), jamais dans le DOM ni envoyé ailleurs.

const ROW_H = 24, HEAD_W = 46, COL_W = 96, BUFFER = 3;
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const norm = (a, b) => ({ r1: Math.min(a.r, b.r), r2: Math.max(a.r, b.r), c1: Math.min(a.c, b.c), c2: Math.max(a.c, b.c) });

export default function SheetTile({ sheetId, demo }) {
  const { t, locale } = useI18n();
  const [wb, setWb] = useState(() => (demo ? demoWorkbook(t) : null));
  const [loadErr, setLoadErr] = useState(null);
  const [saved, setSaved] = useState("");
  const [anchor, setAnchor] = useState({ r: 0, c: 0 });
  const [focus, setFocus] = useState({ r: 0, c: 0 });
  const [edit, setEdit] = useState(null); // {text, from: "cell" | "bar"}
  const [view, setView] = useState({ top: 0, left: 0, w: 600, h: 300 });
  const [msg, setMsg] = useState("");
  const [showCharts, setShowCharts] = useState(false);
  const [wizard, setWizard] = useState(null); // {idx|null, initial|null, range}
  const [chDrag, setChDrag] = useState(null); // déplacement / redimensionnement d'un graphique {i, left, top, w, h}
  const [fnq, setFnq] = useState({ q: "", cat: "Toutes" });
  const [menu, setMenu] = useState(null); // "export" | "fn" | "tools"
  const [ctxMenu, setCtxMenu] = useState(null); // { x, y, kind: "cell" | "row" | "col" }
  const undo = useRef([]), redo = useRef([]), clip = useRef(null), gridRef = useRef(null), fileRef = useRef(null), dirty = useRef(false), wbRef = useRef(null), editRef = useRef(null);

  // Chargement : on ne sauvegarde jamais avant d'avoir lu (sinon on écraserait le classeur).
  useEffect(() => {
    if (demo) return undefined;
    let off = false, tries = 0;
    const load = () => fetch(`${API}/api/sheets/${encodeURIComponent(sheetId)}`).then((r) => r.json()).then((j) => { if (!off) setWb(j && Array.isArray(j.sheets) && j.sheets.length ? j : emptyWorkbook()); })
      .catch(() => { if (off) return; if (++tries < 30) setTimeout(load, 2000); else setLoadErr(true); });
    load();
    return () => { off = true; };
  }, [sheetId, demo]);
  wbRef.current = wb;
  editRef.current = edit;

  const flush = useCallback((keep) => {
    if (demo || !dirty.current || !wbRef.current) return Promise.resolve();
    return fetch(`${API}/api/sheets/${encodeURIComponent(sheetId)}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(wbRef.current), keepalive: !!keep })
      .then((r) => { if (!r.ok) throw new Error(); dirty.current = false; setSaved("ok"); }).catch(() => { setSaved("err"); setTimeout(() => flush(), 2000); });
  }, [sheetId, demo]);
  useEffect(() => { if (!wb || !dirty.current) return; setSaved("…"); const id = setTimeout(() => flush(), 700); return () => clearTimeout(id); }, [wb, flush]);
  useEffect(() => { const f = () => flush(true); window.addEventListener("beforeunload", f); return () => { window.removeEventListener("beforeunload", f); f(); }; }, [flush]);

  const si = wb ? Math.min(wb.active || 0, wb.sheets.length - 1) : 0;
  const sh = wb?.sheets[si];
  const ev = useMemo(() => { setTextLocale(locale); return wb ? makeEvaluator(wb) : null; }, [wb, locale]);

  // Modification du classeur : l'ancien état part dans la pile d'annulation (les objets cellule ne sont jamais modifiés sur place).
  const commit = useCallback((fn, opts = {}) => {
    const cur = wbRef.current; if (!cur) return;
    const next = { ...cur, sheets: cur.sheets.slice() };
    const i = Math.min(cur.active || 0, cur.sheets.length - 1);
    next.sheets[i] = { ...cur.sheets[i], cells: { ...cur.sheets[i].cells } };
    const r = fn(next, next.sheets[i], i); if (r === false) return;
    undo.current.push(cur); const keep = undoDepth(Object.keys(cur.sheets[i].cells).length); while (undo.current.length > keep) undo.current.shift(); redo.current = [];
    dirty.current = true; setWb(next);
    void opts;
  }, []);
  const doUndo = () => { const p = undo.current.pop(); if (!p) return; redo.current.push(wbRef.current); dirty.current = true; setWb(p); };
  const doRedo = () => { const p = redo.current.pop(); if (!p) return; undo.current.push(wbRef.current); dirty.current = true; setWb(p); };

  const colW = (c) => sh?.colW?.[colName(c)] || COL_W;
  const sel = norm(anchor, focus);
  const cellAt = (r, c) => sh?.cells[addr(r, c)];
  const setRaw = (s, r, c, v) => { const k = addr(r, c), old = s.cells[k]; if ((v === "" || v == null) && !(old && old.s)) delete s.cells[k]; else s.cells[k] = { ...old, v: v ?? "" }; };
  const patchStyle = (s, r, c, p) => { const k = addr(r, c), old = s.cells[k] || { v: "" }; const st = { ...old.s, ...p }; for (const x of Object.keys(st)) if (st[x] == null || st[x] === "" || st[x] === 0) delete st[x]; s.cells[k] = { ...old, s: Object.keys(st).length ? st : undefined }; if (!s.cells[k].s) { delete s.cells[k].s; if (s.cells[k].v === "") delete s.cells[k]; } };
  const eachSel = (fn) => { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) fn(r, c); };

  // ---- géométrie / fenêtrage ----
  const offsets = useMemo(() => { const o = [0]; for (let c = 0; c < MAX_COLS; c++) o.push(o[c] + (sh?.colW?.[colName(c)] || COL_W)); return o; }, [sh?.colW]);
  const nRows = Math.min(MAX_ROWS, Math.max(100, usedBounds(sh || { cells: {} }).rows + 40));
  const c1 = Math.max(0, offsets.findIndex((x) => x > view.left) - 1 - BUFFER), c2 = Math.min(MAX_COLS - 1, (offsets.findIndex((x) => x > view.left + view.w) + BUFFER) || MAX_COLS - 1);
  const rowOff = useMemo(() => { const o = [0]; for (let r = 0; r < nRows; r++) o.push(o[r] + (sh?.rowH?.[r] || ROW_H)); return o; }, [sh?.rowH, nRows]);
  const rowAt = (y) => { let lo = 0, hi = nRows; while (lo < hi) { const m = (lo + hi) >> 1; if (rowOff[m + 1] <= y) lo = m + 1; else hi = m; } return lo; };
  const r1 = Math.max(0, rowAt(view.top) - BUFFER), r2 = Math.min(nRows - 1, rowAt(view.top + view.h) + BUFFER);
  const rowH = (r) => rowOff[r + 1] - rowOff[r];
  const rect = (rg) => { const [a, b] = rg.split(":"), p = parseAddr(a), q = parseAddr(b || a); return p && q ? norm(p, q) : null; };
  // Cellules fusionnées : ancre -> étendue ; cellules couvertes ignorées.
  const mergeInfo = useMemo(() => { const anchors = new Map(), covered = new Set(); for (const m of sh?.merges || []) { const R = rect(m); if (!R) continue; anchors.set(addr(R.r1, R.c1), R); for (let r = R.r1; r <= Math.min(R.r2, R.r1 + 300); r++) for (let c = R.c1; c <= Math.min(R.c2, R.c1 + 300); c++) if (r !== R.r1 || c !== R.c1) covered.add(addr(r, c)); } return { anchors, covered }; }, [sh?.merges]); // eslint-disable-line react-hooks/exhaustive-deps
  const cfRules = useMemo(() => (sh?.cf || []).map((x) => ({ ...x, rects: x.ranges.map(rect).filter(Boolean) })).filter((x) => x.rects.length), [sh?.cf]); // eslint-disable-line react-hooks/exhaustive-deps
  const dvRules = useMemo(() => (sh?.dv || []).map((x) => ({ ...x, rects: x.ranges.map(rect).filter(Boolean) })), [sh?.dv]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const el = gridRef.current; if (!el) return; const f = () => setView({ top: el.scrollTop, left: el.scrollLeft, w: el.clientWidth, h: el.clientHeight }); f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect(); }, [wb === null]);
  const reveal = (r, c) => {
    const el = gridRef.current; if (!el) return;
    const top = rowOff[r], left = offsets[c], bot = rowOff[r + 1], right = left + colW(c);
    if (top < el.scrollTop) el.scrollTop = top; else if (bot > el.scrollTop + el.clientHeight - ROW_H) el.scrollTop = bot - el.clientHeight + ROW_H;
    if (left < el.scrollLeft) el.scrollLeft = left; else if (right > el.scrollLeft + el.clientWidth - HEAD_W) el.scrollLeft = right - el.clientWidth + HEAD_W;
  };
  const moveTo = (r, c, extend) => {
    r = Math.max(0, Math.min(MAX_ROWS - 1, r)); c = Math.max(0, Math.min(MAX_COLS - 1, c));
    setFocus({ r, c }); if (!extend) setAnchor({ r, c }); reveal(r, c);
  };

  // ---- édition ----
  const rawOf = (r, c) => { const v = cellAt(r, c)?.v; return v == null ? "" : String(v); };
  const startEdit = (text, from = "cell") => setEdit({ text: text ?? rawOf(focus.r, focus.c), from });
  const finishEdit = (apply, dr = 0, dc = 0) => {
    const e = editRef.current; editRef.current = null;
    if (e && apply) {
      const { r, c } = focus, text = e.text;
      commit((_, s) => { setRaw(s, r, c, text); });
    }
    setEdit(null);
    if (dr || dc) moveTo(focus.r + dr, focus.c + dc, false);
    setTimeout(() => gridRef.current?.focus(), 0);
  };
  const formulaMode = edit && edit.text.startsWith("=") && /[=(,;+\-*/^&<>:]$/.test(edit.text);
  const insertRef = (text) => setEdit((e) => ({ ...e, text: e.text + text }));

  // ---- presse-papiers ----
  const selTsv = () => { const rows = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) { const v = ev.value(si, r, c); row.push(v == null ? "" : isErr(v) ? v.code : display(v, cellAt(r, c)?.s, locale)); } rows.push(row.join("\t")); } return rows.join("\n"); };
  const doCopy = (e, cut) => {
    if (edit) return;
    e.preventDefault();
    const cells = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) row.push(cellAt(r, c) || null); cells.push(row); }
    const tsv = selTsv(); clip.current = { cells, r: sel.r1, c: sel.c1, tsv };
    e.clipboardData.setData("text/plain", tsv);
    if (cut) commit((_, s) => eachSel((r, c) => { const o = s.cells[addr(r, c)]; if (o) { if (o.s) s.cells[addr(r, c)] = { ...o, v: "" }; else delete s.cells[addr(r, c)]; } }));
  };
  const doPaste = (e) => {
    if (edit) return;
    e.preventDefault();
    const txt = e.clipboardData.getData("text/plain");
    const own = clip.current && clip.current.tsv === txt;
    const { r, c } = { r: sel.r1, c: sel.c1 };
    commit((_, s) => {
      if (own) {
        clip.current.cells.forEach((row, i) => row.forEach((cell, j) => {
          const k = addr(r + i, c + j);
          if (!cell) { delete s.cells[k]; return; }
          const v = typeof cell.v === "string" && cell.v[0] === "=" ? shiftFormula(cell.v, r - clip.current.r, c - clip.current.c) : cell.v;
          s.cells[k] = { ...cell, v };
        }));
      } else {
        const rows = txt.replace(/\r/g, "").replace(/\n$/, "").split("\n").map((l) => l.split("\t"));
        rows.forEach((row, i) => row.forEach((v, j) => setRaw(s, r + i, c + j, v)));
      }
    });
  };
  const fill = (dr, dc) => commit((_, s) => {
    if (dr) for (let c = sel.c1; c <= sel.c2; c++) { const src = s.cells[addr(sel.r1, c)]; for (let r = sel.r1 + 1; r <= sel.r2; r++) { if (src) s.cells[addr(r, c)] = { ...src, v: typeof src.v === "string" && src.v[0] === "=" ? shiftFormula(src.v, r - sel.r1, 0) : src.v }; else delete s.cells[addr(r, c)]; } }
    if (dc) for (let r = sel.r1; r <= sel.r2; r++) { const src = s.cells[addr(r, sel.c1)]; for (let c = sel.c1 + 1; c <= sel.c2; c++) { if (src) s.cells[addr(r, c)] = { ...src, v: typeof src.v === "string" && src.v[0] === "=" ? shiftFormula(src.v, 0, c - sel.c1) : src.v }; else delete s.cells[addr(r, c)]; } }
  });

  const style = (p) => commit((_, s) => eachSel((r, c) => patchStyle(s, r, c, p)));
  const toggle = (k) => style({ [k]: cellAt(focus.r, focus.c)?.s?.[k] ? 0 : 1 });

  // ---- structure : lignes / colonnes ----
  const adjustAll = (n0, axis, at, n) => {
    const name = wbRef.current.sheets[si].name;
    n0.sheets.forEach((s, i) => { if (i === si) return; s.cells = { ...s.cells }; for (const [k, cell] of Object.entries(s.cells)) if (typeof cell.v === "string" && cell.v[0] === "=") s.cells[k] = { ...cell, v: adjustFormula(cell.v, axis, at, n, s.name, name) }; });
  };
  const shiftCells = (axis, at, n) => commit((nb, s) => {
    const out = {};
    for (const [k, cell] of Object.entries(s.cells)) {
      const p = parseAddr(k); const v = axis === "r" ? p.r : p.c;
      let nv = v; if (v >= at) { if (n < 0 && v < at - n) continue; nv = v + n; }
      let cc = cell; if (typeof cell.v === "string" && cell.v[0] === "=") cc = { ...cell, v: adjustFormula(cell.v, axis, at, n, s.name, s.name) };
      out[axis === "r" ? addr(nv, p.c) : addr(p.r, nv)] = cc;
    }
    s.cells = out; adjustAll(nb, axis, at, n);
  });
  const insRow = () => shiftCells("r", sel.r1, sel.r2 - sel.r1 + 1), delRow = () => shiftCells("r", sel.r1, -(sel.r2 - sel.r1 + 1));
  const insCol = () => shiftCells("c", sel.c1, sel.c2 - sel.c1 + 1), delCol = () => shiftCells("c", sel.c1, -(sel.c2 - sel.c1 + 1));

  const sortSel = (dir) => commit((_, s) => {
    let reg = sel.r1 === sel.r2 ? currentRegion(s, focus.r, focus.c) : sel; if (!reg) return false;
    reg = reg.r1 != null ? reg : sel;
    const col = focus.c, num = (v) => (typeof v === "number" ? v : null);
    const valOf = (r) => ev.value(si, r, col);
    const first = valOf(reg.r1), second = reg.r2 > reg.r1 ? valOf(reg.r1 + 1) : null;
    const header = typeof first === "string" && num(second) != null;
    const rows = []; for (let r = reg.r1 + (header ? 1 : 0); r <= reg.r2; r++) rows.push(r);
    const sorted = [...rows].sort((a, b) => { const x = valOf(a), y = valOf(b); const ex = x == null || x === "", ey = y == null || y === ""; if (ex || ey) return ex - ey; const d = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), locale, { numeric: true }); return dir * d; });
    const old = rows.map((r) => { const o = {}; for (let c = reg.c1; c <= reg.c2; c++) o[c] = s.cells[addr(r, c)]; return o; });
    sorted.forEach((src, i) => { for (let c = reg.c1; c <= reg.c2; c++) { const cell = old[rows.indexOf(src)][c], k = addr(rows[i], c); if (cell) s.cells[k] = cell; else delete s.cells[k]; } });
  });

  // ---- actions sur la sélection (menu Outils, clic droit) ----
  const act = (id, a1, a2) => commit((_, s) => runAction(id, s, sel, { val: (r, c) => ev.value(si, r, c), arg: a1, arg2: a2, parseLiteral, shiftFormula, colName, addr }));
  const ask = (label, def = "") => { const v = window.prompt(t(label), def); return v == null ? null : v; };
  const doAsk = (id, label, def, label2, def2) => { const a = ask(label, def); if (a == null) return; let b; if (label2) { b = ask(label2, def2); if (b == null) return; } act(id, a, b); };
  const hideSel = (axis, hide) => commit((_, s) => { const r = axis === "c" ? [sel.c1, sel.c2] : [sel.r1, sel.r2]; setHidden(s, axis, Array.from({ length: r[1] - r[0] + 1 }, (_x, i) => r[0] + i), hide, colName); });
  const showAll = () => commit((_, s) => { setHidden(s, "c", Object.keys(s.hid?.c || {}).concat(Object.keys(s.colW || {}).filter((k) => s.colW[k] === 1)).map((k) => colIndex(k)), false, colName); setHidden(s, "r", Object.keys(s.hid?.r || {}).concat(Object.keys(s.rowH || {}).filter((k) => s.rowH[k] === 1)).map(Number), false, colName); });
  const sizeSel = (axis) => { const cur = axis === "c" ? colW(sel.c1) : rowH(sel.r1); const v = parseInt(ask(axis === "c" ? "Largeur de colonne (pixels)" : "Hauteur de ligne (pixels)", String(Math.round(cur))), 10); if (!(v >= 4 && v <= 800)) return; commit((_, s) => { if (axis === "c") { s.colW = { ...(s.colW || {}) }; for (let c = sel.c1; c <= sel.c2; c++) s.colW[colName(c)] = v; } else { s.rowH = { ...(s.rowH || {}) }; for (let r = sel.r1; r <= sel.r2; r++) s.rowH[r] = v; } }); };
  const autoFit = () => commit((_, s) => { s.colW = { ...(s.colW || {}) }; for (let c = sel.c1; c <= sel.c2; c++) { const tx = []; for (let r = 0; r < nRows; r++) { const o = s.cells[addr(r, c)]; if (!o) continue; const v = ev.value(si, r, c); tx.push(v == null ? "" : isErr(v) ? v.code : display(v, o.s, locale)); } s.colW[colName(c)] = autoWidth(tx); } });
  const insRowBelow = () => shiftCells("r", sel.r2 + 1, sel.r2 - sel.r1 + 1), insColRight = () => shiftCells("c", sel.c2 + 1, sel.c2 - sel.c1 + 1);
  const dupRow = () => { const n = sel.r2 - sel.r1 + 1; shiftCells("r", sel.r2 + 1, n); setTimeout(() => commit((_, s) => { for (let i = 0; i < n; i++) for (let c = 0; c < MAX_COLS; c++) { const o = s.cells[addr(sel.r1 + i, c)]; if (o) s.cells[addr(sel.r2 + 1 + i, c)] = { ...o, v: typeof o.v === "string" && o.v[0] === "=" ? shiftFormula(o.v, n, 0) : o.v }; } }), 0); };
  const TOOLS = [
    ["Lignes et colonnes", [["Insérer une ligne au-dessus", insRow], ["Insérer une ligne en dessous", insRowBelow], ["Insérer une colonne à gauche", insCol], ["Insérer une colonne à droite", insColRight],
      ["Supprimer les lignes", delRow], ["Supprimer les colonnes", delCol], ["Dupliquer la ligne", dupRow], ["Masquer les lignes", () => hideSel("r", true)], ["Masquer les colonnes", () => hideSel("c", true)],
      ["Afficher lignes et colonnes masquées", showAll], ["Largeur de colonne…", () => sizeSel("c")], ["Hauteur de ligne…", () => sizeSel("r")], ["Ajuster la largeur au contenu", autoFit]]],
    ["Nombres", [["Partie entière (INT)", () => act("int")], ["Tronquer (TRUNC)", () => act("trunc")], ["Arrondir…", () => doAsk("round", "Nombre de décimales", "0")], ["Arrondir au supérieur…", () => doAsk("roundup", "Nombre de décimales", "0")],
      ["Arrondir à l'inférieur…", () => doAsk("rounddown", "Nombre de décimales", "0")], ["Valeur absolue (ABS)", () => act("abs")], ["Changer le signe", () => act("neg")], ["Multiplier par…", () => doAsk("mul", "Multiplier par", "1")],
      ["Ajouter…", () => doAsk("add", "Ajouter", "0")], ["Diviser par 100 (%)", () => act("percent")], ["Texte → nombre", () => act("tonum")], ["Nombre → texte", () => act("totext")]]],
    ["Texte", [["MAJUSCULES", () => act("upper")], ["minuscules", () => act("lower")], ["Initiales en Majuscules", () => act("proper")], ["Supprimer les espaces en trop", () => act("trim")], ["Supprimer les caractères non imprimables", () => act("clean")],
      ["Retirer les accents", () => act("noaccent")], ["Ajouter un préfixe…", () => doAsk("prefix", "Préfixe")], ["Ajouter un suffixe…", () => doAsk("suffix", "Suffixe")], ["Rechercher / remplacer…", () => doAsk("replace", "Rechercher", "", "Remplacer par", "")],
      ["Concaténer les colonnes (formule à droite)…", () => doAsk("concat", "Séparateur entre les valeurs", " ")], ["Scinder en colonnes…", () => doAsk("split", "Séparateur", ",")]]],
    ["Données", [["Trier A→Z", () => sortSel(1)], ["Trier Z→A", () => sortSel(-1)], ["Supprimer les doublons", () => act("dedupe")], ["Supprimer les lignes vides", () => act("rmblank")], ["Transposer", () => act("transpose")],
      ["Série linéaire (recopie incrémentée)", () => act("series")], ["Formules → valeurs", () => act("tovalue")]]],
    ["Totaux", [["Somme", () => act("autosum", "SUM")], ["Moyenne", () => act("autosum", "AVERAGE")], ["Nombre", () => act("autosum", "COUNT")], ["Minimum", () => act("autosum", "MIN")], ["Maximum", () => act("autosum", "MAX")], ["Somme par ligne et par colonne", () => act("autosum", "SUM", "rows")]]],
    ["Effacer", [["Effacer le contenu", () => act("clear")], ["Effacer la mise en forme", () => act("clearfmt")], ["Tout effacer", () => act("clearall")]]],
  ];
  const ctxItems = (kind) => (kind === "row" ? ["Insérer une ligne au-dessus", "Insérer une ligne en dessous", "Supprimer les lignes", "Dupliquer la ligne", "Masquer les lignes", "Hauteur de ligne…", "Afficher lignes et colonnes masquées"]
    : kind === "col" ? ["Insérer une colonne à gauche", "Insérer une colonne à droite", "Supprimer les colonnes", "Masquer les colonnes", "Largeur de colonne…", "Ajuster la largeur au contenu", "Afficher lignes et colonnes masquées", "Trier A→Z", "Trier Z→A"]
    : ["Insérer une ligne au-dessus", "Insérer une colonne à gauche", "Supprimer les lignes", "Supprimer les colonnes", "Effacer le contenu", "Effacer la mise en forme", "Supprimer les doublons", "Texte → nombre", "Formules → valeurs", "Trier A→Z", "Trier Z→A"]);
  const toolFn = (label) => TOOLS.flatMap((g) => g[1]).find((x) => x[0] === label)?.[1];
  const openCtx = (e, kind, r, c) => {
    e.preventDefault(); e.stopPropagation();
    const inside = r >= sel.r1 && r <= sel.r2 && c >= sel.c1 && c <= sel.c2 && (kind === "cell" || (kind === "row" ? sel.c1 === 0 && sel.c2 >= usedBounds(sh).cols - 1 : sel.r1 === 0));
    if (!inside) { if (kind === "row") { setAnchor({ r, c: 0 }); setFocus({ r, c: Math.max(0, usedBounds(sh).cols - 1) }); } else if (kind === "col") { setAnchor({ r: 0, c }); setFocus({ r: Math.max(0, usedBounds(sh).rows - 1), c }); } else { setAnchor({ r, c }); setFocus({ r, c }); } }
    const box = e.currentTarget.closest(".sheet")?.getBoundingClientRect() || { left: 0, top: 0 };
    setCtxMenu({ x: Math.max(0, e.clientX - box.left), y: Math.max(0, e.clientY - box.top), kind });
  };

  // ---- feuilles ----
  const setActive = (i) => { setWb((w) => ({ ...w, active: i })); dirty.current = true; setAnchor({ r: 0, c: 0 }); setFocus({ r: 0, c: 0 }); setEdit(null); };
  const addSheet = () => commit((nb) => { let n = nb.sheets.length + 1; while (nb.sheets.some((s) => s.name === `Feuille ${n}`)) n++; nb.sheets.push(emptySheet(`Feuille ${n}`)); nb.active = nb.sheets.length - 1; });
  const renameSheet = (i) => {
    const old = wb.sheets[i].name, name = (window.prompt(t("Nom de la feuille"), old) || "").trim().slice(0, 31);
    if (!name || name === old || wb.sheets.some((s, j) => j !== i && s.name.toLowerCase() === name.toLowerCase()) || /[[\]:*?/\\]/.test(name)) return;
    commit((nb) => { nb.sheets[i] = { ...nb.sheets[i], name }; nb.sheets.forEach((s, j) => { s.cells = { ...s.cells }; for (const [k, cell] of Object.entries(s.cells)) if (typeof cell.v === "string" && cell.v[0] === "=") s.cells[k] = { ...cell, v: renameSheetInFormula(cell.v, old, name) }; void j; }); });
  };
  const delSheet = (i) => { if (wb.sheets.length < 2 || !window.confirm(t("Supprimer la feuille « {name} » ?", { name: wb.sheets[i].name }))) return; commit((nb) => { nb.sheets.splice(i, 1); nb.active = Math.min(nb.active || 0, nb.sheets.length - 1); }); };

  // ---- graphiques ----
  const rangeRows = (rg) => {
    const m = /^\s*(?:'?([^'!]+)'?!)?\$?([A-Za-z]+\$?\d+)(?::\$?([A-Za-z]+\$?\d+))?\s*$/.exec(rg || ""); if (!m) return [];
    const a = parseAddr(m[2]), b = parseAddr(m[3] || m[2]); if (!a || !b) return [];
    const si = m[1] ? ev.sheetIdx(m[1]) : wb.active || 0; if (si < 0) return [];
    const R = norm(a, b), head = [];
    for (let c = R.c1; c <= R.c2; c++) { const v = ev.value(si, R.r1, c); head.push(v == null || v === "" ? colName(c) : String(isErr(v) ? v.code : v)); }
    const rows = [];
    for (let r = R.r1 + 1; r <= R.r2 && rows.length < 500; r++) { const o = {}; head.forEach((h, j) => { const v = ev.value(si, r, R.c1 + j); if (v != null && v !== "") o[h] = isErr(v) ? v.code : String(v); }); if (Object.keys(o).length) rows.push(o); }
    return rows;
  };
  const addChart = () => {
    const reg = sel.r1 === sel.r2 && sel.c1 === sel.c2 ? currentRegion(sh, focus.r, focus.c) : sel;
    const rg = reg ? `${addr(reg.r1, reg.c1)}:${addr(reg.r2, reg.c2)}` : "A1:B10";
    setWizard({ idx: null, initial: null, range: rg, at: reg ? { r: reg.r2 + 2, c: reg.c1 } : { r: focus.r + 1, c: focus.c } });
  };
  const saveChart = (ch) => {
    const w0 = wizard; setWizard(null); if (!w0) return;
    commit((_, s2) => {
      const list = [...(s2.xcharts || [])];
      if (w0.idx != null) list[w0.idx] = { ...list[w0.idx], ...ch };
      else list.push({ ...ch, id: Date.now().toString(36), from: { c: w0.at.c, r: Math.min(w0.at.r, MAX_ROWS - 1), x: 0, y: 0 }, w: 520, h: 320 });
      s2.xcharts = list;
    });
  };
  const posAt = (x, y) => { let c = 0; while (c < MAX_COLS && offsets[c + 1] <= x) c++; let r = 0; while (r < nRows && rowOff[r + 1] <= y) r++; return { c, r, x: Math.round(x - offsets[c]), y: Math.round(y - rowOff[r]) }; };
  const dragChart = (e, i, mode, geo) => {
    e.preventDefault(); e.stopPropagation();
    const x0 = e.clientX, y0 = e.clientY; let cur = { i, ...geo };
    const mv = (ev2) => { const dx = ev2.clientX - x0, dy = ev2.clientY - y0; cur = mode === "move" ? { i, ...geo, left: Math.max(0, geo.left + dx), top: Math.max(0, geo.top + dy) } : { i, ...geo, w: Math.max(120, geo.w + dx), h: Math.max(90, geo.h + dy) }; setChDrag(cur); };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); setChDrag(null);
      commit((_, s2) => { const list = [...(s2.xcharts || [])]; if (!list[i]) return; const { to, ...rest } = list[i]; list[i] = { ...rest, from: posAt(cur.left, cur.top), w: Math.round(cur.w), h: Math.round(cur.h) }; s2.xcharts = list; }); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };
  const dupChart = (i) => commit((_, s2) => { const c = s2.xcharts[i]; if (c) s2.xcharts = [...s2.xcharts, { ...c, id: Date.now().toString(36), from: { ...c.from, r: Math.min(c.from.r + 2, MAX_ROWS - 1), c: c.from.c }, to: undefined }]; });
  const insertFn = (en, fr) => {
    const nm = locale === "fr" ? fr : en; setMenu(null);
    setEdit((e0) => ({ from: "bar", text: e0 && e0.text.startsWith("=") ? e0.text + nm + "(" : "=" + nm + "(" }));
    setTimeout(() => document.querySelector(".sheet .sh-formula")?.focus(), 0);
  };
  const patchChart = (id, p) => commit((_, s) => { s.charts = s.charts.map((x) => (x.id === id ? { ...x, ...p } : x)); });

  // ---- fichiers ----
  // Impression : tableau de la feuille active (fusions, bordures, couleurs) + graphiques ouverts, dans un cadre masqué.
  const doPrint = () => {
    const B = usedBounds(sh); if (!B.rows) return note(t("Feuille vide : rien à imprimer"));
    const merged = new Map(); for (const m of sh.merges || []) { const R = rect(m); if (R) merged.set(addr(R.r1, R.c1), R); }
    const covered = new Set(); for (const R of merged.values()) for (let r = R.r1; r <= R.r2; r++) for (let c = R.c1; c <= R.c2; c++) if (r !== R.r1 || c !== R.c1) covered.add(addr(r, c));
    const esc = (x) => String(x).replace(/[<>&]/g, (ch) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" }[ch]));
    let html = "<table>" + "<colgroup>" + Array.from({ length: B.cols }, (_, c) => `<col style="width:${colW(c)}px">`).join("") + "</colgroup>";
    for (let r = 0; r < B.rows; r++) {
      html += `<tr style="height:${sh.rowH?.[r] || ROW_H}px">`;
      for (let c = 0; c < B.cols; c++) {
        const k = addr(r, c); if (covered.has(k)) continue;
        const cell = cellAt(r, c), v = cell || ev.hasSpill(si, r, c) ? ev.value(si, r, c) : null, M = merged.get(k), s = { ...cell?.s, ...cfStyle(r, c, v) }, bd = s.bd || {};
        const al = s.al === "l" ? "left" : s.al === "c" ? "center" : s.al === "r" ? "right" : typeof v === "number" ? "right" : "left";
        const st = `text-align:${al};vertical-align:${s.va === "t" ? "top" : s.va === "m" ? "middle" : "bottom"};${s.b ? "font-weight:700;" : ""}${s.i ? "font-style:italic;" : ""}${s.sz ? `font-size:${s.sz}px;` : ""}${s.bg ? `background:${s.bg};` : ""}${s.fg ? `color:${s.fg};` : ""}${bd.t ? `border-top:1px solid ${bd.t};` : ""}${bd.r ? `border-right:1px solid ${bd.r};` : ""}${bd.b ? `border-bottom:1px solid ${bd.b};` : ""}${bd.l ? `border-left:1px solid ${bd.l};` : ""}${s.w ? "white-space:pre-wrap;" : "white-space:nowrap;"}`;
        html += `<td${M ? ` colspan="${M.c2 - M.c1 + 1}" rowspan="${M.r2 - M.r1 + 1}"` : ""} style="${st}">${v == null ? "" : esc(display(v, s, locale))}</td>`;
      }
      html += "</tr>";
    }
    html += "</table>";
    const charts = showCharts ? [...document.querySelectorAll(".sh-chart")].map((n) => `<div class="pc">${n.querySelector(".dc")?.outerHTML || ""}</div>`).join("") : "";
    const css = [...document.styleSheets].map((ss) => { try { return [...ss.cssRules].map((x) => x.cssText).join("\n"); } catch { return ""; } }).join("\n");
    const fr = document.createElement("iframe"); fr.style.cssText = "position:fixed;left:-9999px;width:1100px;height:800px;border:0";
    document.body.appendChild(fr);
    const d = fr.contentDocument; d.open();
    d.write(`<!doctype html><html data-theme="${document.documentElement.dataset.theme || ""}"><head><meta charset="utf-8"><title>${esc(sh.name)}</title><style>${css}</style><style>
      @page{size:landscape;margin:10mm} html,body{background:#fff!important;color:#111!important;margin:0;font:12px sans-serif;overflow:visible!important;height:auto!important}
      table{border-collapse:collapse;table-layout:fixed} td{border:1px solid #d6d6d6;padding:0 5px;overflow:hidden;height:inherit} .pc{margin:14px 0;page-break-inside:avoid;max-width:900px}</style></head><body>${html}${charts}</body></html>`);
    d.close();
    setTimeout(() => { fr.contentWindow.focus(); fr.contentWindow.print(); setTimeout(() => fr.remove(), 4000); }, 400);
  };
  // Surveillance mémoire : taille du classeur + tas JS de la fenêtre (Chromium) ; avertit quand le seuil est franchi.
  const count = useMemo(() => countCells(wb), [wb]);
  const [heap, setHeap] = useState(null);
  useEffect(() => {
    const read = () => { const m = performance.memory; setHeap(m ? { used: m.usedJSHeapSize, limit: m.jsHeapSizeLimit } : null); };
    read(); const id = setInterval(read, 5000); return () => clearInterval(id);
  }, []);
  const lvl = level(count, heap), lvlSeen = useRef("ok");
  const note = (m) => { setMsg(m); setTimeout(() => setMsg(""), 4000); };
  useEffect(() => {
    if (lvl !== "ok" && lvlSeen.current !== lvl) note(lvl === "crit" ? t("Mémoire critique : risque de plantage, allège le classeur") : t("Mémoire élevée : classeur volumineux"));
    lvlSeen.current = lvl;
  }, [lvl]); // eslint-disable-line react-hooks/exhaustive-deps
  const empty = !wb || wb.sheets.every((s) => !Object.keys(s.cells).length);
  const doImport = async (file) => {
    if (!file) return;
    try {
      if (!empty && !window.confirm(t("Remplacer le classeur actuel par « {name} » ? (annulable avec Ctrl+Z)", { name: file.name }))) return;
      if (file.size > LIMITS.fileWarnBytes && !window.confirm(t("« {name} » est volumineux ({mb} Mo) : l'ouverture peut ralentir le Dashboard. Continuer ?", { name: file.name, mb: Math.round(file.size / 1e6) }))) return;
      const nb = await importFile(file); nb.fileName = file.name;
      const cap = capCells(nb);
      if (cap.dropped) window.alert(t("Classeur trop grand : {n} cellules au-delà de la limite de {max} n'ont pas été chargées pour protéger la mémoire.", { n: cap.dropped, max: LIMITS.cells }));
      nb.sheets = nb.sheets.map((s) => ({ ...emptySheet(s.name), ...s })); if (!nb.sheets.length) throw new Error(t("classeur vide"));
      undo.current.push(wbRef.current); redo.current = []; dirty.current = true; setWb({ ...nb, active: 0 }); setAnchor({ r: 0, c: 0 }); setFocus({ r: 0, c: 0 });
      note(t("Importé : {n} feuille(s)", { n: nb.sheets.length }));
    } catch (e) { note(t("Import impossible : {m}", { m: e.message })); }
  };
  // ---- dossier Excel du Dashboard (gateway/data/excel, sauvegardé et restauré avec les réglages) ----
  const [xlFiles, setXlFiles] = useState(null), [xlName, setXlName] = useState("");
  const b64 = (u8) => { let s = ""; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  const fromB64 = (x) => Uint8Array.from(atob(x), (c) => c.charCodeAt(0));
  const xlRefresh = () => excelApi.list().then(setXlFiles).catch((e) => { setXlFiles([]); note(t("Dossier Excel indisponible : {m}", { m: e.message })); });
  const openXl = (e) => { e.stopPropagation(); const o = menu === "xl" ? null : "xl"; setMenu(o); if (o) { setXlName((n) => n || (wb?.fileName || sh?.name || "classeur").replace(/\.[A-Za-z]+$/, "")); xlRefresh(); } };
  const xlSave = async () => {
    const base = (xlName || "classeur").replace(/\.(xlsx|xltx|ods|ots|csv)$/i, "");
    try { await excelApi.save(`${base}.xlsx`, b64(exportXlsxBytes(wb))); note(t("Enregistré dans le dossier Excel : {n}", { n: `${base}.xlsx` })); xlRefresh(); }
    catch (e) { note(t("Enregistrement impossible : {m}", { m: e.message })); }
  };
  const xlFile = async (name) => { const r = await excelApi.get(name); return new File([fromB64(r.data)], name); };
  const xlOpen = async (name) => { setMenu(null); try { await doImport(await xlFile(name)); } catch (e) { note(t("Import impossible : {m}", { m: e.message })); } };
  const xlDownload = async (name) => { try { const f = await xlFile(name); download(f, name, f.type || "application/octet-stream"); } catch (e) { note(t("Téléchargement impossible : {m}", { m: e.message })); } };
  const xlRemove = async (name) => { if (!window.confirm(t("Supprimer « {name} » du dossier Excel ?", { name }))) return; try { await excelApi.remove(name); xlRefresh(); } catch (e) { note(t("Suppression impossible : {m}", { m: e.message })); } };
  const download = (data, name, type) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  const doExport = (kind) => {
    setMenu(null); const base = (sh.name || "tableur").replace(/[^\w-]+/g, "_");
    try {
      if (kind === "xlsx") download(exportXlsxBytes(wb), `${base}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
      else if (kind === "csv") download(exportCsv(wb, si), `${base}.csv`, "text/csv;charset=utf-8");
      else download(exportJson(wb), `${base}.json`, "application/json");
    } catch (e) { note(t("Export impossible : {m}", { m: e.message })); }
  };

  // ---- clavier ----
  const onKey = (e) => {
    if (edit) return;
    const k = e.key, mod = e.ctrlKey || e.metaKey;
    if (mod && k.toLowerCase() === "k") return; // palette de recherche globale
    const nav = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
    if (nav) { e.preventDefault(); if (mod) { const R = currentRegion(sh, focus.r, focus.c); if (R) return moveTo(nav[0] < 0 ? R.r1 : nav[0] > 0 ? R.r2 : focus.r, nav[1] < 0 ? R.c1 : nav[1] > 0 ? R.c2 : focus.c, e.shiftKey); } return moveTo(focus.r + nav[0], focus.c + nav[1], e.shiftKey); }
    if (mod) {
      const x = k.toLowerCase();
      if (x === "z") { e.preventDefault(); return e.shiftKey ? doRedo() : doUndo(); }
      if (x === "y") { e.preventDefault(); return doRedo(); }
      if (x === "b") { e.preventDefault(); return toggle("b"); }
      if (x === "i") { e.preventDefault(); return toggle("i"); }
      if (x === "d") { e.preventDefault(); return fill(1, 0); }
      if (x === "r") { e.preventDefault(); return fill(0, 1); }
      if (x === "a") { e.preventDefault(); setAnchor({ r: 0, c: 0 }); const b = usedBounds(sh); return setFocus({ r: Math.max(0, b.rows - 1), c: Math.max(0, b.cols - 1) }); }
      return;
    }
    if (k === "Enter") { e.preventDefault(); return e.shiftKey ? moveTo(focus.r - 1, focus.c) : (startEdit(), undefined); }
    if (k === "F2") { e.preventDefault(); return startEdit(); }
    if (k === "Tab") { e.preventDefault(); return moveTo(focus.r, focus.c + (e.shiftKey ? -1 : 1)); }
    if (k === "Delete" || k === "Backspace") { e.preventDefault(); return commit((_, s) => eachSel((r, c) => { const o = s.cells[addr(r, c)]; if (o) { if (o.s) s.cells[addr(r, c)] = { ...o, v: "" }; else delete s.cells[addr(r, c)]; } })); }
    if (k === "Home") { e.preventDefault(); return moveTo(e.ctrlKey ? 0 : focus.r, 0, e.shiftKey); }
    if (k === "PageDown") { e.preventDefault(); return moveTo(focus.r + 15, focus.c, e.shiftKey); }
    if (k === "PageUp") { e.preventDefault(); return moveTo(focus.r - 15, focus.c, e.shiftKey); }
    if (k.length === 1 && !e.altKey) { e.preventDefault(); startEdit(k); }
  };
  const onEditKey = (e) => {
    e.stopPropagation();
    if (e.key === "Enter") { e.preventDefault(); finishEdit(true, e.shiftKey ? -1 : 1, 0); }
    else if (e.key === "Tab") { e.preventDefault(); finishEdit(true, 0, e.shiftKey ? -1 : 1); }
    else if (e.key === "Escape") { e.preventDefault(); finishEdit(false); }
  };

  // ---- souris ----
  const drag = useRef(false);
  const cellDown = (e, r, c) => {
    if (e.button !== 0) return;
    if (formulaMode) { e.preventDefault(); insertRef(addr(r, c)); return; }
    if (edit) finishEdit(true);
    drag.current = true; moveTo(r, c, e.shiftKey);
    const up = () => { drag.current = false; window.removeEventListener("pointerup", up); }; window.addEventListener("pointerup", up);
    setTimeout(() => gridRef.current?.focus({ preventScroll: true }), 0);
  };
  const cellEnter = (r, c) => { if (drag.current) { setFocus({ r, c }); } };
  const resizeCol = (e, c) => {
    e.stopPropagation(); e.preventDefault();
    const x0 = e.clientX, w0 = colW(c);
    const mv = (ev2) => { const w = Math.max(30, Math.min(600, w0 + ev2.clientX - x0)); setWb((cur) => ({ ...cur, sheets: cur.sheets.map((s, i) => (i === si ? { ...s, colW: { ...s.colW, [colName(c)]: w } } : s)) })); dirty.current = true; };
    const up = () => { window.removeEventListener("pointermove", mv); window.removeEventListener("pointerup", up); };
    window.addEventListener("pointermove", mv); window.addEventListener("pointerup", up);
  };

  // ---- statistiques de la sélection ----
  const stats = useMemo(() => {
    if (!ev || (sel.r1 === sel.r2 && sel.c1 === sel.c2)) return null;
    let n = 0, sum = 0, cnt = 0, min = Infinity, max = -Infinity;
    for (let r = sel.r1; r <= Math.min(sel.r2, sel.r1 + 5000); r++) for (let c = sel.c1; c <= sel.c2; c++) { const v = ev.value(si, r, c); if (v != null && v !== "") cnt++; if (typeof v === "number") { n++; sum += v; min = Math.min(min, v); max = Math.max(max, v); } }
    return { n, sum, cnt, avg: n ? sum / n : 0, min, max };
  }, [ev, sel.r1, sel.r2, sel.c1, sel.c2, si]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadErr) return <p className="muted">{t("Impossible de lire le classeur (Gateway injoignable).")}</p>;
  if (!wb) return <p className="muted">{t("Chargement…")}</p>;

  const cur = cellAt(focus.r, focus.c);
  const barText = edit ? edit.text : rawOf(focus.r, focus.c);
  const fmt = (n) => (Number.isFinite(n) ? display(n, { nf: "th" }, locale) : "");
  const cfStyle = (r, c, v) => {
    let out = null;
    for (const x of cfRules) {
      const R = x.rects.find((q) => r >= q.r1 && r <= q.r2 && c >= q.c1 && c <= q.c2); if (!R) continue;
      const top = x.rects.reduce((m, q) => ({ r: Math.min(m.r, q.r1), c: Math.min(m.c, q.c1) }), { r: 1e9, c: 1e9 });
      let ok = false;
      if (x.type === "cellIs") { const w = ev.evalExpr(si, shiftFormula("=" + (x.f[0] || "0"), r - top.r, c - top.c), r, c); const d = typeof v === "number" && typeof w === "number" ? v - w : String(v ?? "").localeCompare(String(w ?? "")); if (x.op === "between" || x.op === "notBetween") { const w2 = ev.evalExpr(si, shiftFormula("=" + (x.f[1] || "0"), r - top.r, c - top.c), r, c); const inb = v >= w && v <= w2; ok = x.op === "between" ? inb : !inb; } else ok = { equal: d === 0, notEqual: d !== 0, greaterThan: d > 0, lessThan: d < 0, greaterThanOrEqual: d >= 0, lessThanOrEqual: d <= 0 }[x.op] ?? false; }
      else if (x.f[0]) { const w = ev.evalExpr(si, shiftFormula("=" + x.f[0], r - top.r, c - top.c), r, c); ok = w === true || (typeof w === "number" && w !== 0); if (x.type === "containsBlanks") ok = ok || (v == null || v === ""); }
      else ok = x.type === "containsBlanks" ? v == null || v === "" : v != null && v !== "";
      if (ok) out = { ...x.dxf, ...out };
    }
    return out;
  };
  const dvOptions = (r, c) => {
    const x = dvRules.find((q) => q.rects.some((R) => r >= R.r1 && r <= R.r2 && c >= R.c1 && c <= R.c2)); if (!x) return null;
    if (x.list) return x.list;
    const m = /^(?:('?)([^'!]+)\1!)?\$?([A-Z]+)\$?(\d+)(?::\$?([A-Z]+)\$?(\d+))?$/.exec(x.ref || ""); if (!m) return null;
    const i = m[2] ? ev.sheetIdx(m[2]) : si, a = parseAddr(m[3] + m[4]), b = parseAddr((m[5] || m[3]) + (m[6] || m[4])); if (i < 0 || !a || !b) return null;
    const out = []; for (let rr = a.r; rr <= b.r && out.length < 200; rr++) for (let cc = a.c; cc <= b.c; cc++) { const w = ev.value(i, rr, cc); if (w != null && w !== "") out.push(String(w)); } return out;
  };
  const drawCell = (r, c) => {
    const k = addr(r, c), cell = cellAt(r, c), editing = edit?.from === "cell" && focus.r === r && focus.c === c, M = mergeInfo.anchors.get(k);
    const inSel = r >= sel.r1 && r <= sel.r2 && c >= sel.c1 && c <= sel.c2, act = focus.r === r && focus.c === c;
    const w = M ? offsets[M.c2 + 1] - offsets[c] : colW(c), h = M ? rowOff[M.r2 + 1] - rowOff[r] : rowH(r);
    const base = { top: rowOff[r], left: offsets[c], width: w, height: h };
    if (!cell && !inSel && !editing && !M && !cfRules.length) return <div key={k} className="sh-c" style={{ ...base, lineHeight: `${h - 1}px` }} onContextMenu={(e) => openCtx(e, "cell", r, c)} onPointerDown={(e) => cellDown(e, r, c)} onPointerEnter={() => cellEnter(r, c)} />;
    const v = cell || ev.hasSpill(si, r, c) ? ev.value(si, r, c) : null, s = { ...cell?.s, ...cfStyle(r, c, v) };
    const isNum = typeof v === "number", al = s.al === "l" ? "left" : s.al === "c" ? "center" : s.al === "r" ? "right" : isNum || isErr(v) ? "right" : "left";
    const bd = s.bd || {}, line = (x) => (x ? `1px solid ${x}` : undefined);
    const opts = act && !editing ? dvOptions(r, c) : null;
    // Comme Excel : un texte à gauche déborde sur les cellules voisines vides de la même ligne
    let spill = 0;
    if (!editing && !M && !s.w && typeof v === "string" && v !== "" && al === "left") {
      let e = c + 1;
      while (e < MAX_COLS && e < c + 40 && !mergeInfo.covered.has(addr(r, e)) && !mergeInfo.anchors.has(addr(r, e)) && ((cellAt(r, e)?.v ?? "") === "")) e++;
      if (e > c + 1) spill = offsets[e] - offsets[c] - 10;
    }
    return (
      <div key={k} className={`sh-c${inSel ? " sel" : ""}${act ? " act" : ""}${isErr(v) ? " err" : ""}${s.w ? " wrap" : ""}${spill ? " spill" : ""}`}
        style={{ ...base, lineHeight: s.w ? undefined : `${h - 1}px`, alignItems: s.va === "m" ? "safe center" : s.va === "t" ? "flex-start" : undefined, justifyContent: al === "center" ? "center" : al === "right" ? "flex-end" : undefined, textAlign: al,
          fontWeight: s.b ? 700 : undefined, fontStyle: s.i ? "italic" : undefined, fontSize: s.sz || undefined, background: s.bg || undefined, color: s.fg || undefined,
          borderTop: line(bd.t), borderRight: line(bd.r), borderBottom: line(bd.b), borderLeft: line(bd.l) }}
        onPointerDown={(e) => cellDown(e, r, c)} onPointerEnter={() => cellEnter(r, c)} onDoubleClick={() => startEdit()} onContextMenu={(e) => openCtx(e, "cell", r, c)}>
        {editing ? <input className="sh-in" autoFocus value={edit.text} onChange={(e) => setEdit({ ...edit, text: e.target.value })} onKeyDown={onEditKey} onBlur={() => { if (!formulaMode) finishEdit(true); }} />
          : <span className="sh-t" style={spill ? { maxWidth: spill } : undefined}>{v == null ? "" : display(v, s, locale)}</span>}
        {opts && <select className="sh-dv" value="" title={t("Liste de choix")} onPointerDown={(e) => e.stopPropagation()} onChange={(e) => { const x = e.target.value; commit((_, sh2) => { setRaw(sh2, r, c, x); }); }}>
          <option value="" disabled />{opts.map((o) => <option key={o} value={o}>{o}</option>)}</select>}
      </div>);
  };
  const cells = [], seen = new Set();
  for (let r = r1; r <= r2; r++) for (let c = c1; c <= c2; c++) { const k = addr(r, c); if (mergeInfo.covered.has(k)) continue; seen.add(k); cells.push(drawCell(r, c)); }
  const images = (sh.images || []).map((im, i) => {
    if (!im.from) return null;
    const left = offsets[im.from.c] + im.from.x, top = rowOff[Math.min(im.from.r, nRows)] + im.from.y;
    const w = im.to ? offsets[im.to.c] + im.to.x - left : im.w, h = im.to ? rowOff[Math.min(im.to.r, nRows)] + im.to.y - top : im.h;
    return w > 4 && h > 4 ? <img key={`im${i}`} className="sh-img" src={im.src} alt="" draggable={false} style={{ left, top, width: w, height: h }} /> : null;
  });
  const xcharts = (sh.xcharts || []).map((xc, i) => {
    if (!xc.from) return null;
    let left = offsets[xc.from.c] + xc.from.x, top = rowOff[Math.min(xc.from.r, nRows)] + xc.from.y;
    let w = xc.to ? offsets[xc.to.c] + xc.to.x - left : xc.w, h = xc.to ? rowOff[Math.min(xc.to.r, nRows)] + xc.to.y - top : xc.h;
    if (chDrag && chDrag.i === i) ({ left, top, w, h } = chDrag);
    const geo = { left, top, w, h };
    return w > 60 && h > 50 ? (
      <div key={`xc${xc.id || i}`} className="sh-xchart" style={{ left, top, width: w, height: h }} onPointerDown={(e) => e.stopPropagation()}>
        <Soft label={t("Graphique")}><XChart chart={xc} ev={ev} si={si} w={w} h={h} /></Soft>
        <div className="sh-xc-bar">
          <span className="sh-xc-grip" title={t("Déplacer le graphique")} onPointerDown={(e) => dragChart(e, i, "move", geo)}>✥</span>
          <button title={t("Modifier le graphique")} onClick={() => setWizard({ idx: i, initial: xc, range: xc.range || "" })}>✎</button>
          <button title={t("Dupliquer le graphique")} onClick={() => dupChart(i)}>⧉</button>
          <button title={t("Supprimer le graphique")} onClick={() => commit((_, s2) => { s2.xcharts = s2.xcharts.filter((_x, j) => j !== i); })}>×</button>
        </div>
        <span className="sh-xc-size" title={t("Redimensionner")} onPointerDown={(e) => dragChart(e, i, "size", geo)} />
      </div>) : null;
  });
  for (const [k, R] of mergeInfo.anchors) if (!seen.has(k) && R.r1 <= r2 && R.r2 >= r1 && R.c1 <= c2 && R.c2 >= c1) cells.push(drawCell(R.r1, R.c1));
  const chartDock = showCharts && (
    <div className="sh-charts">
      {(sh.charts || []).map((ch) => (
        <div className="sh-chart" key={ch.id}>
          <div className="sh-chart-h"><span>{t("Plage")}</span><input value={ch.range} onChange={(e) => patchChart(ch.id, { range: e.target.value.toUpperCase() })} />
            <button className="sh-b" title={t("Supprimer le graphique")} onClick={() => commit((_, s) => { s.charts = s.charts.filter((x) => x.id !== ch.id); })}>×</button></div>
          <DataChart data={{ raw: rangeRows(ch.range), fromRaw: false }} config={ch.cfg} onConfig={(cfg) => patchChart(ch.id, { cfg })} />
        </div>))}
      {!(sh.charts || []).length && <p className="muted">{t("Sélectionne des cellules (la première ligne = les titres de colonnes) puis clique sur « Graphique ».")}</p>}
    </div>);

  return (
    <div className="sheet" onPointerDown={(e) => e.stopPropagation()} onClick={() => { if (menu) setMenu(null); if (ctxMenu) setCtxMenu(null); }}>
      {wizard && createPortal(<ChartWizard initial={wizard.initial} range={wizard.range} sheetName={sh.name} ev={ev} si={si} onSave={saveChart} onClose={() => setWizard(null)} />, document.body)}
      <div className="sh-tools">
        <button className="sh-b" title={t("Annuler (Ctrl+Z)")} onClick={doUndo}>↶</button>
        <button className="sh-b" title={t("Rétablir (Ctrl+Y)")} onClick={doRedo}>↷</button>
        <span className="sh-sep" />
        <button className={`sh-b${cur?.s?.b ? " on" : ""}`} title={t("Gras (Ctrl+B)")} onClick={() => toggle("b")}><b>G</b></button>
        <button className={`sh-b${cur?.s?.i ? " on" : ""}`} title={t("Italique (Ctrl+I)")} onClick={() => toggle("i")}><i>I</i></button>
        {["l", "c", "r"].map((a) => <button key={a} className={`sh-b${cur?.s?.al === a ? " on" : ""}`} title={t("Alignement")} onClick={() => style({ al: cur?.s?.al === a ? 0 : a })}>{a === "l" ? "⇤" : a === "c" ? "↔" : "⇥"}</button>)}
        <label className="sh-col" title={t("Couleur de fond")}>▩<input type="color" onChange={(e) => style({ bg: e.target.value })} /></label>
        <label className="sh-col" title={t("Couleur du texte")}>A<input type="color" onChange={(e) => style({ fg: e.target.value })} /></label>
        <button className="sh-b" title={t("Retirer fond et couleur")} onClick={() => style({ bg: 0, fg: 0 })}>⌫</button>
        <select className="sh-sel" value={cur?.s?.nf || "g"} title={t("Format des nombres")} onChange={(e) => style({ nf: e.target.value === "g" ? 0 : e.target.value })}>
          {NUMBER_FORMATS.map(([k, l]) => <option key={k} value={k}>{t(l)}</option>)}
        </select>
        <span className="sh-sep" />
        <button className="sh-b" title={t("Trier A→Z (la colonne active)")} onClick={() => sortSel(1)}>A↓</button>
        <button className="sh-b" title={t("Trier Z→A")} onClick={() => sortSel(-1)}>Z↓</button>
        <button className="sh-b" title={t("Insérer une ligne")} onClick={insRow}>＋≡</button>
        <button className="sh-b" title={t("Supprimer la ligne")} onClick={delRow}>−≡</button>
        <button className="sh-b" title={t("Insérer une colonne")} onClick={insCol}>＋‖</button>
        <button className="sh-b" title={t("Supprimer la colonne")} onClick={delCol}>−‖</button>
        <span className="sh-menu"><button className={`sh-b${menu === "tools" ? " on" : ""}`} title={t("Outils : lignes, colonnes, nombres, texte, données, totaux")} onClick={(e) => { e.stopPropagation(); setMenu(menu === "tools" ? null : "tools"); }}>🛠 {t("Outils")} ▾</button>
          {menu === "tools" && <div className="sh-pop sh-actions" onClick={(e) => e.stopPropagation()}>
            {TOOLS.map(([g, items]) => <div key={g} className="sh-tg"><b>{t(g)}</b>{items.map(([l, f]) => <button key={l} onClick={() => { setMenu(null); f(); }}>{t(l)}</button>)}</div>)}
          </div>}
        </span>
        <span className="sh-sep" />
        <button className={`sh-b${showCharts ? " on" : ""}`} title={t("Ajouter un graphique d'après la sélection")} onClick={addChart}>📊 {t("Graphique")}</button>
        <button className={`sh-b${showCharts ? " on" : ""}`} title={t("Afficher / masquer les graphiques")} onClick={() => setShowCharts((v) => !v)}>▤</button>
        <span className="sh-sep" />
        <button className="sh-b" title={t("Importer Excel (.xlsx), LibreOffice (.ods), CSV ou JSON")} onClick={() => fileRef.current?.click()}>⤒ {t("Importer")}</button>
        <span className="sh-menu"><button className="sh-b" onClick={(e) => { e.stopPropagation(); setMenu(menu === "export" ? null : "export"); }}>⤓ {t("Exporter")} ▾</button>
          {menu === "export" && <div className="sh-pop">
            <button onClick={() => doExport("xlsx")}>{t("Excel (.xlsx) — toutes les feuilles")}</button>
            <button onClick={() => doExport("csv")}>{t("CSV — feuille active")}</button>
            <button onClick={() => doExport("json")}>{t("JSON — classeur complet")}</button></div>}</span>
        <span className="sh-menu"><button className="sh-b" title={t("Classeurs enregistrés dans le dossier Excel du Dashboard (sauvegardé et restauré)")} onClick={openXl}>🗂 {t("Dossier Excel")} ▾</button>
          {menu === "xl" && <div className="sh-pop sh-xl" onClick={(e) => e.stopPropagation()}>
            <div className="sh-xl-save"><input value={xlName} onChange={(e) => setXlName(e.target.value)} placeholder={t("Nom du classeur")} onKeyDown={(e) => e.key === "Enter" && xlSave()} /><button onClick={xlSave}>{t("Enregistrer")}</button></div>
            {xlFiles === null ? <div className="sh-xl-empty">…</div> : !xlFiles.length ? <div className="sh-xl-empty">{t("Aucun classeur dans le dossier Excel.")}</div>
              : xlFiles.map((f) => <div key={f.name} className="sh-xl-row"><span className="sh-xl-n" title={f.name}>{f.name}</span><span className="sh-xl-s">{Math.max(1, Math.round(f.size / 1024))} Ko</span>
                <button title={t("Ouvrir dans le tableur")} onClick={() => xlOpen(f.name)}>⤒</button><button title={t("Télécharger")} onClick={() => xlDownload(f.name)}>⤓</button><button title={t("Supprimer")} onClick={() => xlRemove(f.name)}>🗑</button></div>)}</div>}</span>
        <button className="sh-b" title={t("Imprimer la feuille active (et les graphiques affichés)")} onClick={doPrint}>🖨 {t("Imprimer")}</button>
        <input ref={fileRef} type="file" hidden accept=".xlsx,.xlsm,.xltx,.ods,.ots,.xls,.csv,.tsv,.txt,.json" onChange={(e) => { doImport(e.target.files[0]); e.target.value = ""; }} />
      </div>
      <div className="sh-bar">
        <input className="sh-name" value={`${colName(focus.c)}${focus.r + 1}`} readOnly title={t("Cellule active")} />
        <span className="sh-menu"><button className="sh-fx" title={t("Insérer une fonction")} onClick={(e) => { e.stopPropagation(); setMenu(menu === "fn" ? null : "fn"); }}>ƒx</button>
          {menu === "fn" && <div className="sh-pop sh-fn" onClick={(e) => e.stopPropagation()}>
            <input autoFocus value={fnq.q} placeholder={t("Rechercher une fonction…")} onChange={(e) => setFnq({ ...fnq, q: e.target.value })} />
            <select value={fnq.cat} onChange={(e) => setFnq({ ...fnq, cat: e.target.value })}>{FN_CATEGORIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}</select>
            <div className="sh-fn-list">{fnList().filter((f) => (fnq.cat === "Toutes" || f.cat === fnq.cat) && (!fnq.q || f.en.includes(fnq.q.toUpperCase()) || f.fr.toUpperCase().includes(fnq.q.toUpperCase()))).map((f) => <button key={f.en} onClick={() => insertFn(f.en, f.fr)}><b>{locale === "fr" ? f.fr : f.en}</b>{locale === "fr" ? (f.fr !== f.en ? <i>{f.en}</i> : null) : (f.fr !== f.en ? <i>{f.fr}</i> : null)}<em>{t(f.cat)}</em></button>)}</div>
          </div>}
        </span>
        <input className="sh-formula" value={barText} placeholder={t("Valeur ou formule, ex. =SOMME(A1:A10)")}
          onFocus={() => { if (!edit) startEdit(undefined, "bar"); }} onChange={(e) => setEdit({ text: e.target.value, from: "bar" })} onKeyDown={onEditKey} onBlur={() => { if (!formulaMode) finishEdit(true); }} />
      </div>
      <div className="sh-body">
        <div className="sh-grid" ref={gridRef} tabIndex={0} onKeyDown={onKey} onCopy={(e) => doCopy(e, false)} onCut={(e) => doCopy(e, true)} onPaste={doPaste}
          onScroll={(e) => { const top = e.currentTarget.scrollTop, left = e.currentTarget.scrollLeft; setView((v) => ({ ...v, top, left })); }}>
          <div className="sh-canvas" style={{ width: HEAD_W + offsets[MAX_COLS] }}>
            <div className="sh-top" style={{ height: ROW_H }}>
              <div className="sh-corner" style={{ width: HEAD_W, height: ROW_H }} onClick={() => { setAnchor({ r: 0, c: 0 }); const b = usedBounds(sh); setFocus({ r: Math.max(0, b.rows - 1), c: Math.max(0, b.cols - 1) }); }} />
              <div className="sh-colh" style={{ width: offsets[MAX_COLS], height: ROW_H }}>
                {Array.from({ length: c2 - c1 + 1 }, (_, i) => c1 + i).map((c) => (
                  <div key={c} className={`sh-h${c >= sel.c1 && c <= sel.c2 ? " on" : ""}`} style={{ left: offsets[c], width: colW(c), height: ROW_H }} onContextMenu={(e) => openCtx(e, "col", 0, c)} onClick={() => { setAnchor({ r: 0, c }); setFocus({ r: Math.max(0, usedBounds(sh).rows - 1), c }); }}>
                    {colName(c)}<i className="sh-rz" onPointerDown={(e) => resizeCol(e, c)} />
                  </div>))}
              </div>
            </div>
            <div className="sh-main">
              <div className="sh-rowh" style={{ width: HEAD_W, height: rowOff[nRows] }}>
                {Array.from({ length: r2 - r1 + 1 }, (_, i) => r1 + i).map((r) => <div key={r} className={`sh-h${r >= sel.r1 && r <= sel.r2 ? " on" : ""}`} style={{ top: rowOff[r], height: rowH(r), width: HEAD_W }} onContextMenu={(e) => openCtx(e, "row", r, 0)}
                  onClick={() => { setAnchor({ r, c: 0 }); setFocus({ r, c: Math.max(0, usedBounds(sh).cols - 1) }); }}>{r + 1}</div>)}
              </div>
              <div className="sh-cells" style={{ width: offsets[MAX_COLS], height: rowOff[nRows] }}>{cells}{images}{xcharts}</div>
            </div>
          </div>
        </div>
        {chartDock}
      </div>
      {ctxMenu && <div className="sh-pop sh-ctx" style={{ left: ctxMenu.x, top: ctxMenu.y }} onClick={(e) => e.stopPropagation()} onContextMenu={(e) => e.preventDefault()}>
        {ctxItems(ctxMenu.kind).map((l) => <button key={l} onClick={() => { setCtxMenu(null); toolFn(l)?.(); }}>{t(l)}</button>)}
      </div>}
      <div className="sh-foot">
        <div className="sh-tabs">
          {wb.sheets.map((s, i) => <button key={i} className={`sh-tab${i === si ? " on" : ""}`} onClick={() => setActive(i)} onDoubleClick={() => renameSheet(i)} onContextMenu={(e) => { e.preventDefault(); delSheet(i); }}
            title={t("Double-clic : renommer · clic droit : supprimer")}>{s.name}</button>)}
          <button className="sh-tab add" title={t("Nouvelle feuille")} onClick={addSheet}>＋</button>
        </div>
        <span className="sh-stat">{msg || (stats ? `${t("Somme")} ${fmt(stats.sum)} · ${t("Moyenne")} ${fmt(stats.avg)} · ${t("Nb")} ${stats.cnt}${stats.n ? ` · min ${fmt(stats.min)} · max ${fmt(stats.max)}` : ""}` : "")}</span>
        {lvl !== "ok" && (
          <span className={`sh-mem ${lvl}`} title={t("Mémoire : {c} cellules{h}. Ferme des tuiles lourdes ou réduis le classeur (feuilles inutiles, plages vides).", { c: count.cells, h: heap ? ` · ${Math.round(heap.used / 1e6)} / ${Math.round(heap.limit / 1e6)} Mo` : "" })}>
            ⚠ {lvl === "crit" ? t("Mémoire critique") : t("Mémoire élevée")}
            <button type="button" onClick={() => { undo.current = []; redo.current = []; setHeap((h) => h && { ...h }); note(t("Historique d'annulation vidé")); }}>{t("Vider l'historique")}</button>
          </span>
        )}
        <span className={`sh-save ${saved}`} title={saved === "err" ? t("Échec de l'enregistrement, nouvel essai…") : t("Enregistré dans le projet")}>{saved === "ok" ? "✓" : saved === "err" ? "⚠" : saved}</span>
      </div>
    </div>
  );
}
void cmp; void parseLiteral; void parseCsv; void toCsv;

```

<!-- FILE: frontend/src/Sidebar.jsx sha256=9d50ac1845653e3c25387f317a37ae0b4a869842ef7922cb022d6b102e3d6240 -->
```jsx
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

<!-- FILE: frontend/src/SkillTile.jsx sha256=2cc4329ba5cdc6e709506942b838fa29b5987c06e34e2d31430d9592fc546ddd -->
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
import NetError from "./NetError.jsx";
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
      <NetError error={state.error} />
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

<!-- FILE: frontend/src/Tile.jsx sha256=4cf3222920236271af7924a93b95f0456139adebaefe0f7dce9dcbbcad6989cf -->
```jsx
import { useCallback, useEffect, useRef, useState, lazy, memo, Suspense } from "react";
import { RefreshPulse } from "./refreshPulse.js";
import { useT } from "./i18n.jsx";
import { printNode } from "./printHtml.js";
const PRINTABLE = new Set(["skill", "mcp", "detail", "tool", "note", "mail", "calendar", "knowledge", "kdoc", "weather", "clock", "system", "health", "chat"]);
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
import SheetTile from "./SheetTile.jsx";
import Boundary from "./Boundary.jsx";
import ChatTile from "./ChatTile.jsx";
import ReportTile from "./ReportTile.jsx";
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
      data-tile-id={tile.id}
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
        {PRINTABLE.has(tile.type) && (
          <button className="tile-btn tile-printbtn" onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => printNode(e.currentTarget.closest(".tile").querySelector(".tile-body"), { title })}
            title={t("Imprimer ou enregistrer en PDF")}>
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3.5 5V1.5h7V5M3.5 10.5h-2v-5h11v5h-2M3.5 8.5h7v4h-7z" />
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
      <div className="tile-body"><Boundary id={tile.id} resetKey={tile.type} onClose={onClose}><Suspense fallback={null}>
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
        {tile.type === "sheet" && <SheetTile sheetId={tile.id} demo={tile.demo} />}
        {tile.type === "chat" && <ChatTile chat={tile.chat} onChat={(chat) => onChange({ chat })} demo={tile.demo} />}
        {tile.type === "report" && <ReportTile reportId={tile.id} onOpenDetail={onOpenDetail} demo={tile.demo} />}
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
      </Suspense></Boundary></div>
      </RefreshPulse.Provider>
      {!maxi && <div className="tile-resize" onPointerDown={startResize} title={t("Redimensionner")} />}
    </section>
  );
}

// Les gestionnaires passés par App sont recréés à chaque rendu mais ne dépendent que de l'id de la tuile : on ne redessine que si la tuile
// elle-même (ou le thème / mode éco, lus dans le DOM par certaines tuiles) change. Déplacer une tuile ne redessine plus les autres.
export default memo(Tile, (a, b) => a.tile === b.tile && a.look === b.look);

```

<!-- FILE: frontend/src/UnlockGate.jsx sha256=b625352e142f7562240b61a386cf67ec769bd554700fbc9a35c05b50f3f00693 -->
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

  const shown = !!st && !st.unlocked && !later && (asked || (getAskAtStart() && !!st.locked_mcps?.length));
  // le menu « + » (au-dessus de la fenêtre) est flouté tant qu'elle est affichée
  useEffect(() => {
    const sb = () => document.querySelector(".sidebar");
    document.documentElement.classList.toggle("vault-gate", shown);
    if (shown) sb()?.setAttribute("inert", ""); // ni souris ni clavier tant qu'on n'a pas répondu
    return () => { document.documentElement.classList.remove("vault-gate"); sb()?.removeAttribute("inert"); };
  }, [shown]);

  if (!shown) return null;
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

<!-- FILE: frontend/src/VaultNotice.jsx sha256=b2fc6bb81f7b2115c5341787dd16e0c5bcdb19887b9df572be36ffda596be243 -->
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

// Coffre non descellé (verrouillé ou pas encore créé) : aucune écriture possible. Gateway injoignable = on ne bloque rien, elle refusera.
export function useVaultSealed() {
  const [sealed, setSealed] = useState(false);
  useEffect(() => {
    let off = false;
    const load = () => vault.status().then((s) => { if (!off) setSealed(!s.unlocked); }).catch(() => {});
    load();
    const id = setInterval(() => { if (!document.hidden) load(); }, 3000);
    window.addEventListener("vault-changed", load);
    return () => { off = true; clearInterval(id); window.removeEventListener("vault-changed", load); };
  }, []);
  return sealed;
}

export function SealedNotice() {
  const t = useT();
  return (
    <div className="sealed-note" role="alert">
      <span>🔒 {t("Toute écriture dans le coffre n'est possible que s'il est descellé.")}</span>
      <button type="button" onClick={requestUnlock}>{t("Desceller ou créer le coffre")}</button>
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

<!-- FILE: frontend/src/WeatherTile.jsx sha256=5a9c7f981af5a878acbadfae1e2455b2f775efbf88f69638dbc67fc6f0ca441f -->
```jsx
import { useCallback, useEffect, useRef, useState } from "react";
import { asleep } from "./sleep.js";
import { weatherApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";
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

  useEffect(() => { // réseau revenu : on n'attend pas le prochain cycle
    const again = () => load(true, true);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [load]);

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
      <NetError error={err} compact><div className="wx-err" title={err}>{err}</div></NetError>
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

<!-- FILE: frontend/src/WebTile.jsx sha256=44954eac33979ca16954e793d4e812a41c3853b17a3a57f18804077e84964a89 -->
```jsx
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

```

<!-- FILE: frontend/src/XChart.jsx sha256=25fb0a1f3e0430414e70f13f87300ca9f7d81d8fe996049ad0e8df233e01e903 -->
```jsx
import { useMemo } from "react";
import { parseRef, isErr } from "./sheet/engine.js";

// Graphique importé d'Excel (barres/colonnes, courbes, aires, secteurs, anneau, nuage de points), en SVG.
// Les données sont relues à chaque calcul du classeur : le graphique suit donc les cellules (formules, import de données).
const MAXPTS = 400;
const readRef = (ev, own, ref) => {
  const a = ref && parseRef(ref.replace(/^=/, "")); if (!a) return null;
  const si = a.sheet != null ? ev.sheetIdx(a.sheet) : own; if (si < 0) return null;
  const g = ev.rangeOf(si, a.r, a.c, a.to ? a.to.r : a.r, a.to ? a.to.c : a.c); if (!g || isErr(g) || !g.rows) return null;
  return g.rows.flat();
};
const num = (v) => (typeof v === "number" && isFinite(v) ? v : typeof v === "boolean" ? +v : parseFloat(String(v).replace(",", ".")));
const nice = (max) => { if (!(max > 0)) return 1; const p = 10 ** Math.floor(Math.log10(max)), m = max / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const fmt = (v) => (Math.abs(v) >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.abs(v) >= 1e4 ? (v / 1e3).toFixed(0) + "k" : String(Math.round(v * 100) / 100));

const MON = (d) => d.toLocaleDateString(undefined, { month: "short" }).replace(".", "");
const axisLabel = (v, fmt, date) => {
  if (!date) return fmt;
  const d = new Date(Math.round((v - 25569) * 864e5)), f = (fmt || "").toLowerCase();
  if (f.includes("mmm") && f.includes("yyyy")) return `${MON(d)} ${d.getUTCFullYear()}`;
  if (f.includes("mmm") && f.includes("yy")) return `${MON(d)} '${String(d.getUTCFullYear()).slice(2)}`;
  if (f.includes("mmm")) return MON(d);
  if (f === "yyyy") return String(d.getUTCFullYear());
  return d.toLocaleDateString(undefined, { timeZone: "UTC" });
};
const colorAlpha = (c, a) => (a == null ? 1 : a);
// Graphique à bulles : x = date/nombre, y = rang, taille = aire de la bulle (la plus grande = 25 % de la zone, × bubbleScale).
function bubbleBody({ chart, data, px, py, pw, ph }) {
  const ax = chart.axes || [], xa = ax.find((a) => a.pos === "b" || a.pos === "t") || ax[0] || {}, ya = ax.find((a) => a.pos === "l" || a.pos === "r") || ax[1] || {};
  const bx = (s, i) => { const c = s.cats[i]; return c !== "" && c != null && isFinite(num(c)) ? num(c) : i + 1; };
  const xv = data.flatMap((s) => s.ys.map((_, i) => bx(s, i))), yv = data.flatMap((s) => s.ys).filter(isFinite), sz = data.flatMap((s) => s.sizes).filter((v) => isFinite(v) && v > 0);
  if (!xv.length || !yv.length) return null;
  const big = Math.max(...sz, 0) || 1, rmax = (Math.min(pw, ph) * 0.25 * (chart.bubbleScale || 100)) / 200;
  const x0 = xa.min ?? Math.min(...xv), x1 = xa.max ?? Math.max(...xv), y0 = ya.min ?? Math.min(...yv) - 0.5, y1 = ya.max ?? Math.max(...yv) + 0.5;
  const padX = rmax, X = (v) => px + padX + ((v - x0) / ((x1 - x0) || 1)) * (pw - 2 * padX), Y = (v) => (ya.rev ? py + ((v - y0) / ((y1 - y0) || 1)) * ph : py + ph - ((v - y0) / ((y1 - y0) || 1)) * ph);
  const date = /[dmy]/i.test((xa.fmt || "").replace(/\[[^\]]*\]|"[^"]*"/g, "")) && x0 > 20000 && x1 < 80000;
  const xt = []; 
  if (date) {
    const want = Math.max(2, Math.floor(pw / 70)), months = (x1 - x0) / 30.44, stepM = [1, 2, 3, 6, 12, 24, 60].find((m) => months / m <= want) || 60;
    const d0 = new Date(Math.round((x0 - 25569) * 864e5)); let y = d0.getUTCFullYear(), m = d0.getUTCMonth() + (d0.getUTCDate() > 1 ? 1 : 0);
    for (let k = 0; k < 200; k++) { const v = Date.UTC(y, m + k * stepM, 1) / 864e5 + 25569; if (v > x1) break; if (v >= x0) xt.push(v); }
  } else { const st = xa.unit || nice((x1 - x0) / 6); for (let v = Math.ceil(x0 / st) * st; v <= x1 + 1e-9 && xt.length < 24; v += st) xt.push(v); }
  const yt = []; const ys = ya.unit || Math.max(1, nice((y1 - y0) / 12)); for (let v = Math.ceil(y0 / ys) * ys; v <= y1 + 1e-9 && yt.length < 60; v += ys) yt.push(v);
  const top = xa.lblPos === "high" !== !!ya.rev;
  return (<g>
    {ya.grid !== false && yt.map((v, i) => <line key={i} x1={px} x2={px + pw} y1={Y(v)} y2={Y(v)} className="xc-grid" />)}
    {!xa.del && xt.map((v, i) => <g key={i}><line x1={X(v)} x2={X(v)} y1={top ? py - 3 : py + ph} y2={top ? py : py + ph + 3} className="xc-axis" /><text x={X(v)} y={top ? py - 6 : py + ph + 13} textAnchor="middle" className="xc-lbl">{date ? axisLabel(v, xa.fmt, true) : fmt(v)}</text></g>)}
    {!xa.del && <line x1={px} x2={px + pw} y1={top ? py : py + ph} y2={top ? py : py + ph} className="xc-axis" />}
    {!ya.del && yt.map((v, i) => <text key={i} x={px - 4} y={Y(v) + 3} textAnchor="end" className="xc-lbl">{fmt(v)}</text>)}
    {data.map((s, k) => <g key={k}>{s.ys.map((v, i) => {
      const xx = bx(s, i), z = s.sizes[i]; if (!isFinite(v) || !isFinite(xx) || !(z > 0)) return null;
      const r = rmax * Math.sqrt(z / big);
      return <circle key={i} cx={X(xx)} cy={Y(v)} r={r} fill={s.pts[i] || s.color} fillOpacity={colorAlpha(null, s.alpha)} stroke={s.line || s.color} strokeWidth="0.8"><title>{`${s.name} ${date ? axisLabel(xx, xa.fmt, true) : xx}: ${fmt(z)}`}</title></circle>;
    })}
      {s.labelSer && s.name && (() => { const i = s.ys.findIndex((v, j) => isFinite(v) && true && s.sizes[j] > 0); if (i < 0) return null; const r = rmax * Math.sqrt(s.sizes[i] / big), left = s.labelPos === "l" || !s.labelPos; return <text x={left ? X(bx(s, i)) - r - 3 : X(bx(s, i)) + r + 3} y={Y(s.ys[i]) + 3} textAnchor={left ? "end" : "start"} className="xc-lbl">{s.name}</text>; })()}
    </g>)}
  </g>);
}

export default function XChart({ chart, ev, si, w, h }) {
  const data = useMemo(() => {
    const series = chart.series.map((s, i) => {
      let ys = (readRef(ev, si, s.val) || s.valLit || []).map(num), cats = readRef(ev, si, s.cat) || s.catLit || [];
      const nm = s.nameRef ? readRef(ev, si, s.nameRef)?.[0] : s.name;
      if (ys.length > MAXPTS) { const k = Math.ceil(ys.length / MAXPTS); ys = ys.filter((_, j) => j % k === 0); cats = cats.filter((_, j) => j % k === 0); }
      const sizes = s.size ? (readRef(ev, si, s.size) || []).map(num) : [];
      if (sizes.length > MAXPTS) { const k = Math.ceil(sizes.length / MAXPTS); sizes.splice(0, sizes.length, ...sizes.filter((_, j) => j % k === 0)); }
      return { sizes, alpha: s.alpha, line: s.line, labelSer: s.labelSer, labelPos: s.labelPos, kind: s.kind, name: nm == null || nm === "" ? s.name || "" : String(nm), ys, cats, color: s.color || `var(--dc-${(i % 8) + 1})`, pts: s.pts || {} };
    });
    return series;
  }, [chart, ev, si]);
  if (w < 60 || h < 50) return null;
  const type = chart.type, pie = type === "pie" || type === "doughnut", bubble = type === "bubble", radar = type === "radar";
  const horiz = type === "bar" && chart.dir === "bar", n = Math.max(0, ...data.map((s) => s.ys.length));
  // légende : position choisie, sinon comportement d'origine (en bas si plusieurs séries ou secteurs)
  const lgPos = chart.legend || ((data.length > 1 || pie) && !bubble ? "bottom" : "none");
  const lgItems = lgPos === "none" ? [] : pie ? (data[0]?.cats || []).slice(0, 12).map((c, i) => ({ name: String(c ?? i + 1), color: data[0].pts[i] || `var(--dc-${(i % 8) + 1})` })) : data.map((s, i) => ({ name: s.name || `${i + 1}`, color: s.color }));
  const lgSide = lgPos === "left" || lgPos === "right", lgW = lgSide && lgItems.length ? Math.min(130, 24 + Math.max(...lgItems.map((x) => x.name.length)) * 5.6) : 0, lgH = !lgSide && lgItems.length ? 16 : 0;
  const title = chart.title ? 18 : 0, xT = chart.xTitle && !pie ? 14 : 0, yT = chart.yTitle && !pie ? 14 : 0;
  const padL = (pie || radar ? 6 : bubble ? 96 : horiz ? 74 : 40) + yT + (lgPos === "left" ? lgW : 0), padB = (pie || radar ? 6 : 22) + xT + (lgPos === "bottom" ? lgH : 0);
  const padT = 8 + title + (bubble ? 14 : 0) + (lgPos === "top" ? lgH : 0), padR = 8 + (lgPos === "right" ? lgW : 0);
  const px = padL, py = padT, pw = Math.max(10, w - padL - padR), ph = Math.max(10, h - padT - padB);
  const Frame = ({ children }) => (
    <svg className="xchart-svg" width={w} height={h} viewBox={`0 0 ${w} ${h}`} role="img" aria-label={chart.title || "chart"}>
      <rect width={w} height={h} className="xc-bg" rx="4" />
      {chart.title && <text x={w / 2} y={14} textAnchor="middle" className="xc-title">{chart.title}</text>}
      {children}
      {chart.xTitle && !pie && <text x={px + pw / 2} y={h - 4 - (lgPos === "bottom" ? lgH : 0)} textAnchor="middle" className="xc-ax-title">{chart.xTitle}</text>}
      {chart.yTitle && !pie && <text transform={`translate(${10 + (lgPos === "left" ? lgW : 0)},${py + ph / 2}) rotate(-90)`} textAnchor="middle" className="xc-ax-title">{chart.yTitle}</text>}
      {lgItems.length > 0 && (lgSide
        ? <g>{lgItems.slice(0, Math.max(1, Math.floor((ph + 8) / 14))).map((x, i) => <g key={i}><rect x={lgPos === "left" ? 6 : w - lgW + 2} y={py + i * 14} width="8" height="8" fill={x.color} /><text x={(lgPos === "left" ? 6 : w - lgW + 2) + 11} y={py + i * 14 + 8} className="xc-lbl">{x.name.slice(0, 18)}</text></g>)}</g>
        : <g>{lgItems.map((x, i) => { const sp = Math.min(120, (w - 16) / lgItems.length); return <g key={i}><rect x={8 + i * sp} y={lgPos === "top" ? 6 + title : h - 12} width="8" height="8" fill={x.color} /><text x={19 + i * sp} y={lgPos === "top" ? 14 + title : h - 4} className="xc-lbl">{x.name.slice(0, Math.max(4, Math.floor(sp / 5.6) - 3))}</text></g>; })}</g>)}
    </svg>);
  if (!n) return <Frame><text x={w / 2} y={h / 2} textAnchor="middle" className="xc-lbl">—</text></Frame>;

  if (pie) {
    const s = data[0], vals = s.ys.map((v) => (isFinite(v) && v > 0 ? v : 0)), tot = vals.reduce((a, b) => a + b, 0) || 1;
    const R = Math.max(8, Math.min(pw, ph) / 2 - 4), cx = px + pw / 2, cy = py + ph / 2, r0 = type === "doughnut" ? R * 0.55 : 0;
    let a0 = -Math.PI / 2;
    return (<Frame>{vals.map((v, i) => {
      const a1 = a0 + (v / tot) * Math.PI * 2, big = a1 - a0 > Math.PI ? 1 : 0, p = (r, a) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      const [x0, y0] = p(R, a0), [x1, y1] = p(R, Math.min(a1, a0 + Math.PI * 2 - 1e-4)), [xi, yi] = p(r0, a1), [xj, yj] = p(r0, a0);
      const d = v / tot >= 0.9999 && !r0 ? `M${cx - R},${cy}a${R},${R} 0 1,0 ${2 * R},0a${R},${R} 0 1,0 ${-2 * R},0` : `M${x0},${y0}A${R},${R} 0 ${big} 1 ${x1},${y1}${r0 ? `L${xi},${yi}A${r0},${r0} 0 ${big} 0 ${xj},${yj}Z` : `L${cx},${cy}Z`}`;
      const mid = (a0 + a1) / 2; a0 = a1;
      return <g key={i}><path d={d} fill={s.pts[i] || `var(--dc-${(i % 8) + 1})`} className="xc-slice"><title>{`${s.cats[i] ?? i + 1}: ${fmt(v)}`}</title></path>
        {v / tot > 0.06 && <text x={cx + (R + r0) / 2 * Math.cos(mid)} y={cy + (R + r0) / 2 * Math.sin(mid) + 3} textAnchor="middle" className="xc-val">{chart.labels ? `${fmt(v)} (${Math.round((v / tot) * 100)}%)` : `${Math.round((v / tot) * 100)}%`}</text>}</g>;
    })}</Frame>);
  }
  if (bubble) return <Frame>{bubbleBody({ chart, data, px, py, pw, ph })}</Frame>;

  const catLabel = (i) => { const c = data[0].cats[i]; return c == null ? String(i + 1) : String(typeof c === "number" && c > 20000 && c < 80000 ? new Date((c - 25569) * 864e5).toLocaleDateString() : c); };
  const stacked = (chart.grouping === "stacked" || chart.grouping === "percentStacked") && (type === "bar" || type === "area"), pct = chart.grouping === "percentStacked" && stacked;
  const scatter = type === "scatter", bars = type === "bar" ? data.filter((s) => s.kind !== "line") : [], lined = type === "bar" ? data.filter((s) => s.kind === "line") : data;
  const xs = scatter ? Array.from({ length: n }, (_, i) => (isFinite(num(data[0].cats[i])) && data[0].cats[i] !== "" && data[0].cats[i] != null ? num(data[0].cats[i]) : i + 1)) : null;
  let lo = 0, hi = 0;
  const stackSet = type === "bar" ? bars : data;
  if (stacked) {
    for (let i = 0; i < n; i++) { let pos = 0, neg = 0; for (const s of stackSet) { const v = isFinite(s.ys[i]) ? s.ys[i] : 0; v >= 0 ? (pos += v) : (neg += v); } hi = Math.max(hi, pct ? 100 : pos); lo = Math.min(lo, neg); }
    if (type === "bar") for (const s of lined) for (const v of s.ys) if (isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
  } else for (const s of data) for (const v of s.ys) if (isFinite(v)) { hi = Math.max(hi, v); lo = Math.min(lo, v); }
  if (scatter) { const all = data.flatMap((s) => s.ys.filter(isFinite)); lo = Math.min(0, ...all); }
  const step = nice((hi - lo) / 4 || 1);
  let top = Math.ceil(hi / step) * step || step, bot = lo < 0 ? Math.floor(lo / step) * step : 0;
  if (isFinite(chart.yMin) && chart.yMin !== null && chart.yMin !== "") bot = +chart.yMin;
  if (isFinite(chart.yMax) && chart.yMax !== null && chart.yMax !== "") top = +chart.yMax;
  if (top <= bot) top = bot + step;
  const span = top - bot || 1, st2 = (top - bot) / 4 > 0 ? nice((top - bot) / 4) : step;
  const ticks = []; for (let k = 0, v = Math.ceil(bot / st2) * st2; k <= 12 && v <= top + 1e-9; k++, v += st2) ticks.push(v);

  if (radar) {
    const cx = px + pw / 2, cy = py + ph / 2, R = Math.max(10, Math.min(pw, ph) / 2 - 18), m = Math.max(3, n), ang = (i) => -Math.PI / 2 + (i / m) * Math.PI * 2, rv = (v) => ((v - Math.min(0, bot)) / ((top - Math.min(0, bot)) || 1)) * R;
    return (<Frame>
      {[1, 2, 3, 4].map((k) => <polygon key={k} points={Array.from({ length: m }, (_, i) => `${cx + (R * k / 4) * Math.cos(ang(i))},${cy + (R * k / 4) * Math.sin(ang(i))}`).join(" ")} fill="none" className="xc-grid" />)}
      {Array.from({ length: m }, (_, i) => <g key={i}><line x1={cx} y1={cy} x2={cx + R * Math.cos(ang(i))} y2={cy + R * Math.sin(ang(i))} className="xc-grid" />
        <text x={cx + (R + 9) * Math.cos(ang(i))} y={cy + (R + 9) * Math.sin(ang(i)) + 3} textAnchor="middle" className="xc-lbl">{catLabel(i).slice(0, 10)}</text></g>)}
      {data.map((s, k) => { const pts = Array.from({ length: m }, (_, i) => { const v = isFinite(s.ys[i]) ? s.ys[i] : 0; return [cx + rv(v) * Math.cos(ang(i)), cy + rv(v) * Math.sin(ang(i))]; });
        return <g key={k}><polygon points={pts.map((p) => p.join(",")).join(" ")} fill={s.color} fillOpacity="0.18" stroke={s.color} strokeWidth="1.6" />{pts.map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="2.2" fill={s.color}><title>{`${s.name} ${catLabel(i)}: ${fmt(s.ys[i])}`}</title></circle>)}</g>; })}
    </Frame>);
  }

  const vpos = (v) => (horiz ? px + ((v - bot) / span) * pw : py + ph - ((v - bot) / span) * ph);
  const xv = scatter ? xs.filter(isFinite) : [], xmin = scatter ? Math.min(...xv) : 0, xmax = scatter ? Math.max(...xv) : 1, xspan = xmax - xmin || 1;
  const cpos = (i) => (scatter ? px + (((xs[i] ?? i) - xmin) / xspan) * pw : horiz ? py + ((i + 0.5) / n) * ph : px + ((i + 0.5) / n) * pw);
  const band = (horiz ? ph : pw) / n, skip = Math.max(1, Math.ceil(n / Math.max(2, Math.floor((horiz ? ph / 12 : pw / 48)))));
  const grid = chart.grid !== false, lab = chart.labels;
  return (<Frame>
    {ticks.map((v, i) => horiz
      ? <g key={i}>{grid && <line x1={vpos(v)} x2={vpos(v)} y1={py} y2={py + ph} className="xc-grid" />}<text x={vpos(v)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{fmt(v)}</text></g>
      : <g key={i}>{grid && <line x1={px} x2={px + pw} y1={vpos(v)} y2={vpos(v)} className="xc-grid" />}<text x={px - 4} y={vpos(v) + 3} textAnchor="end" className="xc-lbl">{fmt(v)}</text></g>)}
    {!scatter && Array.from({ length: n }, (_, i) => i).filter((i) => i % skip === 0).map((i) => horiz
      ? <text key={i} x={px - 4} y={cpos(i) + 3} textAnchor="end" className="xc-lbl">{catLabel(i).slice(0, 10)}</text>
      : <text key={i} x={cpos(i)} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{catLabel(i).slice(0, 10)}</text>)}
    {scatter && [0, 1, 2, 3, 4].map((k) => { const v = xmin + (xspan * k) / 4; return <text key={k} x={px + (pw * k) / 4} y={py + ph + 12} textAnchor="middle" className="xc-lbl">{fmt(v)}</text>; })}
    {bars.map((s, k) => s.ys.map((v, i) => {
      if (!isFinite(v)) return null;
      const col = s.pts[i] || s.color;
      let a, b;
      if (stacked) { let base = 0; for (let j = 0; j < k; j++) { const u = bars[j].ys[i]; if (isFinite(u) && (u >= 0) === (v >= 0)) base += u; } const sc = pct ? 100 / (bars.reduce((t, d) => t + (isFinite(d.ys[i]) ? Math.abs(d.ys[i]) : 0), 0) || 1) : 1; a = vpos(base * sc); b = vpos((base + v) * sc); }
      else { a = vpos(Math.max(bot, Math.min(0, top))); b = vpos(Math.min(top, Math.max(bot, v))); }
      const bw = stacked ? band * 0.7 : (band * 0.8) / bars.length, off = stacked ? band * 0.15 : band * 0.1 + k * bw, c0 = (horiz ? py : px) + i * band + off;
      const tx = horiz ? Math.max(a, b) + 3 : c0 + bw / 2, ty = horiz ? c0 + bw / 2 + 3 : Math.min(a, b) - 3;
      return <g key={`${k}-${i}`}>{horiz ? <rect x={Math.min(a, b)} y={c0} width={Math.abs(b - a)} height={bw} fill={col}><title>{`${s.name} ${catLabel(i)}: ${fmt(v)}`}</title></rect>
        : <rect x={c0} y={Math.min(a, b)} width={bw} height={Math.abs(b - a)} fill={col}><title>{`${s.name} ${catLabel(i)}: ${fmt(v)}`}</title></rect>}
        {lab && !stacked && band > 14 && <text x={tx} y={ty} textAnchor={horiz ? "start" : "middle"} className="xc-lbl">{fmt(v)}</text>}</g>;
    }))}
    {lined.map((s, k) => {
      const base = stacked && type === "area" ? Array.from({ length: n }, (_, i) => data.slice(0, data.indexOf(s)).reduce((t, d) => t + (isFinite(d.ys[i]) ? d.ys[i] : 0), 0)) : null;
      const pts = s.ys.map((v, i) => (isFinite(v) ? [cpos(i), vpos(v + (base ? base[i] : 0)), i, v] : null)).filter(Boolean); if (!pts.length) return null;
      if (scatter) pts.sort((p, q) => p[0] - q[0]);
      const line = pts.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join("");
      const noLine = scatter && chart.lines === false, dots = noLine || (pts.length <= 40 && type !== "area");
      return <g key={k}>{type === "area" && <path d={`${line}L${pts[pts.length - 1][0]},${vpos(Math.max(bot, 0))}L${pts[0][0]},${vpos(Math.max(bot, 0))}Z`} fill={s.color} opacity="0.55" />}
        {!noLine && <path d={line} fill="none" stroke={s.color} strokeWidth="1.6" />}
        {dots && pts.map((p) => <circle key={p[2]} cx={p[0]} cy={p[1]} r="2.6" fill={s.color}><title>{`${s.name} ${scatter ? fmt(xs[p[2]]) : catLabel(p[2])}: ${fmt(p[3])}`}</title></circle>)}
        {lab && pts.length <= 60 && pts.map((p) => <text key={`l${p[2]}`} x={p[0]} y={p[1] - 5} textAnchor="middle" className="xc-lbl">{fmt(p[3])}</text>)}</g>;
    })}
    <line x1={px} x2={px + pw} y1={horiz ? py + ph : vpos(Math.max(bot, Math.min(0, top)))} y2={horiz ? py + ph : vpos(Math.max(bot, Math.min(0, top)))} className="xc-axis" />
  </Frame>);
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

<!-- FILE: frontend/src/align.js sha256=41a03affa881682f20465e75c8e4c1d3e73412aad70af11d3f7844cbd60e9780 -->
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
  const areaH = document.documentElement.clientHeight || window.innerHeight;
  // hauteur ajustée à la fenêtre (agrandie ou réduite), plancher de 140 px (ascenseur si trop de rangées)
  const rowH = Math.max(140, Math.floor((areaH - y0 - MARGIN - GAP * (rowsOut.length - 1)) / rowsOut.length));
  rowsOut.forEach((r, ri) => {
    let xx = x0;
    for (const { t, w } of r) { place.set(t.id, { x: xx, y: y0 + ri * (rowH + GAP), w, h: rowH }); xx += w + GAP; }
  });
  return tiles.map((t) => (place.has(t.id) ? { ...t, ...place.get(t.id) } : t));
}

```

<!-- FILE: frontend/src/api.js sha256=e44b88efcbde0961d52a80a49fff253682d6bfc3301dc9d2a919aa88ea840c21 -->
```javascript
// En dev, le proxy Vite sert /api ; en prod (file:// dans Electron) on vise la Gateway directement.
export const API = import.meta.env?.DEV ? "" : "http://127.0.0.1:8000";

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
export const securePost = (path, body) => secureCall(path, "POST", body);
export const soundsApi = {
  list: () => secureCall("/api/sounds"),
  add: (name, data) => secureCall("/api/sounds/add", "POST", { name, data }),
  get: (name) => secureCall(`/api/sounds/get?name=${encodeURIComponent(name)}`),
  remove: (name) => secureCall("/api/sounds/remove", "POST", { name }),
};
export const excelApi = {
  list: () => secureCall("/api/excel"),
  save: (name, data) => secureCall("/api/excel/save", "POST", { name, data }),
  get: (name) => secureCall(`/api/excel/get?name=${encodeURIComponent(name)}`),
  remove: (name) => secureCall("/api/excel/remove", "POST", { name }),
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

// Réseau (proxy sortant) : réglage côté Gateway ; Electron reçoit le même pour la page et les tuiles web.
export const networkApi = {
  get: () => secureCall("/api/network"),
  save: (cfg) => secureCall("/api/network/save", "PUT", cfg).then(async (r) => { await networkApi.sync(); return r; }),
  test: () => secureCall("/api/network/test", "POST", {}),
  sync: () => (window.dashboard?.setProxy ? secureCall("/api/network/electron").then((c) => window.dashboard.setProxy(c)).catch(() => {}) : Promise.resolve()),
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

// Tuile Chat : conversation avec le LLM actif (mcp = nom d'un MCP en lecture seule, ou vide)
export const chatApi = {
  send: (messages, mcp) => secureCall("/api/chat", "POST", { messages, mcp: mcp || "" }),
  mcps: () => fetch(`${API}/api/mcps/catalog`).then((r) => (r.ok ? r.json() : [])).catch(() => []),
};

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

<!-- FILE: frontend/src/debug.js sha256=44c6162056b152d3035a11ddd2b714017a542dd1b0b77e40064114bdd24dfd15 -->
```javascript
// Mode débogage : désactivé par défaut. Une fois activé, il garde en mémoire (tampon circulaire) la console, les erreurs, les appels
// réseau vers la Gateway (méthode, chemin, statut, durée : jamais les corps, en-têtes ni valeurs de requête) et un instantané des tuiles
// (type, position, taille). À la désactivation, `stop()` renvoie le rapport à enregistrer ; rien ne quitte la machine.
import { useSyncExternalStore } from "react";
import { API } from "./api.js";

const KEY = "dashboard-debug";
const MAX = 3000;
const LEVELS = ["log", "info", "warn", "error", "debug"];

let on = false;
let buf = [];
let started = 0;
let restore = null;
let report = null; // rapport prêt à enregistrer (fenêtre de fin de session)
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export function redact(text) {
  return String(text)
    .replace(/(bearer\s+)[\w.~+/=-]{8,}/gi, "$1[masqué]")
    .replace(/((?:token|password|passwd|secret|api[_-]?key|authorization|cookie)["']?\s*[:=]\s*["']?)[^\s"',;&}]{3,}/gi, "$1[masqué]")
    .replace(/([?&](?:token|key|password|secret|auth)=)[^&\s"']+/gi, "$1[masqué]");
}

const clip = (s, n = 2000) => { const x = redact(s); return x.length > n ? x.slice(0, n) + "…[tronqué]" : x; };
const fmt = (a) => { try { return typeof a === "string" ? a : a instanceof Error ? `${a.name}: ${a.message}\n${a.stack || ""}` : JSON.stringify(a); } catch { return String(a); } };

export function push(kind, data) {
  if (!on) return;
  buf.push({ t: Date.now() - started, kind, ...data });
  if (buf.length > MAX) buf.splice(0, buf.length - MAX);
}

// Chemin seul : les valeurs de la query string (jetons, filtres) ne sont jamais conservées.
export function safeUrl(u) {
  try {
    const x = new URL(String(u), "http://local");
    const keys = [...x.searchParams.keys()];
    return x.pathname + (keys.length ? `?${keys.join("&")}` : "");
  } catch { return String(u).slice(0, 80); }
}

function hook() {
  const saved = { console: {}, fetch: window.fetch };
  for (const lv of LEVELS) {
    const orig = console[lv];
    saved.console[lv] = orig;
    console[lv] = (...a) => { push("console", { level: lv, msg: clip(a.map(fmt).join(" ")) }); orig.apply(console, a); };
  }
  const onErr = (e) => push("error", { msg: clip(e.message || String(e.error)), src: `${String(e.filename || "").split("/").pop()}:${e.lineno || 0}`, stack: clip(e.error?.stack || "", 3000) });
  const onRej = (e) => push("error", { msg: clip(`Promesse rejetée : ${fmt(e.reason)}`), stack: clip(e.reason?.stack || "", 3000) });
  window.addEventListener("error", onErr);
  window.addEventListener("unhandledrejection", onRej);
  window.fetch = async (input, init) => {
    const url = safeUrl(typeof input === "string" ? input : input?.url), method = (init?.method || input?.method || "GET").toUpperCase(), t0 = performance.now();
    try {
      const r = await saved.fetch.call(window, input, init);
      push("net", { method, url, status: r.status, ms: Math.round(performance.now() - t0) });
      return r;
    } catch (e) {
      push("net", { method, url, error: clip(e.message), ms: Math.round(performance.now() - t0) });
      throw e;
    }
  };
  return () => {
    for (const lv of LEVELS) console[lv] = saved.console[lv];
    window.fetch = saved.fetch;
    window.removeEventListener("error", onErr);
    window.removeEventListener("unhandledrejection", onRej);
  };
}

export function snapshot() {
  const root = document.documentElement;
  const tiles = [...document.querySelectorAll(".tile")].map((el) => ({
    id: el.dataset.tileId || undefined, title: el.querySelector(".tile-title")?.textContent?.slice(0, 40),
    x: Math.round(el.offsetLeft), y: Math.round(el.offsetTop), w: el.offsetWidth, h: el.offsetHeight,
  }));
  return {
    theme: root.dataset.theme, eco: root.dataset.eco, lang: root.lang, tiles,
    storageKeys: Object.keys(localStorage).filter((k) => k.startsWith("dashboard")),
    userAgent: navigator.userAgent, screen: `${screen.width}x${screen.height}@${window.devicePixelRatio}`, window: `${innerWidth}x${innerHeight}`,
    jsHeapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
  };
}

export const isOn = () => on;

export function start() {
  if (on) return;
  on = true; started = Date.now(); buf = []; report = null;
  restore = hook();
  localStorage.setItem(KEY, "1");
  push("session", { msg: "Mode débogage activé" });
  emit();
}

// Arrête la collecte et prépare le rapport (renvoyé aussi, et lisible par `pendingReport()` pour la fenêtre d'enregistrement).
export async function stop() {
  if (!on) return null;
  push("session", { msg: "Mode débogage désactivé" });
  const events = buf.slice();
  const durationS = Math.round((Date.now() - started) / 1000);
  const snap = snapshot();
  let host = null;
  try { host = await window.dashboard?.debug?.collect?.(); } catch { /* hors Electron */ }
  let health = null;
  try { const r = await fetch(`${API}/api/health`); if (r.ok) health = await r.json(); } catch { /* Gateway indisponible */ }
  restore?.(); restore = null; on = false; buf = [];
  localStorage.removeItem(KEY);
  report = {
    format: "dashboard-debug/1", generated: new Date().toISOString(), durationS,
    counts: { events: events.length, errors: events.filter((e) => e.kind === "error" || e.level === "error").length, net: events.filter((e) => e.kind === "net").length },
    interface: snap, host, health, events,
  };
  emit();
  return report;
}

export const pendingReport = () => report;
export const dismissReport = () => { report = null; emit(); };
export const reportText = (r) => redact(JSON.stringify(r, null, 1));

// Reprise après un rechargement de la fenêtre pendant une session de débogage.
export function resume() { if (localStorage.getItem(KEY) === "1") start(); }

const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export function useDebug() {
  const o = useSyncExternalStore(subscribe, () => on);
  const r = useSyncExternalStore(subscribe, () => report);
  return { on: o, report: r };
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

<!-- FILE: frontend/src/infoContent.js sha256=6bdd27ea8a0afed50bdff50ede3839c4e23667cd352ff1b7090ffc921700fd76 -->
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
      "Client mail, rédaction : réponses et nouveaux messages acceptent le gras, l'italique, le souligné, les listes et les liens. Le message d'origine s'affiche sous la saisie et part avec la réponse ; décochez « Joindre le message d'origine » pour l'enlever. Un texte collé perd sa mise en forme.",
      "Client mail, comptes : pour Gmail, Orange et Free, les serveurs se remplissent seuls à partir de l'adresse et restent modifiables ; effacer l'adresse les efface. L'œil affiche le mot de passe saisi. Google refuse le mot de passe habituel : créez un « mot de passe d'application » sur https://myaccount.google.com/apppasswords.",
      "Client mail, lecture : les messages s'affichent avec leur mise en page, sans aucun script. Les images distantes sont bloquées tant que vous ne cliquez pas « Afficher les images ». « Texte seul » revient à la version simple.",
      "Panne réseau : les tuiles connectées affichent l'image « Réseau coupé ou service injoignable » et gardent, quand elles le peuvent, les dernières données reçues.",
      "Note post-it : texte libre enregistré avec la tuile.",
      "Calculatrice : clavier géré (chiffres, + − * /, Entrée, Échap, Retour arrière).",
      "Client mail : une tuile neuve demande quel compte afficher ou en crée un (adresse, mot de passe, IMAP ou POP3 avec serveur et port, SMTP avec sécurité). Les serveurs sont suggérés d'après ton adresse et la connexion est testée avant l'enregistrement.",
      "Il sait lire, écrire, répondre, transférer, supprimer (vers la corbeille en IMAP), marquer non lu, mettre une étoile, rechercher, déplacer vers un dossier (IMAP) et paginer. Un clic sur ⚙ Réglages modifie les serveurs si ton fournisseur change.",
      "POP3 : option « Rapatrier ». Cochée, ↻ copie les nouveaux mails sur ta machine puis les supprime du serveur ; décochée, la lecture se fait directement sur le serveur, rien n'est copié. IMAP ne rapatrie jamais rien.",
      "La mise en page s'adapte à la taille de la tuile : un volet, deux volets, ou dossiers + liste + message.",
      "Le compte (serveurs, adresse, identifiant, mot de passe) n'existe que dans le coffre chiffré : aucun fichier du projet ne le contient.",
      "Lanceur d'application : mini-tuile (icône + nom) qui démarre l'application pointée, choisie avec « Parcourir… » (exécutable, raccourci .desktop, document) ou tapée (nom de commande du PATH). L'icône se choisit dans une liste livrée avec le dashboard (ou reprend celle de l'application) et prend les couleurs du thème ; elle réagit comme les tuiles : halo au survol, contour tournant et lever de soleil à chaque lancement en thème Braise. Le lancement est fait par Electron, sans shell, uniquement pour la cible enregistrée dans la tuile.",
      "Horloge : l'heure d'une ville au choix, en numérique (24 h ou AM/PM) ou sur cadran, dans une mini-tuile. La ville se choisit avec ⚙ (fuseau donné par la recherche) ; le bouton 🕐 bascule cadran / numérique. Un petit monument du pays à gauche du nom de la ville (cathédrale pour la France, Big Ben, Colisée, torii, pyramides…). Menu + > Apps > Horloge.",
      "Rapport : tuile de tableau de bord de données configurable (indicateurs KPI, courbes/colonnes à double axe, classement, répartition, tableau, entonnoir). Les sources sont une API HTTP (JSON/CSV, jeton dans le coffre), un outil MCP en lecture seule, une feuille du Tableur ou du JSON collé. ⚙ Configurer pour ajouter des blocs, choisir les champs, l'actualisation automatique et le style (thème ou papier clair) ; Imprimer / PDF ; « Exemple » charge un rapport complet. Menu + > Apps > Rapport.",
      "Tableur : formules Excel (~430 fonctions FR/EN (lois statistiques, finance, ingénierie, base de données, REDUCE/SCAN/TAKE/VSTACK…), LET, LAMBDA, FILTER, SORT, XLOOKUP, références de tableaux, résultats qui se déversent), vérifiées contre les valeurs calculées par Excel sur des classeurs réels. L'import .xlsx/.xltx/.ods reprend les graphiques (barres, courbes, aires, secteurs, nuages), qui suivent les cellules. « 🗂 Dossier Excel » range les classeurs dans le dossier Excel du Dashboard (enregistrer, rouvrir, télécharger, supprimer) : il est sauvegardé et restauré avec le reste.",
      "Chat : tuile de discussion avec le LLM local, des points animés signalent la réponse à venir. Mode débogage (menu + > Diagnostic) : journal des erreurs et des appels, secrets masqués, copiable pour un rapport. Résilience : une erreur dans une tuile (ou dans un graphique importé) affiche un repli avec « Réessayer » / « Fermer la tuile » et ne plante jamais le Dashboard.",
      "Météo : mini-tuile avec une image (soleil, nuage, pluie, neige, orage…), le nom de la ville et la température. Au survol seulement, l'image s'anime : nuage qui arrive, pluie ou neige qui tombe, soleil qui tourne et brille, éclair, brouillard qui glisse, lune qui luit (coupé en mode économique). Le ⚙ de la tuile permet de chercher une ville et de choisir l'unité (Celsius ou Fahrenheit) ; le bouton °C/°F la change d'un clic. Un clic sur la tuile ouvre le détail : ressenti, humidité, vent, précipitations et prévisions sur 5 jours. Données : Open-Meteo, gratuit, sans compte ni clé.",
      "Santé de l'application : charge machine, CPU/mémoire de la Gateway, moteur LLM, processus MCP et orphelins. « Nettoyer les orphelins » les arrête ; « Stop / Start » arrête tout (Gateway, MCP, LLM) puis relance proprement et recharge la fenêtre.",
      "Écrans (menu + > ⚙ Réglages > Écrans) : jusqu'à 4 écrans, chacun avec ses tuiles et son thème. Le « + » à côté du dessin d'écran en crée un, un clic sur une boîte (ou F1 à F4) bascule, le « × » supprime le dernier.",
      "Didacticiel de démarrage et Mode démo : à la première installation, un écran virtuel présente le mode fenêtre, le plein écran (avec ou sans la barre du haut), les tuiles et leurs options, les écrans, MCP, pages web, skills et l'aide. Il réutilise les vrais menus et tuiles, mais rien n'est enregistré. Menu + > Thème > Mode démo le relance et le réactive à chaque démarrage.",
      "Notifications de bureau : mail urgent, rendez-vous dans 10 min, nouveau ticket Jira (réglables dans le menu +). Elles partent des tuiles ouvertes, sans doublon. Secrets : mots de passe et jetons des MCP, comptes mail et clés d'API ne sont gardés que dans le coffre chiffré ; au démarrage, une fenêtre demande le mot de passe maître et les MCP concernés ne démarrent qu'après. Coffre verrouillé : un MCP qui a un secret ne démarre pas et sa tuile le dit, avec un bouton pour déverrouiller ; la demande au démarrage se règle dans la tuile Coffre. Alerte sonore : le bouton cloche de l'en-tête d'une tuile Skill, MCP ou Agenda l'active en cas de problème (erreur, mail urgent, nouveau ticket), en boucle ou non, avec un son embarqué ou ajouté (mp3, wav, ogg…), sauvegardé avec la configuration. Le même panneau règle tous les sons : coupure générale, volume et plage « ne pas déranger » (qui peut passer minuit). Sur une tuile MCP, des déclencheurs au choix : le MCP devient inactif, un mot apparaît dans le résultat, ou le résultat compte au moins N lignes."] },
    en: { title: "Apps: note, calculator, mail, launcher, weather", intro: "“Apps” section of the + menu. Each click opens a new tile: you can have as many as you like.", points: [
      "Mail client, writing: replies and new messages accept bold, italic, underline, lists and links. The original message is shown below and is sent with the reply; untick “Include the original message” to leave it out. Pasted text loses its formatting.",
      "Mail client, accounts: for Gmail, Orange and Free the servers are filled in from the address and stay editable; erasing the address erases them. The eye shows the typed password. Google rejects your usual password: create an “app password” at https://myaccount.google.com/apppasswords.",
      "Mail client, reading: messages keep their layout, without any script. Remote images are blocked until you click “Show images”. “Plain text” goes back to the simple version.",
      "Network down: connected tiles show the “Network down or service unreachable” picture and keep the last data received when they can.",
      "Sticky note: free text saved with the tile.",
      "Calculator: keyboard supported (digits, + − * /, Enter, Esc, Backspace).",
      "Mail client: a new tile asks which account to show or creates one (address, password, IMAP or POP3 with server and port, SMTP with security). Servers are suggested from your address and the connection is tested before saving.",
      "It can read, write, reply, forward, delete (to Trash on IMAP), mark unread, star, search, move to a folder (IMAP) and paginate. ⚙ Settings edits the servers if your provider changes.",
      "POP3: “Download” option. Ticked, ↻ copies new mails to your machine then deletes them from the server; unticked, mails are read straight from the server and nothing is copied. IMAP never downloads anything.",
      "The layout adapts to the tile size: one pane, two panes, or folders + list + message.",
      "The account (servers, address, username, password) exists only in the encrypted vault: no project file contains it.",
      "App launcher: a mini tile (icon + name) that starts the pointed application, chosen with “Browse…” (executable, .desktop shortcut, document) or typed (a command name from PATH). The icon comes from a list shipped with the dashboard (or reuses the application's own) and takes the theme colors; it reacts like tiles do: glow on hover, rotating outline and sunrise at each launch in the Braise theme. Launching is done by Electron, without a shell, only for the target saved in the tile.",
      "Clock: the time in a city of your choice, digital (24 h or AM/PM) or on a dial, in a mini tile. Pick the city with ⚙ (time zone given by the search); the 🕐 button switches between dial and digital. A small landmark of the country appears left of the city name (cathedral for France, Big Ben, Colosseum, torii, pyramids…). Menu + > Apps > Clock.",
      "Report: a configurable data-dashboard tile (KPIs, dual-axis lines/columns, ranking, breakdown, table, funnel). Sources are an HTTP API (JSON/CSV, token in the vault), a read-only MCP tool, a Spreadsheet sheet or pasted JSON. Use Configure to add blocks, pick fields, auto-refresh and style (theme or light paper); Print / PDF; “Example” loads a complete report. Menu + > Apps > Report.",
      "Spreadsheet: Excel formulas (~430 FR/EN functions (statistical distributions, finance, engineering, database, REDUCE/SCAN/TAKE/VSTACK…), LET, LAMBDA, FILTER, SORT, XLOOKUP, table references, spilling results), checked against Excel's own computed values on real workbooks. Importing .xlsx/.xltx/.ods brings the charts (bars, lines, areas, pies, scatter) which follow the cells. “🗂 Excel folder” stores workbooks in the Dashboard Excel folder (save, reopen, download, delete): it is backed up and restored with everything else.",
      "Chat: a discussion tile with the local LLM, animated dots show the reply is coming. Debug mode (+ menu > Diagnostics): error and call log, secrets masked, copyable for a report. Resilience: an error in a tile (or in an imported chart) shows a fallback with “Retry” / “Close tile” and never crashes the Dashboard.",
      "Weather: a mini tile with an image (sun, cloud, rain, snow, thunderstorm…), the city name and the temperature. On hover only, the image animates: a cloud drifts in, rain or snow falls, the sun spins and shines, lightning flashes, fog slides, the moon glows (off in eco mode). The tile's ⚙ lets you search a city and pick the unit (Celsius or Fahrenheit); the °C/°F button switches it in one click. Clicking the tile opens the details: feels-like, humidity, wind, precipitation and a 5-day forecast. Data: Open-Meteo, free, no account or key.",
      "Application health: machine load, Gateway CPU/memory, LLM engine, MCP and orphan processes. “Clean up orphans” stops them; “Stop / Start” stops everything (Gateway, MCP, LLM), restarts cleanly and reloads the window.",
      "Screens (+ menu > ⚙ Settings > Screens): up to 4 screens, each with its own tiles and theme. The « + » next to the screen drawing creates one, click a box (or F1 to F4) to switch, the « × » deletes the last one.",
      "Startup tutorial and Demo mode: on first install a virtual screen walks through window mode, full screen (with or without the top bar), tiles and their options, screens, MCPs, web pages, skills and help. It reuses the real menus and tiles, but nothing is saved. Menu + > Settings > Theme > Demo mode relaunches it and re-enables it at every startup.",
      "Desktop notifications: urgent mail, meeting in 10 min, new Jira ticket (configurable in the + menu). They come from open tiles, never repeated. Secrets: MCP passwords and tokens, mail accounts and API keys are kept only in the encrypted vault; at startup a window asks for the master password and the MCPs concerned start only afterwards. Locked vault: an MCP that has a secret does not start and its tile says so, with a button to unlock; the startup prompt is set in the Vault tile. Sound alert: the bell button in the header of a Skill, MCP or Calendar tile turns it on for problems (error, urgent mail, new ticket), looping or not, with a built-in or added sound (mp3, wav, ogg…), saved with the configuration. The same panel sets all sounds: global mute, volume and a “do not disturb” time range (it may cross midnight). On an MCP tile, custom triggers: the MCP goes down, a word appears in the result, or the result has at least N rows."] },
  },
  {
    id: "sheet", icon: "🧮",
    fr: { title: "Tableur : formules, outils et graphiques", intro: "Le Tableur est une grille de cellules, comme Excel ou LibreOffice Calc : vous y rangez des nombres et du texte, puis vous faites calculer et dessiner le résultat. Ouvrez-le par le menu + > Apps > Tableur. Par exemple, un artisan y note ses ventes du mois et obtient le total et un graphique sans rien recopier.", points: [
      "Ouvrir et enregistrer. Le bouton 📂 ouvre les fichiers .xlsx, .xltx, .ods, .csv et les anciens .xls, avec leurs couleurs conditionnelles et leurs graphiques. Le bouton ⬇ enregistre en xlsx, ods ou csv. Si vous voulez garder vos classeurs au même endroit que le Dashboard, utilisez « 🗂 Dossier Excel ».",
      "Une formule est un calcul qui commence par le signe =. Tapez =SOMME(B2:B13) dans une cellule : elle affiche le total des cellules de B2 à B13 et se met à jour dès qu'une valeur change. Les noms de fonctions fonctionnent en français comme en anglais (SOMME ou SUM, RECHERCHEX ou XLOOKUP), et il en existe environ 430. Le bouton fx ouvre la liste par catégorie, avec une zone de recherche.",
      "Quand une formule renvoie plusieurs valeurs, elles s'étalent dans les cellules voisines. Exemple : =TRIER(A2:B20;2) affiche la liste complète classée selon la deuxième colonne, sans que vous ayez à recopier la formule.",
      "Le bouton 🛠 Outils regroupe les actions courantes ; le clic droit sur une cellule, un en-tête de colonne ou un en-tête de ligne les propose aussi. Pour les lignes et les colonnes, vous pouvez insérer, supprimer, dupliquer, masquer et ajuster la largeur. Pour les nombres, vous pouvez prendre la partie entière (12,7 devient 12), arrondir, multiplier, ou passer en pourcentage.",
      "Pour le texte, les outils mettent en majuscules, en minuscules ou en « Nom Propre », retirent les espaces en trop et les accents, ajoutent un préfixe ou un suffixe, ou remplacent un mot par un autre. Pour les données, vous pouvez supprimer les doublons, enlever les lignes vides, transposer, scinder une colonne, ou concaténer deux colonnes. Exemple : avec Prénom en A et Nom en B, l'outil Concaténer écrit en C la formule =A2&\" \"&B2 et vous obtenez « Marie Dupont ». Sur une cellule qui contient déjà une formule, l'outil l'enveloppe (par exemple =ARRONDI(…)) au lieu de la remplacer par une valeur figée.",
      "Créer un graphique, pas à pas. Un graphique est un dessin qui suit vos cellules : si une valeur change, le dessin change. Prenons l'exemple de six mois de ventes. 1) Tapez « Mois » en A1 et « Ventes » en B1, puis les mois en A2:A7 et les montants en B2:B7. 2) Sélectionnez A1:B7, titres compris, car la première ligne sert de nom aux séries. 3) Cliquez « 📊 Graphique » : l'assistant s'ouvre. 4) Choisissez le type : colonne pour comparer, ligne pour suivre une évolution, secteurs pour une répartition. 5) Vérifiez la plage de données, puis réglez « Séries en colonnes » et « Première ligne comme étiquette ». 6) Ajoutez un titre, les titres des axes et la légende. 7) Contrôlez l'aperçu, puis cliquez « Insérer ».",
      "Plusieurs séries. Si vous ajoutez une colonne « Charges » en C, sélectionnez A1:C7 : l'assistant crée deux séries. Dans la liste Séries, vous pouvez en renommer une, changer ses cellules, en ajouter ou en retirer. Pour comparer des ventes en euros et un nombre de clients, choisissez le type « Colonne et ligne » et affichez la série des clients sur l'axe Y de droite : les deux échelles restent lisibles.",
      "Une fois posé, le graphique se manipule directement. ✥ le déplace, la poignée en bas à droite le redimensionne, ✎ rouvre l'assistant, ⧉ le duplique et × le supprime. Le bouton ▤ affiche ou masque tous les graphiques. Les graphiques contenus dans un fichier Excel importé s'affichent et se modifient de la même façon.",
      "Quel type choisir ? Une colonne par mois pour comparer des valeurs ; une ligne pour une évolution dans le temps, avec les dates en première colonne ; des secteurs pour des parts d'un total, avec une seule série ; un nuage de points (XY) pour voir si deux grandeurs varient ensemble.",
      "Le Tableur gère aussi la mise en forme conditionnelle (une cellule devient rouge sous un seuil), les listes déroulantes de validation, les cellules fusionnées, le tri, les images, les noms définis et l'impression en PDF avec les graphiques. À savoir : le format .xls ne s'enregistre pas, et les graphiques créés avec l'assistant ne sont pas réécrits dans les exports xlsx et ods."] },
    en: { title: "Spreadsheet: formulas, tools and charts", intro: "The Spreadsheet is a grid of cells, like Excel or LibreOffice Calc: you store numbers and text, then let it compute and draw the result. Open it from the + menu > Apps > Spreadsheet. For example, a craftsman notes the month's sales and gets the total and a chart without copying anything.", points: [
      "Opening and saving. The 📂 button opens .xlsx, .xltx, .ods, .csv and legacy .xls files, with their conditional colours and charts. The ⬇ button saves as xlsx, ods or csv. To keep your workbooks next to the Dashboard, use “🗂 Excel folder”.",
      "A formula is a calculation that starts with the = sign. Type =SUM(B2:B13) in a cell: it shows the total of cells B2 to B13 and updates as soon as a value changes. Function names work in French and in English (SOMME or SUM, RECHERCHEX or XLOOKUP), and there are about 430 of them. The fx button opens the list by category, with a search box.",
      "When a formula returns several values, they spill into the neighbouring cells. Example: =SORT(A2:B20,2) shows the whole list ordered by its second column, without you copying the formula down.",
      "The 🛠 Tools button gathers the common actions; right-clicking a cell, a column header or a row header offers them too. For rows and columns you can insert, delete, duplicate, hide and adjust the width. For numbers you can take the integer part (12.7 becomes 12), round, multiply, or switch to a percentage.",
      "For text, the tools switch to UPPER, lower or Proper Case, remove extra spaces and accents, add a prefix or a suffix, or replace one word with another. For data, you can remove duplicates, delete blank rows, transpose, split a column, or concatenate two columns. Example: with First name in A and Last name in B, the Concatenate tool writes =A2&\" \"&B2 in C and you get “Marie Dupont”. On a cell that already holds a formula, the tool wraps it (for example =ROUND(…)) instead of replacing it with a frozen value.",
      "Creating a chart, step by step. A chart is a drawing that follows your cells: if a value changes, the drawing changes. Take six months of sales as an example. 1) Type “Month” in A1 and “Sales” in B1, then the months in A2:A7 and the amounts in B2:B7. 2) Select A1:B7, headers included, because the first row names the series. 3) Click “📊 Chart”: the wizard opens. 4) Pick the type: column to compare, line to follow a trend, pie for a breakdown. 5) Check the data range, then set “Series in columns” and “First row as label”. 6) Add a title, axis titles and the legend. 7) Check the preview, then click “Insert”.",
      "Several series. If you add a “Costs” column in C, select A1:C7: the wizard creates two series. In the Series list you can rename one, change its cells, add or remove one. To compare sales in euros with a number of customers, choose the “Column and line” type and show the customers series on the right-hand Y axis: both scales stay readable.",
      "Once placed, the chart is handled directly. ✥ moves it, the bottom-right handle resizes it, ✎ reopens the wizard, ⧉ duplicates it and × deletes it. The ▤ button shows or hides all charts. Charts contained in an imported Excel file display and edit the same way.",
      "Which type to pick? A column per month to compare values; a line for a trend over time, with dates in the first column; a pie for shares of a total, with a single series; an XY scatter to see whether two quantities move together.",
      "The Spreadsheet also handles conditional formatting (a cell turns red below a threshold), drop-down validation lists, merged cells, sorting, images, defined names and PDF printing with the charts. Good to know: the .xls format cannot be saved, and charts made with the wizard are not rewritten in xlsx and ods exports."] },
  },
  {
    id: "report", icon: "📈",
    fr: { title: "Rapport : graphiques depuis une API ou du JSON", intro: "La tuile Rapport dessine des indicateurs et des graphiques à partir de données qui ne sont pas dans une feuille. Une API est un service web qui renvoie des données quand on l'interroge ; le JSON est le format texte dans lequel ces données arrivent le plus souvent. Exemple : un responsable suit chaque mois le prix et le stock de son catalogue, fournis par l'API de son outil de gestion. Ouvrez la tuile par le menu + > Apps > Rapport.", points: [
      "Vos données, pas seulement des ventes. Le bouton « Exemple informatique » charge un tableau de production : disponibilité, erreurs, latence, processeur par serveur, niveaux de journaux, services et chaîne de livraison. « Exemple ventes » charge l'autre modèle.",
      "Formats acceptés, en texte collé ou depuis une API : une liste d'objets, même imbriquée ; du CSV ; du NDJSON (un objet JSON par ligne, comme dans beaucoup de journaux) ; un dictionnaire d'éléments de même forme, par exemple {\"srv1\":{\"cpu\":40},\"srv2\":{\"cpu\":90}}, où le nom devient le champ « key » ; des colonnes séparées, comme {\"labels\":[\"a\",\"b\"],\"values\":[1,2]}. Une source HTTP est limitée à 5 Mo.",
      "Première étape : une source. Ouvrez ⚙ Configurer, puis l'onglet Sources, et ajoutez-en une. Quatre types existent : une API HTTP, un outil MCP en lecture seule, une feuille du Tableur, ou du JSON ou du CSV collé directement. Cliquez ⟳ Actualiser pour charger les données.",
      "Avec du JSON collé, vous pouvez essayer sans rien configurer. Collez par exemple {\"monthly\":[{\"month\":\"Jan\",\"price\":410,\"stock\":120},{\"month\":\"Fév\",\"price\":425,\"stock\":98}]}. Ici, « monthly » est une liste, et chaque élément est une ligne avec un mois, un prix et un stock. Un CSV fonctionne aussi, à condition que la première ligne contienne les titres. Le bouton « Exemple » charge un rapport complet que vous pouvez imiter.",
      "Avec une API, vous donnez l'adresse http ou https, la méthode (GET pour lire, POST si le service l'exige) et les en-têtes demandés. Les en-têtes secrets, comme Authorization ou une clé d'API, sont rangés dans le coffre chiffré : ils n'apparaissent jamais dans le fichier du rapport. La réponse peut être du JSON ou du CSV, jusqu'à 5 Mo.",
      "Deuxième étape : un bloc. Dans l'onglet Bloc, ajoutez un indicateur (KPI) avec son évolution, des courbes et colonnes sur deux axes, un classement, une répartition, un tableau ou un entonnoir. Choisissez la source, puis indiquez dans « Liste de lignes » où se trouve la liste dans le JSON, en séparant les niveaux par des points. Avec l'exemple ci-dessus, tapez monthly ; si la liste est plus profonde, tapez par exemple data.items.0.rows.",
      "Ensuite, désignez les champs. Pour un graphique mensuel, prenez month pour l'axe horizontal, puis price et stock comme séries : ce sont des chemins relatifs à une ligne. Chaque série a son type (courbe, aire ou colonne), son axe (gauche ou droite), son libellé, un préfixe ou suffixe comme $ ou %, et un format (compact, par exemple 12 k). Vous pouvez ainsi montrer le stock en colonnes et le prix en courbe sur le même bloc.",
      "Le rapport peut s'actualiser seul à intervalle régulier, suivre le thème du Dashboard ou adopter un fond papier clair, et s'imprimer en PDF. Un classeur du Tableur peut aussi servir de source : vous traçez alors vos blocs à partir de ses cellules, sans refaire de graphique.",
      "Un exemple complet, pas à pas. Voici une API de démonstration qui simule six mois de ventes de Doliprane : c'est une simulation, toutes les données sont fictives. Vous l'appelez avec une adresse comme https://localhost:8443/api/ventes?produit=doliprane&mois=6&tendance=baisse&seed=7. Ce qui suit le point d'interrogation, ce sont les entrées : le produit, la durée, la tendance du prix, et une graine (seed) qui permet de rejouer exactement le même résultat.",
      "La réponse arrive en JSON : c'est la sortie. Voyons ce qu'elle contient. Une liste « jours » donne, pour chaque jour, la date, le prix de vente (prix_unitaire), le prix d'achat (prix_achat), les unités vendues, le chiffre d'affaires et la marge. Dans le Rapport, « jours » est la liste de lignes, et chaque nom de champ devient un champ de bloc.",
      "Dans le Rapport : ⚙ Configurer, onglet Sources, ＋ API HTTP, collez l'adresse, puis ⟳ Tester. Le message « N ligne(s) détectée(s) » vous dit que le Dashboard a trouvé la liste des jours. Si vous lisez « certificat du serveur non reconnu », ce n'est pas un bug : le service utilise un certificat qu'il a signé lui-même, et le Dashboard refuse ce qu'il ne peut pas vérifier. Indiquez le fichier .pem du service dans « Certificat de confiance », ou déclarez-le au lancement du Dashboard avec la variable SSL_CERT_FILE.",
      "Première statistique : le prix de vente. Ajoutez un bloc Indicateur (KPI), mettez « jours » dans Liste de lignes, « prix_unitaire » dans Champ valeur, et gardez le calcul « Dernière valeur ». Deuxième statistique : les unités vendues sur six mois, avec le champ unites_vendues et le calcul « Somme ». Puis ajoutez un bloc Courbes / colonnes : date pour l'axe horizontal, prix_unitaire en courbe sur l'axe de gauche, unites_vendues en colonnes sur l'axe de droite. Il faut deux axes, car des euros et des unités n'ont pas la même échelle.",
      "Pour la marge, l'API fournit aussi le prix d'achat, celui que la pharmacie paie à son fournisseur. Ajoutez un indicateur « Marge totale » (champ marge_totale, calcul Somme), puis un graphique avec le prix de vente et le prix d'achat en courbes, et la marge du jour en colonnes. Quand le prix de vente baisse alors que le prix d'achat monte, l'écart se resserre : la marge s'érode, et vous le voyez tout de suite.",
      "Configurer une connexion à une API, pas à pas : « Configurer », onglet « Sources », « API HTTP (JSON / CSV) », collez l'adresse du service, puis « Tester / actualiser ». Si tout va bien, la tuile annonce le nombre de lignes détectées. Sinon, le message sous le bouton dit pourquoi (adresse refusée, service arrêté, réponse vide, certificat inconnu) et le bouton « Voir l'aide » ouvre ce chapitre.",
      "« Données reçues » montre ce que la source a renvoyé : les objets, les listes avec leur nombre d'éléments et, pour chaque liste, les champs de la première ligne avec un exemple de valeur. Sélectionnez un bloc, puis cliquez « Utiliser comme lignes » sur une liste, ou « → Champ valeur » sur un champ : le bloc se renseigne sans rien taper. Vous extrayez ainsi vos données objet par objet, champ par champ.",
      "Chaque champ de l'éditeur porte une bulle « ? » qui l'explique en une phrase (survolez-la). Le bouton « ? Aide », en haut du panneau, ouvre directement ce chapitre.",
      "Un rapport neuf s'affiche sur fond clair, plus lisible. Pour changer d'habillage, ouvrez Options > Style visuel : une galerie de six habillages (Papier classique, Pastel doux, Ambre, Océan, Contraste, Nuit douce, Braise). Un style ne change que les couleurs et le fond, jamais les données, et vous pouvez ensuite modifier chaque couleur. Pour le dégradé sous la courbe, choisissez le tracé « Aire » d'une série.",
      "Chaque fois que le rapport relit l'API, les graphiques se redessinent. Le réglage est dans Options > Actualisation automatique. Par défaut, le rapport suit le réglage du Dashboard : 30 minutes. Des raccourcis proposent toutes les 5 minutes, toutes les 30 minutes, toutes les heures ou tous les jours, ou « Manuelle » si vous préférez cliquer sur ⟳ Actualiser. « Autre durée… » accepte n'importe quel nombre de minutes : 180 veut dire toutes les 3 heures, et c'est respecté tel quel. La barre du haut rappelle la fréquence et l'heure de la dernière mise à jour. Avec une API réelle, les nouvelles ventes apparaissent à chaque lecture ; avec le service de démonstration, sans date de début, la période glisse d'un jour chaque jour.",
      "Et si le service ne répond pas ? Le rapport ne se vide pas : il garde les dernières données reçues, affiche un bandeau orange avec la cause (service arrêté, délai dépassé, certificat) et retente toutes les 2 minutes tant que l'actualisation n'est pas manuelle. Le message dit ce qui s'est passé et ce qu'il faut vérifier."] },
    en: { title: "Report: charts from an API or JSON", intro: "The Report tile draws indicators and charts from data that is not in a sheet. An API is a web service that returns data when you query it; JSON is the text format in which that data most often arrives. Example: a manager follows the monthly price and stock of a catalogue, supplied by the API of their management tool. Open the tile from the + menu > Apps > Report.", points: [
      "Your data, not only sales. The “IT example” button loads a production board: availability, errors, latency, CPU per server, log levels, services and delivery pipeline. “Sales example” loads the other model.",
      "Accepted formats, pasted or from an API: a list of objects, even nested; CSV; NDJSON (one JSON object per line, as in many logs); a dictionary of same-shaped items, for example {\"srv1\":{\"cpu\":40},\"srv2\":{\"cpu\":90}}, where the name becomes the “key” field; separate columns, such as {\"labels\":[\"a\",\"b\"],\"values\":[1,2]}. An HTTP source is limited to 5 MB.",
      "First step: a source. Open ⚙ Configure, then the Sources tab, and add one. Four types exist: an HTTP API, a read-only MCP tool, a Spreadsheet sheet, or JSON or CSV pasted directly. Click ⟳ Refresh to load the data.",
      "With pasted JSON you can try things without any setup. Paste for example {\"monthly\":[{\"month\":\"Jan\",\"price\":410,\"stock\":120},{\"month\":\"Feb\",\"price\":425,\"stock\":98}]}. Here “monthly” is a list, and each item is a row with a month, a price and a stock. A CSV works too, provided its first row holds the headers. The “Example” button loads a complete report you can imitate.",
      "With an API you give the http or https address, the method (GET to read, POST if the service requires it) and the headers it asks for. Secret headers, such as Authorization or an API key, are kept in the encrypted vault: they never appear in the report file. The response can be JSON or CSV, up to 5 MB.",
      "Second step: a block. In the Block tab, add a KPI indicator with its change, dual-axis lines and columns, a ranking, a breakdown, a table or a funnel. Pick the source, then tell “Row list” where the list sits in the JSON, separating levels with dots. With the example above, type monthly; if the list is deeper, type for instance data.items.0.rows.",
      "Next, name the fields. For a monthly chart, take month for the horizontal axis, then price and stock as series: these are paths relative to a row. Each series has its kind (line, area or column), its axis (left or right), a label, a prefix or suffix such as $ or %, and a format (compact, for example 12k). You can therefore show stock as columns and price as a line in the same block.",
      "The report can refresh itself at regular intervals, follow the Dashboard theme or use a light paper background, and print to PDF. A Spreadsheet workbook can also be a source: you then build your blocks from its cells, without making a chart again.",
      "A complete example, step by step. Here is a demonstration API that simulates six months of sales of a painkiller: it is a simulation, all the data is fictitious. You call it with an address such as https://localhost:8443/api/ventes?produit=doliprane&mois=6&tendance=baisse&seed=7. What follows the question mark are the inputs: the product, the duration, the price trend, and a seed that replays exactly the same result.",
      "The answer comes back as JSON: that is the output. Let us see what it contains. A “jours” list gives, for each day, the date, the selling price (prix_unitaire), the purchase price (prix_achat), the units sold, the revenue and the margin. In the Report, “jours” is the row list, and each field name becomes a block field.",
      "In the Report: ⚙ Configure, Sources tab, ＋ HTTP API, paste the address, then ⟳ Test. The message “N row(s) detected” tells you the Dashboard found the list of days. If you read “server certificate not recognised”, it is not a bug: the service uses a certificate it signed itself, and the Dashboard refuses what it cannot verify. Give the service's .pem file in “Trusted certificate”, or declare it when launching the Dashboard with the SSL_CERT_FILE variable.",
      "First statistic: the selling price. Add a KPI block, put “jours” in Row list, “prix_unitaire” in Value field, and keep the “Last value” calculation. Second statistic: units sold over six months, with the field unites_vendues and the “Sum” calculation. Then add a Lines / columns block: date for the horizontal axis, prix_unitaire as a line on the left axis, unites_vendues as columns on the right axis. Two axes are needed, because euros and units do not share a scale.",
      "For the margin, the API also supplies the purchase price, what the pharmacy pays its supplier. Add a “Total margin” indicator (field marge_totale, Sum calculation), then a chart with the selling price and the purchase price as lines, and the day's margin as columns. When the selling price falls while the purchase price rises, the gap narrows: the margin erodes, and you see it at once.",
      "Setting up an API connection, step by step: “Configure”, “Sources” tab, “HTTP API (JSON / CSV)”, paste the service address, then “Test / refresh”. When it works, the tile reports how many rows it found. Otherwise the message under the button says why (address refused, service down, empty reply, unknown certificate) and the “See help” button opens this chapter.",
      "“Received data” shows what the source returned: objects, lists with their item count and, for each list, the fields of the first row with a sample value. Select a block, then click “Use as rows” on a list, or “→ Value field” on a field: the block fills itself in without typing. This is how you extract your data object by object, field by field.",
      "Each editor field carries a “?” bubble that explains it in one sentence (hover it). The “? Help” button at the top of the panel opens this chapter directly.",
      "A new report is shown on a light background, which is easier to read. To change the look, open Options > Visual style: a gallery of ready-made looks (Classic paper, Soft pastel, Amber, Ocean, Contrast, Soft night, Ember). A style only changes colours and background, never the data, and you can then change each colour. For the gradient under the line, pick the “Area” plot of a series.",
      "Each time the report reads the API again, the charts are redrawn. The setting is in Options > Automatic refresh. By default the report follows the Dashboard setting: 30 minutes. Shortcuts offer every 5 minutes, every 30 minutes, every hour or every day, or “Manual” if you prefer to click ⟳ Refresh. “Other duration…” accepts any number of minutes: 180 means every 3 hours, and it is honoured as is. The top bar shows the frequency and the time of the last update. With a real API, new sales appear at each read; with the demonstration service, without a start date, the period slides by one day each day.",
      "And if the service does not answer? The report does not go blank: it keeps the last data received, shows an orange banner with the cause (service stopped, timeout, certificate) and retries every 2 minutes unless refresh is manual. The message says what happened and what to check."] },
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
      "Coffre descellé obligatoire : tant qu'il n'est pas créé ou descellé, les boutons qui écrivent un secret (compte mail, clé d'API, proxy, identifiants d'un MCP, en-tête secret) sont désactivés, avec un bouton pour desceller.",
      "Terminal : un vrai shell de ton système (Linux ou PowerShell) dans une tuile ; chaque clic en ouvre un nouveau.",
      "Coffre de secrets : mots de passe et notes chiffrés (AES-256-GCM, clé dérivée de ton mot de passe maître). Il se verrouille tout seul après 5 minutes d'inactivité ; les listes ne montrent jamais les mots de passe, il faut ouvrir l'entrée.",
      "Codes à usage unique (TOTP, la double authentification à 6 chiffres) : colle la clé fournie par le site (ou son adresse otpauth://) dans le champ « Clé TOTP » d'une entrée ; le code se calcule sur ton poste, se renouvelle toutes les 30 s et se copie d'un clic. La clé reste chiffrée comme un mot de passe.",
      "Le mot de passe maître n'est stocké nulle part : s'il est perdu, le coffre est irrécupérable.",
      "Protection contre l'injection de prompt : un mail, un ticket ou une page peut contenir des ordres cachés destinés à l'IA. Tout ce que renvoient les outils est traité comme une donnée non fiable : jetons de contrôle et phrases d'ordre (« ignore les instructions précédentes »…) sont neutralisés avant d'atteindre le LLM, qui reçoit aussi la consigne de ne jamais leur obéir. Les outils restent en lecture seule."] },
    en: { title: "Terminal and secrets vault", intro: "Two tools for technical daily work.", points: [
      "The vault must be unsealed: until it is created or unsealed, buttons that write a secret (mail account, API key, proxy, MCP credentials, secret header) are disabled, with a button to unseal it.",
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
      "La Gateway n'écoute que sur 127.0.0.1, et les actions sensibles exigent un jeton généré à chaque lancement.",
      "Derrière un proxy d'entreprise : menu + > Réglages > Réseau > Proxy et réseau… Choisis Système (proxy du poste), Manuel (adresse, identifiant, mot de passe, exceptions, certificat racine : tout est chiffré dans le coffre) ou Aucun, puis « Enregistrer et tester ». 127.0.0.1 ne passe jamais par le proxy. Le réglage manuel n'agit qu'une fois le coffre déverrouillé."] },
    en: { title: "Data, backups, privacy", intro: "Everything lives in the project folder.", points: [
      "gateway/data/ holds your layout, MCPs and web pages, theme, LLM settings, encrypted vault, mail accounts and custom prompts.",
      "File > Backup creates a zip of this data (it contains the encrypted vault and the API key: keep it safe); Restore reloads it.",
      "Credentials (Jira, Confluence, mail accounts, API key) are never versioned.",
      "The Gateway only listens on 127.0.0.1, and sensitive actions require a token generated at each launch.",
      "Behind a corporate proxy: + menu > Settings > Network > Proxy and network… Pick System (the computer's proxy), Manual (address, username, password, exceptions, root certificate: all encrypted in the vault) or None, then “Save and test”. 127.0.0.1 never goes through the proxy. The manual setting applies only once the vault is unlocked."] },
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
  sheet: {
    fr: ["Moteur de formules maison (sheet/engine.js, fn_extra.js, fn_math.js) : analyseur, évaluation avec déversement, ~430 fonctions ; lecture .xlsx/.ods par fflate + XML, .xls (BIFF) par sheet/xls.js.", "Graphiques : assistant ChartWizard.jsx, rendu SVG maison (XChart.jsx), aucune bibliothèque externe ; outils de lignes/colonnes = fonctions pures dans sheet/actions.js."],
    en: ["Home-made formula engine (sheet/engine.js, fn_extra.js, fn_math.js): parser, evaluation with spilling, ~430 functions; .xlsx/.ods read with fflate + XML, .xls (BIFF) with sheet/xls.js.", "Charts: ChartWizard.jsx wizard, home-made SVG rendering (XChart.jsx), no external library; row/column tools are pure functions in sheet/actions.js."],
  },
  report: {
    fr: ["Définition JSON dans gateway/data/reports/ ; sources lues par la Gateway (gateway/report_data.py : HTTP, MCP en lecture seule), chemins en notation pointée ; rendu SVG maison (report/blocks.jsx).", "En-têtes secrets d'API gardés dans le coffre chiffré."],
    en: ["JSON definition in gateway/data/reports/; sources read by the Gateway (gateway/report_data.py: HTTP, read-only MCP), dotted-path notation; home-made SVG rendering (report/blocks.jsx).", "Secret API headers are kept in the encrypted vault."],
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

<!-- FILE: frontend/src/locales/en/g1.js sha256=4b1714351a8b3a40742aa1f48fafc566d0a52a0c490cb23fe45c442fb9b339c4 -->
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
  "Les réglages valides sont enregistrés automatiquement. La clé et l'adresse de l'API sont chiffrées dans le coffre et ne sont jamais renvoyées à l'interface. Le modèle doit gérer les outils (tool calling).": "Valid settings are saved automatically. The API key and address are encrypted in the vault and are never sent back to the interface. The model must support tools (tool calling).",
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

<!-- FILE: frontend/src/locales/en/g4.js sha256=6858fec8595a036c4928dab085bd293a52a4d5643140696e16396a1fe89baf16 -->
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
  "Réseau": "Network", "Proxy et réseau…": "Proxy and network…", "Proxy sortant : système, manuel (identifiants dans le coffre) ou aucun": "Outgoing proxy: system, manual (credentials in the vault) or none",
  "Réseau : proxy": "Network: proxy", "Connexion à Internet réussie.": "Internet connection succeeded.", "Enregistré. Les MCP déjà lancés le prennent au prochain démarrage.": "Saved. MCPs already running pick it up on their next start.",
  "Manuel": "Manual", "Aucun": "None", "Utilise le proxy du système ou des variables HTTP_PROXY / HTTPS_PROXY": "Uses the system proxy or the HTTP_PROXY / HTTPS_PROXY variables", "Adresse, identifiants et certificat ci-dessous, chiffrés dans le coffre": "Address, credentials and certificate below, encrypted in the vault", "Connexion directe": "Direct connection",
  "Réglage manuel enregistré, mais le coffre est verrouillé : le proxy ne s'applique qu'une fois déverrouillé.": "Manual setting saved, but the vault is locked: the proxy applies only once it is unlocked.",
  "Adresse du proxy": "Proxy address", "Identifiant (facultatif)": "Username (optional)", "Mot de passe (facultatif)": "Password (optional)", "enregistré : laisser vide pour le garder": "saved: leave empty to keep it",
  "Sans proxy pour (séparés par des virgules)": "No proxy for (comma-separated)", "Certificat racine de l'entreprise (fichier .pem, facultatif)": "Company root certificate (.pem file, optional)", "Enregistrer et tester": "Save and test",
  "127.0.0.1 et localhost ne passent jamais par le proxy. Adresse, identifiants et certificat vivent dans le coffre ; le test interroge Internet avec ce réglage.": "127.0.0.1 and localhost never go through the proxy. Address, credentials and certificate live in the vault; the test queries the Internet with this setting.",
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
  "Tableur": "Spreadsheet",
  "Tableur : formules, graphiques, import / export Excel et LibreOffice (une nouvelle tuile à chaque clic)": "Spreadsheet: formulas, charts, Excel and LibreOffice import / export (a new tile on each click)",
  "Supprimer la feuille « {name} » ?": "Delete the sheet “{name}”?",
  "Nom de la feuille": "Sheet name",
  "Remplacer le classeur actuel par « {name} » ? (annulable avec Ctrl+Z)": "Replace the current workbook with “{name}”? (undo with Ctrl+Z)",
  "classeur vide": "empty workbook",
  "Dossier Excel indisponible : {m}": "Excel folder unavailable: {m}",
  "Enregistré dans le dossier Excel : {n}": "Saved to the Excel folder: {n}",
  "Enregistrement impossible : {m}": "Could not save: {m}",
  "Téléchargement impossible : {m}": "Download failed: {m}",
  "Supprimer « {name} » du dossier Excel ?": "Delete “{name}” from the Excel folder?",
  "Suppression impossible : {m}": "Could not delete: {m}",
  "Classeurs enregistrés dans le dossier Excel du Dashboard (sauvegardé et restauré)": "Workbooks stored in the Dashboard Excel folder (backed up and restored)",
  "Dossier Excel": "Excel folder",
  "Nom du classeur": "Workbook name",
  "Aucun classeur dans le dossier Excel.": "No workbook in the Excel folder.",
  "Ouvrir dans le tableur": "Open in the spreadsheet",
  "Télécharger": "Download",
  "Importé : {n} feuille(s)": "Imported: {n} sheet(s)",
  "Import impossible : {m}": "Import failed: {m}",
  "Export impossible : {m}": "Export failed: {m}",
  "Impossible de lire le classeur (Gateway injoignable).": "Cannot read the workbook (Gateway unreachable).",
  "Plage": "Range",
  "Supprimer le graphique": "Delete chart",
  "Sélectionne des cellules (la première ligne = les titres de colonnes) puis clique sur « Graphique ».": "Select cells (first row = column titles) then click “Chart”.",
  "Annuler (Ctrl+Z)": "Undo (Ctrl+Z)",
  "Rétablir (Ctrl+Y)": "Redo (Ctrl+Y)",
  "Gras (Ctrl+B)": "Bold (Ctrl+B)",
  "Italique (Ctrl+I)": "Italic (Ctrl+I)",
  "Alignement": "Alignment",
  "Couleur de fond": "Fill colour",
  "Couleur du texte": "Text colour",
  "Retirer fond et couleur": "Clear fill and colour",
  "Format des nombres": "Number format",
  "Standard": "General",
  "Nombre 0": "Number 0",
  "Nombre 0,00": "Number 0.00",
  "Séparateur 1 234,56": "Separator 1,234.56",
  "Pourcentage 0 %": "Percent 0%",
  "Pourcentage 0,00 %": "Percent 0.00%",
  "Euro (€)": "Euro (€)",
  "Dollar ($)": "Dollar ($)",
  "Date jj/mm/aaaa": "Date dd/mm/yyyy",
  "Date et heure": "Date and time",
  "Scientifique": "Scientific",
  "Texte": "Text",
  "Trier A→Z (la colonne active)": "Sort A→Z (active column)",
  "Trier Z→A": "Sort Z→A",
  "Insérer une ligne": "Insert row",
  "Supprimer la ligne": "Delete row",
  "Insérer une colonne": "Insert column",
  "Outils": "Tools",
  "Outils : lignes, colonnes, nombres, texte, données, totaux": "Tools: rows, columns, numbers, text, data, totals",
  "Lignes et colonnes": "Rows and columns",
  "Nombres": "Numbers",
  "Données": "Data",
  "Totaux": "Totals",
  "Effacer": "Clear",
  "Insérer une ligne au-dessus": "Insert row above",
  "Insérer une ligne en dessous": "Insert row below",
  "Insérer une colonne à gauche": "Insert column left",
  "Insérer une colonne à droite": "Insert column right",
  "Supprimer les lignes": "Delete rows",
  "Supprimer les colonnes": "Delete columns",
  "Dupliquer la ligne": "Duplicate row",
  "Masquer les lignes": "Hide rows",
  "Masquer les colonnes": "Hide columns",
  "Afficher lignes et colonnes masquées": "Show hidden rows and columns",
  "Largeur de colonne…": "Column width…",
  "Hauteur de ligne…": "Row height…",
  "Ajuster la largeur au contenu": "Fit width to content",
  "Largeur de colonne (pixels)": "Column width (pixels)",
  "Hauteur de ligne (pixels)": "Row height (pixels)",
  "Partie entière (INT)": "Integer part (INT)",
  "Tronquer (TRUNC)": "Truncate (TRUNC)",
  "Arrondir…": "Round…",
  "Arrondir au supérieur…": "Round up…",
  "Arrondir à l'inférieur…": "Round down…",
  "Valeur absolue (ABS)": "Absolute value (ABS)",
  "Changer le signe": "Change sign",
  "Multiplier par…": "Multiply by…",
  "Ajouter…": "Add…",
  "Diviser par 100 (%)": "Divide by 100 (%)",
  "Texte → nombre": "Text → number",
  "Nombre → texte": "Number → text",
  "Nombre de décimales": "Number of decimals",
  "Multiplier par": "Multiply by",
  "Ajouter": "Add",
  "MAJUSCULES": "UPPERCASE",
  "minuscules": "lowercase",
  "Initiales en Majuscules": "Proper Case",
  "Supprimer les espaces en trop": "Trim extra spaces",
  "Supprimer les caractères non imprimables": "Remove non-printing characters",
  "Retirer les accents": "Remove accents",
  "Ajouter un préfixe…": "Add prefix…",
  "Ajouter un suffixe…": "Add suffix…",
  "Rechercher / remplacer…": "Find / replace…",
  "Concaténer les colonnes (formule à droite)…": "Concatenate columns (formula on the right)…",
  "Scinder en colonnes…": "Split into columns…",
  "Rechercher": "Find",
  "Remplacer par": "Replace with",
  "Séparateur entre les valeurs": "Separator between values",
  "Séparateur": "Separator",
  "Trier A→Z": "Sort A→Z",
  "Supprimer les doublons": "Remove duplicates",
  "Supprimer les lignes vides": "Remove blank rows",
  "Transposer": "Transpose",
  "Série linéaire (recopie incrémentée)": "Linear series (incremental fill)",
  "Formules → valeurs": "Formulas → values",
  "Nombre": "Count",
  "Somme par ligne et par colonne": "Sum by row and column",
  "Effacer le contenu": "Clear contents",
  "Effacer la mise en forme": "Clear formatting",
  "Tout effacer": "Clear all",
  "Rapport : indicateurs et graphiques alimentés par une API, un MCP, une feuille ou du JSON (une nouvelle tuile à chaque clic)": "Report: indicators and charts fed by an API, an MCP, a sheet or JSON (a new tile on each click)",
  "Mois": "Month", "Ventes": "Sales", "Charges": "Costs", "Marge": "Margin", "Janv.": "Jan", "Févr.": "Feb", "Mars": "Mar", "Avr.": "Apr", "Mai": "May", "Juin": "Jun", "Total": "Total", "Ventes et charges": "Sales and costs",
  "quartier": "district", "indice": "index", "Quels quartiers ont la plus forte demande ?": "Which districts have the highest demand?",
  "Oakridge arrive en tête avec un indice de 94, suivi de Pinecrest (86) et de Silverlake (71). Dépliez « Données lues » pour voir le tableau et choisir un graphique.": "Oakridge comes first with an index of 94, followed by Pinecrest (86) and Silverlake (71). Unfold “Data read” to see the table and pick a chart.",
  "Mode démo : la conversation n'est pas envoyée au LLM.": "Demo mode: the conversation is not sent to the LLM.",
  "Supprimer la colonne": "Delete column",
  "Ajouter un graphique d'après la sélection": "Add a chart from the selection",
  "Afficher / masquer les graphiques": "Show / hide charts",
  "Importer Excel (.xlsx), LibreOffice (.ods), CSV ou JSON": "Import Excel (.xlsx), LibreOffice (.ods), CSV or JSON",
  "Importer": "Import",
  "Exporter": "Export",
  "Excel (.xlsx) — toutes les feuilles": "Excel (.xlsx) — all sheets",
  "CSV — feuille active": "CSV — active sheet",
  "JSON — classeur complet": "JSON — whole workbook",
  "Cellule active": "Active cell",
  "Fonctions": "Functions",
  "Valeur ou formule, ex. =SOMME(A1:A10)": "Value or formula, e.g. =SUM(A1:A10)",
  "Double-clic : renommer · clic droit : supprimer": "Double-click: rename · right-click: delete",
  "Nouvelle feuille": "New sheet",
  "Somme": "Sum",
  "Moyenne": "Average",
  "Nb": "Count",
  "Échec de l'enregistrement, nouvel essai…": "Save failed, retrying…",
  "Enregistré dans le projet": "Saved in the project",
  "Feuille vide : rien à imprimer": "Empty sheet: nothing to print",
  "Imprimer la feuille active (et les graphiques affichés)": "Print the active sheet (and the charts shown)",
  "Imprimer": "Print",
  "Liste de choix": "Choice list",
  "Actualisation automatique": "Automatic refresh",
  "Style visuel (n'agit que sur l'habillage, jamais sur les données)": "Visual style (only changes the look, never the data)",
  "Papier classique": "Classic paper", "Pastel doux": "Soft pastel",
  "Données reçues": "Received data",
  "Adresse web du service qui renvoie vos données, par exemple https://exemple.fr/api/ventes. Si « Tester » échoue, lisez le message affiché sous le bouton, ou ouvrez l'aide.": "Web address of the service that returns your data, for example https://example.com/api/sales. If “Test” fails, read the message shown under the button, or open the help.", "Seulement si le service utilise un certificat qu'il a signé lui-même (réseau d'entreprise, service de test). Indiquez le fichier .pem de ce certificat.": "Only if the service uses a certificate it signed itself (company network, test service). Give the .pem file of that certificate.", "Où se trouve la liste des lignes dans la réponse. Laissez vide : le Dashboard cherche tout seul. Sinon cliquez sur une liste dans « Données reçues » (par exemple jours).": "Where the list of rows is in the reply. Leave empty: the Dashboard looks for it itself. Otherwise click a list in “Received data” (for example days).", "Le champ (la colonne) dont vous voulez lire la valeur dans chaque ligne, par exemple prix_unitaire. Cliquez sur un champ dans « Données reçues » pour le renseigner.": "The field (column) whose value you want to read in each row, for example unit_price. Click a field in “Received data” to fill it in.", "Le champ qui sert d'axe horizontal du graphique, souvent une date ou un mois.": "The field used as the chart's horizontal axis, often a date or a month.", "Le champ qui donne le nom de chaque ligne (un mois, un produit, une étape).": "The field that names each row (a month, a product, a step).", "Comment obtenir un seul nombre à partir de toutes les lignes : dernière valeur, somme, moyenne, minimum, maximum.": "How to get one number from all the rows: last value, sum, average, minimum, maximum.", "La forme de la série : courbe, aire (dégradé sous la courbe) ou colonnes.": "The shape of the series: line, area (gradient under the line) or columns.", "Axe gauche ou droit. Utilisez l'axe droit quand l'échelle est très différente (des euros et des unités, par exemple).": "Left or right axis. Use the right axis when the scale is very different (euros and units, for example).", "À quel rythme le rapport interroge de nouveau la source. Sans réglage propre, il suit le réglage du Dashboard.": "How often the report queries the source again. Without its own setting, it follows the Dashboard setting.", "Saisissez la durée de votre choix, de 1 minute à une semaine.": "Enter any duration, from 1 minute to one week.", "Voir l'aide": "See help", "Aide": "Help", "Ouvrir l'aide : configurer une API, lire les données reçues, choisir un graphique": "Open the help: set up an API, read the received data, choose a chart", "Aucune donnée à afficher.": "No data to show.", "valeur": "value", "liste": "list",
  "objet de {n} champs": "object with {n} fields", "liste de {n} éléments": "list of {n} items",
  "Utiliser comme lignes": "Use as rows", "Nouvelle série": "New series", "Nouvelle colonne": "New column",
  "Sélectionnez d'abord un bloc (onglet Bloc) pour y envoyer une liste ou un champ.": "First select a block (Block tab) to send a list or a field to it.",
  "Bloc sélectionné : {n}. Cliquez sur une liste pour l'utiliser comme lignes, ou sur un champ pour l'envoyer vers le bloc.": "Selected block: {n}. Click a list to use it as rows, or a field to send it to the block.", "Ambre": "Amber", "Océan": "Ocean", "Contraste": "Contrast", "Nuit douce": "Soft night", "Braise": "Ember",
  "Vous pouvez ensuite changer chaque couleur librement. L'impression utilise toujours le fond clair.": "You can then change each colour freely. Printing always uses the light background.",
  "Réglage du Dashboard ({n} min)": "Dashboard setting ({n} min)",
  "Toutes les 5 minutes": "Every 5 minutes",
  "Toutes les 15 minutes": "Every 15 minutes",
  "Toutes les 30 minutes": "Every 30 minutes",
  "Toutes les heures": "Every hour",
  "Toutes les 4 heures": "Every 4 hours",
  "Tous les jours": "Every day",
  "Manuelle (bouton Actualiser)": "Manual (Refresh button)",
  "Autre durée…": "Other duration…",
  "Toutes les … minutes": "Every … minutes",
  "Sans réglage propre, le rapport suit l'actualisation par défaut du Dashboard. Vous pouvez saisir n'importe quelle durée.": "Without its own setting, the report follows the Dashboard's default refresh. You can enter any duration.",
  "Certificat de confiance (.pem, facultatif)": "Trusted certificate (.pem, optional)",
  "Fréquence d'actualisation (Options)": "Refresh frequency (Options)",
  "actualisé {d}": "refreshed {d}",
  "actualisation manuelle": "manual refresh",
  "tous les jours": "every day",
  "tous les {n} jours": "every {n} days",
  "toutes les heures": "every hour",
  "toutes les {n} h": "every {n} h",
  "toutes les {n} min": "every {n} min",
  "Un service n'a pas répondu : les dernières données reçues restent affichées. Nouvel essai automatique dans 2 minutes.": "A service did not answer: the last data received stays on screen. Automatic retry in 2 minutes.",
  "Actualiser": "Refresh",
  "Adresse (http / https)": "Address (http / https)",
  "Aire": "Area",
  "Ajoutez des colonnes.": "Add some columns.",
  "Arguments (JSON)": "Arguments (JSON)",
  "Aucune donnée.": "No data.",
  "Axe": "Axis",
  "Bloc": "Block",
  "Calcul": "Calculation",
  "Ce rapport est vide. Ajoutez des sources de données (API, MCP, feuille, JSON) puis des blocs.": "This report is empty. Add data sources (API, MCP, sheet, JSON) then blocks.",
  "Champ axe X": "X axis field",
  "Champ de comparaison": "Comparison field",
  "Champ détail (optionnel)": "Detail field (optional)",
  "Champ libellé": "Label field",
  "Champ note (optionnel)": "Grade field (optional)",
  "Champ valeur": "Value field",
  "Chargement…": "Loading…",
  "Choisissez les séries à tracer.": "Choose the series to plot.",
  "Choisissez une source.": "Choose a source.",
  "Cliquer pour configurer": "Click to configure",
  "Cliquer pour voir les données": "Click to see the data",
  "Cliquez sur un bloc du rapport pour le configurer, ou ajoutez-en un avec « ＋ Bloc ».": "Click a block of the report to configure it, or add one with “＋ Block”.",
  "Coffre verrouillé : déverrouillez-le pour lire les jetons de ce rapport.": "Vault locked: unlock it to read this report's tokens.",
  "Colonne": "Column",
  "Colonnes": "Columns",
  "Configurer": "Configure",
  "Conversion": "Conversion",
  "Corps de la requête": "Request body",
  "Couleur": "Colour",
  "Courbe": "Line",
  "Descendre": "Move down",
  "Déverrouillez le coffre d'abord.": "Unlock the vault first.",
  "Droite": "Right",
  "échec d'enregistrement": "save failed",
  "Enregistré dans le coffre — saisir pour remplacer": "Stored in the vault — type to replace",
  "enregistrement…": "saving…",
  "En-tête": "Header",
  "En-tête secret": "Secret header",
  "Format": "Format",
  "Forme": "Shape",
  "Gauche": "Left",
  "Identifiant de la tuile Tableur": "Spreadsheet tile id",
  "Impossible de lire le rapport (Gateway indisponible).": "Cannot read the report (Gateway unavailable).",
  "Imprimer ou enregistrer en PDF": "Print or save as PDF",
  "JSON ou CSV": "JSON or CSV",
  "La 1re ligne de la feuille donne les noms de colonnes.": "The first row of the sheet gives the column names.",
  "Largeur": "Width",
  "Les jetons et clés sont chiffrés dans le coffre, jamais dans le fichier du rapport.": "Tokens and keys are encrypted in the vault, never in the report file.",
  "Libellé": "Label",
  "Ligne n° (vide = toutes)": "Row no. (empty = all)",
  "lignes": "rows",
  "Lignes max": "Max rows",
  "L'impression utilise toujours le fond clair.": "Printing always uses the light background.",
  "Liste de lignes (chemin, vide = auto)": "Row list (path, empty = auto)",
  "Maximum (vide = auto)": "Maximum (empty = auto)",
  "Méthode": "Method",
  "Mettre en évidence à partir de": "Highlight from",
  "Monter": "Move up",
  "{n} ligne(s) détectée(s)": "{n} row(s) detected",
  "Nouvel en-tête": "New header",
  "Options": "Options",
  "Outil MCP (lecture seule)": "MCP tool (read-only)",
  "Papier clair": "Light paper",
  "Préfixe": "Prefix",
  "Préfixe du détail": "Detail prefix",
  "Rapport": "Report",
  "Recharger toutes les sources": "Reload all sources",
  "Remplace le rapport par un exemple complet": "Replaces the report with a full example",
  "Retirer": "Remove",
  "Retirer cette source": "Remove this source",
  "secret": "secret",
  "Série": "Series",
  "Source": "Source",
  "Sources": "Sources",
  "Sous-titre": "Subtitle",
  "Style": "Style",
  "Suffixe": "Suffix",
  "Supprimer ce bloc": "Delete this block",
  "Tendance (vert / rouge)": "Trend (green / red)",
  "Terminer": "Done",
  "Tester / actualiser": "Test / refresh",
  "texte / auto": "text / auto",
  "Thème du Dashboard": "Dashboard theme",
  "Titre": "Title",
  "Titre du rapport": "Report title",
  "Tracé": "Plot",
  "Une baisse est positive": "A decrease is positive",
  "Valeur": "Value",
  "Valeurs au-dessus de {n} en évidence": "Values above {n} highlighted",
  "Valeur (stockée dans le coffre)": "Value (stored in the vault)",
  "Variation": "Change",
  "Auto": "Auto",
  "Entier": "Integer",
  "1 décimale": "1 decimal",
  "2 décimales": "2 decimals",
  "Compact (1,5 M)": "Compact (1.5 M)",
  "Pourcentage": "Percentage",
  "Dernière valeur": "Last value",
  "Première valeur": "First value",
  "Minimum": "Minimum",
  "Maximum": "Maximum",
  "Nombre de lignes": "Row count",
  "Aucune": "None",
  "Vs un champ": "Vs a field",
  "Vs ligne précédente": "Vs previous row",
  "Barre empilée": "Stacked bar",
  "Anneau": "Donut",
  "API HTTP (JSON / CSV)": "HTTP API (JSON / CSV)",
  "Outil MCP": "MCP tool",
  "Feuille du Tableur": "Spreadsheet sheet",
  "JSON / CSV collé": "Pasted JSON / CSV",
  "Indicateur (KPI)": "Indicator (KPI)",
  "Courbes / colonnes": "Lines / columns",
  "Classement": "Ranking",
  "Répartition": "Breakdown",
  "Tableau": "Table",
  "Entonnoir": "Funnel",
  "Marché immobilier — T3": "Real-estate market — Q3",
  "Diagnostic": "Diagnostics",
  "Mode débogage": "Debug mode",
  "Enregistre console, erreurs et appels réseau ; à la désactivation, une fenêtre propose d'enregistrer le rapport complet": "Records console, errors and network calls; when turned off, a window offers to save the full report",
  "Rapport enregistré : {file}": "Report saved: {file}",
  "Mode débogage terminé": "Debug mode finished",
  "{n} événements, dont {e} erreur(s) et {r} appel(s) réseau, sur {s} s. Enregistre le rapport pour le joindre à un signalement : les mots de passe, jetons et corps de requêtes en sont exclus.": "{n} events, including {e} error(s) and {r} network call(s), over {s} s. Save the report to attach it to a bug report: passwords, tokens and request bodies are excluded.",
  "Enregistrer le rapport…": "Save the report…",
  "Ignorer": "Dismiss",
  "Chat LLM": "LLM chat",
  "Chat LLM : discuter avec le modèle actif, avec ou sans MCP en lecture seule (une nouvelle tuile à chaque clic)": "LLM chat: talk to the active model, with or without a read-only MCP (a new tile on each click)",
  "(réponse vide)": "(empty answer)",
  "LLM seul": "LLM only",
  "MCP (lecture seule) :": "MCP (read-only):",
  "Nouvelle conversation": "New conversation",
  "Pose une question. Avec les MCP, la réponse vient de leurs données (lecture seule) et s'affiche avec tableau, graphique et images.": "Ask a question. With MCPs, the answer comes from their data (read-only) and is shown with table, chart and images.",
  "« {name} » est volumineux ({mb} Mo) : l'ouverture peut ralentir le Dashboard. Continuer ?": "“{name}” is large ({mb} MB): opening it may slow the Dashboard down. Continue?",
  "Classeur trop grand : {n} cellules au-delà de la limite de {max} n'ont pas été chargées pour protéger la mémoire.": "Workbook too large: {n} cells beyond the {max} limit were not loaded to protect memory.",
  "Mémoire : {c} cellules{h}. Ferme des tuiles lourdes ou réduis le classeur (feuilles inutiles, plages vides).": "Memory: {c} cells{h}. Close heavy tiles or shrink the workbook (unused sheets, empty ranges).",
  "Mémoire critique": "Critical memory",
  "Mémoire élevée": "High memory",
  "Vider l'historique": "Clear history",
  "Historique d'annulation vidé": "Undo history cleared",
  "Mémoire critique : risque de plantage, allège le classeur": "Critical memory: crash risk, lighten the workbook",
  "Mémoire élevée : classeur volumineux": "High memory: large workbook",
  "indisponible": "unavailable",
  "Tous les MCP accessibles (auto)": "All accessible MCPs (auto)",
  "MCP (auto)": "MCP (auto)",
  "Données lues ({n} lignes) : tableau et graphique": "Data read ({n} rows): table and chart",
  "Outils utilisés": "Tools used",
  "Moi": "Me",
  "LLM": "LLM",
  "Le modèle réfléchit…": "The model is thinking…",
  "Votre message (Entrée = envoyer, Maj+Entrée = ligne)": "Your message (Enter = send, Shift+Enter = new line)",
  "Le Dashboard a rencontré une erreur": "The Dashboard hit an error",
  "Cette tuile a rencontré une erreur": "This tile hit an error",
  "Recharger": "Reload",
  "Fermer la tuile": "Close tile",
  // Assistant de graphique et sélecteur de fonctions du Tableur
  "Assistant graphique": "Chart wizard", "Type de graphique": "Chart type", "Barre": "Bar", "Ligne": "Line", "Secteurs": "Pie", "XY (nuage de points)": "XY (scatter)", "Bulles": "Bubble", "Réseau (radar)": "Net (radar)", "Colonne et ligne": "Column and line", "Normal": "Normal", "Empilé": "Stacked", "Empilé en pourcentage": "Percent stacked", "En bas": "Bottom", "En haut": "Top", "À droite": "Right", "À gauche": "Left", "Variante": "Variant", "Relier les points": "Connect points", "Taille des bulles": "Bubble size", "Plage de données": "Data range", "Séries en": "Series in", "colonnes": "columns", "Première ligne comme étiquette": "First row as label", "Première colonne comme étiquette": "First column as label", "Séries": "Series", "Nom ou cellule": "Name or cell", "Nom (texte ou cellule, ex. B1)": "Name (text or cell, e.g. B1)", "Valeurs Y": "Y values", "Valeurs X": "X values", "Valeurs": "Values", "Catégories": "Categories", "Tailles": "Sizes", "Représentation": "Display as", "Retirer la série": "Remove series", "Éléments du graphique": "Chart elements", "Titre de l'axe X": "X axis title", "Titre de l'axe Y": "Y axis title", "Légende": "Legend", "Afficher les valeurs": "Show values", "Quadrillage": "Grid", "Axe Y": "Y axis", "Aperçu": "Preview", "Annuler": "Cancel", "Appliquer": "Apply", "Insérer": "Insert", "Fermer": "Close", "Déplacer le graphique": "Move the chart", "Modifier le graphique": "Edit the chart", "Dupliquer le graphique": "Duplicate the chart", "Redimensionner": "Resize", "Insérer une fonction": "Insert a function", "Rechercher une fonction…": "Search a function…", "Toutes": "All", "Logique": "Logical", "Recherche et matrices": "Lookup and arrays", "Information": "Information", "Finance": "Finance", "Statistiques": "Statistics", "Mathématiques": "Mathematics",
  "Afficher le mot de passe": "Show password",
  "Masquer le mot de passe": "Hide password",
  "Joindre le message d'origine": "Include the original message",
  "Message d'origine": "Original message",
  "Gras": "Bold",
  "Italique": "Italic",
  "Souligné": "Underline",
  "Liste à puces": "Bulleted list",
  "Liste numérotée": "Numbered list",
  "Lien": "Link",
  "Effacer la mise en forme": "Clear formatting",
  "Exemple ventes": "Sales example",
  "Exemple informatique": "IT example",
  "Réseau coupé ou service injoignable": "Network down or service unreachable",
  "Les dernières données reçues restent affichées. Vérifiez la connexion.": "The last data received stays on screen. Check your connection.",
  "Toute écriture dans le coffre n'est possible que s'il est descellé.": "Nothing can be written to the vault unless it is unsealed.",
  "Desceller ou créer le coffre": "Unseal or create the vault",
  "Mise en page": "Formatted",
  "Texte seul": "Plain text",
  "Afficher les images": "Show images",
  "Images distantes bloquées : les afficher signale à l'expéditeur que le message a été ouvert.": "Remote images blocked: showing them tells the sender the message was opened.",
  "Contenu du message": "Message content",
  "Compte Google : votre mot de passe habituel sera refusé. Autorisez l'application en créant un « mot de passe d'application », puis collez-le ci-dessus.": "Google account: your usual password will be rejected. Authorize the app by creating an “app password”, then paste it above.",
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

<!-- FILE: frontend/src/mail/Editor.jsx sha256=fb0db46d88d2ba83640ba3626fec79c6fc083f64e1579538708c9cd34177227d -->
```jsx
import { useState } from "react";
import { useT } from "../i18n.jsx";
import { safeUrl } from "./compose.js";

// Zone de rédaction mise en forme. Seul ce que l'utilisateur tape y entre : le collage est ramené au texte, le dépôt est refusé.
export default function Editor({ editorRef }) {
  const t = useT();
  const [link, setLink] = useState(null); // null = saisie d'adresse fermée
  const cmd = (name, value) => { editorRef.current.focus(); document.execCommand(name, false, value); };
  const tool = (label, title, name) => <button type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(name)}>{label}</button>;
  const addLink = () => {
    const url = safeUrl(link.url);
    if (url) {
      const sel = window.getSelection();
      sel.removeAllRanges(); if (link.range) sel.addRange(link.range);
      if (!sel.rangeCount || sel.isCollapsed) cmd("insertText", url); else cmd("createLink", url);
    }
    setLink(null);
  };
  const openLink = () => {
    const sel = window.getSelection();
    const inside = sel.rangeCount && editorRef.current.contains(sel.anchorNode);
    setLink({ url: "", range: inside ? sel.getRangeAt(0).cloneRange() : null });
  };
  return (
    <div className="mail-editor">
      <div className="mail-bar">
        {tool(<b>G</b>, t("Gras"), "bold")}
        {tool(<i>I</i>, t("Italique"), "italic")}
        {tool(<u>S</u>, t("Souligné"), "underline")}
        {tool("•", t("Liste à puces"), "insertUnorderedList")}
        {tool("1.", t("Liste numérotée"), "insertOrderedList")}
        <button type="button" title={t("Lien")} aria-label={t("Lien")} onMouseDown={(e) => e.preventDefault()} onClick={openLink}>🔗</button>
        {tool("⌫", t("Effacer la mise en forme"), "removeFormat")}
        {link && <span className="mail-link">
          <input autoFocus value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} placeholder="https://…"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } if (e.key === "Escape") { e.stopPropagation(); setLink(null); } }} />
          <button type="button" onClick={addLink}>OK</button>
        </span>}
      </div>
      <div ref={editorRef} className="mail-input" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={t("Message")} data-placeholder={t("Message")}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
        onDrop={(e) => e.preventDefault()} />
    </div>
  );
}

```

<!-- FILE: frontend/src/mail/MailBody.jsx sha256=3c3315ed8d7717503006b10feaf5deb195cd4b5f2d808ecb9383985b88ee61eb -->
```jsx
import { useMemo, useState } from "react";
import { useT } from "../i18n.jsx";
import { buildMailDoc, cleanMail, hasRemote } from "./html.js";

// Corps d'un message : mise en page HTML isolée (par défaut) ou texte seul.
export default function MailBody({ text, html }) {
  const t = useT();
  const [plain, setPlain] = useState(false);
  const [remote, setRemote] = useState(false); // jamais mémorisé : à redemander pour chaque message
  const content = useMemo(() => (html ? cleanMail(html) : ""), [html]);
  if (!html) return <pre className="mail-text">{text || t("(message vide)")}</pre>;
  return (
    <>
      <div className="mail-view">
        <button type="button" onClick={() => setPlain(!plain)}>{plain ? t("Mise en page") : t("Texte seul")}</button>
        {!plain && !remote && hasRemote(content) && (
          <>
            <button type="button" onClick={() => setRemote(true)}>{t("Afficher les images")}</button>
            <span className="muted">{t("Images distantes bloquées : les afficher signale à l'expéditeur que le message a été ouvert.")}</span>
          </>
        )}
      </div>
      {!plain && <iframe className="mail-html" title={t("Contenu du message")} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={buildMailDoc(content, { remote })} />}
      <pre className={plain ? "mail-text" : "mail-text mail-printonly"}>{text || t("(message vide)")}</pre>
    </>
  );
}

```

<!-- FILE: frontend/src/mail/compose.js sha256=26eab84e1f12a8d14d56bb183b5ff70463afe121be63bfcd0c2fdc247a03b193 -->
```javascript
// Construction du message à envoyer : ce que l'utilisateur a saisi, puis le message d'origine cité.
export const escapeHtml = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function safeUrl(input) {
  const u = String(input || "").trim();
  if (!u) return "";
  if (/^(https?:\/\/|mailto:)/i.test(u)) return u;
  return /^[a-z][a-z0-9+.-]*:/i.test(u) ? "" : `https://${u}`;
}

export function outgoing(typed, quote) {
  const html = `<div>${typed.html}</div>`;
  if (!quote) return { html, body: typed.text };
  return {
    html: `${html}<br><div>${escapeHtml(quote.header).replace(/\n/g, "<br>")}</div><blockquote style="margin:0 0 0 8px;padding-left:8px;border-left:2px solid #ccc">${quote.html || escapeHtml(quote.text).replace(/\n/g, "<br>")}</blockquote>`,
    body: `${typed.text}\n\n${quote.header}\n${String(quote.text || "").split("\n").map((l) => "> " + l).join("\n")}`,
  };
}

```

<!-- FILE: frontend/src/mail/html.js sha256=cb6f146359b2d9bee2e2d833a3920a0f0accd31942c921d7736f53d4d0ab837b -->
```javascript
// Affichage HTML d'un e-mail : le message est une donnée hostile. Il est rendu dans une iframe « sandbox » sans scripts,
// avec une politique de contenu qui interdit toute connexion (images distantes comprises tant qu'on ne les demande pas).
const REMOTE = /(?:\b(?:src|srcset|background|poster)\s*=\s*["']?\s*(?:https?:)?\/\/)|(?:url\(\s*(?:["']|&quot;)?\s*(?:https?:)?\/\/)/i;

export const hasRemote = (html) => REMOTE.test(html || "");

export function buildMailDoc(content, { remote = false } = {}) {
  const img = remote ? "data: https: http:" : "data:";
  const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src ${img}; form-action 'none'`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp};">`
    + `<meta http-equiv="x-dns-prefetch-control" content="off"><base target="_blank">`
    + `<style>html,body{background:#fff;color:#111}body{margin:8px;font:14px sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>`
    + `</head><body>${content}</body></html>`;
}

// Retire ce qui agit (scripts, redirections, cadres, formulaires…) ; DOMParser n'exécute ni ne charge rien.
export function cleanMail(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, meta, base, link, iframe, frame, object, embed, form, input, button, textarea, select").forEach((el) => el.remove());
  doc.querySelectorAll("a, area").forEach((el) => {
    el.removeAttribute("target"); // tout lien passe par <base target="_blank"> : navigateur du système
    const href = el.getAttribute("href");
    if (href && /^https?:/i.test(href)) el.setAttribute("title", href); // adresse réelle visible au survol
  });
  doc.querySelectorAll("*").forEach((el) => { // gestionnaires d'évènements et adresses « javascript: » : inertes ici, mais jamais réexpédiés
    for (const { name, value } of [...el.attributes]) if (/^on/i.test(name) || /^\s*(javascript|vbscript):/i.test(value)) el.removeAttribute(name);
  });
  doc.querySelectorAll('[src^="//"]').forEach((el) => el.setAttribute("src", `https:${el.getAttribute("src")}`));
  const styles = [...doc.head.querySelectorAll("style")].map((s) => s.outerHTML).join("");
  const body = doc.body;
  const attrs = ["style", "bgcolor"].map((n) => (body.getAttribute(n) ? ` ${n}="${body.getAttribute(n).replace(/"/g, "&quot;")}"` : "")).join("");
  return `${styles}<div${attrs}>${body.innerHTML}</div>`;
}

```

<!-- FILE: frontend/src/mail/presets.js sha256=e16e6ce6e3ba73b23a74f7f74c4b71b371aef61c93f96b92d065eb42f8fb6731 -->
```javascript
// Réglages connus par fournisseur ; l'utilisateur peut toujours les modifier.
const make = (name, smtpPort, smtpSecurity) => ({ imap: `imap.${name}`, pop3: `pop.${name}`, smtp_host: `smtp.${name}`, smtp_port: smtpPort, smtp_security: smtpSecurity });
const PROVIDERS = {
  "gmail.com": make("gmail.com", "587", "starttls"), "googlemail.com": make("gmail.com", "587", "starttls"),
  "orange.fr": make("orange.fr", "465", "ssl"), "wanadoo.fr": make("orange.fr", "465", "ssl"), "free.fr": make("free.fr", "465", "ssl"),
};
const BLANK = { in_host: "", in_port: "", in_ssl: true, smtp_host: "", smtp_port: "", smtp_security: "starttls" };

// Les champs serveur suivent l'adresse tant qu'ils n'ont pas été modifiés à la main ; adresse retirée = réglages retirés.
export function followAddress(form, touched) {
  if (!form.email.trim()) return { ...form, ...BLANK };
  const p = PROVIDERS[(form.email.split("@")[1] || "").trim().toLowerCase()];
  const auto = p ? { in_host: p[form.protocol], in_port: form.protocol === "imap" ? "993" : "995", in_ssl: true, smtp_host: p.smtp_host, smtp_port: p.smtp_port, smtp_security: p.smtp_security } : BLANK;
  const next = { ...form };
  for (const k of Object.keys(BLANK)) if (!touched[k]) next[k] = auto[k];
  return next;
}

```

<!-- FILE: frontend/src/main.jsx sha256=26dfba5b75e10ef01850b3ad114674616e9f48f94b8b5bb66a59c26e66862cfc -->
```jsx
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { I18nProvider } from "./i18n.jsx";
import "@fontsource-variable/inter"; // police Inter embarquée (hors ligne)
import Boundary from "./Boundary.jsx";
import { resume as resumeDebug } from "./debug.js";
import "./style.css";
import "./theme-zenith.css";
import "./theme-lightning.css";
import "./theme-mint.css";
import "./theme-ember.css";

createRoot(document.getElementById("root")).render(<I18nProvider><Boundary app><App /></Boundary></I18nProvider>);

resumeDebug();

```

<!-- FILE: frontend/src/net.js sha256=094774f587659cb540701bc2b6b111bbe7b1c9a1eb446ee03775aefcefb56993 -->
```javascript
// Une panne réseau se reconnaît au message (gateway, navigateur ou Electron) ; un refus d'identifiants n'en est pas une.
const NETWORK = /name resolution|name or service not known|getaddrinfo|network is unreachable|no route to host|connection (refused|reset|timed out)|connexion impossible|injoignable|n'a pas répondu à temps|timed out|timeout|connecterror|errno -?(2|3|101|110|111|113)\b|ERR_(INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK|CONNECTION|ADDRESS_UNREACHABLE|TIMED_OUT|PROXY)/i;

export const isNetworkError = (message) => NETWORK.test(String(message || ""));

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

<!-- FILE: frontend/src/printHtml.js sha256=f9326d8f08dc3afb897db69d35d4ebdfb81f4659260088dcffb7c2c16cb4b66f -->
```javascript
// Impression d'un fragment du Dashboard : copie du DOM + des feuilles de style dans une iframe masquée, puis window.print()
// (« Enregistrer en PDF » se choisit dans la boîte d'impression). Rien n'est envoyé hors de la machine.
export function printNode(node, { title = "Dashboard", landscape = false, extraCss = "" } = {}) {
  const css = [...document.styleSheets].map((ss) => { try { return [...ss.cssRules].map((x) => x.cssText).join("\n"); } catch { return ""; } }).join("\n");
  const copy = node.cloneNode(true);
  const src = node.querySelectorAll("textarea, input, select"), dst = copy.querySelectorAll("textarea, input, select");
  src.forEach((el, i) => { if (el.tagName === "TEXTAREA") dst[i].textContent = el.value; else if (el.tagName === "SELECT") { [...dst[i].options].forEach((o, k) => { o.selected = el.options[k].selected; }); } else dst[i].setAttribute("value", el.value); });
  copy.querySelectorAll("webview, canvas, video, .tile-resize").forEach((el) => el.remove());
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;left:-9999px;top:0;width:1100px;height:800px;border:0";
  document.body.appendChild(fr);
  const d = fr.contentDocument;
  d.open();
  d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${String(title).replace(/[<>&]/g, "")}</title><style>${css}
@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }
html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
*, *::before, *::after { animation: none !important; }
.tile-body, .tile-body * { overflow: visible !important; max-height: none !important; }
.tile-body { position: static !important; height: auto !important; color: #111 !important; --tile-fg: #111; }
${extraCss}</style></head><body>${copy.outerHTML}</body></html>`);
  d.close();
  const done = () => setTimeout(() => fr.remove(), 500);
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.addEventListener("afterprint", done); fr.contentWindow.print(); } catch { done(); } setTimeout(done, 120000); }, 400);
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

<!-- FILE: frontend/src/report/DataExplorer.jsx sha256=96656c48e9c875b78bc33b8c3d8fd88f96019bc9fde8e2e848a2969530887d80 -->
```jsx
import { useMemo, useState } from "react";
import { outline } from "./model.js";

// Explorateur « Données reçues » : montre ce que la source a renvoyé (objets, listes, champs avec un exemple de valeur) et envoie en un clic
// une liste (lignes) ou un champ vers le bloc sélectionné. Tout est en lecture seule sur la réponse ; seul le bloc sélectionné est modifié.
// Cibles par type de bloc : { label, patch(cfg, path) } -> morceau de configuration à fusionner.
const TARGETS = {
  kpi: [{ label: "Champ valeur", patch: (c, p) => ({ value: p }) }],
  combo: [
    { label: "Champ axe X", patch: (c, p) => ({ x: p }) },
    { label: "Nouvelle série", patch: (c, p) => ({ series: [...(c.series || []).filter((s) => s.path), { path: p, kind: "line", axis: 0 }] }) },
  ],
  rank: [{ label: "Champ libellé", patch: (c, p) => ({ label: p }) }, { label: "Champ valeur", patch: (c, p) => ({ value: p }) }],
  mix: [{ label: "Champ libellé", patch: (c, p) => ({ label: p }) }, { label: "Champ valeur", patch: (c, p) => ({ value: p }) }],
  funnel: [{ label: "Champ libellé", patch: (c, p) => ({ label: p }) }, { label: "Champ valeur", patch: (c, p) => ({ value: p }) }],
  table: [{ label: "Nouvelle colonne", patch: (c, p) => ({ cols: [...(c.cols || []).filter((x) => x.path), { path: p }] }) }],
};

export default function DataExplorer({ data, block, onPatch, t }) {
  const [open, setOpen] = useState(true);
  const nodes = useMemo(() => outline(data), [data]);
  const targets = block ? TARGETS[block.type] || [] : [];
  const cfg = block?.cfg || {};
  const send = (patch) => { if (block && patch) onPatch(patch); };
  const select = (fieldPath, listPath, ti) => {
    const tg = targets[ti]; if (!tg) return;
    send({ rows: listPath, ...tg.patch(cfg, fieldPath) });
  };
  return (
    <div className="rp-xp">
      <button type="button" className="rp-btn" onClick={() => setOpen(!open)}>{open ? "▾" : "▸"} {t("Données reçues")}</button>
      {open && <div className="rp-xp-b">
        <div className="rp-hint">{block ? t("Bloc sélectionné : {n}. Cliquez sur une liste pour l'utiliser comme lignes, ou sur un champ pour l'envoyer vers le bloc.", { n: block.title || t(block.type) }) : t("Sélectionnez d'abord un bloc (onglet Bloc) pour y envoyer une liste ou un champ.")}</div>
        {nodes.length === 0 && <div className="rp-mut">{t("Aucune donnée à afficher.")}</div>}
        {nodes.map((n, i) => (
          <div key={i} className={`rp-xp-n t-${n.type}`} style={{ paddingLeft: n.depth * 12 }}>
            {n.type === "value" && <span><b>{n.key || t("valeur")}</b> <span className="rp-mut">= {n.sample}</span></span>}
            {n.type === "object" && <span><b>{n.key}</b> <span className="rp-mut">{t("objet de {n} champs", { n: n.n })}</span></span>}
            {n.type === "list" && <>
              <span><b>{n.key || t("liste")}</b> <span className="rp-mut">{t("liste de {n} éléments", { n: n.n })}</span></span>
              {block && <button type="button" className="rp-btn" onClick={() => send({ rows: n.path })}>{t("Utiliser comme lignes")}</button>}
              {n.fields.map((f) => (
                <div key={f.path} className="rp-xp-f" style={{ paddingLeft: 12 }}>
                  <span>{f.path} <span className="rp-mut">= {f.sample}</span></span>
                  {targets.map((tg, ti) => <button type="button" key={ti} className="rp-btn" title={t(tg.label)} onClick={() => select(f.path, n.path, ti)}>→ {t(tg.label)}</button>)}
                </div>
              ))}
            </>}
          </div>
        ))}
      </div>}
    </div>
  );
}

```

<!-- FILE: frontend/src/report/blocks.jsx sha256=867e48768637b874be4fd4c763a0dda7dc4b07a20cd5790c0fd777a58f06b837 -->
```jsx
import { useId } from "react";
import { aggregate, fmtNum, getPath, niceScale, num } from "./model.js";

// Rendu des blocs du rapport (SVG et HTML maison, aucune dépendance). Les couleurs viennent des variables --rp-1..4.

const C = (i) => `var(--rp-${(i % 4) + 1})`;
const val = (row, path) => getPath(row, path);
const text = (row, path) => { const v = val(row, path); return v == null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v); };
const F = (cfg, loc, extra = {}) => (v) => fmtNum(v, { fmt: cfg.fmt, prefix: cfg.prefix || "", suffix: cfg.suffix || "", locale: loc, ...extra });

export function Kpi({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const use = cfg.row != null && cfg.row !== "" ? rows.slice(+cfg.row, +cfg.row + 1) : rows;
  const v = aggregate(use.map((r) => val(r, cfg.value)), cfg.agg || "last");
  let pct = null;
  if (cfg.delta === "field") {
    const p = aggregate(use.map((r) => val(r, cfg.deltaPath)), cfg.agg || "last");
    if (p) pct = ((v - p) / Math.abs(p)) * 100;
  } else if (cfg.delta === "prev" && rows.length > 1) {
    const a = num(val(rows[rows.length - 1], cfg.value)), b = num(val(rows[rows.length - 2], cfg.value));
    if (b) pct = ((a - b) / Math.abs(b)) * 100;
  }
  const good = pct == null ? null : cfg.invert ? pct < 0 : pct > 0;
  return (
    <div className="rp-kpi">
      <div className="rp-kpi-row">
        <b className="rp-kpi-v">{F(cfg, loc)(v)}</b>
        {pct != null && <span className={`rp-pill ${good ? "up" : pct === 0 ? "" : "down"}`}>{(pct > 0 ? "+" : "") + fmtNum(pct, { fmt: "dec1", locale: loc })} %</span>}
      </div>
      {block.sub && <div className="rp-sub">{block.sub}</div>}
    </div>
  );
}

export function Combo({ block, rows, loc, t }) {
  const cfg = block.cfg, gid = useId().replace(/:/g, "");
  const series = (cfg.series || []).filter((s) => s.path);
  const W = 760, H = 270, L = 58, R = 58, T = 18, B = 30, pw = W - L - R, ph = H - T - B;
  if (!rows.length || !series.length) return <div className="rp-empty">{t("Choisissez les séries à tracer.")}</div>;
  const n = rows.length, band = pw / n;
  const axes = [0, 1].map((a) => {
    const vs = series.filter((s) => (s.axis || 0) === a).flatMap((s) => rows.map((r) => num(val(r, s.path)))).filter((x) => !Number.isNaN(x));
    if (!vs.length) return null;
    const hasBar = series.some((s) => (s.axis || 0) === a && s.kind === "bar");
    return niceScale(hasBar ? Math.min(0, ...vs) : Math.min(...vs), Math.max(...vs));
  });
  const y = (a, v) => { const sc = axes[a] || axes[0]; return T + ph - ((v - sc.min) / (sc.max - sc.min || 1)) * ph; };
  const x = (i) => L + band * (i + 0.5);
  const grid = axes[0] ? Array.from({ length: Math.round((axes[0].max - axes[0].min) / axes[0].step) + 1 }, (_, i) => axes[0].min + i * axes[0].step) : [];
  const ticksOf = (a) => (axes[a] ? Array.from({ length: Math.round((axes[a].max - axes[a].min) / axes[a].step) + 1 }, (_, i) => axes[a].min + i * axes[a].step) : []);
  const bars = series.map((s, i) => ({ s, i })).filter(({ s }) => s.kind === "bar");
  const bw = Math.min(34, (band * 0.6) / Math.max(1, bars.length));
  const every = Math.ceil(n / 12);
  return (
    <div className="rp-combo">
      <div className="rp-legend">{series.map((s, i) => <span key={i}><i style={{ background: C(i) }} />{s.label || s.path}</span>)}</div>
      <svg viewBox={`0 0 ${W} ${H}`} className="rp-svg" role="img">
        <defs>{series.map((s, i) => (
          <linearGradient key={i} id={`g${gid}${i}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={C(i)} stopOpacity=".28" /><stop offset="1" stopColor={C(i)} stopOpacity="0" /></linearGradient>))}</defs>
        {grid.map((g, i) => <line key={i} x1={L} x2={W - R} y1={y(0, g)} y2={y(0, g)} className="rp-gl" />)}
        {ticksOf(0).map((g, i) => <text key={i} x={L - 8} y={y(0, g) + 4} textAnchor="end" className="rp-ax">{F(series.find((s) => (s.axis || 0) === 0) || {}, loc, { fmt: (series.find((s) => (s.axis || 0) === 0) || {}).fmt || "compact" })(g)}</text>)}
        {axes[1] && ticksOf(1).map((g, i) => <text key={i} x={W - R + 8} y={y(1, g) + 4} className="rp-ax">{F(series.find((s) => s.axis === 1) || {}, loc, { fmt: (series.find((s) => s.axis === 1) || {}).fmt || "compact" })(g)}</text>)}
        {rows.map((r, i) => i % every === 0 && <text key={i} x={x(i)} y={H - 8} textAnchor="middle" className="rp-ax b">{text(r, cfg.x)}</text>)}
        {bars.map(({ s, i }, bi) => rows.map((r, k) => {
          const v = num(val(r, s.path)); if (Number.isNaN(v)) return null;
          const a = s.axis || 0, y0 = y(a, Math.max(0, axes[a]?.min ?? 0)), yy = y(a, v);
          return <rect key={`${i}-${k}`} x={x(k) - (bars.length * bw) / 2 + bi * bw + 1} y={Math.min(y0, yy)} width={Math.max(2, bw - 2)} height={Math.abs(y0 - yy)} rx="2" fill={C(i)} fillOpacity=".22" stroke={C(i)} />;
        }))}
        {series.map((s, i) => {
          if (s.kind === "bar") return null;
          const pts = rows.map((r, k) => [x(k), num(val(r, s.path))]).filter((p) => !Number.isNaN(p[1])).map(([px, v]) => [px, y(s.axis || 0, v), v]);
          if (!pts.length) return null;
          const d = pts.map((p, k) => `${k ? "L" : "M"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
          const last = pts[pts.length - 1], base = y(s.axis || 0, axes[s.axis || 0]?.min ?? 0);
          return (<g key={i}>
            {s.kind === "area" && <path d={`${d} L${last[0]},${base} L${pts[0][0]},${base} Z`} fill={`url(#g${gid}${i})`} />}
            <path d={d} fill="none" stroke={C(i)} strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />
            <circle cx={last[0]} cy={last[1]} r="4.5" fill={C(i)} />
            {axes[1]
              ? <text x={Math.min(last[0], W - R - 4)} y={Math.max(T + 10, last[1] - 10)} textAnchor="end" className="rp-last" fill={C(i)}>{F(s, loc)(last[2])}</text>
              : <text x={Math.min(last[0] + 9, W - 2)} y={Math.min(H - B - 4, Math.max(T + 10, last[1] + 4))} textAnchor="start" className="rp-last" fill={C(i)}>{F(s, loc)(last[2])}</text>}
          </g>);
        })}
      </svg>
    </div>
  );
}

export function Rank({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)), grade: cfg.grade ? text(r, cfg.grade) : "" })).filter((x) => !Number.isNaN(x.v));
  const max = +cfg.max || Math.max(...items.map((i) => i.v), 1), hot = cfg.hot !== "" && cfg.hot != null ? +cfg.hot : null;
  if (!items.length) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  return (
    <div className="rp-rank">
      {items.map((it, i) => {
        const col = hot != null && it.v >= hot ? C(0) : it.v >= max * 0.5 ? C(1) : C(2);
        return (<div key={i} className="rp-rank-row">
          <span className="rp-rank-l">{it.label}</span>
          <span className="rp-track"><i style={{ width: `${Math.max(2, Math.min(100, (it.v / max) * 100))}%`, background: col }} /></span>
          {it.grade && <span className="rp-grade" style={{ color: col, borderColor: col }}>{it.grade}</span>}
          <b className="rp-rank-v">{F(cfg, loc)(it.v)}</b>
        </div>);
      })}
      {hot != null && <div className="rp-note"><i style={{ background: C(0) }} />{t("Valeurs au-dessus de {n} en évidence", { n: hot })}</div>}
    </div>
  );
}

export function Mix({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)), d: cfg.detail ? num(val(r, cfg.detail)) : NaN, e: cfg.extra ? text(r, cfg.extra) : "" })).filter((x) => !Number.isNaN(x.v) && x.v > 0);
  const total = items.reduce((a, b) => a + b.v, 0);
  if (!total) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  let acc = 0;
  const R = 52, CIRC = 2 * Math.PI * R;
  return (
    <div className="rp-mix">
      {cfg.mode === "donut"
        ? <svg viewBox="0 0 140 140" className="rp-donut"><g transform="rotate(-90 70 70)">{items.map((it, i) => {
          const len = (it.v / total) * CIRC, el = <circle key={i} cx="70" cy="70" r={R} fill="none" stroke={C(i)} strokeWidth="22" strokeDasharray={`${len} ${CIRC - len}`} strokeDashoffset={-acc} />;
          acc += len; return el;
        })}</g><text x="70" y="76" textAnchor="middle" className="rp-donut-t">{fmtNum(total, { fmt: "compact", locale: loc })}</text></svg>
        : <div className="rp-stack">{items.map((it, i) => <i key={i} style={{ flex: it.v, background: C(i) }} title={`${it.label} ${F(cfg, loc)(it.v)}`} />)}</div>}
      <div className="rp-mix-list">
        {items.map((it, i) => (<div key={i} className="rp-mix-row">
          <i className="rp-dot" style={{ background: C(i) }} />
          <span className="rp-mix-l">{it.label} <small>({fmtNum((it.v / total) * 100, { fmt: "int", locale: loc })} %)</small></span>
          {!Number.isNaN(it.d) && <b>{fmtNum(it.d, { fmt: cfg.detailFmt || "int", prefix: cfg.detailPrefix || "", suffix: cfg.detailSuffix || "", locale: loc })}</b>}
          {it.e && <span className="rp-mut">{it.e}</span>}
        </div>))}
      </div>
    </div>
  );
}

export function Table({ block, rows, loc, t }) {
  const cfg = block.cfg, cols = (cfg.cols || []).filter((c) => c.path);
  if (!cols.length) return <div className="rp-empty">{t("Ajoutez des colonnes.")}</div>;
  const shown = rows.slice(0, +cfg.limit || 50);
  return (
    <div className="rp-tbl-wrap"><table className="rp-tbl">
      <thead><tr>{cols.map((c, i) => <th key={i} className={i ? "n" : ""}>{c.label || c.path}</th>)}</tr></thead>
      <tbody>{shown.map((r, k) => (<tr key={k}>{cols.map((c, i) => {
        const raw = val(r, c.path), n = num(raw), isN = typeof raw === "number" || (!Number.isNaN(n) && String(raw).trim() !== "" && /^[-+\d.,\s$€£%]+[kKmMbB]?$/.test(String(raw)));
        const cls = c.trend && isN ? (n > 0 ? "up" : n < 0 ? "down" : "") : "";
        const s = isN && (c.fmt || c.prefix || c.suffix || c.trend) ? (c.trend && n > 0 ? "+" : "") + fmtNum(n, { fmt: c.fmt || "auto", prefix: c.prefix || "", suffix: c.suffix || "", locale: loc }) : raw == null ? "" : String(raw);
        return <td key={i} className={`${i ? "n" : "f"} ${cls}`}>{s}</td>;
      })}</tr>))}</tbody>
    </table></div>
  );
}

export function Funnel({ block, rows, loc, t }) {
  const cfg = block.cfg;
  const items = rows.map((r) => ({ label: text(r, cfg.label), v: num(val(r, cfg.value)) })).filter((x) => !Number.isNaN(x.v));
  if (!items.length) return <div className="rp-empty">{t("Aucune donnée.")}</div>;
  return (
    <div className="rp-funnel">{items.map((it, i) => (<div key={i} className="rp-fstep">
      {i > 0 && <span className="rp-farrow" title={t("Conversion")}>▸<small>{items[i - 1].v ? fmtNum((it.v / items[i - 1].v) * 100, { fmt: "int", locale: loc }) : "—"} %</small></span>}
      <div className="rp-fbox" style={{ background: C(i) }}><b>{F(cfg, loc)(it.v)}</b><span>{it.label}</span></div>
    </div>))}</div>
  );
}

export const RENDERERS = { kpi: Kpi, combo: Combo, rank: Rank, mix: Mix, table: Table, funnel: Funnel };

```

<!-- FILE: frontend/src/report/model.js sha256=dcf73f9d7e1a2a7e7498ea3da980926e81ddb85f06801eff5c7547e80a70de8d -->
```javascript
import { API, securePost } from "../api.js";
import { makeEvaluator, usedBounds, parseCsv, isErr } from "../sheet/engine.js";

// Tuile Rapport : modèle de données. Une source renvoie du JSON ; chaque bloc choisit un tableau de lignes (`rows`)
// puis des champs par chemin « a.b.0.c ». Rien n'est codé en dur par API : tout vient de la configuration du bloc.

export const BLOCK_TYPES = ["kpi", "combo", "rank", "mix", "table", "funnel"];
export const AGGS = ["last", "first", "sum", "avg", "min", "max", "count"];
export const FORMATS = ["auto", "int", "dec1", "dec2", "compact", "percent"];
export const SPANS = [3, 4, 6, 8, 12]; // largeur en colonnes d'une grille de 12
// Actualisation automatique : `refresh` = minutes ; null/absent = réglage par défaut du Dashboard ; 0 = manuelle ; toute autre valeur est respectée telle quelle
// (180 = toutes les 180 minutes). Les raccourcis ne sont que des valeurs toutes faites.
export const REFRESH_PRESETS = [5, 15, 30, 60, 240, 1440];
export const REFRESH_MAX = 10080; // une semaine
// Une durée n'est prise en compte que si c'est un nombre (ou un texte numérique) fini ; tout le reste = réglage du Dashboard.
const refreshValue = (rep) => { const v = rep && rep.refresh; return (typeof v === "number" || (typeof v === "string" && v.trim() !== "")) && Number.isFinite(Number(v)) ? Number(v) : null; };
export function everyMinutes(rep, dflt = 30) {
  const n = refreshValue(rep);
  return n === null ? Math.max(0, Number(dflt) || 0) : Math.min(REFRESH_MAX, Math.max(0, Math.round(n)));
}
export const refreshMode = (rep) => { const n = refreshValue(rep); return n === null ? "default" : n === 0 ? "manual" : REFRESH_PRESETS.includes(n) ? String(n) : "custom"; };

// Styles visuels prédéfinis : un fond (`style`) et une palette (`accent`, 4 couleurs). Ils ne touchent JAMAIS aux données ni aux blocs :
// un clic change seulement l'habillage, puis chacun reste libre de modifier les couleurs une à une.
export const REPORT_STYLES = [
  { id: "paper", label: "Papier classique", style: "paper", accent: ["#c0143c", "#0d9488", "#b45309", "#15803d"] },
  { id: "pastel", label: "Pastel doux", style: "paper", accent: ["#e0788a", "#7db4bd", "#f0b47f", "#9bc4a0"] },
  { id: "amber", label: "Ambre", style: "paper", accent: ["#e8833a", "#7db4bd", "#f0b47f", "#c0143c"] },
  { id: "ocean", label: "Océan", style: "paper", accent: ["#2f6fdd", "#14a3c7", "#8b6fe0", "#27b39a"] },
  { id: "contrast", label: "Contraste", style: "paper", accent: ["#1f2937", "#d9363e", "#2f6fdd", "#1e9e57"] },
  { id: "night", label: "Nuit douce", style: "themed", accent: ["#8aa8f5", "#9ed07a", "#e5b567", "#c0a0f0"] },
  { id: "ember", label: "Braise", style: "themed", accent: ["#f5a524", "#ef5350", "#fb8c3c", "#fbc94d"] },
];
export const styleOf = (rep) => (REPORT_STYLES.find((x) => x.style === rep.style && x.accent.length === (rep.accent || []).length && x.accent.every((c, i) => c.toLowerCase() === String(rep.accent[i]).toLowerCase())) || {}).id || "";

export const SOURCE_KINDS = ["http", "mcp", "sheet", "paste"];

export const uid = () => Math.random().toString(36).slice(2, 8);

export function getPath(o, path) {
  if (path === "" || path == null) return o;
  let cur = o;
  for (const k of String(path).split(".")) {
    if (cur == null) return undefined;
    cur = cur[k];
  }
  return cur;
}

// Nombre depuis une valeur libre : « $1,48B », « 6,25 % », « 1 234,5 » (suffixes K/M/B/G pris en compte).
export function num(v) {
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (v == null) return NaN;
  let s = String(v).trim().replace(/[\s\u00a0$€£%]/g, "");
  const m = /^([+-]?[\d.,]+)([kKmMbBgG])?$/.exec(s);
  if (!m) return NaN;
  s = m[1];
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
  else if (s.includes(",")) s = /^\d{1,3}(,\d{3})+$/.test(s) ? s.replace(/,/g, "") : s.replace(",", ".");
  const n = parseFloat(s);
  if (Number.isNaN(n)) return NaN;
  return n * ({ k: 1e3, m: 1e6, b: 1e9, g: 1e9 }[(m[2] || "").toLowerCase()] || 1);
}

const isObj = (x) => x && typeof x === "object" && !Array.isArray(x);

// Transforme n'importe quel JSON en lignes (objets) : tableau d'objets tel quel, tableau de scalaires -> {value},
// objet dont les valeurs sont des objets -> {key, ...}, objet de scalaires -> {key, value}.
export function normRows(x) {
  if (Array.isArray(x)) {
    if (x.length && x.every((r) => Array.isArray(r))) { // tableau de tableaux : 1re ligne = en-têtes
      const [h, ...rest] = x;
      return rest.map((r) => Object.fromEntries(h.map((k, i) => [String(k ?? `col${i + 1}`), r[i]])));
    }
    return x.map((r) => (isObj(r) ? r : { value: r }));
  }
  if (isObj(x)) {
    const vals = Object.values(x);
    // colonnes séparées ({labels: […], values: […]}) -> une ligne par position
    if (vals.length > 1 && vals.every((v) => Array.isArray(v) && v.length === vals[0].length && v.every((c) => !c || typeof c !== "object")) && vals[0].length)
      return vals[0].map((_, i) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, v[i]])));
    if (vals.length && vals.every(isObj)) return Object.entries(x).map(([key, v]) => ({ key, ...v }));
    if (vals.length && vals.every((v) => !v || typeof v !== "object")) return Object.entries(x).map(([key, value]) => ({ key, value }));
  }
  return [];
}

// Dictionnaire d'éléments de même forme ({"srv1": {cpu…}, "srv2": {cpu…}}) : chaque entrée est une ligne, pas une enveloppe.
function isRecordMap(x) {
  const vals = Object.values(x);
  if (vals.length < 2 || !vals.every((v) => isObj(v) && !Object.values(v).some(Array.isArray))) return false;
  const keys = Object.keys(vals[0]);
  return keys.length > 0 && vals.every((v) => keys.filter((k) => k in v).length * 2 >= keys.length);
}

// Tableau d'objets le plus proche de la racine (sert quand le bloc n'indique pas de chemin).
export function findRows(data, depth = 0) {
  if (Array.isArray(data)) return normRows(data);
  if (!isObj(data) || depth > 3) return [];
  if (isRecordMap(data)) return normRows(data);
  for (const v of Object.values(data)) if (Array.isArray(v) && v.length && v.every(isObj)) return v;
  for (const v of Object.values(data)) if (isObj(v)) { const r = findRows(v, depth + 1); if (r.length) return r; }
  return normRows(data);
}

export function rowsOf(data, path) {
  if (data == null) return [];
  if (!path) return findRows(data);
  const r = normRows(getPath(data, path));
  return r.length ? r : [];
}

// Champs disponibles (chemins pointés) dans les premières lignes : alimente les listes de suggestions.
export function fieldsOf(rows) {
  const out = new Set();
  const walk = (o, p, d) => {
    for (const [k, v] of Object.entries(o || {})) {
      const key = p + k;
      if (isObj(v) && d < 2) walk(v, key + ".", d + 1);
      else out.add(key);
    }
  };
  rows.slice(0, 20).forEach((r) => walk(r, "", 0));
  return [...out];
}

// Chemins de listes dans la réponse (pour choisir « rows »).
export function listPaths(data) {
  const out = [];
  const walk = (o, p, d) => {
    if (Array.isArray(o)) { if (o.length) out.push(p.slice(0, -1)); return; }
    if (isObj(o) && d < 3) for (const [k, v] of Object.entries(o)) walk(v, p + k + ".", d + 1);
  };
  walk(data, "", 0);
  return out.filter(Boolean);
}

// Aperçu de ce que la source a renvoyé, aplati en lignes (objets, listes, valeurs) avec un exemple de valeur : alimente l'explorateur
// « Données reçues ». Pour une liste, `fields` donne les champs de la première ligne avec leur exemple. Ne lève jamais d'exception.
const sampleOf = (v) => (v === null ? "null" : typeof v === "string" ? (v.length > 40 ? v.slice(0, 40) + "…" : v) : typeof v === "object" ? "…" : String(v));
export function itemFields(item, maxFields = 30) {
  const out = [];
  const walk = (o, p, d) => {
    for (const [k, v] of Object.entries(o || {})) {
      if (out.length >= maxFields) return;
      if (isObj(v) && d < 2) walk(v, p + k + ".", d + 1);
      else if (!Array.isArray(v)) out.push({ path: p + k, sample: sampleOf(v) });
    }
  };
  if (isObj(item)) walk(item, "", 0);
  return out;
}
export function outline(data, maxDepth = 3, maxNodes = 80) {
  const out = [];
  try {
    const walk = (v, path, key, d) => {
      if (out.length >= maxNodes) return;
      if (Array.isArray(v)) { out.push({ path, key, depth: d, type: "list", n: v.length, fields: itemFields(v.find((x) => x != null)) }); return; }
      if (isObj(v)) {
        if (path) out.push({ path, key, depth: d, type: "object", n: Object.keys(v).length });
        if (d < maxDepth) for (const [k, x] of Object.entries(v).slice(0, 40)) walk(x, path ? path + "." + k : k, k, d + 1);
        return;
      }
      out.push({ path, key, depth: d, type: "value", sample: sampleOf(v) });
    };
    walk(data, "", "", 0);
  } catch { /* données inattendues : aperçu partiel */ }
  return out;
}

export function aggregate(vals, kind) {
  const n = vals.map(num).filter((x) => !Number.isNaN(x));
  if (kind === "count") return vals.length;
  if (!n.length) return NaN;
  switch (kind) {
    case "first": return n[0];
    case "sum": return n.reduce((a, b) => a + b, 0);
    case "avg": return n.reduce((a, b) => a + b, 0) / n.length;
    case "min": return Math.min(...n);
    case "max": return Math.max(...n);
    default: return n[n.length - 1];
  }
}

const LOC = (l) => (String(l).startsWith("fr") ? "fr-FR" : "en-US");

export function fmtNum(v, { fmt = "auto", prefix = "", suffix = "", locale = "fr" } = {}) {
  if (v == null || Number.isNaN(v)) return "—";
  const l = LOC(locale);
  let s;
  switch (fmt) {
    case "int": s = new Intl.NumberFormat(l, { maximumFractionDigits: 0 }).format(v); break;
    case "dec1": s = new Intl.NumberFormat(l, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(v); break;
    case "dec2": s = new Intl.NumberFormat(l, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); break;
    case "compact": s = new Intl.NumberFormat(l, { notation: "compact", maximumFractionDigits: 2 }).format(v); break;
    case "percent": s = new Intl.NumberFormat(l, { maximumFractionDigits: 1 }).format(v) + " %"; break;
    default: s = new Intl.NumberFormat(l, { maximumFractionDigits: Math.abs(v) >= 100 ? 0 : 2 }).format(v);
  }
  return prefix + s + suffix;
}

export const fmtOf = (cfg, locale) => (v) => fmtNum(v, { fmt: cfg.fmt, prefix: cfg.prefix || "", suffix: cfg.suffix || "", locale });

// Échelle « jolie » pour un axe : 0..max arrondi, 4 graduations.
export function niceScale(min, max, ticks = 4) {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { min: 0, max: 1, step: 0.25 };
  if (min === max) { max = min + 1; }
  const span = max - min, raw = span / ticks, mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step, step };
}

// ---------- Sources ----------
function rowsFromSheet(wb, name) {
  const si = Math.max(0, wb.sheets.findIndex((s) => s.name === name));
  const sh = wb.sheets[si];
  if (!sh) return [];
  const { rows, cols } = usedBounds(sh), ev = makeEvaluator(wb);
  const cell = (r, c) => { const v = ev.value(si, r, c); return isErr(v) ? String(v) : v; };
  const head = Array.from({ length: cols }, (_, c) => String(cell(0, c) ?? `col${c + 1}`));
  const out = [];
  for (let r = 1; r < rows; r++) {
    const o = {};
    let any = false;
    head.forEach((h, c) => { const v = cell(r, c); if (v !== "" && v != null) any = true; o[h] = v === "" ? null : v; });
    if (any) out.push(o);
  }
  return out;
}

export function parsePaste(text) {
  const s = String(text || "").trim();
  if (!s) return [];
  try { return JSON.parse(s); } catch { /* pas un document JSON */ }
  const lines = s.split("\n").map((l) => l.trim()).filter(Boolean); // NDJSON : un objet JSON par ligne (journaux)
  if (lines.every((l) => l.startsWith("{"))) {
    try { return lines.map((l) => JSON.parse(l)); } catch { throw new Error("JSON invalide"); }
  }
  const grid = parseCsv(s);
  if (grid.length < 2) throw new Error("JSON invalide ou CSV sans lignes");
  return grid;
}

// Charge une source. Les erreurs remontent en `Error` (message affiché dans le bloc).
export async function loadSource(src, reportId) {
  if (src.kind === "paste") return parsePaste(src.text);
  if (src.kind === "sheet") {
    const r = await fetch(`${API}/api/sheets/${encodeURIComponent(src.sheetId || "")}`);
    const wb = await r.json();
    if (!wb || !Array.isArray(wb.sheets)) throw new Error("Feuille introuvable");
    return rowsFromSheet(wb, src.sheetName);
  }
  const res = await securePost("/api/reports/fetch", { id: reportId, source: src });
  return res.data;
}

// ---------- Exemple fourni (démonstration + captures) ----------
const MONTHS = ["Jan", "Fév", "Mar", "Avr", "Mai", "Juin", "Juil", "Août", "Sep"];
// Exemple d'exploitation informatique : métriques par serveur (dictionnaire), journaux, services et pipeline.
export function opsReport(lang = "fr") {
  const fr = String(lang).startsWith("fr");
  const data = {
    kpis: [
      { name: fr ? "Disponibilité" : "Availability", value: 99.94, prev: 99.87 },
      { name: fr ? "Erreurs 5xx (24 h)" : "5xx errors (24 h)", value: 182, prev: 240 },
      { name: fr ? "Latence p95 (ms)" : "p95 latency (ms)", value: 312, prev: 287 },
      { name: fr ? "Incidents ouverts" : "Open incidents", value: 3, prev: 5 },
    ],
    hourly: ["08h", "09h", "10h", "11h", "12h", "13h", "14h", "15h", "16h"].map((hour, i) => ({ hour, requests: [4100, 9800, 12400, 11900, 7600, 8300, 11200, 12900, 10400][i], p95: [210, 260, 340, 318, 240, 250, 305, 362, 312][i] })),
    servers: { "web-01": { cpu: 62, state: "OK" }, "web-02": { cpu: 71, state: "OK" }, "db-01": { cpu: 88, state: "WARN" }, "cache-01": { cpu: 34, state: "OK" }, "batch-01": { cpu: 93, state: "CRIT" } },
    levels: [{ level: "INFO", share: 82 }, { level: "WARN", share: 14 }, { level: "ERROR", share: 4 }],
    services: [
      { name: "api", p95: 312, errors: 0.4, pods: 6 }, { name: "auth", p95: 98, errors: 0.1, pods: 3 },
      { name: "search", p95: 540, errors: 2.3, pods: 4 }, { name: "billing", p95: 221, errors: 0.2, pods: 2 },
    ],
    pipeline: [{ step: "Commits", n: 240 }, { step: "Builds", n: 212 }, { step: "Tests OK", n: 190 }, { step: fr ? "Déploiements" : "Deployments", n: 41 }],
  };
  const sid = "ops";
  const kpi = (i, extra) => ({ id: uid(), type: "kpi", span: 3, title: data.kpis[i].name, src: sid, cfg: { rows: "kpis", row: i, value: "value", agg: "last", delta: "field", deltaPath: "prev", ...extra } });
  return {
    version: 1, title: fr ? "Production informatique" : "IT production", subtitle: fr ? "Données d'exemple (à remplacer par vos sources)" : "Sample data (replace with your sources)",
    style: "paper", refresh: 0, accent: ["#2563eb", "#0d9488", "#b45309", "#15803d"],
    sources: [{ id: sid, name: fr ? "Exemple" : "Sample", kind: "paste", text: JSON.stringify(data, null, 1) }],
    blocks: [
      kpi(0, { suffix: " %", fmt: "dec2" }), kpi(1, { fmt: "int", invert: true }), kpi(2, { suffix: " ms", fmt: "int", invert: true }), kpi(3, { fmt: "int", invert: true }),
      { id: uid(), type: "combo", span: 12, title: fr ? "Charge et latence" : "Load and latency", sub: fr ? "Requêtes (colonnes) et latence p95 (courbe)" : "Requests (columns) and p95 latency (line)", src: sid,
        cfg: { rows: "hourly", x: "hour", series: [{ path: "requests", kind: "bar", axis: 0, label: fr ? "Requêtes" : "Requests", fmt: "compact" }, { path: "p95", kind: "line", axis: 1, label: "p95", suffix: " ms", fmt: "int" }] } },
      { id: uid(), type: "rank", span: 6, title: fr ? "Processeur par serveur" : "CPU per server", sub: fr ? "Charge et état" : "Load and state", src: sid, cfg: { rows: "servers", label: "key", value: "cpu", grade: "state", max: 100, hot: 85, suffix: " %" } },
      { id: uid(), type: "mix", span: 6, title: fr ? "Journaux par niveau" : "Logs by level", sub: "", src: sid, cfg: { rows: "levels", label: "level", value: "share", mode: "stack", suffix: " %" } },
      { id: uid(), type: "table", span: 6, title: fr ? "Services" : "Services", sub: "", src: sid,
        cfg: { rows: "services", cols: [{ path: "name", label: fr ? "Service" : "Service" }, { path: "p95", label: "p95", suffix: " ms", fmt: "int" }, { path: "errors", label: fr ? "Erreurs" : "Errors", suffix: " %", fmt: "dec1" }, { path: "pods", label: "Pods", fmt: "int" }] } },
      { id: uid(), type: "funnel", span: 6, title: fr ? "Chaîne de livraison" : "Delivery pipeline", sub: fr ? "Sur 7 jours" : "Last 7 days", src: sid, cfg: { rows: "pipeline", label: "step", value: "n", fmt: "int" } },
    ],
  };
}

export function demoReport(lang = "fr") {
  const fr = String(lang).startsWith("fr");
  const months = fr ? MONTHS : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep"];
  const price = [545, 556, 590, 610, 632, 668, 682, 684, 685];
  const stock = [2900, 2750, 2600, 2400, 2250, 2000, 1600, 1100, 900];
  const data = {
    kpis: [
      { name: fr ? "Prix médian" : "Median price", value: 685400, prev: 657700 },
      { name: fr ? "Annonces actives" : "Active listings", value: 3412, prev: 3475 },
      { name: fr ? "Jours moyens de vente" : "Avg days on market", value: 24, prev: 27 },
      { name: fr ? "Volume des ventes (M)" : "Sales volume (M)", value: 1480, prev: 1364 },
    ],
    monthly: months.map((m, i) => ({ month: m, price: price[i] * 1000, stock: stock[i] })),
    districts: [
      { name: "Oakridge", index: 94, grade: "A+" }, { name: "Pinecrest", index: 86, grade: "A" }, { name: "Silverlake", index: 71, grade: "B+" },
      { name: "Riverview", index: 54, grade: "B" }, { name: "Highlands", index: 48, grade: "C+" },
    ],
    mix: [
      { type: fr ? "Maisons" : "Houses", share: 55, price: 782500 },
      { type: fr ? "Appartements" : "Flats", share: 30, price: 412900 },
      { type: fr ? "Maisons de ville" : "Townhouses", share: 15, price: 589000 },
    ],
    bench: [
      { name: "Oakridge", price: 892000, yoy: 11.2, dom: 14 }, { name: "Pinecrest", price: 745000, yoy: 8.4, dom: 19 },
      { name: "Silverlake", price: 612000, yoy: 5.1, dom: 22 }, { name: "Riverview", price: 515000, yoy: -1.2, dom: 34 },
      { name: "Highlands", price: 489000, yoy: -2.4, dom: 40 },
    ],
    funnel: [{ step: fr ? "Contacts" : "Leads", n: 12400 }, { step: fr ? "Visites" : "Showings", n: 4200 }, { step: fr ? "Offres" : "Offers", n: 1100 }, { step: fr ? "Ventes" : "Closed", n: 840 }],
  };
  const sid = "demo";
  const kpi = (i, extra) => ({ id: uid(), type: "kpi", span: 3, title: data.kpis[i].name, src: sid, cfg: { rows: "kpis", row: i, value: "value", agg: "last", delta: "field", deltaPath: "prev", ...extra } });
  return {
    version: 1, title: fr ? "Marché immobilier — T3" : "Real-estate market — Q3", subtitle: fr ? "Données d'exemple (à remplacer par vos sources)" : "Sample data (replace with your sources)",
    style: "paper", refresh: 0, accent: ["#c0143c", "#0d9488", "#b45309", "#15803d"],
    sources: [{ id: sid, name: fr ? "Exemple" : "Sample", kind: "paste", text: JSON.stringify(data, null, 1) }],
    blocks: [
      kpi(0, { prefix: "$", fmt: "int" }), kpi(1, { fmt: "int", invert: true }), kpi(2, { suffix: fr ? " j" : " d", fmt: "int", invert: true }), kpi(3, { prefix: "$", suffix: " M", fmt: "int" }),
      { id: uid(), type: "combo", span: 12, title: fr ? "Dynamique du marché : prix et stock" : "Market dynamics: price and inventory", sub: fr ? "Prix médian (courbe) et annonces actives (colonnes)" : "Median price (line) and active listings (columns)", src: sid,
        cfg: { rows: "monthly", x: "month", series: [{ path: "price", kind: "area", axis: 0, label: fr ? "Prix médian" : "Median price", prefix: "$", fmt: "compact" }, { path: "stock", kind: "bar", axis: 1, label: fr ? "Annonces actives" : "Active listings", fmt: "compact" }] } },
      { id: uid(), type: "rank", span: 6, title: fr ? "Demande par quartier" : "Demand by district", sub: fr ? "Indice de volume et note" : "Volume index and rating", src: sid, cfg: { rows: "districts", label: "name", value: "index", grade: "grade", max: 100, hot: 75, suffix: " %" } },
      { id: uid(), type: "mix", span: 6, title: fr ? "Profil des transactions" : "Transaction mix", sub: fr ? "Répartition des biens vendus" : "Breakdown of assets sold", src: sid, cfg: { rows: "mix", label: "type", value: "share", detail: "price", detailPrefix: "$", mode: "stack", suffix: " %" } },
      { id: uid(), type: "table", span: 6, title: fr ? "Comparatif des quartiers" : "District benchmarks", sub: "", src: sid,
        cfg: { rows: "bench", cols: [{ path: "name", label: fr ? "Quartier" : "District" }, { path: "price", label: fr ? "Prix médian" : "Median price", prefix: "$", fmt: "int" }, { path: "yoy", label: "YoY", suffix: " %", fmt: "dec1", trend: true }, { path: "dom", label: fr ? "Jours" : "Days", suffix: fr ? " j" : " d", fmt: "int" }] } },
      { id: uid(), type: "funnel", span: 6, title: fr ? "Entonnoir de conversion" : "Conversion funnel", sub: fr ? "Parcours acheteur" : "Buyer journey", src: sid, cfg: { rows: "funnel", label: "step", value: "n", fmt: "compact" } },
    ],
  };
}

```

<!-- FILE: frontend/src/sheet/actions.js sha256=4d52095f604f43190d1cae589332c39319edefd14469b3dbe718eca7e9ee1a88 -->
```javascript
// Actions du Tableur sur la sélection (menu Outils et clic droit) : transformations, texte, structure, totaux.
// Fonctions pures : `run(id, s, sel, ctx)` modifie la feuille `s` (copie déjà faite par l'appelant) et renvoie true si quelque chose a changé.
// ctx = { val(r, c) : valeur calculée, arg, arg2, parseLiteral, shiftFormula, colName, addr }.
// Sur une cellule-formule, une transformation enveloppe la formule (=ARRONDI(<formule>)) au lieu de la figer.

const noAccent = (t) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const proper = (t) => t.toLowerCase().replace(/(^|[^\p{L}\d'’])(\p{L})/gu, (_, a, b) => a + b.toUpperCase());
const isFormula = (v) => typeof v === "string" && v[0] === "=" && v.length > 1;
const q = (t) => `"${String(t).replace(/"/g, '""')}"`;
const numArg = (a, d = 0) => { const n = parseFloat(String(a ?? "").replace(",", ".")); return Number.isFinite(n) ? n : d; };
const rnd = (x, d) => { const p = 10 ** d; return Math.round((x + Math.sign(x) * Number.EPSILON * Math.abs(x)) * p) / p; };

// id -> { js(valeur, arg) | undefined si non applicable, fx(formule, arg) -> formule enveloppée, kind: "n" (nombres) | "t" (texte) }
const OPS = {
  int: { kind: "n", js: (v) => Math.floor(v), fx: (f) => `=INT(${f})` },
  trunc: { kind: "n", js: (v) => Math.trunc(v), fx: (f) => `=TRUNC(${f})` },
  round: { kind: "n", js: (v, a) => rnd(v, numArg(a, 0)), fx: (f, a) => `=ROUND(${f},${numArg(a, 0)})` },
  roundup: { kind: "n", js: (v, a) => { const p = 10 ** numArg(a, 0); return Math.sign(v) * Math.ceil(Math.abs(v) * p) / p; }, fx: (f, a) => `=ROUNDUP(${f},${numArg(a, 0)})` },
  rounddown: { kind: "n", js: (v, a) => { const p = 10 ** numArg(a, 0); return Math.sign(v) * Math.floor(Math.abs(v) * p) / p; }, fx: (f, a) => `=ROUNDDOWN(${f},${numArg(a, 0)})` },
  abs: { kind: "n", js: (v) => Math.abs(v), fx: (f) => `=ABS(${f})` },
  neg: { kind: "n", js: (v) => -v, fx: (f) => `=-(${f})` },
  mul: { kind: "n", js: (v, a) => v * numArg(a, 1), fx: (f, a) => `=(${f})*${numArg(a, 1)}` },
  add: { kind: "n", js: (v, a) => v + numArg(a, 0), fx: (f, a) => `=(${f})+${numArg(a, 0)}` },
  percent: { kind: "n", js: (v) => v / 100, fx: (f) => `=(${f})/100` },
  upper: { kind: "t", js: (v) => String(v).toUpperCase(), fx: (f) => `=UPPER(${f})` },
  lower: { kind: "t", js: (v) => String(v).toLowerCase(), fx: (f) => `=LOWER(${f})` },
  proper: { kind: "t", js: (v) => proper(String(v)), fx: (f) => `=PROPER(${f})` },
  trim: { kind: "t", js: (v) => String(v).replace(/\s+/g, " ").trim(), fx: (f) => `=TRIM(${f})` },
  clean: { kind: "t", js: (v) => String(v).replace(/[\u0000-\u001f\u007f]/g, ""), fx: (f) => `=CLEAN(${f})` },
  noaccent: { kind: "t", js: (v) => noAccent(String(v)) },
  prefix: { kind: "t", js: (v, a) => String(a ?? "") + v, fx: (f, a) => `=${q(a ?? "")}&${f}` },
  suffix: { kind: "t", js: (v, a) => v + String(a ?? ""), fx: (f, a) => `=${f}&${q(a ?? "")}` },
  replace: { kind: "t", js: (v, a, b) => (a ? String(v).split(a).join(b ?? "") : v), fx: (f, a, b) => `=SUBSTITUTE(${f},${q(a)},${q(b ?? "")})` },
};

export const OP_IDS = Object.keys(OPS);

function eachCell(sel, fn) { for (let r = sel.r1; r <= sel.r2; r++) for (let c = sel.c1; c <= sel.c2; c++) fn(r, c); }

export function run(id, s, sel, ctx) {
  const { val, addr, colName, parseLiteral } = ctx; const cells = s.cells; let changed = false;
  const put = (r, c, v) => { const k = addr(r, c), o = cells[k]; if ((v === "" || v == null) && !(o && o.s)) delete cells[k]; else cells[k] = { ...o, v: v ?? "" }; changed = true; };
  const empty = (v) => v == null || v === "";

  if (OPS[id]) {
    const op = OPS[id];
    eachCell(sel, (r, c) => {
      const o = cells[addr(r, c)]; if (!o || empty(o.v)) return;
      if (isFormula(o.v)) { if (op.fx) put(r, c, op.fx(o.v.slice(1), ctx.arg, ctx.arg2)); return; }
      const v = val(r, c); if (v == null || typeof v === "object") return;
      if (op.kind === "n") { const n = typeof v === "number" ? v : Number(String(v).replace(",", ".")); if (!Number.isFinite(n) || String(v).trim() === "") return; put(r, c, op.js(n, ctx.arg, ctx.arg2)); }
      else put(r, c, op.js(typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v, ctx.arg, ctx.arg2));
    });
    return changed;
  }

  switch (id) {
    case "tonum": // texte -> nombre (espaces, virgule décimale, symboles monétaires)
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || typeof o.v !== "string" || isFormula(o.v)) return; const t = o.v.replace(/[\s\u00a0€$£%]/g, "").replace(/\.(?=\d{3}\b)/g, "").replace(",", "."); if (t !== "" && Number.isFinite(Number(t))) put(r, c, Number(t)); });
      return changed;
    case "totext": // nombre -> texte (apostrophe de tête)
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || isFormula(o.v) || empty(o.v) || typeof o.v === "string" && o.v[0] === "'") return; put(r, c, "'" + o.v); });
      return changed;
    case "tovalue": // formules -> valeurs calculées
      eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o || !isFormula(o.v)) return; const v = val(r, c); if (v && typeof v === "object") return; put(r, c, v ?? ""); });
      return changed;
    case "clear": eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o) return; if (o.s) cells[addr(r, c)] = { ...o, v: "" }; else delete cells[addr(r, c)]; changed = true; }); return changed;
    case "clearfmt": eachCell(sel, (r, c) => { const o = cells[addr(r, c)]; if (!o?.s) return; const n = { ...o }; delete n.s; if (empty(n.v)) delete cells[addr(r, c)]; else cells[addr(r, c)] = n; changed = true; }); return changed;
    case "clearall": eachCell(sel, (r, c) => { if (cells[addr(r, c)]) { delete cells[addr(r, c)]; changed = true; } }); return changed;

    case "dedupe": { // supprime les lignes en double de la sélection (les suivantes sont vidées, les lignes restantes remontent)
      const seen = new Set(), keep = [];
      for (let r = sel.r1; r <= sel.r2; r++) {
        const row = []; for (let c = sel.c1; c <= sel.c2; c++) { const v = val(r, c); row.push(v == null ? "" : String(v).trim().toLowerCase()); }
        const k = JSON.stringify(row); if (row.every((x) => x === "") || seen.has(k)) continue; seen.add(k); keep.push(r);
      }
      return compact(keep);
    }
    case "rmblank": { // retire les lignes entièrement vides de la sélection
      const keep = []; for (let r = sel.r1; r <= sel.r2; r++) { let any = false; for (let c = sel.c1; c <= sel.c2; c++) if (!empty(val(r, c))) any = true; if (any) keep.push(r); }
      return compact(keep);
    }
    case "transpose": {
      const h = sel.r2 - sel.r1 + 1, w = sel.c2 - sel.c1 + 1, grid = [];
      for (let r = 0; r < h; r++) { grid.push([]); for (let c = 0; c < w; c++) grid[r].push(cells[addr(sel.r1 + r, sel.c1 + c)] || null); }
      eachCell({ r1: sel.r1, c1: sel.c1, r2: sel.r1 + Math.max(h, w) - 1, c2: sel.c1 + Math.max(h, w) - 1 }, (r, c) => delete cells[addr(r, c)]);
      for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) { const o = grid[r][c]; if (!o) continue; cells[addr(sel.r1 + c, sel.c1 + r)] = isFormula(o.v) ? { ...o, v: ctx.shiftFormula(o.v, c - r, r - c) } : o; }
      return true;
    }
    case "concat": { // joint les colonnes de la sélection dans une formule, colonne libre à droite
      const sep = ctx.arg ?? " "; const col = sel.c2 + 1; if (col > 199) return false;
      for (let r = sel.r1; r <= sel.r2; r++) {
        const parts = []; for (let c = sel.c1; c <= sel.c2; c++) parts.push(`${colName(c)}${r + 1}`);
        put(r, col, "=" + parts.join(sep === "" ? "&" : `&${q(sep)}&`));
      }
      return true;
    }
    case "split": { // sépare le texte de la 1re colonne de la sélection en colonnes (à partir de cette colonne)
      const sep = ctx.arg || ","; for (let r = sel.r1; r <= sel.r2; r++) {
        const v = val(r, sel.c1); if (typeof v !== "string" || !v.includes(sep)) continue;
        v.split(sep).forEach((p, i) => { if (sel.c1 + i < 200) put(r, sel.c1 + i, parseLiteral(p.trim()) ?? p.trim()); });
      }
      return changed;
    }
    case "series": { // série linéaire à partir des deux premières valeurs (ou +1) de chaque colonne
      for (let c = sel.c1; c <= sel.c2; c++) {
        const a = val(sel.r1, c), b = sel.r2 > sel.r1 + 1 ? val(sel.r1 + 1, c) : null;
        if (typeof a !== "number") continue; const step = typeof b === "number" ? b - a : 1;
        for (let r = sel.r1 + (typeof b === "number" ? 2 : 1); r <= sel.r2; r++) put(r, c, a + step * (r - sel.r1));
      }
      return changed;
    }
    case "autosum": { // SOMME/MOYENNE/NB/MIN/MAX : sous chaque colonne de la sélection, ou à droite si une seule colonne n'est pas numérique
      const fn = ctx.arg || "SUM"; const oneRow = sel.r1 === sel.r2 && sel.c2 > sel.c1;
      if (oneRow) { put(sel.r1, sel.c2 + 1, `=${fn}(${colName(sel.c1)}${sel.r1 + 1}:${colName(sel.c2)}${sel.r1 + 1})`); return true; }
      for (let c = sel.c1; c <= sel.c2; c++) put(sel.r2 + 1, c, `=${fn}(${colName(c)}${sel.r1 + 1}:${colName(c)}${sel.r2 + 1})`);
      if (sel.c2 > sel.c1 && ctx.arg2 === "rows") for (let r = sel.r1; r <= sel.r2; r++) put(r, sel.c2 + 1, `=${fn}(${colName(sel.c1)}${r + 1}:${colName(sel.c2)}${r + 1})`);
      return true;
    }
    default: return false;
  }

  // Replace les lignes conservées vers le haut de la sélection ; les lignes libérées sont vidées (mise en forme comprise).
  function compact(keep) {
    const rows = []; for (let r = sel.r1; r <= sel.r2; r++) { const row = []; for (let c = sel.c1; c <= sel.c2; c++) row.push(cells[addr(r, c)] || null); rows.push(row); }
    if (keep.length === sel.r2 - sel.r1 + 1 && keep.every((r, i) => r === sel.r1 + i)) return false;
    eachCell(sel, (r, c) => delete cells[addr(r, c)]);
    keep.forEach((src, i) => rows[src - sel.r1].forEach((o, j) => { if (!o) return; cells[addr(sel.r1 + i, sel.c1 + j)] = isFormula(o.v) ? { ...o, v: ctx.shiftFormula(o.v, i - (src - sel.r1), 0) } : o; }));
    return true;
  }
}

// Masquer / afficher : la taille d'origine est mémorisée dans `s.hid` ; 1 px = masqué.
export function setHidden(s, axis, indices, hide, colName) {
  const key = (i) => (axis === "c" ? colName(i) : i), map = axis === "c" ? "colW" : "rowH";
  s[map] = { ...(s[map] || {}) }; s.hid = { c: { ...(s.hid?.c || {}) }, r: { ...(s.hid?.r || {}) } };
  for (const i of indices) {
    const k = key(i);
    if (hide) { if (s.hid[axis][k] == null) s.hid[axis][k] = s[map][k] ?? 0; s[map][k] = 1; }
    else if (s.hid[axis][k] != null) { if (s.hid[axis][k]) s[map][k] = s.hid[axis][k]; else delete s[map][k]; delete s.hid[axis][k]; }
    else if (s[map][k] === 1) delete s[map][k];
  }
}

// Largeur ajustée au contenu de la colonne.
export const autoWidth = (texts) => Math.max(48, Math.min(420, Math.round(texts.reduce((m, t) => Math.max(m, String(t).length), 1) * 7.2 + 18)));

```

<!-- FILE: frontend/src/sheet/charts.js sha256=88efb4de860966ae1a903ef16dc3b5c8b7d261b0ae5ed9d55e44345e4d97c05e -->
```javascript
// Création de graphiques à la LibreOffice : types, variantes et construction des séries depuis une plage (module pur, testé).
import { parseRef, addr } from "./engine.js";

// Chaque entrée = un type du menu ; `type`/`dir` sont ceux compris par XChart, `combo` = dernière série en ligne.
export const CHART_KINDS = [
  { id: "col", label: "Colonne", type: "bar", dir: "col", groupings: true },
  { id: "bar", label: "Barre", type: "bar", dir: "bar", groupings: true },
  { id: "line", label: "Ligne", type: "line", groupings: false },
  { id: "area", label: "Aire", type: "area", groupings: true },
  { id: "pie", label: "Secteurs", type: "pie", groupings: false },
  { id: "doughnut", label: "Anneau", type: "doughnut", groupings: false },
  { id: "scatter", label: "XY (nuage de points)", type: "scatter", groupings: false },
  { id: "bubble", label: "Bulles", type: "bubble", groupings: false },
  { id: "radar", label: "Réseau (radar)", type: "radar", groupings: false },
  { id: "colline", label: "Colonne et ligne", type: "bar", dir: "col", combo: true, groupings: false },
];
export const GROUPINGS = [["clustered", "Normal"], ["stacked", "Empilé"], ["percentStacked", "Empilé en pourcentage"]];
export const LEGENDS = [["bottom", "En bas"], ["top", "En haut"], ["right", "À droite"], ["left", "À gauche"], ["none", "Aucune"]];

export const kindOf = (chart) => {
  if (!chart) return CHART_KINDS[0].id;
  if (chart.type === "bar" && (chart.series || []).some((s) => s.kind === "line")) return "colline";
  return (CHART_KINDS.find((k) => k.type === chart.type && (k.type !== "bar" || k.dir === (chart.dir || "col")) && !k.combo) || CHART_KINDS[0]).id;
};

const refOf = (sheet, r1, c1, r2, c2) => `${sheet ? (/^[A-Za-z_][\w.]*$/.test(sheet) ? sheet : `'${sheet.replace(/'/g, "''")}'`) + "!" : ""}$${colL(c1)}$${r1 + 1}${r1 === r2 && c1 === c2 ? "" : `:$${colL(c2)}$${r2 + 1}`}`;
const colL = (c) => addr(0, c).replace(/\d+/g, "");

// Séries d'une plage « A1:D10 ». opts : byCols (séries en colonnes), firstRow / firstCol (étiquettes).
export function buildSeries(range, kindId, { byCols = true, firstRow = true, firstCol = true, sheet = "" } = {}) {
  const a = parseRef(String(range || "").replace(/^=/, "").trim()); if (!a) return [];
  const r1 = Math.min(a.r, a.to ? a.to.r : a.r), r2 = Math.max(a.r, a.to ? a.to.r : a.r), c1 = Math.min(a.c, a.to ? a.to.c : a.c), c2 = Math.max(a.c, a.to ? a.to.c : a.c);
  const sh = a.sheet != null ? a.sheet : sheet, kind = CHART_KINDS.find((k) => k.id === kindId) || CHART_KINDS[0];
  const xy = kind.type === "scatter" || kind.type === "bubble";
  const cols = byCols ? c2 - c1 + 1 : r2 - r1 + 1;
  const hasHead = byCols ? firstRow : firstCol, hasCat = xy || (byCols ? firstCol : firstRow);
  // hasHead : ligne (ou colonne) des titres de séries ; hasCat : première colonne (ou ligne) = catégories / X
  const dR1 = byCols ? r1 + (hasHead ? 1 : 0) : r1, dC1 = byCols ? c1 : c1 + (hasHead ? 1 : 0);
  const first = hasCat ? 1 : 0, n = byCols ? r2 - dR1 + 1 : c2 - dC1 + 1; if (n < 1 || cols - first < 1) return [];
  const line = (idx) => (byCols ? refOf(sh, dR1, c1 + idx, r2, c1 + idx) : refOf(sh, r1 + idx, dC1, r1 + idx, c2));
  const head = (idx) => (hasHead ? (byCols ? refOf(sh, r1, c1 + idx, r1, c1 + idx) : refOf(sh, r1 + idx, c1, r1 + idx, c1)) : "");
  const cat = hasCat ? line(0) : "";
  const out = [];
  if (kind.type === "bubble") {
    for (let k = first; k < cols; k += 2) out.push({ name: `${out.length + 1}`, nameRef: head(k), cat, val: line(k), size: k + 1 < cols ? line(k + 1) : line(k) });
  } else for (let k = first; k < cols; k++) out.push({ name: `Série ${out.length + 1}`, nameRef: head(k), cat, val: line(k) });
  const lim = kind.type === "pie" || kind.type === "doughnut" ? out.slice(0, 1) : out.slice(0, 50);
  if (kind.combo && lim.length > 1) lim[lim.length - 1].kind = "line";
  else if (kind.combo && lim.length === 1) lim[0].kind = "line";
  return lim;
}

// Graphique complet prêt à être stocké dans `sheet.xcharts`.
export function buildChart(range, kindId, opts = {}, base = {}) {
  const kind = CHART_KINDS.find((k) => k.id === kindId) || CHART_KINDS[0];
  return {
    type: kind.type, dir: kind.dir || "col", grouping: "clustered", title: "", legend: "bottom", labels: false, grid: true, xTitle: "", yTitle: "", lines: true, yMin: null, yMax: null, bubbleScale: 100,
    ...base, range, series: buildSeries(range, kindId, opts), opts,
  };
}
// Changement de type en gardant titres/options : les séries sont reconstruites seulement si la forme des données change.
export function retype(chart, kindId) {
  const kind = CHART_KINDS.find((k) => k.id === kindId) || CHART_KINDS[0], old = CHART_KINDS.find((k) => k.id === kindOf(chart));
  const xy = (t) => t === "scatter" || t === "bubble", shapeChanged = xy(kind.type) !== xy(old?.type) || (kind.type === "bubble") !== (old?.type === "bubble");
  const next = { ...chart, type: kind.type, dir: kind.dir || "col", grouping: kind.groupings ? chart.grouping || "clustered" : "clustered" };
  if (chart.range && shapeChanged) next.series = buildSeries(chart.range, kindId, chart.opts || {});
  else next.series = (chart.series || []).map((s, i, a) => { const { kind: _k, ...rest } = s; return kind.combo && i === a.length - 1 ? { ...rest, kind: "line" } : rest; });
  if (kind.type === "pie" || kind.type === "doughnut") next.series = next.series.slice(0, 1);
  if (kind.type === "bubble") next.series = next.series.map((s) => ({ ...s, size: s.size || s.val }));
  return next;
}

```

<!-- FILE: frontend/src/sheet/demo.js sha256=727272fb2649e84926b8259aa69c83fc57e63b42127d26de981a6032acc44a1d -->
```javascript
import { buildChart } from "./charts.js";

// Classeur d'exemple du didacticiel (jamais enregistré) : ventes par mois avec totaux en formules et un graphique.
export function demoWorkbook(t) {
  const cells = {};
  const put = (a, v, s) => { cells[a] = s ? { v, s } : { v }; };
  [t("Mois"), t("Ventes"), t("Charges"), t("Marge")].forEach((h, i) => put(`${"ABCD"[i]}1`, h, { b: true }));
  const months = [t("Janv."), t("Févr."), t("Mars"), t("Avr."), t("Mai"), t("Juin")];
  const sales = [4200, 4650, 5100, 4900, 5600, 6100], cost = [3100, 3250, 3400, 3350, 3700, 3900];
  months.forEach((m, i) => { const r = i + 2; put(`A${r}`, m); put(`B${r}`, sales[i]); put(`C${r}`, cost[i]); put(`D${r}`, `=B${r}-C${r}`); });
  put("A8", t("Total"), { b: true });
  ["B", "C", "D"].forEach((c) => put(`${c}8`, `=SUM(${c}2:${c}7)`, { b: true }));
  const chart = { ...buildChart("A1:C7", "colline", { sheet: "" }, { title: t("Ventes et charges") }), id: "demo", from: { c: 4, r: 0, x: 8, y: 0 }, w: 270, h: 220 };
  return { version: 1, active: 0, sheets: [{ name: t("Ventes"), cells, colW: {}, freeze: 0, charts: [], xcharts: [chart] }] };
}

```

<!-- FILE: frontend/src/sheet/engine.js sha256=3ded1238a4b184a8adcc2a85a07e935518701be8a6a4631b4d9c0710190c7a4e -->
```javascript
// Moteur du tableur : adresses, formules (analyse + évaluation paresseuse), formats, CSV.
// Aucune dépendance. Les formules acceptent les noms anglais ET français (SOMME, SI, RECHERCHEV…) et « , » ou « ; » comme séparateur.

import { buildExtra, EXTRA_FR } from "./fn_extra.js";
export const colName = (n) => { let s = ""; n += 1; while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; };
export const colIndex = (s) => { let n = 0; for (const ch of s.toUpperCase()) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
export const addr = (r, c) => colName(c) + (r + 1);
export const parseAddr = (a) => { const m = /^\$?([A-Za-z]{1,3})\$?(\d+)$/.exec(String(a).trim()); return m ? { r: +m[2] - 1, c: colIndex(m[1]) } : null; };
export const MAX_ROWS = 10000, MAX_COLS = 200;

export class XErr { constructor(code) { this.code = code; } toString() { return this.code; } }
const E = { div: new XErr("#DIV/0!"), val: new XErr("#VALUE!"), ref: new XErr("#REF!"), name: new XErr("#NAME?"), na: new XErr("#N/A"), num: new XErr("#NUM!"), circ: new XErr("#CIRC!") };
export const isErr = (v) => v instanceof XErr;

// Plage évaluée : tableau 2D de valeurs.
class Rng { constructor(rows) { this.rows = rows; } flat() { return this.rows.flat(); } get h() { return this.rows.length; } get w() { return this.rows[0]?.length || 0; } }

// ---------- dates (numéro de série Excel, base 30/12/1899) ----------
const DAY = 86400000, EPOCH = Date.UTC(1899, 11, 30);
export const toSerial = (d) => (d.getTime() - d.getTimezoneOffset() * 60000 - EPOCH) / DAY;
export const fromSerial = (n) => { const d = new Date(EPOCH + Math.round(n * DAY)); return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()); };

// ---------- jetons ----------
const FR = {
  SOMME: "SUM", MOYENNE: "AVERAGE", SI: "IF", SIERREUR: "IFERROR", NB: "COUNT", NBVAL: "COUNTA", NB_VIDE: "COUNTBLANK", ARRONDI: "ROUND", ET: "AND", OU: "OR", NON: "NOT",
  RECHERCHEV: "VLOOKUP", RECHERCHEH: "HLOOKUP", RECHERCHEX: "XLOOKUP", "SOMME.SI": "SUMIF", "NB.SI": "COUNTIF", "MOYENNE.SI": "AVERAGEIF", "SOMME.SI.ENS": "SUMIFS", "NB.SI.ENS": "COUNTIFS",
  ENT: "INT", PUISSANCE: "POWER", RACINE: "SQRT", NBCAR: "LEN", MAJUSCULE: "UPPER", MINUSCULE: "LOWER", NOMPROPRE: "PROPER", SUPPRESPACE: "TRIM", GAUCHE: "LEFT", DROITE: "RIGHT", STXT: "MID",
  CONCATENER: "CONCATENATE", "JOINDRE.TEXTE": "TEXTJOIN", SUBSTITUE: "SUBSTITUTE", TROUVE: "FIND", CHERCHE: "SEARCH", REPT: "REPT", CNUM: "VALUE", TEXTE: "TEXT", AUJOURDHUI: "TODAY", MAINTENANT: "NOW",
  ANNEE: "YEAR", MOIS: "MONTH", JOUR: "DAY", DATE: "DATE", MEDIANE: "MEDIAN", ECARTYPE: "STDEV", VAR: "VAR", PRODUIT: "PRODUCT", EQUIV: "MATCH", ALEA: "RAND", "ALEA.ENTRE.BORNES": "RANDBETWEEN",
  SIGNE: "SIGN", SOMMEPROD: "SUMPRODUCT", PETITE_VALEUR: "SMALL", GRANDE_VALEUR: "LARGE", "PETITE.VALEUR": "SMALL", "GRANDE.VALEUR": "LARGE", ESTNUM: "ISNUMBER", ESTTEXTE: "ISTEXT", ESTVIDE: "ISBLANK", ESTERREUR: "ISERROR",
  LIGNE: "ROW", COLONNE: "COLUMN", ABS: "ABS", PLAFOND: "CEILING", PLANCHER: "FLOOR", ARRONDI_SUP: "ROUNDUP", "ARRONDI.SUP": "ROUNDUP", "ARRONDI.INF": "ROUNDDOWN", MAX: "MAX", MIN: "MIN", VRAI: "TRUE", FAUX: "FALSE", UNIQUE: "UNIQUE", TRIER: "SORT", TRI: "IRR",
  ACOS: "ACOS", ASIN: "ASIN", ATAN: "ATAN", DEGRES: "DEGREES", RADIANS: "RADIANS", TRONQUE: "TRUNC", PAIR: "EVEN", IMPAIR: "ODD", PGCD: "GCD", PPCM: "LCM", "SOMME.CARRES": "SUMSQ", "ARRONDI.AU.MULTIPLE": "MROUND",
  "MODE.SIMPLE": "MODE", CENTILE: "PERCENTILE", RANG: "RANK", "ECARTYPE.STANDARD": "STDEV.S", "ECARTYPE.PEARSON": "STDEV.P", ECARTYPEP: "STDEVP", "COEFFICIENT.CORRELATION": "CORREL", PENTE: "SLOPE", "ORDONNEE.ORIGINE": "INTERCEPT", PREVISION: "FORECAST",
  "MAX.SI.ENS": "MAXIFS", "MIN.SI.ENS": "MINIFS", "MOYENNE.SI.ENS": "AVERAGEIFS", "SOUS.TOTAL": "SUBTOTAL", "SI.CONDITIONS": "IFS", "SI.MULTIPLE": "SWITCH", OUX: "XOR", "SI.NON.DISP": "IFNA", ESTNA: "ISNA", ESTERR: "ISERR",
  "EST.PAIR": "ISEVEN", "EST.IMPAIR": "ISODD", ESTLOGIQUE: "ISLOGICAL", ESTNONTEXTE: "ISNONTEXT", CHOISIR: "CHOOSE", CAR: "CHAR", EPURAGE: "CLEAN", REMPLACER: "REPLACE", JOURSEM: "WEEKDAY", "NO.SEMAINE": "WEEKNUM", "NO.SEMAINE.ISO": "ISOWEEKNUM",
  HEURE: "HOUR", SECONDE: "SECOND", TEMPS: "TIME", DATEVAL: "DATEVALUE", "MOIS.DECALER": "EDATE", "FIN.MOIS": "EOMONTH", JOURS: "DAYS", "NB.JOURS.OUVRES": "NETWORKDAYS", "SERIE.JOUR.OUVRE": "WORKDAY", FILTRE: "FILTER",
  LIGNES: "ROWS", DECALER: "OFFSET", ADRESSE: "ADDRESS", "RANG.EGAL": "RANK.EQ", "RANG.MOYEN": "RANK.AVG", "TRIER.PAR": "SORTBY", COLONNES: "COLUMNS", VPM: "PMT", VC: "FV", VA: "PV", VAN: "NPV",
};
export const FR_NAMES = FR;
const SHEET = "(?:'(?:[^']|'')+'|[A-Za-z_\\u00C0-\\u024F][\\w.\\u00C0-\\u024F]*)!";
const REF = "\\$?[A-Za-z]{1,3}\\$?\\d+";
const TOKENS = [
  ["str", /"(?:[^"]|"")*"/y],
  ["tbl", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*\[(?:[^\[\]]|\[[^\]]*\])*\]/y],
  ["ref", new RegExp(`(?:${SHEET})?${REF}(?::${REF})?(?![\\w(])`, "y")],
  ["col", new RegExp(`(?:${SHEET})?\\$?[A-Za-z]{1,3}:\\$?[A-Za-z]{1,3}(?![\\w(])`, "y")],
  ["num", /(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/y],
  ["fn", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*(?=\s*\()/y],
  ["id", /[A-Za-z_\u00C0-\u024F][\w.\u00C0-\u024F]*/y],
  ["op", /<=|>=|<>|[=<>+\-*/^&%(),;]/y],
];
export function tokenize(f) {
  const out = []; let i = 0;
  while (i < f.length) {
    if (/\s/.test(f[i])) { i++; continue; }
    let hit = null;
    for (const [type, re] of TOKENS) { re.lastIndex = i; const m = re.exec(f); if (m) { hit = { type, text: m[0], pos: i }; break; } }
    if (!hit) throw new Error("jeton");
    out.push(hit); i += hit.text.length;
  }
  return out;
}

// ---------- références ----------
const REFRE = new RegExp(`^(?:(${SHEET.slice(0, -1)})!)?(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+)(?::(\\$?)([A-Za-z]{1,3})(\\$?)(\\d+))?$`);
const unq = (s) => (s && s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : s);
const quoteSheet = (n) => (/^[A-Za-z_][\w.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);
export function parseRef(text) {
  const m = REFRE.exec(text); if (!m) return null;
  const a = { sheet: unq(m[1]), ac: !!m[2], c: colIndex(m[3]), ar: !!m[4], r: +m[5] - 1 };
  if (m[9]) a.to = { ac: !!m[6], c: colIndex(m[7]), ar: !!m[8], r: +m[9] - 1 };
  return a;
}
const refText = (a) => {
  const one = (p) => `${p.ac ? "$" : ""}${colName(p.c)}${p.ar ? "$" : ""}${p.r + 1}`;
  return (a.sheet != null ? quoteSheet(a.sheet) + "!" : "") + one(a) + (a.to ? ":" + one(a.to) : "");
};

// Réécrit les références d'une formule : fn(ref) renvoie la ref modifiée ou null (→ #REF!).
export function rewriteRefs(formula, fn) {
  let toks; try { toks = tokenize(formula.slice(1)); } catch { return formula; }
  let out = "=", last = 0; const src = formula.slice(1);
  for (const t of toks) {
    out += src.slice(last, t.pos); last = t.pos + t.text.length;
    if (t.type === "ref") { const r = parseRef(t.text); const n = r && fn(r); out += !r ? t.text : n ? refText(n) : "#REF!"; } else out += t.text;
  }
  return out + src.slice(last);
}
export const shiftFormula = (f, dr, dc) => rewriteRefs(f, (a) => {
  const mv = (p) => ({ ...p, r: p.ar ? p.r : p.r + dr, c: p.ac ? p.c : p.c + dc });
  const n = mv(a); if (a.to) n.to = mv(a.to);
  return n.r < 0 || n.c < 0 || (n.to && (n.to.r < 0 || n.to.c < 0)) ? null : n;
});
// Insertion (n > 0) ou suppression (n < 0) de lignes/colonnes à partir de `at` pour les références de la feuille `name` (formule écrite dans la feuille `own`).
export function adjustFormula(f, axis, at, n, own, name) {
  return rewriteRefs(f, (a) => {
    if ((a.sheet ?? own) !== name) return a;
    const k = axis === "r" ? "r" : "c";
    const mapOne = (p) => {
      if (n > 0) return p[k] >= at ? { ...p, [k]: p[k] + n } : p;
      if (p[k] >= at - n) return { ...p, [k]: p[k] + n };
      if (p[k] >= at) return null;
      return p;
    };
    if (!a.to) return mapOne(a);
    const lo = a[k], hi = a.to[k];
    if (n < 0 && lo >= at && hi < at - n) return null;
    const nlo = n > 0 ? (lo >= at ? lo + n : lo) : lo >= at - n ? lo + n : lo >= at ? at : lo;
    const nhi = n > 0 ? (hi >= at ? hi + n : hi) : hi >= at - n ? hi + n : hi >= at ? at - 1 : hi;
    return { ...a, [k]: nlo, to: { ...a.to, [k]: nhi } };
  });
}
export function renameSheetInFormula(f, from, to) { return rewriteRefs(f, (a) => (a.sheet === from ? { ...a, sheet: to } : a)); }

// ---------- analyse ----------
const PREC = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };
function parse(src) {
  const toks = tokenize(src); let p = 0;
  const peek = () => toks[p], eat = () => toks[p++];
  const isOp = (t, o) => t && t.type === "op" && t.text === o;
  function primary() {
    const t = eat(); if (!t) throw new Error("fin");
    if (t.type === "num") return { t: "num", v: parseFloat(t.text) };
    if (t.type === "str") return { t: "str", v: t.text.slice(1, -1).replace(/""/g, '"') };
    if (t.type === "ref") return { t: "ref", ref: parseRef(t.text) };
    if (t.type === "tbl") { const i = t.text.indexOf("["); return { t: "tbl", name: t.text.slice(0, i), spec: t.text.slice(i + 1, -1) }; }
    if (t.type === "col") { const [a, b] = t.text.split(":"); const sh = a.includes("!") ? a.slice(0, a.lastIndexOf("!")) : undefined; const A = a.slice(a.lastIndexOf("!") + 1).replace(/\$/g, ""); return { t: "colr", sheet: unq(sh), c1: colIndex(A), c2: colIndex(b.replace(/\$/g, "")) }; }
    if (t.type === "id") { const u = t.text.toUpperCase(); const n = FR[u] || u; if (n === "TRUE") return { t: "bool", v: true }; if (n === "FALSE") return { t: "bool", v: false }; return { t: "name", v: t.text }; }
    if (t.type === "fn") {
      eat(); const args = [];
      if (isOp(peek(), ")")) { eat(); } else {
        for (;;) { args.push(isOp(peek(), ",") || isOp(peek(), ";") ? { t: "empty" } : expr(0)); const s = eat(); if (isOp(s, ")")) break; if (!(isOp(s, ",") || isOp(s, ";"))) throw new Error("sep"); }
      }
      const u = t.text.toUpperCase(); return { t: "fn", name: FR[u] || u, args };
    }
    if (isOp(t, "(")) { const e = expr(0); if (!isOp(eat(), ")")) throw new Error(")"); return e; }
    throw new Error("jeton");
  }
  function unary() {
    const t = peek();
    if (isOp(t, "-")) { eat(); return { t: "un", op: "-", a: unary() }; }
    if (isOp(t, "+")) { eat(); return unary(); }
    let e = primary();
    while (isOp(peek(), "%")) { eat(); e = { t: "pct", a: e }; }
    return e;
  }
  function expr(min) {
    let l = unary();
    for (;;) {
      const t = peek(); if (!t || t.type !== "op" || !PREC[t.text]) break;
      const pr = PREC[t.text]; if (pr <= min) break;
      eat(); const r = expr(pr); l = { t: "bin", op: t.text, a: l, b: r };
    }
    return l;
  }
  const e = expr(0); if (p < toks.length) throw new Error("reste"); return e;
}

// ---------- conversions ----------
const parseNumberText = (s) => {
  const t = s.trim(); if (t === "") return null;
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(t)) return parseFloat(t);
  if (/^[+-]?\d+,\d+$/.test(t)) return parseFloat(t.replace(",", "."));
  if (/^[+-]?\d{1,3}([ \u00a0]\d{3})+([.,]\d+)?$/.test(t)) return parseFloat(t.replace(/[ \u00a0]/g, "").replace(",", "."));
  if (/^[+-]?(\d+\.?\d*|\d*,\d+)\s*%$/.test(t)) return parseFloat(t.replace(",", ".")) / 100;
  return null;
};
export function parseDateText(s) {
  let m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (m) return toSerial(new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)));
  m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s);
  if (m && +m[2] <= 12 && +m[1] <= 31) return toSerial(new Date(+m[3], +m[2] - 1, +m[1]));
  return null;
}
export function parseLiteral(raw) {
  if (raw == null) return null;
  const s = String(raw);
  if (s === "") return null;
  if (s[0] === "'") return s.slice(1);
  const n = parseNumberText(s); if (n != null) return n;
  const up = s.trim().toUpperCase();
  if (up === "TRUE" || up === "VRAI") return true;
  if (up === "FALSE" || up === "FAUX") return false;
  const d = parseDateText(s.trim()); if (d != null) return d;
  return s;
}
const num = (v) => {
  if (isErr(v)) return v;
  if (v == null || v === "") return 0;
  if (typeof v === "number") return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  const n = parseNumberText(String(v)); return n == null ? E.val : n;
};
const str = (v) => (v == null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : isErr(v) ? v.code : typeof v === "number" ? String(+v.toPrecision(15)) : String(v));
const truthy = (v) => (isErr(v) ? v : typeof v === "string" ? (v.toUpperCase() === "TRUE" ? true : v.toUpperCase() === "FALSE" ? false : E.val) : !!num(v));
const cmp = (a, b) => {
  const ra = (x) => (x == null ? 0 : typeof x === "boolean" ? 2 : typeof x === "string" ? 1 : 0); // nombres < texte < booléens
  const a2 = a == null ? (typeof b === "string" ? "" : 0) : a, b2 = b == null ? (typeof a === "string" ? "" : 0) : b;
  if (ra(a2) !== ra(b2)) return ra(a2) - ra(b2);
  if (typeof a2 === "string") return a2.localeCompare(b2, undefined, { sensitivity: "base" });
  return a2 === b2 ? 0 : a2 < b2 ? -1 : 1;
};

// Critère de SUMIF / COUNTIF : « >5 », « <>x », « =a », « ab* ».
function criterion(c) {
  if (typeof c === "number" || typeof c === "boolean") return (v) => v === c;
  const s = str(c); const m = /^(<=|>=|<>|=|<|>)?(.*)$/s.exec(s); const op = m[1] || "="; const rest = m[2];
  const n = parseNumberText(rest);
  const wild = rest.includes("*") || rest.includes("?");
  const re = wild ? new RegExp("^" + rest.replace(/[.+^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\?/g, ".") + "$", "i") : null;
  return (v) => {
    if (n != null && typeof v === "number") { const d = v - n; return op === "=" ? d === 0 : op === "<>" ? d !== 0 : op === "<" ? d < 0 : op === ">" ? d > 0 : op === "<=" ? d <= 0 : d >= 0; }
    if (n != null && op !== "=" && op !== "<>") return false;
    const sv = v == null ? "" : str(v);
    if (re) return op === "<>" ? !re.test(sv) : re.test(sv);
    const eq = sv.toLowerCase() === rest.toLowerCase();
    return op === "=" ? eq : op === "<>" ? !eq : op === "<" ? sv.localeCompare(rest) < 0 : op === ">" ? sv.localeCompare(rest) > 0 : op === "<=" ? sv.localeCompare(rest) <= 0 : sv.localeCompare(rest) >= 0;
  };
}

// ---------- fonctions ----------
const flatVals = (args) => args.flatMap((a) => (a instanceof Rng ? a.flat() : [a]));
// nombres d'une liste d'arguments : dans une plage on ignore texte/vides, en argument direct on convertit
function numbers(args) {
  const out = [];
  for (const a of args) {
    if (a instanceof Rng) { for (const v of a.flat()) { if (isErr(v)) return v; if (typeof v === "number") out.push(v); } } else { const n = num(a); if (isErr(n)) return n; out.push(n); }
  }
  return out;
}
const withNums = (f) => (args) => { const n = numbers(args); return isErr(n) ? n : f(n); };
const round = (x, d, mode) => { const p = 10 ** d; const v = x * p; const r = mode === "up" ? Math.sign(v) * Math.ceil(Math.abs(v) - 1e-12) : mode === "down" ? Math.sign(v) * Math.floor(Math.abs(v) + 1e-12) : Math.sign(v) * Math.round(Math.abs(v) + 1e-12); return r / p; };
const isMulti = (x) => x instanceof Rng && !x.single && x.h * x.w > 1;
// Une fonction à arguments scalaires appliquée à une plage donne une matrice (terme à terme), comme Excel 365.
const broadcast = (g) => (args, ctx) => {
  if (!args.some(isMulti)) return g(args, ctx);
  const h = Math.max(...args.map((x) => (x instanceof Rng ? x.h : 1))), w = Math.max(...args.map((x) => (x instanceof Rng ? x.w : 1)));
  const at = (x, r, c) => (x instanceof Rng ? x.rows[x.h === 1 ? 0 : r]?.[x.w === 1 ? 0 : c] : x);
  return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => g(args.map((x) => at(x, r, c)), ctx))));
};
const scalar = (f) => broadcast((args) => { for (const a of args) if (isErr(a)) return a; return f(...args.map((a) => (a instanceof Rng ? a.rows[0]?.[0] : a))); });
const math1 = (f) => scalar((x) => { const n = num(x); if (isErr(n)) return n; const r = f(n); return Number.isFinite(r) ? r : E.num; });
const dateParts = (v) => { const n = num(v); return isErr(n) ? n : fromSerial(n); };

export function formatNumberPattern(v, fmt, locale = "fr") {
  const pct = /%/.test(fmt), dec = (/\.(0+)/.exec(fmt) || ["", ""])[1].length, grp = /,/.test(fmt.replace(/"[^"]*"/g, ""));
  const n = pct ? v * 100 : v;
  return n.toLocaleString(locale, { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: grp }) + (pct ? " %" : "");
}
let TEXT_LOCALE = "fr";
export const setTextLocale = (l) => { TEXT_LOCALE = l || "fr"; };
// Formats date / heure de TEXT() : yyyy yy mmmm mmm mm m dddd ddd dd d hh h ss s AM/PM, littéraux "…" et \x.
function dateText(n, fmt, locale) {
  const d = fromSerial(n), p2 = (x) => String(x).padStart(2, "0"), ampm = /AM\/PM|A\/P/i.test(fmt);
  const toks = []; const re = /"([^"]*)"|\\(.)|(yyyy|yy|mmmm|mmm|mm|m|dddd|ddd|dd|d|hh|h|ss|s|AM\/PM|A\/P)|(.)/gi; let m;
  while ((m = re.exec(fmt))) toks.push(m[1] !== undefined ? { lit: m[1] } : m[2] !== undefined ? { lit: m[2] } : m[3] ? { t: m[3] } : { lit: m[4] });
  const isTime = (k, dir) => { for (let q = k + dir; q >= 0 && q < toks.length; q += dir) { const t = toks[q].t?.toLowerCase(); if (t) return dir < 0 ? /^h/.test(t) : /^s/.test(t); } return false; };
  const h12 = (h) => h % 12 || 12;
  return toks.map((k, i) => {
    if (k.lit !== undefined) return k.lit;
    switch (k.t.toLowerCase()) {
      case "yyyy": return String(d.getFullYear()); case "yy": return p2(d.getFullYear() % 100);
      case "mmmm": return d.toLocaleString(locale, { month: "long" }); case "mmm": return d.toLocaleString(locale, { month: "short" }).replace(/\.$/, "");
      case "mm": return isTime(i, -1) || isTime(i, 1) ? p2(d.getMinutes()) : p2(d.getMonth() + 1);
      case "m": return String(isTime(i, -1) || isTime(i, 1) ? d.getMinutes() : d.getMonth() + 1);
      case "dddd": return d.toLocaleString(locale, { weekday: "long" }); case "ddd": return d.toLocaleString(locale, { weekday: "short" }).replace(/\.$/, "");
      case "dd": return p2(d.getDate()); case "d": return String(d.getDate());
      case "hh": return p2(ampm ? h12(d.getHours()) : d.getHours()); case "h": return String(ampm ? h12(d.getHours()) : d.getHours());
      case "ss": return p2(d.getSeconds()); case "s": return String(d.getSeconds());
      default: return d.getHours() < 12 ? "AM" : "PM";
    }
  }).join("");
}
function textFmt(v, fmt, locale) {
  const n = num(v);
  if (/[dmyhs]/i.test(fmt.replace(/"[^"]*"/g, "")) && !isErr(n)) return dateText(n, fmt, locale);
  return isErr(n) ? str(v) : formatNumberPattern(n, fmt, locale);
}

const FN = {
  SUM: withNums((n) => n.reduce((a, b) => a + b, 0)),
  AVERAGE: withNums((n) => (n.length ? n.reduce((a, b) => a + b, 0) / n.length : E.div)),
  MIN: withNums((n) => (n.length ? Math.min(...n) : 0)), MAX: withNums((n) => (n.length ? Math.max(...n) : 0)),
  COUNT: (a) => flatVals(a).filter((v) => typeof v === "number").length,
  COUNTA: (a) => flatVals(a).filter((v) => v != null && v !== "").length,
  COUNTBLANK: (a) => flatVals(a).filter((v) => v == null || v === "").length,
  PRODUCT: withNums((n) => n.reduce((a, b) => a * b, 1)),
  MEDIAN: withNums((n) => { if (!n.length) return E.num; const s = [...n].sort((a, b) => a - b); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; }),
  VAR: withNums((n) => { if (n.length < 2) return E.div; const m = n.reduce((a, b) => a + b, 0) / n.length; return n.reduce((a, b) => a + (b - m) ** 2, 0) / (n.length - 1); }),
  STDEV: withNums((n) => { if (n.length < 2) return E.div; const m = n.reduce((a, b) => a + b, 0) / n.length; return Math.sqrt(n.reduce((a, b) => a + (b - m) ** 2, 0) / (n.length - 1)); }),
  LARGE: (a) => { const n = numbers([a[0]]); const k = num(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const s = [...n].sort((x, y) => y - x); return s[k - 1] ?? E.num; },
  SMALL: (a) => { const n = numbers([a[0]]); const k = num(a[1]); if (isErr(n)) return n; if (isErr(k)) return k; const s = [...n].sort((x, y) => x - y); return s[k - 1] ?? E.num; },
  ABS: math1(Math.abs), INT: math1(Math.floor), SQRT: math1(Math.sqrt), EXP: math1(Math.exp), LN: math1(Math.log), LOG10: math1(Math.log10), SIN: math1(Math.sin), COS: math1(Math.cos), TAN: math1(Math.tan), SIGN: math1(Math.sign),
  LOG: scalar((x, b) => { const n = num(x), k = b === undefined ? 10 : num(b); if (isErr(n)) return n; if (isErr(k)) return k; const r = Math.log(n) / Math.log(k); return Number.isFinite(r) ? r : E.num; }),
  PI: () => Math.PI,
  POWER: scalar((x, y) => { const a = num(x), b = num(y); if (isErr(a)) return a; if (isErr(b)) return b; const r = a ** b; return Number.isFinite(r) ? r : E.num; }),
  MOD: scalar((x, y) => { const a = num(x), b = num(y); if (isErr(a)) return a; if (isErr(b)) return b; return b === 0 ? E.div : a - b * Math.floor(a / b); }),
  ROUND: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b); }),
  ROUNDUP: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "up"); }),
  ROUNDDOWN: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "down"); }),
  FLOOR: scalar((x, s) => { const a = num(x), b = num(s ?? 1); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : Math.floor(a / b) * b; }),
  CEILING: scalar((x, s) => { const a = num(x), b = num(s ?? 1); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : Math.ceil(a / b) * b; }),
  RAND: () => Math.random(),
  RANDBETWEEN: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : a + Math.floor(Math.random() * (b - a + 1)); }),
  NOT: scalar((x) => { const t = truthy(x); return isErr(t) ? t : !t; }),
  AND: (a) => { for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (!t) return false; } return true; },
  OR: (a) => { for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (t) return true; } return false; },
  LEN: scalar((x) => str(x).length), UPPER: scalar((x) => str(x).toUpperCase()), LOWER: scalar((x) => str(x).toLowerCase()), TRIM: scalar((x) => str(x).trim().replace(/\s+/g, " ")),
  PROPER: scalar((x) => str(x).toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a, b) => a + b.toUpperCase())),
  LEFT: scalar((x, n) => str(x).slice(0, n === undefined ? 1 : num(n))), RIGHT: scalar((x, n) => { const k = n === undefined ? 1 : num(n); return k === 0 ? "" : str(x).slice(-k); }),
  MID: scalar((x, s, n) => { const a = num(s), b = num(n); return isErr(a) ? a : isErr(b) ? b : str(x).substr(a - 1, b); }),
  CONCAT: (a) => flatVals(a).map(str).join(""), CONCATENATE: (a) => flatVals(a).map(str).join(""),
  TEXTJOIN: (a) => { const [d, ig, ...rest] = a; let v = flatVals(rest); if (truthy(ig) === true) v = v.filter((x) => x != null && x !== ""); return v.map(str).join(str(d instanceof Rng ? d.rows[0][0] : d)); },
  SUBSTITUTE: scalar((x, a, b, n) => { const s = str(x), f = str(a); if (!f) return s; if (n === undefined) return s.split(f).join(str(b)); let k = 0; return s.replace(new RegExp(f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "g"), (m) => (++k === num(n) ? str(b) : m)); }),
  FIND: scalar((a, x, s) => { const i = str(x).indexOf(str(a), s === undefined ? 0 : num(s) - 1); return i < 0 ? E.val : i + 1; }),
  SEARCH: scalar((a, x, s) => { const i = str(x).toLowerCase().indexOf(str(a).toLowerCase(), s === undefined ? 0 : num(s) - 1); return i < 0 ? E.val : i + 1; }),
  REPT: scalar((x, n) => str(x).repeat(Math.max(0, num(n)))),
  VALUE: scalar((x) => { const n = parseNumberText(str(x)); if (n != null) return n; const d = parseDateText(str(x)); return d ?? E.val; }),
  TEXT: scalar((x, f) => textFmt(x, str(f), TEXT_LOCALE)),
  TODAY: () => Math.floor(toSerial(new Date())), NOW: () => toSerial(new Date()),
  YEAR: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getFullYear(); }), MONTH: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getMonth() + 1; }), DAY: scalar((x) => { const d = dateParts(x); return isErr(d) ? d : d.getDate(); }),
  DATE: scalar((y, m, d) => toSerial(new Date(num(y), num(m) - 1, num(d)))),
  ISNUMBER: scalar((x) => typeof x === "number"), ISTEXT: scalar((x) => typeof x === "string" && x !== ""), ISBLANK: scalar((x) => x == null || x === ""),
  SUMPRODUCT: (a) => { const rs = a.map((x) => (x instanceof Rng ? x.flat() : [x])); const n = rs[0].length; if (rs.some((r) => r.length !== n)) return E.val; let s = 0; for (let i = 0; i < n; i++) { let p = 1; for (const r of rs) p *= typeof r[i] === "number" ? r[i] : 0; s += p; } return s; },
  SUMIF: (a) => { const [rg, c, sr] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); const sv = sr instanceof Rng ? sr.flat() : rg.flat(); return rg.flat().reduce((s, v, i) => (ok(v) && typeof sv[i] === "number" ? s + sv[i] : s), 0); },
  COUNTIF: (a) => { const [rg, c] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); return rg.flat().filter(ok).length; },
  AVERAGEIF: (a) => { const [rg, c, sr] = a; if (!(rg instanceof Rng)) return E.val; const ok = criterion(c instanceof Rng ? c.rows[0][0] : c); const sv = sr instanceof Rng ? sr.flat() : rg.flat(); const sel = rg.flat().map((v, i) => (ok(v) && typeof sv[i] === "number" ? sv[i] : null)).filter((x) => x != null); return sel.length ? sel.reduce((x, y) => x + y, 0) / sel.length : E.div; },
  SUMIFS: (a) => { const sv = a[0]; if (!(sv instanceof Rng)) return E.val; const tests = []; for (let i = 1; i + 1 < a.length; i += 2) tests.push([a[i].flat(), criterion(a[i + 1] instanceof Rng ? a[i + 1].rows[0][0] : a[i + 1])]); return sv.flat().reduce((s, v, i) => (typeof v === "number" && tests.every(([r, ok]) => ok(r[i])) ? s + v : s), 0); },
  COUNTIFS: (a) => { const tests = []; for (let i = 0; i + 1 < a.length; i += 2) tests.push([a[i].flat(), criterion(a[i + 1] instanceof Rng ? a[i + 1].rows[0][0] : a[i + 1])]); return tests[0][0].filter((_, i) => tests.every(([r, ok]) => ok(r[i]))).length; },
  VLOOKUP: (a) => {
    const [k, rg, ci, ap] = a; if (!(rg instanceof Rng)) return E.val; const key = k instanceof Rng ? k.rows[0][0] : k; const col = num(ci); if (isErr(col)) return col; if (col < 1 || col > rg.w) return E.ref;
    const exact = ap !== undefined && truthy(ap instanceof Rng ? ap.rows[0][0] : ap) === false; let hit = -1;
    if (exact) hit = rg.rows.findIndex((r) => cmp(r[0], key) === 0 && r[0] != null); else for (let i = 0; i < rg.h; i++) { if (rg.rows[i][0] != null && cmp(rg.rows[i][0], key) <= 0) hit = i; else if (rg.rows[i][0] != null) break; }
    return hit < 0 ? E.na : rg.rows[hit][col - 1];
  },
  HLOOKUP: (a) => {
    const [k, rg, ri, ap] = a; if (!(rg instanceof Rng)) return E.val; const key = k instanceof Rng ? k.rows[0][0] : k; const row = num(ri); if (isErr(row)) return row; if (row < 1 || row > rg.h) return E.ref;
    const exact = ap !== undefined && truthy(ap instanceof Rng ? ap.rows[0][0] : ap) === false; let hit = -1; const top = rg.rows[0];
    if (exact) hit = top.findIndex((v) => v != null && cmp(v, key) === 0); else for (let i = 0; i < top.length; i++) { if (top[i] != null && cmp(top[i], key) <= 0) hit = i; else if (top[i] != null) break; }
    return hit < 0 ? E.na : rg.rows[row - 1][hit];
  },
  XLOOKUP: (a) => { const [k, lk, rt, nf] = a; const key = k instanceof Rng ? k.rows[0][0] : k; const L = lk.flat(), R = rt.flat(); const i = L.findIndex((v) => v != null && cmp(v, key) === 0); return i < 0 ? (nf !== undefined ? nf : E.na) : R[i]; },
  INDEX: (a) => {
    const [rg, r, c] = a; if (!(rg instanceof Rng)) return isErr(rg) ? rg : rg;
    const rr = r === undefined ? 0 : num(cell0(r)), cc = c === undefined ? 0 : num(cell0(c)); if (isErr(rr)) return rr; if (isErr(cc)) return cc;
    if (rr < 0 || cc < 0) return E.val;
    if (rg.h === 1 && c === undefined) return rr === 0 ? rg : rr > rg.w ? E.ref : rg.rows[0][rr - 1]; // vecteur ligne : INDEX(ligne; n)
    if (rr > rg.h || cc > rg.w) return E.ref;
    if (rr === 0 && cc === 0) return rg;
    if (rr === 0) return new Rng(rg.rows.map((row) => [row[cc - 1]]));
    if (cc === 0) return new Rng([rg.rows[rr - 1]]);
    return rg.rows[rr - 1][cc - 1];
  },
  MATCH: (a) => {
    const [k, rg, t] = a; const key = k instanceof Rng ? k.rows[0][0] : k; if (isErr(key)) return key; if (!(rg instanceof Rng)) return isErr(rg) ? rg : E.na;
    const v = rg.flat(), type = t === undefined ? 1 : num(cell0(t)); if (isErr(type)) return type;
    if (type === 0) { const ok = typeof key === "string" && /[*?]/.test(key) ? criterion(key) : (x) => cmp(x, key) === 0; const i = v.findIndex((x) => x != null && !isErr(x) && ok(x)); return i < 0 ? E.na : i + 1; }
    let hit = -1;
    for (let i = 0; i < v.length; i++) {
      const x = v[i]; if (x == null || isErr(x) || typeof x !== typeof key) continue; const d = cmp(x, key);
      if (type > 0) { if (d <= 0) hit = i; else break; } // croissant : dernière valeur ≤ clé
      else if (d >= 0) { if (hit < 0 || cmp(x, v[hit]) < 0) hit = i; } // décroissant : plus petite valeur ≥ clé (la première à égalité)
    }
    return hit < 0 ? E.na : hit + 1;
  },
  ROW: (a, ctx) => (a[0] instanceof Rng ? a[0].meta?.r + 1 : ctx.r + 1), COLUMN: (a, ctx) => (a[0] instanceof Rng ? a[0].meta?.c + 1 : ctx.c + 1),
  ISERROR: null, IFERROR: null, IF: null, UNIQUE: (a) => { const seen = new Set(), out = []; for (const v of a[0].flat()) { const k = typeof v + String(v); if (!seen.has(k)) { seen.add(k); out.push([v]); } } return new Rng(out); },
  SORT: (a) => {
    const r = a[0]; if (isErr(r)) return r; if (!(r instanceof Rng)) return r;
    const byCol = a[3] !== undefined && truthy(cell0(a[3])) === true, k = a[1] === undefined ? 1 : num(cell0(a[1])), dir = a[2] !== undefined && num(cell0(a[2])) === -1 ? -1 : 1;
    if (isErr(k)) return k; const rows = byCol ? r.rows[0].map((_, c) => r.rows.map((row) => row[c])) : r.rows;
    if (k < 1 || k > (rows[0]?.length || 0)) return E.val;
    const sorted = [...rows].sort((x, y) => cmp(x[k - 1], y[k - 1]) * dir);
    return new Rng(byCol ? sorted[0].map((_, c) => sorted.map((row) => row[c])) : sorted);
  },
  SORTBY: (a) => { const r = a[0]; if (!(r instanceof Rng)) return r; const keys = []; for (let i = 1; i < a.length; i += 2) { if (!(a[i] instanceof Rng) || a[i].h !== r.h) return E.val; keys.push([a[i].flat(), a[i + 1] === undefined || num(cell0(a[i + 1])) !== -1 ? 1 : -1]); }
    return new Rng(r.rows.map((row, i) => ({ row, i })).sort((x, y) => { for (const [v, d] of keys) { const c = cmp(v[x.i], v[y.i]) * d; if (c) return c; } return 0; }).map((o) => o.row)); },
};
{ // fonctions ajoutées (fn_extra.js) : seules les clés absentes sont ajoutées
  const X = buildExtra({ E, Rng, isErr, num, str, truthy, numbers, flatVals, criterion, scalar, toSerial, fromSerial, cmp, FN });
  for (const k of Object.keys(X)) if (!FN[k]) FN[k] = X[k];
  Object.assign(FR, EXTRA_FR);
}
// ---------- fonctions supplémentaires (statistiques, dates, logique, texte, finance, tableaux dynamiques) ----------
class Lam { constructor(params, body, ctx) { this.params = params; this.body = body; this.ctx = ctx; } }
const CALC = new XErr("#CALC!");
const cell0 = (a) => (a instanceof Rng ? a.rows[0]?.[0] : a);
const nums1 = (a) => { const n = numbers([a]); return n; };
const sortedNums = (a) => { const n = nums1(a); return isErr(n) ? n : [...n].sort((x, y) => x - y); };
const mean = (n) => n.reduce((a, b) => a + b, 0) / n.length;
const sumsq = (n, m) => n.reduce((a, b) => a + (b - m) ** 2, 0);
const percentile = (s, k) => { if (!s.length || k < 0 || k > 1) return E.num; const p = k * (s.length - 1), lo = Math.floor(p), hi = Math.ceil(p); return s[lo] + (s[hi] - s[lo]) * (p - lo); };
const pairs = (a, b) => { // couples numériques alignés de deux plages
  if (!(a instanceof Rng) || !(b instanceof Rng)) return E.val; const x = a.flat(), y = b.flat(); if (x.length !== y.length) return E.na;
  const out = []; for (let i = 0; i < x.length; i++) if (typeof x[i] === "number" && typeof y[i] === "number") out.push([x[i], y[i]]); return out;
};
const regress = (ys, xs) => { const p = pairs(ys, xs); if (isErr(p)) return p; if (p.length < 2) return E.div; const my = mean(p.map((q) => q[0])), mx = mean(p.map((q) => q[1]));
  let sxy = 0, sxx = 0, syy = 0; for (const [y, x] of p) { sxy += (x - mx) * (y - my); sxx += (x - mx) ** 2; syy += (y - my) ** 2; } if (sxx === 0) return E.div; return { slope: sxy / sxx, icpt: my - (sxy / sxx) * mx, sxy, sxx, syy }; };
const ifsRows = (a, from) => { const tests = []; for (let i = from; i + 1 < a.length; i += 2) { if (!(a[i] instanceof Rng)) return null; tests.push([a[i].flat(), criterion(cell0(a[i + 1]))]); } return tests; };
const matchRows = (tests, n) => { const idx = []; for (let i = 0; i < n; i++) if (tests.every(([v, ok]) => ok(v[i]))) idx.push(i); return idx; };
const daysIn = (y, m) => new Date(y, m + 1, 0).getDate();
const dayOfYear = (d) => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(d.getFullYear(), 0, 1)) / DAY) + 1;
const isoWeek = (d) => { const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); const dn = t.getUTCDay() || 7; t.setUTCDate(t.getUTCDate() + 4 - dn); return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / DAY + 1) / 7); };
const serialOf = (d) => Math.floor(toSerial(d));
const holidaysOf = (h) => new Set(h === undefined ? [] : flatVals([h]).filter((v) => typeof v === "number").map(Math.floor));
const isWork = (n, hol) => { const w = fromSerial(n).getDay(); return w !== 0 && w !== 6 && !hol.has(n); };
const withDate = (f) => scalar((x, ...r) => { const d = dateParts(x); return isErr(d) ? d : f(d, ...r); });
const fact = (n) => { let r = 1; for (let i = 2; i <= n; i++) r *= i; return r; };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const npv = (rate, vals) => vals.reduce((a, v, i) => a + v / (1 + rate) ** (i + 1), 0);
const lazyIdx = (a) => a; // les arguments sont déjà évalués : IFS / SWITCH / CHOOSE ne renvoient que la branche choisie
const SUBTOTAL_FN = { 1: "AVERAGE", 2: "COUNT", 3: "COUNTA", 4: "MAX", 5: "MIN", 6: "PRODUCT", 7: "STDEV", 8: "STDEVP", 9: "SUM", 10: "VAR", 11: "VARP" };

Object.assign(FN, {
  // maths
  ACOS: math1(Math.acos), ASIN: math1(Math.asin), ATAN: math1(Math.atan), COSH: math1(Math.cosh), SINH: math1(Math.sinh), TANH: math1(Math.tanh),
  ATAN2: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : Math.atan2(b, a); }),
  DEGREES: math1((x) => (x * 180) / Math.PI), RADIANS: math1((x) => (x * Math.PI) / 180),
  TRUNC: scalar((x, d) => { const a = num(x), b = num(d ?? 0); return isErr(a) ? a : isErr(b) ? b : round(a, b, "down"); }),
  EVEN: math1((x) => Math.sign(x) * 2 * Math.ceil(Math.abs(x) / 2)), ODD: math1((x) => (x === 0 ? 1 : Math.sign(x) * (2 * Math.ceil((Math.abs(x) - 1) / 2) + 1))),
  FACT: math1((x) => (x < 0 || x > 170 ? NaN : fact(Math.floor(x)))),
  GCD: withNums((n) => n.reduce((a, b) => gcd(Math.floor(a), Math.floor(b)))), LCM: withNums((n) => n.reduce((a, b) => (a && b ? (Math.floor(a) * Math.floor(b)) / gcd(Math.floor(a), Math.floor(b)) : 0))),
  SUMSQ: withNums((n) => n.reduce((a, b) => a + b * b, 0)),
  QUOTIENT: scalar((x, y) => { const a = num(x), b = num(y); return isErr(a) ? a : isErr(b) ? b : b === 0 ? E.div : Math.trunc(a / b); }),
  MROUND: scalar((x, m) => { const a = num(x), b = num(m); return isErr(a) ? a : isErr(b) ? b : b === 0 ? 0 : a * b < 0 ? E.num : Math.round(a / b) * b; }),
  // statistiques
  "STDEV.S": FN.STDEV, "STDEV.P": withNums((n) => (n.length ? Math.sqrt(sumsq(n, mean(n)) / n.length) : E.div)), STDEVP: withNums((n) => (n.length ? Math.sqrt(sumsq(n, mean(n)) / n.length) : E.div)),
  "VAR.S": FN.VAR, "VAR.P": withNums((n) => (n.length ? sumsq(n, mean(n)) / n.length : E.div)), VARP: withNums((n) => (n.length ? sumsq(n, mean(n)) / n.length : E.div)),
  GEOMEAN: withNums((n) => (n.length && n.every((x) => x > 0) ? Math.exp(mean(n.map(Math.log))) : E.num)),
  MODE: (a) => { const n = numbers(a); if (isErr(n)) return n; const c = new Map(); let best = null, bc = 1; for (const v of n) { const k = (c.get(v) || 0) + 1; c.set(v, k); if (k > bc) { bc = k; best = v; } } return best ?? E.na; },
  PERCENTILE: (a) => { const s = sortedNums(a[0]); const k = num(cell0(a[1])); return isErr(s) ? s : isErr(k) ? k : percentile(s, k); },
  QUARTILE: (a) => { const s = sortedNums(a[0]); const q = num(cell0(a[1])); return isErr(s) ? s : isErr(q) ? q : q < 0 || q > 4 ? E.num : percentile(s, q / 4); },
  RANK: (a) => { const x = num(cell0(a[0])), n = nums1(a[1]); if (isErr(x)) return x; if (isErr(n)) return n; const asc = a[2] !== undefined && num(cell0(a[2])) !== 0; if (!n.includes(x)) return E.na; return 1 + n.filter((v) => (asc ? v < x : v > x)).length; },
  CORREL: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.sxx * r.syy === 0 ? E.div : r.sxy / Math.sqrt(r.sxx * r.syy); },
  SLOPE: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.slope; },
  INTERCEPT: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.icpt; },
  RSQ: (a) => { const r = regress(a[0], a[1]); return isErr(r) ? r : r.sxx * r.syy === 0 ? E.div : r.sxy ** 2 / (r.sxx * r.syy); },
  "RANK.EQ": (a) => FN.RANK(a),
  "RANK.AVG": (a) => { const x = num(cell0(a[0])), n = nums1(a[1]); if (isErr(x)) return x; if (isErr(n)) return n; const asc = a[2] !== undefined && num(cell0(a[2])) !== 0; if (!n.includes(x)) return E.na; const lt = n.filter((v) => (asc ? v < x : v > x)).length, eq = n.filter((v) => v === x).length; return lt + (eq + 1) / 2; },
  ADDRESS: (a) => { const r = num(cell0(a[0])), c = num(cell0(a[1])), t = a[2] === undefined ? 1 : num(cell0(a[2])); if (isErr(r) || isErr(c) || isErr(t)) return E.val; if (r < 1 || c < 1) return E.val; const ar = t === 1 || t === 2, ac = t === 1 || t === 3; const sh = a[4] === undefined ? "" : quoteSheet(str(cell0(a[4]))) + "!"; return sh + (ac ? "$" : "") + colName(c - 1) + (ar ? "$" : "") + r; },
  FORECAST: (a) => { const x = num(cell0(a[0])); const r = regress(a[1], a[2]); return isErr(x) ? x : isErr(r) ? r : r.icpt + r.slope * x; },
  MAXIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? Math.max(...v) : 0; },
  MINIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? Math.min(...v) : 0; },
  AVERAGEIFS: (a) => { const t = ifsRows(a, 1); if (!t || !(a[0] instanceof Rng)) return E.val; const v = matchRows(t, a[0].flat().length).map((i) => a[0].flat()[i]).filter((x) => typeof x === "number"); return v.length ? mean(v) : E.div; },
  SUBTOTAL: (a) => { const c = num(cell0(a[0])); if (isErr(c)) return c; const f = FN[SUBTOTAL_FN[c > 100 ? c - 100 : c]]; return f ? f(a.slice(1)) : E.val; },
  // logique
  IFS: (a) => { for (let i = 0; i + 1 < a.length; i += 2) { const t = truthy(cell0(a[i])); if (isErr(t)) return t; if (t) return cell0(a[i + 1]); } return E.na; },
  SWITCH: (a) => { const k = cell0(a[0]); if (isErr(k)) return k; let i = 1; for (; i + 1 < a.length; i += 2) if (cmp(cell0(a[i]), k) === 0) return cell0(a[i + 1]); return i < a.length ? cell0(a[i]) : E.na; },
  XOR: (a) => { let n = 0; for (const v of flatVals(a)) { if (isErr(v)) return v; if (v == null || v === "") continue; const t = truthy(v); if (isErr(t)) return t; if (t) n++; } return n % 2 === 1; },
  IFNA: (a) => (cell0(a[0]) === E.na || (isErr(cell0(a[0])) && cell0(a[0]).code === "#N/A") ? cell0(a[1]) : cell0(a[0])),
  ISNA: (a) => isErr(cell0(a[0])) && cell0(a[0]).code === "#N/A", ISERR: (a) => isErr(cell0(a[0])) && cell0(a[0]).code !== "#N/A", ISLOGICAL: scalar((x) => typeof x === "boolean"), ISNONTEXT: scalar((x) => typeof x !== "string" || x === ""),
  ISEVEN: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 0; }), ISODD: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.abs(n)) % 2 === 1; }),
  NA: () => E.na,
  CHOOSE: (a) => { const i = num(cell0(a[0])); if (isErr(i)) return i; return i >= 1 && i < a.length ? lazyIdx(a[Math.floor(i)]) : E.val; },
  // texte
  EXACT: scalar((x, y) => str(x) === str(y)), CHAR: scalar((x) => { const n = num(x); return isErr(n) ? n : n < 1 || n > 255 ? E.val : String.fromCharCode(n); }),
  UNICHAR: scalar((x) => { const n = num(x); return isErr(n) ? n : n < 1 ? E.val : String.fromCodePoint(n); }), CODE: scalar((x) => (str(x) ? str(x).charCodeAt(0) : E.val)),
  CLEAN: scalar((x) => str(x).replace(/[\u0000-\u001f]/g, "")), T: scalar((x) => (typeof x === "string" ? x : "")), N: scalar((x) => (typeof x === "number" ? x : typeof x === "boolean" ? +x : 0)),
  REPLACE: scalar((x, s, n, y) => { const a = num(s), b = num(n); if (isErr(a)) return a; if (isErr(b)) return b; const t = str(x); return t.slice(0, a - 1) + str(y) + t.slice(a - 1 + b); }),
  NUMBERVALUE: scalar((x) => { const n = parseNumberText(str(x)); return n == null ? E.val : n; }),
  // dates et heures
  WEEKDAY: withDate((d, t) => { const type = t === undefined ? 1 : num(t); const w = d.getDay(); if (isErr(type)) return type; if (type === 1) return w + 1; if (type === 2) return ((w + 6) % 7) + 1; if (type === 3) return (w + 6) % 7; if (type >= 11 && type <= 17) return ((w - ((type - 10) % 7) + 7) % 7) + 1; return E.num; }),
  WEEKNUM: withDate((d, t) => { const type = t === undefined ? 1 : num(t); if (isErr(type)) return type; if (type === 21) return isoWeek(d); const start = type === 1 ? 0 : type === 2 ? 1 : type >= 11 && type <= 17 ? (type - 10) % 7 : -1; if (start < 0) return E.num; const off = (new Date(d.getFullYear(), 0, 1).getDay() - start + 7) % 7; return Math.floor((dayOfYear(d) - 1 + off) / 7) + 1; }),
  ISOWEEKNUM: withDate((d) => isoWeek(d)),
  HOUR: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.round((n % 1 + 1) % 1 * 86400) / 3600) % 24; }),
  MINUTE: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.floor(Math.round((n % 1 + 1) % 1 * 86400) / 60) % 60; }),
  SECOND: scalar((x) => { const n = num(x); return isErr(n) ? n : Math.round((n % 1 + 1) % 1 * 86400) % 60; }),
  TIME: scalar((h, m, s) => { const a = num(h), b = num(m), c = num(s); return isErr(a) ? a : isErr(b) ? b : isErr(c) ? c : ((a * 3600 + b * 60 + c) / 86400) % 1; }),
  DATEVALUE: scalar((x) => parseDateText(str(x)) ?? E.val),
  EDATE: withDate((d, m) => { const k = num(m); if (isErr(k)) return k; const t = new Date(d.getFullYear(), d.getMonth() + k, 1); t.setDate(Math.min(d.getDate(), daysIn(t.getFullYear(), t.getMonth()))); return serialOf(t); }),
  EOMONTH: withDate((d, m) => { const k = num(m); if (isErr(k)) return k; return serialOf(new Date(d.getFullYear(), d.getMonth() + k + 1, 0)); }),
  DAYS: scalar((e, s) => { const a = num(e), b = num(s); return isErr(a) ? a : isErr(b) ? b : Math.floor(a) - Math.floor(b); }),
  DATEDIF: scalar((x, y, u) => {
    const a = dateParts(x), b = dateParts(y); if (isErr(a)) return a; if (isErr(b)) return b; if (a > b) return E.num;
    let months = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) months--;
    switch (str(u).toUpperCase()) {
      case "Y": return Math.floor(months / 12); case "M": return months; case "D": return Math.floor(toSerial(b)) - Math.floor(toSerial(a));
      case "YM": return months % 12;
      case "MD": { const base = new Date(b.getFullYear(), b.getMonth() - (b.getDate() < a.getDate() ? 1 : 0), a.getDate()); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - base) / DAY); }
      case "YD": { let t = new Date(b.getFullYear(), a.getMonth(), a.getDate()); if (t > b) t = new Date(b.getFullYear() - 1, a.getMonth(), a.getDate()); return Math.round((new Date(b.getFullYear(), b.getMonth(), b.getDate()) - t) / DAY); }
      default: return E.num;
    }
  }),
  NETWORKDAYS: (a) => { const s = Math.floor(num(cell0(a[0]))), e = Math.floor(num(cell0(a[1]))); if (Number.isNaN(s) || Number.isNaN(e)) return E.val; const hol = holidaysOf(a[2]); let n = 0; for (let d = Math.min(s, e); d <= Math.max(s, e); d++) if (isWork(d, hol)) n++; return s <= e ? n : -n; },
  WORKDAY: (a) => { let d = Math.floor(num(cell0(a[0]))), k = num(cell0(a[1])); if (isErr(k) || Number.isNaN(d)) return E.val; const hol = holidaysOf(a[2]), step = k < 0 ? -1 : 1; k = Math.abs(k); while (k > 0) { d += step; if (isWork(d, hol)) k--; } return d; },
  // recherche et tableaux dynamiques
  ROWS: (a) => (a[0] instanceof Rng ? a[0].h : 1), COLUMNS: (a) => (a[0] instanceof Rng ? a[0].w : 1),
  TRANSPOSE: (a) => { const r = a[0] instanceof Rng ? a[0] : new Rng([[a[0]]]); return new Rng(Array.from({ length: r.w }, (_, c) => r.rows.map((row) => row[c]))); },
  SEQUENCE: (a) => { const h = num(cell0(a[0]) ?? 1), w = num(cell0(a[1]) ?? 1), s = num(cell0(a[2]) ?? 1), st = num(cell0(a[3]) ?? 1); for (const x of [h, w, s, st]) if (isErr(x)) return x; if (h < 1 || w < 1 || h * w > 100000) return E.val; return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => s + (r * w + c) * st))); },
  FILTER: (a) => {
    const arr = a[0]; const inc = a[1]; if (!(arr instanceof Rng) || !(inc instanceof Rng)) return E.val;
    const flags = inc.flat().map((v) => { const t = truthy(v); return isErr(t) ? false : t; });
    let rows;
    if (inc.w === 1 && inc.h === arr.h) rows = arr.rows.filter((_, i) => flags[i]);
    else if (inc.h === 1 && inc.w === arr.w) { const keep = flags.map((f, i) => (f ? i : -1)).filter((i) => i >= 0); rows = keep.length ? arr.rows.map((r) => keep.map((i) => r[i])) : []; }
    else return E.val;
    return rows.length && rows[0].length ? new Rng(rows) : a[2] !== undefined ? cell0(a[2]) : CALC;
  },
  // finance
  PMT: (a) => { const [r, n, pv] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], fv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, pv, fv, t]) if (isErr(x)) return x; if (n === 0) return E.num; return r === 0 ? -(pv + fv) / n : -(r * (pv * (1 + r) ** n + fv)) / ((1 + r * t) * ((1 + r) ** n - 1)); },
  FV: (a) => { const [r, n, p] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], pv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, p, pv, t]) if (isErr(x)) return x; return r === 0 ? -(pv + p * n) : -(pv * (1 + r) ** n + (p * (1 + r * t) * ((1 + r) ** n - 1)) / r); },
  PV: (a) => { const [r, n, p] = [num(cell0(a[0])), num(cell0(a[1])), num(cell0(a[2]))], fv = a[3] === undefined ? 0 : num(cell0(a[3])), t = a[4] === undefined ? 0 : num(cell0(a[4])); for (const x of [r, n, p, fv, t]) if (isErr(x)) return x; return r === 0 ? -(fv + p * n) : -(fv + (p * (1 + r * t) * ((1 + r) ** n - 1)) / r) / (1 + r) ** n; },
  NPV: (a) => { const r = num(cell0(a[0])); const v = numbers(a.slice(1)); return isErr(r) ? r : isErr(v) ? v : npv(r, v); },
  IRR: (a) => { const v = nums1(a[0]); if (isErr(v)) return v; if (!v.some((x) => x > 0) || !v.some((x) => x < 0)) return E.num; const f = (r) => v.reduce((s, x, i) => s + x / (1 + r) ** i, 0); let lo = -0.99, hi = 10; if (f(lo) * f(hi) > 0) return E.num; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; } return (lo + hi) / 2; },
});

function binop(op, a, b) {
  if (isErr(a)) return a; if (isErr(b)) return b;
  switch (op) {
    case "&": return str(a) + str(b);
    case "=": return cmp(a, b) === 0; case "<>": return cmp(a, b) !== 0; case "<": return cmp(a, b) < 0; case ">": return cmp(a, b) > 0; case "<=": return cmp(a, b) <= 0; case ">=": return cmp(a, b) >= 0;
    default: {
      const x = num(a), y = num(b); if (isErr(x)) return x; if (isErr(y)) return y;
      if (op === "+") return x + y; if (op === "-") return x - y; if (op === "*") return x * y;
      if (op === "/") return y === 0 ? E.div : x / y;
      const r = x ** y; return Number.isFinite(r) ? r : E.num;
    }
  }
}

for (const k of ["XLOOKUP", "VLOOKUP", "HLOOKUP", "MATCH"]) { // recherche d'une matrice de valeurs : résultat terme à terme
  const f = FN[k];
  FN[k] = (a, ctx) => { const key = a[0]; if (!isMulti(key)) return f(a, ctx); return new Rng(key.rows.map((row) => row.map((v) => f([v, ...a.slice(1)], ctx)))); };
}
export const FUNCTIONS = Object.keys(FN).filter((k) => FN[k] || ["ISERROR", "IFERROR", "IF"].includes(k)).concat(["LET", "LAMBDA", "MAP", "REDUCE", "SCAN", "BYROW", "BYCOL", "MAKEARRAY", "OFFSET", "INDIRECT", "ANCHORARRAY"]).sort();

// ---------- évaluateur ----------
// wb = { sheets: [{name, cells: {A1: {v, s}}}] } ; renvoie { value(si, r, c), range(...) } avec mémo et détection de cycle.
export function makeEvaluator(wb) {
  const memo = new Map(), stack = new Set(), compiled = new Map();
  const byName = (n) => wb.sheets.findIndex((s) => s.name.toLowerCase() === String(n).toLowerCase());
  const cellRaw = (si, r, c) => wb.sheets[si]?.cells[addr(r, c)]?.v;
  function compile(raw) {
    let x = compiled.get(raw);
    if (!x) { try { x = { ast: parse(raw.slice(1).replace(/(?:_xl(?:fn|ws|pm)\.)+/g, "")) }; } catch { x = { err: E.name }; } compiled.set(raw, x); }
    return x;
  }
  const DYN = /(?:FILTER|SEQUENCE|SORT|UNIQUE|TRANSPOSE|MAP|LET|TEXTSPLIT|REDUCE|SCAN|BYROW|BYCOL|MAKEARRAY|TAKE|DROP|VSTACK|HSTACK|CHOOSECOLS|CHOOSEROWS|TOCOL|TOROW|WRAPROWS|WRAPCOLS|EXPAND|RANDARRAY|FREQUENCY|MODE\.MULT|LINEST|LOGEST|TREND|GROWTH|MMULT|MINVERSE|MUNIT|REGEXEXTRACT|SORTBY|XLOOKUP)\s*\(/i;
  const fullMemo = new Map(); let boxes = []; let boxesReady = false, building = false, oldBoxes = null;
  // Évalue une cellule-formule ; le résultat peut être une matrice (déversement).
  function full(si, r, c) {
    const key = si * 1e8 + r * 1e4 + c; if (fullMemo.has(key)) return fullMemo.get(key);
    const raw = cellRaw(si, r, c);
    if (!(typeof raw === "string" && raw[0] === "=" && raw.length > 1)) return undefined;
    if (stack.has(key)) return E.circ;
    stack.add(key);
    let out; try { const x = compile(raw); out = x.err || evalNode(x.ast, { si, r, c }); } catch { out = E.val; }
    stack.delete(key);
    fullMemo.set(key, out);
    if (isMulti(out)) boxes.push({ si, r, c, rng: out });
    return out;
  }
  // Index des zones déversées : toutes les formules « dynamiques » sont évaluées une fois.
  function ensureBoxes() {
    if (boxesReady || building) return; building = true;
    const sig = () => boxes.map(b => `${b.si}:${b.r}:${b.c}:${b.rng.h}x${b.rng.w}`).join("|");
    let prev = null;
    // Plusieurs passes : une zone peut dépendre d'une autre déversée plus loin dans le classeur.
    for (let pass = 0; pass < 5; pass++) {
      const old = boxes; boxes = []; fullMemo.clear(); memo.clear(); oldBoxes = old;
      wb.sheets.forEach((sh, si) => { for (const [k, cell] of Object.entries(sh.cells)) { const v = cell.v; if (typeof v === "string" && v[0] === "=" && DYN.test(v)) { const p = parseAddr(k); if (p) full(si, p.r, p.c); } } });
      const s2 = sig(); if (s2 === prev && pass > 0) break; prev = s2;
    }
    oldBoxes = null; fullMemo.clear(); memo.clear();
    building = false; boxesReady = true;
  }
  const spillAt = (si, r, c) => { ensureBoxes(); for (const b of (building && oldBoxes ? oldBoxes : boxes)) if (b.si === si && r >= b.r && c >= b.c && r < b.r + b.rng.h && c < b.c + b.rng.w && !(r === b.r && c === b.c)) return b.rng.rows[r - b.r][c - b.c]; return undefined; };
  function value(si, r, c) {
    const key = si * 1e8 + r * 1e4 + c; if (memo.has(key)) return memo.get(key);
    const raw = cellRaw(si, r, c);
    let out;
    if (typeof raw === "string" && raw[0] === "=" && raw.length > 1) { const f = full(si, r, c); out = f instanceof Rng ? (f.rows[0]?.[0] ?? null) : f; if (out === undefined || out === null) out = 0; }
    else if (raw === undefined || raw === null || raw === "") { const sp = spillAt(si, r, c); if (building) return sp === undefined ? null : sp; out = sp === undefined ? null : sp; } // pas de mémo pendant l'indexation des zones déversées
    else out = typeof raw === "number" || typeof raw === "boolean" ? raw : parseLiteral(raw);
    memo.set(key, out); return out;
  }
  const hasSpill = (si, r, c) => { const raw = cellRaw(si, r, c); return (raw === undefined || raw === "") && spillAt(si, r, c) !== undefined; };
  // Table Excel : plage de données (ou en-tête) d'une colonne, ou de toute la table.
  function tableRange(name, spec, ctx) {
    const t = (wb.tables || []).find((x) => x.name.toLowerCase() === name.toLowerCase()); if (!t) return E.name;
    const si = byName(t.sheet); if (si < 0) return E.ref;
    const a = parseRef(t.ref); if (!a) return E.ref;
    const top = a.r + (t.header === 0 ? 0 : 1), bottom = (a.to?.r ?? a.r) - (t.totals || 0), left = a.c, cols = t.cols || [];
    const parts = []; const re = /\[([^\]]*)\]|([^,\[\]]+)/g; let m; while ((m = re.exec(spec))) parts.push((m[1] ?? m[2]).trim());
    let rows = [top, bottom], colName_ = null, thisRow = false;
    for (const q of parts) {
      if (!q) continue; const lq = q.toLowerCase();
      if (lq === "#headers") rows = [a.r, a.r]; else if (lq === "#all") rows = [a.r, a.to?.r ?? a.r]; else if (lq === "#data") rows = [top, bottom];
      else if (lq === "#totals") rows = [bottom + 1, a.to?.r ?? a.r]; else if (lq === "#this row" || q[0] === "@") { thisRow = true; if (q.length > 1 && q[0] === "@") colName_ = q.slice(1).replace(/^\[|\]$/g, ""); }
      else colName_ = q;
    }
    if (thisRow) rows = [ctx.r, ctx.r];
    let c1 = left, c2 = a.to?.c ?? left;
    if (colName_ != null) { const k = cols.findIndex((x) => x.toLowerCase() === colName_.toLowerCase()); if (k < 0) return E.ref; c1 = c2 = left + k; }
    if (rows[1] < rows[0]) return new Rng([]);
    return rangeOf(si, rows[0], c1, rows[1], c2);
  }
  const scalarOf = (v) => (v instanceof Rng ? (v.rows[0]?.[0] ?? null) : v);
  function rangeOf(si, r1, c1, r2, c2) {
    const [ra, rb] = r1 <= r2 ? [r1, r2] : [r2, r1], [ca, cb] = c1 <= c2 ? [c1, c2] : [c2, c1];
    if ((rb - ra + 1) * (cb - ca + 1) > 500000) return E.val;
    const rows = []; for (let r = ra; r <= rb; r++) { const row = []; for (let c = ca; c <= cb; c++) row.push(value(si, r, c)); rows.push(row); }
    const g = new Rng(rows); g.meta = { r: ra, c: ca }; return g;
  }
  const usedRows = (si) => { let m = 0; for (const k of Object.keys(wb.sheets[si].cells)) { const p = parseAddr(k); if (p && p.r + 1 > m) m = p.r + 1; } return m || 1; };
  function sheetIdx(name, own) { if (name == null) return own; const i = byName(name); return i; }
  function evalNode(n, ctx) {
    switch (n.t) {
      case "num": case "str": case "bool": return n.v;
      case "empty": return null;
      case "name": {
        const lk = String(n.v).toLowerCase();
        if (ctx.vars && lk in ctx.vars) return ctx.vars[lk];
        const loc = (wb.localNames || []).find(x => x.sheet === ctx.si && x.name.toLowerCase() === lk);
        const tgt = loc ? [loc.name, loc.ref] : wb.names && Object.entries(wb.names).find(([k]) => k.toLowerCase() === lk);
        if (!tgt) return E.name;
        const txt = String(tgt[1]).replace(/^=/, ""), a = parseRef(txt);
        if (a) return evalNode({ t: "ref", ref: a }, ctx);
        const x = compile("=" + txt); return x.err || evalNode(x.ast, { ...ctx, vars: undefined }); // nom défini par une formule (table, spill…)
      }
      case "tbl": return tableRange(n.name, n.spec, ctx);
      case "ref": {
        const a = n.ref, si = sheetIdx(a.sheet, ctx.si); if (si < 0) return E.ref;
        if (a.to) return rangeOf(si, a.r, a.c, a.to.r, a.to.c);
        const g = new Rng([[value(si, a.r, a.c)]]); g.meta = { r: a.r, c: a.c }; g.single = true; return g;
      }
      case "colr": { const si = sheetIdx(n.sheet, ctx.si); if (si < 0) return E.ref; return rangeOf(si, 0, n.c1, Math.max(usedRows(si) - 1, 0), n.c2); }
      case "un": { const A = evalNode(n.a, ctx); if (isMulti(A)) return new Rng(A.rows.map((row) => row.map((x) => { const v = num(x); return isErr(v) ? v : -v; }))); const v = num(scalarOf(A)); return isErr(v) ? v : -v; }
      case "pct": { const v = num(scalarOf(evalNode(n.a, ctx))); return isErr(v) ? v : v / 100; }
      case "bin": {
        const A = evalNode(n.a, ctx), B = evalNode(n.b, ctx);
        const multi = (x) => x instanceof Rng && !x.single && x.h * x.w > 1;
        if (multi(A) || multi(B)) { // opération matricielle terme à terme
          const ra = A instanceof Rng ? A : new Rng([[A]]), rb = B instanceof Rng ? B : new Rng([[B]]);
          const h = Math.max(ra.h, rb.h), w = Math.max(ra.w, rb.w);
          const at = (g, r, c) => g.rows[g.h === 1 ? 0 : r]?.[g.w === 1 ? 0 : c];
          return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => binop(n.op, at(ra, r, c), at(rb, r, c)))));
        }
        return binop(n.op, scalarOf(A), scalarOf(B));
      }
      case "fn": {
        if (n.name === "LET") { // LET(nom1; valeur1; …; calcul)
          const vars = { ...ctx.vars }; const c2 = { ...ctx, vars };
          for (let k = 0; k + 1 < n.args.length; k += 2) { const nm = n.args[k]; if (nm.t !== "name") return E.name; vars[String(nm.v).toLowerCase()] = evalNode(n.args[k + 1], c2); }
          return n.args.length % 2 === 1 ? evalNode(n.args[n.args.length - 1], c2) : E.val;
        }
        if (n.name === "LAMBDA") { const ps = n.args.slice(0, -1).map((x) => String(x.v).toLowerCase()); return new Lam(ps, n.args[n.args.length - 1], ctx); }
        if (n.name === "MAP") {
          const lam = evalNode(n.args[n.args.length - 1], ctx); if (!(lam instanceof Lam)) return E.val;
          const arrs = n.args.slice(0, -1).map((x) => { const v = evalNode(x, ctx); return v instanceof Rng ? v : new Rng([[v]]); });
          const h = Math.max(...arrs.map((x) => x.h)), w = Math.max(...arrs.map((x) => x.w));
          return new Rng(Array.from({ length: h }, (_, r) => Array.from({ length: w }, (_, c) => { const v = evalNode(lam.body, { ...lam.ctx, vars: { ...lam.ctx.vars, ...Object.fromEntries(lam.params.map((p, k) => [p, arrs[k]?.rows[arrs[k].h === 1 ? 0 : r]?.[arrs[k].w === 1 ? 0 : c]])) } }); return scalarOf(v); })));
        }
        if (["REDUCE", "SCAN", "BYROW", "BYCOL", "MAKEARRAY"].includes(n.name)) {
          const lam = evalNode(n.args[n.args.length - 1], ctx); if (!(lam instanceof Lam)) return E.val;
          const call = (...vals) => scalarOf(evalNode(lam.body, { ...lam.ctx, vars: { ...lam.ctx.vars, ...Object.fromEntries(lam.params.map((p, k) => [p, vals[k]])) } }));
          if (n.name === "MAKEARRAY") { const R = num(scalarOf(evalNode(n.args[0], ctx))), C = num(scalarOf(evalNode(n.args[1], ctx))); if (isErr(R) || isErr(C) || R < 1 || C < 1 || R * C > 1e6) return E.val; return new Rng(Array.from({ length: R }, (_, r) => Array.from({ length: C }, (_, c) => call(r + 1, c + 1)))); }
          if (n.name === "REDUCE" || n.name === "SCAN") {
            const hasInit = n.args.length === 3; const src = evalNode(n.args[hasInit ? 1 : 0], ctx); const items = src instanceof Rng ? src.flat() : [src];
            let acc = hasInit ? scalarOf(evalNode(n.args[0], ctx)) : items[0]; const out = []; const start = hasInit ? 0 : 1;
            if (!hasInit) out.push(acc);
            for (let i = start; i < items.length; i++) { acc = call(acc, items[i]); out.push(acc); }
            if (n.name === "REDUCE") return acc;
            return new Rng(src instanceof Rng && src.h > 1 && src.w === 1 ? out.map((x) => [x]) : [out]);
          }
          const src = evalNode(n.args[0], ctx); const m = src instanceof Rng ? src : new Rng([[src]]);
          if (n.name === "BYROW") return new Rng(m.rows.map((row) => [call(new Rng([row]))]));
          return new Rng([Array.from({ length: m.w }, (_, c) => call(new Rng(m.rows.map((row) => [row[c]]))))]);
        }
        if (n.name === "OFFSET") { // OFFSET(réf; lignes; colonnes; [hauteur]; [largeur])
          const b = n.args[0]?.t === "ref" ? n.args[0].ref : null; if (!b) return E.ref; const si = sheetIdx(b.sheet, ctx.si); if (si < 0) return E.ref;
          const v = n.args.slice(1, 5).map((x) => (x && x.t !== "empty" ? num(scalarOf(evalNode(x, ctx))) : undefined)); if (v.some((x) => isErr(x))) return E.val;
          const h = v[2] ?? ((b.to?.r ?? b.r) - b.r + 1), w = v[3] ?? ((b.to?.c ?? b.c) - b.c + 1), r0 = b.r + (v[0] ?? 0), c0 = b.c + (v[1] ?? 0);
          if (r0 < 0 || c0 < 0 || h < 1 || w < 1) return E.ref;
          if (h === 1 && w === 1) { const g = new Rng([[value(si, r0, c0)]]); g.meta = { r: r0, c: c0 }; g.single = true; return g; }
          return rangeOf(si, r0, c0, r0 + h - 1, c0 + w - 1);
        }
        if (n.name === "INDIRECT") { const t = scalarOf(evalNode(n.args[0], ctx)); if (isErr(t)) return t; const a = parseRef(str(t).trim()); if (!a) return E.ref; return evalNode({ t: "ref", ref: a }, ctx); }
        if (n.name === "ANCHORARRAY") { const a = n.args[0]?.t === "ref" ? n.args[0].ref : null; if (!a) return E.ref; const si = sheetIdx(a.sheet, ctx.si); const f = si < 0 ? E.ref : full(si, a.r, a.c); return f === undefined ? E.ref : f; }
        if (n.name === "IF") {
          const cond = evalNode(n.args[0], ctx);
          if (isMulti(cond)) { const A = n.args[1] ? evalNode(n.args[1], ctx) : true, B = n.args[2] ? evalNode(n.args[2], ctx) : false; const at = (x, r, c) => (x instanceof Rng ? x.rows[x.h === 1 ? 0 : r]?.[x.w === 1 ? 0 : c] : x); return new Rng(cond.rows.map((row, r) => row.map((cv, c) => { const t = truthy(cv); return isErr(t) ? t : at(t ? A : B, r, c); }))); }
          const t = truthy(scalarOf(cond)); if (isErr(t)) return t; const br = t ? n.args[1] : n.args[2]; return br ? evalNode(br, ctx) : t;
        }
        if (n.name === "IFERROR") { const v = evalNode(n.args[0], ctx); if (isMulti(v)) { const alt = evalNode(n.args[1], ctx); return new Rng(v.rows.map((row, r) => row.map((x, c) => (isErr(x) ? (alt instanceof Rng ? alt.rows[alt.h === 1 ? 0 : r]?.[alt.w === 1 ? 0 : c] : alt) : x)))); } const sv = scalarOf(v); return isErr(sv) ? evalNode(n.args[1], ctx) : sv; }
        if (n.name === "ISERROR") return isErr(scalarOf(evalNode(n.args[0], ctx)));
        const f = FN[n.name]; if (!f) return E.name;
        const args = n.args.map((a) => { const v = evalNode(a, ctx); return v instanceof Rng && v.single && n.name !== "ROW" && n.name !== "COLUMN" ? scalarOf(v) : v; });
        return f(args, ctx);
      }
      default: return E.val;
    }
  }
  // Évalue une formule « =… » écrite pour la cellule (si, r, c) sans la stocker : mises en forme conditionnelles.
  function evalExpr(si, formula, r, c) {
    const x = compile(formula[0] === "=" ? formula : "=" + formula); if (x.err) return x.err;
    try { return scalarOf(evalNode(x.ast, { si, r, c })); } catch { return E.val; }
  }
  return { value, rangeOf, sheetIdx: byName, evalExpr, hasSpill };
}

// ---------- formats d'affichage ----------
export const NUMBER_FORMATS = [
  ["g", "Standard"], ["n0", "Nombre 0"], ["n2", "Nombre 0,00"], ["th", "Séparateur 1 234,56"], ["p0", "Pourcentage 0 %"], ["p2", "Pourcentage 0,00 %"],
  ["eur", "Euro (€)"], ["usd", "Dollar ($)"], ["d", "Date jj/mm/aaaa"], ["dt", "Date et heure"], ["sci", "Scientifique"], ["txt", "Texte"],
];
export function display(v, style, locale = "fr") {
  if (isErr(v)) return v.code;
  if (v == null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  const nf = style?.nf || "g";
  if (typeof v === "string") return v;
  switch (nf) {
    case "n0": return formatNumberPattern(v, "0", locale);
    case "n2": return formatNumberPattern(v, "0.00", locale);
    case "th": return formatNumberPattern(v, "#,##0.00", locale);
    case "p0": return formatNumberPattern(v, "0%", locale);
    case "p2": return formatNumberPattern(v, "0.00%", locale);
    case "eur": return v.toLocaleString(locale, { style: "currency", currency: "EUR" });
    case "usd": return v.toLocaleString(locale, { style: "currency", currency: "USD" });
    case "d": return fromSerial(v).toLocaleDateString(locale);
    case "dt": return fromSerial(v).toLocaleString(locale);
    case "sci": return v.toExponential(2);
    case "txt": return String(v);
    default: return Number.isInteger(v) ? String(v) : String(+v.toPrecision(12)).replace(".", String(locale).startsWith("fr") ? "," : ".");
  }
}

// ---------- tri, CSV ----------
export function parseCsv(text) {
  const s = text.replace(/^\uFEFF/, "");
  const first = s.split(/\r?\n/, 1)[0] || "";
  const cnt = (ch) => (first.match(new RegExp(ch === "\t" ? "\t" : "\\" + ch, "g")) || []).length;
  const delim = ["\t", ";", ","].sort((a, b) => cnt(b) - cnt(a))[0];
  const rows = []; let row = [], cur = "", q = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"' && cur === "") q = true;
    else if (ch === delim) { row.push(cur); cur = ""; }
    else if (ch === "\n" || ch === "\r") { if (ch === "\r" && s[i + 1] === "\n") i++; row.push(cur); rows.push(row); row = []; cur = ""; }
    else cur += ch;
  }
  if (cur !== "" || row.length) { row.push(cur); rows.push(row); }
  return rows;
}
export function toCsv(rows, delim = ";") {
  return rows.map((r) => r.map((v) => { const s = v == null ? "" : String(v); return /["\n\r]/.test(s) || s.includes(delim) ? `"${s.replace(/"/g, '""')}"` : s; }).join(delim)).join("\r\n");
}

export const emptySheet = (name) => ({ name, cells: {}, colW: {}, freeze: 0, charts: [] });
export const emptyWorkbook = () => ({ version: 1, active: 0, sheets: [emptySheet("Feuille 1")] });
// Dimensions utiles (dernière ligne/colonne non vide).
export function usedBounds(sheet) {
  let R = 0, C = 0;
  for (const [k, cell] of Object.entries(sheet.cells)) { if (cell.v === "" || cell.v == null) continue; const p = parseAddr(k); if (p) { R = Math.max(R, p.r + 1); C = Math.max(C, p.c + 1); } }
  return { rows: R, cols: C };
}
// Zone contiguë autour d'une cellule (comme Ctrl+*).
export function currentRegion(sheet, r, c) {
  const has = (rr, cc) => rr >= 0 && cc >= 0 && !!sheet.cells[addr(rr, cc)]?.v;
  let r1 = r, r2 = r, c1 = c, c2 = c, ch = true;
  while (ch) {
    ch = false;
    for (let cc = c1; cc <= c2; cc++) { if (has(r1 - 1, cc) || has(r1 - 1, cc - 1) || has(r1 - 1, cc + 1)) { r1--; ch = true; break; } }
    for (let cc = c1; cc <= c2; cc++) { if (has(r2 + 1, cc) || has(r2 + 1, cc - 1) || has(r2 + 1, cc + 1)) { r2++; ch = true; break; } }
    for (let rr = r1; rr <= r2; rr++) { if (has(rr, c1 - 1) || has(r1, c1 - 1)) { c1--; ch = true; break; } }
    for (let rr = r1; rr <= r2; rr++) { if (has(rr, c2 + 1)) { c2++; ch = true; break; } }
    if (r2 - r1 > 5000 || c2 - c1 > 200) break;
  }
  return { r1, c1, r2, c2 };
}

// Formule au format Excel (noms de fonctions anglais, séparateur « , ») pour l'export.
export function toExcelFormula(f) {
  let toks; try { toks = tokenize(f.slice(1)); } catch { return f.slice(1); }
  let out = "", last = 0; const src = f.slice(1);
  for (const t of toks) {
    out += src.slice(last, t.pos); last = t.pos + t.text.length;
    if (t.type === "fn") { const u = t.text.toUpperCase(); out += FR[u] || u; } else if (t.type === "op" && t.text === ";") out += ","; else out += t.text;
  }
  return out + src.slice(last);
}

```

<!-- FILE: frontend/src/sheet/files.js sha256=cd13fb9d9f1218036abd20060c90c059345d2d7d6dba4096c2ff3dc61bfee5db -->
```javascript
// Import / export de classeurs : XLSX (Excel), ODS (LibreOffice), CSV/TSV, JSON. fflate (déjà livré) pour le zip.
import { unzipSync as rawUnzip, zipSync, strToU8, strFromU8 } from "fflate";
import { addr, colName, colIndex, parseAddr, makeEvaluator, parseCsv, toCsv, toExcelFormula, shiftFormula, emptySheet, isErr, parseDateText, toSerial, usedBounds } from "./engine.js";

import { LIMITS } from "./memory.js";
import { parseXls } from "./xls.js";

// Décompression bornée : une archive piégée (quelques Ko qui s'étendent en Go) ferait planter la fenêtre.
function unzipSync(bytes) {
  let total = 0;
  return rawUnzip(bytes, { filter: (f) => { total += f.originalSize; if (total > LIMITS.unzipBytes) throw new Error("fichier trop volumineux une fois décompressé"); return true; } });
}
const LIMIT_ROWS = 20000, LIMIT_COLS = 200;
const xml = (s) => new DOMParser().parseFromString(s, "application/xml");
const kids = (n, name) => [...n.getElementsByTagNameNS("*", name)];
const esc = (s) => String(s).replace(/[<>&"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" }[c]));
const text = (b) => strFromU8(b);

// ---------- formats ----------
const BUILTIN_NF = { 1: "n0", 2: "n2", 3: "th", 4: "th", 9: "p0", 10: "p2", 14: "d", 15: "d", 16: "d", 17: "d", 22: "dt", 37: "th", 38: "th", 39: "th", 40: "th", 11: "sci", 12: "g", 49: "txt" };
function nfFromCode(code) {
  const c = code.replace(/"[^"]*"|\[[^\]]*\]|\\./g, "");
  if (/[dy]/i.test(c) && !/0/.test(c.replace(/[hms:\s]/gi, "")) ) return /h|s/i.test(c) && /d|y/i.test(c) ? "dt" : "d";
  if (/%/.test(c)) return /0\.0/.test(c) ? "p2" : "p0";
  if (/€/.test(code)) return "eur";
  if (/\$/.test(code)) return "usd";
  if (/E[+-]/i.test(c)) return "sci";
  if (/#,##0\.0|#\s##0,0/.test(c)) return "th";
  if (/0\.0/.test(c)) return "n2";
  if (/^0$/.test(c)) return "n0";
  return "g";
}
const NF_CODE = { g: null, n0: "0", n2: "0.00", th: "#,##0.00", p0: "0%", p2: "0.00%", eur: '#,##0.00 "€"', usd: '"$"#,##0.00', d: "dd/mm/yyyy", dt: "dd/mm/yyyy hh:mm", sci: "0.00E+00", txt: "@" };

// ---------- XLSX : import ----------
// ---- couleurs : rgb, thème (+ teinte), indexées ----
const THEME_ORDER = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"];
const INDEXED = { 8: "#000000", 9: "#FFFFFF", 10: "#FF0000", 11: "#00FF00", 12: "#0000FF", 13: "#FFFF00", 14: "#FF00FF", 15: "#00FFFF", 22: "#C0C0C0", 23: "#808080", 64: "#000000", 65: "#FFFFFF" };
function themeColors(files) {
  const f = files["xl/theme/theme1.xml"]; if (!f) return [];
  const sc = kids(xml(text(f)), "clrScheme")[0]; if (!sc) return [];
  return THEME_ORDER.map((n) => { const e = [...sc.children].find((x) => x.localName === n)?.firstElementChild; return e ? "#" + (e.getAttribute("val") !== "window" && e.getAttribute("val") !== "windowText" ? e.getAttribute("val") : e.getAttribute("lastClr")) : null; });
}
function tint(hex, t) {
  const n = parseInt(hex.slice(1), 16); let r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, s = 0, l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
  l = t < 0 ? l * (1 + t) : l * (1 - t) + t;
  const q = (p, q2, k) => { if (k < 0) k += 1; if (k > 1) k -= 1; return k < 1 / 6 ? p + (q2 - p) * 6 * k : k < 1 / 2 ? q2 : k < 2 / 3 ? p + (q2 - p) * (2 / 3 - k) * 6 : p; };
  if (s === 0) r = g = b = l; else { const q2 = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q2; r = q(p, q2, h + 1 / 3); g = q(p, q2, h); b = q(p, q2, h - 1 / 3); }
  return "#" + [r, g, b].map((x) => Math.round(x * 255).toString(16).padStart(2, "0")).join("");
}
const colorOf = (el, theme) => {
  if (!el) return null;
  const rgb = el.getAttribute("rgb"), th = el.getAttribute("theme"), ix = el.getAttribute("indexed"), tn = parseFloat(el.getAttribute("tint") || "0");
  let c = rgb ? "#" + rgb.slice(-6) : th != null ? theme[+th] : ix != null ? INDEXED[+ix] : null;
  if (c && tn) c = tint(c, tn);
  return c || null;
};
const BORDER_OK = new Set(["thin", "medium", "thick", "double", "hair", "dashed", "dotted", "mediumDashed"]);

function xlsxStyles(files) {
  const f = files["xl/styles.xml"]; if (!f) return { xfs: [], dxfs: [] };
  const d = xml(text(f)), theme = themeColors(files);
  const custom = {}; for (const n of kids(d, "numFmt")) custom[n.getAttribute("numFmtId")] = n.getAttribute("formatCode") || "";
  const direct = (n, name) => [...n.children].filter((x) => x.localName === name);
  const fonts = kids(kids(d, "fonts")[0] || d, "font").map((n) => ({ b: kids(n, "b").length > 0, i: kids(n, "i").length > 0, fg: colorOf(kids(n, "color")[0], theme), sz: parseFloat(kids(n, "sz")[0]?.getAttribute("val")) }));
  const fills = kids(kids(d, "fills")[0] || d, "fill").map((n) => { const p = kids(n, "patternFill")[0]; return p?.getAttribute("patternType") === "solid" ? colorOf(kids(p, "fgColor")[0], theme) : null; });
  const borders = kids(kids(d, "borders")[0] || d, "border").map((n) => { const o = {}; for (const [k, nm] of [["t", "top"], ["r", "right"], ["b", "bottom"], ["l", "left"]]) { const e = direct(n, nm)[0]; const st = e?.getAttribute("style"); if (st && BORDER_OK.has(st)) o[k] = colorOf(kids(e, "color")[0], theme) || "#888888"; } return Object.keys(o).length ? o : null; });
  const xfsEl = kids(kids(d, "cellXfs")[0] || d, "xf");
  const xfs = xfsEl.map((x) => {
    const id = x.getAttribute("numFmtId") || "0", s = {};
    const nf = custom[id] ? nfFromCode(custom[id]) : BUILTIN_NF[id]; if (nf && nf !== "g") s.nf = nf;
    const fo = fonts[+x.getAttribute("fontId") || 0]; if (fo?.b) s.b = 1; if (fo?.i) s.i = 1; if (fo?.fg && fo.fg !== "#000000") s.fg = fo.fg; if (fo?.sz && Math.abs(fo.sz - 11) > 0.6) s.sz = Math.round(fo.sz * 4 / 3);
    const fid = +x.getAttribute("fillId") || 0; if (fid > 1 && fills[fid]) s.bg = fills[fid];
    const bd = borders[+x.getAttribute("borderId") || 0]; if (bd) s.bd = bd;
    const al = kids(x, "alignment")[0];
    const h = al?.getAttribute("horizontal"); if (h === "center" || h === "centerContinuous") s.al = "c"; else if (h === "right") s.al = "r"; else if (h === "left") s.al = "l";
    const v = al?.getAttribute("vertical"); if (v === "center") s.va = "m"; else if (v === "top") s.va = "t";
    if (al?.getAttribute("wrapText") === "1") s.w = 1;
    return s;
  });
  const dxfs = kids(kids(d, "dxfs")[0] || d, "dxf").map((n) => {
    const s = {}; if (kids(n, "b").length) s.b = 1; if (kids(n, "i").length) s.i = 1;
    const fc = colorOf(kids(kids(n, "font")[0] || n, "color")[0], theme); if (fc) s.fg = fc;
    const fl = kids(n, "fill")[0]; if (fl) { const c = colorOf(kids(fl, "bgColor")[0], theme) || colorOf(kids(fl, "fgColor")[0], theme); if (c) s.bg = c; }
    return s;
  });
  return { xfs, dxfs };
}
// Images placées dans la feuille (drawing xlsx) : ancre (colonne, ligne, décalage px) + taille, données en data: URL.
const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", svg: "image/svg+xml", webp: "image/webp", bmp: "image/bmp" };
function relsOf(files, path) {
  const dir = path.slice(0, path.lastIndexOf("/") + 1), f = files[`${dir}_rels/${path.slice(dir.length)}.rels`], out = {};
  if (f) for (const r of kids(xml(text(f)), "Relationship")) { let t = r.getAttribute("Target"); t = t.startsWith("/") ? t.slice(1) : new URL(t, "http://x/" + dir).pathname.slice(1); out[r.getAttribute("Id")] = t; }
  return out;
}
function sheetImages(files, sheetPath, sheetDoc) {
  const out = [], dr = kids(sheetDoc, "drawing")[0]; if (!dr) return out;
  const id = dr.getAttribute("r:id") || dr.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const dpath = relsOf(files, sheetPath)[id]; if (!dpath || !files[dpath]) return out;
  const drels = relsOf(files, dpath), dd = xml(text(files[dpath])), num = (n, nm) => +(kids(n, nm)[0]?.textContent || 0);
  const pos = (n) => (n ? { c: num(n, "col"), r: num(n, "row"), x: Math.round(num(n, "colOff") / 9525), y: Math.round(num(n, "rowOff") / 9525) } : null);
  for (const a of [...dd.documentElement.children]) {
    const pic = kids(a, "pic")[0]; if (!pic) continue;
    const blip = kids(pic, "blip")[0], rid = blip && (blip.getAttribute("r:embed") || blip.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "embed")), mp = drels[rid];
    if (!mp || !files[mp] || files[mp].length > 3e6) continue;
    const ext = mp.split(".").pop().toLowerCase(); if (!MIME[ext]) continue;
    let b64 = ""; const u = files[mp]; for (let i = 0; i < u.length; i += 0x8000) b64 += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    const kidOf = (n) => [...a.children].find((x) => x.localName === n);
    const from = pos(kidOf("from")), to = pos(kidOf("to")), e = kids(a, "ext")[0];
    out.push({ from, to, w: e ? Math.round(+e.getAttribute("cx") / 9525) : 0, h: e ? Math.round(+e.getAttribute("cy") / 9525) : 0, src: `data:${MIME[ext]};base64,${btoa(b64)}` });
  }
  return out;
}
// Graphiques Excel (xl/charts/chartN.xml) : type, séries (nom, catégories, valeurs = références vivantes), couleurs, ancre.
const CHART_TYPES = { barChart: "bar", bar3DChart: "bar", lineChart: "line", line3DChart: "line", pieChart: "pie", pie3DChart: "pie", doughnutChart: "doughnut", areaChart: "area", area3DChart: "area", scatterChart: "scatter", bubbleChart: "bubble", radarChart: "radar", stockChart: "line", ofPieChart: "pie" };
const chartTheme = (files) => {
  const out = {}, f = files["xl/theme/theme1.xml"]; if (!f) return out;
  for (const n of ["accent1", "accent2", "accent3", "accent4", "accent5", "accent6", "dk1", "dk2", "lt1", "lt2"]) { const m = new RegExp(`<a:${n}>.*?(?:val|lastClr)="([0-9A-Fa-f]{6})"`).exec(text(f)); if (m) out[n] = "#" + m[1]; }
  out.tx1 = out.dk1; out.bg1 = out.lt1; out.tx2 = out.dk2; out.bg2 = out.lt2; return out;
};
// Couleur DrawingML : srgbClr ou schemeClr (thème), avec lumMod/lumOff (luminosité) et alpha.
function drawColor(n, theme) {
  const c = n && [...n.children].find((x) => x.localName === "srgbClr" || x.localName === "schemeClr"); if (!c) return null;
  let hex = c.localName === "srgbClr" ? "#" + c.getAttribute("val") : theme[c.getAttribute("val")]; if (!hex) return null;
  const m = (nm) => { const e = [...c.children].find((x) => x.localName === nm); return e ? +e.getAttribute("val") / 100000 : null; };
  const lm = m("lumMod"), lo = m("lumOff"), al = m("alpha");
  if (lm != null || lo != null) {
    let r = parseInt(hex.slice(1, 3), 16) / 255, g = parseInt(hex.slice(3, 5), 16) / 255, b = parseInt(hex.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let h = 0, sat = 0, l = (mx + mn) / 2;
    if (mx !== mn) { const d = mx - mn; sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; }
    l = Math.min(1, Math.max(0, l * (lm ?? 1) + (lo ?? 0)));
    const q = l < 0.5 ? l * (1 + sat) : l + sat - l * sat, p2 = 2 * l - q, k = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; };
    const to = (v) => Math.round(v * 255).toString(16).padStart(2, "0");
    hex = sat === 0 ? "#" + to(l).repeat(3) : "#" + to(k(h + 1 / 3)) + to(k(h)) + to(k(h - 1 / 3));
  }
  return { hex, alpha: al };
}
function parseChart(cx, theme = {}) {
  const d = xml(text(cx)), pa = kids(d, "plotArea")[0]; if (!pa) return null;
  const els = [...pa.children].filter((x) => CHART_TYPES[x.localName]); if (!els.length) return null;
  const el = els.find((x) => CHART_TYPES[x.localName] === "bar") || els[0]; // graphique combiné : les colonnes sont au fond, le reste se superpose en lignes
  const child = (n, nm) => [...n.children].find((x) => x.localName === nm);
  const f = (n) => kids(n, "f")[0]?.textContent || "";
  const fillOf = (n) => { const sp = n && child(n, "spPr"), fl = sp && child(sp, "solidFill"); return fl ? drawColor(fl, theme) : null; };
  const clr = (n) => fillOf(n)?.hex || null;
  const lit = (n) => { const pts = kids(n, "pt"); return pts.length ? pts.map((p) => kids(p, "v")[0]?.textContent ?? "") : null; };
  const series = els.flatMap((g) => [...g.children].filter((x) => x.localName === "ser").map((s) => ({ s, over: g !== el && ["line", "area", "scatter"].includes(CHART_TYPES[g.localName]) }))).map(({ s, over }, i) => {
    const tx = child(s, "tx"), cat = child(s, "cat") || child(s, "xVal"), val = child(s, "val") || child(s, "yVal");
    const pts = {}; for (const dp of [...s.children].filter((x) => x.localName === "dPt")) { const k = clr(dp); if (k) pts[+kids(dp, "idx")[0]?.getAttribute("val")] = k; }
    return { name: tx ? (f(tx) || kids(tx, "v")[0]?.textContent || "") : "", nameRef: tx ? f(tx) : "", cat: cat ? f(cat) : "", val: val ? f(val) : "", catLit: cat ? lit(cat) : null, valLit: val ? lit(val) : null, kind: over ? "line" : undefined, color: clr(s), alpha: fillOf(s)?.alpha ?? null, line: (() => { const ln = child(s, "spPr") && child(child(s, "spPr"), "ln"), fl = ln && child(ln, "solidFill"); return fl ? drawColor(fl, theme)?.hex : null; })(), size: child(s, "bubbleSize") ? f(child(s, "bubbleSize")) : "", labelSer: !!kids(s, "showSerName").find((x) => x.getAttribute("val") === "1"), labelPos: kids(s, "dLblPos")[0]?.getAttribute("val") || "", pts };
  });
  const axes = [...pa.children].filter((x) => x.localName === "valAx" || x.localName === "dateAx" || x.localName === "catAx").map((a) => {
    const sc = child(a, "scaling"), v = (n, nm) => { const e = n && child(n, nm); return e ? e.getAttribute("val") : null; };
    return { pos: v(a, "axPos"), del: v(a, "delete") === "1", min: v(sc, "min") != null ? +v(sc, "min") : null, max: v(sc, "max") != null ? +v(sc, "max") : null, rev: v(sc, "orientation") === "maxMin", fmt: child(a, "numFmt")?.getAttribute("formatCode") || "", lblPos: v(a, "tickLblPos") || "nextTo", unit: v(a, "majorUnit") != null ? +v(a, "majorUnit") : null, grid: !!child(a, "majorGridlines") };
  });
  const tt = child(d.documentElement, "chart") && child(child(d.documentElement, "chart"), "title");
  const grouping = child(el, "grouping")?.getAttribute("val") || "clustered", dir = child(el, "barDir")?.getAttribute("val") || "col";
  return { type: CHART_TYPES[el.localName], dir, grouping, title: tt ? kids(tt, "t").map((x) => x.textContent).join("") : "", series, axes, bubbleScale: +(child(el, "bubbleScale")?.getAttribute("val") || 100) };
}
function sheetCharts(files, sheetPath, sheetDoc) {
  const out = [], theme = chartTheme(files), dr = kids(sheetDoc, "drawing")[0]; if (!dr) return out;
  const id = dr.getAttribute("r:id") || dr.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id");
  const dpath = relsOf(files, sheetPath)[id]; if (!dpath || !files[dpath]) return out;
  const drels = relsOf(files, dpath), dd = xml(text(files[dpath])), num = (n, nm) => +(kids(n, nm)[0]?.textContent || 0);
  const pos = (n) => (n ? { c: num(n, "col"), r: num(n, "row"), x: Math.round(num(n, "colOff") / 9525), y: Math.round(num(n, "rowOff") / 9525) } : null);
  for (const a of [...dd.documentElement.children]) {
    const ch = kids(a, "chart")[0]; if (!ch) continue;
    const rid = ch.getAttribute("r:id") || ch.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id"), mp = drels[rid];
    if (!mp || !files[mp]) continue;
    let c; try { c = parseChart(files[mp], theme); } catch { c = null; } if (!c || !c.series.length) continue;
    const kidOf = (n) => [...a.children].find((x) => x.localName === n), e = kids(a, "ext")[0];
    out.push({ ...c, from: pos(kidOf("from")), to: pos(kidOf("to")), w: e ? Math.round(+e.getAttribute("cx") / 9525) : 0, h: e ? Math.round(+e.getAttribute("cy") / 9525) : 0 });
  }
  return out;
}
function xlsxSheets(files) {
  const wbx = xml(text(files["xl/workbook.xml"] || strToU8("<x/>")));
  const rels = {}; for (const r of kids(xml(text(files["xl/_rels/workbook.xml.rels"] || strToU8("<x/>"))), "Relationship")) rels[r.getAttribute("Id")] = r.getAttribute("Target");
  return kids(wbx, "sheet").map((s) => {
    const t = rels[s.getAttributeNS("http://schemas.openxmlformats.org/officeDocument/2006/relationships", "id") || s.getAttribute("r:id")] || "";
    return { name: s.getAttribute("name"), path: t.startsWith("/") ? t.slice(1) : "xl/" + t };
  });
}
// Tables Excel d'une feuille (xl/tables/*.xml, trouvées par les relations de la feuille).
function xlsxTables(files, sheetPath) {
  const dir = sheetPath.slice(0, sheetPath.lastIndexOf("/")), rp = `${dir}/_rels/${sheetPath.slice(sheetPath.lastIndexOf("/") + 1)}.rels`;
  if (!files[rp]) return [];
  const out = [];
  for (const r of kids(xml(text(files[rp])), "Relationship")) {
    const t = r.getAttribute("Target") || ""; if (!/\/tables\/[^/]+\.xml$/.test(t)) continue;
    const parts = t.startsWith("/") ? t.slice(1).split("/") : [...dir.split("/"), ...t.split("/")], norm = [];
    for (const q of parts) { if (q === "..") norm.pop(); else if (q !== ".") norm.push(q); }
    const f = files[norm.join("/")]; if (!f) continue;
    const el = xml(text(f)).documentElement;
    out.push({ name: el.getAttribute("displayName") || el.getAttribute("name"), ref: el.getAttribute("ref"), header: el.getAttribute("headerRowCount") === "0" ? 0 : 1, totals: +el.getAttribute("totalsRowCount") || 0, cols: kids(el, "tableColumn").map((c) => c.getAttribute("name")) });
  }
  return out;
}
function importXlsx(bytes) {
  const files = unzipSync(bytes);
  if (!files["xl/workbook.xml"]) throw new Error("pas un classeur xlsx");
  const shared = files["xl/sharedStrings.xml"] ? kids(xml(text(files["xl/sharedStrings.xml"])), "si").map((si) => kids(si, "t").map((t) => t.textContent).join("")) : [];
  const { xfs: styles, dxfs } = xlsxStyles(files);
  const sheets = [], names = {}, tables = [], localNames = [];
  for (const n of kids(xml(text(files["xl/workbook.xml"])), "definedName")) { const nm = n.getAttribute("name"); if (nm && !nm.startsWith("_xlnm") && n.getAttribute("localSheetId") == null) names[nm] = n.textContent; else if (nm && !nm.startsWith("_xlnm")) localNames.push({ sheet: +n.getAttribute("localSheetId"), name: nm, ref: n.textContent }); }
  for (const sh of xlsxSheets(files)) {
    const f = files[sh.path]; if (!f) continue;
    const d = xml(text(f)), out = emptySheet(sh.name || `Feuille ${sheets.length + 1}`), masters = {}, spills = [];
    for (const c of kids(d, "col")) { const w = parseFloat(c.getAttribute("width")); if (w) for (let k = +c.getAttribute("min") - 1; k <= Math.min(+c.getAttribute("max") - 1, LIMIT_COLS - 1); k++) out.colW[colName(k)] = Math.round(w * 7 + 5); }
    for (const c of kids(d, "c")) {
      const p = parseAddr(c.getAttribute("r")); if (!p || p.r >= LIMIT_ROWS || p.c >= LIMIT_COLS) continue;
      const t = c.getAttribute("t"), fEl = kids(c, "f")[0], vEl = kids(c, "v")[0], v = vEl ? vEl.textContent : null;
      let raw = null;
      if (fEl) {
        let ft = fEl.textContent;
        if (fEl.getAttribute("t") === "shared") {
          const si = fEl.getAttribute("si");
          if (ft) masters[si] = { f: ft, p }; else if (masters[si]) ft = shiftFormula("=" + masters[si].f, p.r - masters[si].p.r, p.c - masters[si].p.c).slice(1);
        }
        if (ft) raw = "=" + ft;
        const ref = fEl.getAttribute("ref"); if (raw && fEl.getAttribute("t") === "array" && ref && ref.includes(":")) spills.push({ ref, at: addr(p.r, p.c) });
      }
      if (raw == null && (v != null || t === "inlineStr")) {
        if (t === "s") raw = shared[+v] ?? ""; else if (t === "inlineStr") raw = kids(c, "t").map((x) => x.textContent).join(""); else if (t === "b") raw = v === "1" ? "TRUE" : "FALSE";
        else if (t === "str" || t === "e") raw = v; else raw = v;
        if (raw == null) raw = "";
        if (typeof raw === "string" && /^[=']/.test(raw) && t !== undefined && (t === "s" || t === "inlineStr" || t === "str")) raw = "'" + raw;
        else if (typeof raw === "string" && (t === "s" || t === "inlineStr") && /^\s*[+-]?\d/.test(raw) && !isNaN(Number(raw.replace(",", ".")))) raw = "'" + raw;
      }
      const s = styles[+c.getAttribute("s") || 0] || {};
      if (raw == null && !Object.keys(s).length) continue;
      const cell = {}; if (raw != null) cell.v = raw; else cell.v = "";
      if (Object.keys(s).length) cell.s = { ...s };
      if (cell.v === "" && !cell.s) continue;
      out.cells[addr(p.r, p.c)] = cell;
    }
    // zone déversée par une formule matricielle : les valeurs en cache sont recalculées, on ne garde que la mise en forme
    for (const sp of spills) {
      const [a, b] = sp.ref.split(":").map(parseAddr); if (!a || !b) continue;
      for (let r = a.r; r <= b.r; r++) for (let c = a.c; c <= b.c; c++) { const k = addr(r, c); if (k !== sp.at && out.cells[k]) { if (out.cells[k].s) out.cells[k].v = ""; else delete out.cells[k]; } }
    }
    for (const tp of xlsxTables(files, sh.path)) tables.push({ ...tp, sheet: out.name });
    out.images = sheetImages(files, sh.path, d);
    try { out.xcharts = sheetCharts(files, sh.path, d); } catch { out.xcharts = []; }
    out.merges = kids(d, "mergeCell").map((m) => m.getAttribute("ref")).filter((x) => x && x.includes(":"));
    out.rowH = {}; for (const r of kids(d, "row")) { const h = parseFloat(r.getAttribute("ht")); if (h && r.getAttribute("customHeight") === "1") out.rowH[+r.getAttribute("r") - 1] = Math.round(h * 4 / 3); }
    const pane = kids(d, "pane")[0]; if (pane?.getAttribute("state")?.startsWith("frozen")) out.freeze = { r: +pane.getAttribute("ySplit") || 0, c: +pane.getAttribute("xSplit") || 0 };
    out.dv = kids(d, "dataValidation").filter((v) => v.getAttribute("type") === "list").map((v) => { const f1 = kids(v, "formula1")[0]?.textContent || ""; return { ranges: (v.getAttribute("sqref") || "").split(/\s+/), list: /^"/.test(f1) ? f1.slice(1, -1).split(",") : null, ref: /^"/.test(f1) ? null : f1 }; });
    out.cf = []; for (const g of kids(d, "conditionalFormatting")) for (const rl of kids(g, "cfRule")) {
      const type = rl.getAttribute("type"); if (!["expression", "notContainsBlanks", "containsBlanks", "cellIs"].includes(type)) continue;
      const dxf = dxfs[+rl.getAttribute("dxfId")]; if (!dxf) continue;
      out.cf.push({ ranges: (g.getAttribute("sqref") || "").split(/\s+/), type, op: rl.getAttribute("operator"), f: kids(rl, "formula").map((x) => x.textContent), dxf, pri: +rl.getAttribute("priority") || 99 });
    }
    out.cf.sort((a, b) => a.pri - b.pri);
    sheets.push(out);
  }
  return { version: 1, active: 0, sheets, names, localNames, tables };
}

// ---------- ODS : import ----------
const odsFormula = (f) => {
  let s = f.replace(/^of:/i, "").replace(/^=/, "");
  s = s.replace(/\[\$?'?([^\].'$]*)'?\.\$?([A-Z]+\$?\d+)(?::\$?'?[^\].]*'?\.?(\$?[A-Z]+\$?\d+))?\]/g, (m, sh, a, b) => (sh ? (/^[\w]+$/.test(sh) ? sh : `'${sh}'`) + "!" : "") + a + (b ? ":" + b : ""));
  s = s.replace(/\[\.([A-Z$]+\$?\d+)(?::\.([A-Z$]+\$?\d+))?\]/g, (m, a, b) => a + (b ? ":" + b : ""));
  return "=" + s.replace(/\[|\]/g, "");
};
function importOds(bytes) {
  const files = unzipSync(bytes); if (!files["content.xml"]) throw new Error("pas un classeur ods");
  const d = xml(text(files["content.xml"])), sheets = [];
  for (const tb of kids(d, "table")) {
    if (tb.localName !== "table") continue;
    const out = emptySheet(tb.getAttribute("table:name") || `Feuille ${sheets.length + 1}`); let r = 0;
    for (const row of [...tb.children].filter((n) => n.localName === "table-row")) {
      const rr = Math.min(+row.getAttribute("table:number-rows-repeated") || 1, 1);
      let c = 0;
      for (const cell of [...row.children].filter((n) => n.localName === "table-cell" || n.localName === "covered-table-cell")) {
        const rep = +cell.getAttribute("table:number-columns-repeated") || 1;
        const type = cell.getAttribute("office:value-type"), fo = cell.getAttribute("table:formula");
        let raw = null;
        if (fo) raw = odsFormula(fo);
        else if (type === "float" || type === "percentage" || type === "currency") raw = cell.getAttribute("office:value");
        else if (type === "date") { const dv = cell.getAttribute("office:date-value"); raw = String(parseDateText(dv.slice(0, 10) + (dv.length > 10 ? " " + dv.slice(11, 19) : "")) ?? dv); }
        else if (type === "boolean") raw = cell.getAttribute("office:boolean-value") === "true" ? "TRUE" : "FALSE";
        else if (type === "string") { raw = cell.getAttribute("office:string-value") ?? [...cell.children].filter((n) => n.localName === "p").map((n) => n.textContent).join("\n"); if (/^[=']/.test(raw) || (/^\s*[+-]?\d/.test(raw) && !isNaN(Number(raw.replace(",", "."))))) raw = "'" + raw; }
        if (raw != null && raw !== "" && c < LIMIT_COLS && r < LIMIT_ROWS) {
          const nf = type === "date" ? "d" : type === "percentage" ? "p0" : type === "currency" ? "eur" : null;
          for (let k = 0; k < Math.min(rep, 50); k++) if (c + k < LIMIT_COLS) out.cells[addr(r, c + k)] = nf ? { v: raw, s: { nf } } : { v: raw };
        }
        c += rep;
      }
      r += rr;
    }
    sheets.push(out);
  }
  return { version: 1, active: 0, sheets };
}

// ---------- XLSX : export ----------
function exportXlsx(wb) {
  const ev = makeEvaluator(wb), xfs = [{}], xfIndex = { "{}": 0 };
  const xfOf = (s) => { if (!s || !Object.keys(s).length) return 0; const k = JSON.stringify([s.b, s.i, s.nf, s.bg, s.fg, s.al, s.w, s.va, s.sz, s.bd]); if (xfIndex[k] == null) { xfIndex[k] = xfs.length; xfs.push(s); } return xfIndex[k]; };
  const sheetsXml = wb.sheets.map((sh, si) => {
    const b = usedBounds(sh); const rows = new Map();
    for (const [k, cell] of Object.entries(sh.cells)) { const p = parseAddr(k); if (!p) continue; if (!rows.has(p.r)) rows.set(p.r, []); rows.get(p.r).push([p.c, cell]); }
    let body = "";
    for (const r of [...rows.keys()].sort((x, y) => x - y)) {
      const ht = sh.rowH?.[r]; body += `<row r="${r + 1}"${ht ? ` ht="${(ht * 0.75).toFixed(2)}" customHeight="1"` : ""}>`;
      for (const [c, cell] of rows.get(r).sort((x, y) => x[0] - y[0])) {
        const ref = addr(r, c), s = xfOf(cell.s) ? ` s="${xfOf(cell.s)}"` : "", raw = cell.v;
        if (raw === "" || raw == null) { if (s) body += `<c r="${ref}"${s}/>`; continue; }
        const v = ev.value(si, r, c);
        const isF = typeof raw === "string" && raw[0] === "=" && raw.length > 1;
        const f = isF ? `<f>${esc(toExcelFormula(raw))}</f>` : "";
        if (isErr(v)) body += `<c r="${ref}"${s} t="e">${f}<v>${esc(v.code)}</v></c>`;
        else if (typeof v === "number") body += `<c r="${ref}"${s}>${f}<v>${v}</v></c>`;
        else if (typeof v === "boolean") body += `<c r="${ref}"${s} t="b">${f}<v>${v ? 1 : 0}</v></c>`;
        else if (isF) body += `<c r="${ref}"${s} t="str">${f}<v>${esc(v ?? "")}</v></c>`;
        else body += `<c r="${ref}"${s} t="inlineStr"><is><t xml:space="preserve">${esc(v ?? "")}</t></is></c>`;
      }
      body += "</row>";
    }
    const cols = Object.entries(sh.colW || {}).map(([k, w]) => `<col min="${colIndex(k) + 1}" max="${colIndex(k) + 1}" width="${((w - 5) / 7).toFixed(2)}" customWidth="1"/>`).join("");
    void b;
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${cols ? `<cols>${cols}</cols>` : ""}<sheetData>${body}</sheetData>${sh.merges?.length ? `<mergeCells count="${sh.merges.length}">${sh.merges.map((m) => `<mergeCell ref="${m}"/>`).join("")}</mergeCells>` : ""}</worksheet>`;
  });
  const borders = [`<border><left/><right/><top/><bottom/><diagonal/></border>`], fonts = [`<font><sz val="11"/><name val="Calibri"/></font>`], fills = [`<fill><patternFill patternType="none"/></fill>`, `<fill><patternFill patternType="gray125"/></fill>`], numFmts = [];
  const xfXml = xfs.map((s) => {
    let fontId = 0, fillId = 0, nfId = 0;
    if (s.b || s.i || s.fg || s.sz) { fonts.push(`<font>${s.b ? "<b/>" : ""}${s.i ? "<i/>" : ""}<sz val="${s.sz ? Math.round(s.sz * 0.75) : 11}"/>${s.fg ? `<color rgb="FF${s.fg.slice(1).toUpperCase()}"/>` : ""}<name val="Calibri"/></font>`); fontId = fonts.length - 1; }
    if (s.bg) { fills.push(`<fill><patternFill patternType="solid"><fgColor rgb="FF${s.bg.slice(1).toUpperCase()}"/></patternFill></fill>`); fillId = fills.length - 1; }
    if (s.nf && NF_CODE[s.nf]) { numFmts.push(`<numFmt numFmtId="${164 + numFmts.length}" formatCode="${esc(NF_CODE[s.nf])}"/>`); nfId = 163 + numFmts.length; }
    let borderId = 0;
    if (s.bd) { const side = (n, c) => (c ? `<${n} style="thin"><color rgb="FF${c.slice(1).toUpperCase()}"/></${n}>` : `<${n}/>`); borders.push(`<border>${side("left", s.bd.l)}${side("right", s.bd.r)}${side("top", s.bd.t)}${side("bottom", s.bd.b)}<diagonal/></border>`); borderId = borders.length - 1; }
    const al = s.al || s.w || s.va ? `<alignment${s.al ? ` horizontal="${{ l: "left", c: "center", r: "right" }[s.al]}"` : ""}${s.va ? ` vertical="${{ t: "top", m: "center" }[s.va]}"` : ""}${s.w ? ' wrapText="1"' : ""}/>` : "";
    return `<xf numFmtId="${nfId}" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyBorder="1" applyNumberFormat="1" applyFont="1" applyFill="1"${al ? ' applyAlignment="1">' + al + "</xf>" : "/>"}`;
  });
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${numFmts.length ? `<numFmts count="${numFmts.length}">${numFmts.join("")}</numFmts>` : ""}<fonts count="${fonts.length}">${fonts.join("")}</fonts><fills count="${fills.length}">${fills.join("")}</fills><borders count="${borders.length}">${borders.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${xfXml.length}">${xfXml.join("")}</cellXfs></styleSheet>`;
  const files = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${wb.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wb.sheets.map((s, i) => `<sheet name="${esc(s.name.slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets>${Object.keys(wb.names || {}).length ? `<definedNames>${Object.entries(wb.names).map(([k, v]) => `<definedName name="${esc(k)}">${esc(v)}</definedName>`).join("")}</definedNames>` : ""}</workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wb.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rId${wb.sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(styles),
  };
  sheetsXml.forEach((x, i) => { files[`xl/worksheets/sheet${i + 1}.xml`] = strToU8(x); });
  return zipSync(files, { level: 6 });
}

// ---------- API ----------
export function valuesGrid(wb, si, bounds) {
  const ev = makeEvaluator(wb), b = bounds || usedBounds(wb.sheets[si]); const rows = [];
  for (let r = 0; r < b.rows; r++) { const row = []; for (let c = 0; c < b.cols; c++) { const v = ev.value(si, r, c); row.push(v == null ? "" : isErr(v) ? v.code : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : v); } rows.push(row); }
  return rows;
}
export function exportCsv(wb, si) { return "\uFEFF" + toCsv(valuesGrid(wb, si), ";"); }
export const exportXlsxBytes = exportXlsx;
export const exportJson = (wb) => JSON.stringify(wb, null, 2);

// Lit un fichier choisi par l'utilisateur ; renvoie un classeur {sheets:[…]}.
export async function importFile(file) {
  const name = file.name.toLowerCase();
  if (file.size > LIMITS.fileBytes) throw new Error(`fichier trop volumineux (${Math.round(file.size / 1e6)} Mo, maximum ${LIMITS.fileBytes / 1e6} Mo)`);
  if (/\.(xlsx|xlsm|xltx)$/.test(name)) return importXlsx(new Uint8Array(await file.arrayBuffer()));
  if (/\.(ods|ots)$/.test(name)) return importOds(new Uint8Array(await file.arrayBuffer()));
  if (/\.xl[st]$/.test(name)) return parseXls(new Uint8Array(await file.arrayBuffer()), { nfFromCode, BUILTIN_NF, emptySheet });
  const txt = await file.text();
  if (/\.json$/.test(name)) { const j = JSON.parse(txt); if (!Array.isArray(j.sheets)) throw new Error("JSON : classeur attendu"); return { version: 1, active: 0, ...j }; }
  const rows = parseCsv(txt), sh = emptySheet(file.name.replace(/\.[^.]+$/, "").slice(0, 31) || "Import");
  rows.slice(0, LIMIT_ROWS).forEach((row, r) => row.slice(0, LIMIT_COLS).forEach((v, c) => { if (v !== "") sh.cells[addr(r, c)] = { v: /^[=']/.test(v) ? "'" + v : v }; }));
  return { version: 1, active: 0, sheets: [sh] };
}
void toSerial;

```

<!-- FILE: frontend/src/sheet/fn_extra.js sha256=315a0c2882a371e0e20d98b872d70ab649e4bef31eba76eb0959b68445d520fc -->
```javascript
// Fonctions supplémentaires du Tableur (compatibilité Excel) : mathématiques, statistiques, lois, finance, dates, texte, recherche, matrices.
import * as M from "./fn_math.js";

export function buildExtra(h) {
  const { E, Rng, isErr, num, str, truthy, numbers, flatVals, criterion, scalar, toSerial, fromSerial, FN } = h;
  const X = {};
  const rows = (a) => (a instanceof Rng ? a.rows : [[a]]);
  const c0 = (a) => (a instanceof Rng ? a.rows[0]?.[0] : a);
  const N = (a, d) => (a === undefined ? d : num(c0(a)));
  // fonction scalaire numérique : coercition des arguments, erreurs propagées, NaN → #NUM!
  const F = (f) => scalar((...x) => {
    const n = x.map((v) => (v === undefined ? undefined : num(v))); const e = n.find(isErr); if (e) return e;
    const r = f(...n); return typeof r === "number" && !Number.isFinite(r) ? E.num : r;
  });
  const arr = (r) => new Rng(r);
  const col = (v) => arr(v.map((x) => [x]));
  const row = (v) => arr([v]);
  const nums = (a) => { const n = numbers(Array.isArray(a) ? a : [a]); return n; };
  const sortedN = (a) => { const n = nums(a); return isErr(n) ? n : [...n].sort((x, y) => x - y); };
  const mean = (v) => v.reduce((s, x) => s + x, 0) / v.length;
  const pairs = (a, b) => { const x = flatVals([a]), y = flatVals([b]), px = [], py = []; for (let i = 0; i < Math.min(x.length, y.length); i++) if (typeof x[i] === "number" && typeof y[i] === "number") { px.push(x[i]); py.push(y[i]); } return [px, py]; };
  const alias = (to, from) => { X[to] = (a, c) => FN[from](a, c); };
  const intg = (v) => Math.trunc(v);

  // ----- mathématiques -----
  Object.assign(X, {
    ACOSH: F((x) => (x < 1 ? NaN : Math.acosh(x))), ASINH: F(Math.asinh), ATANH: F((x) => (Math.abs(x) >= 1 ? NaN : Math.atanh(x))),
    COT: F((x) => (x === 0 ? NaN : 1 / Math.tan(x))), COTH: F((x) => (x === 0 ? NaN : 1 / Math.tanh(x))), CSC: F((x) => 1 / Math.sin(x)), CSCH: F((x) => 1 / Math.sinh(x)),
    SEC: F((x) => 1 / Math.cos(x)), SECH: F((x) => 1 / Math.cosh(x)), ACOT: F((x) => Math.PI / 2 - Math.atan(x)), ACOTH: F((x) => (Math.abs(x) <= 1 ? NaN : 0.5 * Math.log((x + 1) / (x - 1)))),
    SQRTPI: F((x) => (x < 0 ? NaN : Math.sqrt(x * Math.PI))),
    GAMMA: F((x) => (x <= 0 && x === Math.floor(x) ? NaN : M.gammaFn(x))), GAMMALN: F((x) => (x <= 0 ? NaN : M.lgamma(x))), "GAMMALN.PRECISE": F((x) => (x <= 0 ? NaN : M.lgamma(x))),
    COMBIN: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || k > n) return E.num; let r = 1; for (let i = 1; i <= Math.min(k, n - k); i++) r = r * (n - Math.min(k, n - k) + i) / i; return Math.round(r); }),
    COMBINA: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || (n === 0 && k > 0)) return E.num; if (k === 0) return 1; const m = n + k - 1, q = Math.min(k, m - k); let r = 1; for (let i = 1; i <= q; i++) r = r * (m - q + i) / i; return Math.round(r); }),
    PERMUT: F((n, k) => { n = intg(n); k = intg(k); if (n < 0 || k < 0 || k > n) return E.num; let r = 1; for (let i = 0; i < k; i++) r *= n - i; return r; }),
    PERMUTATIONA: F((n, k) => (n < 0 || k < 0 ? E.num : intg(n) ** intg(k))),
    FACTDOUBLE: F((n) => { n = intg(n); if (n < -1) return E.num; let r = 1; for (let i = n; i > 1; i -= 2) r *= i; return r; }),
    MULTINOMIAL: (a) => { const n = numbers(a); if (isErr(n)) return n; if (n.some((x) => x < 0)) return E.num; const s = n.reduce((p, q) => p + intg(q), 0); return Math.round(Math.exp(M.lgamma(s + 1) - n.reduce((p, q) => p + M.lgamma(intg(q) + 1), 0))); },
    "CEILING.MATH": F((x, s = 1, m = 0) => { s = Math.abs(s); if (s === 0) return 0; return x < 0 && !m ? Math.trunc(x / s) * s : Math.ceil(x / s) * s; }),
    "FLOOR.MATH": F((x, s = 1, m = 0) => { s = Math.abs(s); if (s === 0) return 0; return x < 0 && !m ? Math.ceil(x / s) * s : Math.floor(x / s) * s; }),
    "CEILING.PRECISE": F((x, s = 1) => (s === 0 ? 0 : Math.ceil(x / Math.abs(s)) * Math.abs(s))), "ISO.CEILING": F((x, s = 1) => (s === 0 ? 0 : Math.ceil(x / Math.abs(s)) * Math.abs(s))),
    "FLOOR.PRECISE": F((x, s = 1) => (s === 0 ? 0 : Math.floor(x / Math.abs(s)) * Math.abs(s))),
    BASE: F((n, r, min = 0) => (r < 2 || r > 36 || n < 0 ? E.num : intg(n).toString(r).toUpperCase().padStart(min, "0"))),
    DECIMAL: scalar((t, r) => { const rad = num(r); const s = str(t).trim().toUpperCase(); if (isErr(rad) || rad < 2 || rad > 36 || !s) return E.num; let v = 0; for (const ch of s) { const d = parseInt(ch, 36); if (Number.isNaN(d) || d >= rad) return E.num; v = v * rad + d; } return v; }),
    ARABIC: scalar((t) => { const s = str(t).toUpperCase().trim(); if (!s) return 0; const V = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 }; let tot = 0; for (let i = 0; i < s.length; i++) { const v = V[s[i]], nx = V[s[i + 1]]; if (!v) return E.val; tot += nx > v ? -v : v; } return tot; }),
    ROMAN: F((n) => { n = intg(n); if (n < 0 || n > 3999) return E.val; if (n === 0) return ""; const T = [[1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"], [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"]]; let s = ""; for (const [v, r] of T) while (n >= v) { s += r; n -= v; } return s; }),
    SUMX2MY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + v * v - y[i] * y[i], 0); },
    SUMX2PY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + v * v + y[i] * y[i], 0); },
    SUMXMY2: (a) => { const [x, y] = pairs(a[0], a[1]); return x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0); },
    SERIESSUM: (a) => { const x = N(a[0]), n = N(a[1]), m = N(a[2]), co = nums(a[3]); for (const v of [x, n, m]) if (isErr(v)) return v; if (isErr(co)) return co; return co.reduce((s, c, i) => s + c * x ** (n + i * m), 0); },
    RANDARRAY: (a) => { const r = N(a[0], 1), cc = N(a[1], 1), lo = N(a[2], 0), hi = N(a[3], 1), int = a[4] !== undefined && truthy(c0(a[4])) === true; return arr(Array.from({ length: r }, () => Array.from({ length: cc }, () => (int ? Math.floor(lo + Math.random() * (hi - lo + 1)) : lo + Math.random() * (hi - lo))))); },
    AGGREGATE: (a) => {
      const f = N(a[0]), opt = N(a[1]); if (isErr(f)) return f; const names = { 1: "AVERAGE", 2: "COUNT", 3: "COUNTA", 4: "MAX", 5: "MIN", 6: "PRODUCT", 7: "STDEV", 8: "STDEVP", 9: "SUM", 10: "VAR", 11: "VARP", 12: "MEDIAN", 13: "MODE", 14: "LARGE", 15: "SMALL", 16: "PERCENTILE", 17: "QUARTILE", 18: "PERCENTILE.EXC", 19: "QUARTILE.EXC" };
      const fn = FN[names[f]]; if (!fn) return E.val; const skip = [2, 3, 6, 7].includes(opt);
      const rest = a.slice(2).map((x) => (x instanceof Rng && skip ? arr(x.rows.map((r) => r.filter((v) => !isErr(v)))) : x));
      return fn(rest);
    },
    MDETERM: (a) => { const m = rows(a[0]).map((r) => r.map(num)); const n = m.length; if (!n || m.some((r) => r.length !== n || r.some(isErr))) return E.val; return det(m); },
    MINVERSE: (a) => { const m = rows(a[0]).map((r) => r.map(num)); const n = m.length; if (!n || m.some((r) => r.length !== n || r.some(isErr))) return E.val; const inv = invert(m); return inv ? arr(inv) : E.num; },
    MMULT: (a) => { const A = rows(a[0]).map((r) => r.map(num)), B = rows(a[1]).map((r) => r.map(num)); if (!A.length || A[0].length !== B.length || [...A, ...B].some((r) => r.some(isErr))) return E.val; return arr(A.map((r) => B[0].map((_, j) => r.reduce((s, v, k) => s + v * B[k][j], 0)))); },
    MUNIT: (a) => { const n = N(a[0]); if (isErr(n) || n < 1) return E.val; return arr(Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)))); },
  });
  function det(m) { const n = m.length, a = m.map((r) => [...r]); let d = 1; for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; if (Math.abs(a[p][i]) < 1e-300) return 0; if (p !== i) { [a[p], a[i]] = [a[i], a[p]]; d = -d; } d *= a[i][i]; for (let r = i + 1; r < n; r++) { const f = a[r][i] / a[i][i]; for (let c = i; c < n; c++) a[r][c] -= f * a[i][c]; } } return d; }
  function invert(m) { const n = m.length, a = m.map((r, i) => [...r, ...Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))]); for (let i = 0; i < n; i++) { let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(a[r][i]) > Math.abs(a[p][i])) p = r; if (Math.abs(a[p][i]) < 1e-12) return null; [a[p], a[i]] = [a[i], a[p]]; const d = a[i][i]; for (let c = 0; c < 2 * n; c++) a[i][c] /= d; for (let r = 0; r < n; r++) if (r !== i) { const f = a[r][i]; for (let c = 0; c < 2 * n; c++) a[r][c] -= f * a[i][c]; } } return a.map((r) => r.slice(n)); }

  // ----- statistiques -----
  const vals = (a) => nums(a);
  const withV = (f) => (a) => { const v = vals(a); return isErr(v) ? v : f(v); };
  const pct = (s, k) => { const p = k * (s.length - 1), i = Math.floor(p); return s[i] + (i + 1 < s.length ? (p - i) * (s[i + 1] - s[i]) : 0); };
  const pctExc = (s, k) => { const n = s.length, p = k * (n + 1); if (p < 1 || p > n) return null; const i = Math.floor(p); return s[i - 1] + (i < n ? (p - i) * (s[i] - s[i - 1]) : 0); };
  Object.assign(X, {
    AVEDEV: withV((v) => { if (!v.length) return E.num; const m = mean(v); return mean(v.map((x) => Math.abs(x - m))); }),
    DEVSQ: withV((v) => { const m = mean(v); return v.reduce((s, x) => s + (x - m) ** 2, 0); }),
    KURT: withV((v) => { const n = v.length; if (n < 4) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / (n - 1)); if (!s) return E.div; return n * (n + 1) / ((n - 1) * (n - 2) * (n - 3)) * v.reduce((q, x) => q + ((x - m) / s) ** 4, 0) - 3 * (n - 1) ** 2 / ((n - 2) * (n - 3)); }),
    SKEW: withV((v) => { const n = v.length; if (n < 3) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / (n - 1)); if (!s) return E.div; return n / ((n - 1) * (n - 2)) * v.reduce((q, x) => q + ((x - m) / s) ** 3, 0); }),
    "SKEW.P": withV((v) => { const n = v.length; if (n < 1) return E.div; const m = mean(v), s = Math.sqrt(v.reduce((q, x) => q + (x - m) ** 2, 0) / n); if (!s) return E.div; return v.reduce((q, x) => q + ((x - m) / s) ** 3, 0) / n; }),
    HARMEAN: withV((v) => (!v.length || v.some((x) => x <= 0) ? E.num : v.length / v.reduce((s, x) => s + 1 / x, 0))),
    TRIMMEAN: (a) => { const v = sortedN(a[0]), p = N(a[1]); if (isErr(v)) return v; if (isErr(p) || p < 0 || p >= 1) return E.num; const k = Math.floor(v.length * p / 2); const w = v.slice(k, v.length - k); return mean(w); },
    STANDARDIZE: F((x, m, s) => (s <= 0 ? E.num : (x - m) / s)),
    "PERCENTILE.INC": (a, c) => FN.PERCENTILE(a, c), "QUARTILE.INC": (a, c) => FN.QUARTILE(a, c),
    "PERCENTILE.EXC": (a) => { const s = sortedN(a[0]), k = N(a[1]); if (isErr(s)) return s; if (isErr(k)) return k; const r = pctExc(s, k); return r == null ? E.num : r; },
    "QUARTILE.EXC": (a) => { const s = sortedN(a[0]), q = N(a[1]); if (isErr(s)) return s; if (isErr(q) || q < 1 || q > 3) return E.num; const r = pctExc(s, q / 4); return r == null ? E.num : r; },
    "PERCENTRANK.INC": (a) => prank(a, false), PERCENTRANK: (a) => prank(a, false), "PERCENTRANK.EXC": (a) => prank(a, true),
    "MODE.SNGL": (a, c) => FN.MODE(a, c),
    "MODE.MULT": (a) => { const v = vals(a); if (isErr(v)) return v; const c = new Map(); let best = 1; for (const x of v) { const k = (c.get(x) || 0) + 1; c.set(x, k); best = Math.max(best, k); } if (best < 2) return E.na; return col([...c].filter(([, k]) => k === best).map(([x]) => x)); },
    COVAR: (a) => cov(a, 0), "COVARIANCE.P": (a) => cov(a, 0), "COVARIANCE.S": (a) => cov(a, 1),
    PEARSON: (a, c) => FN.CORREL(a, c), "FORECAST.LINEAR": (a, c) => FN.FORECAST(a, c),
    STEYX: (a) => { const [y, x] = pairs(a[0], a[1]); const n = y.length; if (n < 3) return E.div; const mx = mean(x), my = mean(y); const sxx = x.reduce((s, v) => s + (v - mx) ** 2, 0), syy = y.reduce((s, v) => s + (v - my) ** 2, 0), sxy = x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0); if (!sxx) return E.div; return Math.sqrt(Math.max(0, (syy - sxy * sxy / sxx) / (n - 2))); },
    MAXA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? Math.max(...v) : 0; }, MINA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? Math.min(...v) : 0; },
    AVERAGEA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length ? mean(v) : E.div; },
    STDEVA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length < 2 ? E.div : Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1)); },
    STDEVPA: (a) => { const v = valsA(a); return isErr(v) ? v : !v.length ? E.div : Math.sqrt(v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / v.length); },
    VARA: (a) => { const v = valsA(a); return isErr(v) ? v : v.length < 2 ? E.div : v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / (v.length - 1); },
    VARPA: (a) => { const v = valsA(a); return isErr(v) ? v : !v.length ? E.div : v.reduce((s, x) => s + (x - mean(v)) ** 2, 0) / v.length; },
    FREQUENCY: (a) => { const d = vals(a[0]), b = vals(a[1]); if (isErr(d)) return d; if (isErr(b)) return b; const sb = [...b].sort((p, q) => p - q), out = new Array(sb.length + 1).fill(0); for (const x of d) { let i = 0; while (i < sb.length && x > sb[i]) i++; out[i]++; } return col(out); },
    PROB: (a) => { const x = vals(a[0]), p = vals(a[1]), lo = N(a[2]), hi = a[3] === undefined ? lo : N(a[3]); if (isErr(x)) return x; if (isErr(p)) return p; if (isErr(lo)) return lo; if (isErr(hi)) return hi; if (x.length !== p.length || p.some((q) => q < 0 || q > 1) || Math.abs(p.reduce((s, q) => s + q, 0) - 1) > 1e-9) return E.num; return x.reduce((s, v, i) => s + (v >= lo && v <= hi ? p[i] : 0), 0); },
    LINEST: (a) => linest(a, false), LOGEST: (a) => linest(a, true), TREND: (a) => trend(a, false), GROWTH: (a) => trend(a, true),
  });
  function valsA(a) {
    const out = [];
    for (const x of a) {
      if (x instanceof Rng) { for (const v of x.flat()) { if (isErr(v)) return v; if (typeof v === "number") out.push(v); else if (typeof v === "boolean") out.push(v ? 1 : 0); else if (typeof v === "string" && v !== "") out.push(0); } }
      else { const n = num(x); if (isErr(n)) return n; out.push(n); }
    }
    return out;
  }
  function prank(a, exc) {
    const s = sortedN(a[0]), x = N(a[1]), sig = N(a[2], 3); if (isErr(s)) return s; if (isErr(x)) return x; const n = s.length; if (!n || x < s[0] || x > s[n - 1]) return E.na;
    let r; const i = s.findIndex((v) => v >= x);
    if (s[i] === x) r = exc ? (s.indexOf(x) + 1) / (n + 1) : s.indexOf(x) / (n - 1);
    else { const f = (x - s[i - 1]) / (s[i] - s[i - 1]); r = exc ? (i + f) / (n + 1) : (i - 1 + f) / (n - 1); }
    const p = 10 ** sig; return Math.floor(r * p) / p;
  }
  function cov(a, ddof) { const [x, y] = pairs(a[0], a[1]); if (x.length < 1 + ddof) return E.div; const mx = mean(x), my = mean(y); return x.reduce((s, v, i) => s + (v - mx) * (y[i] - my), 0) / (x.length - ddof); }
  // moindres carrés : y (vecteur), x (colonnes ou lignes de variables)
  function design(yA, xA) {
    const y = flatVals([yA]).map((v) => (typeof v === "number" ? v : NaN)); const n = y.length; if (!n || y.some(Number.isNaN)) return null;
    let X2;
    if (xA === undefined || xA === null) X2 = y.map((_, i) => [i + 1]);
    else { const r = rows(xA).map((q) => q.map((v) => (typeof v === "number" ? v : NaN))); if (r.length === n) X2 = r; else if (r[0]?.length === n) X2 = r[0].map((_, j) => r.map((q) => q[j])); else return null; }
    if (X2.some((q) => q.some(Number.isNaN))) return null;
    return { y, X: X2 };
  }
  function solve(X2, y, konst) {
    const k = X2[0].length, p = k + (konst ? 1 : 0), A = Array.from({ length: p }, () => new Array(p).fill(0)), B = new Array(p).fill(0);
    X2.forEach((xr, i) => { const v = konst ? [...xr, 1] : xr; for (let a = 0; a < p; a++) { B[a] += v[a] * y[i]; for (let b = 0; b < p; b++) A[a][b] += v[a] * v[b]; } });
    const inv = invert(A); if (!inv) return null; return { beta: inv.map((r) => r.reduce((s, v, j) => s + v * B[j], 0)), inv, p };
  }
  function linest(a, log) {
    const d = design(a[0], a[1]); if (!d) return E.val; const konst = a[2] === undefined || truthy(c0(a[2])) !== false, stats = a[3] !== undefined && truthy(c0(a[3])) === true;
    const y = log ? d.y.map(Math.log) : d.y; if (log && y.some((v) => !Number.isFinite(v))) return E.num;
    const s = solve(d.X, y, konst); if (!s) return E.num; const k = d.X[0].length, n = y.length;
    const coef = s.beta.slice(0, k).reverse(), b = konst ? s.beta[k] : 0;
    const out = [[...coef, konst ? b : 0].map((v) => (log ? Math.exp(v) : v))];
    if (stats) {
      const pred = d.X.map((xr) => xr.reduce((t, v, j) => t + v * s.beta[j], konst ? b : 0)), sse = y.reduce((t, v, i) => t + (v - pred[i]) ** 2, 0), my = mean(y);
      const sst = konst ? y.reduce((t, v) => t + (v - my) ** 2, 0) : y.reduce((t, v) => t + v * v, 0), df = n - s.p, ssr = sst - sse, r2 = sst ? ssr / sst : 0, sey = df > 0 ? Math.sqrt(sse / df) : 0;
      const se = s.inv.map((r, i) => sey * Math.sqrt(Math.max(0, r[i])));
      const seRow = [...se.slice(0, k).reverse(), konst ? se[k] : 0];
      out.push(seRow); out.push([r2, sey, ...new Array(k - 1).fill(E.na)]); out.push([df > 0 && sse ? (ssr / k) / (sse / df) : E.na, df, ...new Array(k - 1).fill(E.na)]); out.push([ssr, sse, ...new Array(k - 1).fill(E.na)]);
      while (out[1].length < k + 1) out[1].push(E.na);
      for (let i = 2; i < out.length; i++) while (out[i].length < k + 1) out[i].push(E.na);
    }
    return arr(out);
  }
  function trend(a, log) {
    const d = design(a[0], a[1]); if (!d) return E.val; const konst = a[3] === undefined || truthy(c0(a[3])) !== false; const y = log ? d.y.map(Math.log) : d.y;
    const s = solve(d.X, y, konst); if (!s) return E.num; const k = d.X[0].length;
    let nx = a[2] === undefined ? d.X : (() => { const r = rows(a[2]).map((q) => q.map(num)); return r[0].length === k ? r : r[0].map((_, j) => r.map((q) => q[j])); })();
    if (a[2] !== undefined && k === 1) nx = rows(a[2]).flat().map((v) => [num(v)]);
    const keepShape = a[2] === undefined ? d.y.length : null;
    const res = nx.map((xr) => { const v = xr.reduce((t, q, j) => t + q * s.beta[j], konst ? s.beta[k] : 0); return log ? Math.exp(v) : v; });
    void keepShape; return col(res);
  }

  // ----- lois de probabilité -----
  const cumf = (v) => truthy(v) === true;
  Object.assign(X, {
    "NORM.DIST": F((x, m, s, cum) => (s <= 0 ? E.num : cum ? M.normCdf((x - m) / s) : M.normPdf((x - m) / s) / s)),
    "NORM.S.DIST": F((z, cum = 1) => (cum ? M.normCdf(z) : M.normPdf(z))), NORMSDIST: F((z) => M.normCdf(z)),
    "NORM.INV": F((p, m, s) => (s <= 0 || p <= 0 || p >= 1 ? E.num : m + s * M.normInv(p))), "NORM.S.INV": F((p) => (p <= 0 || p >= 1 ? E.num : M.normInv(p))),
    "LOGNORM.DIST": F((x, m, s, cum) => (x <= 0 || s <= 0 ? E.num : cum ? M.normCdf((Math.log(x) - m) / s) : M.normPdf((Math.log(x) - m) / s) / (s * x))), LOGNORMDIST: F((x, m, s) => (x <= 0 || s <= 0 ? E.num : M.normCdf((Math.log(x) - m) / s))),
    "LOGNORM.INV": F((p, m, s) => (s <= 0 || p <= 0 || p >= 1 ? E.num : Math.exp(m + s * M.normInv(p)))),
    "GAMMA.DIST": F((x, a, b, cum) => (x < 0 || a <= 0 || b <= 0 ? E.num : cum ? M.gammaCdf(x, a, b) : M.gammaPdf(x, a, b))), "GAMMA.INV": F((p, a, b) => (a <= 0 || b <= 0 ? E.num : M.invert((x) => M.gammaCdf(x, a, b), p, 0, Infinity))),
    "BETA.DIST": F((x, a, b, cum, lo = 0, hi = 1) => { if (a <= 0 || b <= 0 || x < lo || x > hi || lo >= hi) return E.num; const z = (x - lo) / (hi - lo); return cum ? M.betaI(z, a, b) : M.betaPdf(z, a, b) / (hi - lo); }),
    BETADIST: F((x, a, b, lo = 0, hi = 1) => { if (a <= 0 || b <= 0 || x < lo || x > hi || lo >= hi) return E.num; return M.betaI((x - lo) / (hi - lo), a, b); }),
    "BETA.INV": F((p, a, b, lo = 0, hi = 1) => (a <= 0 || b <= 0 ? E.num : lo + (hi - lo) * M.invert((x) => M.betaI(x, a, b), p, 0, 1))),
    "T.DIST": F((x, v, cum) => (v < 1 ? E.num : cum ? M.tCdf(x, intg(v)) : M.tPdf(x, intg(v)))), "T.DIST.2T": F((x, v) => (v < 1 || x < 0 ? E.num : 2 * (1 - M.tCdf(x, intg(v))))), "T.DIST.RT": F((x, v) => (v < 1 ? E.num : 1 - M.tCdf(x, intg(v)))),
    TDIST: F((x, v, t) => (v < 1 || x < 0 || (t !== 1 && t !== 2) ? E.num : t * (1 - M.tCdf(x, intg(v))))),
    "T.INV": F((p, v) => (v < 1 || p <= 0 || p >= 1 ? E.num : M.invert((x) => M.tCdf(x, intg(v)), p, -Infinity, Infinity))), "T.INV.2T": F((p, v) => (v < 1 || p <= 0 || p > 1 ? E.num : -M.invert((x) => M.tCdf(x, intg(v)), p / 2, -Infinity, Infinity))),
    TINV: F((p, v) => (v < 1 || p <= 0 || p > 1 ? E.num : -M.invert((x) => M.tCdf(x, intg(v)), p / 2, -Infinity, Infinity))),
    "CHISQ.DIST": F((x, k, cum) => (x < 0 || k < 1 ? E.num : cum ? M.chiCdf(x, intg(k)) : M.chiPdf(x, intg(k)))), "CHISQ.DIST.RT": F((x, k) => (x < 0 || k < 1 ? E.num : 1 - M.chiCdf(x, intg(k)))), CHIDIST: F((x, k) => (x < 0 || k < 1 ? E.num : 1 - M.chiCdf(x, intg(k)))),
    "CHISQ.INV": F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), p, 0, Infinity))), "CHISQ.INV.RT": F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), 1 - p, 0, Infinity))), CHIINV: F((p, k) => (k < 1 ? E.num : M.invert((x) => M.chiCdf(x, intg(k)), 1 - p, 0, Infinity))),
    "F.DIST": F((x, d1, d2, cum) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : cum ? M.fCdf(x, intg(d1), intg(d2)) : M.fPdf(x, intg(d1), intg(d2)))), "F.DIST.RT": F((x, d1, d2) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : 1 - M.fCdf(x, intg(d1), intg(d2)))), FDIST: F((x, d1, d2) => (x < 0 || d1 < 1 || d2 < 1 ? E.num : 1 - M.fCdf(x, intg(d1), intg(d2)))),
    "F.INV": F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), p, 0, Infinity))), "F.INV.RT": F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), 1 - p, 0, Infinity))), FINV: F((p, d1, d2) => (d1 < 1 || d2 < 1 ? E.num : M.invert((x) => M.fCdf(x, intg(d1), intg(d2)), 1 - p, 0, Infinity))),
    "BINOM.DIST": F((k, n, p, cum) => { k = intg(k); n = intg(n); return k < 0 || k > n || p < 0 || p > 1 ? E.num : cum ? M.binomCdf(k, n, p) : M.binomPmf(k, n, p); }),
    "BINOM.INV": F((n, p, al) => { n = intg(n); if (n < 0 || p < 0 || p > 1 || al < 0 || al > 1) return E.num; for (let k = 0; k <= n; k++) if (M.binomCdf(k, n, p) >= al) return k; return n; }),
    "POISSON.DIST": F((k, m, cum) => { k = intg(k); return k < 0 || m < 0 ? E.num : cum ? M.poissonCdf(k, m) : M.poissonPmf(k, m); }),
    "EXPON.DIST": F((x, l, cum) => (x < 0 || l <= 0 ? E.num : cum ? 1 - Math.exp(-l * x) : l * Math.exp(-l * x))),
    "WEIBULL.DIST": F((x, a, b, cum) => (x < 0 || a <= 0 || b <= 0 ? E.num : cum ? 1 - Math.exp(-((x / b) ** a)) : (a / b ** a) * x ** (a - 1) * Math.exp(-((x / b) ** a)))),
    "HYPGEOM.DIST": F((k, n, K, Nn, cum) => { k = intg(k); n = intg(n); K = intg(K); Nn = intg(Nn); if (k < 0 || n < 0 || K < 0 || Nn < 1 || n > Nn || K > Nn || k > Math.min(n, K) || k < Math.max(0, n + K - Nn)) return E.num; const pm = (i) => Math.exp(lc(K, i) + lc(Nn - K, n - i) - lc(Nn, n)); if (!cum) return pm(k); let s = 0; for (let i = 0; i <= k; i++) if (i >= Math.max(0, n + K - Nn)) s += pm(i); return s; }),
    "NEGBINOM.DIST": F((f, s, p, cum) => { f = intg(f); s = intg(s); if (f < 0 || s < 1 || p <= 0 || p >= 1) return E.num; const pm = (i) => Math.exp(lc(i + s - 1, s - 1) + s * Math.log(p) + i * Math.log(1 - p)); if (!cum) return pm(f); let t = 0; for (let i = 0; i <= f; i++) t += pm(i); return t; }),
    "CONFIDENCE.NORM": F((al, sd, n) => (al <= 0 || al >= 1 || sd <= 0 || n < 1 ? E.num : -M.normInv(al / 2) * sd / Math.sqrt(intg(n)))),
    "CONFIDENCE.T": F((al, sd, n) => (al <= 0 || al >= 1 || sd <= 0 || n < 2 ? E.num : -M.invert((x) => M.tCdf(x, intg(n) - 1), al / 2, -Infinity, Infinity) * sd / Math.sqrt(intg(n)))),
    FISHER: F((x) => (Math.abs(x) >= 1 ? E.num : Math.atanh(x))), FISHERINV: F((y) => Math.tanh(y)), GAUSS: F((z) => M.normCdf(z) - 0.5), PHI: F((z) => M.normPdf(z)),
    ERF: F((lo, hi) => (hi === undefined ? M.erf(lo) : M.erf(hi) - M.erf(lo))), "ERF.PRECISE": F((x) => M.erf(x)), ERFC: F((x) => M.erfc(x)), "ERFC.PRECISE": F((x) => M.erfc(x)),
    "Z.TEST": (a) => { const v = vals(a[0]), x = N(a[1]); if (isErr(v)) return v; if (isErr(x)) return x; const sd = a[2] === undefined ? Math.sqrt(v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1)) : N(a[2]); if (!sd || isErr(sd)) return E.div; return 1 - M.normCdf((mean(v) - x) / (sd / Math.sqrt(v.length))); },
    "T.TEST": (a) => {
      const A = vals(a[0]), B = vals(a[1]), tails = N(a[2]), type = N(a[3]); if (isErr(A)) return A; if (isErr(B)) return B; if (![1, 2].includes(tails) || ![1, 2, 3].includes(type)) return E.num;
      const va = (v) => v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1); let t, df;
      if (type === 1) { if (A.length !== B.length) return E.na; const d = A.map((q, i) => q - B[i]); t = mean(d) / Math.sqrt(va(d) / d.length); df = d.length - 1; }
      else if (type === 2) { df = A.length + B.length - 2; const sp = ((A.length - 1) * va(A) + (B.length - 1) * va(B)) / df; t = (mean(A) - mean(B)) / Math.sqrt(sp * (1 / A.length + 1 / B.length)); }
      else { const s1 = va(A) / A.length, s2 = va(B) / B.length; t = (mean(A) - mean(B)) / Math.sqrt(s1 + s2); df = (s1 + s2) ** 2 / (s1 ** 2 / (A.length - 1) + s2 ** 2 / (B.length - 1)); }
      if (!Number.isFinite(t)) return E.div; const p = betaTail(Math.abs(t), df); return tails === 1 ? p / 2 : p;
    },
    "F.TEST": (a) => { const A = vals(a[0]), B = vals(a[1]); if (isErr(A)) return A; if (isErr(B)) return B; if (A.length < 2 || B.length < 2) return E.div; const va = (v) => v.reduce((s, q) => s + (q - mean(v)) ** 2, 0) / (v.length - 1); const f = va(A) / va(B); if (!Number.isFinite(f)) return E.div; const p = M.fCdf(f, A.length - 1, B.length - 1); return 2 * Math.min(p, 1 - p); },
    "CHISQ.TEST": (a) => { const O = rows(a[0]).flat().map(num), Ex = rows(a[1]).flat().map(num); if (O.length !== Ex.length || O.some(isErr) || Ex.some(isErr)) return E.na; const r = rows(a[0]), df = r.length > 1 && r[0].length > 1 ? (r.length - 1) * (r[0].length - 1) : O.length - 1; if (df < 1) return E.div; const chi = O.reduce((s, o, i) => s + (o - Ex[i]) ** 2 / Ex[i], 0); return 1 - M.chiCdf(chi, df); },
  });
  const lc = (n, k) => M.lgamma(n + 1) - M.lgamma(k + 1) - M.lgamma(n - k + 1);
  const betaTail = (t, df) => M.betaI(df / (df + t * t), df / 2, 0.5);
  for (const [a, b] of [["NORMDIST", "NORM.DIST"], ["NORMINV", "NORM.INV"], ["NORMSINV", "NORM.S.INV"], ["GAMMADIST", "GAMMA.DIST"], ["GAMMAINV", "GAMMA.INV"], ["BETAINV", "BETA.INV"], ["LOGINV", "LOGNORM.INV"], ["BINOMDIST", "BINOM.DIST"], ["CRITBINOM", "BINOM.INV"], ["POISSON", "POISSON.DIST"], ["EXPONDIST", "EXPON.DIST"], ["WEIBULL", "WEIBULL.DIST"], ["HYPGEOMDIST", "HYPGEOM.DIST"], ["NEGBINOMDIST", "NEGBINOM.DIST"], ["CONFIDENCE", "CONFIDENCE.NORM"], ["ZTEST", "Z.TEST"], ["TTEST", "T.TEST"], ["FTEST", "F.TEST"], ["CHITEST", "CHISQ.TEST"]]) X[a] = X[b];
  X.HYPGEOMDIST = F((k, n, K, Nn) => X["HYPGEOM.DIST"]([k, n, K, Nn, false]));
  X.NEGBINOMDIST = F((f, s, p) => X["NEGBINOM.DIST"]([f, s, p, false]));

  // ----- finance -----
  const pmtF = (r, n, pv, fv, t) => (r === 0 ? -(pv + fv) / n : -(r * (fv + pv * (1 + r) ** n)) / ((1 + r * t) * ((1 + r) ** n - 1)));
  const fvF = (r, n, pmt, pv, t) => (r === 0 ? -(pv + pmt * n) : -(pv * (1 + r) ** n + pmt * (1 + r * t) * ((1 + r) ** n - 1) / r));
  const ipmtF = (r, per, n, pv, fv, t) => { const pm = pmtF(r, n, pv, fv, t); if (per === 1) return t ? 0 : -pv * r; return t ? (fvF(r, per - 2, pm, pv, 1) - pm) * r : fvF(r, per - 1, pm, pv, 0) * r; };
  Object.assign(X, {
    NPER: F((r, pm, pv, fv = 0, t = 0) => { if (r === 0) return pm === 0 ? E.num : -(pv + fv) / pm; const a = pm * (1 + r * t) - fv * r, b = pv * r + pm * (1 + r * t); return a / b <= 0 ? E.num : Math.log(a / b) / Math.log(1 + r); }),
    RATE: F((n, pm, pv, fv = 0, t = 0, g = 0.1) => { let r = g; for (let i = 0; i < 100; i++) { const f = (x) => (x === 0 ? pv + pm * n + fv : pv * (1 + x) ** n + pm * (1 + x * t) * ((1 + x) ** n - 1) / x + fv); const y = f(r), d = (f(r + 1e-7) - y) / 1e-7; if (!d) break; const nr = r - y / d; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } return E.num; }),
    IPMT: F((r, per, n, pv, fv = 0, t = 0) => (per < 1 || per > n ? E.num : ipmtF(r, per, n, pv, fv, t))),
    PPMT: F((r, per, n, pv, fv = 0, t = 0) => (per < 1 || per > n ? E.num : pmtF(r, n, pv, fv, t) - ipmtF(r, per, n, pv, fv, t))),
    CUMIPMT: F((r, n, pv, s, e, t) => { if (r <= 0 || n <= 0 || pv <= 0 || s < 1 || e < s || e > n) return E.num; let sum = 0; for (let p = s; p <= e; p++) sum += ipmtF(r, p, n, pv, 0, t); return sum; }),
    CUMPRINC: F((r, n, pv, s, e, t) => { if (r <= 0 || n <= 0 || pv <= 0 || s < 1 || e < s || e > n) return E.num; let sum = 0; const pm = pmtF(r, n, pv, 0, t); for (let p = s; p <= e; p++) sum += pm - ipmtF(r, p, n, pv, 0, t); return sum; }),
    SLN: F((c, s, l) => (l === 0 ? E.div : (c - s) / l)), SYD: F((c, s, l, p) => (l <= 0 || p < 1 || p > l ? E.num : (c - s) * (l - p + 1) * 2 / (l * (l + 1)))),
    DB: F((c, s, l, p, mo = 12) => { if (c < 0 || s < 0 || l <= 0 || p < 1 || mo < 1 || mo > 12) return E.num; const rate = Math.round((1 - (s / c) ** (1 / l)) * 1000) / 1000; let tot = 0, d = 0; for (let i = 1; i <= Math.min(p, l + 1); i++) { d = i === 1 ? c * rate * mo / 12 : i === l + 1 ? (c - tot) * rate * (12 - mo) / 12 : (c - tot) * rate; tot += d; } return d; }),
    DDB: F((c, s, l, p, f = 2) => { if (c < 0 || s < 0 || l <= 0 || p < 1 || p > l || f <= 0) return E.num; let tot = 0, d = 0; for (let i = 1; i <= p; i++) { d = Math.min((c - tot) * (f / l), Math.max(0, c - s - tot)); tot += d; } return d; }),
    MIRR: (a) => { const v = vals(a[0]), fr = N(a[1]), rr = N(a[2]); if (isErr(v)) return v; if (isErr(fr)) return fr; if (isErr(rr)) return rr; const n = v.length; const pos = v.map((x) => Math.max(x, 0)), neg = v.map((x) => Math.min(x, 0)); const npvf = (r, w) => w.reduce((s, x, i) => s + x / (1 + r) ** i, 0); if (!pos.some((x) => x > 0) || !neg.some((x) => x < 0)) return E.div; return ((-npvf(rr, pos) * (1 + rr) ** n) / (npvf(fr, neg) * (1 + fr))) ** (1 / (n - 1)) - 1; },
    XNPV: (a) => { const r = N(a[0]), v = vals(a[1]), d = vals(a[2]); if (isErr(r)) return r; if (isErr(v)) return v; if (isErr(d)) return d; if (v.length !== d.length) return E.num; return v.reduce((s, x, i) => s + x / (1 + r) ** ((d[i] - d[0]) / 365), 0); },
    XIRR: (a) => { const v = vals(a[0]), d = vals(a[1]); if (isErr(v)) return v; if (isErr(d)) return d; if (v.length !== d.length || !v.some((x) => x > 0) || !v.some((x) => x < 0)) return E.num; let r = a[2] === undefined ? 0.1 : N(a[2]); const f = (x) => v.reduce((s, q, i) => s + q / (1 + x) ** ((d[i] - d[0]) / 365), 0); for (let i = 0; i < 200; i++) { const y = f(r), dy = (f(r + 1e-7) - y) / 1e-7; if (!dy) break; const nr = r - y / dy; if (!Number.isFinite(nr) || nr <= -1) return E.num; if (Math.abs(nr - r) < 1e-10) return nr; r = nr; } return E.num; },
    EFFECT: F((r, n) => (r <= 0 || n < 1 ? E.num : (1 + r / intg(n)) ** intg(n) - 1)), NOMINAL: F((r, n) => (r <= 0 || n < 1 ? E.num : intg(n) * ((1 + r) ** (1 / intg(n)) - 1))),
    ISPMT: F((r, per, n, pv) => -pv * r * (1 - per / n)),
    FVSCHEDULE: (a) => { const p = N(a[0]), s = vals(a[1]); if (isErr(p)) return p; if (isErr(s)) return s; return s.reduce((t, r) => t * (1 + r), p); },
    PDURATION: F((r, pv, fv) => (r <= 0 || pv <= 0 || fv <= 0 ? E.num : Math.log(fv / pv) / Math.log(1 + r))), RRI: F((n, pv, fv) => (n <= 0 || pv === 0 ? E.num : (fv / pv) ** (1 / n) - 1)),
    DOLLARDE: F((d, f) => { f = intg(f); if (f < 0) return E.num; if (f === 0) return E.div; const s = Math.sign(d), a = Math.abs(d), i = Math.floor(a), fr = (a - i) * 10 ** Math.ceil(Math.log10(f)); return s * (i + fr / f); }),
    DOLLARFR: F((d, f) => { f = intg(f); if (f < 0) return E.num; if (f === 0) return E.div; const s = Math.sign(d), a = Math.abs(d), i = Math.floor(a); return s * (i + (a - i) * f / 10 ** Math.ceil(Math.log10(f))); }),
  });

  // ----- dates -----
  const parts = (n) => { const d = fromSerial(n); return { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() }; };
  const isLeap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
  const dim = (y, m) => [31, isLeap(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  const days360 = (s, e, eu) => { const a = parts(s), b = parts(e); let d1 = a.d, d2 = b.d; if (eu) { d1 = Math.min(d1, 30); d2 = Math.min(d2, 30); } else { const lastA = a.d === dim(a.y, a.m); if (lastA) d1 = 30; if (d2 === 31 && d1 >= 30) d2 = 30; } return (b.y - a.y) * 360 + (b.m - a.m) * 30 + (d2 - d1); };
  const weekendMask = (w) => { if (w === undefined) return [0, 6]; if (typeof w === "string") { if (!/^[01]{7}$/.test(w)) return null; return [...w].map((c, i) => (c === "1" ? (i + 1) % 7 : -1)).filter((x) => x >= 0); } const T = { 1: [6, 0], 2: [0, 1], 3: [1, 2], 4: [2, 3], 5: [3, 4], 6: [4, 5], 7: [5, 6], 11: [0], 12: [1], 13: [2], 14: [3], 15: [4], 16: [5], 17: [6] }; return T[w] || null; };
  const intlWork = (n, wk, hol) => !wk.includes(fromSerial(n).getDay()) && !hol.has(n);
  const holSet = (x) => new Set(x === undefined ? [] : flatVals([x]).filter((v) => typeof v === "number").map(Math.floor));
  Object.assign(X, {
    DAYS360: F((s, e, m = 0) => days360(Math.floor(s), Math.floor(e), !!m)),
    YEARFRAC: F((s, e, b = 0) => {
      s = Math.floor(s); e = Math.floor(e); if (s > e) [s, e] = [e, s]; b = intg(b);
      if (b === 0) return days360(s, e, false) / 360; if (b === 4) return days360(s, e, true) / 360; if (b === 2) return (e - s) / 360; if (b === 3) return (e - s) / 365; if (b !== 1) return E.num;
      const A = parts(s), B = parts(e); if (A.y === B.y) return (e - s) / (isLeap(A.y) ? 366 : 365);
      let tot = 0; for (let y = A.y; y <= B.y; y++) tot += isLeap(y) ? 366 : 365; return (e - s) / (tot / (B.y - A.y + 1));
    }),
    TIMEVALUE: scalar((t) => { const m = /(\d{1,2}):(\d{2})(?::(\d{2}(?:[.,]\d+)?))?\s*([AaPp][Mm])?/.exec(str(t)); if (!m) return E.val; let hh = +m[1]; const ap = m[4]?.toUpperCase(); if (ap === "PM" && hh < 12) hh += 12; if (ap === "AM" && hh === 12) hh = 0; if (hh > 23 || +m[2] > 59) return E.val; return (hh * 3600 + +m[2] * 60 + parseFloat((m[3] || "0").replace(",", "."))) / 86400; }),
    "NETWORKDAYS.INTL": (a) => { const s = Math.floor(N(a[0])), e = Math.floor(N(a[1])); if (Number.isNaN(s) || Number.isNaN(e)) return E.val; const wk = weekendMask(a[2] === undefined ? undefined : c0(a[2])); if (!wk) return E.num; const hol = holSet(a[3]); let n = 0; for (let d = Math.min(s, e); d <= Math.max(s, e); d++) if (intlWork(d, wk, hol)) n++; return s <= e ? n : -n; },
    "WORKDAY.INTL": (a) => { let d = Math.floor(N(a[0])), k = N(a[1]); if (isErr(k) || Number.isNaN(d)) return E.val; const wk = weekendMask(a[2] === undefined ? undefined : c0(a[2])); if (!wk) return E.num; const hol = holSet(a[3]), st = k < 0 ? -1 : 1; k = Math.abs(k); let guard = 0; while (k > 0 && guard++ < 1e5) { d += st; if (intlWork(d, wk, hol)) k--; } return d; },
  });

  // ----- texte -----
  const delims = (d) => flatVals([d]).map(str).filter((x) => x !== "");
  const findDelim = (t, ds, from, ci) => { let best = -1, bl = 0; const T = ci ? t.toLowerCase() : t; for (const d of ds) { const i = T.indexOf(ci ? d.toLowerCase() : d, from); if (i >= 0 && (best < 0 || i < best)) { best = i; bl = d.length; } } return best < 0 ? null : { i: best, l: bl }; };
  const splitBy = (t, ds, ci) => { const out = []; let p = 0; for (;;) { const f = findDelim(t, ds, p, ci); if (!f) { out.push(t.slice(p)); break; } out.push(t.slice(p, f.i)); p = f.i + f.l; } return out; };
  const textCut = (before) => (a) => {
    const t = str(c0(a[0])), ds = delims(a[1]), n = a[2] === undefined ? 1 : N(a[2]), ci = N(a[3], 0) === 1, me = N(a[4], 0) === 1, nf = a[5];
    if (!ds.length) return before ? "" : t; if (!n || isErr(n)) return E.val;
    const pos = []; { let p = 0; for (;;) { const f = findDelim(t, ds, p, ci); if (!f) break; pos.push(f); p = f.i + Math.max(1, f.l); } }
    const idx = n > 0 ? n - 1 : pos.length + n; const hit = pos[idx];
    if (!hit) { if (me && Math.abs(n) === pos.length + 1) return before ? t : ""; return nf !== undefined ? nf : E.na; }
    return before ? t.slice(0, hit.i) : t.slice(hit.i + hit.l);
  };
  const rx = (pat, fl) => { try { return new RegExp(str(pat), fl); } catch { return null; } };
  Object.assign(X, {
    TEXTBEFORE: textCut(true), TEXTAFTER: textCut(false),
    TEXTSPLIT: (a) => {
      const t = str(c0(a[0])), cd = delims(a[1]), rd = a[2] === undefined ? [] : delims(a[2]), ign = a[3] !== undefined && truthy(c0(a[3])) === true, ci = N(a[4], 0) === 1, pad = a[5] === undefined ? E.na : c0(a[5]);
      let rs = rd.length ? splitBy(t, rd, ci) : [t]; let g = rs.map((r) => (cd.length ? splitBy(r, cd, ci) : [r]));
      if (ign) { g = g.map((r) => r.filter((x) => x !== "")).filter((r) => r.length); }
      const w = Math.max(...g.map((r) => r.length), 1); return arr(g.map((r) => [...r, ...new Array(w - r.length).fill(pad)]));
    },
    FIXED: scalar((n, d, nc) => { const v = num(n), dec = d === undefined ? 2 : num(d); if (isErr(v)) return v; if (isErr(dec)) return dec; const r = Math.round(v * 10 ** Math.max(dec, 0)) / 10 ** Math.max(dec, 0); return r.toLocaleString("fr-FR", { minimumFractionDigits: Math.max(dec, 0), maximumFractionDigits: Math.max(dec, 0), useGrouping: !(nc !== undefined && truthy(nc) === true) }); }),
    DOLLAR: scalar((n, d) => { const v = num(n), dec = d === undefined ? 2 : num(d); if (isErr(v)) return v; return v.toLocaleString("fr-FR", { minimumFractionDigits: Math.max(dec, 0), maximumFractionDigits: Math.max(dec, 0) }) + " €"; }),
    UNICODE: scalar((t) => { const s = str(t); return s ? s.codePointAt(0) : E.val; }), ASC: scalar((t) => str(t)), DBCS: scalar((t) => str(t)),
    VALUETOTEXT: scalar((v) => str(v)), ARRAYTOTEXT: (a) => rows(a[0]).map((r) => r.map(str).join(", ")).join("; "),
    REGEXTEST: scalar((t, p, f) => { const r = rx(p, f !== undefined && num(f) === 1 ? "i" : ""); return r ? r.test(str(t)) : E.val; }),
    REGEXEXTRACT: (a) => { const t = str(c0(a[0])), mode = N(a[2], 0), r = rx(c0(a[1]), (N(a[3], 0) === 1 ? "i" : "") + (mode === 1 ? "g" : "")); if (!r) return E.val; if (mode === 1) { const m = t.match(r); return m ? col(m) : E.na; } const m = r.exec(t); if (!m) return E.na; return mode === 2 ? row(m.slice(1)) : m[0]; },
    REGEXREPLACE: (a) => { const t = str(c0(a[0])), occ = N(a[3], 0), r = rx(c0(a[1]), (N(a[4], 0) === 1 ? "i" : "") + (occ === 0 ? "g" : "")); if (!r) return E.val; const rep = str(c0(a[2])).replace(/\$(\d+)/g, "$$$1"); if (occ <= 0) return t.replace(r, rep); let k = 0; return t.replace(new RegExp(r.source, r.flags.replace("g", "") + "g"), (m, ...g) => (++k === occ ? rep.replace(/\$(\d+)/g, (_, i) => g[+i - 1] ?? "") : m)); },
  });
  for (const [a, b] of [["LENB", "LEN"], ["LEFTB", "LEFT"], ["RIGHTB", "RIGHT"], ["MIDB", "MID"], ["FINDB", "FIND"], ["SEARCHB", "SEARCH"], ["REPLACEB", "REPLACE"]]) alias(a, b);

  // ----- information -----
  const errNum = { "#NULL!": 1, "#DIV/0!": 2, "#VALUE!": 3, "#REF!": 4, "#NAME?": 5, "#NUM!": 6, "#N/A": 7 };
  Object.assign(X, {
    ISREF: (a) => a[0] instanceof Rng && !!a[0].meta, TYPE: (a) => { const v = a[0]; if (v instanceof Rng && (v.h > 1 || v.w > 1) && !v.single) return 64; const x = c0(v); return isErr(x) ? 16 : typeof x === "number" ? 1 : typeof x === "boolean" ? 4 : typeof x === "string" ? 2 : 1; },
    "ERROR.TYPE": (a) => { const x = c0(a[0]); return isErr(x) ? errNum[x.code] || E.na : E.na; }, AREAS: () => 1, HYPERLINK: (a) => (a[1] !== undefined ? c0(a[1]) : c0(a[0])),
    SHEET: (a, ctx) => (a.length ? E.na : (ctx?.si ?? 0) + 1),
  });

  // ----- recherche et matrices -----
  const approx = (key, L) => { let lo = 0, hi = L.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (h.cmp(L[m], key) <= 0) { r = m; lo = m + 1; } else hi = m - 1; } return r; };
  Object.assign(X, {
    LOOKUP: (a) => {
      const key = c0(a[0]), lv = a[1]; let L, R; const rr = rows(lv);
      if (a[2] !== undefined) { L = rr.flat(); R = rows(a[2]).flat(); } else if (rr.length > rr[0].length) { L = rr.map((r) => r[0]); R = rr.map((r) => r[r.length - 1]); } else { L = rr[0]; R = rr[rr.length - 1]; }
      const i = approx(key, L); return i < 0 ? E.na : R[i] ?? E.na;
    },
    XMATCH: (a) => {
      const key = c0(a[0]), L = rows(a[1]).flat(), mode = N(a[2], 0), sm = N(a[3], 1); const idx = L.map((_, i) => i); if (sm < 0) idx.reverse();
      const eq = (v) => (mode === 2 && typeof key === "string" ? criterion(key)(v) : v != null && h.cmp(v, key) === 0);
      for (const i of idx) if (eq(L[i])) return i + 1;
      if (mode === 1 || mode === -1) { let best = -1; for (const i of idx) { const v = L[i]; if (v == null || typeof v !== typeof key) continue; const c = h.cmp(v, key); if ((mode === -1 && c < 0 && (best < 0 || h.cmp(v, L[best]) > 0)) || (mode === 1 && c > 0 && (best < 0 || h.cmp(v, L[best]) < 0))) best = i; } if (best >= 0) return best + 1; }
      return E.na;
    },
    VSTACK: (a) => { const out = []; const w = Math.max(...a.map((x) => rows(x)[0].length)); for (const x of a) for (const r of rows(x)) out.push([...r, ...new Array(w - r.length).fill(E.na)]); return arr(out); },
    HSTACK: (a) => { const hgt = Math.max(...a.map((x) => rows(x).length)); return arr(Array.from({ length: hgt }, (_, i) => a.flatMap((x) => { const r = rows(x); return r[i] ?? new Array(r[0].length).fill(E.na); }))); },
    TAKE: (a) => { const r = rows(a[0]), n = N(a[1]), m = a[2] === undefined ? undefined : N(a[2]); if (isErr(n)) return n; const sl = (v, k) => (k === undefined ? v : k >= 0 ? v.slice(0, k) : v.slice(k)); const o = sl(r, n).map((q) => sl(q, m)); return o.length && o[0].length ? arr(o) : E.val; },
    DROP: (a) => { const r = rows(a[0]), n = N(a[1], 0), m = N(a[2], 0); const dr = (v, k) => (k >= 0 ? v.slice(k) : v.slice(0, v.length + k)); const o = dr(r, n).map((q) => dr(q, m)); return o.length && o[0].length ? arr(o) : E.val; },
    CHOOSECOLS: (a) => { const r = rows(a[0]), w = r[0].length; const ix = a.slice(1).flatMap((x) => flatVals([x]).map(num)); if (ix.some((i) => isErr(i) || !i || Math.abs(i) > w)) return E.val; return arr(r.map((q) => ix.map((i) => q[i > 0 ? i - 1 : w + i]))); },
    CHOOSEROWS: (a) => { const r = rows(a[0]), n = r.length; const ix = a.slice(1).flatMap((x) => flatVals([x]).map(num)); if (ix.some((i) => isErr(i) || !i || Math.abs(i) > n)) return E.val; return arr(ix.map((i) => r[i > 0 ? i - 1 : n + i])); },
    TOCOL: (a) => { const ign = N(a[1], 0), byCol = a[2] !== undefined && truthy(c0(a[2])) === true; const r = rows(a[0]); let v = byCol ? r[0].flatMap((_, j) => r.map((q) => q[j])) : r.flat(); if (ign === 1 || ign === 3) v = v.filter((x) => x != null && x !== ""); if (ign === 2 || ign === 3) v = v.filter((x) => !isErr(x)); return col(v); },
    TOROW: (a) => { const ign = N(a[1], 0), byCol = a[2] !== undefined && truthy(c0(a[2])) === true; const r = rows(a[0]); let v = byCol ? r[0].flatMap((_, j) => r.map((q) => q[j])) : r.flat(); if (ign === 1 || ign === 3) v = v.filter((x) => x != null && x !== ""); if (ign === 2 || ign === 3) v = v.filter((x) => !isErr(x)); return row(v); },
    WRAPROWS: (a) => { const v = rows(a[0]).flat(), n = N(a[1]), pad = a[2] === undefined ? E.na : c0(a[2]); if (isErr(n) || n < 1) return E.num; const o = []; for (let i = 0; i < v.length; i += n) { const q = v.slice(i, i + n); while (q.length < n) q.push(pad); o.push(q); } return arr(o); },
    WRAPCOLS: (a) => { const v = rows(a[0]).flat(), n = N(a[1]), pad = a[2] === undefined ? E.na : c0(a[2]); if (isErr(n) || n < 1) return E.num; const k = Math.ceil(v.length / n); const o = Array.from({ length: n }, (_, i) => Array.from({ length: k }, (_, j) => (j * n + i < v.length ? v[j * n + i] : pad))); return arr(o); },
    EXPAND: (a) => { const r = rows(a[0]), R = N(a[1], r.length), C = a[2] === undefined ? r[0].length : N(a[2]), pad = a[3] === undefined ? E.na : c0(a[3]); if (R < r.length || C < r[0].length) return E.val; return arr(Array.from({ length: R }, (_, i) => Array.from({ length: C }, (_, j) => (r[i]?.[j] !== undefined ? r[i][j] : pad)))); },
  });

  // ----- ingénierie : conversions de base, bits, complexes -----
  const baseOut = (n, radix, pl, bits) => { // complément à deux sur 10 chiffres (40 bits pour la binaire : 10 chiffres)
    const lim = 2 ** bits; if (n < -lim / 2 || n >= lim / 2) return E.num; const v = n < 0 ? n + lim : n; let s = v.toString(radix).toUpperCase();
    if (pl !== undefined) { if (pl < 0 || pl < s.length) return n < 0 ? s : E.num; s = s.padStart(pl, "0"); } return s;
  };
  const baseIn = (t, radix, bits) => { const s = str(t).trim().toUpperCase(); if (s.length > 10 || !s) return s ? E.num : 0; const digs = "0123456789ABCDEF".slice(0, radix); if ([...s].some((c) => !digs.includes(c))) return E.num; let v = parseInt(s, radix); if (s.length === 10 && v >= 2 ** bits / 2) v -= 2 ** bits; return v; };
  const BITS = { 2: 10, 8: 30, 16: 40 };
  for (const [fromR, fromN] of [[2, "BIN"], [8, "OCT"], [10, "DEC"], [16, "HEX"]]) {
    for (const [toR, toN] of [[2, "BIN"], [8, "OCT"], [10, "DEC"], [16, "HEX"]]) {
      if (fromR === toR) continue;
      X[`${fromN}2${toN}`] = scalar((t, pl) => {
        const v = fromR === 10 ? (() => { const n = num(t); return isErr(n) ? n : Math.trunc(n); })() : baseIn(t, fromR, BITS[fromR]); if (isErr(v)) return v;
        if (toR === 10) return v; const p = pl === undefined ? undefined : num(pl); if (isErr(p)) return p;
        return baseOut(v, toR, p, BITS[toR]);
      });
    }
  }
  const bit = (f) => F((a, b) => (a < 0 || b < 0 || a >= 2 ** 48 || b >= 2 ** 48 || a !== intg(a) || b !== intg(b) ? E.num : Number(f(BigInt(a), BigInt(b)))));
  Object.assign(X, {
    BITAND: bit((a, b) => a & b), BITOR: bit((a, b) => a | b), BITXOR: bit((a, b) => a ^ b),
    BITLSHIFT: F((a, n) => (a < 0 || a >= 2 ** 48 || Math.abs(n) > 53 ? E.num : n >= 0 ? a * 2 ** n : Math.floor(a / 2 ** -n))), BITRSHIFT: F((a, n) => (a < 0 || a >= 2 ** 48 || Math.abs(n) > 53 ? E.num : n >= 0 ? Math.floor(a / 2 ** n) : a * 2 ** -n)),
    DELTA: F((a, b = 0) => (a === b ? 1 : 0)), GESTEP: F((a, s = 0) => (a >= s ? 1 : 0)),
  });
  const cx = (t) => { // "a+bi" -> {re, im, suf}
    if (typeof t === "number") return { re: t, im: 0, suf: "i" }; const s = str(t).replace(/\s/g, ""); if (!s) return { re: 0, im: 0, suf: "i" };
    const m = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)?(?:([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)?([ij]))?$/.exec(s); if (!m) return null;
    if (m[3]) { const im = m[2] === undefined ? (m[1] ? 0 : 1) : parseFloat(m[2]); if (m[2] === undefined && m[1] && /^[+-]?$/.test("")) return null; return { re: m[1] ? parseFloat(m[1]) : 0, im: m[2] === undefined && !m[1] ? 1 : m[2] === undefined ? 1 : im, suf: m[3] }; }
    const q = /^([+-]?(?:\d+\.?\d*|\.\d+)?)([ij])$/.exec(s); if (q) return { re: 0, im: q[1] === "" || q[1] === "+" ? 1 : q[1] === "-" ? -1 : parseFloat(q[1]), suf: q[2] };
    return { re: parseFloat(s), im: 0, suf: "i" };
  };
  const cstr = (re, im, suf = "i") => { const f = (v) => String(+v.toPrecision(15)); if (!im) return f(re); const ip = im === 1 ? "" : im === -1 ? "-" : f(im); return (re ? f(re) + (im > 0 ? "+" : "") : "") + ip + suf; };
  const cop = (f) => (a) => { const z = a.map((x) => cx(c0(x))); if (z.some((q) => !q)) return E.num; const r = f(z); return typeof r === "number" ? r : cstr(r.re, r.im, z[0].suf); };
  Object.assign(X, {
    COMPLEX: F((re, im, suf = "i") => (suf !== "i" && suf !== "j" ? E.val : cstr(re, im, suf))),
    IMREAL: cop(([z]) => z.re), IMAGINARY: cop(([z]) => z.im), IMABS: cop(([z]) => Math.hypot(z.re, z.im)), IMARGUMENT: cop(([z]) => (z.re === 0 && z.im === 0 ? E.div : Math.atan2(z.im, z.re))),
    IMCONJUGATE: cop(([z]) => ({ re: z.re, im: -z.im })), IMSUM: cop((z) => ({ re: z.reduce((s, q) => s + q.re, 0), im: z.reduce((s, q) => s + q.im, 0) })),
    IMSUB: cop(([a, b]) => ({ re: a.re - b.re, im: a.im - b.im })), IMPRODUCT: cop((z) => z.reduce((p, q) => ({ re: p.re * q.re - p.im * q.im, im: p.re * q.im + p.im * q.re }))),
    IMDIV: cop(([a, b]) => { const d = b.re ** 2 + b.im ** 2; return d ? { re: (a.re * b.re + a.im * b.im) / d, im: (a.im * b.re - a.re * b.im) / d } : E.num; }),
    IMSQRT: cop(([z]) => { const r = Math.hypot(z.re, z.im), a = Math.atan2(z.im, z.re); return { re: Math.sqrt(r) * Math.cos(a / 2), im: Math.sqrt(r) * Math.sin(a / 2) }; }),
    IMEXP: cop(([z]) => ({ re: Math.exp(z.re) * Math.cos(z.im), im: Math.exp(z.re) * Math.sin(z.im) })), IMLN: cop(([z]) => ({ re: Math.log(Math.hypot(z.re, z.im)), im: Math.atan2(z.im, z.re) })),
  });
  const UNITS = { m: ["l", 1], mi: ["l", 1609.344], in: ["l", 0.0254], ft: ["l", 0.3048], yd: ["l", 0.9144], km: ["l", 1000], cm: ["l", 0.01], mm: ["l", 0.001], Nmi: ["l", 1852],
    g: ["m", 1], kg: ["m", 1000], lbm: ["m", 453.59237], ozm: ["m", 28.349523125], mg: ["m", 0.001], sg: ["m", 14593.9029372],
    sec: ["t", 1], s: ["t", 1], min: ["t", 60], hr: ["t", 3600], day: ["t", 86400], yr: ["t", 31557600],
    l: ["v", 1], L: ["v", 1], lt: ["v", 1], ml: ["v", 0.001], gal: ["v", 3.785411784], qt: ["v", 0.946352946], pt: ["v", 0.473176473], tsp: ["v", 0.00492892159375], tbs: ["v", 0.01478676478125], cup: ["v", 0.2365882365],
    J: ["e", 1], cal: ["e", 4.184], kJ: ["e", 1000], Wh: ["e", 3600], kWh: ["e", 3.6e6], BTU: ["e", 1055.05585262], eV: ["e", 1.602176634e-19],
    W: ["p", 1], kW: ["p", 1000], HP: ["p", 745.69987158227], N: ["f", 1], lbf: ["f", 4.4482216152605], dyn: ["f", 1e-5],
    Pa: ["pr", 1], kPa: ["pr", 1000], atm: ["pr", 101325], mmHg: ["pr", 133.322387415], bar: ["pr", 1e5], psi: ["pr", 6894.757293168], Torr: ["pr", 133.322368421],
    "m/s": ["sp", 1], "km/h": ["sp", 1 / 3.6], mph: ["sp", 0.44704], kn: ["sp", 0.514444444], ha: ["a", 10000], "m2": ["a", 1], acre: ["a", 4046.8564224] };
  X.CONVERT = scalar((v, f, t) => {
    const n = num(v); if (isErr(n)) return n; f = str(f); t = str(t); const T = { C: "C", F: "F", K: "K", kel: "K", cel: "C", fah: "F" };
    if (T[f] && T[t]) { const k = T[f] === "C" ? n + 273.15 : T[f] === "F" ? (n - 32) * 5 / 9 + 273.15 : n; return T[t] === "C" ? k - 273.15 : T[t] === "F" ? (k - 273.15) * 9 / 5 + 32 : k; }
    const a = UNITS[f], b = UNITS[t]; if (!a || !b || a[0] !== b[0]) return E.na; return n * a[1] / b[1];
  });

  // ----- fonctions de base de données (BD*) -----
  const dbRecords = (a) => {
    const t = rows(a[0]), hdr = t[0]; if (!hdr || t.length < 2) return null; const fld = c0(a[1]); let ci = typeof fld === "number" ? fld - 1 : hdr.findIndex((q) => str(q).toLowerCase() === str(fld).toLowerCase());
    if (ci < 0 || ci >= hdr.length) return null; const cr = rows(a[2]), ch = cr[0];
    const conds = cr.slice(1).filter((r) => r.some((x) => x != null && x !== ""));
    const ok = (rec) => !conds.length || conds.some((r) => r.every((cv, k) => { if (cv == null || cv === "") return true; const j = hdr.findIndex((q) => str(q).toLowerCase() === str(ch[k]).toLowerCase()); if (j < 0) return false; return criterion(typeof cv === "string" ? cv : cv)(rec[j]); }));
    return t.slice(1).filter(ok).map((r) => r[ci]);
  };
  const dbf = (f) => (a) => { const v = dbRecords(a); return v === null ? E.val : f(v); };
  const dn = (v) => v.filter((x) => typeof x === "number");
  Object.assign(X, {
    DSUM: dbf((v) => dn(v).reduce((s, x) => s + x, 0)), DCOUNT: dbf((v) => dn(v).length), DCOUNTA: dbf((v) => v.filter((x) => x != null && x !== "").length),
    DAVERAGE: dbf((v) => { const n = dn(v); return n.length ? mean(n) : E.div; }), DMAX: dbf((v) => { const n = dn(v); return n.length ? Math.max(...n) : 0; }), DMIN: dbf((v) => { const n = dn(v); return n.length ? Math.min(...n) : 0; }),
    DPRODUCT: dbf((v) => dn(v).reduce((s, x) => s * x, 1)), DGET: dbf((v) => (v.length === 0 ? E.val : v.length > 1 ? E.num : v[0])),
    DSTDEV: dbf((v) => { const n = dn(v); return n.length < 2 ? E.div : Math.sqrt(n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / (n.length - 1)); }), DSTDEVP: dbf((v) => { const n = dn(v); return n.length < 1 ? E.div : Math.sqrt(n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / n.length); }),
    DVAR: dbf((v) => { const n = dn(v); return n.length < 2 ? E.div : n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / (n.length - 1); }), DVARP: dbf((v) => { const n = dn(v); return n.length < 1 ? E.div : n.reduce((s, x) => s + (x - mean(n)) ** 2, 0) / n.length; }),
  });

  return X;
}

// Noms français des fonctions ajoutées (nom français → nom anglais).
export const EXTRA_FR = {
  DETERMAT: "MDETERM", INVERSEMAT: "MINVERSE", PRODUITMAT: "MMULT", "MATRICE.UNITAIRE": "MUNIT", ARABE: "ARABIC", "PLAFOND.MATH": "CEILING.MATH", "PLANCHER.MATH": "FLOOR.MATH", AGREGAT: "AGGREGATE", "RACINE.PI": "SQRTPI",
  "SOMME.X2MY2": "SUMX2MY2", "SOMME.X2PY2": "SUMX2PY2", "SOMME.XMY2": "SUMXMY2", "COEFFICIENT.ASYMETRIE": "SKEW", "COEFFICIENT.ASYMETRIE.P": "SKEW.P", KURTOSIS: "KURT", "ECART.MOYEN": "AVEDEV", "SOMME.CARRES.ECARTS": "DEVSQ",
  "MOYENNE.HARMONIQUE": "HARMEAN", "MOYENNE.GEOMETRIQUE": "GEOMEAN", "MOYENNE.REDUITE": "TRIMMEAN", "CENTREE.REDUITE": "STANDARDIZE", "CENTILE.INCLURE": "PERCENTILE.INC", "CENTILE.EXCLURE": "PERCENTILE.EXC",
  "QUARTILE.INCLURE": "QUARTILE.INC", "QUARTILE.EXCLURE": "QUARTILE.EXC", "RANG.POURCENTAGE": "PERCENTRANK", "RANG.POURCENTAGE.INCLURE": "PERCENTRANK.INC", "RANG.POURCENTAGE.EXCLURE": "PERCENTRANK.EXC", "MODE.MULTIPLE": "MODE.MULT",
  "COVARIANCE.PEARSON": "COVARIANCE.P", "COVARIANCE.STANDARD": "COVARIANCE.S", "ERREUR.TYPE.XY": "STEYX", "PREVISION.LINEAIRE": "FORECAST.LINEAR", FREQUENCE: "FREQUENCY", PROBABILITE: "PROB", DROITEREG: "LINEST", LOGREG: "LOGEST", TENDANCE: "TREND", CROISSANCE: "GROWTH",
  "LOI.NORMALE.N": "NORM.DIST", "LOI.NORMALE.STANDARD.N": "NORM.S.DIST", "LOI.NORMALE.INVERSE.N": "NORM.INV", "LOI.NORMALE.STANDARD.INVERSE.N": "NORM.S.INV", "LOI.NORMALE": "NORMDIST", "LOI.NORMALE.STANDARD": "NORMSDIST", "LOI.NORMALE.INVERSE": "NORMINV", "LOI.NORMALE.STANDARD.INVERSE": "NORMSINV",
  "LOI.LOGNORMALE.N": "LOGNORM.DIST", "LOI.LOGNORMALE.INVERSE.N": "LOGNORM.INV", "LOI.GAMMA.N": "GAMMA.DIST", LNGAMMA: "GAMMALN", "LOI.GAMMA.INVERSE.N": "GAMMA.INV", "LOI.BETA.N": "BETA.DIST", "BETA.INVERSE.N": "BETA.INV",
  "LOI.STUDENT.N": "T.DIST", "LOI.STUDENT.BILATERALE": "T.DIST.2T", "LOI.STUDENT.DROITE": "T.DIST.RT", "LOI.STUDENT.INVERSE.N": "T.INV", "LOI.STUDENT.INVERSE.BILATERALE": "T.INV.2T", "LOI.KHIDEUX.N": "CHISQ.DIST", "LOI.KHIDEUX.DROITE": "CHISQ.DIST.RT",
  "LOI.KHIDEUX.INVERSE": "CHISQ.INV", "LOI.KHIDEUX.INVERSE.DROITE": "CHISQ.INV.RT", "LOI.F.N": "F.DIST", "LOI.F.DROITE": "F.DIST.RT", "INVERSE.LOI.F.N": "F.INV", "INVERSE.LOI.F.DROITE": "F.INV.RT",
  "LOI.BINOMIALE.N": "BINOM.DIST", "LOI.BINOMIALE.INVERSE": "BINOM.INV", "LOI.POISSON.N": "POISSON.DIST", "LOI.EXPONENTIELLE.N": "EXPON.DIST", "LOI.WEIBULL.N": "WEIBULL.DIST", "LOI.HYPERGEOMETRIQUE.N": "HYPGEOM.DIST", "LOI.BINOMIALE.NEG.N": "NEGBINOM.DIST",
  "INTERVALLE.CONFIANCE.NORMAL": "CONFIDENCE.NORM", "INTERVALLE.CONFIANCE.STUDENT": "CONFIDENCE.T", "FISHER.INVERSE": "FISHERINV", "TEST.Z": "Z.TEST", "TEST.STUDENT": "T.TEST", "TEST.F": "F.TEST", "TEST.KHIDEUX": "CHISQ.TEST",
  NPM: "NPER", TAUX: "RATE", INTPER: "IPMT", PRINCPER: "PPMT", "CUMUL.INTER": "CUMIPMT", "CUMUL.PRINCPER": "CUMPRINC", AMORLIN: "SLN", AMORANN: "SYD", TRIM: "MIRR", "VAN.PAIEMENTS": "XNPV", "TRI.PAIEMENTS": "XIRR",
  "TAUX.EFFECTIF": "EFFECT", "TAUX.NOMINAL": "NOMINAL", "VC.PAIEMENTS": "FVSCHEDULE", "TAUX.INT.EQUIV": "RRI", "PRIX.DEC": "DOLLARDE", "PRIX.FRAC": "DOLLARFR",
  JOURS360: "DAYS360", "FRACTION.ANNEE": "YEARFRAC", TEMPSVAL: "TIMEVALUE", "NB.JOURS.OUVRES.INTL": "NETWORKDAYS.INTL", "SERIE.JOUR.OUVRE.INTL": "WORKDAY.INTL",
  "TEXTE.AVANT": "TEXTBEFORE", "TEXTE.APRES": "TEXTAFTER", "DIVISER.TEXTE": "TEXTSPLIT", CTXT: "FIXED", DEVISE: "DOLLAR", ESTREF: "ISREF", "TYPE.ERREUR": "ERROR.TYPE", FEUILLE: "SHEET",
  RECHERCHE: "LOOKUP", EQUIVX: "XMATCH", PRENDRE: "TAKE", EXCLURE: "DROP", "ASSEMB.V": "VSTACK", "ASSEMB.H": "HSTACK", CHOISIRCOLS: "CHOOSECOLS", CHOISIRLIGNES: "CHOOSEROWS", "EN.COLONNE": "TOCOL", "EN.LIGNE": "TOROW", DEVELOPPER: "EXPAND",
  REDUIRE: "REDUCE", BALAYER: "SCAN", PARLIGNE: "BYROW", PARCOL: "BYCOL", CREERTABLEAU: "MAKEARRAY",
  BINDEC: "BIN2DEC", BINHEX: "BIN2HEX", BINOCT: "BIN2OCT", DECBIN: "DEC2BIN", DECHEX: "DEC2HEX", DECOCT: "DEC2OCT", HEXBIN: "HEX2BIN", HEXDEC: "HEX2DEC", HEXOCT: "HEX2OCT", OCTBIN: "OCT2BIN", OCTDEC: "OCT2DEC", OCTHEX: "OCT2HEX",
  BITET: "BITAND", BITOU: "BITOR", BITOUEXCLUSIF: "BITXOR", BITDECALG: "BITLSHIFT", BITDECALD: "BITRSHIFT", "SUP.SEUIL": "GESTEP", COMPLEXE: "COMPLEX", "SOMME.COMPLEXES": "IMSUM", "MODULE.COMPLEXE": "IMABS", "PARTIE.REELLE": "IMREAL", "PARTIE.IMAGINAIRE": "IMAGINARY",
  "PRODUIT.COMPLEXE": "IMPRODUCT", "DIFFERENCE.COMPLEXE": "IMSUB", "QUOTIENT.COMPLEXE": "IMDIV", "CONJUGUE.COMPLEXE": "IMCONJUGATE", "ARGUMENT.COMPLEXE": "IMARGUMENT",
  BDSOMME: "DSUM", BDECARTYPEP: "DSTDEVP", BDVARP: "DVARP", BDNB: "DCOUNT", BDNBVAL: "DCOUNTA", BDMOYENNE: "DAVERAGE", BDMAX: "DMAX", BDMIN: "DMIN", BDLIRE: "DGET", BDPRODUIT: "DPRODUCT", BDECARTYPE: "DSTDEV", BDVAR: "DVAR",
};

```

<!-- FILE: frontend/src/sheet/fn_math.js sha256=48557cf5079bd3270557874cf276bd5cf4f89009c6ba9ec16f29121537bd41f1 -->
```javascript
// Fonctions spéciales et lois de probabilité (gamma, bêta, erreur, normale, Student, χ², Fisher, binomiale, Poisson…), sans dépendance.

export const lgamma = (x) => {
  if (x < 0.5) return Math.log(Math.PI / Math.abs(Math.sin(Math.PI * x))) - lgamma(1 - x);
  x -= 1;
  const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  let a = c[0]; const t = x + g + 0.5;
  for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
  return 0.5 * Math.log(2 * Math.PI) + (x + 0.5) * Math.log(t) - t + Math.log(a);
};
export const gammaFn = (x) => (x === Math.floor(x) && x > 0 && x < 171 ? Array.from({ length: x - 1 }, (_, i) => i + 1).reduce((a, b) => a * b, 1) : x < 0.5 ? Math.PI / (Math.sin(Math.PI * x) * gammaFn(1 - x)) : Math.exp(lgamma(x)));

// Gamma incomplète régularisée P(a, x)
export function gammaP(a, x) {
  if (x <= 0) return 0;
  if (x < a + 1) { let s = 1 / a, t = s; for (let n = 1; n < 500; n++) { t *= x / (a + n); s += t; if (Math.abs(t) < Math.abs(s) * 1e-16) break; } return s * Math.exp(-x + a * Math.log(x) - lgamma(a)); }
  return 1 - gammaQcf(a, x);
}
function gammaQcf(a, x) {
  const tiny = 1e-300; let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
  for (let i = 1; i < 500; i++) { const an = -i * (i - a); b += 2; d = an * d + b; if (Math.abs(d) < tiny) d = tiny; c = b + an / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break; }
  return Math.exp(-x + a * Math.log(x) - lgamma(a)) * h;
}
export const gammaQ = (a, x) => (x <= 0 ? 1 : x < a + 1 ? 1 - gammaP(a, x) : gammaQcf(a, x));

export const erf = (x) => (x < 0 ? -gammaP(0.5, x * x) : gammaP(0.5, x * x));
export const erfc = (x) => (x < 0 ? 1 + gammaP(0.5, x * x) : gammaQ(0.5, x * x));

// Bêta incomplète régularisée I_x(a, b)
export function betaI(x, a, b) {
  if (x <= 0) return 0; if (x >= 1) return 1;
  const bt = Math.exp(lgamma(a + b) - lgamma(a) - lgamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  const cf = (x2, a2, b2) => {
    const tiny = 1e-300; let c = 1, d = 1 - (a2 + b2) * x2 / (a2 + 1); if (Math.abs(d) < tiny) d = tiny; d = 1 / d; let h = d;
    for (let m = 1; m < 500; m++) {
      const m2 = 2 * m; let aa = m * (b2 - m) * x2 / ((a2 + m2 - 1) * (a2 + m2));
      d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; h *= d * c;
      aa = -(a2 + m) * (a2 + b2 + m) * x2 / ((a2 + m2) * (a2 + m2 + 1));
      d = 1 + aa * d; if (Math.abs(d) < tiny) d = tiny; c = 1 + aa / c; if (Math.abs(c) < tiny) c = tiny; d = 1 / d; const del = d * c; h *= del; if (Math.abs(del - 1) < 1e-16) break;
    }
    return h;
  };
  return x < (a + 1) / (a + b + 2) ? bt * cf(x, a, b) / a : 1 - bt * cf(1 - x, b, a) / b;
}

export const normCdf = (z) => 0.5 * erfc(-z / Math.SQRT2);
export const normPdf = (z) => Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI);
export function normInv(p) { // algorithme d'Acklam affiné par une étape de Halley
  if (p <= 0 || p >= 1) return NaN;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  let x;
  if (p < 0.02425) { const q = Math.sqrt(-2 * Math.log(p)); x = (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else if (p > 1 - 0.02425) { const q = Math.sqrt(-2 * Math.log(1 - p)); x = -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  else { const q = p - 0.5, r = q * q; x = (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1); }
  const e = normCdf(x) - p, u = e * Math.sqrt(2 * Math.PI) * Math.exp(x * x / 2);
  return x - u / (1 + x * u / 2);
}

// Inversion d'une fonction de répartition croissante par dichotomie
export function invert(cdf, p, lo, hi) {
  if (!(p > 0 && p < 1)) return NaN;
  if (!Number.isFinite(hi)) { hi = Math.max(1, lo + 1); while (cdf(hi) < p && hi < 1e300) hi *= 2; }
  if (!Number.isFinite(lo)) { lo = -1; while (cdf(lo) > p && lo > -1e300) lo *= 2; }
  for (let i = 0; i < 300; i++) { const m = (lo + hi) / 2; if (cdf(m) < p) lo = m; else hi = m; if (Math.abs(hi - lo) <= 1e-15 * Math.max(1, Math.abs(m))) break; }
  return (lo + hi) / 2;
}

export const tCdf = (x, v) => { const t = betaI(v / (v + x * x), v / 2, 0.5) / 2; return x > 0 ? 1 - t : t; };
export const tPdf = (x, v) => Math.exp(lgamma((v + 1) / 2) - lgamma(v / 2)) / Math.sqrt(v * Math.PI) * (1 + x * x / v) ** (-(v + 1) / 2);
export const chiCdf = (x, k) => gammaP(k / 2, x / 2);
export const chiPdf = (x, k) => (x < 0 ? 0 : Math.exp((k / 2 - 1) * Math.log(x) - x / 2 - (k / 2) * Math.LN2 - lgamma(k / 2)));
export const fCdf = (x, d1, d2) => (x <= 0 ? 0 : betaI(d1 * x / (d1 * x + d2), d1 / 2, d2 / 2));
export const fPdf = (x, d1, d2) => (x <= 0 ? 0 : Math.exp(0.5 * (d1 * Math.log(d1 * x) + d2 * Math.log(d2) - (d1 + d2) * Math.log(d1 * x + d2)) - Math.log(x) - (lgamma(d1 / 2) + lgamma(d2 / 2) - lgamma((d1 + d2) / 2))));
export const gammaCdf = (x, a, b) => gammaP(a, x / b);
export const gammaPdf = (x, a, b) => (x < 0 ? 0 : Math.exp((a - 1) * Math.log(x) - x / b - a * Math.log(b) - lgamma(a)));
export const betaPdf = (x, a, b) => (x < 0 || x > 1 ? 0 : Math.exp((a - 1) * Math.log(x) + (b - 1) * Math.log(1 - x) + lgamma(a + b) - lgamma(a) - lgamma(b)));

const lchoose = (n, k) => lgamma(n + 1) - lgamma(k + 1) - lgamma(n - k + 1);
export const choose = (n, k) => Math.round(Math.exp(lchoose(n, k)));
export const binomPmf = (k, n, p) => (p === 0 ? (k === 0 ? 1 : 0) : p === 1 ? (k === n ? 1 : 0) : Math.exp(lchoose(n, k) + k * Math.log(p) + (n - k) * Math.log(1 - p)));
export const binomCdf = (k, n, p) => { let s = 0; for (let i = 0; i <= k; i++) s += binomPmf(i, n, p); return Math.min(1, s); };
export const poissonPmf = (k, m) => Math.exp(-m + k * Math.log(m) - lgamma(k + 1));
export const poissonCdf = (k, m) => gammaQ(k + 1, m);

```

<!-- FILE: frontend/src/sheet/fnlist.js sha256=ce92ef2441ff3f3ca56636260f8ef31c9ea63a91d415723c7f342f0f24f69bc5 -->
```javascript
// Sélecteur de fonctions : catégories (heuristique sur le nom anglais) et nom français correspondant.
import { FUNCTIONS, FR_NAMES } from "./engine.js";

const CATS = [
  ["Ingénierie", /^(BIN2|DEC2|HEX2|OCT2|BIT|DELTA|GESTEP|COMPLEX|IM[A-Z]|CONVERT|ERF)/],
  ["Base de données", /^D(SUM|COUNT|COUNTA|AVERAGE|MAX|MIN|GET|PRODUCT|STDEV|STDEVP|VAR|VARP)$/],
  ["Date et heure", /^(DATE|TODAY|NORM|LOGNORM|T\.|TDIST|TINV|CHISQ|CHIDIST|CHIINV|F\.|FDIST|FINV|BINOM|POISSON|EXPON|WEIBULL|HYPGEOM|NEGBINOM|GAMMA\.|BETA|CONFIDENCE|LINEST|LOGEST|PROB|STEYX|TRIMMEAN|Z\.TEST|MODE|NOW|YEAR|MONTH|DAY|HOUR|MINUTE|SECOND|WEEKDAY|WEEKNUM|ISOWEEKNUM|EDATE|EOMONTH|DAYS|NETWORKDAYS|WORKDAY|TIME|DATEDIF|YEARFRAC)/],
  ["Texte", /^(LEFT|RIGHT|MID|LEN|UPPER|LOWER|PROPER|TRIM|CONCAT|TEXT|FIND|SEARCH|SUBSTITUTE|REPLACE|REPT|VALUE|CLEAN|CHAR|CODE|EXACT|NUMBERVALUE|FIXED|DOLLAR|UNICHAR|UNICODE|T$|REVERSE)/],
  ["Logique", /^(IF|IFS|IFERROR|IFNA|AND|OR|NOT|XOR|SWITCH|TRUE|FALSE|LET|LAMBDA|MAP|REDUCE|SCAN|BYROW|BYCOL|MAKEARRAY)/],
  ["Recherche et matrices", /^(VLOOKUP|HLOOKUP|XLOOKUP|LOOKUP|INDEX|MATCH|XMATCH|CHOOSE|OFFSET|INDIRECT|ROWS?$|COLUMNS?$|FILTER|SORT|SORTBY|UNIQUE|SEQUENCE|TRANSPOSE|ANCHORARRAY|TOCOL|TOROW|HSTACK|VSTACK|TAKE|DROP|ADDRESS|AREAS|RANDARRAY|MMULT)/],
  ["Information", /^(IS|N$|NA$|TYPE|ERROR\.TYPE|SHEET|CELL)/],
  ["Finance", /^(PMT|PV|FV|NPV|IRR|RATE|NPER|IPMT|PPMT|XNPV|XIRR|SLN|DB|DDB|MIRR|EFFECT|NOMINAL|CUMIPMT|CUMPRINC)/],
  ["Statistiques", /^(AVERAGE|COUNT|MAX|MIN|MEDIAN|MODE|STDEV|STDEVP|VAR|LARGE|SMALL|RANK|PERCENTILE|QUARTILE|CORREL|SLOPE|INTERCEPT|FORECAST|COVAR|RSQ|GEOMEAN|HARMEAN|FREQUENCY|TREND|GROWTH|PERCENTRANK|PRODUCT$|SUMPRODUCT|STANDARDIZE|DEVSQ|AVEDEV|SKEW|KURT|NORM|LINEST|TRIMMEAN)/],
];
export const FN_CATEGORIES = ["Toutes", ...CATS.map((c) => c[0]), "Mathématiques"];
export const fnCategory = (name) => (CATS.find(([, re]) => re.test(name)) || ["Mathématiques"])[0];
const toFr = {}; for (const [fr, en] of Object.entries(FR_NAMES || {})) if (!(en in toFr) || fr.length < toFr[en].length) toFr[en] = fr;
export const fnFrench = (en) => toFr[en] || en;
export const fnList = () => FUNCTIONS.map((en) => ({ en, fr: fnFrench(en), cat: fnCategory(en) }));

```

<!-- FILE: frontend/src/sheet/memory.js sha256=c7a5857930e117967ce19dc1104840de7a94bdd63d7ac92ddf9661c09e4da6c9 -->
```javascript
// Garde-fous mémoire du Tableur (fonctions pures). Les seuils protègent le processus d'interface : une feuille
// trop lourde, ou des copies d'annulation trop nombreuses, finiraient par faire planter toute la fenêtre.
export const LIMITS = {
  fileBytes: 40e6,          // fichier importé : refusé au-delà
  fileWarnBytes: 8e6,       // confirmation demandée au-delà
  unzipBytes: 250e6,        // contenu décompressé d'un xlsx/ods (protège des archives piégées)
  cells: 400000,            // cellules d'un classeur : import tronqué au-delà
  warnCells: 120000,        // avertissement permanent au-delà
  undoBudget: 1500000,      // cellules cumulées conservées dans la pile d'annulation
  heapWarn: 0.7, heapCrit: 0.85,
};

export function countCells(wb) {
  let cells = 0, formulas = 0, imgBytes = 0;
  for (const s of wb?.sheets || []) {
    for (const k in s.cells) { cells++; if (String(s.cells[k]?.v ?? "").startsWith("=")) formulas++; }
    for (const im of s.images || []) imgBytes += (im.src || im.data || "").length;
  }
  return { cells, formulas, imgBytes };
}

// Profondeur d'annulation : 60 pas pour une petite feuille, moins pour une grande (chaque pas copie l'index des cellules).
export function undoDepth(cells) { return Math.max(5, Math.min(60, Math.floor(LIMITS.undoBudget / Math.max(1, cells)))); }

// Tronque un classeur importé au budget de cellules ; renvoie {wb, dropped}.
export function capCells(wb, max = LIMITS.cells) {
  let left = max, dropped = 0;
  for (const s of wb.sheets) {
    const keys = Object.keys(s.cells);
    if (keys.length <= left) { left -= keys.length; continue; }
    const keep = {}; for (const k of keys.slice(0, Math.max(0, left))) keep[k] = s.cells[k];
    dropped += keys.length - Math.max(0, left); s.cells = keep; left = 0;
  }
  return { wb, dropped };
}

// Niveau d'alerte : "ok" | "warn" | "crit" ; `heap` = {used, limit} en octets (Chromium `performance.memory`), optionnel.
export function level(count, heap) {
  const r = heap && heap.limit ? heap.used / heap.limit : 0;
  if (r >= LIMITS.heapCrit || count.cells >= LIMITS.cells) return "crit";
  if (r >= LIMITS.heapWarn || count.cells >= LIMITS.warnCells) return "warn";
  return "ok";
}

```

<!-- FILE: frontend/src/sheet/xls.js sha256=dfc7b39c3c9d11cf6bf0d6c2f08bed791931ada04203a80d8e6e7c9ae090e082 -->
```javascript
// Lecture native des anciens classeurs Excel .xls (BIFF8 dans un conteneur OLE/CFB), sans LibreOffice ni dépendance.
// Gère : valeurs (nombres, texte, booléens, erreurs, résultats de formules en cache), dates (formats), gras/italique,
// largeurs, hauteurs, fusions, feuilles de graphique et graphiques incorporés (colonnes/barres, lignes, aires, secteurs,
// anneaux, nuage XY, bulles, radar ; séries liées à des plages vivantes, titre, légende, couleurs).
// Formules : décompilées (références, opérateurs, ~190 fonctions, formules partagées, noms définis) ; si un jeton n'est pas géré, la valeur calculée par Excel est conservée.
import { addr, colName } from "./engine.js";
import { decompile } from "./xlsformula.js";

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const i16 = (b, o) => (u16(b, o) << 16) >> 16;
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const f64 = (b, o) => new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, true);
const MAX_ROWS = 20000, MAX_COLS = 200;

// ---------- conteneur OLE ----------
function cfbStream(bytes, wanted) {
  if (bytes.length < 512 || u32(bytes, 0) !== 0xe011cfd0) throw new Error("pas un classeur .xls (conteneur OLE absent)");
  const ss = 1 << u16(bytes, 30), mss = 1 << u16(bytes, 32), cutoff = u32(bytes, 56);
  const sec = (n) => { const o = ss === 512 ? 512 + n * 512 : ss + n * ss; return bytes.subarray(o, o + ss); };
  const difat = []; for (let i = 0; i < 109; i++) { const v = u32(bytes, 76 + i * 4); if (v < 0xfffffffa) difat.push(v); }
  let dn = u32(bytes, 68); for (let g = u32(bytes, 72); g > 0 && dn < 0xfffffffa; g--) { const s = sec(dn); for (let i = 0; i < ss / 4 - 1; i++) { const v = u32(s, i * 4); if (v < 0xfffffffa) difat.push(v); } dn = u32(s, ss - 4); }
  const fat = []; for (const d of difat) { const s = sec(d); for (let i = 0; i < ss / 4; i++) fat.push(u32(s, i * 4)); }
  const chain = (start, table) => { const out = []; let n = start, guard = 0; while (n < 0xfffffffa && guard++ < 5e6) { out.push(n); n = table[n]; } return out; };
  const read = (start, size) => { const parts = chain(start, fat).map(sec), out = new Uint8Array(parts.length * ss); parts.forEach((p, i) => out.set(p, i * ss)); return out.subarray(0, size); };
  const dir = read(u32(bytes, 48), bytes.length);
  const ents = []; for (let o = 0; o + 128 <= dir.length; o += 128) {
    const nl = u16(dir, o + 64); let name = ""; for (let i = 0; i < Math.max(0, nl / 2 - 1); i++) name += String.fromCharCode(u16(dir, o + i * 2));
    ents.push({ name, type: dir[o + 66], start: u32(dir, o + 116), size: u32(dir, o + 120) });
  }
  const e = ents.find((x) => x.type === 2 && wanted.includes(x.name)); if (!e) throw new Error("classeur .xls illisible (flux Workbook absent)");
  if (e.size >= cutoff) return read(e.start, e.size);
  const root = ents[0], mini = read(root.start, root.size);
  const mfatBytes = read(u32(bytes, 60), u32(bytes, 64) * ss), mfat = []; for (let i = 0; i + 4 <= mfatBytes.length; i += 4) mfat.push(u32(mfatBytes, i));
  const parts = chain(e.start, mfat).map((n) => mini.subarray(n * mss, (n + 1) * mss)), out = new Uint8Array(parts.length * mss);
  parts.forEach((p, i) => out.set(p, i * mss)); return out.subarray(0, e.size);
}

// ---------- enregistrements ----------
function records(b) {
  const out = []; let o = 0;
  while (o + 4 <= b.length) {
    const id = u16(b, o), len = u16(b, o + 2); if (o + 4 + len > b.length) break;
    if (id === 0x3c && out.length) out[out.length - 1].cont.push(b.subarray(o + 4, o + 4 + len));
    else out.push({ id, d: b.subarray(o + 4, o + 4 + len), cont: [], at: o });
    o += 4 + len;
  }
  return out;
}

// Lecteur de chaînes Unicode d'Excel, qui traverse les blocs CONTINUE (chaque bloc repart avec son indicateur 8/16 bits).
function strReader(blocks) {
  let bi = 0, p = 0; const cur = () => blocks[bi];
  const need = () => { while (bi < blocks.length && p >= cur().length) { bi++; p = 0; return true; } return false; };
  const byte = () => { if (p >= cur().length) { bi++; p = 0; } return cur()[p++]; };
  const w16 = () => { const a = byte(), b = byte(); return a | (b << 8); };
  const w32 = () => (w16() | (w16() << 16)) >>> 0;
  const string = (cch, flags) => {
    const rich = flags & 8 ? w16() : 0, ext = flags & 4 ? w32() : 0; let wide = flags & 1, s = "";
    for (let i = 0; i < cch; i++) {
      if (p >= cur().length) { bi++; p = 0; wide = cur()[p++] & 1; }
      s += String.fromCharCode(wide ? w16() : byte());
    }
    for (let i = 0; i < rich * 4 + ext; i++) { if (p >= cur().length) { bi++; p = 0; } p++; }
    return s;
  };
  return { byte, w16, w32, string, more: () => bi < blocks.length && !(bi === blocks.length - 1 && p >= cur().length), need };
}
// Chaîne « courte » d'un enregistrement isolé : cch sur 1 ou 2 octets, indicateur, caractères.
function plainStr(d, o, long) {
  const cch = long ? u16(d, o) : d[o]; o += long ? 2 : 1; const fl = d[o++]; let s = "";
  if (fl & 8) o += 2; if (fl & 4) o += 4;
  for (let i = 0; i < cch; i++) { if (fl & 1) { s += String.fromCharCode(u16(d, o)); o += 2; } else s += String.fromCharCode(d[o++]); }
  return { s, end: o };
}
const decodeRk = (rk) => { let v; if (rk & 2) v = rk >> 2; else { const t = new DataView(new ArrayBuffer(8)); t.setUint32(4, rk & 0xfffffffc, true); v = t.getFloat64(0, true); } return rk & 1 ? v / 100 : v; };
const PAL = "000000 FFFFFF FF0000 00FF00 0000FF FFFF00 FF00FF 00FFFF 800000 008000 000080 808000 800080 008080 C0C0C0 808080 9999FF 993366 FFFFCC CCFFFF 660066 FF8080 0066CC CCCCFF 000080 FF00FF FFFF00 00FFFF 800080 800000 008080 0000FF 00CCFF CCFFFF CCFFCC FFFF99 99CCFF FF99CC CC99FF FFCC99 3366FF 33CCCC 99CC00 FFCC00 FF9900 FF6600 666699 969696 003366 339966 003300 333300 993300 993366 333399 333333".split(" ");
const ERR = { 0: "#NULL!", 7: "#DIV/0!", 15: "#VALUE!", 23: "#REF!", 29: "#NAME?", 36: "#NUM!", 42: "#N/A" };
const quoteSheet = (n) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);

// ---------- graphique ----------
function parseChartStream(recs, ctx) {
  const ch = { type: "bar", dir: "col", grouping: "clustered", title: "", legend: "none", series: [], grid: true };
  let ck = 0, depthSer = false, group = -1, cur = null, curSer = -1, waitTitle = false, lastText = "";
  const groups = [];
  const aiRef = (d) => {
    // AI : id u8, rt u8, grbit u16, ifmt u16, cce u16, rgce…
    const rt = d[1], cce = u16(d, 6); if (rt !== 2 || !cce) return "";
    const base = d[8] & 0x1f, isArea3 = base === 0x1b, isRef3 = base === 0x1a, isArea = base === 0x05, isRef = base === 0x04;
    let sheet = ctx.own, o = 9, r1, r2, c1, c2;
    if (isArea3 || isRef3) {
      const x = ctx.xti[u16(d, o)]; o += 2;
      if (!x) return "";
      if (x.ext) { // plage d'un classeur externe : valeurs mises en cache par Excel (enregistrements CRN)
        const c = ctx.ext[`${x.book}:${x.sheet}`]; if (!c) return "";
        const rr1 = u16(d, o), rr2 = u16(d, o + 2), cc1 = u16(d, o + 4) & 0x3fff, cc2 = u16(d, o + 6) & 0x3fff, lit = [];
        for (let rr = rr1; rr <= rr2; rr++) for (let cc = cc1; cc <= cc2; cc++) lit.push(c[`${rr},${cc}`] ?? "");
        return { lit };
      }
      sheet = x.sheet;
    }
    if (isArea3 || isArea) { r1 = u16(d, o); r2 = u16(d, o + 2); c1 = u16(d, o + 4) & 0x3fff; c2 = u16(d, o + 6) & 0x3fff; }
    else if (isRef3 || isRef) { r1 = r2 = u16(d, o); c1 = c2 = u16(d, o + 2) & 0x3fff; } else return "";
    const name = ctx.names[sheet]; if (name == null) return "";
    const a = `$${colName(c1)}$${r1 + 1}`, b = `$${colName(c2)}$${r2 + 1}`;
    return `${quoteSheet(name)}!${a}${a === b ? "" : ":" + b}`;
  };
  for (const r of recs) {
    const { id, d } = r;
    if (id === 0x1003) { depthSer = true; curSer = ch.series.length; ch.series.push({ name: "", nameRef: "", cat: "", val: "", size: "", color: null, kind: undefined, pts: {} }); }
    else if (id === 0x1051 && depthSer && ch.series.length) {
      const s = ch.series[ch.series.length - 1], k = aiRef(d), t = d[0];
      if (k && k.lit) { if (t === 0) s.name = String(k.lit[0] ?? ""); else if (t === 1) s.valLit = k.lit.map(String); else if (t === 2) s.catLit = k.lit.map(String); continue; }
      if (t === 0) s.nameRef = k; else if (t === 1) s.val = k; else if (t === 2) s.cat = k; else if (t === 3) s.size = k;
    } else if (id === 0x100d) {
      const idx = u16(d, 0), { s } = plainStr(d, 2, false);
      if (depthSer && idx === 0 && ch.series.length && !ch.series[ch.series.length - 1].nameRef) ch.series[ch.series.length - 1].name = s;
      else { lastText = s; if (waitTitle) { ch.title = s; waitTitle = false; } }
    } else if (id === 0x1027 && u16(d, 0) === 1) { if (lastText) ch.title = lastText; else waitTitle = true; }
    else if (id === 0x1065) ck = u16(d, 0);
    else if ((id === 0x203 || id === 0x204 || id === 0x27e) && depthSer && ck && ch.series.length) { // cache des données (séries liées à un classeur externe)
      const s = ch.series[ch.series.length - 1], key = ck === 2 ? "catLit" : "valLit"; (s[key] = s[key] || []).push(id === 0x203 ? String(f64(d, 6)) : id === 0x204 ? plainStr(d, 6, true).s : "");
    }
    else if (id === 0x1014) { group++; cur = { type: null, list: [] }; groups.push(cur); depthSer = false; }
    else if (id === 0x1016 && cur) { const n = u16(d, 0); for (let i = 0; i < n; i++) cur.list.push(u16(d, 2 + i * 2) - 1); }
    else if (id === 0x1017) { if (cur) cur.type = "bar"; ch.dir = u16(d, 4) & 1 ? "bar" : "col"; ch.grouping = u16(d, 4) & 4 ? "percentStacked" : u16(d, 4) & 2 ? "stacked" : "clustered"; }
    else if (id === 0x1018 && cur) { cur.type = "line"; cur.grouping = u16(d, 0) & 2 ? "percentStacked" : u16(d, 0) & 1 ? "stacked" : "standard"; }
    else if (id === 0x101a && cur) { cur.type = "area"; cur.grouping = u16(d, 0) & 2 ? "percentStacked" : u16(d, 0) & 1 ? "stacked" : "standard"; }
    else if (id === 0x1019 && cur) cur.type = u16(d, 2) > 0 ? "doughnut" : "pie";
    else if (id === 0x101b && cur) cur.type = u16(d, 4) & 1 ? "bubble" : "scatter";
    else if (id === 0x103e && cur) cur.type = "radar";
    else if (id === 0x1040 && cur) cur.type = "radar";
    else if (id === 0x1015) ch.legend = ["bottom", "right", "top", "right", "left"][d[16]] || "bottom";
    else if (id === 0x1006) curSer = u16(d, 2) === 0xffff ? u16(d, 4) : -1;
    else if (id === 0x100a && curSer >= 0 && ch.series[curSer] && !(u16(d, 10) & 1) && u16(d, 8) > 0) ch.series[curSer].color = `#${[d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
    else if (id === 0x1007 && curSer >= 0 && ch.series[curSer] && !(u16(d, 8) & 1) && !ch.series[curSer].color) ch.series[curSer].lineColor = `#${[d[0], d[1], d[2]].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
  }
  void group;
  const main = groups.find((g) => g.type === "bar") || groups.find((g) => g.type);
  if (!main) return null;
  ch.type = main.type; if (main.grouping && main.type !== "bar") ch.grouping = main.grouping;
  groups.forEach((g) => { if (g !== main && g.type && ["line", "area", "scatter"].includes(g.type) && ch.type === "bar") g.list.forEach((i) => { if (ch.series[i]) ch.series[i].kind = "line"; }); });
  ch.series.forEach((s) => { if (!s.color && s.lineColor && (ch.type === "line" || s.kind === "line" || ch.type === "scatter" || ch.type === "radar")) s.color = s.lineColor; delete s.lineColor; });
  ch.series = ch.series.filter((s) => s.val || s.valLit);
  return ch.series.length ? ch : null;
}

// ---------- classeur ----------
export function parseXls(bytes, { nfFromCode, BUILTIN_NF, emptySheet }) {
  const wbs = cfbStream(bytes, ["Workbook", "Book"]), recs = records(wbs);
  const sst = [], sheets = [], xfs = [], fonts = [], fmts = {}, xti = [];
  let date1904 = false, xct = null, book = -1;
  const pal = [], ext = {}, defNames = [], externNames = {};
  const names = [];
  // globales (jusqu'au premier EOF)
  let i = 0;
  for (; i < recs.length; i++) {
    const r = recs[i], d = r.d;
    if (r.id === 0x0a) break;
    if (r.id === 0x85) { const p = plainStr(d, 6, false); sheets.push({ name: p.s, pos: u32(d, 0), type: d[5], hidden: d[4] }); }
    else if (r.id === 0xfc) {
      const rd = strReader([d.subarray(8), ...r.cont]), n = u32(d, 4);
      for (let k = 0; k < n; k++) { try { const cch = rd.w16(), fl = rd.byte(); sst.push(rd.string(cch, fl)); } catch { break; } }
    } else if (r.id === 0xe0) xfs.push({ font: u16(d, 0), fmt: u16(d, 2), fill: (u32(d, 10) >>> 26) & 0x3f, fc: u16(d, 12) & 0x7f });
    else if (r.id === 0x31) fonts.push({ b: u16(d, 6) >= 700, i: !!(u16(d, 2) & 2), ic: u16(d, 4) });
    else if (r.id === 0x41e) fmts[u16(d, 0)] = plainStr(d, 2, true).s;
    else if (r.id === 0x22) date1904 = !!u16(d, 0);
    else if (r.id === 0x17) { const n = u16(d, 0); for (let k = 0; k < n; k++) xti.push({ book: u16(d, 2 + k * 6), sheet: i16(d, 4 + k * 6) }); }
    else if (r.id === 0x1ae) { /* SUPBOOK : le classeur interne a cch = 0x0401 */ xti.books = (xti.books || []).concat({ internal: u16(d, 2) === 0x0401 }); book++; xct = null; }
    else if (r.id === 0x92) { for (let q = 0; q < u16(d, 0); q++) pal[q] = [d[2 + q * 4], d[3 + q * 4], d[4 + q * 4]].map((x) => x.toString(16).padStart(2, "0")).join("").toUpperCase(); }
    else if (r.id === 0x18) { const cch = d[3], flag = d[14]; let nm = ""; if (!(u16(d, 0) & 0x20)) for (let q = 0; q < cch; q++) nm += flag & 1 ? String.fromCharCode(u16(d, 15 + q * 2)) : String.fromCharCode(d[15 + q]); defNames.push({ name: nm, cce: u16(d, 4), itab: u16(d, 8), off: 15 + cch * (flag & 1 ? 2 : 1), d }); }
    else if (r.id === 0x23) { const cch = d[6], fl = d[7]; let nm = ""; for (let q = 0; q < cch; q++) nm += fl & 1 ? String.fromCharCode(u16(d, 8 + q * 2)) : String.fromCharCode(d[8 + q]); (externNames[book] = externNames[book] || []).push(nm); }
    else if (r.id === 0x59) xct = { n: u16(d, 0), sheet: i16(d, 2) };
    else if (r.id === 0x5a && xct) {
      const key = `${book}:${xct.sheet}`, c = (ext[key] = ext[key] || {}); let o = 4;
      for (let col = d[1]; col <= d[0] && o < d.length; col++) {
        const t = d[o]; let v = "";
        if (t === 1) { v = f64(d, o + 1); o += 9; } else if (t === 2) { const q = plainStr(d, o + 1, true); v = q.s; o = q.end; } else if (t === 4) { v = !!d[o + 1]; o += 9; } else if (t === 16) { v = ERR[d[o + 1]] || "#N/A"; o += 9; } else o += 9;
        c[`${u16(d, 2)},${col}`] = v;
      }
    }
  }
  const books = xti.books || [];
  const xtiTab = xti.map((x) => ({ sheet: x.sheet, book: x.book, ext: books[x.book] ? !books[x.book].internal : false }));
  const nameOfIdx = sheets.map((s) => s.name);
  const color = (i) => { const h = i >= 8 && i <= 63 ? pal[i - 8] || PAL[i - 8] : null; return h ? "#" + h.toLowerCase() : null; };
  const styleOf = (xf) => {
    const x = xfs[xf]; if (!x) return null; const s = {};
    const code = fmts[x.fmt]; const nf = code != null ? nfFromCode(code) : BUILTIN_NF[x.fmt];
    if (nf && nf !== "g") s.nf = nf;
    const f = fonts[x.font > 3 ? x.font - 1 : x.font]; if (f?.b) s.b = true; if (f?.i) s.i = true;
    const fg = color(f?.ic); if (fg && fg !== "#000000") s.fg = fg;
    if (x.fill === 1) { const bg = color(x.fc); if (bg && bg !== "#ffffff") s.bg = bg; }
    return Object.keys(s).length ? s : null;
  };
  const styleCache = new Map(), sty = (xf) => { if (!styleCache.has(xf)) styleCache.set(xf, styleOf(xf)); return styleCache.get(xf); };
  const epoch = date1904 ? 1462 : 0;
  const out = [], wbNames = {}, localNames = [];
  const fctx = { row: 0, col: 0, shared: false, sheetNames: nameOfIdx, own: -1, xti: xtiTab, names: defNames.map((n) => n.name), externNames };
  for (const n of defNames) {
    if (!n.name || !n.cce) continue;
    try { const ref = decompile(n.d, n.off, n.cce, fctx); if (n.itab) localNames.push({ sheet: n.itab - 1, name: n.name, ref }); else wbNames[n.name] = ref; } catch { /* nom non converti */ }
  }

  for (const [si, sh] of sheets.entries()) {
    if (sh.type !== 0 && sh.type !== 2) continue;
    const start = recs.findIndex((r) => r.at === sh.pos); if (start < 0) continue;
    const sheet = emptySheet(sh.name); sheet.merges = []; sheet.xcharts = [];
    const ctx = { own: si, names: nameOfIdx, xti: xtiTab, ext };
    let anchor = null, pendingStr = null, depth = 0, lastF = null, cfGroup = null;
    sheet.cf = [];
    const formulas = [], shared = {};
    const colPx = (c) => sheet.colW[colName(c)] || 64, rowPx = (r) => (sheet.rowH && sheet.rowH[r]) || 20;
    for (let k = start; k < recs.length; k++) {
      const r = recs[k], d = r.d;
      if (r.id === 0x809) {
        const dt = u16(d, 2);
        if (dt === 0x20 || (sh.type === 2 && k === start)) {
          const sub = []; let dd = 0, e = k;
          for (; e < recs.length; e++) { sub.push(recs[e]); if (recs[e].id === 0x809) dd++; if (recs[e].id === 0x0a && --dd === 0) break; }
          let c = null; try { c = parseChartStream(sub, ctx); } catch { c = null; }
          if (c) {
            const a = anchor;
            let w = 560, h = 340, from = { c: 0, r: 0, x: 0, y: 0 };
            if (a) {
              from = { c: a.c1, r: a.r1, x: Math.round(a.dx1 / 1024 * colPx(a.c1)), y: Math.round(a.dy1 / 256 * rowPx(a.r1)) };
              let x2 = 0; for (let q = a.c1; q < a.c2; q++) x2 += colPx(q); x2 += Math.round(a.dx2 / 1024 * colPx(a.c2)) - from.x;
              let y2 = 0; for (let q = a.r1; q < a.r2; q++) y2 += rowPx(q); y2 += Math.round(a.dy2 / 256 * rowPx(a.r2)) - from.y;
              w = Math.max(160, x2); h = Math.max(120, y2);
            }
            sheet.xcharts.push({ ...c, from, w, h });
          }
          anchor = null; k = e; continue;
        }
        if (k !== start) depth++;
      } else if (r.id === 0x0a) { if (depth-- === 0) break; }
      else if (r.id === 0xec) {
        const dd = r.d; for (let o = 0; o + 8 <= dd.length; o++) if (u16(dd, o + 2) === 0xf010 && u32(dd, o + 4) >= 18 && o + 8 + 18 <= dd.length) {
          const q = o + 8; anchor = { c1: u16(dd, q + 2), dx1: u16(dd, q + 4), r1: u16(dd, q + 6), dy1: u16(dd, q + 8), c2: u16(dd, q + 10), dx2: u16(dd, q + 12), r2: u16(dd, q + 14), dy2: u16(dd, q + 16) }; break;
        }
      } else if (r.id === 0x7d) { const px = Math.round(u16(d, 4) / 256 * 7 + 5); for (let c = u16(d, 0); c <= Math.min(u16(d, 2), MAX_COLS - 1); c++) sheet.colW[colName(c)] = px; }
      else if (r.id === 0x208) { const hgt = u16(d, 6); if (!(hgt & 0x8000) && hgt) { sheet.rowH = sheet.rowH || {}; sheet.rowH[u16(d, 0)] = Math.round(hgt / 15); } }
      else if (r.id === 0xe5) { const n = u16(d, 0); for (let q = 0; q < n; q++) { const o = 2 + q * 8, a = addr(u16(d, o), u16(d, o + 4)), b = addr(u16(d, o + 2), u16(d, o + 6)); if (a !== b) sheet.merges.push(`${a}:${b}`); } }
      else {
        const put = (row, col, v, xf) => {
          if (row >= MAX_ROWS || col >= MAX_COLS || v === "" || v == null) return;
          const s = sty(xf); if (epoch && typeof v === "number" && (s?.nf === "d" || s?.nf === "dt")) v += epoch;
          const cell = { v: typeof v === "string" && /^[=']/.test(v) ? "'" + v : v }; if (s) cell.s = { ...s };
          sheet.cells[addr(row, col)] = cell;
        };
        if (r.id === 0x203) put(u16(d, 0), u16(d, 2), f64(d, 6), u16(d, 4));
        else if (r.id === 0x27e) put(u16(d, 0), u16(d, 2), decodeRk(u32(d, 6)), u16(d, 4));
        else if (r.id === 0xbd) { const c0 = u16(d, 2), n = (d.length - 6) / 6; for (let q = 0; q < n; q++) put(u16(d, 0), c0 + q, decodeRk(u32(d, 4 + q * 6 + 2)), u16(d, 4 + q * 6)); }
        else if (r.id === 0xfd) put(u16(d, 0), u16(d, 2), sst[u32(d, 6)] ?? "", u16(d, 4));
        else if (r.id === 0x204) put(u16(d, 0), u16(d, 2), plainStr(d, 6, true).s, u16(d, 4));
        else if (r.id === 0x205) put(u16(d, 0), u16(d, 2), d[7] ? (ERR[d[6]] || "#VALUE!") : !!d[6], u16(d, 4));
        else if (r.id === 0x1b0) { const n = u16(d, 12), rg = []; for (let q = 0; q < n; q++) { const b = 14 + q * 8; rg.push(`${addr(u16(d, b), u16(d, b + 4))}:${addr(u16(d, b + 2), u16(d, b + 6))}`); } cfGroup = { ranges: rg, top: { row: u16(d, 14), col: u16(d, 18) } }; }
        else if (r.id === 0x1b1 && cfGroup) {
          try {
            const ct = d[0], op = d[1], c1 = u16(d, 2), c2 = u16(d, 4), fl = u32(d, 6), fEnd = d.length - c1 - c2, dxf = {};
            let o = 12;
            const hasFont = !!(fl & 0x04000000), hasBorder = !!(fl & 0x10000000), hasPat = !!(fl & 0x20000000);
            if (hasFont) { if (u32(d, o + 68) & 2) dxf.i = 1; if (u16(d, o + 72) >= 700) dxf.b = 1; const ic = u32(d, o + 80); if (ic !== 0xffffffff && ic !== 0x7fff) { const col = color(ic); if (col) dxf.fg = col; } o += 118; }
            if (hasBorder) o += 8;
            if (hasPat) { const pt = u16(d, o) >> 10, cc = u16(d, o + 2); if (pt) { const col = color(cc & 0x7f) || color((cc >> 7) & 0x3f); const bk = color((cc >> 7) & 0x7f); const pick = pt === 1 ? (cc & 0x7f) : (cc >> 7) & 0x7f; const used = color(pick) || col || bk; if (used) dxf.bg = used; } o += 4; }
            const c = { ...fctx, own: si, row: cfGroup.top.row, col: cfGroup.top.col, shared: true };
            const f1 = c1 ? decompile(d, fEnd, c1, c) : null, f2 = c2 ? decompile(d, fEnd + c1, c2, c) : null;
            if (ct === 2) sheet.cf.push({ ranges: cfGroup.ranges, type: "expression", f: [f1], dxf, pri: sheet.cf.length + 1 });
            else if (ct === 1) { const opn = { 1: "between", 2: "notBetween", 3: "equal", 4: "notEqual", 5: "greaterThan", 6: "lessThan", 7: "greaterThanOrEqual", 8: "lessThanOrEqual" }[op]; if (opn) sheet.cf.push({ ranges: cfGroup.ranges, type: "cellIs", op: opn, f: f2 != null ? [f1, f2] : [f1], dxf, pri: sheet.cf.length + 1 }); }
          } catch { /* règle non convertie */ }
        }
        else if (r.id === 0x4bc && lastF) shared[`${lastF.row},${lastF.col}`] = { d, r1: u16(d, 0), r2: u16(d, 2), c1: d[4], c2: d[5], cce: u16(d, 8) };
        else if (r.id === 0x06) {
          lastF = { row: u16(d, 0), col: u16(d, 2) }; formulas.push({ ...lastF, d });
          if (d[6] === 0 && d[12] === 0xff && d[13] === 0xff) pendingStr = { row: u16(d, 0), col: u16(d, 2), xf: u16(d, 4) };
          else if (d[12] === 0xff && d[13] === 0xff) { if (d[6] === 1) put(u16(d, 0), u16(d, 2), !!d[8], u16(d, 4)); else if (d[6] === 2) put(u16(d, 0), u16(d, 2), ERR[d[8]] || "#VALUE!", u16(d, 4)); }
          else put(u16(d, 0), u16(d, 2), f64(d, 6), u16(d, 4));
        } else if (r.id === 0x207 && pendingStr) { put(pendingStr.row, pendingStr.col, plainStr(d, 0, true).s, pendingStr.xf); pendingStr = null; }
      }
    }
    for (const f of formulas) {
      const cce = u16(f.d, 20); if (!cce) continue;
      try {
        let txt;
        if (f.d[22] === 0x01) {
          const sh = shared[`${u16(f.d, 23)},${u16(f.d, 25)}`]; if (!sh) continue;
          txt = decompile(sh.d, 10, sh.cce, { ...fctx, own: si, row: f.row, col: f.col, shared: true });
        } else txt = decompile(f.d, 22, cce, { ...fctx, own: si, row: f.row, col: f.col });
        const key = addr(f.row, f.col), c = sheet.cells[key] || {}; c.v = "=" + txt; sheet.cells[key] = c;
      } catch { /* jeton non géré : on garde la valeur en cache */ }
    }
    if (!sheet.merges.length) delete sheet.merges;
    if (!sheet.cf.length) delete sheet.cf;
    out.push(sheet);
  }
  if (!out.length) throw new Error("classeur .xls vide");
  return { version: 1, active: 0, sheets: out, names: wbNames, localNames, tables: [], date1904 };
}

```

<!-- FILE: frontend/src/sheet/xlsformula.js sha256=405c52bdc7fad1183b9421242b564f51dd7e13ff156b02095b0e874410eb2157 -->
```javascript
// Décompilation des formules binaires BIFF8 (jetons « ptg ») d'un classeur .xls en texte de formule du Tableur (noms anglais).
import { colName } from "./engine.js";

const u16 = (b, o) => b[o] | (b[o + 1] << 8);
const u32 = (b, o) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
const f64 = (b, o) => new DataView(b.buffer, b.byteOffset + o, 8).getFloat64(0, true);

// Table des fonctions BIFF (indice → nom).
const NAMES = `0 COUNT|1 IF|2 ISNA|3 ISERROR|4 SUM|5 AVERAGE|6 MIN|7 MAX|8 ROW|9 COLUMN|10 NA|11 NPV|12 STDEV|13 DOLLAR|14 FIXED|15 SIN|16 COS|17 TAN|18 ATAN|19 PI|20 SQRT|21 EXP|22 LN|23 LOG10|24 ABS|25 INT|26 SIGN|27 ROUND|28 LOOKUP|29 INDEX|30 REPT|31 MID|32 LEN|33 VALUE|34 TRUE|35 FALSE|36 AND|37 OR|38 NOT|39 MOD|46 VAR|48 TEXT|49 LINEST|50 TREND|56 PV|57 FV|58 NPER|59 PMT|60 RATE|61 MIRR|62 IRR|63 RAND|64 MATCH|65 DATE|66 TIME|67 DAY|68 MONTH|69 YEAR|70 WEEKDAY|71 HOUR|72 MINUTE|73 SECOND|74 NOW|75 AREAS|76 ROWS|77 COLUMNS|78 OFFSET|82 SEARCH|83 TRANSPOSE|86 TYPE|97 ATAN2|98 ASIN|99 ACOS|100 CHOOSE|101 HLOOKUP|102 VLOOKUP|105 ISREF|109 LOG|111 CHAR|112 LOWER|113 UPPER|114 PROPER|115 LEFT|116 RIGHT|117 EXACT|118 TRIM|119 REPLACE|120 SUBSTITUTE|121 CODE|124 FIND|125 CELL|126 ISERR|127 ISTEXT|128 ISNUMBER|129 ISBLANK|130 T|131 N|140 DATEVALUE|141 TIMEVALUE|142 SLN|143 SYD|144 DDB|148 INDIRECT|162 CLEAN|163 MDETERM|164 MINVERSE|165 MMULT|167 IPMT|168 PPMT|169 COUNTA|183 PRODUCT|184 FACT|190 ISNONTEXT|193 STDEVP|194 VARP|197 TRUNC|198 ISLOGICAL|212 ROUNDUP|213 ROUNDDOWN|216 RANK|219 ADDRESS|220 DAYS360|221 TODAY|227 MEDIAN|228 SUMPRODUCT|229 SINH|230 COSH|231 TANH|232 ASINH|233 ACOSH|234 ATANH|252 FREQUENCY|261 ERROR.TYPE|269 AVEDEV|271 GAMMALN|276 COMBIN|279 EVEN|283 FISHER|284 FISHERINV|285 FLOOR|288 CEILING|293 NORMDIST|294 NORMSDIST|295 NORMINV|296 NORMSINV|297 STANDARDIZE|298 ODD|299 PERMUT|300 POISSON|301 TDIST|303 SUMXMY2|304 SUMX2MY2|305 SUMX2PY2|307 CORREL|308 COVAR|309 FORECAST|311 INTERCEPT|312 PEARSON|313 RSQ|314 STEYX|315 SLOPE|318 DEVSQ|319 GEOMEAN|320 HARMEAN|321 SUMSQ|322 KURT|323 SKEW|325 LARGE|326 SMALL|327 QUARTILE|328 PERCENTILE|329 PERCENTRANK|330 MODE|331 TRIMMEAN|336 CONCATENATE|337 POWER|342 RADIANS|343 DEGREES|344 SUBTOTAL|345 SUMIF|346 COUNTIF|347 COUNTBLANK|350 ISPMT|351 DATEDIF|354 ROMAN|359 HYPERLINK|361 AVERAGEA|362 MAXA|363 MINA|364 STDEVPA|365 VARPA|366 STDEVA|367 VARA`;
const FN = {}; for (const e of NAMES.split("|")) { const i = e.indexOf(" "); FN[+e.slice(0, i)] = e.slice(i + 1); }

// Fonctions à nombre d'arguments fixe (jeton ptgFunc, sans compteur).
const FIXED = {
  2: 1, 3: 1, 10: 0, 15: 1, 16: 1, 17: 1, 18: 1, 19: 0, 20: 1, 21: 1, 22: 1, 23: 1, 24: 1, 25: 1, 26: 1, 27: 2, 30: 2, 32: 1, 33: 1, 34: 0, 35: 0, 38: 1, 39: 2, 63: 0, 65: 3, 66: 3, 67: 1, 68: 1, 69: 1,
  71: 1, 72: 1, 73: 1, 74: 0, 75: 1, 76: 1, 77: 1, 83: 1, 86: 1, 97: 2, 98: 1, 99: 1, 105: 1, 111: 1, 112: 1, 113: 1, 114: 1, 117: 2, 118: 1, 121: 1, 126: 1, 127: 1, 128: 1, 129: 1, 130: 1, 131: 1,
  140: 1, 141: 1, 142: 3, 143: 4, 162: 1, 163: 1, 164: 1, 165: 2, 184: 1, 190: 1, 198: 1, 212: 2, 213: 2, 221: 0, 229: 1, 230: 1, 231: 1, 232: 1, 233: 1, 234: 1, 261: 1, 271: 1, 276: 2, 279: 1, 283: 1, 284: 1,
  285: 2, 288: 2, 294: 1, 296: 1, 297: 3, 298: 1, 299: 2, 303: 2, 304: 2, 305: 2, 307: 2, 308: 2, 309: 3, 311: 2, 312: 2, 313: 2, 314: 2, 315: 2, 325: 2, 326: 2, 327: 2, 328: 2, 337: 2, 342: 1, 343: 1, 346: 2, 347: 1, 350: 4,
  31: 3, 48: 2, 61: 3, 119: 4, 293: 4, 295: 3, 301: 3, 169: -1,
};
delete FIXED[169];

const ERRS = { 0: "#NULL!", 7: "#DIV/0!", 15: "#VALUE!", 23: "#REF!", 29: "#NAME?", 36: "#NUM!", 42: "#N/A" };
const quote = (n) => (/^[A-Za-z_][A-Za-z0-9_.]*$/.test(n) ? n : `'${n.replace(/'/g, "''")}'`);

// o : { row, col, shared, sheetNames, own, xti: [{sheet, ext, book}], names: [], externNames: { book: [] } }
export function decompile(d, start, cce, o) {
  const st = []; let p = start; const end = start + cce;
  const pop = () => { if (!st.length) throw new Error("pile vide"); return st.pop(); };
  const cell = (r, c, rr, rc) => `${rc ? "" : "$"}${colName(c)}${rr ? "" : "$"}${r + 1}`;
  const loc = (rowF, colF, rel) => {
    let r = rowF, c = colF & 0xff;
    const relR = !!(colF & 0x8000), relC = !!(colF & 0x4000);
    if (rel) { if (relR) r = (o.row + ((rowF << 16) >> 16)) & 0xffff; if (relC) c = (o.col + ((colF << 24) >> 24)) & 0xff; }
    else c = colF & 0x3fff;
    return { r, c, relR, relC };
  };
  const sheetPrefix = (ixti) => {
    const x = o.xti[ixti]; if (!x || x.ext) throw new Error("référence externe");
    const n = o.sheetNames[x.sheet]; if (n == null) throw new Error("feuille inconnue");
    return x.sheet === o.own ? "" : quote(n) + "!";
  };
  const area = (pre, r1, c1, r2, c2, a1, a2) => {
    const A = cell(r1, c1, a1.relR, a1.relC), B = cell(r2, c2, a2.relR, a2.relC);
    return pre + (A === B ? A : `${A}:${B}`);
  };
  while (p < end) {
    let t = d[p++];
    if (t >= 0x20) t = (t & 0x1f) | 0x20;
    switch (true) {
      case t === 0x01: throw new Error("formule partagée/matricielle");
      case t >= 0x03 && t <= 0x11: {
        const b = pop(), a = pop(); const op = { 3: "+", 4: "-", 5: "*", 6: "/", 7: "^", 8: "&", 9: "<", 10: "<=", 11: "=", 12: ">=", 13: ">", 14: "<>", 15: " ", 16: ",", 17: ":" }[t];
        st.push(t === 16 ? `(${a},${b})` : a + op + b); break;
      }
      case t === 0x12: st.push("+" + pop()); break;
      case t === 0x13: st.push("-" + pop()); break;
      case t === 0x14: st.push(pop() + "%"); break;
      case t === 0x15: st.push("(" + pop() + ")"); break;
      case t === 0x16: st.push(""); break;
      case t === 0x17: {
        const n = d[p], f = d[p + 1]; p += 2; let s = "";
        if (f & 1) { for (let i = 0; i < n; i++) s += String.fromCharCode(u16(d, p + i * 2)); p += n * 2; } else { for (let i = 0; i < n; i++) s += String.fromCharCode(d[p + i]); p += n; }
        st.push(`"${s.replace(/"/g, '""')}"`); break;
      }
      case t === 0x19: {
        const g = d[p], w = u16(d, p + 1); p += 3;
        if (g & 0x04) p += (w + 1) * 2;
        else if (g & 0x10) st.push(`SUM(${pop()})`);
        break;
      }
      case t === 0x1c: st.push(ERRS[d[p++]] || "#VALUE!"); break;
      case t === 0x1d: st.push(d[p++] ? "TRUE" : "FALSE"); break;
      case t === 0x1e: st.push(String(u16(d, p))); p += 2; break;
      case t === 0x1f: { const v = f64(d, p); p += 8; st.push(String(v)); break; }
      case t === 0x21: case t === 0x22: {
        let n, idx;
        if (t === 0x21) { idx = u16(d, p); p += 2; n = FIXED[idx]; if (n == null) throw new Error("fonction " + idx); }
        else { n = d[p] & 0x7f; idx = u16(d, p + 1) & 0x7fff; p += 3; }
        const args = []; for (let i = 0; i < n; i++) args.unshift(pop());
        if (idx === 255) { const name = args.shift(); if (!name) throw new Error("fonction externe"); st.push(`${name}(${args.join(",")})`); break; }
        if (!FN[idx]) throw new Error("fonction " + idx);
        st.push(`${FN[idx]}(${args.join(",")})`); break;
      }
      case t === 0x23: {
        const i = u32(d, p); p += 4; const nm = o.names[i - 1]; if (!nm) throw new Error("nom inconnu"); st.push(nm); break;
      }
      case t === 0x24: case t === 0x2c: {
        const L = loc(u16(d, p), u16(d, p + 2), t === 0x2c && o.shared); p += 4; st.push(cell(L.r, L.c, L.relR, L.relC)); break;
      }
      case t === 0x25: case t === 0x2d: {
        const rel = t === 0x2d && o.shared, c1 = u16(d, p + 4), c2 = u16(d, p + 6);
        const a = loc(u16(d, p), c1, rel), b = loc(u16(d, p + 2), c2, rel); p += 8; st.push(area("", a.r, a.c, b.r, b.c, a, b)); break;
      }
      case t === 0x26: case t === 0x27: case t === 0x28: p += 6; break;
      case t === 0x29: p += 2; break;
      case t === 0x2a: p += 4; st.push("#REF!"); break;
      case t === 0x2b: p += 8; st.push("#REF!"); break;
      case t === 0x39: { // nom externe (fonctions complémentaires comme IFERROR)
        const x = o.xti[u16(d, p)], idx = u32(d, p + 2); p += 6;
        const nm = x && o.externNames[x.book] && o.externNames[x.book][idx - 1]; if (!nm) throw new Error("nom externe");
        st.push(nm.replace(/^_xlfn\./i, "").toUpperCase()); break;
      }
      case t === 0x3a: { const pre = sheetPrefix(u16(d, p)); const L = loc(u16(d, p + 2), u16(d, p + 4), o.shared); p += 6; st.push(pre + cell(L.r, L.c, L.relR, L.relC)); break; }
      case t === 0x3b: {
        const pre = sheetPrefix(u16(d, p)); const a = loc(u16(d, p + 2), u16(d, p + 6), o.shared), b = loc(u16(d, p + 4), u16(d, p + 8), o.shared); p += 10;
        st.push(area(pre, a.r, a.c, b.r, b.c, a, b)); break;
      }
      case t === 0x3c: p += 6; st.push("#REF!"); break;
      case t === 0x3d: p += 10; st.push("#REF!"); break;
      default: throw new Error("jeton 0x" + t.toString(16));
    }
  }
  if (st.length !== 1) throw new Error("expression incomplète");
  return st[0];
}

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
