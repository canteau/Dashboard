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
