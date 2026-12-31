import { webcrypto } from "node:crypto";
globalThis.crypto ??= webcrypto;
import test from "node:test";
import assert from "node:assert/strict";
import { outline, itemFields, REPORT_STYLES, styleOf, everyMinutes, refreshMode, REFRESH_PRESETS, num, getPath, aggregate, normRows, findRows, niceScale, fmtNum, demoReport, BLOCK_TYPES } from "../src/report/model.js";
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

test("actualisation : défaut du Dashboard, manuel, raccourcis et durée libre", () => {
  assert.equal(everyMinutes({ refresh: null }, 30), 30);          // pas de réglage propre : 30 minutes par défaut
  assert.equal(everyMinutes({}, 40), 40);                         // le défaut du Dashboard est respecté
  assert.equal(everyMinutes({ refresh: 0 }, 30), 0);              // 0 = manuelle
  assert.equal(everyMinutes({ refresh: 180 }, 30), 180);          // une durée libre est respectée telle quelle
  assert.equal(everyMinutes({ refresh: "5" }, 30), 5);
  assert.equal(everyMinutes({ refresh: 99999 }, 30), 10080);      // plafonné à une semaine
  assert.equal(everyMinutes({ refresh: "abc" }, 30), 30);
  assert.equal(refreshMode({ refresh: null }), "default"); assert.equal(refreshMode({ refresh: 0 }), "manual");
  assert.equal(refreshMode({ refresh: 1440 }), "1440"); assert.equal(refreshMode({ refresh: 180 }), "custom");
  assert.ok(REFRESH_PRESETS.includes(5) && REFRESH_PRESETS.includes(30) && REFRESH_PRESETS.includes(1440));
});

test("styles visuels : habillage seul, reconnu tant que les couleurs ne sont pas modifiées", () => {
  assert.ok(REPORT_STYLES.length >= 5);
  for (const x of REPORT_STYLES) { assert.equal(x.accent.length, 4); assert.ok(["paper", "themed"].includes(x.style)); assert.equal(styleOf({ style: x.style, accent: x.accent }), x.id); }
  const p = REPORT_STYLES.find((x) => x.id === "pastel");
  assert.equal(styleOf({ style: "paper", accent: [...p.accent.slice(0, 3), "#000000"] }), ""); // couleur modifiée : plus un style prédéfini, mais toujours valide
});

test("durée d'actualisation : valeurs invalides = réglage du Dashboard, jamais d'exception", () => {
  for (const v of ["abc", NaN, Infinity, [], {}, true, null, undefined, ""]) { assert.equal(everyMinutes({ refresh: v }, 30), 30); assert.equal(refreshMode({ refresh: v }), "default"); }
  assert.equal(everyMinutes({ refresh: "180" }), 180); assert.equal(everyMinutes({ refresh: 1e9 }), 10080); assert.equal(everyMinutes({ refresh: 0 }), 0);
  assert.equal(everyMinutes(null), 30);
});

test("outline : décrit objets, listes et champs sans jamais planter", () => {
  const o = outline({ produit: "x", resume: { a: 1, b: "t" }, jours: [{ date: "2026-01-01", prix: 2.5, n: { k: 3 } }, { date: "2026-01-02", prix: 2.6 }], vide: [] });
  const list = o.find((n) => n.type === "list" && n.path === "jours");
  assert.equal(list.n, 2);
  assert.deepEqual(list.fields.map((f) => f.path), ["date", "prix", "n.k"]);
  assert.ok(o.some((n) => n.type === "object" && n.path === "resume"));
  assert.ok(o.some((n) => n.type === "value" && n.path === "produit" && n.sample === "x"));
  for (const bad of [null, undefined, 5, "txt", [], [[]], [null, 1], { a: null }]) assert.ok(Array.isArray(outline(bad)));
  assert.deepEqual(itemFields(null), []);
  assert.ok(outline(Object.fromEntries(Array.from({ length: 500 }, (_, i) => ["k" + i, i]))).length <= 80);
});
