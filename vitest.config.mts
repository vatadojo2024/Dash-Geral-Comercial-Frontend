import { defineConfig } from "vitest/config";
import path from "node:path";

export default defineConfig({
  // JSX como o Next compila (runtime automático): os testes podem renderizar componentes.
  esbuild: { jsx: "automatic" },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
