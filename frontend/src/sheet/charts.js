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
