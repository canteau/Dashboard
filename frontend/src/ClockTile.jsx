import { useEffect, useMemo, useRef, useState } from "react";
import { asleep } from "./sleep.js";
import { weatherApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import { Landmark } from "./landmarks.jsx";

// Tuile horloge : l'heure d'une ville au choix (fuseau IANA donné par la recherche Open-Meteo), en numérique ou sur cadran.
// Réglage dans la tuile (⚙) ; l'heure vient de l'horloge de la machine, convertie dans le fuseau de la ville (aucun appel réseau en marche).
const validTz = (tz) => { try { new Intl.DateTimeFormat("fr", { timeZone: tz }); return true; } catch { return false; } };

function useNow(ms) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(new Date()); }, ms); return () => clearInterval(id); }, [ms]);
  return now;
}

// h, m, s, date et décalage dans le fuseau demandé
function zoned(now, tz, locale, h12) {
  const tzOk = tz && validTz(tz) ? tz : undefined;
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tzOk, hour: "numeric", minute: "numeric", second: "numeric", hourCycle: "h23" })
    .formatToParts(now).filter((x) => x.type !== "literal").map((x) => [x.type, +x.value]));
  const date = new Intl.DateTimeFormat(locale, { timeZone: tzOk, weekday: "long", day: "numeric", month: "long" }).format(now);
  const pad = (n) => String(n).padStart(2, "0");
  const hh = h12 ? (p.hour % 12 || 12) : pad(p.hour);
  return { h: p.hour, m: p.minute, s: p.second, hh, mm: pad(p.minute), ss: pad(p.second), ampm: h12 ? (p.hour < 12 ? "AM" : "PM") : "", date };
}

