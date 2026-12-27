import test from "node:test";
import assert from "node:assert/strict";
import { decompile } from "../src/sheet/xlsformula.js";

const ctx = (extra = {}) => ({ row: 0, col: 0, shared: false, sheetNames: ["Data", "Mon Bilan"], own: 0, xti: [{ sheet: 0 }, { sheet: 1 }], names: [], externNames: {}, ...extra });
const run = (bytes, o) => decompile(Uint8Array.from(bytes), 0, bytes.length, ctx(o));

test("SUM(A1:B2)+1 : zone, entier, fonction à compteur, addition", () => {
  // ptgArea r1=0 r2=1 c1=0 c2=1 (relatifs), ptgFuncVar(1 arg, SUM=4), ptgInt 1, ptgAdd
  assert.equal(run([0x25, 0, 0, 1, 0, 0, 0xc0, 1, 0xc0, 0x22, 1, 4, 0, 0x1e, 1, 0, 0x03]), "SUM(A1:B2)+1");
});
test("références absolues et autre feuille", () => {
  // ptgRef3d ixti=1, row 2, col 1 (absolus)
  assert.equal(run([0x3a, 1, 0, 2, 0, 1, 0]), "'Mon Bilan'!$B$3");
});
test("formule partagée : décalage relatif depuis la cellule courante", () => {
  // ptgRefN : ligne +1, colonne +2 (relatifs)
  assert.equal(run([0x2c, 1, 0, 2, 0xc0], { shared: true, row: 4, col: 1 }), "D6");
});
test("texte, parenthèses, pourcentage, argument manquant", () => {
  assert.equal(run([0x17, 2, 0, 0x61, 0x22, 0x15]), '("a""")');
});
test("jeton inconnu : erreur (la valeur en cache sera conservée)", () => {
  assert.throws(() => run([0x20, 0, 0, 0, 0, 0, 0, 0]));
});
