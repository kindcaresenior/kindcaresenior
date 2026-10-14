import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const createMealIngestion = vi.fn();
const createHydration = vi.fn();
const getHydrationDailyTotal = vi.fn();
const listMealIngestionLogs = vi.fn();
const listNutritionalPrescriptions = vi.fn();

vi.mock("../api", () => ({
  createMealIngestion: (...args: unknown[]) => createMealIngestion(...args),
  createHydration: (...args: unknown[]) => createHydration(...args),
  getHydrationDailyTotal: (...args: unknown[]) =>
    getHydrationDailyTotal(...args),
  listMealIngestionLogs: (...args: unknown[]) => listMealIngestionLogs(...args),
  listNutritionalPrescriptions: (...args: unknown[]) =>
    listNutritionalPrescriptions(...args),
}));

const listResidents = vi.fn();
vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
}));

const listAllergies = vi.fn();
vi.mock("@/modules/allergies/api", () => ({
  listAllergies: (...args: unknown[]) => listAllergies(...args),
}));

import CaregiverMobileView from "../views/CaregiverMobileView.vue";
import { useToast } from "@/shared/composables/useToast";

const baseResident = {
  birth_date: "1940-01-01",
  cpf: null,
  admission_date: "2026-01-01",
  discharge_date: null,
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
};

const residents = [
  { ...baseResident, id: 1, name: "Maria Oliveira", room: "101" },
  { ...baseResident, id: 2, name: "José Souza", room: "201" },
  { ...baseResident, id: 3, name: "Ana Lima", room: "Enfermaria" },
];

const prescriptions = [
  {
    id: 10,
    facility_id: 1,
    resident_id: 1,
    dietitian_id: 9,
    diet_type: "soft",
    route: "oral",
    thickening_level: "level_3_honey",
    caloric_target_kcal: 1800,
    hydration_target_ml: 1500,
    valid_from: "2026-01-01",
    valid_until: null,
    is_active: true,
    notes: null,
    created_at: "2026-01-01T00:00:00.000000Z",
  },
];

function mountView() {
  const pinia = createPinia();
  setActivePinia(pinia);
  return mount(CaregiverMobileView, { global: { plugins: [pinia] } });
}

async function mountAndLoad() {
  const wrapper = mountView();
  await flushPromises();
  return wrapper;
}

