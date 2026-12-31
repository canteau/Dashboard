import { useState } from "react";
import { useT } from "../i18n.jsx";
import { safeUrl } from "./compose.js";

// Zone de rédaction mise en forme. Seul ce que l'utilisateur tape y entre : le collage est ramené au texte, le dépôt est refusé.
export default function Editor({ editorRef }) {
  const t = useT();
  const [link, setLink] = useState(null); // null = saisie d'adresse fermée
  const cmd = (name, value) => { editorRef.current.focus(); document.execCommand(name, false, value); };
  const tool = (label, title, name) => <button type="button" title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={() => cmd(name)}>{label}</button>;
  const addLink = () => {
    const url = safeUrl(link.url);
    if (url) {
      const sel = window.getSelection();
      sel.removeAllRanges(); if (link.range) sel.addRange(link.range);
      if (!sel.rangeCount || sel.isCollapsed) cmd("insertText", url); else cmd("createLink", url);
    }
    setLink(null);
  };
  const openLink = () => {
    const sel = window.getSelection();
    const inside = sel.rangeCount && editorRef.current.contains(sel.anchorNode);
    setLink({ url: "", range: inside ? sel.getRangeAt(0).cloneRange() : null });
  };
  return (
    <div className="mail-editor">
      <div className="mail-bar">
        {tool(<b>G</b>, t("Gras"), "bold")}
        {tool(<i>I</i>, t("Italique"), "italic")}
        {tool(<u>S</u>, t("Souligné"), "underline")}
        {tool("•", t("Liste à puces"), "insertUnorderedList")}
        {tool("1.", t("Liste numérotée"), "insertOrderedList")}
        <button type="button" title={t("Lien")} aria-label={t("Lien")} onMouseDown={(e) => e.preventDefault()} onClick={openLink}>🔗</button>
        {tool("⌫", t("Effacer la mise en forme"), "removeFormat")}
        {link && <span className="mail-link">
          <input autoFocus value={link.url} onChange={(e) => setLink({ ...link, url: e.target.value })} placeholder="https://…"
            onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); addLink(); } if (e.key === "Escape") { e.stopPropagation(); setLink(null); } }} />
          <button type="button" onClick={addLink}>OK</button>
        </span>}
      </div>
      <div ref={editorRef} className="mail-input" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true" aria-label={t("Message")} data-placeholder={t("Message")}
        onPaste={(e) => { e.preventDefault(); document.execCommand("insertText", false, e.clipboardData.getData("text/plain")); }}
        onDrop={(e) => e.preventDefault()} />
    </div>
  );
}
