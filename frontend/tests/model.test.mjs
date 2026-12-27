import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
import test from "node:test";
import assert from "node:assert/strict";
import { num, getPath, aggregate, normRows, findRows, niceScale, fmtNum, demoReport, BLOCK_TYPES } from "../src/report/model.js";
import { totpNow } from "../src/totp.js";

test("num lit les formats libres", () => {
  assert.equal(num("1 234,5") , 1234.5); assert.equal(num("6,25 %"), 6.25); assert.equal(num("$1,48B"), 1.48e9);
  assert.ok(Number.isNaN(num("abc"))); assert.ok(Number.isNaN(num(null)));
});
test("getPath", () => {
  assert.equal(getPath({ a: { b: [1, 2] } }, "a.b.1"), 2); assert.equal(getPath({}, "x.y"), undefined);
});
test("aggregate", () => {
  const v = [1, "2", "x", 3];
  assert.equal(aggregate(v, "sum"), 6); assert.equal(aggregate(v, "avg"), 2); assert.equal(aggregate(v, "max"), 3);
  assert.equal(aggregate(v, "last"), 3); assert.equal(aggregate(v, "count"), 4); assert.ok(Number.isNaN(aggregate(["x"], "sum")));
});
test("findRows trouve le tableau dans un JSON imbriqué", () => {
  const rows = findRows({ meta: 1, data: { items: [{ a: 1 }, { a: 2 }] } });
  assert.equal(normRows(rows).length, 2);
});
test("niceScale encadre les valeurs", () => {
  const s = niceScale(3, 97); assert.ok(s.min <= 3 && s.max >= 97);
});
test("fmtNum", () => { assert.equal(typeof fmtNum(1234.5, { fmt: "compact" }), "string"); assert.ok(fmtNum(0.5, { fmt: "percent" }).includes("%")); });
test("demoReport est valide dans les deux langues", () => {
  for (const l of ["fr", "en"]) {
    const r = demoReport(l); const blocks = r.blocks || r.sections?.flatMap((s) => s.blocks) || [];
    assert.ok(blocks.length > 0); for (const b of blocks) assert.ok(BLOCK_TYPES.includes(b.type), b.type);
  }
});
test("TOTP : vecteur RFC 6238 (SHA-1, 8 chiffres -> 6 derniers)", async () => {
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ"; // "12345678901234567890"
  assert.equal((await totpNow(secret, 59000)).code, "287082");
});
