import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter, RouterView } from "vue-router";
import { setTestLocale } from "@/test/i18n";
import { useToast } from "@/shared/composables/useToast";
import type { Resident } from "@/modules/residentes/api";
import type { NutritionalPrescription } from "../api";

const getResident = vi.fn();
const listNutritionalPrescriptions = vi.fn();
const createNutritionalPrescription = vi.fn();
const getNutritionalPrescription = vi.fn();
const getSystemToday = vi.fn();

vi.mock("@/modules/residentes/api", () => ({
  getResident: (...args: unknown[]) => getResident(...args),
}));

vi.mock("../api", () => ({
  listNutritionalPrescriptions: (...args: unknown[]) =>
    listNutritionalPrescriptions(...args),
  createNutritionalPrescription: (...args: unknown[]) =>
    createNutritionalPrescription(...args),
  getNutritionalPrescription: (...args: unknown[]) =>
    getNutritionalPrescription(...args),
  getSystemToday: (...args: unknown[]) => getSystemToday(...args),
}));

import PrescriptionCreateView from "../views/PrescriptionCreateView.vue";

const makeResident = (id: number, name: string): Resident => ({
  id,
  name,
  birth_date: "1948-03-12",
  cpf: null,
  admission_date: "2025-06-01",
  discharge_date: null,
  room: `20${id}`,
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
});

const activePrescription = (id: number): NutritionalPrescription => ({
  id,
  facility_id: 1,
  resident_id: 7,
  dietitian_id: 3,
  diet_type: "pureed",
  route: "oral",
  thickening_level: "level_2",
  caloric_target_kcal: 1500,
  hydration_target_ml: 1600,
  valid_from: "2026-09-01T00:00:00.000000Z",
  valid_until: null,
  is_active: true,
  notes: null,
  created_at: "2026-09-01T10:00:00.000000Z",
});

const page = (items: NutritionalPrescription[]) => ({
  items,
  currentPage: 1,
  perPage: 15,
  lastPage: 1,
  total: items.length,
});

enableAutoUnmount(afterEach);

// Another session's prescription, distinguishable from `activePrescription(12)`.
const replacedPrescription = (): NutritionalPrescription => ({
  ...activePrescription(55),
  diet_type: "soft",
  valid_from: "2026-11-20T00:00:00.000000Z",
});
const REPLACED_MESSAGE =
  "A prescrição ativa do residente mudou. Salvar agora encerrará a prescrição ativa atual: Mole, vigente desde 20/11/2026.";

const CONFIRM_MESSAGE =
  "Atenção: Salvar esta nova prescrição encerrará a prescrição ativa anterior do residente.";

