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
