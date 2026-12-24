import { useEffect, useState } from "react";

// Notifications de bureau : mail urgent, rendez-vous imminent, nouveau ticket Jira. Déclenchées par les tuiles ouvertes
// (qui connaissent déjà les données : aucun appel supplémentaire). Réglages dans le menu + (localStorage), dédoublonnage
// persistant (une notification n'est jamais répétée, même après un redémarrage).
const PREFS = "dashboard-notify", SEEN = "dashboard-notified", BASE = "dashboard-seen-";
const DEFAULTS = { on: true, mail: true, rdv: true, ticket: true };

const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
export const getNotifyPrefs = () => ({ ...DEFAULTS, ...read(PREFS, {}) });
export function setNotifyPrefs(p) {
  localStorage.setItem(PREFS, JSON.stringify({ ...getNotifyPrefs(), ...p }));
  window.dispatchEvent(new Event("notify-prefs"));
}
export function useNotifyPrefs() {
  const [p, setP] = useState(getNotifyPrefs);
  useEffect(() => { const f = () => setP(getNotifyPrefs()); window.addEventListener("notify-prefs", f); return () => window.removeEventListener("notify-prefs", f); }, []);
  return p;
}

// cat : "mail" | "rdv" | "ticket". key : identifiant stable de l'événement (dédoublonnage).
export function notify(cat, key, title, body = "") {
  const p = getNotifyPrefs();
  if (!p.on || !p[cat]) return false;
  const id = `${cat}:${key}`;
  const seen = read(SEEN, []);
  if (seen.includes(id)) return false;
  localStorage.setItem(SEEN, JSON.stringify([...seen, id].slice(-300)));
  if (window.dashboard?.notify) window.dashboard.notify(title, body);
  else if ("Notification" in window && Notification.permission === "granted") new Notification(title, { body }); // navigateur de dev
  return true;
}

// Éléments apparus depuis la dernière fois pour `source` (liste d'identifiants). 1re fois : on mémorise sans rien signaler.
export function newSince(source, ids) {
  const k = BASE + source;
  const old = read(k, null);
  localStorage.setItem(k, JSON.stringify(ids.slice(-500)));
  if (old === null) return [];
  const had = new Set(old);
  return ids.filter((i) => !had.has(i));
}
