import { defineConfig, devices } from "@playwright/test";
import type { Config } from "@playwright/test";

/**
 * SeniorNutri E2E — TASK-311.
 *
 * O webServer sobe a aplicação Vite em 5173 (reutiliza caso já este ativo,
 * prático para dev local). A API Laravel (container Docker) responde em
 * http://localhost:8000/api — config default do http client (`http.ts`).
 */
const config: Config = {
  name: "senior-nutri-e2e",
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: "http://localhost:5173",
    trace: "on-first-retry",
    screenshot: "only-as-on-failure",
    video: "off",
    actionTimeout: 15_000,
    navigationTimeout: 20_000,
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
        // O produto defaulta a pt-BR (DEFAULT_LOCALE) e os asserts de texto dos
        // testes estão em português; fixar o locale do browser mantém a suíte
        // determinística independente do idioma da máquina.
        locale: "pt-BR",
      },
    },
  ],
  // Garante a SPA rodando antes de executar os testes.
  webServer: {
    command: "npm run dev",
    url: "http://localhost:5173",
    timeout: 120_000,
    reuseExistingServer: !process.env.CI,
  },
};

export default defineConfig(config);
