import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import AppTopbar from "../AppTopbar.vue";

const stub = { template: "<div />" };

async function mountAt(path: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/dashboard", name: "dashboard", component: stub },
      { path: "/nutrition/dashboard", name: "nutrition-dashboard", component: stub },
      { path: "/reports/nutrition", name: "reports-nutrition", component: stub },
      { path: "/reports/stock/movements", name: "reports-stock-movements", component: stub },
      { path: "/configuracoes", name: "settings", component: stub },
      { path: "/unmapped", name: "unmapped", component: stub },
      { path: "/ajuda", name: "help", component: stub },
      {
        path: "/residentes",
        name: "resident-list",
        component: stub,
        meta: { topbarSearch: true },
      },
    ],
  });
  await router.push(path);
  await router.isReady();
  return mount(AppTopbar, { global: { plugins: [router] } });
}

describe("AppTopbar breadcrumb", () => {
  it.each([
    ["/dashboard", "dashboard", "Dashboard"],
    ["/nutrition/dashboard", "restaurant_menu", "Nutrição"],
    ["/reports/nutrition", "assessment", "Relatórios"],
    ["/reports/stock/movements", "assessment", "Relatórios"],
    ["/configuracoes", "settings", "Configurações"],
  ])("shows the section of %s", async (path, icon, label) => {
    const wrapper = await mountAt(path);
    const text = wrapper.find("[data-test='topbar-breadcrumb']").text();
    expect(text).toContain(label);
    expect(text).toContain(icon);
    expect(text).not.toContain("KindCareSenior");
  });

  it("falls back to the product name without a menu icon", async () => {
    const wrapper = await mountAt("/unmapped");
    const crumb = wrapper.find("[data-test='topbar-breadcrumb']");
    expect(crumb.text()).toBe("KindCareSenior");
    expect(crumb.find(".material-symbols-outlined").exists()).toBe(false);
  });

  it("shows the brand mark on mobile", async () => {
    const wrapper = await mountAt("/dashboard");
    const brand = wrapper.find("[data-test='topbar-brand']");
    expect(brand.find("svg").exists()).toBe(true);
    expect(brand.text()).toBe("KindCareSenior");
  });
});

describe("AppTopbar actions", () => {
  it("links the help button to the help page", async () => {
    const wrapper = await mountAt("/dashboard");
    expect(wrapper.find("[data-test='topbar-help']").attributes("href")).toBe("/ajuda");
  });

  it("has no notification or theme buttons", async () => {
    const wrapper = await mountAt("/dashboard");
    expect(wrapper.text()).not.toContain("notifications");
    expect(wrapper.text()).not.toContain("dark_mode");
  });

  it("shows the search button only on routes with a topbar search", async () => {
    expect((await mountAt("/residentes")).find("[data-test='topbar-search']").exists()).toBe(
      true,
    );
    expect((await mountAt("/dashboard")).find("[data-test='topbar-search']").exists()).toBe(
      false,
    );
  });
});
