import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { useToast } from "@/shared/composables/useToast";
import AutocompleteInput from "@/shared/components/AutocompleteInput.vue";

const getPrescription = vi.fn();
const getMedication = vi.fn();
const updatePrescription = vi.fn();

vi.mock("../api", () => ({
  getPrescription: (...args: unknown[]) => getPrescription(...args),
  getMedication: (...args: unknown[]) => getMedication(...args),
  updatePrescription: (...args: unknown[]) => updatePrescription(...args),
}));

import ScheduleEditView from "../views/ScheduleEditView.vue";

// Mensagem da API sem tradução: `errors.api.unknown` é o fallback e garante
// que nenhum texto em inglês vaze para a tela (TASK-600).
const UNKNOWN_ERROR = "Não foi possível concluir a operação.";

const prescriptionFixture = {
  id: 12,
  resident_id: 3,
  medication_id: 7,
  author_id: 1,
  prescribing_doctor: null,
  dosage: "50mg",
  route: "oral",
  frequency_type: "fixed",
  interval_hours: 8,
  first_dose_time: "08:00",
  frequency_times: ["08:00", "16:00", "00:00"],
  start_date: "2026-09-05T00:00:00.000000Z",
  end_date: "2026-09-11T00:00:00.000000Z",
  instructions: "Tomar em jejum",
  status: "active",
  created_at: null,
  updated_at: null,
  deleted_at: null,
  medication: {
    id: 7,
    name: "Losartana 50mg",
    form: "oral",
    dosage: "50 mg / comp",
  },
  resident: { id: 3, name: "João Silva", room: "101" },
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
        path: "/medicamentos/agendamento/:residentId/:id/editar",
        name: "medication-schedule-edit",
        component: ScheduleEditView,
      },
    ],
  });