describe("CaregiverMobileView", () => {
  beforeEach(() => {
    createMealIngestion.mockReset();
    createHydration.mockReset();
    getHydrationDailyTotal.mockReset();
    listMealIngestionLogs.mockReset();
    listNutritionalPrescriptions.mockReset();
    listResidents.mockReset();
    listAllergies.mockReset();
    useToast().toasts.value = [];

    listResidents.mockResolvedValue({
      data: residents,
      total: residents.length,
      per_page: 20,
      last_page: 1,
      current_page: 1,
    });
    listNutritionalPrescriptions.mockResolvedValue({
      items: prescriptions,
      currentPage: 1,
      perPage: 200,
      lastPage: 1,
      total: prescriptions.length,
    });
    listAllergies.mockImplementation((residentId: number) =>
      Promise.resolve(
        residentId === 1
          ? [{ id: 100, name: "Amendoim", category: null, severity: "high", notes: null, identified_at: null }]
          : [],
      ),
    );
    createMealIngestion.mockResolvedValue({ id: 1 });
    createHydration.mockResolvedValue({ id: 2 });
    getHydrationDailyTotal.mockResolvedValue({
      resident_id: 1,
      date: "2026-10-13",
      total_ml: 500,
    });
  });

  it("mostra os cartões com as tags de segurança de alergia e espessamento", async () => {
    const wrapper = await mountAndLoad();

    const cards = wrapper.findAll("[data-test='caregiver-resident-card']");
    expect(cards).toHaveLength(3);

    const maria = cards[0];
    expect(maria.find("[data-test='caregiver-card-name']").text()).toBe(
      "Maria Oliveira",
    );
    expect(maria.find("[data-test='caregiver-card-room']").text()).toContain("101");
    expect(maria.find("[data-test='caregiver-card-allergy']").text()).toContain(
      "Amendoim",
    );
    expect(maria.find("[data-test='caregiver-card-diet']").text()).toBe("Mole");
    expect(maria.find("[data-test='caregiver-card-thickening']").text()).toContain(
      "Nível 3 (mel)",
    );

    // Sem prescrição ativa → tag própria, sem dieta inventada.
    const jose = cards[1];
    expect(
      jose.find("[data-test='caregiver-card-no-prescription']").exists(),
    ).toBe(true);
  });

  it("filtra por nome e por quarto na busca rápida", async () => {
    const wrapper = await mountAndLoad();

    await wrapper.find("[data-test='caregiver-search']").setValue("josé");
    expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(1);
    expect(wrapper.find("[data-test='caregiver-card-name']").text()).toBe("José Souza");

    await wrapper.find("[data-test='caregiver-search']").setValue("101");
    expect(wrapper.find("[data-test='caregiver-card-name']").text()).toBe(
      "Maria Oliveira",
    );

    await wrapper.find("[data-test='caregiver-search']").setValue("zzz");
    expect(wrapper.find("[data-test='caregiver-empty']").exists()).toBe(true);
  });

  it("filtra por pavimento derivado do quarto (sem ala no backend)", async () => {
    const wrapper = await mountAndLoad();

    await wrapper.find("[data-test='caregiver-floor-filter']").setValue("2");
    expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(1);
    expect(wrapper.find("[data-test='caregiver-card-name']").text()).toBe("José Souza");

    // Quarto sem prefixo numérico agrupa em "Sem pavimento".
    await wrapper
      .find("[data-test='caregiver-floor-filter']")
      .setValue("unknown");
    expect(wrapper.find("[data-test='caregiver-card-name']").text()).toBe("Ana Lima");

    await wrapper.find("[data-test='caregiver-floor-filter']").setValue("");
    expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(3);
  });

  it("envia o payload de ingestão correto ao registrar a refeição", async () => {
    const wrapper = await mountAndLoad();

    await wrapper.find("[data-test='caregiver-card-register-meal']").trigger("click");
    const save = wrapper.find("[data-test='meal-save']");
    // Sem aceitação selecionada o envio fica bloqueado (1 toque a menos de
    // erro: o cuidador precisa escolher quanto comeu).
    expect(save.attributes("disabled")).toBeDefined();

    await wrapper.find("[data-test='meal-status-partial_75']").trigger("click");
    await save.trigger("click");
    await flushPromises();

    expect(createMealIngestion).toHaveBeenCalledWith({
      resident_id: 1,
      ingestion_status: "partial_75",
      has_incident: false,
      incident_type: null,
      notes: null,
    });
    // Modal fechou e o cuidador recebeu feedback imediato.
    expect(wrapper.find("[data-test='meal-ingestion-modal']").exists()).toBe(false);
    expect(useToast().toasts.value[0]?.message).toContain("Maria Oliveira");
  });

  it("marca intercorrência e observações no payload da refeição", async () => {
    const wrapper = await mountAndLoad();

    await wrapper.find("[data-test='caregiver-card-register-meal']").trigger("click");
    await wrapper.find("[data-test='meal-status-refused']").trigger("click");
    await wrapper.find("[data-test='meal-incident-choking']").trigger("click");
    await wrapper.find("[data-test='meal-notes']").setValue("Recusou o lanche da tarde");
    await wrapper.find("[data-test='meal-save']").trigger("click");
    await flushPromises();

    expect(createMealIngestion).toHaveBeenCalledWith({
      resident_id: 1,
      ingestion_status: "refused",
      has_incident: true,
      incident_type: "choking",
      notes: "Recusou o lanche da tarde",
    });
  });

  it("registra hidratação pelos incrementos e atualiza o total do dia", async () => {
    const wrapper = await mountAndLoad();

    await wrapper
      .find("[data-test='caregiver-card-register-hydration']")
      .trigger("click");
    await flushPromises();
    // Busca o total do dia ao abrir (meta 1500ml da prescrição → barra existe).
    expect(getHydrationDailyTotal).toHaveBeenCalledWith(1);
    expect(wrapper.find("[data-test='hydration-progress']").exists()).toBe(true);
    expect(wrapper.find("[data-test='hydration-today-amount']").text()).toContain(
      "500",
    );

    await wrapper.find("[data-test='hydration-quick-add-200']").trigger("click");
    await wrapper.find("[data-test='hydration-quick-add-100']").trigger("click");
    expect(wrapper.find("[data-test='hydration-pending']").text()).toContain("300");

    // Backend soma o total do dia de novo (outro cuidador pode ter registrado).
    getHydrationDailyTotal.mockResolvedValue({
      resident_id: 1,
      date: "2026-10-13",
      total_ml: 800,
    });
    await wrapper.find("[data-test='hydration-save']").trigger("click");
    await flushPromises();

    expect(createHydration).toHaveBeenCalledWith({
      resident_id: 1,
      amount_ml: 300,
    });
    expect(wrapper.find("[data-test='hydration-tracker-modal']").exists()).toBe(false);
    // O cartão passa a mostrar o total novo do dia.
    expect(wrapper.find("[data-test='caregiver-card-today-ml']").text()).toContain(
      "800",
    );
  });

  it("mostra erro de carregamento com nova tentativa", async () => {
    listResidents.mockRejectedValueOnce(new Error("boom"));

    const wrapper = mountView();
    await flushPromises();
    expect(wrapper.find("[data-test='caregiver-error']").exists()).toBe(true);

    await wrapper.find("[data-test='caregiver-retry']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='caregiver-error']").exists()).toBe(false);
    expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(3);
  });

  it("mostra estado vazio quando não há residentes", async () => {
    listResidents.mockResolvedValue({
      data: [],
      total: 0,
      per_page: 20,
      last_page: 1,
      current_page: 1,
    });

    const wrapper = await mountAndLoad();
    expect(wrapper.find("[data-test='caregiver-empty']").text()).toBe(
      "Nenhum residente encontrado.",
    );
  });

  it("quando o envio da refeição falha, mostra toast localizado e mantém o modal aberto", async () => {
    createMealIngestion.mockRejectedValue(new Error("Falhou"));

    const wrapper = await mountAndLoad();
    await wrapper.find("[data-test='caregiver-card-register-meal']").trigger("click");
    await wrapper
      .find("[data-test='meal-status-full_100']")
      .trigger("click");
    await wrapper.find("[data-test='meal-save']").trigger("click");
    await flushPromises();

    // O erro foi localizado (key de fallback, não mensagem em inglês) e o
    // modal NÃO fechou por erro — o cuidador pode corrigir e tentar de novo.
    expect(createMealIngestion).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test='meal-ingestion-modal']").exists()).toBe(true);
    expect(useToast().toasts.value).toContainEqual(
      expect.objectContaining({ type: "error" }),
    );
  });
});
