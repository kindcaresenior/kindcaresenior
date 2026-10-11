import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { useToast } from "@/shared/composables/useToast";
import type { Resident } from "@/modules/residentes/api";
import type { NutritionalPrescription } from "../api";

const listResidents = vi.fn();
const listNutritionalPrescriptions = vi.fn();
const createNutritionalPrescription = vi.fn();

vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
}));

vi.mock("../api", () => ({
  listNutritionalPrescriptions: (...args: unknown[]) =>
    listNutritionalPrescriptions(...args),
  createNutritionalPrescription: (...args: unknown[]) =>
    createNutritionalPrescription(...args),
}));

import ClinicalNutritionView from "../views/ClinicalNutritionView.vue";

const residents: Resident[] = [
  {
    id: 1,
    name: "Maria Oliveira",
    birth_date: "1940-05-10",
    cpf: null,
    admission_date: "2025-01-10",
    discharge_date: null,
    room: "101",
    status: "active",
    care_status: "stable",
    photo_url: null,
    emergency_contact_name: null,
    emergency_contact_phone: null,
  },
  {
    id: 2,
    name: "João Pereira",
    birth_date: "1950-08-20",
    cpf: null,
    admission_date: "2025-02-15",
    discharge_date: null,
    room: "102",
    status: "active",
    care_status: "stable",
    photo_url: "https://example.com/avatar.jpg",
    emergency_contact_name: null,
    emergency_contact_phone: null,
  },
];

const activePrescription: NutritionalPrescription = {
  id: 10,
  facility_id: 1,
  resident_id: 1,
  dietitian_id: 3,
  diet_type: "soft",
  route: "oral",
  thickening_level: "level_1",
  caloric_target_kcal: 1600,
  hydration_target_ml: 1700,
  valid_from: "2026-10-01T00:00:00.000000Z",
  valid_until: null,
  is_active: true,
  notes: null,
  created_at: "2026-10-01T10:00:00.000000Z",
  resident: { id: 1, name: "Maria Oliveira", room: "101" },
  meals: [],
};

const pageOfResidents = () => ({
  data: residents,
  total: residents.length,
  per_page: 20,
  last_page: 1,
  current_page: 1,
});

const activePrescriptionsResult = () => ({
  items: [activePrescription],
  currentPage: 1,
  perPage: 200,
  lastPage: 1,
  total: 1,
});

const CONFIRM_MESSAGE =
  "Atenção: Salvar esta nova prescrição encerrará a prescrição ativa anterior do residente.";

