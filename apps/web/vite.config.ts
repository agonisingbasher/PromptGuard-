import path from "node:path";
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      // A demo estática (GitHub Pages) roda o mesmo motor determinístico
      // do monorepo direto no navegador, sem back-end e sem chave.
      "@promptguard/engine": path.resolve(__dirname, "../../packages/engine/src/index.ts")
    }
  },
  server: {
    port: 5173,
    host: "0.0.0.0"
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: []
  }
});
