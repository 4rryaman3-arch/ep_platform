import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Production build is emitted straight into Django's static folder:
//   backend/static/frontend/index.html  -> served by Django as the SPA template
//   backend/static/frontend/assets/*    -> served under /static/frontend/assets/
export default defineConfig(({ command }) => ({
  plugins: [react()],
  base: command === "build" ? "/static/frontend/" : "/",
  build: {
    outDir: "../backend/static/frontend",
    emptyOutDir: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
  server: { port: 5173 },
}));
