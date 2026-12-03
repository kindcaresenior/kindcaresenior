import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";
import SettingsView from "../SettingsView.vue";
import ChangePasswordCard from "../components/ChangePasswordCard.vue";
import { setUser } from "@/shared/stores/auth";

function asRole(role: string) {
  setUser({ id: 1, name: "Ana", email: "a@test.com", facility_id: 1, status: "active", roles: [role] });
}

const { get, put, reload } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn(), reload: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get, put } }));

/** Each test's `get` answers the admin parameters; the sessions card has its own tests. */
vi.mock("../components/SessionsCard.vue", () => ({
  default: {
    name: "SessionsCard",
    setup: (_: unknown, { expose }: { expose: (value: object) => void }) => expose({ reload }),
    template: "<div data-test='sessions-card' />",
  },
}));

describe("settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
    asRole("admin");
    const data = { medication_early_minutes: 0, medication_late_minutes: 30, default_timezone: "America/Sao_Paulo" };
    get.mockResolvedValue({ data: { data } });
    put.mockResolvedValue({ data: { data } });
  });

  it("loads the settings and saves the edited values", async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    await wrapper.find("input[type=\"number\"]").setValue(15);
    await wrapper.find("[data-test='settings-form']").trigger("submit");
    await flushPromises();
    expect(put).toHaveBeenCalledWith("/settings", expect.objectContaining({ medication_early_minutes: 15 }));
    expect(wrapper.find("[role=\"status\"]").text()).toContain("salvas");
  });

  it("discards edits and restores the loaded settings", async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>("#medication-early");
    await input.setValue(20);
    await wrapper.get("[data-test='settings-discard']").trigger("click");
    expect(input.element.value).toBe("0");
    expect(put).not.toHaveBeenCalled();
  });

  it("shows a localized error when loading fails", async () => {
    get.mockRejectedValueOnce(new Error("failure"));
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(wrapper.find("[role=\"alert\"]").text()).toContain("Não foi possível");
  });

  it("shows a translated message under each invalid field on 422", async () => {
    put.mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: {
            medication_early_minutes: ["The medication early minutes field must be at least 0."],
            medication_late_minutes: ["The medication late minutes field must not be greater than 1440."],
            default_timezone: ["The default timezone field must be a valid timezone."],
          },
        },
      },
    });
    const wrapper = mount(SettingsView);
    await flushPromises();
    await wrapper.find("[data-test='settings-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test='error-medication_early_minutes']").text()).not.toMatch(/The |field/);
    expect(wrapper.get("[data-test='error-medication_early_minutes']").text()).toContain("Antecedência");
    expect(wrapper.get("[data-test='error-medication_late_minutes']").text()).toContain("1440");
    expect(wrapper.find("[data-test='error-default_timezone']").exists()).toBe(true);
    expect(wrapper.find("[role='alert'].bg-error-container").exists()).toBe(false);
    expect(wrapper.find("[role='status']").exists()).toBe(false);
  });

  it("keeps the generic banner for non-validation failures", async () => {
    put.mockRejectedValueOnce({ response: { status: 500 } });
    const wrapper = mount(SettingsView);
    await flushPromises();
    await wrapper.find("[data-test='settings-form']").trigger("submit");
    await flushPromises();
    expect(wrapper.find("p.bg-error-container").exists()).toBe(true);
    expect(wrapper.find("[data-test^='error-']").exists()).toBe(false);
  });

  it("clears field errors when edits are discarded", async () => {
    put.mockRejectedValueOnce({
      response: { status: 422, data: { errors: { medication_early_minutes: ["The medication early minutes field must be at least 0."] } } },
    });
    const wrapper = mount(SettingsView);
    await flushPromises();
    await wrapper.get("#medication-early").setValue(5);
    await wrapper.find("[data-test='settings-form']").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[data-test='error-medication_early_minutes']").exists()).toBe(true);
    await wrapper.get("[data-test='settings-discard']").trigger("click");
    expect(wrapper.find("[data-test='error-medication_early_minutes']").exists()).toBe(false);
  });
});

describe("settings: personal cards", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setActivePinia(createPinia());
  });

  it.each(["admin", "nurse", "caregiver", "kitchen", "familiar"])(
    "shows the language card to %s",
    async (role) => {
      asRole(role);
      const wrapper = mount(SettingsView);
      await flushPromises();
      const card = wrapper.find("[data-test='language-card']");
      expect(card.exists()).toBe(true);
      expect(card.findAll("input[type=radio]").map((input) => input.attributes("value"))).toEqual([
        "pt-BR",
        "en",
      ]);
    },
  );

  it.each(["admin", "nurse", "caregiver", "kitchen", "familiar"])(
    "shows the password card to %s",
    async (role) => {
      asRole(role);
      const wrapper = mount(SettingsView);
      await flushPromises();
      expect(wrapper.find("[data-test='password-card']").exists()).toBe(true);
    },
  );

  it.each(["admin", "nurse", "caregiver", "kitchen", "familiar"])(
    "shows the sessions card to %s",
    async (role) => {
      asRole(role);
      const wrapper = mount(SettingsView);
      await flushPromises();
      expect(wrapper.find("[data-test='sessions-card']").exists()).toBe(true);
    },
  );

  it("refreshes the sessions after a password change, which ends the others", async () => {
    asRole("nurse");
    const wrapper = mount(SettingsView);
    expect(reload).not.toHaveBeenCalled();
    wrapper.getComponent(ChangePasswordCard).vm.$emit("changed");
    expect(reload).toHaveBeenCalledOnce();
  });

  it("switches the interface language from the card", async () => {
    asRole("nurse");
    const wrapper = mount(SettingsView);
    await flushPromises();
    const english = wrapper.get<HTMLInputElement>("[data-test='locale-option-en'] input");
    expect(english.element.checked).toBe(false);

    await english.setValue(true);

    expect(wrapper.find("h1").text()).toBe("Settings");
    expect(wrapper.get<HTMLInputElement>("[data-test='locale-option-en'] input").element.checked).toBe(true);
  });

  it("keeps the global parameters and their API admin-only", async () => {
    asRole("nurse");
    const wrapper = mount(SettingsView);
    await flushPromises();
    expect(get).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='settings-form']").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Parâmetros globais");
  });
});
