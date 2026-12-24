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
