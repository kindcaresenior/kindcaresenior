import { expect, type Page } from "@playwright/test";

/**
 * An account created by an administrator has a temporary password (TASK-781a)
 * and, once the Terms of Use are final, a pending acceptance (TASK-781b). The
 * login lands on /primeiro-acesso: create the personal password, accept the
 * Terms when asked, and wait for the app.
 */
export async function completeFirstAccess(page: Page, newPassword: string): Promise<void> {
  await page.waitForURL("**/primeiro-acesso**", { timeout: 15000 });
  await page.locator("[name='password']").fill(newPassword);
  await page.locator("[name='password_confirmation']").fill(newPassword);
  await page.locator("[data-test='first-access-submit']").click();

  const terms = page.locator("[data-test='first-access-terms-checkbox']");
  // By path: a glob on "dashboard" also matches /primeiro-acesso?redirect=/dashboard.
  const dashboard = page.waitForURL((url) => url.pathname === "/dashboard", { timeout: 15000 });
  const outcome = await Promise.race([
    dashboard.then(() => "dashboard" as const),
    // The losing wait must not reject after the race is over.
    terms.waitFor({ state: "visible", timeout: 15000 }).then(() => "terms" as const, () => "timeout" as const),
  ]);
  if (outcome === "terms") {
    await expect(terms).toBeEnabled();
    await terms.check();
    await page.locator("[data-test='first-access-submit']").click();
    await dashboard;
  } else if (outcome === "timeout") {
    // Neither the app nor the Terms showed up: report the missing dashboard.
    await dashboard;
  }
}
