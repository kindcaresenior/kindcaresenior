import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { setUser } from "@/shared/stores/auth";
import { createAppTestRouter } from "@/test/appRouter";
import { setTestLocale } from "@/test/i18n";
import QuickAccessMenu from "../components/QuickAccessMenu.vue";

enableAutoUnmount(afterEach);

function signIn(roles: string[]) {
  setUser({ id: 1, name: "Ana", email: "ana@example.com", facility_id: 1, status: "active", roles });
}

async function mountMenu(roles = ["caregiver"]) {
  signIn(roles);
  const router = createAppTestRouter();
  await router.push("/dashboard");
  const outside = document.createElement("button");
  outside.dataset.test = "outside";
  document.body.append(outside);
  const wrapper = mount(QuickAccessMenu, { attachTo: document.body, global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router, outside };
}

const items = (wrapper: Awaited<ReturnType<typeof mountMenu>>["wrapper"]) =>
  wrapper.findAll("[role='menuitem']");

const isOpen = (wrapper: Awaited<ReturnType<typeof mountMenu>>["wrapper"]) =>
  wrapper.get("[data-test='quick-access-button']").attributes("aria-expanded") === "true";

beforeEach(() => {
  setActivePinia(createPinia());
});

afterEach(() => {
  document.body.innerHTML = "";
});

describe("quick access items by role", () => {
  it.each([[["caregiver"]], [["nurse"]], [["head_nurse", "nurse"]], [["admin"]]])(
    "%j sees the four shortcuts in order",
    async (roles) => {
      const { wrapper } = await mountMenu(roles);
      expect(items(wrapper).map((item) => item.text())).toEqual([
        "assignmentEvoluções",
        "medicationAgenda de Medicamentos",
        "restaurantRefeição",
        "water_dropHidratação",
      ]);
    },
  );

  it("nutritionist sees only meal and hydration", async () => {
    const { wrapper } = await mountMenu(["nutritionist"]);
    expect(items(wrapper).map((item) => item.attributes("data-test"))).toEqual([
      "quick-access-meal",
      "quick-access-hydration",
    ]);
  });

  it.each([[["kitchen"]], [["doctor"]], [["familiar"]]])("%j sees no menu", async (roles) => {
    const { wrapper } = await mountMenu(roles);
    expect(wrapper.find("[data-test='quick-access']").exists()).toBe(false);
  });

  it("points each item at its screen, meal and hydration with their filter", async () => {
    const { wrapper } = await mountMenu();
    expect(items(wrapper).map((item) => item.attributes("href"))).toEqual([
      "/evolucoes",
      "/medicamentos/agenda",
      "/nutrition/caregiver?registro=meal",
      "/nutrition/caregiver?registro=hydration",
    ]);
  });
});

describe("quick access button and menu", () => {
  it("names the button and shows the text only from md up", async () => {
    const { wrapper } = await mountMenu();
    const button = wrapper.get("[data-test='quick-access-button']");
    expect(button.attributes("aria-label")).toBe("Acesso rápido");
    expect(button.attributes("aria-haspopup")).toBe("menu");
    expect(button.attributes("aria-controls")).toBe(wrapper.get("[role='menu']").attributes("id"));
    expect(button.get("span.hidden").classes()).toContain("md:inline");
  });

  it("opens with focus on the first item and closes with a second click", async () => {
    const { wrapper } = await mountMenu();
    const button = wrapper.get("[data-test='quick-access-button']");
    expect(isOpen(wrapper)).toBe(false);

    await button.trigger("click");
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);
    expect(document.activeElement).toBe(items(wrapper)[0].element);

    await button.trigger("click");
    expect(isOpen(wrapper)).toBe(false);
  });

  it("opens on the last item with ArrowUp and the first with ArrowDown", async () => {
    const { wrapper } = await mountMenu();
    const button = wrapper.get("[data-test='quick-access-button']");

    await button.trigger("keydown", { key: "ArrowUp" });
    await flushPromises();
    expect(document.activeElement).toBe(items(wrapper)[3].element);

    await wrapper.get("[role='menu']").trigger("keydown", { key: "Escape" });
    await button.trigger("keydown", { key: "ArrowDown" });
    await flushPromises();
    expect(document.activeElement).toBe(items(wrapper)[0].element);
  });

  it("moves with the arrows in a loop, and with Home and End", async () => {
    const { wrapper } = await mountMenu();
    await wrapper.get("[data-test='quick-access-button']").trigger("click");
    await flushPromises();
    const menu = wrapper.get("[role='menu']");
    const all = items(wrapper).map((item) => item.element);

    await menu.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(all[1]);
    await menu.trigger("keydown", { key: "End" });
    expect(document.activeElement).toBe(all[3]);
    await menu.trigger("keydown", { key: "ArrowDown" });
    expect(document.activeElement).toBe(all[0]);
    await menu.trigger("keydown", { key: "ArrowUp" });
    expect(document.activeElement).toBe(all[3]);
    await menu.trigger("keydown", { key: "Home" });
    expect(document.activeElement).toBe(all[0]);
  });

  it("closes with Escape and gives the focus back to the button", async () => {
    const { wrapper } = await mountMenu();
    const button = wrapper.get("[data-test='quick-access-button']");
    await button.trigger("click");
    await flushPromises();

    await wrapper.get("[role='menu']").trigger("keydown", { key: "Escape" });
    expect(isOpen(wrapper)).toBe(false);
    expect(document.activeElement).toBe(button.element);
  });

  it("closes with Shift+Tab on the button, and when Tab moves the focus out", async () => {
    const { wrapper, outside } = await mountMenu();
    const button = wrapper.get("[data-test='quick-access-button']");
    await button.trigger("click");
    await flushPromises();

    await wrapper.get("[role='menu']").trigger("keydown", { key: "Tab", shiftKey: true });
    expect(isOpen(wrapper)).toBe(false);
    expect(document.activeElement).toBe(button.element);

    await button.trigger("click");
    await flushPromises();
    // Tab is left to the browser: the focus goes to the next stop on the page.
    await wrapper.get("[role='menu']").trigger("keydown", { key: "Tab" });
    expect(isOpen(wrapper)).toBe(true);
    outside.focus();
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("closes on a click outside, but not on a click inside", async () => {
    const { wrapper, outside } = await mountMenu();
    await wrapper.get("[data-test='quick-access-button']").trigger("click");
    await flushPromises();

    wrapper.get("[role='menu']").element.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(true);

    outside.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    await flushPromises();
    expect(isOpen(wrapper)).toBe(false);
  });

  it("opens the chosen screen and closes the menu", async () => {
    const { wrapper, router } = await mountMenu();
    await wrapper.get("[data-test='quick-access-button']").trigger("click");
    await flushPromises();

    await wrapper.get("[data-test='quick-access-hydration']").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("nutrition-intake-register");
    expect(router.currentRoute.value.query).toEqual({ registro: "hydration" });
    expect(isOpen(wrapper)).toBe(false);
  });

  it("shows the labels in English", async () => {
    setTestLocale("en");
    const { wrapper } = await mountMenu();
    expect(wrapper.get("[data-test='quick-access-button']").attributes("aria-label")).toBe("Quick access");
    expect(items(wrapper).map((item) => item.text())).toEqual([
      "assignmentEvolutions",
      "medicationMedication schedule",
      "restaurantMeal",
      "water_dropHydration",
    ]);
  });
});
