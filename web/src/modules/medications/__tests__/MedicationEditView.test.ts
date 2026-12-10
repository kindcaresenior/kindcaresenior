import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { useToast } from "@/shared/composables/useToast";

const getMedication = vi.fn();
const updateMedication = vi.fn();

vi.mock("../api", () => ({
  getMedication: (...args: unknown[]) => getMedication(...args),
  updateMedication: (...args: unknown[]) => updateMedication(...args),
}));

import MedicationEditView from "../views/MedicationEditView.vue";

// Mensagem da API sem tradução: `errors.api.unknown` é o fallback e garante
// que nenhum texto em inglês vaze para a tela (TASK-600).
const UNKNOWN_ERROR = "Não foi possível concluir a operação.";

const medicationFixture = {
  id: 5,
  facility_id: 1,
  name: "Losartana Potássica 50mg",
  active_ingredient: "Losartana potássica",
  form: "oral",
  dosage: "50 mg / comp",
  stock_quantity: 100,
  stock_unit: "box",
  minimum_stock_threshold: 10,
  storage_conditions: "ambient",
  lot_number: null,
  expiration_date: null,
  prescription_type: "special_control",
  instructions: "Administrar com alimentos.",
  status: "active",
  created_at: null,
  updated_at: null,
  deleted_at: null,
};

const createTestRouter = () =>
  createRouter({
    history: createWebHistory(),
    routes: [
      {
        path: "/medicamentos",
        name: "medications-hub",
        component: { template: "<div>medications</div>" },
      },
      {
        path: "/medicamentos/farmacia",
        name: "medications-pharmacy",
        component: { template: "<div>pharmacy</div>" },
      },
      {
        path: "/medicamentos/:id/editar",
        name: "medication-edit",
        component: MedicationEditView,
      },
    ],
  });

