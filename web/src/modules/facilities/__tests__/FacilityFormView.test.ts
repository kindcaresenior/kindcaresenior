import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";

const createFacility = vi.fn();
const updateFacility = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

vi.mock("../api", () => ({
  createFacility: (...args: unknown[]) => createFacility(...args),
  updateFacility: (...args: unknown[]) => updateFacility(...args),
  fetchFacility: vi.fn(),
}));

import FacilityFormView from "../views/FacilityFormView.vue";

// Critério da TASK-605: telefone e CNPJ passaram a usar a diretiva `v-mask`
// (antes não havia máscara nenhuma no formulário). O input exibe a máscara e o
// model recebe o valor digitado — o mesmo contrato de `ResidentFormView`.
const mountForm = () =>
  mount(FacilityFormView, { global: { plugins: [createPinia()] } });

const inputValue = (wrapper: ReturnType<typeof mountForm>, selector: string) =>
  (wrapper.find(selector).element as HTMLInputElement).value;

describe("máscaras do formulário de instituição (v-mask)", () => {
  beforeEach(() => {
    createFacility.mockReset();
    updateFacility.mockReset();
    createFacility.mockResolvedValue({ id: 1, name: "Repouso São Lucas" });
  });

  it("formata um celular de 11 dígitos", async () => {
    const wrapper = mountForm();
    await wrapper.find("#phone").setValue("11987654321");

    expect(inputValue(wrapper, "#phone")).toBe("(11) 98765-4321");
  });

  it("formata o CEP", async () => {
    const wrapper = mountForm();
    await wrapper.find("#zip").setValue("01310100");

    expect(inputValue(wrapper, "#zip")).toBe("01310-100");
  });

  it("formata um telefone fixo de 10 dígitos", async () => {
    const wrapper = mountForm();
    await wrapper.find("#phone").setValue("1133334444");

    expect(inputValue(wrapper, "#phone")).toBe("(11) 3333-4444");
  });

  it("formata o CNPJ", async () => {
    const wrapper = mountForm();
    await wrapper.find("#cnpj").setValue("12345678000190");

    expect(inputValue(wrapper, "#cnpj")).toBe("12.345.678/0001-90");
  });

  it("mantém o payload com os valores digitados", async () => {
    const wrapper = mountForm();
    await wrapper.find("#name").setValue("Repouso São Lucas");
    await wrapper.find("#phone").setValue("11987654321");
    await wrapper.find("#cnpj").setValue("12345678000190");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createFacility).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Repouso São Lucas" }),
    );
    expect(createFacility.mock.calls[0]?.[0]).toMatchObject({
      phone: expect.stringContaining("11"),
      cnpj: expect.stringContaining("12345678000190"),
    });
  });

  it("traduz os rótulos do formulário", async () => {
    const wrapper = mountForm();

    expect(wrapper.text()).toContain("Nova instituição");
    expect(wrapper.text()).toContain("Telefone");
    expect(wrapper.text()).toContain("Ativa");
  });
});