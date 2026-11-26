import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { useToast } from "@/shared/composables/useToast";

const listMedications = vi.fn();
const listResidents = vi.fn();
const getResident = vi.fn();
const createPrescription = vi.fn();
const getMedication = vi.fn();

vi.mock("../api", () => ({
  listMedications: (...args: unknown[]) => listMedications(...args),
  createPrescription: (...args: unknown[]) => createPrescription(...args),
  getMedication: (...args: unknown[]) => getMedication(...args),
}));

vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
  getResident: (...args: unknown[]) => getResident(...args),
}));

import ScheduleCreateView from "../views/ScheduleCreateView.vue";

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
        path: "/medicamentos/agendamento/novo",
        name: "medication-schedule-new",
        component: { template: "<div>schedule-create</div>" },
      },
    ],
  });

describe("ScheduleCreateView", () => {
  let router: ReturnType<typeof createTestRouter>;
  const { toasts } = useToast();

  beforeEach(() => {
    setActivePinia(createPinia());
    toasts.value = [];
    router = createTestRouter();
    vi.spyOn(router, "push");
    listMedications.mockReset();
    listResidents.mockReset();
    getResident.mockReset();
    createPrescription.mockReset();
    createPrescription.mockResolvedValue({ id: 99 });
    getMedication.mockReset();
    getMedication.mockResolvedValue({ id: 1, stock_unit: "tablet" });

    const allMedications = [
      { id: 1, name: "Losartana 50mg", form: "oral", stock_quantity: 120, stock_unit: "tablet" },
      { id: 2, name: "Dipirona 1g", form: "injectable", stock_quantity: 85, stock_unit: "ampoule" },
    ];
    listMedications.mockImplementation(async (params?: { search?: string }) => {
      const q = (params?.search ?? "").toLowerCase();
      return allMedications.filter((m) => m.name.toLowerCase().includes(q));
    });
    listResidents.mockResolvedValue({
      data: [
        { id: 1, name: "João Silva", room: "101" },
        { id: 2, name: "Maria Souza", room: "102" },
        { id: 3, name: "Ana Pereira", room: "103" },
        { id: 4, name: "José Lima", room: "104" },
        { id: 5, name: "Clara Nunes", room: "105" },
        { id: 6, name: "Pedro Ramos", room: "106" },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function mountView(options: { residentQuery?: string | number } = {}) {
    if (options.residentQuery !== undefined) {
      await router.push({
        name: "medication-schedule-new",
        query: { resident: String(options.residentQuery) },
      });
    } else {
      await router.push("/medicamentos");
    }
    const wrapper = mount(ScheduleCreateView, {
      global: {
        plugins: [router],
      },
    });
    await router.isReady();
    await flushPromises();
    vi.mocked(router.push).mockClear();
    return wrapper;
  }

  async function typeAndPick(
    wrapper: Awaited<ReturnType<typeof mountView>>,
    selector: string,
    query: string,
  ) {
    const input = wrapper.get(`${selector} input`);
    await input.setValue(query);
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();
    await wrapper.get("[role='option']").trigger("mousedown");
  }

  async function fillRequiredFields(
    wrapper: Awaited<ReturnType<typeof mountView>>,
    opts: { frequency?: string } = {},
  ) {
    await typeAndPick(wrapper, "[data-test='schedule-resident']", "joão");
    await typeAndPick(wrapper, "[data-test='schedule-medication']", "losa");
    await wrapper.get("[data-test='schedule-dosage']").setValue("50mg");
    await wrapper.get("[data-test='schedule-route']").setValue("oral");
    await wrapper
      .get("[data-test='schedule-frequency']")
      .setValue(opts.frequency ?? "daily");
    await wrapper.get("[data-test='schedule-start']").setValue("2026-09-05");
    await wrapper.get("[data-test='schedule-first-time']").setValue("08:00");
  }

  it("busca medicamentos após digitar e exibe as sugestões", async () => {
    vi.useFakeTimers();

    const wrapper = await mountView();

    const medicationInput = wrapper.get(
      "[data-test='schedule-medication'] input",
    );

    expect(listMedications).not.toHaveBeenCalled();

    await medicationInput.setValue("losa");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(listMedications).toHaveBeenCalledWith({ search: "losa", page: 1 });

    let options = wrapper.findAll("[role='option']");
    expect(options.length).toBe(1);
    expect(options[0].text()).toContain("Losartana 50mg");
    expect(options[0].text()).toContain("Estoque: 120 Comprimidos");

    await medicationInput.setValue("di");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    options = wrapper.findAll("[role='option']");
    expect(options.length).toBe(1);
    expect(options[0].text()).toContain("Dipirona 1g");
    expect(options[0].text()).toContain("Injetável");
  });

  it("seleciona um medicamento e preenche o campo com o nome", async () => {
    vi.useFakeTimers();

    const wrapper = await mountView();

    const medicationInput = wrapper.get(
      "[data-test='schedule-medication'] input",
    );
    await medicationInput.setValue("dipirona");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    await wrapper.get("[role='option']").trigger("mousedown");

    expect((medicationInput.element as HTMLInputElement).value).toBe(
      "Dipirona 1g",
    );
  });

  it("busca residentes somente após digitar 3+ letras e limita a 5 sugestões", async () => {
    vi.useFakeTimers();

    const wrapper = await mountView();

    const residentInput = wrapper.get("[data-test='schedule-resident'] input");

    await residentInput.setValue("jo");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();
    expect(listResidents).not.toHaveBeenCalled();

    await residentInput.setValue("mar");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(listResidents).toHaveBeenCalledWith(1, {
      search: "mar",
      status: "active",
    });

    const options = wrapper.findAll("[role='option']");
    expect(options.length).toBe(5);
  });

  it("pré-preenche o residente a partir de ?resident= na query", async () => {
    getResident.mockResolvedValue({
      id: 2,
      name: "Marilena Pereira",
      room: "102",
    });

    const wrapper = await mountView({ residentQuery: 2 });

    expect(getResident).toHaveBeenCalledWith(2);
    expect(
      (
        wrapper.get("[data-test='schedule-resident'] input").element as HTMLInputElement
      ).value,
    ).toBe("Marilena Pereira");
  });

  it("usa o residente pré-preenchido no submit sem nova busca", async () => {
    vi.useFakeTimers();
    getResident.mockResolvedValue({
      id: 2,
      name: "Marilena Pereira",
      room: "102",
    });

    const wrapper = await mountView({ residentQuery: 2 });
    await typeAndPick(wrapper, "[data-test='schedule-medication']", "losa");
    await wrapper.get("[data-test='schedule-dosage']").setValue("50mg");
    await wrapper.get("[data-test='schedule-route']").setValue("oral");
    await wrapper.get("[data-test='schedule-frequency']").setValue("daily");
    await wrapper.get("[data-test='schedule-start']").setValue("2026-09-05");
    await wrapper.get("[data-test='schedule-first-time']").setValue("08:00");

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledWith(
      2,
      expect.objectContaining({ medication_id: 1 }),
    );
  });

  it("mantém o residente pré-preenchido ao clicar em Criar novo registro", async () => {
    vi.useFakeTimers();
    getResident.mockResolvedValue({
      id: 2,
      name: "Marilena Pereira",
      room: "102",
    });

    const wrapper = await mountView({ residentQuery: 2 });
    await fillRequiredFields(wrapper);

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    await wrapper.find("[data-test='btn-new-schedule']").trigger("click");
    await flushPromises();

    expect(
      (
        wrapper.get("[data-test='schedule-resident'] input").element as HTMLInputElement
      ).value,
    ).toBe("Marilena Pereira");
    expect(
      (
        wrapper.get("[data-test='schedule-medication'] input").element as HTMLInputElement
      ).value,
    ).toBe("");
  });

  it("deixa o residente vazio quando ?resident= é inválido", async () => {
    const wrapper = await mountView({ residentQuery: "abc" });

    expect(getResident).not.toHaveBeenCalled();
    expect(
      (
        wrapper.get("[data-test='schedule-resident'] input").element as HTMLInputElement
      ).value,
    ).toBe("");
  });

  it("exibe estado vazio quando a busca de medicamentos falha", async () => {
    vi.useFakeTimers();
    listMedications.mockRejectedValue(new Error("fail"));

    const wrapper = await mountView();

    const medicationInput = wrapper.get(
      "[data-test='schedule-medication'] input",
    );
    await medicationInput.setValue("losa");
    await vi.advanceTimersByTimeAsync(400);
    await flushPromises();

    expect(wrapper.text()).toContain("Nada encontrado");
  });

  it("renderiza as opções de frequência com valores canônicos", async () => {
    const wrapper = await mountView();

    const frequencySelect = wrapper.get("[data-test='schedule-frequency']");

    expect(frequencySelect.text()).toContain("Uso contínuo (Diário)");
    expect(frequencySelect.text()).toContain("A cada 8 horas");
    expect(frequencySelect.text()).toContain("Dose única");

    const optionValues = frequencySelect
      .findAll("option")
      .map((o) => o.element.value);
    expect(optionValues).toEqual([
      "",
      "sos",
      "daily",
      "every_8h",
      "every_12h",
      "alternate_days",
      "single_dose",
    ]);
  });

  it("renderiza o formulário com as quatro seções", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='schedule-form']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-resident']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-medication']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-dosage']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-route']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-frequency']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-start']").exists()).toBe(true);
    expect(wrapper.find("[data-test='schedule-first-time']").exists()).toBe(
      true,
    );
    expect(wrapper.find("[data-test='schedule-notes']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-submit-schedule']").exists()).toBe(
      true,
    );
    expect(wrapper.text()).toContain("1. Identificação");
    expect(wrapper.text()).toContain("2. Prescrição Técnica");
    expect(wrapper.text()).toContain("3. Agendamento");
    expect(wrapper.text()).toContain("4. Observações Especiais");
  });

  it("alterna para 'Período Determinado' e exibe a duração do tratamento", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);

    await wrapper.find("[data-test='btn-period']").trigger("click");

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-other-date']").exists()).toBe(true);
  });

  it("alterna de volta para 'Uso Contínuo' e oculta a duração", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-period']").trigger("click");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);

    await wrapper.find("[data-test='btn-continuous']").trigger("click");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);
  });

  it("cancela e navega de volta para /medicamentos", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("bloqueia o envio sem preencher os campos obrigatórios", async () => {
    const wrapper = await mountView();

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='schedule-submit-error']").text()).toContain(
      "Selecione um residente.",
    );
  });

  it("submete o formulário e salva o agendamento via API", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();

    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='schedule-notes']").setValue("Tomar em jejum");

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledWith(1, {
      dose_quantity: null,
      medication_id: 1,
      dosage: "50mg",
      route: "oral",
      frequency_type: "fixed",
      interval_hours: 24,
      first_dose_time: "08:00",
      start_date: "2026-09-05",
      end_date: null,
      instructions: "Tomar em jejum",
    });
    expect(router.push).not.toHaveBeenCalled();
    expect(
      toasts.value.some(
        (t) => t.type === "success" && t.message === "Agendamento criado com sucesso!",
      ),
    ).toBe(true);
  });

  it("envia a quantidade e a unidade do medicamento selecionado", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue("1.25");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(createPrescription).toHaveBeenCalledWith(1, expect.objectContaining({
      dose_quantity: 1.25,
      expected_stock_unit: "tablet",
    }));
  });

  it.each(["0", "-1", "0.001"])("rejeita a quantidade inválida %s", async (quantity) => {
    vi.useFakeTimers();
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue(quantity);
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(createPrescription).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='schedule-submit-error']").text()).toContain("quantidade");
  });

  it("ao trocar de unidade limpa a quantidade e avisa", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue("1");
    await typeAndPick(wrapper, "[data-test='schedule-medication']", "dipi");
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).value).toBe("");
    expect(wrapper.text()).toContain("A unidade mudou");
  });

  it("recarrega o medicamento após conflito e exige revisão", async () => {
    vi.useFakeTimers();
    createPrescription.mockRejectedValue({ response: { status: 409, data: { message: "The stock unit changed. Reload the medication and review the quantity." } } });
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue("1");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(getMedication).toHaveBeenCalledWith(1);
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(createPrescription).toHaveBeenCalledTimes(1);
    createPrescription.mockResolvedValue({ id: 99 });
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(createPrescription).toHaveBeenCalledTimes(2);
    expect(createPrescription).toHaveBeenLastCalledWith(1, expect.objectContaining({ dose_quantity: null }));
  });

  it.each(["input", "selection"])("libera a revisão do 409 por %s", async (action) => {
    vi.useFakeTimers();
    createPrescription.mockRejectedValueOnce({ response: { status: 409, data: { message: "The medication data changed. Reload and try again." } } });
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue("1");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    if (action === "input") await wrapper.get("[data-test='dose-quantity']").setValue("2");
    else await typeAndPick(wrapper, "[data-test='schedule-medication']", "dipi");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(createPrescription).toHaveBeenCalledTimes(2);
  });

  it("envia SOS sem intervalo ou horário e desabilita o horário", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='schedule-frequency']").setValue("sos");
    expect((wrapper.get("[data-test='schedule-first-time']").element as HTMLInputElement).disabled).toBe(true);
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    const payload = createPrescription.mock.calls[0][1];
    expect(payload.frequency_type).toBe("sos");
    expect(payload).not.toHaveProperty("interval_hours");
    expect(payload).not.toHaveProperty("first_dose_time");
  });

  it("desabilita quantidade sem medicamento e verifica o limite superior", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).disabled).toBe(true);
    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='dose-quantity']").setValue("100000000");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(createPrescription).not.toHaveBeenCalled();
  });

  it("envia end_date igual a start_date para a frequência 'Dose única'", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();

    await fillRequiredFields(wrapper, { frequency: "single_dose" });

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        frequency_type: "fixed",
        interval_hours: 24,
        start_date: "2026-09-05",
        end_date: "2026-09-05",
      }),
    );
    expect(router.push).not.toHaveBeenCalled();
    expect(
      toasts.value.some(
        (t) =>
          t.type === "success" && t.message === "Agendamento criado com sucesso!",
      ),
    ).toBe(true);
  });

  it("calcula end_date pela duração selecionada no Período Determinado", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();

    await wrapper.find("[data-test='btn-period']").trigger("click");
    await wrapper.find("[data-test='btn-duration-7']").trigger("click");
    await fillRequiredFields(wrapper);

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledWith(
      1,
      expect.objectContaining({
        start_date: "2026-09-05",
        end_date: "2026-09-11",
      }),
    );
    expect(router.push).not.toHaveBeenCalled();
    expect(
      toasts.value.some(
        (t) =>
          t.type === "success" && t.message === "Agendamento criado com sucesso!",
      ),
    ).toBe(true);
  });

  it("traduz a mensagem de erro da API e não navega quando o agendamento falha", async () => {
    vi.useFakeTimers();
    createPrescription.mockRejectedValue({
      response: { data: { message: "Resident not found." } },
    });
    const wrapper = await mountView();

    await fillRequiredFields(wrapper);

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(router.push).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='schedule-submit-error']").exists()).toBe(
      false,
    );
    expect(
      toasts.value.some(
        // A API manda inglês; nada em inglês pode chegar à tela (TASK-600):
        // mensagem sem tradução cai em `errors.api.unknown`.
        (t) => t.type === "error" && t.message === UNKNOWN_ERROR,
      ),
    ).toBe(true);
  });

  it("exibe toast de erro genérico quando a API não retorna mensagem útil", async () => {
    vi.useFakeTimers();
    createPrescription.mockRejectedValue(new Error("boom"));
    const wrapper = await mountView();

    await fillRequiredFields(wrapper);

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(router.push).not.toHaveBeenCalled();
    expect(
      toasts.value.some(
        (t) =>
          t.type === "error" &&
          t.message.includes("Não foi possível criar o agendamento"),
      ),
    ).toBe(true);
  });

  it("não permite submits duplicados enquanto a requisição está em andamento", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();

    await fillRequiredFields(wrapper);

    const form = wrapper.get("[data-test='schedule-form']");
    form.trigger("submit");
    form.trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledTimes(1);
  });

  it("após salvar, desativa Criar Agendamento e 'Criar novo registro' limpa o formulário", async () => {
    vi.useFakeTimers();
    const wrapper = await mountView();

    await fillRequiredFields(wrapper);

    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    const submitBtn = wrapper.get("[data-test='btn-submit-schedule']");
    expect((submitBtn.element as HTMLButtonElement).disabled).toBe(true);
    expect(wrapper.find("[data-test='btn-new-schedule']").exists()).toBe(true);

    await wrapper.find("[data-test='btn-new-schedule']").trigger("click");
    await flushPromises();

    expect(
      (
        wrapper.get("[data-test='schedule-resident'] input").element as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        wrapper.get("[data-test='schedule-medication'] input").element as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        wrapper.get("[data-test='schedule-dosage']").element as HTMLInputElement
      ).value,
    ).toBe("");
    expect(
      (
        wrapper.get("[data-test='btn-submit-schedule']").element as HTMLButtonElement
      ).disabled,
    ).toBe(false);
    expect(wrapper.find("[data-test='btn-new-schedule']").exists()).toBe(false);

    await fillRequiredFields(wrapper);
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(createPrescription).toHaveBeenCalledTimes(2);
  });

  it("gerencia o grupo de rotas 'Recentemente utilizadas' por usuário sem duplicar e limitado a 5 itens", async () => {
    localStorage.clear();
    const wrapper = await mountView();

    const routeSelect = wrapper.get("[data-test='schedule-route']");

    // Inicialmente não há optgroup de recentes
    expect(wrapper.find("[data-test='recent-routes-group']").exists()).toBe(false);

    // 1. Seleciona oftálmica
    await routeSelect.setValue("ophthalmic");
    await routeSelect.trigger("change");

    expect(wrapper.find("[data-test='recent-routes-group']").exists()).toBe(true);
    let recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual(["ophthalmic"]);

    // 2. Seleciona oral -> topo fica oral, depois oftálmica
    await routeSelect.setValue("oral");
    await routeSelect.trigger("change");

    recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual(["oral", "ophthalmic"]);

    // 3. Seleciona intravenosa -> intravenosa, oral, oftálmica
    await routeSelect.setValue("intravenous");
    await routeSelect.trigger("change");

    recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual(["intravenous", "oral", "ophthalmic"]);

    // 4. Seleciona tópica e inalatória (total 5)
    await routeSelect.setValue("topical");
    await routeSelect.trigger("change");
    await routeSelect.setValue("inhalation");
    await routeSelect.trigger("change");

    recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual([
      "inhalation",
      "topical",
      "intravenous",
      "oral",
      "ophthalmic",
    ]);

    // 5. Seleciona uma 6ª via (nasal) -> o mais antigo (ophthalmic) sai, mantendo limite de 5
    await routeSelect.setValue("nasal");
    await routeSelect.trigger("change");

    recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual([
      "nasal",
      "inhalation",
      "topical",
      "intravenous",
      "oral",
    ]);

    // 6. Seleciona oral novamente -> não duplica e volta para o topo
    await routeSelect.setValue("oral");
    await routeSelect.trigger("change");

    recentOptions = wrapper
      .findAll("[data-test='recent-routes-group'] option")
      .map((o) => (o.element as HTMLOptionElement).value);
    expect(recentOptions).toEqual([
      "oral",
      "nasal",
      "inhalation",
      "topical",
      "intravenous",
    ]);
  });
});

