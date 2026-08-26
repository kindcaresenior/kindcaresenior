import { describe, expect, it, beforeEach, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import App from "@/App.vue";
import { logout } from "@/shared/stores/auth";

vi.mock("@/modules/facilities/views/FacilityListView.vue", () => ({
  default: { template: "<div>facilities</div>" },
}));

import router from "@/router";

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: router.getRoutes(),
  });
}

describe("App + router-view", () => {
  beforeEach(() => {
    logout();
  });

  it("renderiza a LandingView ao acessar / (sem navbar do app)", async () => {
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r] },
    });
    await r.push("/");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.text()).toContain("Cuidado humano");
    expect(wrapper.find(".main-nav").exists()).toBe(false);
  });

  it("renderiza a navbar do app em rotas autenticadas (ex.: /dashboard)", async () => {
    const r = buildRouter();
    const wrapper = mount(App, {
      global: { plugins: [r] },
    });
    await r.push("/dashboard");
    await r.isReady();
    await wrapper.vm.$nextTick();

    expect(wrapper.find(".main-nav").exists()).toBe(true);
  });
});
