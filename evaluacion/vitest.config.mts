import path from "node:path";
import { defineConfig } from "vitest/config";
const raiz = path.resolve(import.meta.dirname, "..");
export default defineConfig({
  root: raiz,
  resolve: { alias: { "@": path.join(raiz, "src") } },
  test: { environment: "node", include: ["evaluacion/*.eval.ts"], testTimeout: 30 * 60_000, reporters: ["default"], disableConsoleIntercept: true },
});
