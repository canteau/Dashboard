import { useEffect, useState } from "react";
import { llmApi } from "./api.js";

// Moteur LLM actif { active, fallback } : `active` = « openai · modèle · url » ou « LLM local embarqué… » (null tant que non chargé) ;
// `fallback` = raison si le LLM distant n'a pas répondu et que le LLM local de secours a pris le relais.
// `down` = raison si le LLM distant est en échec sans secours ; `unreachable` = la Gateway ne répond pas.
// Se met à jour dès que le moteur change (événement « llm-changed » émis après chaque enregistrement).
export default function useLlm() {
  const [state, setState] = useState({ active: null, fallback: null, down: null, gpu: null, unreachable: false });
  useEffect(() => {
    let off = false;
    const load = () => llmApi.get().then((c) => !off && setState({ active: c.active, fallback: c.fallback, down: c.down, gpu: c.local?.gpu || null, unreachable: false })).catch(() => !off && setState((s) => ({ ...s, active: s.active ?? "", unreachable: true })));
    load();
    window.addEventListener("llm-changed", load);
    return () => { off = true; window.removeEventListener("llm-changed", load); };
  }, []);
  return state;
}
