import test from "node:test";
import assert from "node:assert/strict";
import { buildMailDoc, hasRemote } from "../src/mail/html.js";

test("images distantes bloquées par défaut, autorisées sur demande", () => {
  const off = buildMailDoc("<p>x</p>");
  assert.match(off, /default-src 'none'/);
  assert.match(off, /img-src data:;/);
  assert.match(buildMailDoc("<p>x</p>", { remote: true }), /img-src data: https: http:;/);
});

test("la règle de sécurité précède le contenu du message", () => {
  const d = buildMailDoc("<p>contenu</p>");
  assert.ok(d.indexOf("Content-Security-Policy") < d.indexOf("contenu"));
});

test("détection du contenu distant", () => {
  assert.ok(hasRemote('<img src="https://example.com/a.png">'));
  assert.ok(hasRemote('<td style="background:url(//example.com/a.png)">'));
  assert.ok(!hasRemote('<img src="data:image/png;base64,AA"><a href="https://example.com">x</a>'));
});
