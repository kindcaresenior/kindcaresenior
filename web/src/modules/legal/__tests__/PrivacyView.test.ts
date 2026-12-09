import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import App from "@/App.vue";
import appRouter, { routes } from "@/router";
import { logout, setUser } from "@/shared/stores/auth";
import { createAppTestRouter } from "@/test/appRouter";
import { setTestLocale } from "@/test/i18n";
import { LEGAL_LINKS } from "../constants";
import { en, ptBR } from "../messages";
import PrivacyView from "../views/PrivacyView.vue";

enableAutoUnmount(afterEach);

function signIn(roles = ["caregiver"]) {
  setUser({ id: 1, name: "Ana", email: "ana@example.com", facility_id: 1, status: "active", roles });
}

async function mountPrivacy() {
  const router = createAppTestRouter();
  await router.push("/privacidade");
  const wrapper = mount(PrivacyView, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

function stubInstallation(values: { controller?: string; contact?: string; dpoName?: string; dpoEmail?: string }) {
  vi.stubEnv("VITE_PRIVACY_CONTROLLER_NAME", values.controller ?? "");
  vi.stubEnv("VITE_PRIVACY_CONTACT_EMAIL", values.contact ?? "");
  vi.stubEnv("VITE_PRIVACY_DPO_NAME", values.dpoName ?? "");
  vi.stubEnv("VITE_PRIVACY_DPO_EMAIL", values.dpoEmail ?? "");
}

// Every `linkTo` of a catalog, at any depth.
function linkTargets(source: unknown): string[] {
  if (!source || typeof source !== "object") return [];
  return Object.entries(source).flatMap(([key, value]) =>
    key === "linkTo" && typeof value === "string" ? [value] : linkTargets(value));
}

beforeEach(() => {
  setActivePinia(createPinia());
  logout();
  stubInstallation({});
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("access to the Privacy Policy", () => {
  it("opens for visitors and for signed-in users without a redirect", async () => {
    await appRouter.push("/privacidade");
    expect(appRouter.currentRoute.value.name).toBe("privacy");

    signIn();
    await appRouter.push("/login");
    await appRouter.push("/privacidade");
    expect(appRouter.currentRoute.value.name).toBe("privacy");
  });

  it("shows the page outside the app shell, even with a session", async () => {
    signIn();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push("/privacidade");
    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.find("[data-test='privacy']").exists()).toBe(true);
    expect(wrapper.find("[data-test='bottom-nav']").exists()).toBe(false);
  });

  it("opens at the top of the page", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    await mountPrivacy();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
  });
});

describe("Privacy Policy content", () => {
  it("marks the text as a draft and shows the revision date", async () => {
    const wrapper = await mountPrivacy();
    expect(wrapper.get("h1").text()).toBe("Política de Privacidade");
    expect(wrapper.get("[data-test='privacy-draft']").text()).toContain("Rascunho");
    expect(wrapper.get("[data-test='privacy-revision']").text()).toBe("Revisão de 9 de dezembro de 2026");
  });

  it("shows every section and the table of data", async () => {
    const wrapper = await mountPrivacy();
    expect(wrapper.findAll("[data-test='privacy-section']")).toHaveLength(11);
    expect(wrapper.findAll("[data-test='privacy-data'] tbody tr")).toHaveLength(5);
  });

  it("links back to the Terms of Use in the same tab", async () => {
    const link = (await mountPrivacy()).get("[data-link='terms']");
    expect(link.attributes("href")).toBe("/termos");
    expect(link.attributes("target")).toBeUndefined();
  });

  it("opens outside sources in a new tab", async () => {
    const wrapper = await mountPrivacy();
    for (const id of ["lgpd", "anpdTransfer", "anpdIncident", "googlePrivacy", "anpdPetition"] as const) {
      const link = wrapper.get(`[data-link='${id}']`);
      expect(link.attributes("href"), id).toBe(LEGAL_LINKS[id]);
      expect(link.attributes("target"), id).toBe("_blank");
      expect(link.attributes("rel"), id).toBe("noopener noreferrer");
    }
  });

  it.each([["pt-BR", ptBR], ["en", en]])("names only known link destinations (%s)", (_locale, catalog) => {
    const targets = linkTargets(catalog);
    expect(targets.length).toBeGreaterThan(0);
    for (const target of targets) expect(Object.keys(LEGAL_LINKS), target).toContain(target);
  });

  it.each(["pt-BR", "en"] as const)("shows the product name and no message key in %s", async (locale) => {
    setTestLocale(locale);
    const text = (await mountPrivacy()).text();
    expect(text).toContain("Kalea Senior");
    expect(text).not.toMatch(/legal\.(?:privacy|draft|revision|homePage|language|signIn|backToApp)|common\.[a-z]|@:/);
  });

  it("switches the language of the page", async () => {
    const wrapper = await mountPrivacy();
    await wrapper.get("[data-test='legal-language']").setValue("en");
    expect(wrapper.get("h1").text()).toBe("Privacy Policy");
    expect(wrapper.get("[data-test='privacy-revision']").text()).toBe("Revision of December 9, 2026");
    expect(wrapper.text()).toContain("the Portuguese version prevails");
  });
});

describe("identification of the installation (item 1.3)", () => {
  it("shows only the generic notice when nothing is configured", async () => {
    stubInstallation({ controller: "  ", contact: "" });
    const wrapper = await mountPrivacy();
    expect(wrapper.find("[data-test='privacy-installation']").exists()).toBe(false);
    expect(wrapper.get("[data-test='privacy-installation-empty']").text())
      .toBe("A instituição ainda não indicou nesta página sua identificação e seus canais de contato.");
  });

  it("shows the facility, the contact and the data protection officer", async () => {
    stubInstallation({
      controller: " Residencial Exemplo ",
      contact: "privacidade@example.com",
      dpoName: "Maria Exemplo",
      dpoEmail: "encarregado@example.com",
    });
    const wrapper = await mountPrivacy();
    expect(wrapper.find("[data-test='privacy-installation-empty']").exists()).toBe(false);
    expect(wrapper.get("[data-test='privacy-controller']").text()).toBe("Instituição controladora: Residencial Exemplo");
    const contact = wrapper.get("[data-test='privacy-contact']");
    expect(contact.text()).toBe("Contato para assuntos de privacidade: privacidade@example.com");
    expect(contact.get("a").attributes("href")).toBe("mailto:privacidade@example.com");
    const dpo = wrapper.get("[data-test='privacy-dpo']");
    expect(dpo.text()).toBe("Encarregado pelo tratamento de dados pessoais: Maria Exemplo, encarregado@example.com");
    expect(dpo.get("a").attributes("href")).toBe("mailto:encarregado@example.com");
    // A long address wraps instead of widening a narrow screen.
    expect(contact.get("a").classes()).toContain("break-all");
    expect(dpo.get("a").classes()).toContain("break-all");
  });

  it("hides the lines without a value", async () => {
    stubInstallation({ contact: "privacidade@example.com" });
    const wrapper = await mountPrivacy();
    expect(wrapper.find("[data-test='privacy-contact']").exists()).toBe(true);
    expect(wrapper.find("[data-test='privacy-controller']").exists()).toBe(false);
    expect(wrapper.find("[data-test='privacy-dpo']").exists()).toBe(false);
  });

  it.each([
    [{ dpoName: "Maria Exemplo" }, "Encarregado pelo tratamento de dados pessoais: Maria Exemplo"],
    [{ dpoEmail: "encarregado@example.com" }, "Encarregado pelo tratamento de dados pessoais: encarregado@example.com"],
  ])("shows the data protection officer with one value, without a stray comma (%j)", async (values, expected) => {
    stubInstallation(values);
    const wrapper = await mountPrivacy();
    expect(wrapper.get("[data-test='privacy-dpo']").text()).toBe(expected);
  });

  it("keeps a configured value as plain text", async () => {
    stubInstallation({ controller: "<b>Casa</b> {name} @:common.brand" });
    const wrapper = await mountPrivacy();
    const line = wrapper.get("[data-test='privacy-controller']");
    expect(line.text()).toBe("Instituição controladora: <b>Casa</b> {name} @:common.brand");
    expect(line.find("b").exists()).toBe(false);
  });
});
