// Mode sommeil des autres écrans : quand la fenêtre est masquée (réduite, autre bureau/écran), les tuiles
// suspendent leurs minuteries et les animations CSS sont gelées. Réglage localStorage `dashboard-sleep`
// (défaut ON ; OFF = comportement d'avant).
const KEY = "dashboard-sleep";

export function sleepEnabled() {
  try { return localStorage.getItem(KEY) !== "off"; } catch { return true; }
}

export function setSleepEnabled(on) {
  try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* sans stockage */ }
  applySleep();
  window.dispatchEvent(new Event("sleep-changed"));
}

// Vrai si les tâches de fond doivent être suspendues.
export const asleep = () => sleepEnabled() && document.hidden;

// Exécute `fn` tout de suite, ou au réveil si la fenêtre dort ; renvoie une fonction d'annulation.
export function whenAwake(fn) {
  if (!asleep()) { fn(); return () => {}; }
  const h = () => { if (!asleep()) { document.removeEventListener("visibilitychange", h); window.removeEventListener("sleep-changed", h); fn(); } };
  document.addEventListener("visibilitychange", h);
  window.addEventListener("sleep-changed", h);
  return () => { document.removeEventListener("visibilitychange", h); window.removeEventListener("sleep-changed", h); };
}

export function applySleep() {
  document.documentElement.dataset.sleep = asleep() ? "on" : "off";
}

export function initSleep() {
  applySleep();
  document.addEventListener("visibilitychange", applySleep);
}
