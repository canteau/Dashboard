import test from "node:test";
import assert from "node:assert/strict";
import { isNetworkError } from "../src/net.js";
import { followAddress } from "../src/mail/presets.js";

const EMPTY = { email: "", protocol: "imap", in_host: "", in_port: "", in_ssl: true, smtp_host: "", smtp_port: "", smtp_security: "starttls" };

test("pannes réseau reconnues, autres erreurs non", () => {
  for (const m of ["IMAP : [Errno -3] Temporary failure in name resolution", "Open-Meteo injoignable : [Errno 101] Network is unreachable",
    "connexion impossible : le service est-il démarré", "le service n'a pas répondu à temps", "ERR_INTERNET_DISCONNECTED (-106)", "SMTP : timed out"]) assert.ok(isNetworkError(m), m);
  for (const m of ["IMAP : b'[ALERT] Application-specific password required'", "coffre verrouillé", "URL de l'API invalide", ""]) assert.ok(!isNetworkError(m), m);
});

test("Gmail, Orange et Free remplissent les serveurs", () => {
  const g = followAddress({ ...EMPTY, email: "a@gmail.com" }, {});
  assert.deepEqual([g.in_host, g.in_port, g.smtp_host, g.smtp_port, g.smtp_security], ["imap.gmail.com", "993", "smtp.gmail.com", "587", "starttls"]);
  assert.equal(followAddress({ ...EMPTY, email: "a@wanadoo.fr" }, {}).smtp_host, "smtp.orange.fr");
  assert.equal(followAddress({ ...EMPTY, email: "a@free.fr", protocol: "pop3" }, {}).in_host, "pop.free.fr");
});

test("un champ modifié par l'utilisateur est respecté", () => {
  const f = followAddress({ ...EMPTY, email: "a@gmail.com", smtp_host: "relais.example.com" }, { smtp_host: true });
  assert.equal(f.smtp_host, "relais.example.com");
  assert.equal(f.in_host, "imap.gmail.com");
});

test("retirer l'adresse retire les réglages des serveurs", () => {
  const full = followAddress({ ...EMPTY, email: "a@free.fr" }, {});
  assert.deepEqual(followAddress({ ...full, email: "" }, { smtp_host: true }), EMPTY);
  assert.equal(followAddress({ ...full, email: "a@example.com" }, {}).in_host, "");
});
