import test from "node:test";
import assert from "node:assert/strict";
import { opsReport, parsePaste, rowsOf } from "../src/report/model.js";

test("exemple informatique : chaque bloc trouve ses lignes et ses champs", () => {
  const rep = opsReport("fr");
  const data = parsePaste(rep.sources[0].text);
  for (const b of rep.blocks) {
    const rows = rowsOf(data, b.cfg.rows);
    assert.ok(rows.length, b.title);
    for (const k of [b.cfg.value, b.cfg.label, b.cfg.x].filter(Boolean)) assert.ok(k in rows[0], `${b.title} : ${k}`);
  }
  assert.equal(rowsOf(data, "servers").length, 5);
});
