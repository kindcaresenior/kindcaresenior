import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createRouter, createWebHistory } from "vue-router";
import { createPinia, setActivePinia } from "pinia";
import { useToast } from "@/shared/composables/useToast";

const getPrescription = vi.fn();
const updatePrescription = vi.fn();

vi.mock("../api", () => ({
  getPrescription: (...args: unknown[]) => getPrescription(...args),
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

    const medicationChip = wrapper.get("[data-test='schedule-medication-readonly']");
    expect(medicationChip.text()).toContain("Losartana 50mg");
    expect(medicationChip.text()).toContain("50 mg / comp");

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