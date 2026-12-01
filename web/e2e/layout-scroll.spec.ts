/**
 * TASK-747 — Uma barra de rolagem só no desktop.
 *
 * No desktop quem rola é o <main> do App.vue; a página não pode passar da
 * altura da janela. Sem `md:relative` no <main>, elementos absolute do
 * conteúdo (campos sr-only de interruptores, radios e legendas) escapavam da
 * rolagem dele e esticavam o documento: aparecia uma segunda barra e, ao rolar
 * a janela, um espaço vazio abaixo da sidebar.
 *
 * Só lê telas, não grava nada. Pré-requisitos: Docker Compose ativo (API em
 * http://localhost:8000) e o admin do seed.
 */
import { test, expect, type Page } from "@playwright/test";

const API = "http://localhost:8000/api";
const ADMIN_EMAIL = "admin@kindcaresenior.com";
const ADMIN_PASSWORD = "K!ndCar3Admin";

test.use({ viewport: { width: 1366, height: 768 } });

async function loginAsAdmin(page: Page): Promise<string> {
  await page.goto("/login");
  await page.locator("[data-test='login-form']").waitFor({ state: "visible" });
  await page.locator("[name='email']").fill(ADMIN_EMAIL);
  await page.locator("[name='password']").fill(ADMIN_PASSWORD);
  await page.locator("[data-test='login-submit']").click();
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  const token = await page.evaluate(() => localStorage.getItem("token"));
  expect(token, "login UI deveria armazenar o token").toBeTruthy();
  return token as string;
}

async function firstId(page: Page, token: string, resource: string): Promise<number | null> {
  const response = await page.request.get(`${API}/${resource}`, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
  });
  const body = await response.json();
  return body.data?.[0]?.id ?? null;
}

async function expectSingleScroll(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
  const sizes = await page.evaluate(() => ({
    document: document.documentElement.scrollHeight,
    window: window.innerHeight,
  }));
  expect(sizes.document, `${path}: a página não pode passar da altura da janela`).toBe(sizes.window);

  // Rolar a janela não pode mover a casca: sidebar e topo ficam no lugar.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  const sidebar = await page.locator(".app-sidebar").boundingBox();
  expect(sidebar?.y, `${path}: a sidebar não pode subir`).toBe(0);
  expect(sidebar?.height, `${path}: a sidebar ocupa a altura da janela`).toBe(sizes.window);
}

test.describe("Layout — uma barra de rolagem no desktop (TASK-747)", () => {
  test("formulários e relatórios não esticam a página", async ({ page }) => {
    const token = await loginAsAdmin(page);
    const employeeId = await firstId(page, token, "employees");
    const userId = await firstId(page, token, "users");

    const paths = [
      "/funcionarios/novo",
      "/usuarios/novo",
      "/sos/contatos/novo",
      "/reports/nursing-evolutions",
      ...(employeeId ? [`/funcionarios/${employeeId}/editar`] : []),
      ...(userId ? [`/usuarios/${userId}/editar`] : []),
    ];

    for (const path of paths) {
      await expectSingleScroll(page, path);
    }
  });
});
