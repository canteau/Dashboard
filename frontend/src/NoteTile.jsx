import { useT } from "./i18n.jsx";

// Post-it : texte libre, enregistré dans la tuile (donc dans layout.json), jamais envoyé ailleurs.
export default function NoteTile({ text, onText }) {
  const t = useT();
  return (
    <textarea className="note" value={text || ""} placeholder={t("Écris ta note…")} spellCheck
      onChange={(e) => onText(e.target.value)} onPointerDown={(e) => e.stopPropagation()} />
  );
}
