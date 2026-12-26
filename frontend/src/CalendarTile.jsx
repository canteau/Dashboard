import { useEffect, useMemo, useState } from "react";
import { asleep } from "./sleep.js";
import { useRefreshDefault } from "./refreshDefault.js";
import { useRefreshPulse } from "./refreshPulse.js";
import { createPortal } from "react-dom";
import { secureGet } from "./api.js";
import { LockedNotice, useLockedMcps } from "./VaultNotice.jsx";
import { useT, useI18n } from "./i18n.jsx";
import { notify } from "./notify.js";

const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const monday = (d) => addDays(d, -((d.getDay() + 6) % 7));
const hhmm = (s, locale) => new Date(s).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" });
const dayLabel = (d, opts, locale) => d.toLocaleDateString(locale, opts);

const mod = (s) => { const d = new Date(s); return d.getHours() * 60 + d.getMinutes(); };

// Place les rendez-vous d'un jour côte à côte quand ils se chevauchent : renvoie [{e, col, cols}].
function layoutDay(events) {
  const evs = events.filter((e) => !e.all_day).map((e) => ({ e, s: mod(e.start), t: Math.max(mod(e.end), mod(e.start) + 15) })).sort((a, b) => a.s - b.s || b.t - a.t);
  const out = [];
  let cluster = [], clusterEnd = -1;
  const flush = () => { const cols = Math.max(1, ...cluster.map((x) => x.col + 1)); cluster.forEach((x) => out.push({ ...x, cols })); cluster = []; };
  for (const x of evs) {
    if (cluster.length && x.s >= clusterEnd) { flush(); clusterEnd = -1; }
    const used = new Set(cluster.filter((c) => c.t > x.s).map((c) => c.col));
    let col = 0; while (used.has(col)) col++;
    cluster.push({ ...x, col });
    clusterEnd = Math.max(clusterEnd, x.t);
  }
  flush();
  return out;
}

