/**
 * TASK-312 — Suíte E2E do módulo de Relatórios.
 *
 * Valida a jornada do hub → relatório de Estoque → exportação CSV, usando os
 * dados do seed (`migrate:fresh --seed --seeder=BrowserTestSeeder`): admin + residentes + medicações.
 *
 * Pré-requisitos (correr `npx playwright test e2e/reports.spec.ts`):
 *   - Docker Compose ativo (api/mysql/redis) em http://localhost:8000
 *   - `php artisan migrate:fresh --seed --seeder=BrowserTestSeeder` (cria roles + admin + residentes)
 *
 * NENHUMA funcionalidade backend nova: só endpoints de relatório (TASK-312).
 */
import { test, expect, request, type APIRequestContext, type Page } from "@playwright/test";
import { completeFirstAccess } from "./support/firstAccess";

const API = "http://localhost:8000/api";
const ADMIN_EMAIL = "admin@kindcaresenior.com";
const ADMIN_PASSWORD = "K!ndCar3Admin";

/** Login real pela UI; garante token em localStorage e redirect ao dashboard. */
async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/login");
  await page.locator("[data-test='login-form']").waitFor({ state: "visible" });
  await page.locator("[name='email']").fill(ADMIN_EMAIL);
  await page.locator("[name='password']").fill(ADMIN_PASSWORD);
  await page.locator("[data-test='login-submit']").click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  const token = await page.evaluate(() => localStorage.getItem("token"));
  expect(token, "login UI deveria armazenar o token").toBeTruthy();
}

test.describe("Relatórios — E2E (TASK-312)", () => {
  test("admin abre o hub, acessa o relatório de estoque e exporta CSV", async ({ page }) => {
    await loginAsAdmin(page);

    // ------------------------------------------------------------------
    // 1) Hub: os 4 cards visíveis para admin.
    // ------------------------------------------------------------------
    await page.goto("/reports");
    await page.locator("[data-test='reports-hub']").waitFor({ state: "visible", timeout: 15000 });
    await expect(page.locator("[data-test='report-card-occupancy']")).toBeVisible();
    await expect(page.locator("[data-test='report-card-medication-adherence']")).toBeVisible();
    await expect(page.locator("[data-test='report-card-stock']")).toBeVisible();
    await expect(page.locator("[data-test='report-card-nutrition']")).toBeVisible();

    // ------------------------------------------------------------------
    // 2) Relatório de Estoque: KPIs e tabela renderizam com o seed.
    // ------------------------------------------------------------------
    await page.locator("[data-test='report-card-stock']").click();
    await page.waitForURL("**/reports/stock", { timeout: 15000 });
    await page.locator("[data-test='report-kpis']").waitFor({ state: "visible", timeout: 20000 });
    // Tabela presente (o seed cria medicações) ou estado vazio — ambos válidos;
    // o ponto é que a tela carregou sem erro.
    await expect(page.locator("[data-test='report-error']")).toHaveCount(0);
    await expect(
      page.locator("[data-test='report-table'], [data-test='report-empty']").first(),
    ).toBeVisible({ timeout: 20000 });

    // ------------------------------------------------------------------
    // 3) Exportação CSV: dispara download real (blob via axios).
    // ------------------------------------------------------------------
    const downloadPromise = page.waitForEvent("download", { timeout: 30000 });
    await page.locator("[data-test='report-export']").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
  });

  test("enfermeiro acessa ocupação; nutricionista acessa nutrição", async ({ browser }) => {
    // ------------------------------------------------------------------
    // RBAC por rota: cada role só enxerga os relatórios da sua policy.
    // Usa a API para criar os utilizadores (sem dependência de seed extra).
    // ------------------------------------------------------------------
    const anon = await request.newContext();
    const loginRes = await anon.post(`${API}/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(loginRes.status(), "login admin via API").toBe(200);
    const adminToken = (await loginRes.json()).token;
    await anon.dispose();

    const adminApi = await request.newContext({
      baseURL: API,
      extraHTTPHeaders: { Authorization: `Bearer ${adminToken}` },
    });

    const jsonHeaders = { "Content-Type": "application/json" };
    for (const [role, email] of [
      ["nurse", "nurse312@example.com"],
      ["nutritionist", "nutritionist312@example.com"],
    ] as const) {
      const existing = await adminApi.get(`${API}/users`);
      const users = (await existing.json()).data ?? [];
      const found = users.find((u: { email: string }) => u.email === email);
      if (found) {
        // Rerun: the account already made its own password. A new temporary
        // password brings it back to the first access (TASK-781a).
        const reset = await adminApi.put(`${API}/users/${found.id}`, {
          headers: jsonHeaders,
          data: { password: "Senha312!" },
        });
        expect(reset.status(), `redefinir senha ${role}`).toBe(200);
      } else {
        const created = await adminApi.post(`${API}/users`, {
          headers: jsonHeaders,
          data: {
            name: `TASK-312 ${role}`,
            email,
            password: "Senha312!",
            role,
          },
        });
        expect(created.status(), `criar utilizador ${role}`).toBe(201);
      }
    }

    // Nurse: vê ocupação (admin/nurse).
    const nurseCtx = await browser.newContext();
    const nursePage = await nurseCtx.newPage();
    await nursePage.goto("/login");
    await nursePage.locator("[data-test='login-form']").waitFor({ state: "visible" });
    await nursePage.locator("[name='email']").fill("nurse312@example.com");
    await nursePage.locator("[name='password']").fill("Senha312!");
    await nursePage.locator("[data-test='login-submit']").click();
    await completeFirstAccess(nursePage, "plantão dos relatórios 312");
    await nursePage.waitForURL("**/dashboard", { timeout: 15000 });
    await nursePage.goto("/reports/occupancy");
    await nursePage.locator("[data-test='page-title']").waitFor({ state: "visible", timeout: 15000 });
    await expect(nursePage.locator("[data-test='report-error']")).toHaveCount(0);
    await nurseCtx.close();

    // Nutritionist: vê nutrição (admin/nutritionist/nurse); ocupação daria 403
    // na rota (guard de roles) → redirect para login/dashboard não é o caso
    // aqui; apenas valida que a rota permitida carrega.
    const nutriCtx = await browser.newContext();
    const nutriPage = await nutriCtx.newPage();
    await nutriPage.goto("/login");
    await nutriPage.locator("[data-test='login-form']").waitFor({ state: "visible" });
    await nutriPage.locator("[name='email']").fill("nutritionist312@example.com");
    await nutriPage.locator("[name='password']").fill("Senha312!");
    await nutriPage.locator("[data-test='login-submit']").click();
    await completeFirstAccess(nutriPage, "plantão dos relatórios 312");
    await nutriPage.waitForURL("**/dashboard", { timeout: 15000 });
    await nutriPage.goto("/reports/nutrition");
    await nutriPage.locator("[data-test='page-title']").waitFor({ state: "visible", timeout: 15000 });
    await expect(nutriPage.locator("[data-test='report-error']")).toHaveCount(0);
    await nutriCtx.close();

    await adminApi.dispose();
  });
});
