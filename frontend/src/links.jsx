// Liens cliquables : ouverts dans le navigateur du système (Electron intercepte window.open).
const URL_RE = /(https?:\/\/[^\s<>"')\]]+)/g;
export const openExternal = (url) => window.open(url, "_blank", "noopener");

// Texte avec URL http(s) rendues cliquables.
export function Linkify({ text }) {
  const parts = String(text ?? "").split(URL_RE);
  return parts.map((p, i) => (i % 2
    ? <a key={i} href={p} className="ext-link" onClick={(e) => { e.preventDefault(); e.stopPropagation(); openExternal(p); }}>{p}</a>
    : p));
}

// Cherche dans les champs d'un item une URL web (webui Confluence/Jira, url, html_url, web_url, webLink…), relative résolue avec `base`.
export function findLink(fields) {
  let base = "", rel = "", abs = "";
  const walk = (o, d = 0) => {
    if (!o || typeof o !== "object" || d > 4) return;
    for (const [k, v] of Object.entries(o)) {
      if (typeof v === "string") {
        const key = k.toLowerCase().split(".").pop(); // clés aplaties possibles : « _links.webui »
        if (key === "base" && /^https?:/.test(v)) base = base || v;
        else if (key === "webui" && v) rel = rel || v;
        else if (key === "self" && /^https?:\/\/.+\/rest\/api\//.test(v)) base = base || v.replace(/\/rest\/api\/.*$/, ""); // base Confluence/Jira = avant /rest/api
        else if (!abs && /^https?:\/\//.test(v) && /(url|link|href|web)/.test(key) && !/api|avatar|icon|self/.test(key)) abs = v;
      } else walk(v, d + 1);
    }
  };
  walk(fields);
  if (rel && base) return base.replace(/\/$/, "") + rel;
  if (abs) return abs;
  if (rel && /^https?:/.test(rel)) return rel;
  return "";
}
