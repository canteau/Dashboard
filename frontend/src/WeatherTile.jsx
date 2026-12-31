import { useCallback, useEffect, useRef, useState } from "react";
import { asleep } from "./sleep.js";
import { weatherApi } from "./api.js";
import { useI18n } from "./i18n.jsx";
import NetError from "./NetError.jsx";
import { useRefreshPulse } from "./refreshPulse.js";
import { WEATHER_LABELS, WeatherIcon } from "./weatherIcons.jsx";

const REFRESH_MIN = 15; // la météo bouge lentement : une relance toutes les 15 min suffit (cache Gateway de 10 min)

// Tuile météo : image (soleil, nuage, pluie…), nom de la ville et température. Ville et unité (°C / °F) se règlent
// dans la tuile (⚙) ; un clic ouvre le détail (humidité, vent, prévisions). Données : MCP météo (Open-Meteo, sans clé).
export default function WeatherTile({ weather, onWeather, onOpenDetail, onEditing }) {
  const { t, locale } = useI18n();
  const pulse = useRefreshPulse();
  const city = weather?.city;
  const unit = weather?.unit || "celsius";
  const [editing, setEditingRaw] = useState(!city);
  const setEditing = (v) => { setEditingRaw(v); onEditing?.(v); };
  useEffect(() => { onEditing?.(!city); }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const [data, setData] = useState(null);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const load = useCallback(async (force = false, quiet = false) => {
    if (!city) return;
    setLoading(true); setErr("");
    try {
      const d = await weatherApi.get(city.lat, city.lon, unit, force);
      if (!alive.current) return;
      setData(d);
      if (!quiet) pulse();
    } catch (e) { if (alive.current) setErr(e.message); } finally { if (alive.current) setLoading(false); }
  }, [city?.lat, city?.lon, unit]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setData(null); load(false, true); }, [load]);
  useEffect(() => { if (!city) return; const id = setInterval(() => { if (!asleep()) load(true); }, REFRESH_MIN * 60000); return () => clearInterval(id); }, [load, city]);

  useEffect(() => { // réseau revenu : on n'attend pas le prochain cycle
    const again = () => load(true, true);
    window.addEventListener("online", again);
    return () => window.removeEventListener("online", again);
  }, [load]);

  const label = (k) => t(WEATHER_LABELS[k] || "Couvert");
  const openDetail = () => data && onOpenDetail?.({
    key: `wx:${city.lat.toFixed(2)},${city.lon.toFixed(2)}`, type: "tool", title: `${t("Météo")} · ${city.name}`,
    data: {
      [t("ville")]: [city.name, city.region, city.country].filter(Boolean).join(", "),
      [t("conditions")]: label(data.icon),
      [t("température")]: `${data.temperature}${data.temperature_symbol}`,
      [t("ressenti")]: `${data.feels_like}${data.temperature_symbol}`,
      [t("aujourd'hui")]: `${data.today.min}${data.temperature_symbol} / ${data.today.max}${data.temperature_symbol} · ${t("pluie {p} %", { p: data.today.rain_probability ?? 0 })}`,
      [t("humidité")]: `${data.humidity} %`,
      [t("vent")]: `${data.wind} ${data.wind_symbol}`,
      [t("précipitations")]: `${data.precipitation} mm`,
      [t("prévisions")]: data.forecast.map((f) => `${new Date(f.date + "T12:00").toLocaleDateString(locale, { weekday: "short", day: "numeric" })} · ${label(f.icon)} · ${f.min}${data.temperature_symbol} / ${f.max}${data.temperature_symbol} · ${t("pluie {p} %", { p: f.rain_probability ?? 0 })}`),
      [t("mis à jour")]: new Date(data.updated).toLocaleString(locale),
      [t("source")]: "Open-Meteo",
    },
  });

  if (editing) return <CityForm initial={weather} onCancel={city ? () => setEditing(false) : null}
    onSave={(w) => { onWeather(w, { resize: true }); setEditing(false); }} />;

  return (
    <div className={`wx ${loading ? "busy" : ""}`} role="button" tabIndex={0} onClick={openDetail} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && openDetail()}
      title={data ? t("{city} : {cond}. Clic : détail et prévisions", { city: city.name, cond: label(data.icon) }) : city.name}>
      <div className="wx-img">{data ? <WeatherIcon kind={data.icon} size={96} /> : <span className="wx-wait">{err ? "⚠" : "…"}</span>}</div>
      <div className="wx-city">{city.name}</div>
      <div className="wx-temp">{data ? `${data.temperature}${data.temperature_symbol}` : "—"}</div>
      {data && <div className="wx-sub">{label(data.icon)} · {data.today.min}° / {data.today.max}°</div>}
      <NetError error={err} compact><div className="wx-err" title={err}>{err}</div></NetError>
      <div className="wx-tools" onClick={(e) => e.stopPropagation()} onPointerDown={(e) => e.stopPropagation()}>
        <button title={t("Changer d'unité")} onClick={() => onWeather({ ...weather, unit: unit === "celsius" ? "fahrenheit" : "celsius" })}>{unit === "celsius" ? "°C" : "°F"}</button>
        <button title={t("Actualiser")} onClick={() => load(true)}>↻</button>
        <button title={t("Choisir la ville et l'unité")} onClick={() => setEditing(true)}>⚙</button>
      </div>
    </div>
  );
}

function CityForm({ initial, onSave, onCancel }) {
  const { t } = useI18n();
  const [q, setQ] = useState(initial?.city?.name || "");
  const [results, setResults] = useState([]);
  const [city, setCity] = useState(initial?.city || null);
  const [unit, setUnit] = useState(initial?.unit || "celsius");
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

  const pick = (r) => { setCity({ name: r.name, country: r.country, region: r.region, lat: r.latitude, lon: r.longitude }); setQ(r.name); setResults([]); };
  return (
    <div className="wx-form" onPointerDown={(e) => e.stopPropagation()}>
      <input value={q} autoFocus placeholder={t("Ville (ex. Lyon, Montréal, Tokyo)")} onChange={(e) => { setQ(e.target.value); if (city && e.target.value !== city.name) setCity(null); }} />
      {state.text && <p className={state.kind === "err" ? "err" : "muted"}>{state.text}</p>}
      {results.length > 0 && (
        <ul className="wx-results">
          {results.map((r, i) => <li key={i}><button onClick={() => pick(r)}>{r.name}<small>{[r.region, r.country].filter(Boolean).join(", ")}</small></button></li>)}
        </ul>
      )}
      {city && <p className="wx-picked">📍 {[city.name, city.region, city.country].filter(Boolean).join(", ")}</p>}
      <div className="wx-units" role="radiogroup" aria-label={t("Unité")}>
        {[["celsius", "°C Celsius"], ["fahrenheit", "°F Fahrenheit"]].map(([id, name]) => (
          <button key={id} className={unit === id ? "on" : ""} onClick={() => setUnit(id)}>{name}</button>
        ))}
      </div>
      <div className="launch-row">
        <button className="launch-ok" disabled={!city} onClick={() => onSave({ city, unit })}>{t("Enregistrer")}</button>
        {onCancel && <button onClick={onCancel}>{t("Annuler")}</button>}
      </div>
    </div>
  );
}
