// Mode débogage : désactivé par défaut. Une fois activé, il garde en mémoire (tampon circulaire) la console, les erreurs, les appels
// réseau vers la Gateway (méthode, chemin, statut, durée : jamais les corps, en-têtes ni valeurs de requête) et un instantané des tuiles
// (type, position, taille). À la désactivation, `stop()` renvoie le rapport à enregistrer ; rien ne quitte la machine.
import { useSyncExternalStore } from "react";
import { API } from "./api.js";

const KEY = "dashboard-debug";
const MAX = 3000;
const LEVELS = ["log", "info", "warn", "error", "debug"];

let on = false;
let buf = [];
let started = 0;
let restore = null;
let report = null; // rapport prêt à enregistrer (fenêtre de fin de session)
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export function redact(text) {
  return String(text)
    .replace(/(bearer\s+)[\w.~+/=-]{8,}/gi, "$1[masqué]")
    .replace(/((?:token|password|passwd|secret|api[_-]?key|authorization|cookie)["']?\s*[:=]\s*["']?)[^\s"',;&}]{3,}/gi, "$1[masqué]")
    .replace(/([?&](?:token|key|password|secret|auth)=)[^&\s"']+/gi, "$1[masqué]");
}

const clip = (s, n = 2000) => { const x = redact(s); return x.length > n ? x.slice(0, n) + "…[tronqué]" : x; };
const fmt = (a) => { try { return typeof a === "string" ? a : a instanceof Error ? `${a.name}: ${a.message}\n${a.stack || ""}` : JSON.stringify(a); } catch { return String(a); } };

export function push(kind, data) {
  if (!on) return;
  buf.push({ t: Date.now() - started, kind, ...data });
  if (buf.length > MAX) buf.splice(0, buf.length - MAX);
}

// Chemin seul : les valeurs de la query string (jetons, filtres) ne sont jamais conservées.
export function safeUrl(u) {
  try {
    const x = new URL(String(u), "http://local");
    const keys = [...x.searchParams.keys()];
    return x.pathname + (keys.length ? `?${keys.join("&")}` : "");
  } catch { return String(u).slice(0, 80); }
}

function hook() {
  const saved = { console: {}, fetch: window.fetch };
  for (const lv of LEVELS) {
    const orig = console[lv];
    saved.console[lv] = orig;
    console[lv] = (...a) => { push("console", { level: lv, msg: clip(a.map(fmt).join(" ")) }); orig.apply(console, a); };
  }
  const onErr = (e) => push("error", { msg: clip(e.message || String(e.error)), src: `${String(e.filename || "").split("/").pop()}:${e.lineno || 0}`, stack: clip(e.error?.stack || "", 3000) });
  const onRej = (e) => push("error", { msg: clip(`Promesse rejetée : ${fmt(e.reason)}`), stack: clip(e.reason?.stack || "", 3000) });
  window.addEventListener("error", onErr);
  window.addEventListener("unhandledrejection", onRej);
  window.fetch = async (input, init) => {
    const url = safeUrl(typeof input === "string" ? input : input?.url), method = (init?.method || input?.method || "GET").toUpperCase(), t0 = performance.now();
    try {
      const r = await saved.fetch.call(window, input, init);
      push("net", { method, url, status: r.status, ms: Math.round(performance.now() - t0) });
      return r;
    } catch (e) {
      push("net", { method, url, error: clip(e.message), ms: Math.round(performance.now() - t0) });
      throw e;
    }
  };
  return () => {
    for (const lv of LEVELS) console[lv] = saved.console[lv];
    window.fetch = saved.fetch;
    window.removeEventListener("error", onErr);
    window.removeEventListener("unhandledrejection", onRej);
  };
}

export function snapshot() {
  const root = document.documentElement;
  const tiles = [...document.querySelectorAll(".tile")].map((el) => ({
    id: el.dataset.tileId || undefined, title: el.querySelector(".tile-title")?.textContent?.slice(0, 40),
    x: Math.round(el.offsetLeft), y: Math.round(el.offsetTop), w: el.offsetWidth, h: el.offsetHeight,
  }));
  return {
    theme: root.dataset.theme, eco: root.dataset.eco, lang: root.lang, tiles,
    storageKeys: Object.keys(localStorage).filter((k) => k.startsWith("dashboard")),
    userAgent: navigator.userAgent, screen: `${screen.width}x${screen.height}@${window.devicePixelRatio}`, window: `${innerWidth}x${innerHeight}`,
    jsHeapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
  };
}

export const isOn = () => on;

export function start() {
  if (on) return;
  on = true; started = Date.now(); buf = []; report = null;
  restore = hook();
  localStorage.setItem(KEY, "1");
  push("session", { msg: "Mode débogage activé" });
  emit();
}

// Arrête la collecte et prépare le rapport (renvoyé aussi, et lisible par `pendingReport()` pour la fenêtre d'enregistrement).
export async function stop() {
  if (!on) return null;
  push("session", { msg: "Mode débogage désactivé" });
  const events = buf.slice();
  const durationS = Math.round((Date.now() - started) / 1000);
  const snap = snapshot();
  let host = null;
  try { host = await window.dashboard?.debug?.collect?.(); } catch { /* hors Electron */ }
  let health = null;
  try { const r = await fetch(`${API}/api/health`); if (r.ok) health = await r.json(); } catch { /* Gateway indisponible */ }
  restore?.(); restore = null; on = false; buf = [];
  localStorage.removeItem(KEY);
  report = {
    format: "dashboard-debug/1", generated: new Date().toISOString(), durationS,
    counts: { events: events.length, errors: events.filter((e) => e.kind === "error" || e.level === "error").length, net: events.filter((e) => e.kind === "net").length },
    interface: snap, host, health, events,
  };
  emit();
  return report;
}

export const pendingReport = () => report;
export const dismissReport = () => { report = null; emit(); };
export const reportText = (r) => redact(JSON.stringify(r, null, 1));

// Reprise après un rechargement de la fenêtre pendant une session de débogage.
export function resume() { if (localStorage.getItem(KEY) === "1") start(); }

const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export function useDebug() {
  const o = useSyncExternalStore(subscribe, () => on);
  const r = useSyncExternalStore(subscribe, () => report);
  return { on: o, report: r };
}
