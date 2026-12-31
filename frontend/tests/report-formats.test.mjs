import test from "node:test";
import assert from "node:assert/strict";
import { rowsOf, parsePaste } from "../src/report/model.js";

test("dictionnaire par serveur : tous les serveurs sont lus", () => {
  const rows = rowsOf({ srv1: { cpu: 40, up: true }, srv2: { cpu: 90, up: false } }, "");
  assert.deepEqual(rows.map((r) => [r.key, r.cpu]), [["srv1", 40], ["srv2", 90]]);
});

test("enveloppe d'API : on continue de descendre jusqu'à la liste", () => {
  assert.equal(rowsOf({ data: { hits: [{ level: "ERROR" }] }, meta: { took: 3 } }, "").length, 1);
});

test("NDJSON : une ligne de journal par ligne", () => {
  const rows = rowsOf(parsePaste('{"level":"ERROR","ms":12}\n\n{"level":"INFO","ms":3}\n'), "");
  assert.deepEqual(rows.map((r) => r.level), ["ERROR", "INFO"]);
});

test("colonnes séparées : une ligne par position", () => {
  assert.deepEqual(rowsOf({ labels: ["a", "b"], values: [1, 2] }, ""), [{ labels: "a", values: 1 }, { labels: "b", values: 2 }]);
});

test("le CSV reste lu comme du CSV", () => {
  assert.equal(rowsOf(parsePaste("host,cpu\nsrv1,40"), "")[0].host, "srv1");
});
