import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  base: "./",
  build: {
    outDir: "../../dist/viewer",
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: fileURLToPath(new URL("index.html", import.meta.url)),
        review: fileURLToPath(new URL("review.html", import.meta.url)),
      },
    },
  },
});
