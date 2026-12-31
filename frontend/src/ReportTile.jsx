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
