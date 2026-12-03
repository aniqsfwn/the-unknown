import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backend = (process.env.TQ_API ?? "http://127.0.0.1:8401").replace(/\/$/, "");

export default defineConfig({
  base: "/unknown/",
  plugins: [react(), tailwindcss()],
  build: {
    outDir: "../frontend/public/unknown",
    emptyOutDir: true,
    chunkSizeWarningLimit: 2600,
  },
  server: {
    port: 5174,
    host: "127.0.0.1",
    proxy: { "/api": { target: backend, changeOrigin: true } },
  },
  test: { environment: "node", include: ["src/**/*.test.ts"] },
});
