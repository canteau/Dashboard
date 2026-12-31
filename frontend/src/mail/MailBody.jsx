import { useMemo, useState } from "react";
import { useT } from "../i18n.jsx";
import { buildMailDoc, cleanMail, hasRemote } from "./html.js";

// Corps d'un message : mise en page HTML isolée (par défaut) ou texte seul.
export default function MailBody({ text, html }) {
  const t = useT();
  const [plain, setPlain] = useState(false);
  const [remote, setRemote] = useState(false); // jamais mémorisé : à redemander pour chaque message
  const content = useMemo(() => (html ? cleanMail(html) : ""), [html]);
  if (!html) return <pre className="mail-text">{text || t("(message vide)")}</pre>;
  return (
    <>
      <div className="mail-view">
        <button type="button" onClick={() => setPlain(!plain)}>{plain ? t("Mise en page") : t("Texte seul")}</button>
        {!plain && !remote && hasRemote(content) && (
          <>
            <button type="button" onClick={() => setRemote(true)}>{t("Afficher les images")}</button>
            <span className="muted">{t("Images distantes bloquées : les afficher signale à l'expéditeur que le message a été ouvert.")}</span>
          </>
        )}
      </div>
      {!plain && <iframe className="mail-html" title={t("Contenu du message")} sandbox="allow-popups allow-popups-to-escape-sandbox" referrerPolicy="no-referrer" srcDoc={buildMailDoc(content, { remote })} />}
      <pre className={plain ? "mail-text" : "mail-text mail-printonly"}>{text || t("(message vide)")}</pre>
    </>
  );
}
