// Couleurs automatiques d'une nouvelle tuile : fond pastel de teinte variée + texte de même teinte, assez contrasté (WCAG AA ≥ 4.5).
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
  return "#" + [f(0), f(8), f(4)].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
export function contrast(a, b) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// Une teinte par type de tuile (thème) : toutes les tuiles du même type partagent les mêmes couleurs.
const HUES = { skill: 160, mcp: 190, url: 212, system: 85, vault: 235, calendar: 175, terminal: 200 }; // famille sarcelle / bleu doux (esprit Clinova)
export function autoColors(type) {
  const hue = HUES[type] ?? 280;
  const bg = hslToHex(hue, 42, 93);
  let color = hslToHex(hue, 60, 14);
  if (contrast(bg, color) < 4.5) color = "#111111";
  return { bg, color };
}

// Couleurs d'une tuile `type` : on reprend celles d'une tuile existante du même type (même thème, y compris
// personnalisé), sinon couleurs générées.
export function themeColors(tiles, type) {
  const same = tiles.find((t) => t.type === type && t.bg && t.color);
  return same ? { bg: same.bg, color: same.color } : autoColors(type);
}

// Complète les tuiles sans couleurs (anciennes sauvegardes) avec le thème de leur type.
export function colorize(tiles, others = []) {
  const out = [];
  for (const t of tiles) out.push(t.bg && t.color ? t : { ...t, ...themeColors([...tiles, ...out, ...others], t.type) });
  return out;
}
