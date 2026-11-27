import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import LoginView from "../views/LoginView.vue";

vi.mock("@/modules/auth/api", () => ({
  login: vi.fn(),
  logout: vi.fn(),
  fetchMe: vi.fn(),
}));

describe("LoginView", () => {
  it("shows the KindCareSenior mark", async () => {
    setActivePinia(createPinia());
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: "/login", name: "login", component: LoginView }],
    });
    await router.push("/login");
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    expect(wrapper.find("[data-test='login-brand']").element.tagName.toLowerCase()).toBe("svg");
    expect(wrapper.find("h1").text()).toBe("KindCareSenior");
  });
});
