import test from "node:test";
import assert from "node:assert/strict";
import { countCells, undoDepth, capCells, level, LIMITS } from "../src/sheet/memory.js";

const wb = (n) => ({ sheets: [{ cells: Object.fromEntries(Array.from({ length: n }, (_, i) => ["A" + i, { v: i % 2 ? "=1+1" : "x" }])) }] });

test("comptage des cellules et formules", () => {
  assert.deepEqual(countCells(wb(10)), { cells: 10, formulas: 5, imgBytes: 0 });
});
test("l'annulation raccourcit quand la feuille grossit", () => {
  assert.equal(undoDepth(100), 60);
  assert.equal(undoDepth(100000), 15);
  assert.equal(undoDepth(10000000), 5);
});
test("troncature au budget de cellules", () => {
  const { wb: w, dropped } = capCells(wb(50), 20);
  assert.equal(Object.keys(w.sheets[0].cells).length, 20);
  assert.equal(dropped, 30);
});
test("niveaux d'alerte", () => {
  assert.equal(level({ cells: 10 }, { used: 1, limit: 10 }), "ok");
  assert.equal(level({ cells: LIMITS.warnCells }, null), "warn");
  assert.equal(level({ cells: 10 }, { used: 9, limit: 10 }), "crit");
  assert.equal(level({ cells: LIMITS.cells }, null), "crit");
});
