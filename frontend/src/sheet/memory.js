// Garde-fous mémoire du Tableur (fonctions pures). Les seuils protègent le processus d'interface : une feuille
// trop lourde, ou des copies d'annulation trop nombreuses, finiraient par faire planter toute la fenêtre.
export const LIMITS = {
  fileBytes: 40e6,          // fichier importé : refusé au-delà
  fileWarnBytes: 8e6,       // confirmation demandée au-delà
  unzipBytes: 250e6,        // contenu décompressé d'un xlsx/ods (protège des archives piégées)
  cells: 400000,            // cellules d'un classeur : import tronqué au-delà
  warnCells: 120000,        // avertissement permanent au-delà
  undoBudget: 1500000,      // cellules cumulées conservées dans la pile d'annulation
  heapWarn: 0.7, heapCrit: 0.85,
};

export function countCells(wb) {
  let cells = 0, formulas = 0, imgBytes = 0;
  for (const s of wb?.sheets || []) {
    for (const k in s.cells) { cells++; if (String(s.cells[k]?.v ?? "").startsWith("=")) formulas++; }
    for (const im of s.images || []) imgBytes += (im.src || im.data || "").length;
  }
  return { cells, formulas, imgBytes };
}

// Profondeur d'annulation : 60 pas pour une petite feuille, moins pour une grande (chaque pas copie l'index des cellules).
export function undoDepth(cells) { return Math.max(5, Math.min(60, Math.floor(LIMITS.undoBudget / Math.max(1, cells)))); }

// Tronque un classeur importé au budget de cellules ; renvoie {wb, dropped}.
export function capCells(wb, max = LIMITS.cells) {
  let left = max, dropped = 0;
  for (const s of wb.sheets) {
    const keys = Object.keys(s.cells);
    if (keys.length <= left) { left -= keys.length; continue; }
    const keep = {}; for (const k of keys.slice(0, Math.max(0, left))) keep[k] = s.cells[k];
    dropped += keys.length - Math.max(0, left); s.cells = keep; left = 0;
  }
  return { wb, dropped };
}

// Niveau d'alerte : "ok" | "warn" | "crit" ; `heap` = {used, limit} en octets (Chromium `performance.memory`), optionnel.
export function level(count, heap) {
  const r = heap && heap.limit ? heap.used / heap.limit : 0;
  if (r >= LIMITS.heapCrit || count.cells >= LIMITS.cells) return "crit";
  if (r >= LIMITS.heapWarn || count.cells >= LIMITS.warnCells) return "warn";
  return "ok";
}
