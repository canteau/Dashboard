import test from "node:test";
import assert from "node:assert/strict";
import { buildChart, retype, kindOf } from "../src/sheet/charts.js";
import { fnList, fnCategory } from "../src/sheet/fnlist.js";

test("séries en colonnes : étiquettes, catégories et références", () => {
  const c = buildChart("A1:C5", "col", { sheet: "Feuille 1" });
  assert.equal(c.series.length, 2);
  assert.equal(c.series[0].nameRef, "'Feuille 1'!$B$1");
  assert.equal(c.series[0].val, "'Feuille 1'!$B$2:$B$5");
  assert.equal(c.series[1].cat, "'Feuille 1'!$A$2:$A$5");
});
test("séries en lignes", () => {
  const c = buildChart("A1:C3", "line", { byCols: false });
  assert.equal(c.series.length, 2);
  assert.equal(c.series[0].val, "$B$2:$C$2");
  assert.equal(c.series[0].cat, "$B$1:$C$1");
});
test("secteurs : une seule série ; bulles : X, Y, taille ; colonne et ligne", () => {
  assert.equal(buildChart("A1:D5", "pie").series.length, 1);
  const b = buildChart("A1:C5", "bubble").series[0];
  assert.deepEqual([b.cat, b.val, b.size], ["$A$2:$A$5", "$B$2:$B$5", "$C$2:$C$5"]);
  const m = buildChart("A1:C5", "colline");
  assert.deepEqual(m.series.map((s) => s.kind), [undefined, "line"]);
  assert.equal(kindOf(m), "colline");
});
test("changement de type : séries gardées, XY reconstruit", () => {
  const c = buildChart("A1:C5", "col");
  const l = retype(c, "line"); assert.equal(l.type, "line"); assert.equal(l.series.length, 2);
  const x = retype(c, "scatter"); assert.equal(x.type, "scatter"); assert.equal(x.series[0].cat, "$A$2:$A$5");
});
test("sélecteur de fonctions : catégories et noms français", () => {
  const l = fnList(); assert.ok(l.length > 150);
  assert.equal(l.find((f) => f.en === "SUM").fr, "SOMME");
  assert.equal(fnCategory("VLOOKUP"), "Recherche et matrices");
});