describe("MedicationEditView", () => {
  let router: ReturnType<typeof createTestRouter>;
  const { toasts } = useToast();

  beforeEach(async () => {
    toasts.value = [];
    router = createTestRouter();
    vi.spyOn(router, "push");
    await router.push("/medicamentos/5/editar");
    await router.isReady();
    getMedication.mockReset();
    getMedication.mockResolvedValue(medicationFixture);
    updateMedication.mockReset();
    updateMedication.mockResolvedValue({ ...medicationFixture });
  });

  async function mountView() {
    const wrapper = mount(MedicationEditView, {
      global: { plugins: [router] },
    });
    await flushPromises();
    return wrapper;
  }

  it("exibe o erro de unidade junto ao campo", async () => {
    updateMedication.mockRejectedValue({ response: { status: 422, data: { errors: { stock_unit: ["The stock unit cannot change while prescriptions or open doses of this medication have a dose quantity."] } } } });
    const wrapper = await mountView();
    await wrapper.get("[data-test='medication-form']").trigger("submit");
    await flushPromises();
    expect(wrapper.get("[data-test='stock-unit-error']").text()).toContain("A unidade de estoque não pode mudar");
  });

  it("mostra selecionada uma unidade gravada fora da lista e a mantém ao salvar", async () => {
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "comprimidos" });
    const wrapper = await mountView();

    const select = wrapper.get<HTMLSelectElement>("[data-test='medication-stock-unit']");
    expect(select.element.value).toBe("comprimidos");
    expect(select.element.selectedOptions[0].text.trim()).toBe("comprimidos (unidade cadastrada)");

    await wrapper.get("[data-test='medication-form']").trigger("submit");
    await flushPromises();
    expect(updateMedication).toHaveBeenCalledWith(5, expect.objectContaining({ stock_unit: "comprimidos" }));
  });

  it("um medicamento sem unidade pede a unidade no campo, sem chamar a API", async () => {
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: null });
    const wrapper = await mountView();
    expect(wrapper.get("label[for='unidade']").text()).toContain("*");

    await wrapper.get("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(updateMedication).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='stock-unit-error']").text()).toBe("Escolha a unidade de medida.");
  });

  it.each(["btn-back", "btn-cancel"])("%s leva ao catálogo da Farmácia, não ao hub", async (button) => {
    const wrapper = await mountView();

    await wrapper.get(`[data-test='${button}']`).trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications-pharmacy");
  });

  it("exibe o título de edição e carrega os dados do medicamento no formulário", async () => {
    const wrapper = await mountView();

    expect(wrapper.get("[data-test='page-title']").text()).toBe("Editar Medicamento");
    expect(getMedication).toHaveBeenCalledWith(5);
    expect(
      (wrapper.get("[data-test='medication-name']").element as HTMLInputElement).value,
    ).toBe("Losartana Potássica 50mg");
    expect(
      (
        wrapper.get("[data-test='medication-active-ingredient']").element as HTMLInputElement
      ).value,
    ).toBe("Losartana potássica");
    expect(
      (wrapper.get("[data-test='medication-pharma-form']").element as HTMLSelectElement).value,
    ).toBe("oral");
    expect(
      (wrapper.get("[data-test='medication-dosage']").element as HTMLInputElement).value,
    ).toBe("50 mg / comp");
    expect(
      (wrapper.get("[data-test='medication-stock']").element as HTMLInputElement).value,
    ).toBe("100");
    expect(
      (wrapper.get("[data-test='medication-stock-unit']").element as HTMLSelectElement).value,
    ).toBe("box");
    expect(
      (wrapper.get("[data-test='medication-min-stock']").element as HTMLInputElement).value,
    ).toBe("10");
    expect(
      (wrapper.get("[data-test='medication-storage']").element as HTMLSelectElement).value,
    ).toBe("ambient");
    expect(
      (wrapper.get("[data-test='medication-prescription-type']").element as HTMLSelectElement).value,
    ).toBe("special_control");
    expect(
      (wrapper.get("[data-test='medication-instructions']").element as HTMLInputElement).value,
    ).toBe("Administrar com alimentos.");
    expect(
      (wrapper.get("[data-test='medication-active-toggle']").element as HTMLInputElement).checked,
    ).toBe(true);
  });

  it("exibe estado de loading enquanto o medicamento é carregado", async () => {
    let resolveGet!: (value: typeof medicationFixture) => void;
    getMedication.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGet = resolve;
        }),
    );

    const wrapper = await mountView();
    expect(wrapper.find("[data-test='medication-edit-loading']").exists()).toBe(true);

    resolveGet(medicationFixture);
    await flushPromises();

    expect(wrapper.find("[data-test='medication-edit-loading']").exists()).toBe(false);
    expect(wrapper.find("[data-test='medication-form']").exists()).toBe(true);
  });

  it("exibe estado de erro quando o carregamento do medicamento falha", async () => {
    getMedication.mockRejectedValue({
      response: { data: { message: "Medication not found." } },
    });

    const wrapper = await mountView();

    expect(wrapper.find("[data-test='medication-form']").exists()).toBe(false);
    expect(wrapper.get("[data-test='medication-edit-load-error']").text()).toBe(
      UNKNOWN_ERROR,
    );
  });

  it("envia o valor canônico da forma farmacêutica (injetável -> injectable)", async () => {
    getMedication.mockResolvedValue({
      ...medicationFixture,
      name: "Dipirona Injetável",
      form: "injectable",
    });
    const wrapper = await mountView();

    expect(
      (wrapper.get("[data-test='medication-pharma-form']").element as HTMLSelectElement).value,
    ).toBe("injectable");
  });

  it("salva as alterações via updateMedication, permanece na tela e mostra toast de sucesso", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Losartana Potássica 50mg (alterado)");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(updateMedication).toHaveBeenCalledWith(5, {
      name: "Losartana Potássica 50mg (alterado)",
      active_ingredient: "Losartana potássica",
      form: "oral",
      dosage: "50 mg / comp",
      stock_unit: "box",
      minimum_stock_threshold: 10,
      storage_conditions: "ambient",
      prescription_type: "special_control",
      instructions: "Administrar com alimentos.",
      status: "active",
    });
    expect(updateMedication.mock.calls[0][1]).not.toHaveProperty("stock_quantity");
    expect(updateMedication.mock.calls[0][1]).not.toHaveProperty("expected_stock_quantity");
    expect(router.push).not.toHaveBeenCalledWith("/medicamentos");
    expect(router.currentRoute.value.path).toBe("/medicamentos/5/editar");
    expect(
      toasts.value.some(
        (t) =>
          t.type === "success" &&
          t.message === "Medicamento atualizado com sucesso!",
      ),
    ).toBe(true);
    expect(
      (wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("traduz a mensagem de erro da API quando a atualização falha", async () => {
    updateMedication.mockRejectedValue({
      response: { data: { message: "Medication name already in use." } },
    });
    const wrapper = await mountView();

    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(
      toasts.value.some(
        (t) =>
          t.type === "error" &&
          t.message === UNKNOWN_ERROR,
      ),
    ).toBe(true);
    expect(
      (wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("não permite submits duplicados enquanto a requisição está em andamento", async () => {
    const wrapper = await mountView();

    const form = wrapper.get("[data-test='medication-form']");
    form.trigger("submit");
    form.trigger("submit");
    await flushPromises();

    expect(updateMedication).toHaveBeenCalledTimes(1);
  });

  const conflict = (message: string) => ({ response: { status: 409, data: { message } } });
  const STOCK_CHANGED = "The stock changed since it was loaded. Reload the medication and try again.";

  it("alterando o saldo envia saldo, saldo esperado e unidade esperada carregados", async () => {
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(updateMedication).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ stock_quantity: 80, expected_stock_quantity: 100, expected_stock_unit: "box" }),
    );
  });

  it("depois de salvar, o saldo e a unidade de referência passam a ser os devolvidos pela API", async () => {
    updateMedication.mockResolvedValue({ ...medicationFixture, stock_quantity: 80 });
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(updateMedication.mock.calls[1][1]).not.toHaveProperty("stock_quantity");
  });

  it("409 de saldo: mostra a mensagem, recarrega o saldo, preserva as outras edições e mantém o erro", async () => {
    updateMedication.mockRejectedValue(conflict(STOCK_CHANGED));
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-name']").setValue("Nome editado");
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    getMedication.mockResolvedValue({ ...medicationFixture, stock_quantity: 85, name: "Nome do servidor" });
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test='medication-edit-conflict']").text()).toContain("O estoque mudou desde que foi carregado");
    expect((wrapper.get("[data-test='medication-stock']").element as HTMLInputElement).value).toBe("85");
    expect((wrapper.get("[data-test='medication-name']").element as HTMLInputElement).value).toBe("Nome editado");
    expect(updateMedication).toHaveBeenCalledTimes(1);

    // the next save compares against the refreshed balance
    updateMedication.mockResolvedValue({ ...medicationFixture, stock_quantity: 70 });
    await wrapper.find("[data-test='medication-stock']").setValue(70);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();
    expect(updateMedication.mock.calls[1][1]).toMatchObject({ stock_quantity: 70, expected_stock_quantity: 85 });
  });

  it("409 com falha na recarga preserva o formulário e a mensagem original", async () => {
    updateMedication.mockRejectedValue(conflict(STOCK_CHANGED));
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-name']").setValue("Nome editado");
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    getMedication.mockRejectedValue(new Error("network"));
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test='medication-edit-conflict']").text()).toContain("O estoque mudou desde que foi carregado");
    expect((wrapper.get("[data-test='medication-name']").element as HTMLInputElement).value).toBe("Nome editado");
    expect((wrapper.get("[data-test='medication-stock']").element as HTMLInputElement).value).toBe("80");
  });

  it("409 de unidade mantém as edições e exibe a mensagem traduzida sem reenviar", async () => {
    updateMedication.mockRejectedValue(conflict("The stock unit changed. Reload the medication and review the quantity."));
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-name']").setValue("Nome editado");
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.get("[data-test='medication-edit-conflict']").text()).toContain("A unidade de estoque mudou");
    expect((wrapper.get("[data-test='medication-name']").element as HTMLInputElement).value).toBe("Nome editado");
    expect(updateMedication).toHaveBeenCalledTimes(1);
  });

  it("409 com a unidade trocada por outro usuário: o campo passa a mostrar e reenviar a unidade nova", async () => {
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "comprimidos" });
    updateMedication.mockRejectedValueOnce(conflict("The stock unit changed. Reload the medication and review the quantity."));
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    // Meanwhile someone changed the unit to a listed one.
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "tablet" });
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    const select = wrapper.get<HTMLSelectElement>("[data-test='medication-stock-unit']");
    expect(wrapper.find("[data-test='saved-unit-option']").exists()).toBe(false);
    expect(select.element.value).toBe("tablet");

    updateMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "tablet" });
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();
    expect(updateMedication.mock.calls[1][1]).toMatchObject({ stock_unit: "tablet" });
  });

  it("409 com a unidade escolhida pelo usuário: mantém a escolha visível", async () => {
    updateMedication.mockRejectedValueOnce(conflict(STOCK_CHANGED));
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-stock-unit']").setValue("bottle");
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "tablet" });
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.get<HTMLSelectElement>("[data-test='medication-stock-unit']").element.value).toBe("bottle");
  });

  it("depois de salvar, o campo mostra a unidade devolvida pela API", async () => {
    getMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "comprimidos" });
    updateMedication.mockResolvedValue({ ...medicationFixture, stock_unit: "tablet" });
    const wrapper = await mountView();

    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='saved-unit-option']").exists()).toBe(false);
    expect(wrapper.get<HTMLSelectElement>("[data-test='medication-stock-unit']").element.value).toBe("tablet");
  });

  it("traduz o 422 em expected_stock_quantity", async () => {
    updateMedication.mockRejectedValue({ response: { status: 422, data: { errors: { expected_stock_quantity: ["The expected stock quantity field is required."] } } } });
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-stock']").setValue(80);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    const message = toasts.value.find((t) => t.type === "error")?.message ?? "";
    expect(message).toContain("saldo atual");
    expect(message).not.toContain("expected stock");
  });

  it("explica que alterar o saldo é correção de inventário", async () => {
    const wrapper = await mountView();
    expect(wrapper.get("[data-test='medication-stock-hint']").text()).toContain("correção de inventário");
  });

  it("desligar o interruptor envia status discontinued, nunca inactive", async () => {
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-active-toggle']").setValue(false);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(updateMedication.mock.calls[0][1]).toMatchObject({ status: "discontinued" });
    expect(JSON.stringify(updateMedication.mock.calls)).not.toContain("inactive");
  });

  it("medicamento discontinued carrega com o interruptor desligado e active ligado", async () => {
    getMedication.mockResolvedValue({ ...medicationFixture, status: "discontinued" });
    let wrapper = await mountView();
    expect((wrapper.get("[data-test='medication-active-toggle']").element as HTMLInputElement).checked).toBe(false);

    getMedication.mockResolvedValue({ ...medicationFixture, status: "active" });
    wrapper = await mountView();
    expect((wrapper.get("[data-test='medication-active-toggle']").element as HTMLInputElement).checked).toBe(true);
  });
});
