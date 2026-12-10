/**
 * TASK-311 — Suíte E2E de ponta a ponta do módulo SeniorNutri.
 *
 * Valida a jornada completa: Prescrição clínica (Nutricionista) →
 * Produção KDS (Cozinha) → Registo de ingestão/hidratação (Cuidador mobile)
 * → atualização de KPIs no Dashboard.
 *
 * Pré-requisitos (correr `npx playwright test`):
 *   - Docker Compose ativo (api/mysql/redis) em http://localhost:8000
 *   - `php artisan migrate:fresh --seed --seeder=BrowserTestSeeder` (cria roles + admin + residentes)
 *
 * Setup de dados via API como admin (reaproveita endpoints existentes:
 * /login, /users, /residents, /nutritional-prescriptions — NENHUMA nova
 * funcionalidade backend).
 */
import { test, expect, request, type APIRequestContext, type Browser, type Page } from "@playwright/test";
import { completeFirstAccess } from "./support/firstAccess";

const API = "http://localhost:8000/api";
const ADMIN_EMAIL = "admin@kindcaresenior.com";
const ADMIN_PASSWORD = "K!ndCar3Admin";
const USER_PASSWORD = "Senha311!";
// Created on the first access: the administrator's password is temporary.
const PERSONAL_PASSWORD = "plantão de nutrição 311";
const RESIDENT_NAME = "Residente TASK-311";

// Reference day of the API (system time zone), loaded once in `beforeAll`:
// the browser/UTC day may differ from the one the API accepts.
let referenceDay = "";
const today = (): string => referenceDay;

/** Login real pela UI; garante token em localStorage e redirect ao dashboard. */
async function loginViaUI(page: Page, email: string, password: string, firstAccess = false): Promise<void> {
  await page.goto("/login");
  await page.locator("[data-test='login-form']").waitFor({ state: "visible" });
  await page.locator("[name='email']").fill(email);
  await page.locator("[name='password']").fill(password);
  await page.locator("[data-test='login-submit']").click();
  // Conta nova passa pelo primeiro acesso (TASK-781a/781b) antes do app.
  if (firstAccess) await completeFirstAccess(page, PERSONAL_PASSWORD);
  // /dashboard é role-agnostica (meta.requiresAuth sem roles) → qualquer user entra.
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  const token = await page.evaluate(() => localStorage.getItem("token"));
  expect(token, "login UI deveria armazenar o token").toBeTruthy();
}

/** Cria um utilizador com role (via admin) e devolve página autenticada nesse role. */
async function loginAsRole(
  browser: Browser,
  adminApi: APIRequestContext,
  role: string,
  email: string,
): Promise<Page> {
  const created = await adminApi.post(`${API}/users`, {
    data: { name: `${role} TASK-311`, email, password: USER_PASSWORD, role },
  });
  expect(created.status(), `criar utilizador ${role}`).toBe(201);

  const ctx = await browser.newContext();
  const page = await ctx.newPage();
  await loginViaUI(page, email, USER_PASSWORD, true);
  return page;
}

