import { flushPromises, mount } from "@vue/test-utils";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { createAppTestRouter } from "@/test/appRouter";
import { useAuthStore } from "@/shared/stores/auth";
import AcceptInvitationView from "../views/AcceptInvitationView.vue";

const { acceptInvitation, logout } = vi.hoisted(() => ({ acceptInvitation: vi.fn(), logout: vi.fn() }));
vi.mock("../api", () => ({
  acceptInvitation,
  login: vi.fn(),
  logout,
  fetchMe: vi.fn(),
}));

const TOKEN = "Abc_123-xyz";

async function open(path = `/criar-senha#token=${TOKEN}`) {
  const router = createAppTestRouter();
  await router.push(path);
  const wrapper = mount(AcceptInvitationView, { global: { plugins: [router] }, attachTo: document.body });
  return { router, wrapper };
}

async function fill(wrapper: Awaited<ReturnType<typeof open>>["wrapper"], password = "Frase longa 2026", confirmation = password) {
  await wrapper.get("input[name=password]").setValue(password);
  await wrapper.get("input[name=password_confirmation]").setValue(confirmation);
}

describe("accept invitation page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    setActivePinia(createPinia());
  });

  afterEach(() => {
    document.head.querySelectorAll("meta[name=referrer]").forEach((meta) => meta.remove());
  });

  it("removes the token from the address bar and sends it only in the request body", async () => {
    const { wrapper, router } = await open();
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/criar-senha");

    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(acceptInvitation).toHaveBeenCalledWith({
      token: TOKEN,
      password: "Frase longa 2026",
      password_confirmation: "Frase longa 2026",
    });
    expect(router.currentRoute.value.name).toBe("login");
    wrapper.unmount();
  });

  it("asks the browser not to send the page address as referrer", async () => {
    const { wrapper } = await open();
    expect(document.head.querySelector("meta[name=referrer]")?.getAttribute("content")).toBe("no-referrer");

    wrapper.unmount();
    expect(document.head.querySelector("meta[name=referrer]")).toBeNull();
  });

  it("clears an active local session after creating the password", async () => {
    const { wrapper } = await open();
    const auth = useAuthStore();
    localStorage.setItem("token", "session-token");
    auth.setUser({ id: 1, name: "Admin", email: "admin@example.com", facility_id: 1, status: "active", roles: ["admin"] });

    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(logout).toHaveBeenCalledOnce();
    expect(auth.user).toBeNull();
    expect(localStorage.getItem("token")).toBeNull();
    wrapper.unmount();
  });

  it("keeps the token out of the browser history after leaving the page", async () => {
    window.history.replaceState({}, "", "/");
    const router = createRouter({ history: createWebHistory(), routes: createAppTestRouter().options.routes });
    await router.push(`/criar-senha#token=${TOKEN}`);
    const wrapper = mount(AcceptInvitationView, { global: { plugins: [router] } });
    await flushPromises();

    await router.push({ name: "login" });

    expect(JSON.stringify(window.history.state)).not.toContain(TOKEN);
    wrapper.unmount();
  });

  it("reads a second link opened in the same tab", async () => {
    const { wrapper, router } = await open("/criar-senha");

    await router.push(`/criar-senha#token=${TOKEN}`);
    await flushPromises();

    expect(router.currentRoute.value.fullPath).toBe("/criar-senha");
    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(acceptInvitation).toHaveBeenCalledWith(expect.objectContaining({ token: TOKEN }));
    wrapper.unmount();
  });

  it("shows the invalid invitation message without a token", async () => {
    const { wrapper } = await open("/criar-senha");

    expect(wrapper.get("[data-test=invitation-invalid]").text()).toContain("Peça um novo convite");
    expect(wrapper.find("form").exists()).toBe(false);
    wrapper.unmount();
  });

  it("checks the password policy and confirmation before sending", async () => {
    const { wrapper } = await open();

    await fill(wrapper, "curta", "outra");
    expect(wrapper.get("button[type=submit]").attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("não coincidem");

    await fill(wrapper, "curta");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(acceptInvitation).not.toHaveBeenCalled();
    expect(wrapper.get("#invitation-field-error").text()).toContain("8 caracteres");
    wrapper.unmount();
  });

  it("shows the generic invalid message when the API refuses the token", async () => {
    acceptInvitation.mockRejectedValue({
      response: { status: 422, data: { errors: { token: ["This invitation link is invalid or has expired."] } } },
    });
    const { wrapper } = await open();

    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test=invitation-invalid]").text()).toContain("inválido");
    wrapper.unmount();
  });

  it("translates a password refused by the API", async () => {
    acceptInvitation.mockRejectedValue({
      response: { status: 422, data: { errors: { password: ["This password is too common. Choose a memorable passphrase."] } } },
    });
    const { wrapper } = await open();

    await fill(wrapper);
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.get("#invitation-field-error").text()).not.toContain("too common");
    expect(wrapper.find("form").exists()).toBe(true);
    wrapper.unmount();
  });
});
