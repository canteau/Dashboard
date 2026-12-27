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
