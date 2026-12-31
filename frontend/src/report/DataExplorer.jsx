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
