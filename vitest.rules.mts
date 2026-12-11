import { defineConfig } from "vitest/config";

// Pruebas de firestore.rules contra el emulador (npm run test:rules).
export default defineConfig({
  test: { include: ["tests/rules/**/*.test.ts"], environment: "node", testTimeout: 20000, fileParallelism: false },
});
