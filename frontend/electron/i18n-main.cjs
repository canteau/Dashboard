// i18n du processus principal (menus, boîtes de dialogue). Même principe que src/i18n.jsx : la CLÉ est le texte français.
// Langue par défaut : celle du système (français si elle commence par « fr », sinon anglais) ; setLang() la change à chaud
// (appelé quand la page principale annonce la langue effective).
const { app } = require("electron");

const EN = {
  // Menus
  "Affichage": "View",
  "Alignement": "Align tiles",
  "Thème": "Theme",
  "Sauvegarde": "Backup",
  "Enregistrer le rapport de débogage": "Save the debug report",
  "Fond": "Background",
  "LLM": "LLM",
  "Aide": "Help",
  "Didacticiel et informations": "Tutorial and information",
  "Langue / Language": "Langue / Language",
  "Automatique": "Automatic",
  "Français": "Français",
  "English": "English",
  // Thèmes
  "Liquid Glass (clair, verre dépoli)": "Liquid Glass (light, frosted glass)",
  "Zenith (sombre, cartes plates)": "Zenith (dark, flat cards)",
  "Lightning (fond vert-bleu, gros panneaux arrondis, menus bleu nuit)": "Lightning (teal-blue background, large rounded panels, midnight-blue menus)",
  "Menthe (clair, panneaux plats, teal/indigo)": "Mint (light, flat panels, teal/indigo)",
  "Braise (charbon, ambre/orange)": "Ember (charcoal, amber/orange)",
  // Thème : options
  "Ondulation d'arrière-plan (style PS3)": "Background waves (PS3 style)",
  "Ondulation d'arrière-plan (style PS3) — indisponible en mode économique": "Background waves (PS3 style) — unavailable in economy mode",
  "Fusion des menus (menu « + » en sections qui s'ouvrent)": "Merged menus (\"+\" menu as sections that open)",
  "Ondulation PS3 indisponible": "PS3 waves unavailable",
  "Le mode économique est activé : l'ondulation d'arrière-plan (style PS3) ne peut pas être activée.\n\nDésactive d'abord « Mode économique (moins de CPU / GPU) » dans le menu Thème.":
    "Economy mode is on: the background waves (PS3 style) cannot be enabled.\n\nFirst turn off \"Economy mode (less CPU / GPU)\" in the Theme menu.",
  "Mode économique (moins de CPU / GPU)": "Economy mode (less CPU / GPU)",
  "Ondulation PS3 désactivée": "PS3 waves turned off",
  "L'ondulation d'arrière-plan (style PS3) est incompatible avec le mode économique : elle a été désactivée. Elle ne pourra être réactivée qu'après avoir quitté le mode économique.":
    "The background waves (PS3 style) are incompatible with economy mode: they have been turned off. They can only be turned back on after leaving economy mode.",
  "Transparence des tuiles": "Tile transparency",
  "Seuil de transparence": "Transparency level",
  "{l} %": "{l} %",
  "{l} % (peu transparent)": "{l} % (slightly transparent)",
  "{l} % (très transparent)": "{l} % (very transparent)",
  // Sauvegarde
  "Sauvegarder la configuration…": "Back up configuration…",
  "Restaurer une sauvegarde…": "Restore a backup…",
  "Choisir le répertoire de sauvegarde": "Choose the backup folder",
  "Sauvegarde créée": "Backup created",
  "{file}\n\nElle contient le coffre chiffré et la clé API du LLM : garde-la en lieu sûr.": "{file}\n\nIt contains the encrypted vault and the LLM API key: keep it in a safe place.",
  "Sauvegarde impossible": "Backup failed",
  "Choisir une sauvegarde à restaurer": "Choose a backup to restore",
  "Sauvegarde Dashboard": "Dashboard backup",
  "Restauration impossible": "Restore failed",
  "Archive illisible : {message}": "Unreadable archive: {message}",
  "Ce zip n'est pas une sauvegarde du Dashboard.": "This zip is not a Dashboard backup.",
  "Restaurer": "Restore",
  "Annuler": "Cancel",
  "Restaurer cette sauvegarde ?": "Restore this backup?",
  "Les tuiles et la configuration actuelles seront remplacées par celles de la sauvegarde ({names}). L'état actuel est d'abord archivé dans gateway/data/backups/.":
    "The current tiles and configuration will be replaced by those of the backup ({names}). The current state is first archived in gateway/data/backups/.",
  // Fond
  "Sens du dégradé": "Gradient direction",
  "Horizontal (gauche → droite)": "Horizontal (left → right)",
  "Vertical (haut → bas)": "Vertical (top → bottom)",
  "Diagonale ↘": "Diagonal ↘",
  "Diagonale ↗": "Diagonal ↗",
  "Nuancier et angle…": "Color palette and angle…",
  "Réinitialiser le fond": "Reset background",
  // LLM
  "Moteur LLM…": "LLM engine…",
  "Revenir au LLM local embarqué": "Switch back to the embedded local LLM",
  "Modèle du LLM local": "Local LLM model",
  "Qwen 2.5 3B (qualité, version actuelle)": "Qwen 2.5 3B (quality, current version)",
  "Qwen 2.5 1.5B (rapide, ~2x)": "Qwen 2.5 1.5B (fast, ~2x)",
  "Accélération GPU (Vulkan)": "GPU acceleration (Vulkan)",
  // Divers
  "Terminal indisponible : {message}": "Terminal unavailable: {message}",
  "Cible invalide": "Invalid target",
  "Introuvable : {target}": "Not found: {target}",
  "Indique un chemin absolu ou un nom de commande": "Give an absolute path or a command name",
  "Commande introuvable dans le PATH : {target}": "Command not found in PATH: {target}",
  "Choisir l'application à lancer": "Choose the application to launch",
  "Erreur : {message}": "Error: {message}",
  "Gateway injoignable": "Gateway unreachable",
  "Préparation du Dashboard en cours (première fois seulement)…": "Preparing the Dashboard (first time only)…",
  "Réessayer": "Retry",
  "Échec de la préparation": "Setup failed",
  "Étape {n}/{total} : {label} ({pct} %)": "Step {n}/{total}: {label} ({pct} %)",
  "Démarrage…": "Starting…",
};

let lang = String(app.getLocale() || "fr").toLowerCase().startsWith("fr") ? "fr" : "en";
const setLang = (l) => { lang = l === "en" ? "en" : "fr"; };
const getLang = () => lang;
function t(fr, vars) {
  let s = lang === "en" && EN[fr] !== undefined ? EN[fr] : fr;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
  return s;
}
module.exports = { t, setLang, getLang };
