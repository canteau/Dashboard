import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  build: { minify: false }, // le minifieur casse xterm (« i is not defined » à l'exécution)
  base: "./", // chemins relatifs : chargement via file:// dans Electron
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});
