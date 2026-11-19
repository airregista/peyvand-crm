import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "jsdom",
    environmentOptions: { jsdom: { url: "http://localhost:3000/" } },
    globals: true,
    setupFiles: ["./src/lib/__tests__/setup.ts"],
  },
  resolve: { alias: { "@": path.resolve(__dirname, "src") } },
});