// Tuile agenda : rendez-vous du jour ou de la semaine d'Outlook, lus directement via le MCP (aucun LLM).
// Réglages enregistrés dans la tuile : `period` (day | week) et `refresh` (minutes entre deux actualisations, 0 = manuel).
export default function CalendarTile({ onProblem, settings, onSettings, onOpenDetail }) {
  const t = useT();
  const locked = useLockedMcps();
  const { locale } = useI18n();
  const period = settings?.period || "day";
  const dflt = useRefreshDefault();
  const refresh = settings?.refresh ?? dflt;
  const [anchor, setAnchor] = useState(() => new Date()); // jour affiché (navigation ◀ ▶)
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const pulse = useRefreshPulse();
  const [loading, setLoading] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [ranAt, setRanAt] = useState(0);
  const [tip, setTip] = useState(null); // info-bulle au survol d'un rendez-vous de la grille
  const view = settings?.views?.[period] || (period === "week" ? "grid" : "list"); // grille horaire ou liste, au choix, pour le jour comme pour la semaine
  const grid = view === "grid";

  const start = period === "week" ? iso(monday(anchor)) : iso(anchor);
  const load = async (force = false) => {
    setLoading(true); setError("");
    try {
      const d = await secureGet(`/api/outlook/calendar?period=${period}&start=${start}${force ? "&force=1" : ""}`);
      setData(d);
      if (!d?.cached) pulse();
    } catch (e) { onProblem?.(); setError(e.message); }
    setRanAt(Date.now()); setLoading(false);
  };
  // Notification 10 min avant chaque rendez-vous (immédiate si on est déjà dans la fenêtre)
  useEffect(() => {
    const timers = [];
    for (const e of data?.events || []) {
      if (e.all_day || e.cancelled) continue;
      const st = new Date(e.start).getTime(), at = st - 10 * 60000, nowMs = Date.now();
      if (st <= nowMs) continue;
      const fire = () => notify("rdv", e.id + e.start, t("Rendez-vous dans {n} min", { n: Math.max(1, Math.round((st - Date.now()) / 60000)) }), `${e.subject} – ${hhmm(e.start, locale)}`);
      if (at <= nowMs) fire(); else if (at - nowMs < 2147000000) timers.push(setTimeout(fire, at - nowMs));
    }
    return () => timers.forEach(clearTimeout);
  }, [data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { load(); }, [period, start]); // eslint-disable-line react-hooks/exhaustive-deps

  // Actualisation espacée de `refresh` minutes après la dernière lecture (pas de boucle serrée : ménage Exchange).
  useEffect(() => {
    if (!refresh || !ranAt) return;
    const id = setTimeout(() => load(), Math.max(5000, ranAt + refresh * 60000 - Date.now()));
    return () => clearTimeout(id);
  }, [ranAt, refresh]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { const id = setInterval(() => { if (!asleep()) setNow(Date.now()); }, 30000); return () => clearInterval(id); }, []);

  const step = period === "week" ? 7 : 1;
  const title = period === "week"
    ? `${dayLabel(monday(anchor), { day: "numeric", month: "short" }, locale)} – ${dayLabel(addDays(monday(anchor), 6), { day: "numeric", month: "short", year: "numeric" }, locale)}`
    : dayLabel(anchor, { weekday: "long", day: "numeric", month: "long", year: "numeric" }, locale);

  // Rendez-vous groupés par jour (un événement sur plusieurs jours apparaît à son jour de début).
  const days = useMemo(() => {
    const first = period === "week" ? monday(anchor) : anchor;
    const n = period === "week" ? 7 : 1;
    const groups = Array.from({ length: n }, (_, i) => ({ date: addDays(first, i), events: [] }));
    for (const e of data?.events || []) {
      const k = e.start.slice(0, 10);
      (groups.find((g) => iso(g.date) === k) || groups[0]).events.push(e);
    }
    return groups;
  }, [data, anchor, period]);

  const isToday = (d) => iso(d) === iso(new Date());
  const live = (e) => !e.all_day && !e.cancelled && new Date(e.start) <= now && now < new Date(e.end);
  const open = (e) => onOpenDetail?.({
    key: `cal:${e.id}`, type: "tool", title: e.subject,
    data: { [t("sujet")]: e.subject, [t("début")]: new Date(e.start).toLocaleString(locale), [t("fin")]: new Date(e.end).toLocaleString(locale),
      [t("lieu")]: e.location, [t("organisateur")]: e.organizer ? `${e.organizer.name} <${e.organizer.email}>` : "", [t("participants")]: String(e.attendees),
      [t("statut")]: e.status, [t("annulé")]: e.cancelled ? t("oui") : t("non"), [t("récurrent")]: e.recurring ? t("oui") : t("non"), [t("catégories")]: e.categories.join(", ") },
  });
  const mins = Math.max(0, Math.round((ranAt + refresh * 60000 - now) / 60000));

  return (
    <div className={`cal ${grid ? "cal-fit" : ""}`}>
      <div className="cal-bar">
        <div className="cal-nav">
          <button onClick={() => setAnchor(addDays(anchor, -step))} title={t("Précédent")}>◀</button>
          <button onClick={() => setAnchor(new Date())} title={t("Revenir à aujourd'hui")}>{t("Aujourd'hui")}</button>
          <button onClick={() => setAnchor(addDays(anchor, step))} title={t("Suivant")}>▶</button>
        </div>
        <div className="cal-seg">
          {[["day", t("Jour")], ["week", t("Semaine")]].map(([p, label]) => (
            <button key={p} className={period === p ? "on" : ""} onClick={() => onSettings({ ...settings, period: p, refresh })}>{label}</button>
          ))}
        </div>
        <div className="cal-seg" title={period === "week" ? t("Affichage de la semaine") : t("Affichage du jour")}>
          {[["grid", t("Grille")], ["list", t("Liste")]].map(([v, label]) => (
            <button key={v} className={view === v ? "on" : ""} onClick={() => onSettings({ ...settings, period, refresh, views: { ...settings?.views, [period]: v } })}>{label}</button>
          ))}
        </div>
      </div>
      <div className="cal-title">{title}</div>
      <div className="cal-tempo muted">
        <label title={t("Délai entre deux lectures de l'agenda (0 = manuel)")}>{t("Actualiser toutes les")}
          <input type="number" min="0" max="1440" value={refresh} onChange={(e) => onSettings({ ...settings, period, refresh: Math.max(0, Math.min(1440, Number(e.target.value) || 0)) })} /> {t("min")}
        </label>
        <button onClick={() => load(true)} disabled={loading} title={t("Actualiser maintenant")}><span className={loading ? "spin" : undefined} style={{ display: "inline-block" }}>↻</span></button>
        {ranAt > 0 && <span>{data?.cached ? t("en cache") + " · " : ""}{refresh ? t("prochaine dans {mins} min", { mins }) : t("manuel")}</span>}
      </div>
      {error && locked.length > 0 && /introuvable|indisponible|inactif|401|403/i.test(error) && <LockedNotice />}
      {error && <p className="err">{t("Erreur : {error}", { error })}</p>}
      {!data && !error && <p>{t("Chargement de l'agenda…")}</p>}
      {data && grid && <WeekGrid locale={locale} days={days} now={now} isToday={isToday} live={live} open={open} setTip={setTip} />}
      {tip && createPortal(<Tip tip={tip} locale={locale} />, document.body)}
      {data && !grid && days.map((g) => (
        <section key={iso(g.date)} className={`cal-day ${isToday(g.date) ? "today" : ""}`}>
          {period === "week" && <h4>{dayLabel(g.date, { weekday: "long", day: "numeric", month: "long" }, locale)}{isToday(g.date) ? " · " + t("aujourd'hui") : ""}</h4>}
          {g.events.length === 0 && <p className="muted cal-empty">{t("Aucun rendez-vous")}</p>}
          <div className="cols">{g.events.map((e) => (
            <article key={e.id + e.start} className={`item clickable low cal-ev ${e.cancelled ? "cancelled" : ""} ${live(e) ? "live" : ""}`} title={t("Cliquer pour voir le détail")} onClick={() => open(e)}>
              <span className="cal-time">{e.all_day ? t("Journée") : `${hhmm(e.start, locale)}–${hhmm(e.end, locale)}`}</span>
              <span className="cal-subj"><strong>{e.subject}</strong>{e.location && <small>{e.location.startsWith("http") ? t("Visioconférence") : e.location}</small>}</span>
            </article>
          ))}</div>
        </section>
      ))}
    </div>
  );
}

const fmt = (s, locale) => new Date(s).toLocaleString(locale, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// Info-bulle (portail dans <body> : une tuile survolée est transformée, ce qui décalerait un `position: fixed` interne).
function Tip({ tip, locale }) {
  const t = useT();
  const { e, x, y } = tip;
  const W = 300, left = Math.min(Math.max(8, x + 14), window.innerWidth - W - 8), top = Math.min(Math.max(8, y + 14), window.innerHeight - 190);
  return (
    <div className="cal-tip" style={{ left, top, width: W }}>
      <strong>{e.subject}</strong>
      <div>{e.all_day ? t("Journée entière") : `${fmt(e.start, locale)} → ${hhmm(e.end, locale)}`}</div>
      {e.location && <div>📍 {e.location.startsWith("http") ? t("Visioconférence") : e.location}</div>}
      {e.organizer && <div>👤 {e.organizer.name || e.organizer.email}</div>}
      {e.attendees ? <div>👥 {t("{n} participant(s)", { n: Array.isArray(e.attendees) ? e.attendees.length : e.attendees })}</div> : null}
      {(e.cancelled || e.recurring || e.status) && <div className="muted">{[e.cancelled && t("annulé"), e.recurring && t("récurrent"), e.status].filter(Boolean).join(" · ")}</div>}
      {e.categories?.length > 0 && <div className="muted">{e.categories.join(", ")}</div>}
      <div className="muted">{t("Clic : détail complet")}</div>
    </div>
  );
}

// Semaine en grille : colonnes = jours (lundi → vendredi, + week-end s'il y a des rendez-vous), lignes = heures ; une case par rendez-vous.
function WeekGrid({ days, now, isToday, live, open, setTip, locale }) {
  const t = useT();
  const shown = days.filter((g, i) => i < 5 || g.events.length);
  const timed = shown.flatMap((g) => g.events).filter((e) => !e.all_day);
  const from = Math.max(0, Math.min(8, ...timed.map((e) => Math.floor(mod(e.start) / 60))));
  const to = Math.min(24, Math.max(19, ...timed.map((e) => Math.ceil(Math.max(mod(e.end), mod(e.start) + 15) / 60))));
  const hours = Array.from({ length: to - from }, (_, i) => from + i);
  const allDay = shown.some((g) => g.events.some((e) => e.all_day));
  const nowMin = new Date(now).getHours() * 60 + new Date(now).getMinutes();
  const track = { gridTemplateColumns: `2.6em repeat(${shown.length}, minmax(3.4em, 1fr))` };
  return (
    <div className="wk">
      <div className="wk-in">
        <div className="wk-head" style={track}>
          <span />
          {shown.map((g) => (
            <span key={iso(g.date)} className={isToday(g.date) ? "today" : ""}>
              {dayLabel(g.date, { weekday: "short" }, locale)}<small>{g.date.getDate()}</small>
            </span>
          ))}
        </div>
        {allDay && (
          <div className="wk-allday" style={track}>
            <span className="wk-h">{t("Jour")}</span>
            {shown.map((g) => (
              <div key={iso(g.date)}>
                {g.events.filter((e) => e.all_day).map((e) => (
                  <button key={e.id} className={`wk-ev ${e.cancelled ? "cancelled" : ""}`} onClick={() => open(e)}
                    onMouseMove={(ev) => setTip({ e, x: ev.clientX, y: ev.clientY })} onMouseLeave={() => setTip(null)}>{e.subject}</button>
                ))}
              </div>
            ))}
          </div>
        )}
        <div className="wk-body" style={{ ...track, minHeight: `${hours.length * 2.2}em` }}>
          <div className="wk-hours">
            {hours.map((h) => <span key={h} style={{ flex: 1 }}>{t("{h}h", { h: String(h).padStart(2, "0") })}</span>)}
          </div>
          {shown.map((g) => (
            <div key={iso(g.date)} className={`wk-col ${isToday(g.date) ? "today" : ""}`}
              style={{ backgroundSize: `100% ${100 / hours.length}%` }}>
              {isToday(g.date) && nowMin >= from * 60 && nowMin <= to * 60 && <i className="wk-now" style={{ top: `${((nowMin - from * 60) / (hours.length * 60)) * 100}%` }} />}
              {layoutDay(g.events).map(({ e, s, t, col, cols }) => (
                <button key={e.id + e.start} className={`wk-ev ${e.cancelled ? "cancelled" : ""} ${live(e) ? "live" : ""}`}
                  style={{ top: `${((s - from * 60) / (hours.length * 60)) * 100}%`, height: `${Math.max(((t - s) / (hours.length * 60)) * 100, 0.4)}%`, minHeight: "1.3em", left: `calc(${(col / cols) * 100}% + 1px)`, width: `calc(${100 / cols}% - 2px)` }}
                  onClick={() => open(e)} onMouseMove={(ev) => setTip({ e, x: ev.clientX, y: ev.clientY })} onMouseLeave={() => setTip(null)}>
                  <b>{e.subject}</b>
                  <small>{hhmm(e.start, locale)}–{hhmm(e.end, locale)}</small>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
