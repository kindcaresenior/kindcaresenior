import { flushPromises, mount, type VueWrapper } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ChangePasswordCard from "../components/ChangePasswordCard.vue";
import { setTestLocale } from "@/test/i18n";

const { put } = vi.hoisted(() => ({ put: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { put } }));

const NAMES = ["current_password", "password", "password_confirmation"];

async function submit(wrapper: VueWrapper, values = ["old-password", "new-password", "new-password"]) {
  for (const [index, name] of NAMES.entries()) {
    await wrapper.get(`input[name='${name}']`).setValue(values[index]);
  }
  await wrapper.get("[data-test='password-form']").trigger("submit");
  await flushPromises();
}

const typed = (wrapper: VueWrapper) =>
  NAMES.map((name) => wrapper.get<HTMLInputElement>(`input[name='${name}']`).element.value);

const rejectWith = (errors: Record<string, string[]>) =>
  put.mockRejectedValueOnce({ response: { status: 422, data: { message: "x", errors } } });

describe("change password card", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    put.mockResolvedValue({ data: { message: "Password updated." } });
  });

  it("sends the three fields, confirms and clears the form", async () => {
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);

    expect(put).toHaveBeenCalledWith("/me/password", {
      current_password: "old-password",
      password: "new-password",
      password_confirmation: "new-password",
    });
    expect(wrapper.get("[data-test='password-saved']").text()).toContain("Senha alterada");
    expect(typed(wrapper)).toEqual(["", "", ""]);
  });

  it("enables the button only when both new passwords are equal, warning while typing", async () => {
    const wrapper = mount(ChangePasswordCard);
    const button = wrapper.get<HTMLButtonElement>("button[type=submit]");
    const warning = () => wrapper.find("[data-test='error-password_confirmation']").exists();
    const type = (name: string, value: string) => wrapper.get(`input[name='${name}']`).setValue(value);
    expect(button.element.disabled).toBe(true);

    await type("current_password", "old-password");
    await type("password", "new-password");
    expect([button.element.disabled, warning()]).toEqual([true, false]);

    await type("password_confirmation", "new-pass");
    expect([button.element.disabled, warning()]).toEqual([true, true]);

    await type("password_confirmation", "new-password");
    expect([button.element.disabled, warning()]).toEqual([false, false]);

    await type("password", "changed-again");
    expect([button.element.disabled, warning()]).toEqual([true, true]);
  });

  it("shows and hides each password on its own, and hides them after success", async () => {
    const wrapper = mount(ChangePasswordCard);
    const types = () => NAMES.map((name) => wrapper.get(`input[name='${name}']`).attributes("type"));
    const toggle = wrapper.get("[data-test='toggle-password']");
    expect(types()).toEqual(["password", "password", "password"]);
    expect(toggle.attributes("aria-label")).toBe("Mostrar: Nova senha");

    await toggle.trigger("click");
    expect(types()).toEqual(["password", "text", "password"]);
    expect(toggle.attributes("aria-label")).toBe("Ocultar: Nova senha");

    await toggle.trigger("click");
    expect(types()).toEqual(["password", "password", "password"]);

    await toggle.trigger("click");
    await submit(wrapper);
    expect(types()).toEqual(["password", "password", "password"]);
  });

  it("does not send a different confirmation", async () => {
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper, ["old-password", "new-password", "other-password"]);

    expect(put).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='error-password_confirmation']").text()).toBe("As senhas não coincidem.");
  });

  it("shows translated API errors under each field and keeps the values", async () => {
    rejectWith({
      current_password: ["The password is incorrect."],
      password: ["The password field and current password must be different."],
    });
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);

    expect(wrapper.get("[data-test='error-current_password']").text()).toBe("A senha atual está incorreta.");
    expect(wrapper.get("[data-test='error-password']").text()).toBe("A nova senha deve ser diferente da atual.");
    expect(wrapper.find("[data-test='password-error']").exists()).toBe(false);
    expect(wrapper.find("[data-test='password-saved']").exists()).toBe(false);
    expect(typed(wrapper)).toEqual(["old-password", "new-password", "new-password"]);
  });

  it("translates the refusal of a password that is a hash", async () => {
    rejectWith({ password: ["The password must not be a password hash."] });
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);

    expect(wrapper.get("[data-test='error-password']").text()).toBe("Esta senha não pode ser usada. Escolha outra.");
  });

  it("clears the previous errors on a new attempt", async () => {
    rejectWith({ current_password: ["The password is incorrect."] });
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);
    await submit(wrapper);

    expect(wrapper.find("[data-test^='error-']").exists()).toBe(false);
    expect(wrapper.find("[data-test='password-saved']").exists()).toBe(true);
  });

  it.each([
    [{ response: { status: 429, data: { message: "Too Many Attempts." } } }, "Muitas tentativas"],
    [new Error("network"), "Não foi possível alterar a senha"],
  ])("shows other failures in the card banner", async (failure, text) => {
    put.mockRejectedValueOnce(failure);
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);

    expect(wrapper.get("[data-test='password-error']").text()).toContain(text);
    expect(wrapper.find("[data-test^='error-']").exists()).toBe(false);
  });

  it("shows the API errors in English when that is the language", async () => {
    setTestLocale("en");
    rejectWith({ current_password: ["The password is incorrect."] });
    const wrapper = mount(ChangePasswordCard);
    await submit(wrapper);

    expect(wrapper.get("h2").text()).toBe("Change password");
    expect(wrapper.get("[data-test='error-current_password']").text()).toBe("The current password is incorrect.");
  });
});
