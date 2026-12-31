// Construction du message à envoyer : ce que l'utilisateur a saisi, puis le message d'origine cité.
export const escapeHtml = (s) => String(s || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function safeUrl(input) {
  const u = String(input || "").trim();
  if (!u) return "";
  if (/^(https?:\/\/|mailto:)/i.test(u)) return u;
  return /^[a-z][a-z0-9+.-]*:/i.test(u) ? "" : `https://${u}`;
}

export function outgoing(typed, quote) {
  const html = `<div>${typed.html}</div>`;
  if (!quote) return { html, body: typed.text };
  return {
    html: `${html}<br><div>${escapeHtml(quote.header).replace(/\n/g, "<br>")}</div><blockquote style="margin:0 0 0 8px;padding-left:8px;border-left:2px solid #ccc">${quote.html || escapeHtml(quote.text).replace(/\n/g, "<br>")}</blockquote>`,
    body: `${typed.text}\n\n${quote.header}\n${String(quote.text || "").split("\n").map((l) => "> " + l).join("\n")}`,
  };
}
