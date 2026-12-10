import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import { createRouter, createMemoryHistory, createWebHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import LoginView from "../views/LoginView.vue";

vi.mock("@/modules/auth/api", () => ({
  login: vi.fn(),
  logout: vi.fn(),
  fetchMe: vi.fn(),
}));

describe("LoginView", () => {
  it("shows the Kalea Senior mark", async () => {
    setActivePinia(createPinia());
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path: "/login", name: "login", component: LoginView },
        { path: "/esqueci-senha", name: "forgot-password", component: { template: "<div />" } },
      ],
    });
    await router.push("/login");
    await router.isReady();
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    expect(wrapper.find("[data-test='login-brand']").element.tagName.toLowerCase()).toBe("svg");
    expect(wrapper.get("a").attributes("href")).toBe("/esqueci-senha");
    expect(wrapper.find("h1").text()).toBe("Kalea Senior");
  });

  it("shows the reset confirmation once on arrival at login", async () => {
    setActivePinia(createPinia());
    const history = createWebHistory();
    const router = createRouter({
      history,
      routes: [
        { path: "/login", name: "login", component: LoginView },
        { path: "/esqueci-senha", name: "forgot-password", component: { template: "<div />" } },
      ],
    });
    await router.replace({ name: "login", state: { passwordReset: true } });
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    expect(wrapper.get("[role=status]").text()).toBe("Senha redefinida. Entre com sua nova senha.");
    expect(history.state.passwordReset).toBe(false);
    wrapper.unmount();
    history.destroy();
    window.history.replaceState(null, "", "/");
  });

  it("shows the password created by an invitation once on arrival at login", async () => {
    setActivePinia(createPinia());
    const history = createWebHistory();
    const router = createRouter({
      history,
      routes: [
        { path: "/login", name: "login", component: LoginView },
        { path: "/esqueci-senha", name: "forgot-password", component: { template: "<div />" } },
      ],
    });
    await router.replace({ name: "login", state: { passwordCreated: true } });
    const wrapper = mount(LoginView, { global: { plugins: [router] } });

    expect(wrapper.get("[role=status]").text()).toBe("Senha criada. Entre com o seu e-mail e a nova senha.");
    expect(history.state.passwordCreated).toBe(false);
    wrapper.unmount();
    history.destroy();
    window.history.replaceState(null, "", "/");
  });
});
