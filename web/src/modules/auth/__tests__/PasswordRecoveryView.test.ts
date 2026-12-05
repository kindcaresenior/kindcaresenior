import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import { createAppTestRouter } from "@/test/appRouter";
import { useAuthStore } from "@/shared/stores/auth";
import PasswordRecoveryView from "../views/PasswordRecoveryView.vue";

const { requestPasswordReset, resetPassword } = vi.hoisted(() => ({
  requestPasswordReset: vi.fn(),
  resetPassword: vi.fn(),
}));
vi.mock("../api", () => ({
  requestPasswordReset,
  resetPassword,
  login: vi.fn(),
  logout: vi.fn(),
  fetchMe: vi.fn(),
}));

const resetPath = "/redefinir-senha?token=example-token&email=test%2Baccount%40example.com";

async function open(path: string) {
  const router = createAppTestRouter();
  await router.push(path);
  return { router, wrapper: mount(PasswordRecoveryView, { global: { plugins: [router] } }) };
}

describe("password recovery", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
    setActivePinia(createPinia());
  });

  it("requests a link and displays generic feedback", async () => {
    const { wrapper } = await open("/esqueci-senha");
    await wrapper.get("input[name=email]").setValue("test@example.com");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(requestPasswordReset).toHaveBeenCalledWith("test@example.com");
    expect(wrapper.get("[role=status]").text()).toContain("caixa de spam");
  });

  it("validates confirmation, submits the URL data and clears an active local session", async () => {
    const { wrapper, router } = await open(resetPath);
    const auth = useAuthStore();
    localStorage.setItem("token", "session-token");
    auth.setUser({ id: 1, name: "Test", email: "other@example.com", facility_id: 1, status: "active", roles: [] });

    await wrapper.get("input[name=password]").setValue(" new-password ");
    await wrapper.get("input[name=password_confirmation]").setValue("different");
    expect(wrapper.get("button[type=submit]").attributes("disabled")).toBeDefined();
    expect(wrapper.get("[role=alert]").text()).toContain("não coincidem");
    await wrapper.get("input[name=password_confirmation]").setValue(" new-password ");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(resetPassword).toHaveBeenCalledWith({
      token: "example-token", email: "test+account@example.com",
      password: " new-password ", password_confirmation: " new-password ",
    });
    expect(auth.isAuthenticated).toBe(false);
    expect(localStorage.getItem("token")).toBeNull();
    expect(router.currentRoute.value.name).toBe("login");
  });

  it("offers a new request if the URL is incomplete", async () => {
    const { wrapper } = await open("/redefinir-senha?token=example-token");
    expect(wrapper.get("[role=alert]").text()).toContain("inválido ou expirou");
    await wrapper.get("button").trigger("click");
    expect(wrapper.find("input[name=email]").exists()).toBe(true);
  });

  it("treats the API token error as an invalid link", async () => {
    resetPassword.mockRejectedValueOnce({ response: { status: 422, data: { errors: { token: ["Invalid."] } } } });
    const { wrapper } = await open(resetPath);
    await wrapper.get("input[name=password]").setValue("new-password");
    await wrapper.get("input[name=password_confirmation]").setValue("new-password");
    await wrapper.get("form").trigger("submit");
    await flushPromises();
    expect(wrapper.get("[role=alert]").text()).toContain("inválido ou expirou");
  });
});
