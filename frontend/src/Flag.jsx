// Drapeaux en SVG (les emoji de drapeau ne s'affichent pas sous Windows) : langue courante de l'interface.
const Flag = ({ lang }) => lang === "fr" ? (
  <svg viewBox="0 0 30 20" width="22" height="15" aria-label="Français"><rect width="10" height="20" fill="#0055a4" /><rect x="10" width="10" height="20" fill="#fff" /><rect x="20" width="10" height="20" fill="#ef4135" /></svg>
) : (
  <svg viewBox="0 0 60 40" width="22" height="15" aria-label="English"><rect width="60" height="40" fill="#012169" /><path d="M0 0 60 40M60 0 0 40" stroke="#fff" strokeWidth="8" /><path d="M0 0 60 40M60 0 0 40" stroke="#c8102e" strokeWidth="3" /><path d="M30 0v40M0 20h60" stroke="#fff" strokeWidth="13" /><path d="M30 0v40M0 20h60" stroke="#c8102e" strokeWidth="8" /></svg>
);

export default Flag;
