import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { useToast } from "@/shared/composables/useToast";

const createMedication = vi.fn();
const listStorageLocations = vi.fn();

vi.mock("../api", () => ({
  createMedication: (...args: unknown[]) => createMedication(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
}));

const LOCATIONS = [
  { id: 7, name: "Armário A", is_active: true },
  { id: 8, name: "Armário B", is_active: true },
  { id: 9, name: "Armário antigo", is_active: false },
];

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
      {
        path: "/medicamentos/locais-armazenamento",
        name: "storage-locations",
        component: { template: "<div>storage</div>" },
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
    listStorageLocations.mockReset();
    listStorageLocations.mockResolvedValue(LOCATIONS);
  });

  // The unit is required (TASK-766): most tests start with one chosen.
  async function mountView({ unit = "tablet" }: { unit?: string } = {}) {
    const pinia = createPinia();
    setActivePinia(pinia);
    const wrapper = mount(MedicationCreateView, {
      global: { plugins: [router, pinia] },
    });
    await router.isReady();
    if (unit) await wrapper.get("[data-test='medication-stock-unit']").setValue(unit);
    return wrapper;
  }

  async function enableStockEntry(wrapper: ReturnType<typeof mount>) {
    await wrapper.get("[data-test='register-stock-switch']").trigger("click");
    await flushPromises();
  }

  async function fillEntry(wrapper: ReturnType<typeof mount>) {
    await wrapper.get("[data-test='field-batch']").setValue("LT-1");
    await wrapper.get("[data-test='field-expiration']").setValue("2030-01-31");
    await wrapper.get("[data-test='field-location']").setValue("7");
  }

  const stockInput = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get("[data-test='medication-stock']").element as HTMLInputElement;
  const submitForm = async (wrapper: ReturnType<typeof mount>) => {
    await wrapper.get("[data-test='medication-form']").trigger("submit");
    await flushPromises();
  };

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
    await enableStockEntry(wrapper);
    await wrapper.find("[data-test='medication-stock']").setValue(100);
    await fillEntry(wrapper);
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
      lot_number: "LT-1",
      expiration_date: "2030-01-31",
      storage_location_id: 7,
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
    await enableStockEntry(wrapper);
    await wrapper.find("[data-test='medication-stock']").setValue(100);
    await fillEntry(wrapper);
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
    // The new form starts without a unit, which is required (TASK-766).
    await wrapper.find("[data-test='medication-stock-unit']").setValue("tablet");
    await wrapper.find("[data-test='medication-form']").trigger("submit");
    await flushPromises();

    expect(createMedication).toHaveBeenCalledTimes(2);
  });

  it("cadastrar sem unidade mostra o erro no campo e não chama a API", async () => {
    const wrapper = await mountView({ unit: "" });
    await wrapper.get("[data-test='medication-name']").setValue("Losartana");

    await submitForm(wrapper);

    expect(createMedication).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='error-stock-unit']").text()).toBe("Escolha a unidade de medida.");
    expect(wrapper.get("[data-test='medication-stock-unit']").attributes("aria-invalid")).toBe("true");
    expect(wrapper.get("label[for='unidade']").text()).toContain("*");

    await wrapper.get("[data-test='medication-stock-unit']").setValue("box");
    await submitForm(wrapper);
    expect(createMedication).toHaveBeenCalledWith(expect.objectContaining({ stock_unit: "box" }));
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

  describe("entrada de estoque inicial (TASK-730b)", () => {
    const switchEl = (wrapper: ReturnType<typeof mount>) =>
      wrapper.get("[data-test='register-stock-switch']");

    it("o interruptor começa desligado, com quantidade 0 somente leitura e sem campos da entrada", async () => {
      const wrapper = await mountView();

      expect(switchEl(wrapper).attributes("role")).toBe("switch");
      expect(switchEl(wrapper).attributes("aria-checked")).toBe("false");
      expect(stockInput(wrapper).value).toBe("0");
      expect(stockInput(wrapper).readOnly).toBe(true);
      expect(wrapper.find("[data-test='field-batch']").exists()).toBe(false);
      expect(wrapper.find("[data-test='field-expiration']").exists()).toBe(false);
      expect(wrapper.find("[data-test='field-location']").exists()).toBe(false);
      expect(listStorageLocations).not.toHaveBeenCalled();
    });

    it("sem a entrada, o payload leva stock_quantity 0 e nenhum campo de lote", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await submitForm(wrapper);

      const payload = createMedication.mock.calls[0][0];
      expect(payload.stock_quantity).toBe(0);
      expect(payload).not.toHaveProperty("lot_number");
      expect(payload).not.toHaveProperty("expiration_date");
      expect(payload).not.toHaveProperty("storage_location_id");
    });

    it("ligado: quantidade editável, aria-checked true e os três campos aparecem só com armários ativos", async () => {
      const wrapper = await mountView();
      await enableStockEntry(wrapper);

      expect(switchEl(wrapper).attributes("aria-checked")).toBe("true");
      expect(stockInput(wrapper).readOnly).toBe(false);
      expect(wrapper.find("[data-test='field-batch']").exists()).toBe(true);
      expect(wrapper.find("[data-test='field-expiration']").exists()).toBe(true);
      const options = wrapper
        .get("[data-test='field-location']")
        .findAll("option")
        .map((o) => o.text());
      expect(options).toContain("Armário A");
      expect(options).not.toContain("Armário antigo");
    });

    it("o interruptor opera por teclado (botão nativo ativado por clique/Enter/Espaço)", async () => {
      const wrapper = await mountView();
      const el = switchEl(wrapper);
      expect(el.element.tagName).toBe("BUTTON");
      expect(el.attributes("type")).toBe("button");
      expect(el.attributes("aria-labelledby")).toBe("register-stock-label");
      await el.trigger("click");
      expect(el.attributes("aria-checked")).toBe("true");
      await el.trigger("click");
      expect(el.attributes("aria-checked")).toBe("false");
    });

    it("bloqueia o envio com quantidade 0 e mostra o erro no campo", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await fillEntry(wrapper);
      await submitForm(wrapper);

      expect(createMedication).not.toHaveBeenCalled();
      expect(wrapper.get("[data-test='error-stock-quantity']").text()).toContain(
        "maior que zero",
      );
    });

    it("bloqueia o envio com quantidade vazia", async () => {
      const wrapper = await mountView();
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue("");
      await fillEntry(wrapper);
      await submitForm(wrapper);

      expect(createMedication).not.toHaveBeenCalled();
    });

    it.each([
      ["field-batch", "", "Informe o número do lote."],
      ["field-expiration", "", "Informe a data de validade."],
      ["field-location", "0", "Selecione o local de destino."],
    ])("bloqueia o envio com %s vazio", async (field, empty, message) => {
      const wrapper = await mountView();
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);
      await wrapper.get(`[data-test='${field}']`).setValue(empty);
      await submitForm(wrapper);

      expect(createMedication).not.toHaveBeenCalled();
      expect(wrapper.text()).toContain(message);
    });

    it("ligar, preencher e desligar volta a quantidade a 0 somente leitura, esconde e limpa os campos", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(40);
      await fillEntry(wrapper);

      await switchEl(wrapper).trigger("click");

      expect(stockInput(wrapper).value).toBe("0");
      expect(stockInput(wrapper).readOnly).toBe(true);
      expect(wrapper.find("[data-test='field-batch']").exists()).toBe(false);

      await submitForm(wrapper);
      const payload = createMedication.mock.calls[0][0];
      expect(payload.stock_quantity).toBe(0);
      expect(payload).not.toHaveProperty("lot_number");
      expect(payload).not.toHaveProperty("expiration_date");
      expect(payload).not.toHaveProperty("storage_location_id");

      // turning it on again starts from empty fields
      await switchEl(wrapper).trigger("click");
      expect((wrapper.get("[data-test='field-batch']").element as HTMLInputElement).value).toBe("");
    });

    it("ligado e preenchido, envia os quatro campos num único POST", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(25);
      await fillEntry(wrapper);
      await submitForm(wrapper);

      expect(createMedication).toHaveBeenCalledTimes(1);
      expect(createMedication.mock.calls[0][0]).toMatchObject({
        stock_quantity: 25,
        lot_number: "LT-1",
        expiration_date: "2030-01-31",
        storage_location_id: 7,
        status: "active",
      });
    });

    it("sem armários ativos: aviso com link para Locais de Armazenamento e envio bloqueado", async () => {
      listStorageLocations.mockResolvedValue([LOCATIONS[2]]);
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);

      const warning = wrapper.get("[data-test='no-storage-locations']");
      expect(warning.text()).toContain("Nenhum local de armazenamento ativo");
      expect(warning.find("a").text()).toBe("Cadastre um local");
      expect(
        (wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement).disabled,
      ).toBe(true);
      await submitForm(wrapper);
      expect(createMedication).not.toHaveBeenCalled();
    });

    it("falha ao carregar armários mostra mensagem com nova tentativa", async () => {
      listStorageLocations.mockRejectedValueOnce(new Error("network"));
      const wrapper = await mountView();
      await enableStockEntry(wrapper);

      expect(wrapper.find("[data-test='storage-locations-error']").exists()).toBe(true);
      expect(
        (wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement).disabled,
      ).toBe(true);

      await wrapper.get("[data-test='btn-retry-locations']").trigger("click");
      await flushPromises();

      expect(listStorageLocations).toHaveBeenCalledTimes(2);
      expect(wrapper.find("[data-test='storage-locations-error']").exists()).toBe(false);
      expect(wrapper.find("[data-test='field-location']").exists()).toBe(true);
    });

    it("422 da API aparece traduzido no campo certo", async () => {
      createMedication.mockRejectedValue({
        response: {
          status: 422,
          data: {
            message: "The given data was invalid.",
            errors: {
              lot_number: ["The lot number field is required."],
              expiration_date: ["The expiration date field is required."],
              storage_location_id: ["The selected storage location id is invalid."],
              stock_quantity: ["The stock quantity field must be at least 0."],
            },
          },
        },
      });
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);
      await submitForm(wrapper);

      const text = wrapper.text();
      expect(text).toContain("Lote");
      expect(text).not.toContain("The lot number");
      expect(wrapper.get("[data-test='error-stock-quantity']").text()).not.toContain("The ");
      expect(wrapper.findAll("p.text-error").length).toBeGreaterThanOrEqual(4);
      // everything is on the fields: no generic toast
      expect(toasts.value.filter((t) => t.type === "error")).toHaveLength(0);
    });

    it("422 em status aparece junto ao interruptor de ativo", async () => {
      createMedication.mockRejectedValue({
        response: {
          status: 422,
          data: {
            message: "The given data was invalid.",
            errors: {
              status: ["A medication with initial stock cannot be created as discontinued."],
            },
          },
        },
      });
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);
      await submitForm(wrapper);

      expect(wrapper.get("[data-test='stock-requires-active']").text()).toContain(
        "o medicamento precisa estar ativo",
      );
    });

    it("entrada ligada com medicamento inativo: aviso e envio bloqueado; religar o ativo libera", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);
      await wrapper.get("[data-test='medication-active-toggle']").setValue(false);

      expect(wrapper.get("[data-test='stock-requires-active']").text()).toContain(
        "Para registrar estoque inicial, o medicamento precisa estar ativo.",
      );
      const submit = () =>
        wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement;
      expect(submit().disabled).toBe(true);
      await submitForm(wrapper);
      expect(createMedication).not.toHaveBeenCalled();

      await wrapper.get("[data-test='medication-active-toggle']").setValue(true);
      expect(wrapper.find("[data-test='stock-requires-active']").exists()).toBe(false);
      expect(submit().disabled).toBe(false);
      await submitForm(wrapper);
      expect(createMedication).toHaveBeenCalledTimes(1);
    });

    it("aceita quantidade fracionária (step 0.01) e a envia", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Xarope");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(0.25);
      await fillEntry(wrapper);

      // Native constraint validation (the real submit path) accepts 0.25.
      expect(stockInput(wrapper).step).toBe("0.01");
      expect(stockInput(wrapper).min).toBe("0.01");
      expect(stockInput(wrapper).checkValidity()).toBe(true);
      await submitForm(wrapper);
      expect(createMedication).toHaveBeenCalledWith(
        expect.objectContaining({ stock_quantity: 0.25 }),
      );
    });

    it("Salvar fica desabilitado até a quantidade e os três campos estarem preenchidos", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      const submit = () =>
        wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement;
      expect(submit().disabled).toBe(false);

      await enableStockEntry(wrapper);
      expect(submit().disabled).toBe(true);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      expect(submit().disabled).toBe(true);
      await wrapper.get("[data-test='field-batch']").setValue("LT-1");
      await wrapper.get("[data-test='field-expiration']").setValue("2030-01-31");
      expect(submit().disabled).toBe(true);
      await wrapper.get("[data-test='field-location']").setValue("7");
      expect(submit().disabled).toBe(false);
    });

    it("bloqueia o envio enquanto os armários recarregam e descarta um armário que ficou inativo", async () => {
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);
      const submit = () =>
        wrapper.get("[data-test='btn-submit-medication']").element as HTMLButtonElement;
      expect(submit().disabled).toBe(false);

      // Off and on again: the list reloads; the next answer marks "Armário A" inactive.
      let resolveReload: (value: typeof LOCATIONS) => void = () => {};
      listStorageLocations.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveReload = resolve;
        }),
      );
      await switchEl(wrapper).trigger("click");
      await switchEl(wrapper).trigger("click");
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await wrapper.get("[data-test='field-batch']").setValue("LT-1");
      await wrapper.get("[data-test='field-expiration']").setValue("2030-01-31");
      await wrapper.get("[data-test='field-location']").setValue("7");
      expect(submit().disabled).toBe(true);
      await submitForm(wrapper);
      expect(createMedication).not.toHaveBeenCalled();

      resolveReload(LOCATIONS.map((l) => (l.id === 7 ? { ...l, is_active: false } : l)));
      await flushPromises();

      expect((wrapper.get("[data-test='field-location']").element as HTMLSelectElement).value).toBe("0");
      expect(submit().disabled).toBe(true);
      await submitForm(wrapper);
      expect(createMedication).not.toHaveBeenCalled();
      // The blocked submit still points the user to the location field.
      expect(wrapper.text()).toContain("Selecione o local de destino.");
    });

    it("o interruptor fica desabilitado enquanto o cadastro é enviado", async () => {
      let resolveCreate: (value: unknown) => void = () => {};
      createMedication.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
      );
      const wrapper = await mountView();
      await wrapper.get("[data-test='medication-name']").setValue("Dipirona");
      await enableStockEntry(wrapper);
      await wrapper.get("[data-test='medication-stock']").setValue(5);
      await fillEntry(wrapper);

      await wrapper.get("[data-test='medication-form']").trigger("submit");
      await wrapper.vm.$nextTick();
      expect((switchEl(wrapper).element as HTMLButtonElement).disabled).toBe(true);
      await switchEl(wrapper).trigger("click");
      expect(switchEl(wrapper).attributes("aria-checked")).toBe("true");

      resolveCreate({ id: 1 });
      await flushPromises();
      expect((switchEl(wrapper).element as HTMLButtonElement).disabled).toBe(false);
    });
  });
});
