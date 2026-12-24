// Serveur de dev dédié aux captures d'écran : /api est redirigé vers l'API factice (mock-api.cjs, port 8765), jamais vers la vraie Gateway.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
export default defineConfig({ root: fileURLToPath(new URL("..", import.meta.url)), plugins: [react()], server: { port: 5199, strictPort: true, proxy: { "/api": "http://127.0.0.1:8765" } } });