describe("ClinicalNutritionView", () => {
  const { toasts } = useToast();
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    toasts.value = [];
    pinia = createPinia();
    setActivePinia(pinia);
    listResidents.mockReset().mockResolvedValue(pageOfResidents());
    listNutritionalPrescriptions
      .mockReset()
      .mockResolvedValue(activePrescriptionsResult());
    createNutritionalPrescription
      .mockReset()
      .mockResolvedValue({ id: 99, is_active: true });
  });

  async function mountView() {
    const wrapper = mount(ClinicalNutritionView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();
    return wrapper;
  }

  async function fillWizard(wrapper: Awaited<ReturnType<typeof mountView>>) {
    await wrapper.find("[data-test='field-caloric']").setValue(1800);
    await wrapper.find("[data-test='field-hydration']").setValue(2000);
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
    await wrapper.find("[data-test='wizard-save']").trigger("click");
    await flushPromises();
  }

  it("cruza residentes com prescrições ativas exibindo dieta, espessamento e status", async () => {
    const wrapper = await mountView();

    const rows = wrapper.findAll("[data-test='resident-row']");
    expect(rows).toHaveLength(2);

    const maria = rows[0];
    expect(maria.text()).toContain("Maria Oliveira");
    expect(maria.text()).toContain("Quarto 101");
    expect(maria.find("[data-test='row-status']").text()).toBe("Ativa");
    expect(maria.find("[data-test='row-diet']").text()).toBe("Mole");
    expect(maria.find("[data-test='row-thickening']").text()).toBe("Nível 1");

    const joao = rows[1];
    expect(joao.text()).toContain("João Pereira");
    expect(joao.find("[data-test='row-status']").text()).toBe("Pendente");
    expect(joao.find("[data-test='row-diet']").text()).toBe(
      "Sem prescrição ativa",
    );
    expect(joao.find("[data-test='row-thickening']").text()).toBe("—");
  });

  it("filtra por tipo de dieta e por 'apenas prescrições ativas'", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='filter-diet-type']").setValue("soft");
    await flushPromises();
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(1);
    expect(wrapper.find("[data-test='resident-row']").text()).toContain(
      "Maria Oliveira",
    );

    await wrapper.find("[data-test='filter-diet-type']").setValue("");
    await wrapper.find("[data-test='filter-only-active']").setValue(true);
    await flushPromises();
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(1);
    expect(wrapper.find("[data-test='resident-row']").text()).toContain(
      "Maria Oliveira",
    );
  });

  it("pede confirmação com o texto exato antes de encerrar a prescrição ativa e envia o payload", async () => {
    const wrapper = await mountView();

    await wrapper.find("[data-test='row-prescribe']").trigger("click");
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(
      true,
    );

    await fillWizard(wrapper);

    // Salvou com prescrição ativa → abre a confirmação, AINDA sem POST.
    expect(wrapper.find("[data-test='confirm-action']").exists()).toBe(true);
    expect(wrapper.text()).toContain(CONFIRM_MESSAGE);
    expect(createNutritionalPrescription).not.toHaveBeenCalled();

    await wrapper.find("[data-test='confirm-action']").trigger("click");
    await flushPromises();

    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(createNutritionalPrescription).toHaveBeenCalledWith({
      resident_id: 1,
      diet_type: "soft",
      route: "oral",
      thickening_level: "none",
      caloric_target_kcal: 1800,
      hydration_target_ml: 2000,
      valid_from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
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
    expect(wrapper.find("[data-test='prescription-wizard']").exists()).toBe(
      false,
    );
    // Recarrega a lista após salvar.
    expect(listResidents).toHaveBeenCalledTimes(2);
  });

  it("salva sem confirmação quando o residente não tem prescrição ativa", async () => {
    const wrapper = await mountView();

    const rows = wrapper.findAll("[data-test='resident-row']");
    await rows[1].find("[data-test='row-prescribe']").trigger("click");

    await fillWizard(wrapper);

    // Sem prescrição anterior: nenhum modal de confirmação.
    expect(wrapper.find("[data-test='confirm-action']").exists()).toBe(false);
    expect(createNutritionalPrescription).toHaveBeenCalledTimes(1);
    expect(createNutritionalPrescription).toHaveBeenCalledWith(
      expect.objectContaining({ resident_id: 2 }),
    );
  });

  it("acumula as prescrições ativas de todas as páginas do backend", async () => {
    const secondPrescription: NutritionalPrescription = {
      ...activePrescription,
      id: 11,
      resident_id: 2,
      diet_type: "general",
      resident: { id: 2, name: "João Pereira", room: "102" },
    };
    listNutritionalPrescriptions.mockImplementation(
      async (params?: { page?: number }) =>
        params?.page === 1
          ? {
              items: [activePrescription],
              currentPage: 1,
              perPage: 200,
              lastPage: 2,
              total: 2,
            }
          : {
              items: [secondPrescription],
              currentPage: 2,
              perPage: 200,
              lastPage: 2,
              total: 2,
            },
    );

    const wrapper = await mountView();

    // Sem o loop de páginas, a prescrição da página 2 seria invisível: a
    // linha diria "Pendente" e o submit pularia a confirmação.
    const rows = wrapper.findAll("[data-test='resident-row']");
    expect(rows[0].find("[data-test='row-status']").text()).toBe("Ativa");
    expect(rows[1].find("[data-test='row-status']").text()).toBe("Ativa");
    expect(rows[1].find("[data-test='row-diet']").text()).toBe("Normal");
    expect(listNutritionalPrescriptions).toHaveBeenCalledTimes(2);
    expect(listNutritionalPrescriptions).toHaveBeenNthCalledWith(1, {
      is_active: true,
      per_page: 200,
      page: 1,
    });
    expect(listNutritionalPrescriptions).toHaveBeenNthCalledWith(2, {
      is_active: true,
      per_page: 200,
      page: 2,
    });
  });

  it("exibe banner de erro na listagem e permite tentar novamente", async () => {
    listResidents
      .mockRejectedValueOnce(new Error("network down"))
      .mockResolvedValue(pageOfResidents());

    const wrapper = await mountView();

    const error = wrapper.find("[data-test='clinical-error']");
    expect(error.exists()).toBe(true);
    expect(error.text()).toContain("Não foi possível carregar a visão clínica.");
    expect(wrapper.find("[data-test='clinical-list']").exists()).toBe(false);

    await wrapper.find("[data-test='clinical-retry']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='clinical-error']").exists()).toBe(false);
    expect(wrapper.findAll("[data-test='resident-row']")).toHaveLength(2);
    expect(listResidents).toHaveBeenCalledTimes(2);
  });
});
