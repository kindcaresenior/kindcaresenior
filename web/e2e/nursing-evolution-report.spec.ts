import { test, expect, request } from "@playwright/test";
import { completeFirstAccess } from "./support/firstAccess";

const API = process.env.E2E_API_URL ?? "http://localhost:8000/api";
const ADMIN_EMAIL = process.env.E2E_ADMIN_EMAIL ?? "admin@kindcaresenior.com";
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? "K!ndCar3Admin";

test("caregiver opens and exports the nursing evolution report on mobile", async ({ page }) => {
  const id = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
  const email = `caregiver-722b-${id}@example.com`;
  const password = "Senha722b!";
  const anonymous = await request.newContext({ baseURL: `${API}/` });
  const login = await anonymous.post("login", { data: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD } });
  expect(login.status()).toBe(200);
  const admin = await request.newContext({ baseURL: `${API}/`, extraHTTPHeaders: { Authorization: `Bearer ${(await login.json()).token}` } });
  await anonymous.dispose();
  let residentId: number | undefined;
  let caregiverId: number | undefined;
  let noteId: number | undefined;
  try {
    const user = await admin.post("users", { data: { name: "Cuidador TASK-722b", email, password, role: "caregiver" } });
    expect(user.status()).toBe(201);
    caregiverId = (await user.json()).data.id;
    const resident = await admin.post("residents", { data: { name: `Residente 722b ${id}`, birth_date: "1950-05-15", room: "722b", status: "active" } });
    expect(resident.status()).toBe(201);
    residentId = (await resident.json()).data.id;
    const note = await admin.post(`residents/${residentId}/nursing-notes`, { data: { note: "Observação clínica TASK-722b", shift: "morning", recorded_at: new Date().toISOString() } });
    expect(note.status()).toBe(201);
    noteId = (await note.json()).data.id;

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/login");
    await page.locator("[name='email']").fill(email);
    await page.locator("[name='password']").fill(password);
    await page.locator("[data-test='login-submit']").click();
    // New account: temporary password and, once final, the Terms (TASK-781a/781b).
    await completeFirstAccess(page, `plantão do cuidador ${id}`);
    await page.waitForURL("**/dashboard");
    await page.locator("[data-test='bottom-nav-more']").click();
    await page.locator("[data-test='more-item-reports']").click();
    await page.locator("[data-test='report-card-nursing-evolutions']").click();
    await page.locator("[data-test='resident-search']").fill(`Residente 722b ${id}`);
    await expect(page.locator("[data-test='resident-filter'] option", { hasText: `Residente 722b ${id}` })).toHaveCount(1);
    await page.locator("[data-test='resident-filter']").selectOption(String(residentId));
    await page.locator("[data-test='shift-filter']").selectOption("morning");
    const card = page.locator("[data-test='report-card']").filter({ hasText: `Residente 722b ${id}` });
    await expect(card).toBeVisible();
    const detail = card.getByRole("button", { name: "Ver evolução" });
    await detail.focus();
    await page.keyboard.press("Enter");
    await expect(card.getByText("Observação clínica TASK-722b")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.locator("[data-test='report-export']").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/\.csv$/);
    const csv = await download.createReadStream();
    let contents = "";
    for await (const chunk of csv) contents += chunk.toString();
    expect(contents).toContain(`Residente 722b ${id}`);
  } finally {
    if (residentId && noteId) await admin.delete(`residents/${residentId}/nursing-notes/${noteId}`);
    if (residentId) await admin.delete(`residents/${residentId}`);
    if (caregiverId) await admin.delete(`users/${caregiverId}`);
    await admin.dispose();
  }
});
