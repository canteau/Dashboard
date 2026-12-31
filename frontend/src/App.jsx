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
