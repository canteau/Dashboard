// Affichage HTML d'un e-mail : le message est une donnée hostile. Il est rendu dans une iframe « sandbox » sans scripts,
// avec une politique de contenu qui interdit toute connexion (images distantes comprises tant qu'on ne les demande pas).
const REMOTE = /(?:\b(?:src|srcset|background|poster)\s*=\s*["']?\s*(?:https?:)?\/\/)|(?:url\(\s*(?:["']|&quot;)?\s*(?:https?:)?\/\/)/i;

export const hasRemote = (html) => REMOTE.test(html || "");

export function buildMailDoc(content, { remote = false } = {}) {
  const img = remote ? "data: https: http:" : "data:";
  const csp = `default-src 'none'; style-src 'unsafe-inline'; img-src ${img}; form-action 'none'`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp};">`
    + `<meta http-equiv="x-dns-prefetch-control" content="off"><base target="_blank">`
    + `<style>html,body{background:#fff;color:#111}body{margin:8px;font:14px sans-serif;overflow-wrap:anywhere}img{max-width:100%;height:auto}</style>`
    + `</head><body>${content}</body></html>`;
}

// Retire ce qui agit (scripts, redirections, cadres, formulaires…) ; DOMParser n'exécute ni ne charge rien.
export function cleanMail(html) {
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script, meta, base, link, iframe, frame, object, embed, form, input, button, textarea, select").forEach((el) => el.remove());
  doc.querySelectorAll("a, area").forEach((el) => {
    el.removeAttribute("target"); // tout lien passe par <base target="_blank"> : navigateur du système
    const href = el.getAttribute("href");
    if (href && /^https?:/i.test(href)) el.setAttribute("title", href); // adresse réelle visible au survol
  });
  doc.querySelectorAll("*").forEach((el) => { // gestionnaires d'évènements et adresses « javascript: » : inertes ici, mais jamais réexpédiés
    for (const { name, value } of [...el.attributes]) if (/^on/i.test(name) || /^\s*(javascript|vbscript):/i.test(value)) el.removeAttribute(name);
  });
  doc.querySelectorAll('[src^="//"]').forEach((el) => el.setAttribute("src", `https:${el.getAttribute("src")}`));
  const styles = [...doc.head.querySelectorAll("style")].map((s) => s.outerHTML).join("");
  const body = doc.body;
  const attrs = ["style", "bgcolor"].map((n) => (body.getAttribute(n) ? ` ${n}="${body.getAttribute(n).replace(/"/g, "&quot;")}"` : "")).join("");
  return `${styles}<div${attrs}>${body.innerHTML}</div>`;
}
