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
