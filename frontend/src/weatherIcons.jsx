// Images météo livrées avec le Dashboard (SVG 64×64, couleurs propres : soleil, lune, nuage, pluie, neige, éclair).
// Le nuage s'adapte au thème (variable CSS --wx-cloud). `kind` = clé d'icône renvoyée par le MCP météo.
export const WEATHER_LABELS = {
  "clear-day": "Ciel dégagé", "clear-night": "Nuit claire", "partly-day": "Éclaircies", "partly-night": "Nuit nuageuse", cloudy: "Couvert",
  fog: "Brouillard", drizzle: "Bruine", rain: "Pluie", snow: "Neige", thunder: "Orage",
};

const Sun = ({ cx = 32, cy = 32, r = 11, rays = true }) => (
  <g>
    {rays && <g className="wx-rays">{[0, 45, 90, 135, 180, 225, 270, 315].map((a) => (
      <line key={a} x1={cx} y1={cy - r - 5} x2={cx} y2={cy - r - 10} stroke="#ffb703" strokeWidth="3" strokeLinecap="round" transform={`rotate(${a} ${cx} ${cy})`} />
    ))}</g>}
    <circle className="wx-core" cx={cx} cy={cy} r={r} fill="#ffc933" stroke="#ffb703" strokeWidth="2" />
  </g>
);
const Moon = ({ x = 0, y = 0, s = 1 }) => (
  <path className="wx-moon" transform={`translate(${x} ${y}) scale(${s})`} d="M40 12a20 20 0 1 0 12 34A16 16 0 0 1 40 12z" fill="#dfe6f5" stroke="#b8c4e0" strokeWidth="2" strokeLinejoin="round" />
);
const Cloud = ({ x = 0, y = 0, s = 1 }) => (
  <g className="wx-cloudg"> {/* le <g> porte l'animation (le transform du <path> reste libre) */}
    <path transform={`translate(${x} ${y}) scale(${s})`} className="wx-cloud" strokeWidth="2.2" strokeLinejoin="round"
      d="M18 46a10 10 0 0 1-1.2-19.9A14 14 0 0 1 44 22.5 11.5 11.5 0 0 1 46 46z" />
  </g>
);
const Drops = ({ n = 3, color = "#4aa3df" }) => (
  <g stroke={color} strokeWidth="3.2" strokeLinecap="round">
    {Array.from({ length: n }, (_, i) => <line key={i} className="wx-drop" style={{ animationDelay: `${i * 0.28}s` }} x1={21 + i * 10} y1="50" x2={18 + i * 10} y2="58" />)}
  </g>
);
const Flakes = () => (
  <g fill="#bfe4ff" stroke="#8fc9f0" strokeWidth="1">
    {[22, 32, 42].map((x, i) => <circle key={x} className="wx-flake" style={{ animationDelay: `${i * 0.5}s` }} cx={x} cy={54 + (i % 2) * 3} r="2.8" />)}
  </g>
);

export function WeatherIcon({ kind, size = 64 }) {
  let body;
  switch (kind) {
    case "clear-day": body = <Sun />; break;
    case "clear-night": body = <Moon />; break;
    case "partly-day": body = <><Sun cx={21} cy={21} r={8} /><Cloud x={8} y={9} s={0.85} /></>; break;
    case "partly-night": body = <><Moon x={-8} y={-6} s={0.7} /><Cloud x={8} y={9} s={0.85} /></>; break;
    case "fog": body = <><Cloud y={-6} /><g stroke="#9fb0c3" strokeWidth="3" strokeLinecap="round"><line className="wx-fog1" x1="14" y1="50" x2="50" y2="50" /><line className="wx-fog2" x1="20" y1="57" x2="46" y2="57" /></g></>; break;
    case "drizzle": body = <><Cloud y={-4} /><Drops n={2} /></>; break;
    case "rain": body = <><Cloud y={-4} /><Drops n={3} /></>; break;
    case "snow": body = <><Cloud y={-4} /><Flakes /></>; break;
    case "thunder": body = <><Cloud y={-4} /><polygon className="wx-bolt" points="34,44 26,56 32,56 29,64 41,50 34,50 38,44" fill="#ffd23f" stroke="#e8a900" strokeWidth="1.5" strokeLinejoin="round" /></>; break;
    default: body = <Cloud />; // cloudy
  }
  return <svg className="wx-svg" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">{body}</svg>;
}
