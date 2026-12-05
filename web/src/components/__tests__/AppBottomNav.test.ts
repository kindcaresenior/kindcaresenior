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

  // TASK-737: barra por papel. Cada papel vê as posições cujas rotas abre
  // (meta.roles, TASK-735), até quatro destinos, mais o "Mais".
  const labels = (w: Awaited<ReturnType<typeof mountNav>>) =>
    w.findAll("[data-test='bottom-nav'] button").map((b) => b.findAll("span").at(-1)!.text());

  it.each([
    [["kitchen"], ["Início", "Cozinha", "Mais"], "grid-cols-3"],
    [["nutritionist"], ["Início", "Nutrição", "Relatórios", "Mais"], "grid-cols-4"],
    [["doctor"], ["Início", "Contatos", "Mais"], "grid-cols-3"],
    [["familiar"], ["Início", "Mais"], "grid-cols-2"],
    [["nutritionist", "kitchen"], ["Início", "Nutrição", "Relatórios", "Mais"], "grid-cols-4"],
    [["kitchen", "caregiver"], ["Início", "Residentes", "Evoluções", "Remédios", "Mais"], "grid-cols-5"],
  ])("%j: bar shows %j", async (roles, expected, cols) => {
    const w = await mountNav(roles);
    expect(labels(w)).toEqual(expected);
    expect(grid(w).classes()).toContain(cols);
  });

  it.each([
    ["kitchen", "/nutrition/kitchen", "bottom-nav-nutrition-kitchen-map"],
    ["nutritionist", "/nutrition/dashboard", "bottom-nav-nutrition-dashboard"],
    ["nutritionist", "/reports", "bottom-nav-reports"],
    ["doctor", "/sos/contatos", "bottom-nav-emergency-contacts"],
  ])("%s on %s: the bar item is current and Mais is not", async (role, path, testId) => {
    const w = await mountNav([role], path);
    const current = w.get(`[data-test='${testId}']`);
    expect(current.classes()).toContain("text-primary");
    expect(current.attributes("aria-current")).toBe("page");
    expect(w.get("[data-test='bottom-nav-more']").classes()).not.toContain("text-primary");
  });

  it("only the active item has aria-current", async () => {
    const w = await mountNav(["nurse"], "/evolucoes");
    const current = w.findAll("[data-test='bottom-nav'] [aria-current='page']").map((b) => b.attributes("data-test"));
    expect(current).toEqual(["bottom-nav-daily-evolution"]);
  });

  it.each([[["caregiver"]], [["nurse"]], [["head_nurse", "nurse"]], [["admin"]]])("%j: shows Evoluções after Residentes on a five column grid", async (roles) => {
    const w = await mountNav(roles);
    expect(grid(w).classes()).toContain("grid-cols-5");
    expect(item(w).exists()).toBe(true);
    expect(labels(w)).toEqual(["Início", "Residentes", "Evoluções", "Remédios", "Mais"]);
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
    ["caregiver", "/nutrition/caregiver"],
    ["admin", "/nutrition/dashboard"],
  ])("destaca Mais em páginas da Nutrição para %s, sem Nutrição na barra", async (role, path) => {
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
    ["caregiver", "/nutrition/dashboard"],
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

// TASK-737: subitem "Registrar Hidratação / Refeição" logo abaixo de Nutrição.
describe("Registrar Hidratação / Refeição no menu Mais", () => {
  async function openMenu(roles: string[], path: string) {
    const pinia = createPinia();
    setActivePinia(pinia);
    setUser({ id: 1, name: "Ana", email: "a@t.com", facility_id: 1, status: "active", roles });
    const router = buildRouter();
    await router.push(path);
    const menu = useMobileMenu();
    menu.open();
    const wrapper = mount(MobileSecondaryMenu, { global: { plugins: [router, pinia] } });
    return { wrapper, router, menu };
  }

  it.each([[["admin"]], [["nurse"]], [["caregiver"]], [["nutritionist"]]])("aparece para %j e abre o registro", async (roles) => {
    const { wrapper, router, menu } = await openMenu(roles, "/dashboard");
    try {
      const tests = wrapper.findAll("[data-test^='more-item-']").map((b) => b.attributes("data-test"));
      expect(tests.indexOf("more-item-nutrition-intake")).toBe(tests.indexOf("more-item-nutrition") + 1);
      const item = wrapper.get("[data-test='more-item-nutrition-intake']");
      expect(item.text()).toContain("Registrar Hidratação / Refeição");
      await item.trigger("click");
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("nutrition-intake-register");
    } finally {
      menu.close();
      wrapper.unmount();
    }
  });

  it("não aparece para a cozinha", async () => {
    const { wrapper, menu } = await openMenu(["kitchen"], "/dashboard");
    try {
      expect(wrapper.find("[data-test='more-item-nutrition-intake']").exists()).toBe(false);
    } finally {
      menu.close();
      wrapper.unmount();
    }
  });

  it.each([[["caregiver"]], [["nutritionist"]]])("%j: no registro, só o subitem fica atual (Nutrição não)", async (roles) => {
    const { wrapper, menu } = await openMenu(roles, "/nutrition/caregiver");
    try {
      expect(wrapper.get("[data-test='more-item-nutrition-intake']").attributes("aria-current")).toBe("page");
      expect(wrapper.get("[data-test='more-item-nutrition']").attributes("aria-current")).toBeUndefined();
    } finally {
      menu.close();
      wrapper.unmount();
    }
  });

  it("nutritionist no registro: Nutrição da barra não fica atual, o Mais acende", async () => {
    const w = await mountNav(["nutritionist"], "/nutrition/caregiver");
    const nutrition = w.get("[data-test='bottom-nav-nutrition-dashboard']");
    expect(nutrition.attributes("aria-current")).toBeUndefined();
    expect(nutrition.classes()).not.toContain("text-primary");
    expect(w.get("[data-test='bottom-nav-more']").classes()).toContain("text-primary");
  });
});
