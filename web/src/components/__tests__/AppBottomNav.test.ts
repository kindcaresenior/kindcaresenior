// TASK-719: bottom navigation filtered by role, with the grid sized to the visible items.
import { beforeEach, describe, expect, it } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import AppBottomNav from "../AppBottomNav.vue";
import MobileSecondaryMenu from "../MobileSecondaryMenu.vue";
import { logout, setUser } from "@/shared/stores/auth";
import { useMobileMenu } from "@/shared/composables/useMobileMenu";

const page = { template: "<div />" };
const buildRouter = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/dashboard", name: "dashboard", component: page },
      { path: "/residentes", name: "resident-list", component: page },
      { path: "/residentes/:id", name: "resident-detail", component: page },
      { path: "/evolucoes", name: "daily-evolution", component: page },
      { path: "/medicamentos", name: "medications-hub", component: page },
      { path: "/medicamentos/agenda", name: "medications-schedule", component: page },
      { path: "/nutrition", name: "nutrition", component: page },
      { path: "/nutrition/kitchen", name: "nutrition-kitchen-map", component: page },
      { path: "/nutrition/caregiver", name: "nutrition-intake-register", component: page },
    ],
  });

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

  it("familiar: four columns and no Evoluções", async () => {
    const w = await mountNav(["familiar"]);
    expect(grid(w).classes()).toContain("grid-cols-4");
    expect(grid(w).classes()).not.toContain("grid-cols-5");
    expect(item(w).exists()).toBe(false);
    expect(w.findAll("[data-test='bottom-nav'] button")).toHaveLength(4);
  });

  it.each([["caregiver"], ["nurse"], ["admin"]])("%s: shows Evoluções after Residentes on a five column grid", async (role) => {
    const w = await mountNav([role]);
    expect(grid(w).classes()).toContain("grid-cols-5");
    expect(item(w).exists()).toBe(true);
    const labels = w
      .findAll("[data-test='bottom-nav'] button")
      .map((b) => b.findAll("span").at(-1)!.text());
    expect(labels).toEqual(["Início", "Residentes", "Evoluções", "Medicamentos", "Mais"]);
  });

  it("the existing items stay visible to everyone", async () => {
    const w = await mountNav(["kitchen"]);
    for (const name of ["dashboard", "resident-list", "medications-hub"]) {
      expect(w.find(`[data-test='bottom-nav-${name}']`).exists()).toBe(true);
    }
  });

  it("Escalas left the bar and Mais is active on the schedule route", async () => {
    const w = await mountNav(["nurse"], "/medicamentos/agenda");
    expect(w.find("[data-test='bottom-nav-medications-schedule']").exists()).toBe(false);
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
