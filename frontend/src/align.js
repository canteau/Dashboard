// Rangement à partir du coin haut-gauche : la tuile la plus proche de ce coin donne l'origine et la hauteur.
// Les tuiles sont rangées dans l'ordre de lecture (rangée puis gauche -> droite), en gardant chacune sa largeur,
// à la suite les unes des autres ; retour à la ligne quand la fenêtre est pleine. Marges et écarts égaux : rangées étirées jusqu aux marges droite et basse.
const GAP = 12, MARGIN = 16;

export function alignTiles(tiles, areaW = window.innerWidth) {
  const movable = tiles.filter((t) => t.type !== "detail" && t.type !== "tool");
  if (movable.length < 2) return tiles;
  const ref = [...movable].sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
  const x0 = Math.max(MARGIN, Math.min(ref.x, 60)), y0 = Math.max(MARGIN, Math.min(ref.y, 60));
  const h = ref.h;

  // Ordre de lecture : rangées regroupées par bord haut proche, puis x croissant.
  const byY = [...movable].sort((a, b) => a.y - b.y);
  const rows = [];
  for (const t of byY) {
    const r = rows[rows.length - 1];
    if (r && t.y - r.y0 <= h / 2) r.items.push(t); else rows.push({ y0: t.y, items: [t] });
  }
  const order = rows.flatMap((r) => r.items.sort((a, b) => a.x - b.x));

  const maxW = Math.max(220, areaW - x0 - MARGIN);
  const place = new Map();
  const rowsOut = []; // rangées après retour à la ligne : { items: [{t, w}] }
  let x = x0, cur = null;
  for (const t of order) {
    const w = Math.min(t.w, maxW);
    if (!cur || (x > x0 && x + w > x0 + maxW)) { cur = []; rowsOut.push(cur); x = x0; }
    cur.push({ t, w });
    x += w + GAP;
  }
  // Bordures égales tout autour et même écart entre tuiles : chaque rangée assez remplie s'étire en largeur jusqu'à la marge droite
  // (mini-tuiles lanceur/météo gardent leur largeur), et les rangées s'étirent en hauteur jusqu'à la marge du bas (hauteur égale pour toutes).
  const mini = (t) => (t.type === "launcher" && t.launcher?.target) || (t.type === "weather" && t.weather?.city) || (t.type === "clock" && t.clock?.city);
  for (const r of rowsOut) {
    const used = r.reduce((n, o) => n + o.w, 0) + GAP * (r.length - 1);
    const flex = r.filter((o) => !mini(o.t));
    const flexW = flex.reduce((n, o) => n + o.w, 0);
    if (flex.length && used >= 0.6 * maxW && used !== maxW) {
      const k = (flexW + (maxW - used)) / flexW;
      let acc = 0;
      flex.forEach((o, i) => { const w = i === flex.length - 1 ? flexW + (maxW - used) - acc : Math.round(o.w * k); o.w = w; acc += w; });
    }
  }
  const areaH = document.documentElement.clientHeight || window.innerHeight;
  // hauteur ajustée à la fenêtre (agrandie ou réduite), plancher de 140 px (ascenseur si trop de rangées)
  const rowH = Math.max(140, Math.floor((areaH - y0 - MARGIN - GAP * (rowsOut.length - 1)) / rowsOut.length));
  rowsOut.forEach((r, ri) => {
    let xx = x0;
    for (const { t, w } of r) { place.set(t.id, { x: xx, y: y0 + ri * (rowH + GAP), w, h: rowH }); xx += w + GAP; }
  });
  return tiles.map((t) => (place.has(t.id) ? { ...t, ...place.get(t.id) } : t));
}