export default function ClockTile({ clock, onClock, onEditing }) {
  const { t, locale } = useI18n();
  const city = clock?.city;
  const mode = clock?.mode || "digital";
  const [editing, setEditingRaw] = useState(!city);
  const setEditing = (v) => { setEditingRaw(v); onEditing?.(v); };
  useEffect(() => { onEditing?.(!city); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const now = useNow(1000);
  const z = useMemo(() => (city ? zoned(now, city.tz, locale, !!clock?.h12) : null), [now, city, locale, clock?.h12]);

  if (editing) return <ClockForm initial={clock} onCancel={city ? () => setEditing(false) : null} onSave={(c) => { onClock(c, { resize: !city }); setEditing(false); }} />;

  return (
    <div className="clk" title={`${city.name} · ${city.tz || t("heure locale")}`}>
      {mode === "analog" ? <Dial z={z} /> : (
        <div className="clk-digital">
          <div className="clk-time">{z.hh}:{z.mm}<small>:{z.ss}</small>{z.ampm && <em>{z.ampm}</em>}</div>
        </div>
      )}
      <div className="clk-city"><Landmark city={city} className="clk-lm" />{city.name}</div>
      <div className="clk-date">{z.date}</div>
      <div className="clk-tools" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <button title={t("Cadran / numérique")} onClick={() => onClock({ ...clock, mode: mode === "analog" ? "digital" : "analog" })}>{mode === "analog" ? "12:34" : "🕐"}</button>
        <button title={t("Choisir la ville et l'affichage")} onClick={() => setEditing(true)}>⚙</button>
      </div>
    </div>
  );
}

function Dial({ z }) {
  const sec = z.s, min = z.m + sec / 60, hr = (z.h % 12) + min / 60;
  const hand = (deg, len, w, cls) => <line className={cls} x1="50" y1="50" x2="50" y2={50 - len} strokeWidth={w} strokeLinecap="round" transform={`rotate(${deg} 50 50)`} />;
  return (
    <svg className="clk-dial" viewBox="0 0 100 100" role="img">
      <circle className="clk-face" cx="50" cy="50" r="47" />
      {Array.from({ length: 60 }, (_, i) => {
        const big = i % 5 === 0;
        return <line key={i} className={big ? "clk-tick big" : "clk-tick"} x1="50" y1={big ? 6 : 5.5} x2="50" y2={big ? 12 : 8} transform={`rotate(${i * 6} 50 50)`} />;
      })}
      {[12, 3, 6, 9].map((n) => { const a = (n * 30 - 90) * Math.PI / 180; return <text key={n} className="clk-num" x={50 + 32 * Math.cos(a)} y={50 + 32 * Math.sin(a)} textAnchor="middle" dominantBaseline="central">{n}</text>; })}
      {hand(hr * 30, 24, 3.2, "clk-h")}
      {hand(min * 6, 36, 2.2, "clk-m")}
      {hand(sec * 6, 40, 0.9, "clk-s")}
      <circle className="clk-pin" cx="50" cy="50" r="2.4" />
    </svg>
  );
}

function ClockForm({ initial, onSave, onCancel }) {
  const { t } = useI18n();
  const [q, setQ] = useState(initial?.city?.name || "");
  const [results, setResults] = useState([]);
  const [city, setCity] = useState(initial?.city || null);
  const [mode, setMode] = useState(initial?.mode || "digital");
  const [h12, setH12] = useState(!!initial?.h12);
  const [state, setState] = useState({ kind: "", text: "" });
  const seq = useRef(0);

  useEffect(() => { // recherche différée : une requête par pause de frappe
    if (q.trim().length < 2 || q.trim() === city?.name) { setResults([]); return; }
    const n = ++seq.current;
    const id = setTimeout(async () => {
      setState({ kind: "", text: t("Recherche…") });
      try {
        const r = await weatherApi.search(q);
        if (n !== seq.current) return;
        setResults(r); setState({ kind: r.length ? "" : "err", text: r.length ? "" : t("Aucune ville trouvée") });
      } catch (e) { if (n === seq.current) setState({ kind: "err", text: e.message }); }
    }, 250);
    return () => clearTimeout(id);
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (r) => { setCity({ name: r.name, country: r.country, country_code: r.country_code || "", region: r.region, tz: r.timezone || "" }); setQ(r.name); setResults([]); };
  return (
    <div className="wx-form" onPointerDown={(e) => e.stopPropagation()}>
      <input value={q} autoFocus placeholder={t("Ville (ex. Lyon, Montréal, Tokyo)")} onChange={(e) => { setQ(e.target.value); if (city && e.target.value !== city.name) setCity(null); }} />
      {state.text && <p className={state.kind === "err" ? "err" : "muted"}>{state.text}</p>}
      {results.length > 0 && (
        <ul className="wx-results">
          {results.map((r, i) => <li key={i}><button onClick={() => pick(r)}>{r.name}<small>{[r.region, r.country].filter(Boolean).join(", ")}{r.timezone ? ` · ${r.timezone}` : ""}</small></button></li>)}
        </ul>
      )}
      {city && <p className="wx-picked"><Landmark city={city} className="clk-lm-s" /> 📍 {[city.name, city.region, city.country].filter(Boolean).join(", ")}{city.tz ? ` · ${city.tz}` : ""}</p>}
      <div className="wx-units" role="radiogroup" aria-label={t("Affichage")}>
        {[["digital", t("Numérique")], ["analog", t("Cadran")]].map(([id, name]) => <button key={id} className={mode === id ? "on" : ""} onClick={() => setMode(id)}>{name}</button>)}
      </div>
      {mode === "digital" && (
        <div className="wx-units" role="radiogroup" aria-label={t("Format")}>
          {[[false, t("24 h")], [true, t("12 h (AM/PM)")]].map(([v, name]) => <button key={String(v)} className={h12 === v ? "on" : ""} onClick={() => setH12(v)}>{name}</button>)}
        </div>
      )}
      <div className="launch-row">
        <button className="launch-ok" disabled={!city} onClick={() => onSave({ city, mode, h12 })}>{t("Enregistrer")}</button>
        {onCancel && <button onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </div>
  );
}
