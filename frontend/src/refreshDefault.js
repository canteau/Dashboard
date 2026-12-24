import { useEffect, useState } from "react";

// Délai (minutes) d'actualisation automatique des tuiles qui n'ont pas de réglage propre (0 = manuel).
// Réglé dans le panneau « Moteur LLM », enregistré côté Gateway (data/llm.json) ; ici une copie en mémoire.
let value = 30;
export const getRefreshDefault = () => value;
export function setRefreshDefault(v) {
  const n = Number.isFinite(Number(v)) ? Number(v) : 30;
  if (n === value) return;
  value = n;
  window.dispatchEvent(new Event("refresh-default-changed"));
}
export function useRefreshDefault() {
  const [v, setV] = useState(value);
  useEffect(() => {
    const f = () => setV(value);
    window.addEventListener("refresh-default-changed", f);
    f();
    return () => window.removeEventListener("refresh-default-changed", f);
  }, []);
  return v;
}
