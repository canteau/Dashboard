// Impression d'un fragment du Dashboard : copie du DOM + des feuilles de style dans une iframe masquée, puis window.print()
// (« Enregistrer en PDF » se choisit dans la boîte d'impression). Rien n'est envoyé hors de la machine.
export function printNode(node, { title = "Dashboard", landscape = false, extraCss = "" } = {}) {
  const css = [...document.styleSheets].map((ss) => { try { return [...ss.cssRules].map((x) => x.cssText).join("\n"); } catch { return ""; } }).join("\n");
  const copy = node.cloneNode(true);
  const src = node.querySelectorAll("textarea, input, select"), dst = copy.querySelectorAll("textarea, input, select");
  src.forEach((el, i) => { if (el.tagName === "TEXTAREA") dst[i].textContent = el.value; else if (el.tagName === "SELECT") { [...dst[i].options].forEach((o, k) => { o.selected = el.options[k].selected; }); } else dst[i].setAttribute("value", el.value); });
  copy.querySelectorAll("webview, canvas, video, .tile-resize").forEach((el) => el.remove());
  const fr = document.createElement("iframe");
  fr.style.cssText = "position:fixed;left:-9999px;top:0;width:1100px;height:800px;border:0";
  document.body.appendChild(fr);
  const d = fr.contentDocument;
  d.open();
  d.write(`<!doctype html><html><head><meta charset="utf-8"><title>${String(title).replace(/[<>&]/g, "")}</title><style>${css}
@page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: 10mm; }
html, body { background: #fff !important; height: auto !important; overflow: visible !important; }
body { margin: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
*, *::before, *::after { animation: none !important; }
.tile-body, .tile-body * { overflow: visible !important; max-height: none !important; }
.tile-body { position: static !important; height: auto !important; color: #111 !important; --tile-fg: #111; }
${extraCss}</style></head><body>${copy.outerHTML}</body></html>`);
  d.close();
  const done = () => setTimeout(() => fr.remove(), 500);
  setTimeout(() => { try { fr.contentWindow.focus(); fr.contentWindow.addEventListener("afterprint", done); fr.contentWindow.print(); } catch { done(); } setTimeout(done, 120000); }, 400);
}
