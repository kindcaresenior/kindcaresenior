import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia } from "pinia";

const createFacility = vi.fn();
const updateFacility = vi.fn();
const fetchFacility = vi.fn();
const fetchFacilityWingOptions = vi.fn();
const params: { id?: string } = {};

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params }),
}));

vi.mock("../api", () => ({
  createFacility: (...args: unknown[]) => createFacility(...args),
  updateFacility: (...args: unknown[]) => updateFacility(...args),
  fetchFacility: (...args: unknown[]) => fetchFacility(...args),
  fetchFacilityWingOptions: (...args: unknown[]) => fetchFacilityWingOptions(...args),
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
    delete params.id;
    fetchFacility.mockReset();
    fetchFacilityWingOptions.mockReset();
    fetchFacilityWingOptions.mockResolvedValue([]);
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
    await wrapper.find("#cnpj").setValue("12345678000195");

    expect(inputValue(wrapper, "#cnpj")).toBe("12.345.678/0001-95");
  });

  it("mostra o erro de CNPJ inválido no campo sem chamar a API", async () => {
    const wrapper = mountForm();
    await wrapper.get("#name").setValue("Casa Nova");
    await wrapper.get("#cnpj").setValue("12345678000190");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("CNPJ válido");
    expect(wrapper.get("#cnpj").attributes("aria-invalid")).toBe("true");
    expect(createFacility).not.toHaveBeenCalled();
  });

  it("aceita um CNPJ alfanumérico válido e envia à API", async () => {
    const wrapper = mountForm();
    await wrapper.get("#name").setValue("Casa Nova");
    await wrapper.get("#cnpj").setValue("12abc34501de35");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(createFacility).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).not.toContain("CNPJ válido");
  });

  it("formata o CNPJ alfanumérico e envia as letras em maiúsculas", async () => {
    const wrapper = mountForm();
    await wrapper.get("#name").setValue("Casa Nova");
    await wrapper.get("#cnpj").setValue("12abc34501de35");

    expect(inputValue(wrapper, "#cnpj")).toBe("12.ABC.345/01DE-35");
    expect(wrapper.get("#cnpj").attributes("inputmode")).toBeUndefined();
    await wrapper.get("form").trigger("submit");
    expect(createFacility.mock.calls[0][0].cnpj.replace(/[./-]/g, "")).toBe("12ABC34501DE35");
  });

  it("mantém o payload com os valores digitados", async () => {
    const wrapper = mountForm();
    await wrapper.find("#name").setValue("Repouso São Lucas");
    await wrapper.find("#phone").setValue("11987654321");
    await wrapper.find("#cnpj").setValue("12345678000195");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createFacility).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Repouso São Lucas" }),
    );
    expect(createFacility.mock.calls[0]?.[0]).toMatchObject({
      phone: expect.stringContaining("11"),
      cnpj: expect.stringContaining("12345678000195"),
    });
  });

  it("traduz os rótulos do formulário", async () => {
    const wrapper = mountForm();

    expect(wrapper.text()).toContain("Nova instituição");
    expect(wrapper.text()).toContain("Telefone");
    // The facility has no stored status: "Ativa"/"Em uso" come from its links.
    expect(wrapper.find("#status").exists()).toBe(false);
  });
  it("mostra as quatro seções, as 27 UFs e nenhum tipo selecionado", () => {
    const wrapper = mountForm();
    expect(wrapper.findAll("form h2").map((heading) => heading.text().replace(/^\S+\s*/, ""))).toEqual([
      "Dados da Instituição", "Localização e Endereço", "Contato e Comunicação", "Capacidade e Operação", "Alas da unidade",
    ]);
    expect(wrapper.findAll("#state option").slice(1)).toHaveLength(27);
    expect(wrapper.findAll("input:checked")).toHaveLength(0);
    expect(wrapper.findAll("[required]").map((field) => field.attributes("id"))).toEqual(["name"]);
  });

  it("envia os novos campos e formata o WhatsApp", async () => {
    const wrapper = mountForm();
    await wrapper.get("#name").setValue("Casa Nova");
    await wrapper.get("input[value=branch]").setValue(true);
    await wrapper.get("#state").setValue("AC");
    await wrapper.get("#whatsapp").setValue("11987654321");
    await wrapper.get("#bed_capacity").setValue("20");
    await wrapper.get("#legal_name").setValue("Casa Nova Ltda");
    await wrapper.get("#health_license").setValue("AV 321");
    await wrapper.get("#tax_registration").setValue("IM 321");
    await wrapper.get("#address_complement").setValue("Bloco B");
    await wrapper.get("#neighborhood").setValue("Centro");
    await wrapper.get("#technical_manager").setValue("Diretora");
    await wrapper.get("form").trigger("submit");

    expect(inputValue(wrapper, "#whatsapp")).toBe("(11) 98765-4321");
    expect(createFacility).toHaveBeenCalledWith(expect.objectContaining({
      unit_type: "branch", state: "AC", whatsapp: expect.stringContaining("11987654321"), bed_capacity: 20,
      legal_name: "Casa Nova Ltda", health_license: "AV 321", tax_registration: "IM 321",
      address_complement: "Bloco B", neighborhood: "Centro", technical_manager: "Diretora",
    }));
  });

  it("abre uma unidade antiga e salva sem exigir dados novos", async () => {
    params.id = "27";
    fetchFacility.mockResolvedValue({ id: 27, name: "Casa Antiga" });
    const wrapper = mountForm();
    await flushPromises();
    expect(inputValue(wrapper, "#name")).toBe("Casa Antiga");
    await wrapper.get("form").trigger("submit");
    expect(updateFacility).toHaveBeenCalledWith(27, expect.objectContaining({
      name: "Casa Antiga", unit_type: null, bed_capacity: null, legal_name: null,
    }));
  });

  it("edita dados adicionais existentes", async () => {
    params.id = "27";
    fetchFacility.mockResolvedValue({ id: 27, name: "Casa Antiga", bed_capacity: 4, unit_type: "headquarters" });
    const wrapper = mountForm();
    await flushPromises();
    expect(inputValue(wrapper, "#bed_capacity")).toBe("4");
    await wrapper.get("#bed_capacity").setValue("8");
    await wrapper.get("input[value=branch]").setValue(true);
    await wrapper.get("form").trigger("submit");
    expect(updateFacility).toHaveBeenCalledWith(27, expect.objectContaining({ bed_capacity: 8, unit_type: "branch" }));
  });

  it("envia vínculo e desvínculo com o formulário e preserva as alas em uso", async () => {
    params.id = "27";
    fetchFacility.mockResolvedValue({ id: 27, name: "Casa Antiga" });
    fetchFacilityWingOptions.mockResolvedValue([
      { id: 1, name: "Ala Norte", type: "wing", linked: true, in_use: false },
      { id: 2, name: "Ala Leste", type: "wing", linked: true, in_use: true },
      { id: 3, name: "Ala Sul", type: "wing", linked: false, in_use: false },
    ]);
    const wrapper = mountForm();
    await flushPromises();
    expect(fetchFacilityWingOptions).toHaveBeenCalledWith(27);
    const unlink = wrapper.findAll("button").filter((button) => button.text() === "Desvincular");
    expect(unlink).toHaveLength(1);
    await unlink[0].trigger("click");
    await wrapper.get("[role=combobox]").setValue("Sul");
    await wrapper.get("[role=option]").trigger("mousedown");
    expect(wrapper.text()).toContain("Ala Leste");
    expect(wrapper.text()).toContain("Ala Sul");
    expect(updateFacility).not.toHaveBeenCalled();
    await wrapper.get("form").trigger("submit");
    expect(updateFacility).toHaveBeenCalledWith(27, expect.objectContaining({
      attach_wing_ids: [3], detach_wing_ids: [1],
    }));
  });

  it("recarrega as alas após um 422 e preserva os outros campos para salvar de novo", async () => {
    params.id = "27";
    fetchFacility.mockResolvedValue({ id: 27, name: "Casa Antiga" });
    fetchFacilityWingOptions
      .mockResolvedValueOnce([{ id: 1, name: "Ala Norte", type: "wing", linked: true, in_use: false }])
      .mockResolvedValueOnce([{ id: 1, name: "Ala Norte", type: "wing", linked: true, in_use: true }]);
    updateFacility.mockRejectedValueOnce({
      response: { status: 422, data: { errors: { detach_wing_ids: ["A selected wing cannot be unlinked."] } } },
    });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("#name").setValue("Novo nome");
    await wrapper.findAll("button").find((button) => button.text() === "Desvincular")!.trigger("click");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(fetchFacilityWingOptions).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain("não pode ser desvinculada");
    expect(wrapper.text()).toContain("Ala Norte");
    expect(inputValue(wrapper, "#name")).toBe("Novo nome");
    await wrapper.get("form").trigger("submit");
    expect(updateFacility.mock.lastCall?.[1]).not.toHaveProperty("detach_wing_ids");
  });
});
