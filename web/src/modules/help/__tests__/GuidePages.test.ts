import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import App from "@/App.vue";
import appRouter, { routes } from "@/router";
import { logout, setUser } from "@/shared/stores/auth";
import { createAppTestRouter } from "@/test/appRouter";
import { setTestLocale } from "@/test/i18n";
import { GUIDE_AREAS } from "../guide";
import DocumentationView from "../views/DocumentationView.vue";
import HelpView from "../views/HelpView.vue";

enableAutoUnmount(afterEach);

const scrollIntoView = vi.fn();
const pages = { "/documentacao": DocumentationView, "/ajuda": HelpView };

function signIn(roles = ["caregiver"]) {
  setUser({ id: 1, name: "Ana", email: "ana@example.com", facility_id: 1, status: "active", roles });
}

async function mountPage(path: keyof typeof pages, hash = "") {
  const router = createAppTestRouter();
  await router.push(path + hash);
  const wrapper = mount(pages[path], { attachTo: document.body, global: { plugins: [router] } });
  await flushPromises();
  return { router, wrapper };
}

beforeEach(() => {
  setActivePinia(createPinia());
  logout();
  scrollIntoView.mockReset();
  Element.prototype.scrollIntoView = scrollIntoView;
});

describe("access to the guide", () => {
  it("opens the public page with and without a session", async () => {
    await appRouter.push("/documentacao");
    expect(appRouter.currentRoute.value.name).toBe("documentation");

    signIn();
    await appRouter.push("/login");
    await appRouter.push("/documentacao#emergencia");
    expect(appRouter.currentRoute.value.name).toBe("documentation");
  });

  it("asks for login on the page inside the app", async () => {
    await appRouter.push("/documentacao");
    await appRouter.push("/ajuda");
    expect(appRouter.currentRoute.value.name).toBe("login");
  });

  it("shows the public page outside the app shell, even with a session", async () => {
    signIn();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push("/documentacao");
    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.find("[data-test='guide-index']").exists()).toBe(true);
    expect(wrapper.find("[data-test='bottom-nav']").exists()).toBe(false);
  });

  it("offers the login or the way back to the system", async () => {
    const visitor = await mountPage("/documentacao");
    expect(visitor.wrapper.get("[data-test='documentation-entry']").text()).toBe("Entrar");
    expect(visitor.wrapper.get("[data-test='documentation-entry']").attributes("href")).toBe("/login");

    signIn();
    const user = await mountPage("/documentacao");
    expect(user.wrapper.get("[data-test='documentation-entry']").text()).toBe("Voltar ao sistema");
    expect(user.wrapper.get("[data-test='documentation-entry']").attributes("href")).toBe("/dashboard");
  });

  it("switches the language of the public page", async () => {
    const { wrapper } = await mountPage("/documentacao");
    await wrapper.get("[data-test='documentation-language']").setValue("en");
    expect(wrapper.get("h1").text()).toBe("Documentation");
    expect(wrapper.text()).toContain("Build the on-call list");
  });
});

describe.each(Object.keys(pages) as (keyof typeof pages)[])("guide in %s", (path) => {
  it("shows every area and links the index to its anchor", async () => {
    const { wrapper } = await mountPage(path);
    expect(wrapper.findAll("[data-test='guide-area']")).toHaveLength(GUIDE_AREAS.length);
    expect(wrapper.findAll("[data-test='guide-topic']")).toHaveLength(GUIDE_AREAS.flatMap((area) => area.topics).length);

    const anchors = wrapper.findAll("[data-test='guide-index'] a").map((link) => link.attributes("href"));
    expect(anchors).toEqual(GUIDE_AREAS.map((area) => `${path}#${area.id}`));
    for (const area of GUIDE_AREAS) expect(wrapper.find(`#${area.id}`).exists()).toBe(true);
  });

  it.each(["pt-BR", "en"] as const)("shows no message key and no repository link in %s", async (locale) => {
    setTestLocale(locale);
    const { wrapper } = await mountPage(path);
    expect(wrapper.text()).not.toMatch(/help\.|common\.roles/);
    expect(wrapper.text()).not.toContain("Em desenvolvimento");
    expect(wrapper.html()).not.toMatch(/github|gitlab/i);
  });

  it("reaches the area in the address", async () => {
    const { wrapper } = await mountPage(path, "#emergencia");
    expect(scrollIntoView.mock.contexts).toEqual([wrapper.get("#emergencia").element]);
    expect(document.activeElement).toBe(wrapper.get("#emergencia").element);
  });

  it("goes to the area from the index, also when it is already in the address", async () => {
    const { router, wrapper } = await mountPage(path);
    const link = wrapper.get("[data-test='guide-index'] a");
    await link.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.hash).toBe(`#${GUIDE_AREAS[0].id}`);

    scrollIntoView.mockReset();
    await link.trigger("click");
    expect(scrollIntoView).toHaveBeenCalled();
  });

  it("ignores an unknown anchor", async () => {
    await mountPage(path, "#nada");
    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});

describe("who can use each topic", () => {
  it.each(Object.keys(pages) as (keyof typeof pages)[])("accepts a screen whose address has parameters in %s", async (path) => {
    const area = GUIDE_AREAS[0];
    const { topics } = area;
    area.topics = [{ ...topics[0], route: "resident-detail" }];
    try {
      const { wrapper } = await mountPage(path);
      expect(wrapper.get("[data-test='guide-roles']").text()).toMatch(/^Quem acessa: .*Cuidador/);
    } finally {
      area.topics = topics;
    }
  });

  it("shows the roles of the route, or the narrower list of the topic", async () => {
    const { wrapper } = await mountPage("/ajuda");
    const emergency = GUIDE_AREAS.findIndex((area) => area.key === "emergency");
    const rolesOf = (key: string) =>
      wrapper.findAll("[data-test='guide-area']")[emergency]
        .findAll("[data-test='guide-roles']")[GUIDE_AREAS[emergency].topics.findIndex((topic) => topic.key === key)]
        .text();

    expect(rolesOf("sos")).toBe("Quem acessa: Administrador, Enfermeira chefe, Enfermeiro, Cuidador, Médico");
    expect(rolesOf("manageContacts")).toBe("Quem acessa: Administrador, Enfermeira chefe");
    expect(rolesOf("buildOnCall")).toBe("Quem acessa: Administrador, Enfermeira chefe");
  });
});
