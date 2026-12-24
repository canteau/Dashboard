import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import en from "./locales/en/index.js";

// i18n français / anglais, sans dépendance. La CLÉ d'une traduction est le texte FRANÇAIS lui-même :
//   const t = useT();   t("Fermer")   t("{n} messages", { n: 3 })
// Français = le texte tel quel ; anglais = locales/en/*.js (clé manquante : le français s'affiche et, en dev, un avertissement est émis).
// Langue : préférence « auto » (langue du système : français si elle commence par « fr », sinon anglais), « fr » ou « en »,
// mémorisée (localStorage) ; le changement est immédiat (tout le contexte se met à jour, sans rechargement).
const KEY = "dashboard-lang";
const detect = () => (String((navigator.languages && navigator.languages[0]) || navigator.language || "fr").toLowerCase().startsWith("fr") ? "fr" : "en");
const readPref = () => { try { const v = localStorage.getItem(KEY); return v === "fr" || v === "en" ? v : "auto"; } catch { return "auto"; } };

let current = readPref() === "auto" ? detect() : readPref(); // langue effective, lisible hors React (tr, locale)
const warned = new Set();

function translate(lang, fr, vars) {
  let s = fr;
  if (lang === "en") {
    s = en[fr];
    if (s === undefined) {
      s = fr;
      if (import.meta.env.DEV && !warned.has(fr)) { warned.add(fr); console.warn(`[i18n] traduction anglaise manquante : « ${fr} »`); }
    }
  }
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : s;
}

export const tr = (fr, vars) => translate(current, fr, vars); // hors composant (rendu non réactif : à éviter dans l'interface)
export const localeOf = (lang) => (lang === "en" ? "en-US" : "fr-FR");
export const locale = () => localeOf(current);

const Ctx = createContext({ lang: current, pref: "auto", setPref: () => {}, t: tr, locale: locale() });

export function I18nProvider({ children }) {
  const [pref, setPrefState] = useState(readPref);
  const [sys, setSys] = useState(detect);
  const lang = pref === "auto" ? sys : pref;
  current = lang;
  const setPref = useCallback((p) => {
    const v = p === "fr" || p === "en" ? p : "auto";
    try { v === "auto" ? localStorage.removeItem(KEY) : localStorage.setItem(KEY, v); } catch { /* stockage indisponible : préférence non mémorisée */ }
    setPrefState(v);
  }, []);
  useEffect(() => { const h = () => setSys(detect()); window.addEventListener("languagechange", h); return () => window.removeEventListener("languagechange", h); }, []);
  useEffect(() => { document.documentElement.lang = lang; window.dashboard?.setLang?.(lang, pref); }, [lang, pref]);
  const value = useMemo(() => ({ lang, pref, setPref, t: (fr, vars) => translate(lang, fr, vars), locale: localeOf(lang) }), [lang, pref, setPref]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export const useI18n = () => useContext(Ctx); // { lang, pref, setPref, t, locale }
export const useT = () => useContext(Ctx).t;
