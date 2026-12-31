import test from "node:test";
import assert from "node:assert/strict";
import { escapeHtml, outgoing, safeUrl } from "../src/mail/compose.js";

test("liens : web et courriel seulement", () => {
  assert.equal(safeUrl("example.com/a"), "https://example.com/a");
  assert.equal(safeUrl("mailto:a@example.com"), "mailto:a@example.com");
  for (const u of ["javascript:alert(1)", "data:text/html,x", "file:///etc/passwd", ""]) assert.equal(safeUrl(u), "", u);
});

test("citation : en-tête échappé, texte et HTML cohérents", () => {
  const o = outgoing({ html: "<b>ok</b>", text: "ok" }, { header: "De : X <x@example.com>", text: "bonjour\nà toi", html: "<p>bonjour</p>" });
  assert.match(o.html, /<b>ok<\/b>.*De : X &lt;x@example\.com&gt;.*<blockquote[^>]*><p>bonjour<\/p>/s);
  assert.equal(o.body, "ok\n\nDe : X <x@example.com>\n> bonjour\n> à toi");
  assert.equal(escapeHtml('<"&'), "&lt;&quot;&amp;");
});

test("sans citation", () => {
  assert.deepEqual(outgoing({ html: "a", text: "a" }, null), { html: "<div>a</div>", body: "a" });
});
