import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const fetchWing = vi.fn();
const createWing = vi.fn();
const updateWing = vi.fn();
const routerPush = vi.fn();
const toast = vi.fn();
const routeParams: { id?: string } = {};

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  fetchWing: (...args: unknown[]) => fetchWing(...args),
  createWing: (...args: unknown[]) => createWing(...args),
  updateWing: (...args: unknown[]) => updateWing(...args),
}));

vi.mock("vue-router", () => ({
  useRoute: () => ({ params: routeParams }),
  useRouter: () => ({ push: routerPush }),
}));

vi.mock("@/shared/composables/useToast", () => ({ useToast: () => ({ push: toast }) }));

import WingFormView from "../views/WingFormView.vue";

function mountForm() {
  return mount(WingFormView, {
    global: { stubs: { RouterLink: { template: "<a><slot /></a>", props: ["to"] } } },
  });
}

describe("WingFormView", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routeParams.id = undefined;
    setActivePinia(createPinia());
    setUser({ id: 1, name: "Admin", email: "a@test.com", facility_id: 1, status: "active", roles: ["admin"] });
  });

  it("does not offer or send the status to a nurse", async () => {
    setUser({ id: 2, name: "Enf", email: "e@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
    routeParams.id = "4";
    fetchWing.mockResolvedValue({ id: 4, name: "Ala B", type: "wing", floor: null, description: null, status: "inactive" });
    updateWing.mockResolvedValue({ id: 4 });
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='input-status']").exists()).toBe(false);
    expect(wrapper.get("[data-test='wing-status-readonly']").text()).toContain("Inativa");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(updateWing.mock.calls[0][1]).not.toHaveProperty("status");
  });

  it("creates a wing with name, type, floor, description and status", async () => {
    createWing.mockResolvedValue({ id: 9 });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("#wing-name").setValue("  Posto Leste ");
    await wrapper.get("[data-test='input-type']").setValue("care_station");
    await wrapper.get("#wing-floor").setValue("1º andar");
    await wrapper.get("[data-test='input-description']").setValue("Perto da enfermaria");
    await wrapper.get("[data-test='input-status']").setValue("inactive");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createWing).toHaveBeenCalledWith({
      name: "Posto Leste",
      type: "care_station",
      floor: "1º andar",
      description: "Perto da enfermaria",
      status: "inactive",
    });
    expect(toast).toHaveBeenCalledWith("Ala cadastrada.", "success");
    expect(routerPush).toHaveBeenCalledWith({ name: "wings" });
  });

  it("requires the name", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createWing).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Informe o nome da ala.");
  });

  it("loads and updates an existing wing", async () => {
    routeParams.id = "4";
    fetchWing.mockResolvedValue({ id: 4, name: "Ala B", type: "wing", floor: null, description: null, status: "active" });
    updateWing.mockResolvedValue({ id: 4 });
    const wrapper = mountForm();
    await flushPromises();

    expect(fetchWing).toHaveBeenCalledWith(4);
    expect((wrapper.get("#wing-name").element as HTMLInputElement).value).toBe("Ala B");
    await wrapper.get("#wing-name").setValue("Ala B2");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(updateWing).toHaveBeenCalledWith(4, { name: "Ala B2", type: "wing", floor: null, description: null, status: "active" });
    expect(toast).toHaveBeenCalledWith("Ala atualizada.", "success");
  });

  it("shows the load error with retry", async () => {
    routeParams.id = "4";
    fetchWing.mockRejectedValueOnce(new Error("network")).mockResolvedValueOnce({ id: 4, name: "Ala B", type: "wing", status: "active" });
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='wing-form-load-error']").exists()).toBe(true);
    await wrapper.get("[data-test='wing-form-load-error'] button").trigger("click");
    await flushPromises();
    expect((wrapper.get("#wing-name").element as HTMLInputElement).value).toBe("Ala B");
  });

  it("shows API field errors translated", async () => {
    createWing.mockRejectedValue({ response: { status: 422, data: { errors: { name: ["The name field must not be greater than 255 characters."] } } } });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("#wing-name").setValue("Ala");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(routerPush).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain("The name field");
  });

  it("shows the facility guidance as a general error and keeps the form filled", async () => {
    setUser({ id: 1, name: "Admin", email: "a@test.com", facility_id: null, status: "active", roles: ["admin"] });
    createWing.mockRejectedValue({
      response: { status: 422, data: { errors: { facility_id: ["Choose the facility of the wing."] } } },
    });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("#wing-name").setValue("Ala Nova");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test='wing-form-error']").text()).toBe(
      "Escolha a unidade da ala: no formulário de funcionário, selecione a unidade e use o botão “Nova Ala”.",
    );
    expect((wrapper.get("#wing-name").element as HTMLInputElement).value).toBe("Ala Nova");
    expect(routerPush).not.toHaveBeenCalled();
  });
});
