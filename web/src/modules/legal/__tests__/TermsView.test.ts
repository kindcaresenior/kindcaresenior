import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import App from "@/App.vue";
import appRouter, { routes } from "@/router";
import { logout, setUser } from "@/shared/stores/auth";
import { createAppTestRouter } from "@/test/appRouter";
import { setTestLocale } from "@/test/i18n";
import * as legalApi from "../api";
import { AGPL_URL, TERMS_REVISION } from "../constants";
import TermsView from "../views/TermsView.vue";

enableAutoUnmount(afterEach);

function signIn(roles = ["caregiver"]) {
  setUser({ id: 1, name: "Ana", email: "ana@example.com", facility_id: 1, status: "active", roles });
}

async function mountTerms() {
  const router = createAppTestRouter();
  await router.push("/termos");
  const wrapper = mount(TermsView, { global: { plugins: [router] } });
  await flushPromises();
  return wrapper;
}

beforeEach(() => {
  setActivePinia(createPinia());
  logout();
  vi.spyOn(legalApi, "fetchPublishedTerms").mockResolvedValue({ revision: TERMS_REVISION, final: false });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("access to the Terms of Use", () => {
  it("opens for visitors and for signed-in users without a redirect", async () => {
    await appRouter.push("/termos");
    expect(appRouter.currentRoute.value.name).toBe("terms");

    signIn();
    await appRouter.push("/login");
    await appRouter.push("/termos");
    expect(appRouter.currentRoute.value.name).toBe("terms");
  });

  it("shows the page outside the app shell, even with a session", async () => {
    signIn();
    const router = createRouter({ history: createMemoryHistory(), routes });
    await router.push("/termos");
    const wrapper = mount(App, { global: { plugins: [router] } });
    await flushPromises();
    expect(wrapper.find("[data-test='terms']").exists()).toBe(true);
    expect(wrapper.find("[data-test='bottom-nav']").exists()).toBe(false);
  });

  it("offers the login or the way back to the system", async () => {
    const visitor = await mountTerms();
    expect(visitor.get("[data-test='legal-entry']").text()).toBe("Entrar");
    expect(visitor.get("[data-test='legal-entry']").attributes("href")).toBe("/login");

    signIn();
    const user = await mountTerms();
    expect(user.get("[data-test='legal-entry']").text()).toBe("Voltar ao sistema");
    expect(user.get("[data-test='legal-entry']").attributes("href")).toBe("/dashboard");
  });

  it("sends the logo to the page the visitor or the user really reaches", async () => {
    const visitor = (await mountTerms()).get("[data-test='legal-home']");
    expect(visitor.attributes("href")).toBe("/");
    expect(visitor.attributes("aria-label")).toBe("Kalea Senior, página inicial");

    signIn();
    const user = (await mountTerms()).get("[data-test='legal-home']");
    expect(user.attributes("href")).toBe("/dashboard");
    expect(user.attributes("aria-label")).toBe("Kalea Senior, painel");
  });

  it("opens at the top of the page", async () => {
    const scrollTo = vi.spyOn(window, "scrollTo").mockImplementation(() => {});
    await mountTerms();
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });
  });
});

describe("Terms of Use content", () => {
  it("marks the text as a draft and shows the revision date", async () => {
    const wrapper = await mountTerms();
    expect(wrapper.get("h1").text()).toBe("Termos de Uso");
    expect(wrapper.get("[data-test='terms-draft']").text()).toContain("Rascunho");
    expect(wrapper.get("[data-test='terms-revision']").text()).toBe("Revisão de 9 de dezembro de 2026");
  });

  it("removes the draft notice when the installed revision is final", async () => {
    vi.mocked(legalApi.fetchPublishedTerms).mockResolvedValue({ revision: TERMS_REVISION, final: true });
    const wrapper = await mountTerms();

    expect(wrapper.find("[data-test='terms-draft']").exists()).toBe(false);
    expect(wrapper.find("[data-test='terms-outdated']").exists()).toBe(false);
  });

  it("warns when the API has a newer revision and keeps the displayed text's date", async () => {
    vi.mocked(legalApi.fetchPublishedTerms).mockResolvedValue({ revision: "2030-01-01", final: true });
    const wrapper = await mountTerms();

    expect(wrapper.get("[data-test='terms-outdated']").text()).toContain("Há uma versão nova");
    expect(wrapper.get("[data-test='terms-revision']").text()).toBe("Revisão de 9 de dezembro de 2026");
  });

  it("shows the two parts, the final provisions and every section", async () => {
    const wrapper = await mountTerms();
    expect(wrapper.findAll("[data-test='terms-part'] > h2").map((heading) => heading.text())).toEqual([
      "Parte I — Para a instituição que opera o sistema",
      "Parte II — Para quem usa o sistema",
      "Disposições finais",
    ]);
    expect(wrapper.findAll("[data-test='terms-section']")).toHaveLength(11);
    expect(wrapper.findAll("[data-test='terms-roles'] tbody tr")).toHaveLength(8);
  });

  it("links the official text of the license in a new tab", async () => {
    const link = (await mountTerms()).get("[data-link='agpl']");
    expect(link.attributes("href")).toBe(AGPL_URL);
    expect(link.attributes("target")).toBe("_blank");
    expect(link.attributes("rel")).toBe("noopener noreferrer");
  });

  it("links the Privacy Policy from clause 4.4 in the same tab", async () => {
    const link = (await mountTerms()).get("[data-link='privacy']");
    expect(link.text()).toBe("Política de Privacidade");
    expect(link.attributes("href")).toBe("/privacidade");
    expect(link.attributes("target")).toBeUndefined();
  });

  it.each([
    ["https://github.com/example/kalea", "https://github.com/example/kalea/tree/v1.0.0", "https://github.com/example/kalea/tree/v1.0.0"],
    ["https://github.com/example/kalea", "", "https://github.com/example/kalea"],
    ["", "", undefined],
  ])("links the source code with repository %j and source %j", async (repository, source, expected) => {
    vi.stubEnv("VITE_REPOSITORY_URL", repository);
    vi.stubEnv("VITE_SOURCE_CODE_URL", source);
    const link = (await mountTerms()).find("[data-test='legal-source-code']");
    expect(link.exists() ? link.attributes("href") : undefined).toBe(expected);
  });

  it.each(["pt-BR", "en"] as const)("shows the product name and no message key in %s", async (locale) => {
    setTestLocale(locale);
    const text = (await mountTerms()).text();
    expect(text).toContain("Kalea Senior");
    // Keys of this page; "legal." alone is a Portuguese word in the text.
    expect(text).not.toMatch(/legal\.(?:terms|draft|revision|homePage|language|signIn|backToApp)|common\.[a-z]|@:/);
  });

  it("switches the language of the page", async () => {
    const wrapper = await mountTerms();
    await wrapper.get("[data-test='legal-language']").setValue("en");
    expect(wrapper.get("h1").text()).toBe("Terms of Use");
    expect(wrapper.get("[data-test='terms-revision']").text()).toBe("Revision of December 9, 2026");
    expect(wrapper.text()).toContain("the Portuguese version prevails");
  });
});
