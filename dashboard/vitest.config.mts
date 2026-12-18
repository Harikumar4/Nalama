import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    env: loadEnv("", process.cwd(), ""),
    fileParallelism: false,
    testTimeout: 60000,
    hookTimeout: 60000,
    include: ["lib/**/*.test.ts"],
  },
  resolve: {
    alias: { "@": import.meta.dirname },
  },
});
