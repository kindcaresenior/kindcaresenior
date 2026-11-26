import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { useToast } from "@/shared/composables/useToast";

const createMedication = vi.fn();

vi.mock("../api", () => ({
  createMedication: (...args: unknown[]) => createMedication(...args),
}));

import MedicationCreateView from "../views/MedicationCreateView.vue";

// Mensagem da API sem tradução: `errors.api.unknown` é o fallback e garante
// que nenhum texto em inglês vaze para a tela (TASK-600).
const UNKNOWN_ERROR = "Não foi possível concluir a operação.";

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
    ],
  });

describe("MedicationCreateView", () => {
  let router: ReturnType<typeof createTestRouter>;
  const { toasts } = useToast();

  beforeEach(() => {
    window.history.replaceState({}, "");
    toasts.value = [];
    router = createTestRouter();
    vi.spyOn(router, "push");
    createMedication.mockReset();
    createMedication.mockResolvedValue({ id: 1 });
  });

  async function mountView() {
    const wrapper = mount(MedicationCreateView, {
      global: { plugins: [router] },
    });
    await router.isReady();
    return wrapper;
  }

  it("Voltar sem histórico anterior leva ao catálogo da Farmácia, não ao hub", async () => {
    window.history.replaceState({}, "");
    const wrapper = await mountView();

    await wrapper.get("[data-test='btn-back']").trigger("click");

    expect(router.push).toHaveBeenCalledWith({ name: "medications-pharmacy" });
  });

  it("Voltar com histórico anterior volta para a página de origem", async () => {
    const back = vi.spyOn(router, "back").mockImplementation(() => undefined);
    const wrapper = await mountView();
    // The router rewrites history.state on its initial navigation: set it after mounting.
    window.history.replaceState({ back: "/medicamentos/farmacia" }, "");

    await wrapper.get("[data-test='btn-back']").trigger("click");

    expect(back).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalledWith({ name: "medications-pharmacy" });
  });

  it("renderiza o formulário com os campos esperados", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='medication-form']").exists()).toBe(true);
    expect(wrapper.find("[data-test='medication-name']").exists()).toBe(true);
    expect(
      wrapper.find("[data-test='medication-active-ingredient']").exists(),
    ).toBe(true);
    expect(wrapper.find("[data-test='medication-pharma-form']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-stock']").exists()).toBe(true);
    expect(wrapper.find("[data-test='medication-stock-unit']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-min-stock']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='medication-active-toggle']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='btn-submit-medication']").exists()).toBe(
      true,
    );
  });

  it("submete o formulário chamando createMedication com o payload correto, permanece na tela e mostra toast de sucesso", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Losartana Potássica 50mg");
    await wrapper
      .find("[data-test='medication-active-ingredient']")
      .setValue("Losartana potássica");
    await wrapper.find("[data-test='medication-pharma-form']").setValue("oral");
    await wrapper.find("[data-test='medication-dosage']").setValue("50 mg / comp");
    await wrapper.find("[data-test='medication-stock']").setValue(100);
    await wrapper.find("[data-test='medication-stock-unit']").setValue("box");
    await wrapper.find("[data-test='medication-min-stock']").setValue(10);
    await wrapper.find("[data-test='medication-storage']").setValue("ambient");
    await wrapper
      .find("[data-test='medication-prescription-type']")
      .setValue("special_control");
    await wrapper
      .find("[data-test='medication-instructions']")
      .setValue("Administrar com alimentos.");

    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledWith({
      name: "Losartana Potássica 50mg",
      active_ingredient: "Losartana potássica",
      form: "oral",
      dosage: "50 mg / comp",
      stock_quantity: 100,
      stock_unit: "box",
      minimum_stock_threshold: 10,
      storage_conditions: "ambient",
      prescription_type: "special_control",
      instructions: "Administrar com alimentos.",
      status: "active",
    });
    expect(router.push).not.toHaveBeenCalled();
    expect(
      toasts.value.some(
        (t) =>
          t.type === "success" &&
          t.message === "Medicamento salvo com sucesso!",
      ),
    ).toBe(true);
  });

  it("cadastrar com o interruptor desligado envia status discontinued, nunca inactive", async () => {
    const wrapper = await mountView();
    await wrapper.find("[data-test='medication-name']").setValue("Losartana");
    await wrapper.find("[data-test='medication-active-toggle']").setValue(false);
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication.mock.calls[0][0]).toMatchObject({ status: "discontinued" });
  });

  it("após salvar, desativa Salvar e 'Criar novo registro' limpa o formulário para novo cadastro", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Losartana Potássica 50mg");
    await wrapper
      .find("[data-test='medication-active-ingredient']")
      .setValue("Losartana potássica");
    await wrapper.find("[data-test='medication-pharma-form']").setValue("oral");
    await wrapper.find("[data-test='medication-dosage']").setValue("50 mg / comp");
    await wrapper.find("[data-test='medication-stock']").setValue(100);
    await wrapper.find("[data-test='medication-stock-unit']").setValue("box");
    await wrapper.find("[data-test='medication-min-stock']").setValue(10);
    await wrapper.find("[data-test='medication-storage']").setValue("ambient");
    await wrapper
      .find("[data-test='medication-prescription-type']")
      .setValue("special_control");
    await wrapper
      .find("[data-test='medication-instructions']")
      .setValue("Administrar com alimentos.");

    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    const submitBtn = wrapper.get("[data-test='btn-submit-medication']");
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true);
    expect(wrapper.find("[data-test='btn-new-medication']").exists()).toBe(true);

    await wrapper.find("[data-test='btn-new-medication']").trigger("click");
    await flushPromises();

    expect(
      (
        wrapper.get("[data-test='medication-name']").element as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        wrapper.get("[data-test='medication-active-ingredient']").element as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(wrapper.find("[data-test='btn-new-medication']").exists()).toBe(false);

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Dipirona 1g");
    await wrapper.find("[data-test='medication-pharma-form']").setValue("oral");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledTimes(2);
  });

  it("exibe a UPD e as novas unidades no seletor de unidade de estoque", async () => {
    const wrapper = await mountView();

    const options = wrapper
      .find("[data-test='medication-stock-unit']")
      .findAll("option")
      .map((o) => o.attributes("value"));

    // Critério de aceite: o seletor exibe a UPD e as unidades essenciais.
    expect(options).toEqual(
      expect.arrayContaining([
        "ftu",
        "tube",
        "capsule",
        "bottle",
        "puff",
        "patch",
        "suppository",
        "iu",
      ]),
    );
    // Rótulo legível da UPD no próprio select.
    expect(
      wrapper.find("[data-test='medication-stock-unit']").text(),
    ).toContain("Unidade de Ponta de Dedo (UPD)");
  });

  it("mostra a dica da UPD abaixo do campo de dosagem", async () => {
    const wrapper = await mountView();

    const help = wrapper.find("[data-test='dosage-ftu-help']");
    expect(help.exists()).toBe(true);
    expect(help.text()).toContain("Unidade de Ponta de Dedo");
    // Não vaza a chave de catálogo.
    expect(help.text()).not.toContain("medications.form.ftuHelp");
  });

  it("envia o valor canônico da forma farmacêutica (injetável -> injectable)", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='medication-name']")
      .setValue("Dipirona Injetável");
    await wrapper
      .find("[data-test='medication-pharma-form']")
      .setValue("injectable");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledWith(
      expect.objectContaining({ form: "injectable", status: "active" }),
    );
  });

  it("exibe toast de erro com a mensagem da API quando o cadastro falha e não navega", async () => {
  createMedication.mockRejectedValue({
    response: { data: { message: "Stock unit already in use." } },
  });
  const wrapper = await mountView();

  await wrapper
    .find("[data-test='medication-name']")
    .setValue("Losartana 50mg");
  await wrapper.find("[data-test='medication-form']").trigger("submit");
  await flushPromises();

  expect(createMedication).toHaveBeenCalled();
  expect(router.push).not.toHaveBeenCalled();
  expect(
    toasts.value.some(
      (t) => t.type === "error" && t.message === UNKNOWN_ERROR,
    ),
  ).toBe(true);
});

it("exibe toast de erro genérico quando a API não retorna mensagem útil", async () => {
  createMedication.mockRejectedValue(new Error("network"));
  const wrapper = await mountView();

  await wrapper
    .find("[data-test='medication-name']")
    .setValue("Losartana 50mg");
  await wrapper.find("[data-test='medication-form']").trigger("submit");
  await flushPromises();

  expect(
    toasts.value.some(
      (t) =>
        t.type === "error" &&
        t.message.includes("Não foi possível cadastrar o medicamento"),
    ),
  ).toBe(true);
});

it("não permite submits duplicados enquanto a requisição está em andamento", async () => {
  const wrapper = await mountView();

  await wrapper
    .find("[data-test='medication-name']")
    .setValue("Losartana 50mg");
  await wrapper.find("[data-test='medication-pharma-form']").setValue("oral");

  const form = wrapper.find("[data-test='medication-form']");
  form.trigger("submit");
  form.trigger("submit");
  await flushPromises();

  expect(createMedication).toHaveBeenCalledTimes(1);
});

  it("cancela e, sem histórico anterior, vai para o catálogo da Farmácia", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications-pharmacy");
  });
});
