import test from "node:test";
import assert from "node:assert/strict";
import { redact, safeUrl } from "../src/debug.js";

test("redact masque jetons et mots de passe", () => {
  const r = redact('Authorization: Bearer abcdefghijkl1234 password=hunter2 {"token":"zzz999"}');
  assert.ok(!/abcdefghijkl1234|hunter2|zzz999/.test(r));
});
test("safeUrl garde les clés de requête, jamais les valeurs", () => {
  const u = safeUrl("http://127.0.0.1:8000/api/x?token=SECRET&a=1");
  assert.ok(!u.includes("SECRET"));
  assert.ok(u.includes("/api/x"));
});
