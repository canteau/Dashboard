import { buildChart } from "./charts.js";

// Classeur d'exemple du didacticiel (jamais enregistré) : ventes par mois avec totaux en formules et un graphique.
export function demoWorkbook(t) {
  const cells = {};
  const put = (a, v, s) => { cells[a] = s ? { v, s } : { v }; };
  [t("Mois"), t("Ventes"), t("Charges"), t("Marge")].forEach((h, i) => put(`${"ABCD"[i]}1`, h, { b: true }));
  const months = [t("Janv."), t("Févr."), t("Mars"), t("Avr."), t("Mai"), t("Juin")];
  const sales = [4200, 4650, 5100, 4900, 5600, 6100], cost = [3100, 3250, 3400, 3350, 3700, 3900];
  months.forEach((m, i) => { const r = i + 2; put(`A${r}`, m); put(`B${r}`, sales[i]); put(`C${r}`, cost[i]); put(`D${r}`, `=B${r}-C${r}`); });
  put("A8", t("Total"), { b: true });
  ["B", "C", "D"].forEach((c) => put(`${c}8`, `=SUM(${c}2:${c}7)`, { b: true }));
  const chart = { ...buildChart("A1:C7", "colline", { sheet: "" }, { title: t("Ventes et charges") }), id: "demo", from: { c: 4, r: 0, x: 8, y: 0 }, w: 270, h: 220 };
  return { version: 1, active: 0, sheets: [{ name: t("Ventes"), cells, colW: {}, freeze: 0, charts: [], xcharts: [chart] }] };
}
