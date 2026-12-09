import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import LandingView from "../views/LandingView.vue";
import flagBR from "../assets/flag-br.svg";
import flagUS from "../assets/flag-us.svg";

async function mountLanding(options: { attachTo?: HTMLElement } = {}) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "landing", component: LandingView },
      { path: "/login", name: "login", component: { template: "<div />" } },
      { path: "/documentacao", name: "documentation", component: { template: "<div />" } },
      { path: "/termos", name: "terms", component: { template: "<div />" } },
      { path: "/privacidade", name: "privacy", component: { template: "<div />" } },
    ],
  });
  await router.push("/");
  await router.isReady();
  return mount(LandingView, { ...options, global: { plugins: [router] } });
}

describe("LandingView", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the Kalea Senior mark next to the name", async () => {
    const wrapper = await mountLanding();

    const brand = wrapper.find(".nav-brand");
    expect(brand.find("svg.nav-logo").exists()).toBe(true);
    expect(brand.text()).toBe("Kalea Senior");
  });

  it.each([undefined, "", "   "])("hides the GitHub links when the repository URL is %j", async (url) => {
    vi.stubEnv("VITE_REPOSITORY_URL", url);
    vi.stubEnv("VITE_SOURCE_CODE_URL", "");
    const wrapper = await mountLanding();

    expect(wrapper.findAll("a[target='_blank']")).toHaveLength(0);
    // The sign-in buttons stay available.
    expect(wrapper.find(".hero-actions .btn-primary").exists()).toBe(true);
    expect(wrapper.find(".nav-cta").exists()).toBe(true);
  });

  it("has a header, a main area and real navigation destinations", async () => {
    const wrapper = await mountLanding();
    expect(wrapper.find("header nav").exists()).toBe(true);
    expect(wrapper.find("main .hero").exists()).toBe(true);
    expect(wrapper.find("a[href='#']").exists()).toBe(false);
    for (const anchor of wrapper.findAll("a[href^='#']")) {
      expect(wrapper.find(anchor.attributes("href")!).exists()).toBe(true);
    }
  });

  it("links the Terms of Use and the Privacy Policy in the footer", async () => {
    const wrapper = await mountLanding();
    const links = wrapper.findAll("footer a");
    expect(links.find((link) => link.text() === "Termos de Uso")?.attributes("href")).toBe("/termos");
    expect(links.find((link) => link.text() === "Privacidade")?.attributes("href")).toBe("/privacidade");
  });

  it("sends both sign-in buttons to the login page", async () => {
    const wrapper = await mountLanding();
    const push = vi.spyOn(wrapper.vm.$router, "push");

    expect(wrapper.get(".nav-cta").text()).toContain("Entrar");
    expect(wrapper.get(".hero-actions .btn-primary").text()).toContain("Entrar no sistema");
    await wrapper.get(".nav-cta").trigger("click");
    await wrapper.get(".hero-actions .btn-primary").trigger("click");
    expect(push).toHaveBeenCalledTimes(2);
    expect(push).toHaveBeenCalledWith({ name: "login" });
  });

  it("leads with care continuity and shows four practical benefits", async () => {
    const wrapper = await mountLanding();
    expect(wrapper.get("h1").text()).toContain("Cuidado em dia, em todos os turnos.");
    expect(wrapper.get("#como-ajuda").text()).toContain("Com o Kalea Senior");
    expect(wrapper.findAll("#funcionalidades article")).toHaveLength(4);
    expect(wrapper.findAll("#como-ajuda article").map((side) => side.findAll("li").length)).toEqual([3, 3]);
    expect(wrapper.get("#funcionalidades").text()).toContain("alas da instituição");
    expect(wrapper.get("#funcionalidades").text()).not.toMatch(/tempo real|inteligência artificial/i);
  });

  it.each(["", "https://github.com/example/kindcaresenior/"])("uses the repository setting %j for community participation", async (url) => {
    vi.stubEnv("VITE_REPOSITORY_URL", url);
    const wrapper = await mountLanding();
    const about = wrapper.get("#sobre");
    expect(about.element.previousElementSibling?.id).toBe("funcionalidades");
    expect(about.element.nextElementSibling?.id).toBe(url ? "comunidade" : undefined);
    expect(wrapper.find("#comunidade").exists()).toBe(Boolean(url));
    expect(wrapper.find("a[href='#comunidade']").exists()).toBe(Boolean(url));
    if (url) {
      expect(wrapper.get("#comunidade a").attributes("href")).toBe(url + "issues");
    }
  });

  it("links to the About section with the approved Portuguese copy", async () => {
    const wrapper = await mountLanding();
    expect(wrapper.get("header a[href='#sobre']").text()).toBe("Sobre");
    expect(wrapper.get("#sobre h2").text()).toBe("Tecnologia que devolve tempo para o que importa.");
    expect(wrapper.findAll("#sobre p").map((paragraph) => paragraph.text())).toEqual([
      "Quando a rotina está organizada, sobra tempo para conversar, ouvir e estar junto.",
      "As famílias confiam o que têm de mais precioso. O Kalea Senior ajuda a equipe a honrar essa confiança todos os dias.",
    ]);
  });

  it("changes the language from the header menu", async () => {
    const wrapper = await mountLanding({ attachTo: document.body });
    const button = wrapper.get(".language-button");
    const menu = wrapper.get("#landing-language-menu");

    expect(button.text()).not.toMatch(/PT|Português/);
    expect(button.attributes("aria-label")).toBe("Idioma: Português (BR)");
    expect(button.get("img.language-flag").attributes("src")).toBe(flagBR);
    expect(button.attributes("aria-expanded")).toBe("false");
    expect(button.attributes("aria-controls")).toBe("landing-language-menu");
    expect(menu.isVisible()).toBe(false);

    await button.trigger("click");
    expect(button.attributes("aria-expanded")).toBe("true");
    expect(menu.isVisible()).toBe(true);
    const options = menu.findAll(".language-option");
    expect(options.map((option) => option.text())).toEqual(["", ""]);
    expect(options.map((option) => option.attributes("aria-label"))).toEqual(["Português (BR)", "English"]);
    expect(options.map((option) => option.find("img.language-flag").exists())).toEqual([true, true]);

    await wrapper.get("[data-test='landing-locale-en']").trigger("click");
    expect(wrapper.get("h1").text()).toContain("Care stays on track");
    expect(wrapper.get("header a[href='#sobre']").text()).toBe("About");
    expect(wrapper.get("#sobre h2").text()).toBe("Technology that gives time back to what matters.");
    expect(wrapper.get("#sobre").text()).toContain("Kalea Senior helps the team honor that trust every day.");
    expect(button.attributes("aria-label")).toBe("Language: English");
    expect(button.get("img.language-flag").attributes("src")).toBe(flagUS);
    expect(button.attributes("aria-expanded")).toBe("false");
    wrapper.unmount();
  });

  it("closes the language menu on Escape and on a click outside", async () => {
    const wrapper = await mountLanding({ attachTo: document.body });
    const button = wrapper.get(".language-button");

    await button.trigger("click");
    await wrapper.get(".language").trigger("keydown", { key: "Escape" });
    expect(button.attributes("aria-expanded")).toBe("false");

    await button.trigger("click");
    document.body.click();
    await wrapper.vm.$nextTick();
    expect(button.attributes("aria-expanded")).toBe("false");
    wrapper.unmount();
  });

  it("keeps the GitHub and suggestions links separate from the deployed source", async () => {
    const repository = "https://github.com/example/kalea";
    const source = `${repository}/tree/v1.0.0`;
    vi.stubEnv("VITE_REPOSITORY_URL", repository);
    vi.stubEnv("VITE_SOURCE_CODE_URL", source);
    const wrapper = await mountLanding();

    expect(wrapper.findAll(`a[href='${repository}'][target='_blank'][rel='noopener']`)).toHaveLength(3);
    expect(wrapper.get("#comunidade a").attributes("href")).toBe(`${repository}/issues`);
    const sourceLink = wrapper.get(`footer a[href='${source}']`);
    expect(sourceLink.text()).toBe("Código-fonte (AGPL-3.0)");
    expect(sourceLink.attributes("rel")).toBe("noopener");
  });
});
