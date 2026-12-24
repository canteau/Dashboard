import { createContext, useContext } from "react";

// Chaque tuile fournit une fonction « pulse » : une tuile qui vient de se rafraîchir l'appelle (le thème Braise joue alors un lever de soleil).
export const RefreshPulse = createContext(() => {});
export const useRefreshPulse = () => useContext(RefreshPulse);
