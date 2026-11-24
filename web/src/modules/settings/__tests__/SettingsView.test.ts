import { flushPromises, mount } from "@vue/test-utils";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SettingsView from "../SettingsView.vue";

const { get, put } = vi.hoisted(() => ({ get: vi.fn(), put: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get, put } }));

describe("settings", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const data = { medication_early_minutes: 0, medication_late_minutes: 30, default_timezone: "America/Sao_Paulo" };
    get.mockResolvedValue({ data: { data } });
    put.mockResolvedValue({ data: { data } });
  });

  it("loads the settings and saves the edited values", async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    await wrapper.find("input[type=\"number\"]").setValue(15);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(put).toHaveBeenCalledWith("/settings", expect.objectContaining({ medication_early_minutes: 15 }));
    expect(wrapper.find("[role=\"status\"]").text()).toContain("salvas");
  });

  it("discards edits and restores the loaded settings", async () => {
    const wrapper = mount(SettingsView);
    await flushPromises();
    const input = wrapper.get<HTMLInputElement>("#medication-early");
    await input.setValue(20);
    await wrapper.get("button[type=button]").trigger("click");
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
    await wrapper.find("form").trigger("submit");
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
    await wrapper.find("form").trigger("submit");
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
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.find("[data-test='error-medication_early_minutes']").exists()).toBe(true);
    await wrapper.get("button[type=button]").trigger("click");
    expect(wrapper.find("[data-test='error-medication_early_minutes']").exists()).toBe(false);
  });
});
