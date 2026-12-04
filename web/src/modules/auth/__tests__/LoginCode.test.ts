import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { setTestLocale } from "@/test/i18n";
import LoginView from "../views/LoginView.vue";
import * as authApi from "../api";

vi.mock("@/modules/auth/api", () => ({
  login: vi.fn(),
  loginWithCode: vi.fn(),
  cancelLoginCode: vi.fn(),
  logout: vi.fn(),
  fetchMe: vi.fn(),
}));
const api = vi.mocked(authApi);

const page = { template: "<div />" };
const session = {
  message: "Login successful.",
  token: "new-token",
  user: { id: 1, name: "Ana", email: "ana@example.com", facility_id: 1, status: "active", roles: ["nurse"] },
};
const refusal = (status: number, data: object) => ({ response: { status, data } });
const codeRefusal = (ended: boolean) =>
  refusal(422, { message: "The login code is invalid or has expired.", challenge_ended: ended });

let router: Router;
let wrapper: VueWrapper;

async function open(path = "/login") {
  setActivePinia(createPinia());
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/login", name: "login", component: LoginView },
      { path: "/esqueci-senha", name: "forgot-password", component: page },
      { path: "/dashboard", name: "dashboard", component: page, meta: { requiresAuth: true } },
      { path: "/residentes", component: page, meta: { requiresAuth: true } },
    ],
  });
  await router.push(path);
  wrapper = mount(LoginView, { global: { plugins: [router] } });
  await flushPromises();
}

async function submitPassword() {
  await wrapper.get("#email").setValue("ana@example.com");
  await wrapper.get("#password").setValue("secret-password");
  await wrapper.get("[data-test='login-form']").trigger("submit");
  await flushPromises();
}

async function submitCode(code = "123456") {
  await wrapper.get("#login-code").setValue(code);
  await wrapper.get("[data-test='login-code-form']").trigger("submit");
  await flushPromises();
}

const onCodeStep = () => wrapper.find("[data-test='login-code-form']").exists();
const alertText = () => wrapper.get("[role='alert']").text();
const ENDED = "Este código não vale mais. Entre de novo com a senha.";

