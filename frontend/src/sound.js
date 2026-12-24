import { soundsApi } from "./api.js";

// Alerte sonore d'une tuile : sons embarqués (synthétisés, aucun fichier) ou ajoutés par l'utilisateur (gateway/data/sounds/).
// Réglage par tuile : tile.alert = { on, loop, sound } ; sound = clé d'un son embarqué ou "file:<nom>".
export const BUILTIN = {
  chime: { label: "Carillon", notes: [[880, 0], [1320, 0.18]], dur: 0.5, type: "sine" },
  alarm: { label: "Alarme", notes: [[740, 0], [988, 0.2], [740, 0.4], [988, 0.6]], dur: 0.25, type: "square" },
  sonar: { label: "Sonar", notes: [[660, 0]], dur: 0.9, type: "sine" },
  beep: { label: "Bip", notes: [[1000, 0], [1000, 0.25]], dur: 0.12, type: "square" },
  bell: { label: "Cloche", notes: [[523, 0], [784, 0.02], [1046, 0.04]], dur: 1.2, type: "triangle" },
};
export const DEFAULT_ALERT = { on: false, loop: false, sound: "chime" };
const CYCLE = 1.6; // secondes entre deux répétitions en boucle

// Réglages globaux (tous les sons) : { muted, volume 0..1, dnd, from, to } ; mémorisés en localStorage.
const PREFS_KEY = "dashboard-sound";
const DEFAULT_PREFS = { muted: false, volume: 1, dnd: false, from: "22:00", to: "07:00" };
export function getSoundPrefs() {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) || "{}") }; } catch { return { ...DEFAULT_PREFS }; }
}
export const setSoundPrefs = (patch) => localStorage.setItem(PREFS_KEY, JSON.stringify({ ...getSoundPrefs(), ...patch }));
const toMin = (hhmm) => { const [h, m] = String(hhmm).split(":").map(Number); return (h || 0) * 60 + (m || 0); };
// Silence demandé : interrupteur général ou plage « ne pas déranger » (peut passer minuit).
export function isSilenced(now = new Date()) {
  const p = getSoundPrefs();
  if (p.muted) return true;
  if (!p.dnd) return false;
  const n = now.getHours() * 60 + now.getMinutes(), a = toMin(p.from), b = toMin(p.to);
  return a <= b ? n >= a && n < b : n >= a || n < b;
}

let ctx = null;
const active = new Map(); // tileId -> { stop }
const cache = new Map(); // nom de fichier -> URL d'objet

const audioCtx = () => (ctx ||= new (window.AudioContext || window.webkitAudioContext)());

function playBuiltin(key) {
  const def = BUILTIN[key] || BUILTIN.chime, ac = audioCtx(), t0 = ac.currentTime + 0.02;
  if (ac.state === "suspended") ac.resume();
  for (const [f, at] of def.notes) {
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = def.type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, 0.25 * getSoundPrefs().volume), t0 + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + def.dur);
    o.connect(g).connect(ac.destination);
    o.start(t0 + at); o.stop(t0 + at + def.dur + 0.05);
  }
}

async function fileUrl(name) {
  if (!cache.has(name)) {
    const r = await soundsApi.get(name);
    const bin = Uint8Array.from(atob(r.data), (c) => c.charCodeAt(0));
    cache.set(name, URL.createObjectURL(new Blob([bin], { type: r.mime })));
  }
  return cache.get(name);
}

// Joue une fois (aperçu). Renvoie une fonction d'arrêt pour les sons-fichiers.
export async function playOnce(sound) {
  if (sound?.startsWith("file:")) {
    const a = new Audio(await fileUrl(sound.slice(5)));
    a.volume = Math.min(1, Math.max(0, getSoundPrefs().volume));
    await a.play();
    return () => a.pause();
  }
  playBuiltin(sound);
  return () => {};
}

export const isAlerting = (tileId) => active.has(tileId);

// Problème détecté sur la tuile : joue le son choisi, en boucle jusqu'à acquittement si demandé.
export function raiseAlert(tileId, alert) {
  if (!alert?.on || active.has(tileId) || isSilenced()) return;
  let stopOne = () => {}, timer = null, dead = false;
  const cycle = async () => {
    try { stopOne = await playOnce(alert.sound); } catch { /* lecture refusée : on abandonne en silence */ }
    if (alert.loop && !dead && !isSilenced()) timer = setTimeout(cycle, CYCLE * 1000);
    else stop();
  };
  const stop = () => { dead = true; clearTimeout(timer); stopOne(); active.delete(tileId); window.dispatchEvent(new CustomEvent("alert-state", { detail: tileId })); };
  active.set(tileId, { stop });
  window.dispatchEvent(new CustomEvent("alert-state", { detail: tileId }));
  cycle();
}

export function ackAlert(tileId) { active.get(tileId)?.stop(); }

export const fileToBase64 = (file) => new Promise((res, rej) => {
  const fr = new FileReader();
  fr.onload = () => res(String(fr.result).split(",")[1] || "");
  fr.onerror = () => rej(fr.error);
  fr.readAsDataURL(file);
});
export const forgetSound = (name) => { const u = cache.get(name); if (u) URL.revokeObjectURL(u); cache.delete(name); };
