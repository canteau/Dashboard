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