describe("login with an e-mailed code", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.resetAllMocks();
    localStorage.clear();
    sessionStorage.clear();
    api.login.mockResolvedValue({ challenge: "opaque", expires_in: 600 });
    api.cancelLoginCode.mockResolvedValue();
  });
  afterEach(() => {
    wrapper.unmount();
    vi.useRealTimers();
  });

  it("asks for the code and follows the redirect after it", async () => {
    await open("/login?redirect=/residentes");
    await submitPassword();

    const input = wrapper.get("#login-code");
    expect(input.attributes()).toMatchObject({ inputmode: "numeric", autocomplete: "one-time-code" });
    expect(wrapper.get("[role='status']").text()).toContain("pode demorar");
    expect(localStorage.getItem("token")).toBeNull();
    expect(JSON.stringify({ ...sessionStorage })).not.toContain("secret-password");

    api.loginWithCode.mockResolvedValue(session);
    await submitCode(" 123 456 ");

    expect(api.loginWithCode).toHaveBeenCalledWith("opaque", "123456");
    expect(localStorage.getItem("token")).toBe("new-token");
    expect(router.currentRoute.value.path).toBe("/residentes");
    expect(sessionStorage.length).toBe(0);
  });

  it("signs in directly when the API does not ask for the code", async () => {
    api.login.mockResolvedValue(session);
    await open();
    await submitPassword();

    expect(router.currentRoute.value.path).toBe("/dashboard");
    expect(sessionStorage.length).toBe(0);
  });

  it.each([
    ["The provided credentials are incorrect."],
    ["The email field must be a valid email address."],
  ])("shows the same text for every refused password (%s)", async (message) => {
    api.login.mockRejectedValue(refusal(422, { message }));
    await open();
    await submitPassword();

    expect(alertText()).toBe("Usuário e/ou senha inválidos.");
    expect(wrapper.find("a[href='/esqueci-senha']").exists()).toBe(true);
  });

  it("tells when the code could not be sent or there were too many attempts", async () => {
    await open();
    api.login.mockRejectedValue(refusal(503, { message: "The login code could not be sent." }));
    await submitPassword();
    expect(alertText()).toContain("Não foi possível enviar o código");

    api.login.mockRejectedValue(refusal(429, { message: "Too Many Attempts." }));
    await submitPassword();
    expect(alertText()).toContain("Muitas");
  });

  it("stays on the code after a wrong one and returns to the password when it ended", async () => {
    await open();
    await submitPassword();

    api.loginWithCode.mockRejectedValue(codeRefusal(false));
    await submitCode();
    expect(onCodeStep()).toBe(true);
    expect(alertText()).toContain("Código incorreto");
    expect(sessionStorage.length).toBe(1);

    api.loginWithCode.mockRejectedValue(new Error("network"));
    await submitCode();
    expect(onCodeStep()).toBe(true);

    api.loginWithCode.mockRejectedValue(codeRefusal(true));
    await submitCode();
    expect(onCodeStep()).toBe(false);
    expect(alertText()).toBe(ENDED);
    expect(wrapper.find("a[href='/esqueci-senha']").exists()).toBe(true);
    expect(sessionStorage.length).toBe(0);
  });

  it("returns to the password when the time is up", async () => {
    await open();
    await submitPassword();
    vi.advanceTimersByTime(599_000);
    await flushPromises();
    expect(onCodeStep()).toBe(true);

    vi.advanceTimersByTime(1_000);
    await flushPromises();
    expect(onCodeStep()).toBe(false);
    expect(alertText()).toBe(ENDED);
    expect(sessionStorage.length).toBe(0);
  });

  const back = async () => {
    await wrapper.get("[data-test='login-code-back']").trigger("click");
    await flushPromises();
  };

  it("cancels the open login on Back", async () => {
    await open();
    await submitPassword();
    await back();

    expect(api.cancelLoginCode).toHaveBeenCalledWith("opaque");
    expect(onCodeStep()).toBe(false);
    expect((wrapper.get("#password").element as HTMLInputElement).value).toBe("");
    expect(wrapper.get("[data-test='login-submit']").attributes("disabled")).toBeUndefined();
    expect(sessionStorage.length).toBe(0);
  });

  it.each([
    ["too many attempts", refusal(429, { message: "Too Many Attempts." })],
    ["no network", new Error("network")],
  ])("stays on the code when the cancellation fails, and allows another try (%s)", async (_, failure) => {
    api.cancelLoginCode.mockRejectedValueOnce(failure);
    await open();
    await submitPassword();
    await back();

    expect(onCodeStep()).toBe(true);
    expect(alertText()).toContain("Não foi possível voltar agora");
    expect(sessionStorage.length).toBe(1);

    await back();
    expect(api.cancelLoginCode).toHaveBeenCalledTimes(2);
    expect(onCodeStep()).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it("returns to the password when the time is up during a cancellation that fails", async () => {
    let fail = () => {};
    api.cancelLoginCode.mockReturnValue(new Promise((_, reject) => { fail = () => reject(new Error("network")); }));
    await open();
    await submitPassword();
    await back();
    vi.advanceTimersByTime(600_000);
    fail();
    await flushPromises();

    expect(onCodeStep()).toBe(false);
    expect(alertText()).toBe(ENDED);
  });

  it("keeps the code step after a reload, until its deadline", async () => {
    await open();
    await submitPassword();
    vi.advanceTimersByTime(300_000);
    wrapper.unmount();

    await open();
    expect(onCodeStep()).toBe(true);
    vi.advanceTimersByTime(299_000);
    await flushPromises();
    expect(onCodeStep()).toBe(true);
    wrapper.unmount();
    vi.advanceTimersByTime(1_000);

    await open();
    expect(onCodeStep()).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it("ignores an invalid stored value", async () => {
    sessionStorage.setItem("login-challenge", "{broken");
    await open();

    expect(onCodeStep()).toBe(false);
    expect(sessionStorage.length).toBe(0);
  });

  it("uses the session of another tab and cancels the login left open", async () => {
    await open();
    api.login.mockImplementation(async () => {
      localStorage.setItem("token", "other-tab");
      return { challenge: "opaque", expires_in: 600 };
    });
    api.fetchMe.mockResolvedValue(session.user);
    await submitPassword();

    expect(api.cancelLoginCode).toHaveBeenCalledWith("opaque");
    expect(router.currentRoute.value.path).toBe("/dashboard");
    expect(sessionStorage.length).toBe(0);
  });

  it("is translated", async () => {
    await open();
    await submitPassword();
    setTestLocale("en");
    await flushPromises();

    expect(wrapper.get("label[for='login-code']").text()).toBe("Access code");
  });
});
