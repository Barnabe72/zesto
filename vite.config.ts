import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Le front est servi par Vite en dev (port 5173) et proxifie /api vers le serveur Express (port 3000).
export default defineConfig(({ mode }) => ({
  root: "web",
  // Variables VITE_* lues dans le .env à la racine du projet
  envDir: import.meta.dirname,
  base: mode === "demo" ? "./" : "/",
  plugins: [react()],
  resolve: { alias: { "@shared": path.resolve(import.meta.dirname, "shared") } },
  // ZESTO_OUVRIR=1 (posé par lancer.bat) : le navigateur s'ouvre tout seul dès que la page est prête
  server: { port: 5173, strictPort: true, open: process.env.ZESTO_OUVRIR === "1", proxy: { "/api": "http://localhost:3000" } },
  build: { outDir: mode === "demo" ? "../dist-demo" : "../dist", emptyOutDir: true },
}));