describe("ScheduleEditView", () => {
  let router: ReturnType<typeof createTestRouter>;
  const { toasts } = useToast();

  beforeEach(async () => {
    setActivePinia(createPinia());
    toasts.value = [];
    localStorage.clear();
    router = createTestRouter();
    vi.spyOn(router, "push");
    await router.push("/medicamentos/agendamento/3/12/editar");
    await router.isReady();
    getPrescription.mockReset();
    getPrescription.mockResolvedValue({ ...prescriptionFixture });
    getMedication.mockReset();
    getMedication.mockResolvedValue({ stock_unit: "tablet" });
    updatePrescription.mockReset();
    updatePrescription.mockResolvedValue({ ...prescriptionFixture });
  });

  async function mountView() {
    const wrapper = mount(ScheduleEditView, {
      global: { plugins: [router] },
    });
    await flushPromises();
    return wrapper;
  }

  it("exibe o título de edição e carrega os dados do agendamento no formulário", async () => {
    const wrapper = await mountView();

    expect(wrapper.get("[data-test='page-title']").text()).toBe("Editar Agendamento");
    expect(getPrescription).toHaveBeenCalledWith(3, 12);

    const residentChip = wrapper.get("[data-test='schedule-resident-readonly']");
    expect(residentChip.text()).toContain("João Silva");
    expect(residentChip.text()).toContain("Quarto 101");

    expect((wrapper.get("[data-test='schedule-medication-search'] input").element as HTMLInputElement).value).toBe("Losartana 50mg");
    expect(wrapper.get("[data-test='schedule-medication-detail']").text()).toContain("50 mg / comp");

    expect(
      (wrapper.get("[data-test='schedule-dosage']").element as HTMLInputElement).value,
    ).toBe("50mg");
    expect(
      (wrapper.get("[data-test='schedule-route']").element as HTMLSelectElement).value,
    ).toBe("oral");
    expect(
      (wrapper.get("[data-test='schedule-frequency']").element as HTMLSelectElement).value,
    ).toBe("every_8h");
    expect(
      (wrapper.get("[data-test='schedule-start']").element as HTMLInputElement).value,
    ).toBe("2026-09-05");
    expect(
      (wrapper.get("[data-test='schedule-first-time']").element as HTMLInputElement).value,
    ).toBe("08:00");
    expect(
      (wrapper.get("[data-test='schedule-notes']").element as HTMLTextAreaElement).value,
    ).toBe("Tomar em jejum");
  });

  it("carrega e envia a quantidade na unidade do medicamento", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, dose_quantity: 1.25 });
    const wrapper = await mountView();
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).value).toBe("1.25");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(updatePrescription).toHaveBeenCalledWith(3, 12, expect.objectContaining({
      dose_quantity: 1.25,
      expected_stock_unit: "tablet",
    }));
  });

  it("mantém a quantidade para a mesma unidade e limpa ao mudar a unidade", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, dose_quantity: 2 });
    const wrapper = await mountView();
    const selector = wrapper.getComponent(AutocompleteInput);
    selector.vm.$emit("select", { id: 8, name: "Outro", stock_unit: "tablet" });
    await wrapper.vm.$nextTick();
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).value).toBe("2");
    selector.vm.$emit("select", { id: 9, name: "Xarope", stock_unit: "ml" });
    await wrapper.vm.$nextTick();
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).value).toBe("");
    expect(wrapper.text()).toContain("A unidade mudou");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(updatePrescription).toHaveBeenCalledWith(3, 12, expect.objectContaining({ medication_id: 9, dose_quantity: null }));
  });

  it("abre sem unidade e preserva quantidade omitindo-a do PUT", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, dose_quantity: 2 });
    getMedication.mockRejectedValue(new Error("unavailable"));
    const wrapper = await mountView();
    expect(wrapper.find("[data-test='schedule-form']").exists()).toBe(true);
    expect((wrapper.get("[data-test='dose-quantity']").element as HTMLInputElement).disabled).toBe(true);
    expect(wrapper.text()).toContain("Não foi possível carregar a unidade");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    const payload = updatePrescription.mock.calls[0][2];
    expect(payload).not.toHaveProperty("dose_quantity");
    expect(payload).not.toHaveProperty("expected_stock_unit");
  });

  it("ao trocar medicamento depois de falha de unidade permite revisar quantidade", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, dose_quantity: 2 });
    getMedication.mockRejectedValue(new Error("unavailable"));
    const wrapper = await mountView();
    wrapper.getComponent(AutocompleteInput).vm.$emit("select", { id: 8, name: "Outro", stock_unit: "ml", form: "oral" });
    await wrapper.vm.$nextTick();
    const field = wrapper.get("[data-test='dose-quantity']");
    expect((field.element as HTMLInputElement).disabled).toBe(false);
    expect((field.element as HTMLInputElement).value).toBe("");
    await field.setValue("3");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(updatePrescription).toHaveBeenCalledWith(3, 12, expect.objectContaining({ medication_id: 8, dose_quantity: 3, expected_stock_unit: "ml" }));
  });

  it("permite salvar sem quantidade após reconhecer o 409", async () => {
    updatePrescription.mockRejectedValueOnce({ response: { status: 409, data: { message: "The medication data changed. Reload and try again." } } });
    const wrapper = await mountView();
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(updatePrescription).toHaveBeenCalledTimes(1);
    expect(wrapper.text()).toContain("A unidade mudou");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(updatePrescription).toHaveBeenCalledTimes(2);
    expect(updatePrescription.mock.calls[1][2].dose_quantity).toBeNull();
  });

  it.each(["input", "selection"])("libera a revisão do 409 por %s na edição", async (action) => {
    updatePrescription.mockRejectedValueOnce({ response: { status: 409, data: { message: "The medication data changed. Reload and try again." } } });
    const wrapper = await mountView();
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    if (action === "input") await wrapper.get("[data-test='dose-quantity']").setValue("2");
    else {
      wrapper.getComponent(AutocompleteInput).vm.$emit("select", { id: 8, name: "Outro", stock_unit: "tablet" });
      await wrapper.vm.$nextTick();
    }
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    await flushPromises();
    expect(updatePrescription).toHaveBeenCalledTimes(2);
  });

  it("carrega SOS e envia intervalo e horário nulos", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, frequency_type: "sos", interval_hours: null, first_dose_time: null });
    const wrapper = await mountView();
    expect((wrapper.get("[data-test='schedule-frequency']").element as HTMLSelectElement).value).toBe("sos");
    expect((wrapper.get("[data-test='schedule-first-time']").element as HTMLInputElement).disabled).toBe(true);
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(updatePrescription).toHaveBeenCalledWith(3, 12, expect.objectContaining({ frequency_type: "sos", interval_hours: null, first_dose_time: null }));
  });

  it("atualiza o detalhe e envia a quantidade ao trocar para a mesma unidade", async () => {
    getPrescription.mockResolvedValue({ ...prescriptionFixture, dose_quantity: 2 });
    const wrapper = await mountView();
    wrapper.getComponent(AutocompleteInput).vm.$emit("select", { id: 8, name: "Outro", stock_unit: "tablet", dosage: "20 mg", form: "oral" });
    await wrapper.vm.$nextTick();
    expect(wrapper.get("[data-test='schedule-medication-detail']").text()).toContain("20 mg");
    expect(wrapper.get("[data-test='schedule-medication-detail']").text()).not.toContain("50 mg / comp");
    await wrapper.get("[data-test='schedule-form']").trigger("submit");
    expect(updatePrescription).toHaveBeenCalledWith(3, 12, expect.objectContaining({ medication_id: 8, dose_quantity: 2, expected_stock_unit: "tablet" }));
  });

  it("pré-seleciona 'Período Determinado' e a duração de 7 dias quando end_date é calculável", async () => {
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);
    expect(
      wrapper.get("[data-test='btn-duration-7']").classes(),
    ).toContain("border-primary");
    expect(wrapper.find("[data-test='other-date']").exists()).toBe(false);
  });

  it("pré-seleciona 'Dose única' quando end_date é igual a start_date", async () => {
    getPrescription.mockResolvedValue({
      ...prescriptionFixture,
      interval_hours: 24,
      start_date: "2026-09-05T00:00:00.000000Z",
      end_date: "2026-09-05T00:00:00.000000Z",
    });
    const wrapper = await mountView();

    expect(
      (wrapper.get("[data-test='schedule-frequency']").element as HTMLSelectElement).value,
    ).toBe("single_dose");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);
  });

  it("pré-seleciona 'Uso Contínuo' (daily) sem duração quando end_date é nulo", async () => {
    getPrescription.mockResolvedValue({
      ...prescriptionFixture,
      interval_hours: 24,
      end_date: null,
    });
    const wrapper = await mountView();

    expect(
      (wrapper.get("[data-test='schedule-frequency']").element as HTMLSelectElement).value,
    ).toBe("daily");
    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(false);
  });

  it("usa 'Outra data' quando end_date não corresponde a uma duração predefinida", async () => {
    getPrescription.mockResolvedValue({
      ...prescriptionFixture,
      interval_hours: 24,
      end_date: "2026-09-20T00:00:00.000000Z",
    });
    const wrapper = await mountView();

    expect(wrapper.find("[data-test='duration-row']").exists()).toBe(true);
    expect(wrapper.find("[data-test='other-date']").exists()).toBe(true);
    expect(
      (wrapper.get("[data-test='other-date']").element as HTMLInputElement).value,
    ).toBe("2026-09-20");
  });

  it("normaliza first_dose_time com segundos da API para H:i", async () => {
    getPrescription.mockResolvedValue({
      ...prescriptionFixture,
      first_dose_time: "15:00:00",
    });
    const wrapper = await mountView();

    expect(
      (wrapper.get("[data-test='schedule-first-time']").element as HTMLInputElement).value,
    ).toBe("15:00");

    await wrapper.find("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(updatePrescription).toHaveBeenCalledWith(
      3,
      12,
      expect.objectContaining({ first_dose_time: "15:00" }),
    );
  });

  it("exibe estado de loading enquanto o agendamento é carregado", async () => {
    let resolveGet!: (value: typeof prescriptionFixture) => void;
    getPrescription.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveGet = resolve;
        }),
    );

    const wrapper = await mountView();
    expect(wrapper.find("[data-test='schedule-edit-loading']").exists()).toBe(true);

    resolveGet({ ...prescriptionFixture });
    await flushPromises();

    expect(wrapper.find("[data-test='schedule-edit-loading']").exists()).toBe(false);
    expect(wrapper.find("[data-test='schedule-form']").exists()).toBe(true);
  });

  it("exibe estado de erro quando o carregamento do agendamento falha", async () => {
    getPrescription.mockRejectedValue({
      response: { data: { message: "Prescription not found." } },
    });

    const wrapper = await mountView();

    expect(wrapper.find("[data-test='schedule-form']").exists()).toBe(false);
    expect(wrapper.get("[data-test='schedule-edit-load-error']").text()).toBe(
      UNKNOWN_ERROR,
    );
  });

  it("salva as alterações via updatePrescription, permanece na tela e mostra toast de sucesso", async () => {
    const wrapper = await mountView();

    await wrapper
      .find("[data-test='schedule-dosage']")
      .setValue("50mg (alterado)");
    await wrapper.find("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(updatePrescription).toHaveBeenCalledWith(3, 12, {
      dose_quantity: null,
      medication_id: 7,
      dosage: "50mg (alterado)",
      route: "oral",
      frequency_type: "fixed",
      interval_hours: 8,
      first_dose_time: "08:00",
      start_date: "2026-09-05",
      end_date: "2026-09-11",
      instructions: "Tomar em jejum",
    });
    expect(router.push).not.toHaveBeenCalledWith("/medicamentos");
    expect(router.currentRoute.value.path).toBe(
      "/medicamentos/agendamento/3/12/editar",
    );
    expect(
      toasts.value.some(
        (t) =>
          t.type === "success" &&
          t.message === "Agendamento atualizado com sucesso!",
      ),
    ).toBe(true);
    expect(
      (wrapper.get("[data-test='btn-submit-schedule']").element as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("traduz a mensagem de erro da API quando a atualização falha", async () => {
    updatePrescription.mockRejectedValue({
      response: { data: { message: "Prescription end date invalid." } },
    });
    const wrapper = await mountView();

    await wrapper.find("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(
      toasts.value.some(
        (t) => t.type === "error" && t.message === UNKNOWN_ERROR,
      ),
    ).toBe(true);
    expect(
      (wrapper.get("[data-test='btn-submit-schedule']").element as HTMLButtonElement).disabled,
    ).toBe(false);
  });

  it("mostra toast de erro genérico quando a API não retorna mensagem útil", async () => {
    updatePrescription.mockRejectedValue(new Error("boom"));
    const wrapper = await mountView();

    await wrapper.find("[data-test='schedule-form']").trigger("submit");
    await flushPromises();

    expect(
      toasts.value.some(
        (t) =>
          t.type === "error" &&
          t.message.includes("Não foi possível atualizar o agendamento"),
      ),
    ).toBe(true);
  });

  it("não permite submits duplicados enquanto a requisição está em andamento", async () => {
    const wrapper = await mountView();

    const form = wrapper.get("[data-test='schedule-form']");
    form.trigger("submit");
    form.trigger("submit");
    await flushPromises();

    expect(updatePrescription).toHaveBeenCalledTimes(1);
  });
});