test.describe("SeniorNutri — jornada E2E completa (TASK-311)", () => {
  let adminApi: APIRequestContext;
  let residentId: number;
  let priorPrescriptionId: number;

  test("Prescrição → Produção → Ingestão → Dashboard", async ({ browser }) => {
    // ------------------------------------------------------------------
    // Setup: admin autenticado provisiona utilizadores, residente e a
    // prescrição ATIVA anterior (para validar o encerramento automático).
    // ------------------------------------------------------------------
    const anonApi = await request.newContext();
    const loginRes = await anonApi.post(`${API}/login`, {
      data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD },
    });
    expect(loginRes.status(), "login admin via API").toBe(200);
    const adminToken = (await loginRes.json()).token;
    await anonApi.dispose();

    adminApi = await request.newContext({
      baseURL: API,
      extraHTTPHeaders: { Authorization: `Bearer ${adminToken}` },
    });
    const jsonHeaders = { "Content-Type": "application/json" };

    const todayRes = await adminApi.get(`${API}/system/today`);
    expect(todayRes.status(), "dia de referência da API").toBe(200);
    referenceDay = (await todayRes.json()).data.date;

    const residentRes = await adminApi.post(`${API}/residents`, {
      data: { name: RESIDENT_NAME, birth_date: "1950-05-15", room: "Apt 311", status: "active" },
      headers: jsonHeaders,
    });
    expect(residentRes.status(), "criar residente").toBe(201);
    residentId = (await residentRes.json()).data.id;

    const priorRes = await adminApi.post(`${API}/nutritional-prescriptions`, {
      data: {
        resident_id: residentId,
        diet_type: "general",
        route: "oral",
        thickening_level: "none",
        caloric_target_kcal: 1500,
        hydration_target_ml: 1500,
        valid_from: today(),
      },
      headers: jsonHeaders,
    });
    expect(priorRes.status(), "criar prescrição anterior").toBe(201);
    priorPrescriptionId = (await priorRes.json()).data.id;

    // ------------------------------------------------------------------
    // 1) Nutricionista: cria nova dieta via Wizard (encerra a anterior).
    // ------------------------------------------------------------------
    const nutri = await loginAsRole(browser, adminApi, "nutritionist", "nutri311@example.com");
    await nutri.goto("/nutrition/clinical");

    await nutri.locator("[data-test='clinical-list']").waitFor({ state: "visible" });
    const row = nutri.locator("[data-test='resident-row']").filter({ hasText: RESIDENT_NAME });
    // A Visão Clínica é paginada e não tem busca: com o seed padrão o
    // residente do cenário pode estar depois da página 1. Avança até achá-lo.
    const next = nutri.locator("[data-test='page-next']");
    for (let guard = 0; guard < 20 && !(await row.isVisible()); guard++) {
      if (!(await next.isVisible()) || (await next.isDisabled())) break;
      const firstRow = await nutri.locator("[data-test='resident-row']").first().textContent();
      await next.click();
      await expect(nutri.locator("[data-test='resident-row']").first()).not.toHaveText(firstRow ?? "");
    }
    await expect(row).toBeVisible();
    await row.locator("[data-test='row-prescribe']").click();
    await nutri.waitForURL(`**/nutrition/clinical/residents/${residentId}/prescriptions/new`);
    await expect(nutri.locator("[data-test='prescription-wizard']")).toBeVisible();

    // Passo 1 — Metas
    await nutri.locator("[data-test='field-valid-from']").fill(today());
    await nutri.locator("[data-test='field-caloric']").fill("2000");
    await nutri.locator("[data-test='wizard-next']").click();
    await expect(nutri.locator("[data-test='wizard-panel-2']")).toBeVisible();

    // Passo 2 — Especificação clínica
    await nutri.locator("[data-test='field-diet-type']").selectOption("general");
    await nutri.locator("[data-test='field-route']").selectOption("oral");
    await nutri.locator("[data-test='field-thickening']").selectOption("none");
    await nutri.locator("[data-test='wizard-next']").click();
    await expect(nutri.locator("[data-test='wizard-panel-3']")).toBeVisible();

    // Passo 3 — Cronograma: almoço
    await nutri.locator("[data-test='add-meal']").click();
    await nutri.locator("[data-test='meal-type-0']").selectOption("lunch");
    await nutri.locator("[data-test='meal-time-0']").fill("12:00");
    await nutri.locator("[data-test='wizard-next']").click();
    await expect(nutri.locator("[data-test='wizard-panel-4']")).toBeVisible();

    // Passo 4 — Item substituído (origina exceção para a cozinha)
    await nutri.locator("[data-test='add-item-0']").click();
    await nutri.locator("[data-test='item-description-0-0']").fill("Pão integral (substituto)");
    await nutri.locator("[data-test='item-substitution-0-0']").check();
    await nutri.locator("[data-test='wizard-save']").click();

    // Como existe prescrição ATIVA anterior, a página pede a confirmação de
    // encerramento (não POSTa diretamente). A espera do POST é registrada
    // ANTES do clique que o dispara, para não perder a resposta.
    await expect(nutri.locator("[data-test='close-previous-confirm']")).toBeVisible();
    const created = nutri.waitForResponse(
      (r) =>
        r.url().includes("/api/nutritional-prescriptions") &&
        r.request().method() === "POST" &&
        r.status() === 201,
    );
    await nutri.locator("[data-test='close-previous-confirm']").locator("[data-test='confirm-action']").click();
    await created;

    // Salvou: volta para a Visão Clínica.
    await nutri.waitForURL("**/nutrition/clinical");
    await expect(nutri.locator("[data-test='prescription-wizard']")).not.toBeVisible();

    // Encerramento automático: a prescrição ANTERIOR foi desativada.
    const priorJson = await (await adminApi.get(`${API}/nutritional-prescriptions/${priorPrescriptionId}`)).json();
    expect(priorJson.data).toMatchObject({ is_active: false });
    expect(priorJson.data.valid_until).not.toBeNull();

    // ------------------------------------------------------------------
    // 2) Cozinha: KDS reflete a nova prescrição (produção + exceções).
    // ------------------------------------------------------------------
    const kitchen = await loginAsRole(browser, adminApi, "kitchen", "kitchen311@example.com");
    await kitchen.goto("/nutrition/kitchen");
    await kitchen.locator("[data-test='kitchen-summary']").waitFor({ state: "visible", timeout: 20000 });
    // Produção bruta: 1 grupo (dieta general) da nova prescrição.
    await expect(kitchen.locator("[data-test='kitchen-by-diet-row']")).toHaveCount(1, { timeout: 15000 });
    // A aba de exceções só renderiza após trocar de tab (a aba "summary" é default).
    await kitchen.locator("[data-test='kitchen-tab-exceptions']").click();
    // Lista de exceções: 1 cartão (item de substituição marcado no wizard).
    await expect(kitchen.locator("[data-test='kitchen-exception-card']")).toHaveCount(1, { timeout: 15000 });

    // ------------------------------------------------------------------
    // 3) Cuidador (mobile): regista ingestão 75% + hidratação.
    // ------------------------------------------------------------------
    const caregiver = await loginAsRole(browser, adminApi, "caregiver", "caregiver311@example.com");
    await caregiver.goto("/nutrition/caregiver");
    await caregiver.locator("[data-test='caregiver-list']").waitFor({ state: "visible" });
    const card = caregiver.locator("[data-test='caregiver-resident-card']").filter({ hasText: RESIDENT_NAME });
    await expect(card).toBeVisible({ timeout: 20000 });

    await card.locator("[data-test='caregiver-card-register-meal']").click();
    await expect(caregiver.locator("[data-test='meal-ingestion-modal']")).toBeVisible();
    // O registro é ligado à refeição prescrita; o cenário só tem o almoço.
    await caregiver.locator("[data-test^='meal-choice-']").click();
    await caregiver.locator("[data-test='meal-status-partial_75']").click();
    await caregiver.locator("[data-test='meal-save']").click();
    await expect(caregiver.locator("[data-test='meal-ingestion-modal']")).not.toBeVisible();

    await card.locator("[data-test='caregiver-card-register-hydration']").click();
    await expect(caregiver.locator("[data-test='hydration-tracker-modal']")).toBeVisible();
    await caregiver.locator("[data-test='hydration-amount']").fill("250");
    await caregiver.locator("[data-test='hydration-save']").click();
    await expect(caregiver.locator("[data-test='hydration-tracker-modal']")).not.toBeVisible();

    // Asserts robustas via API: registos persistidos no mesmo dia.
    const summaryRes = await adminApi.get(`${API}/caregiver/meal-ingestions/resident/${residentId}`);
    expect(summaryRes.status()).toBe(200);
    const summaryJson = await summaryRes.json();
    expect(summaryJson.data).toEqual(
      expect.arrayContaining([expect.objectContaining({ ingestion_status: "partial_75" })]),
    );

    const hydrationRes = await adminApi.get(
      `${API}/caregiver/hydrations/resident/${residentId}/daily-total`,
    );
    expect(hydrationRes.status()).toBe(200);
    // A API devolve `total_ml` como string (SUM cast) — comparar como número.
    expect(Number((await hydrationRes.json()).data.total_ml)).toBe(250);

    // ------------------------------------------------------------------
    // 4) Dashboard SeniorNutri: KPIs atualizados em tempo real.
    // ------------------------------------------------------------------
    // Reaproveita a sessão autenticada do nutricionista (mesmo contexto).
    const dash = await nutri.context().newPage();
    await dash.goto("/nutrition/dashboard");
    await dash.locator("[data-test='kpi-cards']").waitFor({ state: "visible", timeout: 20000 });
    await expect(dash.locator("[data-test='kpi-active-prescriptions']")).toBeVisible();
    await expect(dash.locator("[data-test='kpi-meals-served']")).toBeVisible();

    const mealsServed = await dash.locator("[data-test='kpi-meals-served'] h2").textContent();
    expect(Number((mealsServed ?? "0").replace(/\D/g, ""))).toBeGreaterThanOrEqual(1);
  });
});
