// Dictionnaire français -> anglais. La clé est le texte français tel qu'écrit dans le code (t("Fermer")).
// Un fichier par groupe de composants : plusieurs personnes peuvent y travailler sans conflit.
import core from "./core.js";
import info from "./info.js";
import g1 from "./g1.js";
import g2 from "./g2.js";
import g3 from "./g3.js";
import g4 from "./g4.js";

export default { ...core, ...info, ...g1, ...g2, ...g3, ...g4 };
