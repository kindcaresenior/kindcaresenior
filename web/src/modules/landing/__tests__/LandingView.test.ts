import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import LandingView from "../views/LandingView.vue";

async function mountLanding() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "landing", component: LandingView },
      { path: "/login", name: "login", component: { template: "<div />" } },
    ],
  });
  await router.push("/");
  await router.isReady();
  return mount(LandingView, { global: { plugins: [router] } });
}

// The four GitHub links: top nav, mobile menu, hero and footer.
async function repositoryLinks() {
  const wrapper = await mountLanding();
  await wrapper.get(".nav-toggle").trigger("click");
  return wrapper.findAll(".nav-link, .mobile-link, .hero-actions .btn-outline, .cta-btn, .footer-link")
    .filter((link) => link.attributes("target") === "_blank");
}

describe("LandingView", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("shows the KindCareSenior mark next to the name", async () => {
    const wrapper = await mountLanding();

    const brand = wrapper.find(".nav-brand");
    expect(brand.find("svg.nav-logo").exists()).toBe(true);
    expect(brand.text()).toBe("KindCareSenior");
  });

  it.each([undefined, "", "   "])("hides the GitHub links when the repository URL is %j", async (url) => {
    vi.stubEnv("VITE_REPOSITORY_URL", url);
    const wrapper = await mountLanding();
    await wrapper.get(".nav-toggle").trigger("click");

    expect(wrapper.findAll("a[target='_blank']")).toHaveLength(0);
    // The login buttons stay available.
    expect(wrapper.find(".hero-actions .btn-primary").exists()).toBe(true);
    expect(wrapper.find(".mobile-cta").exists()).toBe(true);
  });

  it("exposes the mobile menu state and real navigation destinations", async () => {
    const wrapper = await mountLanding();
    const toggle = wrapper.get(".nav-toggle");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(wrapper.find(`#${toggle.attributes("aria-controls")}`).exists()).toBe(true);
    expect(wrapper.find("header nav").exists()).toBe(true);
    expect(wrapper.find("main .hero").exists()).toBe(true);
    expect(wrapper.find("a[href='#']").exists()).toBe(false);
    expect(wrapper.get(".hero-actions button.btn-primary").text()).toBe("Acessar Portal");
  });

  it("leads with care continuity and shows four practical benefits", async () => {
    const wrapper = await mountLanding();
    expect(wrapper.get("h1").text()).toContain("Cuidado em dia, em todos os turnos.");
    expect(wrapper.get("#sobre").text()).toContain("Com o KindCareSenior");
    expect(wrapper.findAll("#funcionalidades article")).toHaveLength(4);
    expect(wrapper.findAll("#sobre article").map((side) => side.findAll("li").length)).toEqual([3, 3]);
    expect(wrapper.get("#funcionalidades").text()).toContain("alas de cada unidade");
    expect(wrapper.get("#funcionalidades").text()).not.toMatch(/tempo real|inteligência artificial/i);
  });

  it.each(["", "https://github.com/example/kindcaresenior/"])("uses the repository setting %j for community participation", async (url) => {
    vi.stubEnv("VITE_REPOSITORY_URL", url);
    const wrapper = await mountLanding();
    expect(wrapper.find("#comunidade").exists()).toBe(Boolean(url));
    expect(wrapper.find("a[href='#comunidade']").exists()).toBe(Boolean(url));
    if (url) {
      expect(wrapper.get("#comunidade a").attributes("href")).toBe(url + "issues");
    }
  });

  it("changes the public landing language", async () => {
    const wrapper = await mountLanding();
    await wrapper.get(".landing-language").setValue("en");
    expect(wrapper.get("h1").text()).toContain("Care stays on track");
  });

  it("points the four GitHub links at the repository URL", async () => {
    vi.stubEnv("VITE_REPOSITORY_URL", "https://github.com/example/kindcaresenior");
    const links = await repositoryLinks();

    expect(links).toHaveLength(4);
    for (const link of links) {
      expect(link.attributes("href")).toBe("https://github.com/example/kindcaresenior");
      expect(link.attributes("rel")).toBe("noopener");
    }
  });
});
