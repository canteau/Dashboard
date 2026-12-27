import test from "node:test";
import assert from "node:assert/strict";
import { run, setHidden } from "../src/sheet/actions.js";
import { addr, colName, parseLiteral, shiftFormula } from "../src/sheet/engine.js";

const mk = (o) => ({ cells: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { v }])) });
const ctx = (s, extra = {}) => ({ val: (r, c) => { const v = s.cells[addr(r, c)]?.v; return typeof v === "string" && v !== "" && !isNaN(Number(v)) ? Number(v) : v; }, addr, colName, parseLiteral, shiftFormula, ...extra });
const sel = (r1, c1, r2, c2) => ({ r1, c1, r2, c2 });

test("transformations : arrondi, texte, formules enveloppées", () => {
  const s = mk({ A1: 3.7, A2: "-2.2", A3: "=B1*2", B1: "  hello   world " });
  run("int", s, sel(0, 0, 1, 0), ctx(s)); assert.equal(s.cells.A1.v, 3); assert.equal(s.cells.A2.v, -3);
  run("round", s, sel(2, 0, 2, 0), ctx(s, { arg: "1" })); assert.equal(s.cells.A3.v, "=ROUND(B1*2,1)");
  run("trim", s, sel(0, 1, 0, 1), ctx(s)); assert.equal(s.cells.B1.v, "hello world");
  run("proper", s, sel(0, 1, 0, 1), ctx(s)); assert.equal(s.cells.B1.v, "Hello World");
});

test("concaténation, scission, doublons, transposition, totaux", () => {
  const s = mk({ A1: "a", B1: "b", A2: "c", B2: "d" });
  run("concat", s, sel(0, 0, 1, 1), ctx(s, { arg: " - " })); assert.equal(s.cells.C1.v, '=A1&" - "&B1');
  const t = mk({ A1: "x;y;z" }); run("split", t, sel(0, 0, 0, 0), ctx(t, { arg: ";" })); assert.deepEqual([t.cells.A1.v, t.cells.B1.v, t.cells.C1.v], ["x", "y", "z"]);
  const d = mk({ A1: 1, A2: 1, A3: 2, A4: 2, A5: 3 }); run("dedupe", d, sel(0, 0, 4, 0), ctx(d)); assert.deepEqual(["A1", "A2", "A3", "A4"].map((k) => d.cells[k]?.v), [1, 2, 3, undefined]);
  const tr = mk({ A1: 1, B1: 2, C1: 3 }); run("transpose", tr, sel(0, 0, 0, 2), ctx(tr)); assert.deepEqual(["A1", "A2", "A3"].map((k) => tr.cells[k]?.v), [1, 2, 3]);
  const su = mk({ A1: 1, A2: 2 }); run("autosum", su, sel(0, 0, 1, 0), ctx(su, { arg: "SUM" })); assert.equal(su.cells.A3.v, "=SUM(A1:A2)");
});

test("masquer / afficher restaure la taille d'origine", () => {
  const s = { cells: {}, colW: { B: 150 } };
  setHidden(s, "c", [1, 2], true, colName); assert.equal(s.colW.B, 1); assert.equal(s.colW.C, 1);
  setHidden(s, "c", [1, 2], false, colName); assert.equal(s.colW.B, 150); assert.equal(s.colW.C, undefined);
});
