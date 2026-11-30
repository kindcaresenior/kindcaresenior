// TASK-719: bottom navigation filtered by role, with the grid sized to the visible items.
import { beforeEach, describe, expect, it } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createAppTestRouter } from "@/test/appRouter";
import { createPinia, setActivePinia } from "pinia";
import AppBottomNav from "../AppBottomNav.vue";
import MobileSecondaryMenu from "../MobileSecondaryMenu.vue";
import { logout, setUser } from "@/shared/stores/auth";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";

const buildRouter = createAppTestRouter;

async function mountNav(roles: string[], path = "/dashboard") {
  const pinia = createPinia();
  setActivePinia(pinia);
  logout();
  useMobileMenu().close();
  setUser({ id: 1, name: "Ana", email: "a@t.com", facility_id: 1, status: "active", roles });
  const router = buildRouter();
  const wrapper = mount(AppBottomNav, { global: { plugins: [router, pinia] } });
  await router.push(path);
  await router.isReady();
  await flushPromises();
  return wrapper;
}

const grid = (w: Awaited<ReturnType<typeof mountNav>>) => w.get("[data-test='bottom-nav-grid']");
const item = (w: Awaited<ReturnType<typeof mountNav>>) => w.find("[data-test='bottom-nav-daily-evolution']");

describe("AppBottomNav", () => {
  beforeEach(() => useMobileMenu().close());

  // TASK-735: a barra mostra só o que o papel abre (meta.roles da rota).
  it.each([["familiar"], ["kitchen"], ["nutritionist"], ["doctor"]])(
    "%s: only Início and Mais, on a two column grid",
    async (role) => {
      const w = await mountNav([role]);
      expect(grid(w).classes()).toContain("grid-cols-2");
      const tests = w.findAll("[data-test='bottom-nav'] button").map((b) => b.attributes("data-test"));
      expect(tests).toEqual(["bottom-nav-dashboard", "bottom-nav-more"]);
    },
  );

  it.each([[["caregiver"]], [["nurse"]], [["head_nurse", "nurse"]], [["admin"]]])("%j: shows Evoluções after Residentes on a five column grid", async (roles) => {
    const w = await mountNav(roles);
    expect(grid(w).classes()).toContain("grid-cols-5");
    expect(item(w).exists()).toBe(true);
    const labels = w
      .findAll("[data-test='bottom-nav'] button")
      .map((b) => b.findAll("span").at(-1)!.text());
    expect(labels).toEqual(["Início", "Residentes", "Evoluções", "Medicamentos", "Mais"]);
  });

  it("a role with dashboard plus kitchen access still sees the care items", async () => {
    const w = await mountNav(["kitchen", "caregiver"]);
    for (const name of ["dashboard", "resident-list", "daily-evolution", "medications-hub"]) {
      expect(w.find(`[data-test='bottom-nav-${name}']`).exists()).toBe(true);
    }
  });

  it("on the medication schedule only Medicamentos is active, not Mais", async () => {
    const w = await mountNav(["nurse"], "/medicamentos/agenda");
    expect(w.find("[data-test='bottom-nav-medications-schedule']").exists()).toBe(false);
    expect(w.get("[data-test='bottom-nav-medications-hub']").classes()).toContain("text-primary");
    expect(w.get("[data-test='bottom-nav-more']").classes()).not.toContain("text-primary");
  });

  it.each(["/escalas", "/escalas/7"])("Mais is active on the staff schedule (%s)", async (path) => {
    const w = await mountNav(["nurse"], path);
    expect(w.get("[data-test='bottom-nav-more']").classes()).toContain("text-primary");
  });

  it.each([
    ["kitchen", "/nutrition/kitchen"],
    ["caregiver", "/nutrition/caregiver"],
  ])("destaca Mais em páginas da Nutrição para %s", async (role, path) => {
    const w = await mountNav([role], path);
    expect(w.get("[data-test='bottom-nav-more']").classes()).toContain("text-primary");
  });

  it("Residentes is not active on the daily-evolution route, Evoluções is", async () => {
    const w = await mountNav(["nurse"], "/evolucoes");
    expect(w.get("[data-test='bottom-nav-resident-list']").classes()).not.toContain("text-primary");
    expect(item(w).classes()).toContain("text-primary");
  });

  it("Residentes stays active inside a resident", async () => {
    const w = await mountNav(["nurse"], "/residentes/3");
    expect(w.get("[data-test='bottom-nav-resident-list']").classes()).toContain("text-primary");
    expect(item(w).classes()).not.toContain("text-primary");
  });

  it("every label is truncated and exposes the full text in the title", async () => {
    const w = await mountNav(["nurse"]);
    const label = item(w).get("span.truncate");
    expect(label.attributes("title")).toBe("Evoluções");
  });
});

describe("Nutrição no menu Mais", () => {
  it.each([
    ["kitchen", "/nutrition/kitchen"],
    ["caregiver", "/nutrition/caregiver"],
    ["familiar", "/dashboard"],
    ["doctor", "/dashboard"],
  ])("respeita visibilidade, destaque e destino para %s", async (role, path) => {
    const pinia = createPinia();
    setActivePinia(pinia);
    setUser({ id: 1, name: "Ana", email: "a@t.com", facility_id: 1, status: "active", roles: [role] });
    const router = buildRouter();
    await router.push(path);
    const menu = useMobileMenu();
    menu.open();
    const wrapper = mount(MobileSecondaryMenu, { global: { plugins: [router, pinia] } });
    try {
      const link = wrapper.find("[data-test='more-item-nutrition']");
      if (path === "/dashboard") {
        expect(link.exists()).toBe(false);
      } else {
        expect(link.text()).toContain("Nutrição");
        expect(link.attributes("aria-current")).toBe("page");
        await link.trigger("click");
        await flushPromises();
        expect(router.currentRoute.value.path).toBe("/nutrition");
        expect(menu.isOpen.value).toBe(false);
      }
    } finally {
      menu.close();
      wrapper.unmount();
    }
  });
});
