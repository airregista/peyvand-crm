import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000/" } },
    globals: true,
    setupFiles: ["./src/lib/__tests__/setup.ts"],
  },
  // import.meta.dirname: Vite 8 native config loader drops __dirname support
  resolve: { alias: { "@": path.resolve(import.meta.dirname, "src") } },
});
