// Déclencheurs personnalisés d'une tuile MCP : tile.alert.rules = { down, keyword, min }.
//  down    : le MCP passe « inactif » ;
//  keyword : un mot (insensible à la casse) apparaît dans le résultat ;
//  min     : le résultat compte au moins N lignes (0 = désactivé).
export const DEFAULT_RULES = { down: false, keyword: "", min: 0 };

// Renvoie la raison du déclenchement (texte) ou "" ; `last` mémorise la dernière signature pour ne sonner qu'une fois par changement.
export function resultTrigger(rules, result, last) {
  const r = { ...DEFAULT_RULES, ...rules };
  const rows = result?.raw?.length ? result.raw : result?.items || [];
  const hit = [];
  const kw = String(r.keyword || "").trim().toLowerCase();
  if (kw) {
    const matching = rows.filter((x) => JSON.stringify(x).toLowerCase().includes(kw));
    if (matching.length || String(result?.answer || "").toLowerCase().includes(kw)) hit.push(`kw:${kw}:${JSON.stringify(matching).length}`);
  }
  if (r.min > 0 && rows.length >= r.min) hit.push(`min:${rows.length}`);
  const sig = hit.join("|");
  if (!sig || sig === last.current) { if (!sig) last.current = ""; return false; }
  last.current = sig;
  return true;
}
