import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import LandingView from "../views/LandingView.vue";

describe("LandingView", () => {
  it("shows the KindCareSenior mark next to the name", async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/", name: "landing", component: LandingView },
        { path: "/login", name: "login", component: { template: "<div />" } },
      ],
    });
    await router.push("/");
    await router.isReady();
    const wrapper = mount(LandingView, { global: { plugins: [router] } });

    const brand = wrapper.find(".nav-brand");
    expect(brand.find("svg.nav-logo").exists()).toBe(true);
    expect(brand.text()).toBe("KindCareSenior");
  });
});