describe("PrescriptionCreateView", () => {
  const { toasts } = useToast();

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", component: { template: "<div />" } },
      {
        path: "/nutrition/clinical",
        name: "nutrition-prescription-new",
        component: { template: "<div data-test='clinical-page'>clinical</div>" },
      },
      {
        path: "/nutrition/clinical/residents/:residentId/prescriptions/new",
        name: "nutrition-prescription-create",
        component: PrescriptionCreateView,
      },
      {
        path: "/nutrition/clinical/residents/:residentId/prescriptions/:prescriptionId(\\d+)?",
        name: "nutrition-prescription-view",
        component: { template: "<div data-test='view-page'>view</div>" },
      },
    ],
  });

  const createPath = (id: number) =>
    `/nutrition/clinical/residents/${id}/prescriptions/new`;

  beforeEach(async () => {
    toasts.value = [];
    getResident
      .mockReset()
      .mockImplementation(async (id: number) => makeResident(id, `Residente ${id}`));
    listNutritionalPrescriptions.mockReset().mockResolvedValue(page([]));
    createNutritionalPrescription
      .mockReset()
      .mockResolvedValue({ id: 99, is_active: true });
    getNutritionalPrescription.mockReset();
    getSystemToday.mockReset().mockResolvedValue("2026-11-26");
    await router.push("/");
  });

  async function mountAt(id: number | string = 7) {
    await router.push(typeof id === "number" ? createPath(id) : id);
    const wrapper = mount({ components: { RouterView }, template: "<RouterView />" }, {
      global: { plugins: [router] },
    });
    await flushPromises();
    return wrapper;
  }

  type Wrapper = Awaited<ReturnType<typeof mountAt>>;

  async function fillToLastStep(wrapper: Wrapper) {
    await wrapper.find("[data-test='field-caloric']").setValue(1800);
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-0']").setValue("12:30");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-item-0']").trigger("click");
    await wrapper
      .find("[data-test='item-description-0-0']")
      .setValue("Frango desfiado");
  }

  async function save(wrapper: Wrapper) {
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();
  }

  it("carrega o residente e a prescrição ativa e mostra o cabeçalho", async () => {
    listNutritionalPrescriptions.mockResolvedValue(page([activePrescription(12)]));
    const wrapper = await mountAt();

    expect(getResident).toHaveBeenCalledWith(7);
    expect(listNutritionalPrescriptions).toHaveBeenCalledWith({
      resident_id: 7,
      is_active: true,
    });
    expect(wrapper.find("[data-test='wizard-title']").text()).toBe(
      "Nova Prescrição Dietética",
    );
    const header = wrapper.find("[data-test='wizard-resident']").text();
    expect(header).toContain("Residente 7");
    expect(header).toContain("Quarto 207");
    expect(header).toMatch(/\d+ anos/);
    expect(wrapper.find("[data-test='wizard-back-link']").text()).toContain(
      "Voltar para a Visão Clínica",
    );
    expect(wrapper.find("[data-test='context-will-close']").exists()).toBe(true);
  });

  it("usa o dia da API como vigência inicial e como max, com o relógio do navegador em outro dia", async () => {
    for (const [browserNow, apiDay] of [
      ["2026-11-25T12:00:00", "2026-11-26"],
      ["2026-11-27T12:00:00", "2026-11-26"],
    ]) {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date(browserNow));
      getSystemToday.mockResolvedValue(apiDay);
      const wrapper = await mountAt();

      const field = wrapper.find("[data-test='field-valid-from']");
      expect((field.element as HTMLInputElement).value).toBe(apiDay);
      expect(field.attributes("max")).toBe(apiDay);
      wrapper.unmount();
      vi.useRealTimers();
    }
  });

  it("não avança da etapa 1 com vigência futura e avança com o dia de referência", async () => {
    const wrapper = await mountAt();

    await wrapper.find("[data-test='field-valid-from']").setValue("2026-11-27");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "A vigência não pode começar no futuro.",
    );
    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);

    await wrapper.find("[data-test='field-valid-from']").setValue("2026-11-26");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(false);
  });

  it("mostra o erro da carga com tentar novamente quando o dia de referência falha", async () => {
    getSystemToday
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValue("2026-11-26");
    const wrapper = await mountAt();

    expect(wrapper.find("[data-test='wizard-load-error']").exists()).toBe(true);
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(false);

    await wrapper.find("[data-test='wizard-retry']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(true);
  });

  it("mostra o erro da carga e permite tentar novamente", async () => {
    getResident
      .mockRejectedValueOnce(new Error("network down"))
      .mockImplementation(async (id: number) => makeResident(id, "Maria"));
    const wrapper = await mountAt();

    expect(wrapper.find("[data-test='wizard-load-error']").text()).toContain(
      "Não foi possível carregar o residente.",
    );
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(false);

    await wrapper.find("[data-test='wizard-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='wizard-load-error']").exists()).toBe(false);
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(true);
  });

  it("salva sem confirmação quando não há prescrição ativa e volta para a Visão Clínica", async () => {
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);
    await save(wrapper);

    expect(wrapper.find("[data-test='confirm-action']").exists()).toBe(false);
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(createNutritionalPrescription).toHaveBeenCalledWith({
      resident_id: 7,
      diet_type: "soft",
      route: "oral",
      thickening_level: "none",
      caloric_target_kcal: 1800,
      hydration_target_ml: null,
      valid_from: "2026-11-26",
      notes: null,
      meals: [
        {
          meal_type: "lunch",
          scheduled_time: "12:30",
          caregiver_instructions: null,
          items: [
            {
              item_description: "Frango desfiado",
              preparation_notes: null,
              is_substitution: false,
            },
          ],
        },
      ],
    });
    expect(
      toasts.value.some(
        (toast) =>
          toast.type === "success" &&
          toast.message === "Prescrição criada com sucesso.",
      ),
    ).toBe(true);
    // Depois de salvar sai sem perguntar.
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(false);
  });

  it("com prescrição ativa pede a confirmação antes do POST", async () => {
    listNutritionalPrescriptions.mockResolvedValue(page([activePrescription(12)]));
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);
    await save(wrapper);

    expect(wrapper.text()).toContain(CONFIRM_MESSAGE);
    expect(createNutritionalPrescription).not.toHaveBeenCalled();

    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
  });

  it("se a ativa mudou entre a carga e o envio, atualiza o contexto, pede confirmação e não envia", async () => {
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);

    // Outra sessão criou uma prescrição ativa depois da carga.
    listNutritionalPrescriptions.mockResolvedValue(page([replacedPrescription()]));
    await save(wrapper);

    expect(listNutritionalPrescriptions).toHaveBeenCalledTimes(2);
    expect(wrapper.text()).toContain(REPLACED_MESSAGE);
    expect(createNutritionalPrescription).not.toHaveBeenCalled();

    // Contexto da etapa 1 reflete a ativa atual.
    await wrapper.find("[data-test='cancel-action']").trigger("click");
    await wrapper.find("[data-test='wizard-step-1']").trigger("click");
    expect(wrapper.find("[data-test='context-will-close']").exists()).toBe(true);
  });

  it("se a ativa sumiu entre a carga e o envio, pede confirmação com aviso próprio", async () => {
    listNutritionalPrescriptions.mockResolvedValueOnce(page([activePrescription(12)]));
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);

    listNutritionalPrescriptions.mockResolvedValue(page([]));
    await save(wrapper);

    expect(wrapper.text()).toContain("A prescrição ativa do residente mudou");
    expect(createNutritionalPrescription).not.toHaveBeenCalled();
  });

  it("se a ativa mudou com o diálogo aberto, confirmar consulta de novo, atualiza e não envia", async () => {
    listNutritionalPrescriptions.mockResolvedValue(page([activePrescription(12)]));
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);
    await save(wrapper);
    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(true);

    expect(wrapper.text()).toContain(CONFIRM_MESSAGE);

    // Outra sessão criou uma prescrição enquanto o diálogo estava aberto.
    listNutritionalPrescriptions.mockResolvedValue(page([replacedPrescription()]));
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(createNutritionalPrescription).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(true);
    // A nova confirmação mostra a prescrição que será encerrada agora.
    expect(wrapper.text()).toContain(REPLACED_MESSAGE);
    expect(wrapper.text()).not.toContain(CONFIRM_MESSAGE);

    // Confirmar de novo, agora com o contexto atual, envia.
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
  });

  it("bloqueia os campos durante a consulta antes do POST e envia o rascunho como estava", async () => {
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);

    let resolveCheck: (value: ReturnType<typeof page>) => void = () => {};
    listNutritionalPrescriptions.mockImplementationOnce(
      () => new Promise((resolve) => (resolveCheck = resolve)),
    );
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();

    expect(
      wrapper.find("[data-test='wizard-fields']").attributes("disabled"),
    ).toBeDefined();
    expect(
      wrapper.find("[data-test='item-description-0-0']").element.matches(":disabled"),
    ).toBe(true);

    resolveCheck(page([]));
    await flushPromises();
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(
      createNutritionalPrescription.mock.calls[0][0].meals[0].items[0].item_description,
    ).toBe("Frango desfiado");
  });

  it("a consulta antes do POST que termina com “Descartar alterações?” aberto não envia", async () => {
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);

    let resolveCheck: (value: ReturnType<typeof page>) => void = () => {};
    listNutritionalPrescriptions.mockImplementationOnce(
      () => new Promise((resolve) => (resolveCheck = resolve)),
    );
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();

    const navigation = router.push("/nutrition/clinical");
    await flushPromises();
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);

    // A consulta termina enquanto a pessoa ainda decide.
    resolveCheck(page([]));
    await flushPromises();
    expect(createNutritionalPrescription).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);

    // Ficar na página: o rascunho continua e "Salvar" funciona de novo.
    await wrapper
      .find("[data-test='leave-confirm'] [data-test='cancel-action']")
      .trigger("click");
    await navigation;
    await flushPromises();
    expect(router.currentRoute.value.path).toBe(createPath(7));
    expect(
      wrapper.find("[data-test='item-description-0-0']").element.matches(":disabled"),
    ).toBe(false);

    await save(wrapper);
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
  });

  it("com o POST em andamento, sair é adiado até a resposta, que volta para a Visão Clínica", async () => {
    const wrapper = await mountAt();
    await fillToLastStep(wrapper);

    let resolvePost: (value: unknown) => void = () => {};
    createNutritionalPrescription.mockImplementationOnce(
      () => new Promise((resolve) => (resolvePost = resolve)),
    );
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);

    await router.push(createPath(8));
    await flushPromises();
    expect(router.currentRoute.value.path).toBe(createPath(7));
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(false);

    resolvePost({ id: 99, is_active: true });
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
  });

  it("trocar de residente com a consulta antes do POST pendente não envia o rascunho de A", async () => {
    const wrapper = await mountAt(7);
    await fillToLastStep(wrapper);

    let resolveCheck: (value: ReturnType<typeof page>) => void = () => {};
    listNutritionalPrescriptions.mockImplementationOnce(
      () => new Promise((resolve) => (resolveCheck = resolve)),
    );
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();

    const navigation = router.push(createPath(8));
    await flushPromises();
    await wrapper
      .find("[data-test='leave-confirm'] [data-test='confirm-action']")
      .trigger("click");
    await navigation;
    await flushPromises();

    resolveCheck(page([]));
    await flushPromises();

    expect(createNutritionalPrescription).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain("Residente 8");
    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);
  });

  it("trocar de residente com o diálogo de encerramento aberto descarta a tentativa de A", async () => {
    listNutritionalPrescriptions.mockResolvedValue(page([activePrescription(12)]));
    const wrapper = await mountAt(7);
    await fillToLastStep(wrapper);
    await save(wrapper);
    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(true);

    const navigation = router.push(createPath(8));
    await flushPromises();
    await wrapper
      .find("[data-test='leave-confirm'] [data-test='confirm-action']")
      .trigger("click");
    await navigation;
    await flushPromises();

    expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);
    expect(createNutritionalPrescription).not.toHaveBeenCalled();
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain("Residente 8");
  });

  it("sair com alterações pede confirmação; cancelar mantém a página e o rascunho", async () => {
    const wrapper = await mountAt();
    await wrapper.find("[data-test='field-caloric']").setValue(1800);

    const navigation = router.push("/nutrition/clinical");
    await flushPromises();
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);

    await wrapper.find("[data-test='cancel-action']").trigger("click");
    await navigation;
    await flushPromises();
    expect(router.currentRoute.value.path).toBe(createPath(7));
    expect(
      (wrapper.find("[data-test='field-caloric']").element as HTMLInputElement)
        .value,
    ).toBe("1800");

    const second = router.push("/nutrition/clinical");
    await flushPromises();
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await second;
    await flushPromises();
    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
  });

  it("sair sem alterações não pede confirmação", async () => {
    const wrapper = await mountAt();

    await router.push("/nutrition/clinical");
    await flushPromises();

    expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(false);
  });

  it("troca de residente na URL com alterações: cancelar mantém A e o rascunho", async () => {
    const wrapper = await mountAt(7);
    await wrapper.find("[data-test='field-caloric']").setValue(1800);

    const navigation = router.push(createPath(8));
    await flushPromises();
    expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);

    await wrapper.find("[data-test='cancel-action']").trigger("click");
    await navigation;
    await flushPromises();

    expect(router.currentRoute.value.params.residentId).toBe("7");
    expect(getResident).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain(
      "Residente 7",
    );
    expect(
      (wrapper.find("[data-test='field-caloric']").element as HTMLInputElement)
        .value,
    ).toBe("1800");
  });

  it("troca de residente na URL com alterações: confirmar carrega B com o rascunho vazio", async () => {
    const wrapper = await mountAt(7);
    await wrapper.find("[data-test='field-caloric']").setValue(1800);

    const navigation = router.push(createPath(8));
    await flushPromises();
    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await navigation;
    await flushPromises();

    expect(getResident).toHaveBeenLastCalledWith(8);
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain(
      "Residente 8",
    );
    expect(
      (wrapper.find("[data-test='field-caloric']").element as HTMLInputElement)
        .value,
    ).toBe("");
    expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);
  });

  it("descarta a resposta atrasada do residente anterior", async () => {
    let resolveA: (resident: Resident) => void = () => {};
    getResident.mockImplementation((id: number) =>
      id === 7
        ? new Promise<Resident>((resolve) => {
            resolveA = resolve;
          })
        : Promise.resolve(makeResident(id, `Residente ${id}`)),
    );

    await router.push(createPath(7));
    const wrapper = mount({ components: { RouterView }, template: "<RouterView />" }, {
      global: { plugins: [router] },
    });
    await flushPromises();
    expect(wrapper.find("[data-test='wizard-loading']").exists()).toBe(true);

    // Sem alterações: a troca é aceita direto, enquanto A ainda carrega.
    await router.push(createPath(8));
    await flushPromises();
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain(
      "Residente 8",
    );

    resolveA(makeResident(7, "Residente 7"));
    await flushPromises();
    expect(wrapper.find("[data-test='wizard-resident']").text()).toContain(
      "Residente 8",
    );
    expect(wrapper.find("[data-test='wizard-resident']").text()).not.toContain(
      "Residente 7",
    );
  });

  it("remove somente a refeição escolhida e preserva os dados da outra", async () => {
    const wrapper = await mountAt();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='field-diet-type']").setValue("soft");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-0']").setValue("breakfast");
    await wrapper.find("[data-test='meal-time-0']").setValue("08:00");
    await wrapper.find("[data-test='add-meal']").trigger("click");
    await wrapper.find("[data-test='meal-type-1']").setValue("lunch");
    await wrapper.find("[data-test='meal-time-1']").setValue("12:30");

    await wrapper.findAll("[data-test^='remove-meal-']")[0].trigger("click");

    expect(wrapper.findAll("[data-test='meal-row']")).toHaveLength(1);
    expect(
      (wrapper.find("[data-test='meal-type-0']").element as HTMLSelectElement)
        .value,
    ).toBe("lunch");
  });

  it("traduz o erro da etapa no idioma atual, mesmo após trocar o idioma", async () => {
    const wrapper = await mountAt();

    await wrapper.find("[data-test='wizard-next']").trigger("click");
    await wrapper.find("[data-test='wizard-next']").trigger("click");
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "Selecione o tipo de dieta.",
    );

    setTestLocale("en");
    await flushPromises();
    expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
      "Select the diet type.",
    );
  });
  describe("indicador de etapas", () => {
    const states = (wrapper: Wrapper) =>
      [1, 2, 3, 4].map((n) => {
        const el = wrapper.find(`[data-test='wizard-step-${n}']`);
        return {
          disabled: el.attributes("disabled") !== undefined,
          current: el.attributes("aria-current") === "step",
        };
      });

    it("marca a etapa atual com aria-current e só habilita até ela", async () => {
      const wrapper = await mountAt();
      expect(states(wrapper)).toEqual([
        { disabled: false, current: true },
        { disabled: true, current: false },
        { disabled: true, current: false },
        { disabled: true, current: false },
      ]);
      expect(wrapper.find("[data-test='wizard-step-indicator']").classes()).toContain(
        "sr-only",
      );
      expect(wrapper.find("[data-test='wizard-step-indicator']").text()).toBe(
        "Etapa 1 de 4",
      );
    });

    it("voltar da etapa 4 para a 2 desativa a 3 de novo", async () => {
      const wrapper = await mountAt();
      await fillToLastStep(wrapper);
      expect(states(wrapper).map((s) => s.disabled)).toEqual([false, false, false, false]);
      expect(states(wrapper)[3].current).toBe(true);

      await wrapper.find("[data-test='wizard-step-2']").trigger("click");
      expect(states(wrapper)).toEqual([
        { disabled: false, current: false },
        { disabled: false, current: true },
        { disabled: true, current: false },
        { disabled: true, current: false },
      ]);
    });

    it("mostra por extenso o rótulo da etapa atual e o atualiza ao trocar de etapa", async () => {
      const wrapper = await mountAt();
      const label = () => wrapper.find("[data-test='wizard-current-step-label']");
      expect(label().text()).toBe("Metas & Parâmetros");

      await fillToLastStep(wrapper);
      expect(label().text()).toBe("Itens & Adaptações");

      await wrapper.find("[data-test='wizard-step-2']").trigger("click");
      expect(label().text()).toBe("Especificação Clínica");
    });

    it("as etapas concluídas mantêm o número visível", async () => {
      const wrapper = await mountAt();
      await fillToLastStep(wrapper);
      const numbers = [1, 2, 3, 4].map((n) =>
        wrapper.find(`[data-test='wizard-step-${n}'] > span:first-child`).text(),
      );
      expect(numbers).toEqual(["1", "2", "3", "4"]);
    });

    it("cada etapa mantém o nome acessível completo", async () => {
      const wrapper = await mountAt();
      expect(wrapper.find("[data-test='wizard-step-4']").attributes("aria-label")).toBe(
        "Itens & Adaptações",
      );
    });
  });

  describe("nova versão (TASK-726b)", () => {
    // Prescrição de origem com tudo preenchido; `HH:MM:SS` como no MySQL.
    const sourcePrescription = (id = 12, residentId = 7): NutritionalPrescription => ({
      ...activePrescription(id),
      resident_id: residentId,
      caloric_target_kcal: 1500 + id,
      notes: `Observação da origem ${id}`,
      meals: [
        {
          meal_type: "lunch",
          scheduled_time: "12:30:00",
          caregiver_instructions: "Manter sentado.",
          items: [
            { item_description: "Purê de abóbora", preparation_notes: null, is_substitution: true },
          ],
        },
      ],
    });

    // A ativa consultada (carga e reconsulta) acompanha `active`.
    let active: NutritionalPrescription | null;
    beforeEach(() => {
      active = sourcePrescription(12);
      listNutritionalPrescriptions.mockImplementation(async () => page(active ? [active] : []));
      getNutritionalPrescription.mockImplementation(async (id: number) => sourcePrescription(id));
    });

    const versionPath = (from: number | string, residentId = 7) =>
      `${createPath(residentId)}?from=${from}`;
    const caloric = (wrapper: Wrapper) =>
      (wrapper.find("[data-test='field-caloric']").element as HTMLInputElement).value;

    async function toLastStep(wrapper: Wrapper) {
      for (let i = 0; i < 3; i++) {
        await wrapper.find("[data-test='wizard-next']").trigger("click");
      }
      expect(wrapper.find("[data-test='wizard-save']").exists()).toBe(true);
    }

    it("a nova versão começa com o dia de referência da API, não com o do navegador", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      vi.setSystemTime(new Date("2026-11-28T12:00:00"));
      try {
        const wrapper = await mountAt(versionPath(12));
        const field = wrapper.find("[data-test='field-valid-from']");
        expect((field.element as HTMLInputElement).value).toBe("2026-11-26");
        expect(field.attributes("max")).toBe("2026-11-26");
      } finally {
        vi.useRealTimers();
      }
    });

    it("abre o wizard com os dados da origem e a vigência de hoje, sem pedir para sair", async () => {
      const wrapper = await mountAt(versionPath(12));

      expect(getNutritionalPrescription).toHaveBeenCalledExactlyOnceWith(12);
      expect(wrapper.find("[data-test='wizard-title']").text()).toBe("Nova versão da prescrição");
      expect(wrapper.find("[data-test='wizard-source']").text()).toBe(
        "Baseada na prescrição vigente desde 01/09/2026",
      );
      expect(caloric(wrapper)).toBe("1512");
      const today = (
        wrapper.find("[data-test='field-valid-from']").element as HTMLInputElement
      ).value;
      expect(today).not.toBe("2026-09-01");
      expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);

      await wrapper.find("[data-test='wizard-next']").trigger("click");
      expect(
        (wrapper.find("[data-test='field-notes']").element as HTMLTextAreaElement).value,
      ).toBe("Observação da origem 12");
      await wrapper.find("[data-test='wizard-next']").trigger("click");
      expect(
        (wrapper.find("[data-test='meal-time-0']").element as HTMLInputElement).value,
      ).toBe("12:30");

      await router.push("/nutrition/clinical");
      await flushPromises();
      expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(false);
      expect(router.currentRoute.value.path).toBe("/nutrition/clinical");
    });

    it("alterar só a meta calórica envia as observações originais e abre a nova prescrição", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='field-caloric']").setValue(1700);
      await toLastStep(wrapper);
      await save(wrapper);

      // A ativa (a origem) será encerrada: a confirmação vem antes do POST.
      expect(wrapper.text()).toContain(CONFIRM_MESSAGE);
      expect(createNutritionalPrescription).not.toHaveBeenCalled();
      await wrapper.find("[data-test='confirm-action']").trigger("click");
      await flushPromises();

      expect(createNutritionalPrescription).toHaveBeenCalledExactlyOnceWith({
        resident_id: 7,
        diet_type: "pureed",
        route: "oral",
        thickening_level: "level_2",
        caloric_target_kcal: 1700,
        hydration_target_ml: 1600,
        valid_from: "2026-11-26",
        notes: "Observação da origem 12",
        meals: [
          {
            meal_type: "lunch",
            scheduled_time: "12:30",
            caregiver_instructions: "Manter sentado.",
            items: [
              {
                item_description: "Purê de abóbora",
                preparation_notes: null,
                is_substitution: true,
              },
            ],
          },
        ],
      });
      expect(router.currentRoute.value.path).toBe(
        "/nutrition/clinical/residents/7/prescriptions/99",
      );
    });

    it("sem alteração efetiva, Salvar mostra o erro e não envia", async () => {
      const wrapper = await mountAt(versionPath(12));
      // Mesmo valor digitado de novo: o payload não muda.
      await wrapper.find("[data-test='field-caloric']").setValue("1512");
      await toLastStep(wrapper);
      const checks = listNutritionalPrescriptions.mock.calls.length;
      await save(wrapper);

      expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
        "Nenhuma alteração em relação à prescrição atual.",
      );
      expect(listNutritionalPrescriptions).toHaveBeenCalledTimes(checks);
      expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);
      expect(createNutritionalPrescription).not.toHaveBeenCalled();
    });

    it.each([
      ["de outro residente", "12", () => getNutritionalPrescription.mockResolvedValue(sourcePrescription(12, 8))],
      ["encerrada (não é a ativa)", "11", () => undefined],
      [
        "inexistente",
        "404",
        () => getNutritionalPrescription.mockRejectedValue({ response: { status: 404 } }),
      ],
      ["com ID inválido", "abc", () => undefined],
      ["com ID vazio", "", () => undefined],
      ["com ID zero", "0", () => undefined],
    ])("origem %s mostra o erro sem o wizard", async (_label, from, arrange) => {
      arrange();
      const wrapper = await mountAt(versionPath(from));

      expect(wrapper.find("[data-test='wizard-source-error']").text()).toContain(
        "Não é possível criar uma nova versão a partir desta prescrição",
      );
      expect(wrapper.find("[data-test='wizard-source-back']").attributes("href")).toBe(
        "/nutrition/clinical/residents/7/prescriptions",
      );
      expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(false);
      expect(wrapper.find("[data-test='wizard-actions']").exists()).toBe(false);
    });

    it("origem que o detalhe já mostra encerrada é recusada mesmo com o ID da ativa", async () => {
      // A lista respondeu antes de outra sessão encerrar a prescrição; o
      // detalhe, depois.
      getNutritionalPrescription.mockResolvedValue({
        ...sourcePrescription(12),
        is_active: false,
        valid_until: "2026-11-26T10:00:00+00:00",
      });
      const wrapper = await mountAt(versionPath(12));
      expect(wrapper.find("[data-test='wizard-source-error']").exists()).toBe(true);
      expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(false);
    });

    it("remover um ?from sem valor sai do erro e abre a criação em branco", async () => {
      const wrapper = await mountAt(`${createPath(7)}?from`);
      expect(router.currentRoute.value.query.from).toBeNull();
      expect(wrapper.find("[data-test='wizard-source-error']").exists()).toBe(true);

      await router.push(createPath(7));
      await flushPromises();
      expect(router.currentRoute.value.query.from).toBeUndefined();
      expect(wrapper.find("[data-test='wizard-source-error']").exists()).toBe(false);
      expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(true);
      expect(wrapper.find("[data-test='wizard-title']").text()).toBe("Nova Prescrição Dietética");
    });

    it("acrescentar espaços às observações não cria uma versão idêntica", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='wizard-next']").trigger("click");
      await wrapper.find("[data-test='field-notes']").setValue("Observação da origem 12 ");
      await wrapper.find("[data-test='wizard-next']").trigger("click");
      await wrapper.find("[data-test='wizard-next']").trigger("click");
      await save(wrapper);

      expect(wrapper.find("[data-test='wizard-step-error']").text()).toBe(
        "Nenhuma alteração em relação à prescrição atual.",
      );
      expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);
      expect(createNutritionalPrescription).not.toHaveBeenCalled();
    });

    it("from repetido na URL é inválido e não consulta a origem", async () => {
      const wrapper = await mountAt(`${createPath(7)}?from=12&from=13`);
      expect(wrapper.find("[data-test='wizard-source-error']").exists()).toBe(true);
      expect(getNutritionalPrescription).not.toHaveBeenCalled();
    });

    it("trocar a origem com alterações: cancelar mantém a URL e o rascunho", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='field-caloric']").setValue(1700);

      const navigation = router.push(versionPath(13));
      await flushPromises();
      expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);
      await wrapper.find("[data-test='cancel-action']").trigger("click");
      await navigation;
      await flushPromises();

      expect(router.currentRoute.value.query.from).toBe("12");
      expect(getNutritionalPrescription).toHaveBeenCalledTimes(1);
      expect(caloric(wrapper)).toBe("1700");
    });

    it("trocar a origem com alterações: aceitar carrega a nova origem", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='field-caloric']").setValue(1700);

      active = sourcePrescription(13);
      const navigation = router.push(versionPath(13));
      await flushPromises();
      await wrapper.find("[data-test='confirm-action']").trigger("click");
      await navigation;
      await flushPromises();

      expect(getNutritionalPrescription).toHaveBeenLastCalledWith(13);
      expect(caloric(wrapper)).toBe("1513");
      expect(wrapper.find("[data-test='wizard-panel-1']").exists()).toBe(true);
    });

    it("remover from com alterações pede confirmação e abre a criação em branco", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='field-caloric']").setValue(1700);

      const navigation = router.push(createPath(7));
      await flushPromises();
      expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);
      await wrapper.find("[data-test='confirm-action']").trigger("click");
      await navigation;
      await flushPromises();

      expect(wrapper.find("[data-test='wizard-title']").text()).toBe("Nova Prescrição Dietética");
      expect(wrapper.find("[data-test='wizard-source']").exists()).toBe(false);
      expect(caloric(wrapper)).toBe("");
    });

    it("adicionar from a uma criação com alterações pede confirmação; cancelar mantém o rascunho", async () => {
      const wrapper = await mountAt(7);
      await wrapper.find("[data-test='field-caloric']").setValue(1800);

      const navigation = router.push(versionPath(12));
      await flushPromises();
      expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);
      await wrapper.find("[data-test='cancel-action']").trigger("click");
      await navigation;
      await flushPromises();

      expect(router.currentRoute.value.query.from).toBeUndefined();
      expect(getNutritionalPrescription).not.toHaveBeenCalled();
      expect(caloric(wrapper)).toBe("1800");
    });

    it("descarta a resposta atrasada da origem anterior", async () => {
      let resolveOld: (value: NutritionalPrescription) => void = () => {};
      getNutritionalPrescription.mockImplementationOnce(
        () => new Promise((resolve) => (resolveOld = resolve)),
      );
      const wrapper = await mountAt(versionPath(12));
      expect(wrapper.find("[data-test='wizard-loading']").exists()).toBe(true);

      // Ainda carregando, sem alterações: a troca é aceita direto.
      active = sourcePrescription(13);
      await router.push(versionPath(13));
      await flushPromises();
      expect(caloric(wrapper)).toBe("1513");

      resolveOld(sourcePrescription(12));
      await flushPromises();
      expect(caloric(wrapper)).toBe("1513");
      expect(wrapper.find("[data-test='wizard-source-error']").exists()).toBe(false);
    });

    it("trocar a origem com a consulta antes do POST pendente não envia", async () => {
      const wrapper = await mountAt(versionPath(12));
      await wrapper.find("[data-test='field-caloric']").setValue(1700);
      await toLastStep(wrapper);

      let resolveCheck: (value: ReturnType<typeof page>) => void = () => {};
      listNutritionalPrescriptions.mockImplementationOnce(
        () => new Promise((resolve) => (resolveCheck = resolve)),
      );
      await wrapper.find("[data-test='wizard-save']").trigger("click");
      await flushPromises();

      const navigation = router.push(versionPath(13));
      await flushPromises();
      expect(wrapper.find("[data-test='leave-confirm']").exists()).toBe(true);

      resolveCheck(page([sourcePrescription(12)]));
      await flushPromises();
      expect(wrapper.find("[data-test='close-previous-confirm']").exists()).toBe(false);

      await wrapper.find("[data-test='leave-confirm'] [data-test='cancel-action']").trigger("click");
      await navigation;
      await flushPromises();
      expect(router.currentRoute.value.query.from).toBe("12");
      expect(createNutritionalPrescription).not.toHaveBeenCalled();
      // Ficou na página: o rascunho continua editável e "Salvar" volta a funcionar.
      expect(wrapper.find("[data-test='wizard-save']").attributes("disabled")).toBeUndefined();
    });
  });
});
