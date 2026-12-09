import { afterEach, describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ALLERGY_BATCH_TIMEOUT_MS } from "../caregiverStore";

const createMealIngestion = vi.fn();
const createHydration = vi.fn();
const getHydrationDailyTotal = vi.fn();
const listMealIngestionLogs = vi.fn();
const listNutritionalPrescriptions = vi.fn();
const getSystemDay = vi.fn();

vi.mock("../api", () => ({
  createMealIngestion: (...args: unknown[]) => createMealIngestion(...args),
  createHydration: (...args: unknown[]) => createHydration(...args),
  getHydrationDailyTotal: (...args: unknown[]) =>
    getHydrationDailyTotal(...args),
  listMealIngestionLogs: (...args: unknown[]) => listMealIngestionLogs(...args),
  listNutritionalPrescriptions: (...args: unknown[]) =>
    listNutritionalPrescriptions(...args),
  getSystemDay: () => getSystemDay(),
}));

const listResidents = vi.fn();
vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
}));

const listAllergyNames = vi.fn();
vi.mock("@/modules/allergies/api", () => ({
  listAllergyNames: (...args: unknown[]) => listAllergyNames(...args),
}));

// Answers every id of the batch: resident 1 has peanut, the others none.
function allergyAnswer(ids: number[]) {
  return Object.fromEntries(
    ids.map((id) => [String(id), id === 1 ? [{ id: 100, name: "Amendoim" }] : []]),
  );
}

import CaregiverMobileView from "../views/CaregiverMobileView.vue";
import { createAppTestRouter } from "@/test/appRouter";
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

const meals = [
  { id: 12, meal_type: "lunch", scheduled_time: "12:00:00", caregiver_instructions: "Servir morno" },
  { id: 10, meal_type: "breakfast", scheduled_time: "09:00", caregiver_instructions: "Servir sentado",
    items: [{ id: 21, item_description: "Pão macio", preparation_notes: "Cortar em pedaços", is_substitution: true }] },
  { id: 11, meal_type: "morning_snack", scheduled_time: "11:00:00", caregiver_instructions: "Acompanhar durante o lanche" },
];

function prescriptionsWithMeals(...items: (typeof prescriptions[number] & { meals: typeof meals })[]) {
  listNutritionalPrescriptions.mockResolvedValue({ items, lastPage: 1 });
}

// Reusing `pinia` mounts the screen again over the same store, as leaving
// and coming back does in the app.
function mountView(pinia = createPinia(), router = createAppTestRouter()) {
  setActivePinia(pinia);
  return mount(CaregiverMobileView, { global: { plugins: [pinia, router] } });
}

// Opens the screen at `/nutrition/caregiver` with the quick access filter (TASK-779).
async function mountWithQuery(query: Record<string, string> = {}) {
  const router = createAppTestRouter();
  await router.push({ name: "nutrition-intake-register", query });
  const wrapper = mountView(createPinia(), router);
  await flushPromises();
  return { wrapper, router };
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
    getSystemDay.mockReset().mockResolvedValue({ date: "2026-11-26", timezone: "America/Sao_Paulo" });
    listResidents.mockReset();
    listAllergyNames.mockReset();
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
    listAllergyNames.mockImplementation(async (ids: number[]) => allergyAnswer(ids));
    createMealIngestion.mockResolvedValue({ id: 1 });
    createHydration.mockResolvedValue({ id: 2 });
    getHydrationDailyTotal.mockResolvedValue({
      resident_id: 1,
      date: "2026-10-13",
      total_ml: 500,
    });
  });

  afterEach(() => vi.useRealTimers());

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
      prescribed_meal_id: null,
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
      prescribed_meal_id: null,
      ingestion_status: "refused",
      has_incident: true,
      incident_type: "choking",
      notes: "Recusou o lanche da tarde",
    });
  });

  it.each([
    ["America/Sao_Paulo", "2026-11-26T14:55:00Z"],
    ["Asia/Tokyo", "2026-11-26T02:55:00Z"],
  ])("sugere a última refeição no fuso %s e grava apenas a seleção explícita", async (timezone, now) => {
    vi.setSystemTime(new Date(now));
    getSystemDay.mockResolvedValue({ date: "2026-11-26", timezone });
    prescriptionsWithMeals({ ...prescriptions[0], meals });
    const wrapper = await mountAndLoad();

    await wrapper.get("[data-test='caregiver-card-register-meal']").trigger("click");
    await flushPromises();
    expect(wrapper.findAll("button[data-test^='meal-choice-']").map((button) => button.attributes("data-test")))
      .toEqual(["meal-choice-10", "meal-choice-11", "meal-choice-12"]);
    expect(wrapper.get("[data-test='meal-choice-11']").find("[data-test='meal-suggested']").exists()).toBe(true);
    expect(wrapper.get("[data-test='meal-details']").text()).toContain("Acompanhar durante o lanche");

    await wrapper.get("[data-test='meal-status-partial_75']").trigger("click");
    expect(wrapper.get("[data-test='meal-save']").attributes("disabled")).toBeDefined();
    expect(createMealIngestion).not.toHaveBeenCalled();

    await wrapper.get("[data-test='meal-choice-10']").trigger("click");
    const details = wrapper.get("[data-test='meal-details']").text();
    expect(details).toContain("Servir sentado");
    expect(details).toContain("Pão macio");
    expect(details).toContain("Cortar em pedaços");
    expect(details).toContain("Substituição");
    await wrapper.get("[data-test='meal-save']").trigger("click");
    await flushPromises();
    expect(createMealIngestion).toHaveBeenCalledWith(expect.objectContaining({ resident_id: 1, prescribed_meal_id: 10 }));
  });

  it.each(["all future", "same time", "unavailable timezone"])("permite escolha manual sem sugestão (%s)", async (scenario) => {
    vi.setSystemTime(new Date(scenario === "all future" ? "2026-11-26T10:00:00Z" : "2026-11-26T14:55:00Z"));
    const scheduled = scenario === "same time"
      ? [...meals, { ...meals[2], id: 13, scheduled_time: "11:00" }]
      : meals;
    if (scenario === "unavailable timezone") getSystemDay.mockRejectedValue(new Error("Offline"));
    prescriptionsWithMeals({ ...prescriptions[0], meals: scheduled });
    const wrapper = await mountAndLoad();

    await wrapper.get("[data-test='caregiver-card-register-meal']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='meal-suggested']").exists()).toBe(false);
    await wrapper.get("[data-test='meal-status-full_100']").trigger("click");
    expect(wrapper.get("[data-test='meal-save']").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test='meal-choice-12']").trigger("click");
    await wrapper.get("[data-test='meal-save']").trigger("click");
    expect(createMealIngestion).toHaveBeenCalledWith(expect.objectContaining({ prescribed_meal_id: 12 }));
  });

  it("limpa a escolha ao reabrir e ao trocar de residente", async () => {
    vi.setSystemTime(new Date("2026-11-26T14:55:00Z"));
    prescriptionsWithMeals(
      { ...prescriptions[0], meals },
      { ...prescriptions[0], id: 20, resident_id: 2, meals: [{ ...meals[1], id: 30 }] },
    );
    const wrapper = await mountAndLoad();
    const [first, second] = wrapper.findAll("[data-test='caregiver-card-register-meal']");
    await first.trigger("click");
    await wrapper.get("[data-test='meal-choice-10']").trigger("click");
    await wrapper.get("[data-test='meal-cancel']").trigger("click");

    vi.setSystemTime(new Date("2026-11-26T15:05:00Z"));
    await first.trigger("click");
    await flushPromises();
    expect(wrapper.get("[data-test='meal-choice-12']").find("[data-test='meal-suggested']").exists()).toBe(true);
    await wrapper.get("[data-test='meal-status-full_100']").trigger("click");
    expect(wrapper.get("[data-test='meal-save']").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test='meal-cancel']").trigger("click");

    await second.trigger("click");
    await wrapper.get("[data-test='meal-status-full_100']").trigger("click");
    expect(wrapper.find("[data-test='meal-choice-10']").exists()).toBe(false);
    expect(wrapper.get("[data-test='meal-save']").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test='meal-choice-30']").trigger("click");
    await wrapper.get("[data-test='meal-save']").trigger("click");
    expect(createMealIngestion).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ resident_id: 2, prescribed_meal_id: 30 }));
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

  describe("dados incompletos (TASK-727b)", () => {
    const card = (wrapper: Awaited<ReturnType<typeof mountAndLoad>>, index: number) =>
      wrapper.findAll("[data-test='caregiver-resident-card']")[index];
    const unavailable = "[data-test='caregiver-card-allergies-unavailable']";
    const warning = "[data-test='caregiver-allergies-warning']";

    function makeResidents(count: number) {
      return Array.from({ length: count }, (_, index) => ({
        ...baseResident,
        id: index + 1,
        name: `Residente ${index + 1}`,
        room: "101",
      }));
    }

    it("consulta as alergias em lote e só [] explícito vira cartão sem tag", async () => {
      const wrapper = await mountAndLoad();
      expect(listAllergyNames).toHaveBeenCalledExactlyOnceWith([1, 2, 3]);
      expect(card(wrapper, 1).find("[data-test='caregiver-card-allergy']").exists()).toBe(false);
      expect(card(wrapper, 1).find(unavailable).exists()).toBe(false);
      expect(wrapper.find(warning).exists()).toBe(false);
    });

    it("resposta 200 sem a chave de um residente deixa o cartão indisponível e mostra o aviso", async () => {
      listAllergyNames.mockImplementation(async (ids: number[]) => {
        const answer = allergyAnswer(ids);
        delete answer["2"];
        return answer;
      });
      const wrapper = await mountAndLoad();

      expect(card(wrapper, 1).find(unavailable).text()).toBe("Alergias indisponíveis");
      expect(card(wrapper, 0).find("[data-test='caregiver-card-allergy']").text()).toContain("Amendoim");
      expect(card(wrapper, 2).find(unavailable).exists()).toBe(false);
      expect(wrapper.find(warning).text()).toContain("Não foi possível carregar as alergias");
    });

    it("um lote com erro de rede só afeta os seus residentes, e tentar de novo refaz só esse lote", async () => {
      listResidents.mockResolvedValue({
        data: makeResidents(150),
        total: 150,
        per_page: 150,
        last_page: 1,
        current_page: 1,
      });
      listAllergyNames.mockImplementation(async (ids: number[]) => {
        if (ids[0] === 101 && listAllergyNames.mock.calls.length <= 2) {
          throw new Error("Network Error");
        }
        return allergyAnswer(ids);
      });
      const wrapper = await mountAndLoad();

      // Todos os residentes são consultados, em lotes de até 100.
      expect(listAllergyNames.mock.calls.map(([ids]) => ids.length)).toEqual([100, 50]);
      expect(card(wrapper, 0).find(unavailable).exists()).toBe(false);
      expect(card(wrapper, 100).find(unavailable).exists()).toBe(true);
      expect(card(wrapper, 149).find(unavailable).exists()).toBe(true);
      expect(wrapper.find(warning).exists()).toBe(true);

      await wrapper.get("[data-test='caregiver-allergies-retry']").trigger("click");
      await flushPromises();

      expect(listAllergyNames).toHaveBeenCalledTimes(3);
      expect(listAllergyNames.mock.calls[2][0]).toHaveLength(50);
      expect(listAllergyNames.mock.calls[2][0][0]).toBe(101);
      expect(listResidents).toHaveBeenCalledTimes(1);
      expect(wrapper.find(warning).exists()).toBe(false);
      expect(card(wrapper, 100).find(unavailable).exists()).toBe(false);
    });

    it("com chave ausente, tentar de novo recarrega a tela e o aviso continua até haver resposta válida", async () => {
      listAllergyNames.mockImplementation(async (ids: number[]) => {
        const answer = allergyAnswer(ids);
        delete answer["3"];
        return answer;
      });
      const wrapper = await mountAndLoad();
      expect(wrapper.find(warning).exists()).toBe(true);

      // Ainda sem a chave: recarrega tudo, o aviso continua.
      await wrapper.get("[data-test='caregiver-allergies-retry']").trigger("click");
      await flushPromises();
      expect(listResidents).toHaveBeenCalledTimes(2);
      expect(listNutritionalPrescriptions).toHaveBeenCalledTimes(2);
      expect(wrapper.find(warning).exists()).toBe(true);

      // O residente 3 saiu da lista (excluído): a nova carga é válida.
      listResidents.mockResolvedValue({
        data: residents.slice(0, 2),
        total: 2,
        per_page: 20,
        last_page: 1,
        current_page: 1,
      });
      await wrapper.get("[data-test='caregiver-allergies-retry']").trigger("click");
      await flushPromises();
      expect(wrapper.find(warning).exists()).toBe(false);
      expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(2);
    });

    it("lote recusado com 4xx também recarrega a tela em vez de repetir a consulta", async () => {
      listAllergyNames.mockRejectedValueOnce({ response: { status: 422 } });
      const wrapper = await mountAndLoad();
      expect(wrapper.findAll(unavailable)).toHaveLength(3);

      await wrapper.get("[data-test='caregiver-allergies-retry']").trigger("click");
      await flushPromises();
      expect(listResidents).toHaveBeenCalledTimes(2);
      expect(wrapper.find(warning).exists()).toBe(false);
    });

    it("avisa quando a lista de residentes para no teto de páginas", async () => {
      listResidents.mockImplementation(async (page: number) => ({
        data: [{ ...baseResident, id: page, name: `Residente ${page}`, room: "101" }],
        total: 30,
        per_page: 1,
        last_page: 30,
        current_page: page,
      }));
      const wrapper = await mountAndLoad();

      expect(listResidents).toHaveBeenCalledTimes(20);
      expect(wrapper.get("[data-test='caregiver-residents-truncated']").text()).toBe(
        "A lista mostra apenas os primeiros 20 residentes.",
      );
      expect(wrapper.find("[data-test='caregiver-prescriptions-truncated']").exists()).toBe(false);
    });

    it("com prescrições cortadas, os cartões sem prescrição não afirmam ausência", async () => {
      listNutritionalPrescriptions.mockImplementation(async ({ page }: { page: number }) => ({
        items: page === 1 ? prescriptions : [],
        currentPage: page,
        perPage: 200,
        lastPage: 30,
        total: 6000,
      }));
      const wrapper = await mountAndLoad();

      expect(wrapper.get("[data-test='caregiver-prescriptions-truncated']").text()).toBe(
        "Não foi possível carregar todas as prescrições ativas.",
      );
      expect(wrapper.find("[data-test='caregiver-residents-truncated']").exists()).toBe(false);
      const jose = card(wrapper, 1);
      expect(jose.find("[data-test='caregiver-card-no-prescription']").exists()).toBe(false);
      expect(jose.get("[data-test='caregiver-card-prescription-unconfirmed']").text()).toBe(
        "Prescrição não confirmada",
      );
      expect(card(wrapper, 0).find("[data-test='caregiver-card-diet']").text()).toBe("Mole");

      await jose.get("[data-test='caregiver-card-register-meal']").trigger("click");
      const modal = wrapper.get("[data-test='meal-ingestion-modal']");
      expect(modal.text()).toContain("Prescrição não confirmada");
      await modal.get("[data-test='meal-status-full_100']").trigger("click");
      expect(modal.get("[data-test='meal-save']").attributes("disabled")).toBeDefined();
      expect(createMealIngestion).not.toHaveBeenCalled();
    });

    it("com a lista de prescrições completa, mantém “Sem prescrição ativa”", async () => {
      const wrapper = await mountAndLoad();
      expect(card(wrapper, 1).find("[data-test='caregiver-card-no-prescription']").exists()).toBe(true);
      expect(card(wrapper, 1).find("[data-test='caregiver-card-prescription-unconfirmed']").exists()).toBe(false);
      await card(wrapper, 1).get("[data-test='caregiver-card-register-meal']").trigger("click");
      await wrapper.get("[data-test='meal-status-full_100']").trigger("click");
      await wrapper.get("[data-test='meal-save']").trigger("click");
      expect(createMealIngestion).toHaveBeenCalledWith(expect.objectContaining({ resident_id: 2, prescribed_meal_id: null }));
    });

    function deferred<T>() {
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((done) => (resolve = done));
      return { promise, resolve };
    }

    it("uma tentativa antiga que responde depois de voltar à tela não apaga a alergia", async () => {
      const pinia = createPinia();
      // Carga 1: o lote falha por rede.
      listAllergyNames.mockRejectedValueOnce(new Error("Network Error"));
      const first = mountView(pinia);
      await flushPromises();
      expect(first.find(warning).exists()).toBe(true);

      // Tentar novamente fica pendente…
      const oldRetry = deferred<Record<string, { id: number; name: string }[]>>();
      listAllergyNames.mockReturnValueOnce(oldRetry.promise);
      await first.get("[data-test='caregiver-allergies-retry']").trigger("click");
      await flushPromises();

      // …a pessoa sai e volta: nova carga, que mostra a alergia.
      first.unmount();
      const second = mountView(pinia);
      await flushPromises();
      expect(card(second, 0).find("[data-test='caregiver-card-allergy']").text()).toContain("Amendoim");

      // A tentativa antiga responde depois, com lista vazia: é descartada.
      oldRetry.resolve({ "1": [], "2": [], "3": [] });
      await flushPromises();
      expect(card(second, 0).find("[data-test='caregiver-card-allergy']").text()).toContain("Amendoim");
      expect(second.find(warning).exists()).toBe(false);
    });

    it("mostra os cartões sem esperar um lote pendente e aplica cada lote quando chega", async () => {
      listResidents.mockResolvedValue({
        data: makeResidents(150),
        total: 150,
        per_page: 150,
        last_page: 1,
        current_page: 1,
      });
      const slow = deferred<Record<string, { id: number; name: string }[]>>();
      listAllergyNames.mockImplementation(async (ids: number[]) =>
        ids[0] === 101 ? slow.promise : allergyAnswer(ids),
      );
      const wrapper = await mountAndLoad();

      expect(wrapper.find("[data-test='caregiver-loading']").exists()).toBe(false);
      expect(wrapper.findAll("[data-test='caregiver-resident-card']")).toHaveLength(150);
      expect(card(wrapper, 0).find("[data-test='caregiver-card-allergy']").text()).toContain("Amendoim");
      expect(card(wrapper, 120).get("[data-test='caregiver-card-allergies-pending']").text()).toBe(
        "Verificando alergias…",
      );
      expect(card(wrapper, 120).find(unavailable).exists()).toBe(false);
      expect(wrapper.find(warning).exists()).toBe(false);

      slow.resolve(allergyAnswer(Array.from({ length: 50 }, (_, index) => index + 101)));
      await flushPromises();
      expect(card(wrapper, 120).find("[data-test='caregiver-card-allergies-pending']").exists()).toBe(false);
      expect(card(wrapper, 120).find(unavailable).exists()).toBe(false);
    });

    it("um lote que não responde no prazo fica indisponível e pode ser tentado de novo", async () => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
      try {
        listAllergyNames.mockReturnValueOnce(new Promise(() => {}));
        const wrapper = await mountAndLoad();
        expect(card(wrapper, 0).find("[data-test='caregiver-card-allergies-pending']").exists()).toBe(true);

        await vi.advanceTimersByTimeAsync(ALLERGY_BATCH_TIMEOUT_MS);
        await flushPromises();
        expect(card(wrapper, 0).find(unavailable).exists()).toBe(true);
        expect(wrapper.find(warning).exists()).toBe(true);

        await wrapper.get("[data-test='caregiver-allergies-retry']").trigger("click");
        await flushPromises();
        expect(listAllergyNames).toHaveBeenCalledTimes(2);
        expect(listResidents).toHaveBeenCalledTimes(1);
        expect(wrapper.find(warning).exists()).toBe(false);
        expect(card(wrapper, 0).find("[data-test='caregiver-card-allergy']").text()).toContain("Amendoim");
      } finally {
        vi.useRealTimers();
      }
    });
  });

  // TASK-779: the dashboard quick access opens the screen with one record only.
  describe("filtro do acesso rápido", () => {
    const buttons = (wrapper: ReturnType<typeof mountView>) => ({
      meal: wrapper.findAll("[data-test='caregiver-card-register-meal']").length,
      hydration: wrapper.findAll("[data-test='caregiver-card-register-hydration']").length,
    });

    it("sem filtro mostra os dois registros e o título de sempre", async () => {
      const { wrapper } = await mountWithQuery();
      expect(buttons(wrapper)).toEqual({ meal: 3, hydration: 3 });
      expect(wrapper.get("[data-test='page-title']").text()).toBe("Registro do Cuidador");
      expect(wrapper.find("[data-test='caregiver-show-both']").exists()).toBe(false);
    });

    it.each([
      ["hydration", { meal: 0, hydration: 3 }, "Registrar hidratação"],
      ["meal", { meal: 3, hydration: 0 }, "Registrar refeição"],
    ])("com registro=%s mostra só esse botão e o título do registro", async (kind, expected, title) => {
      const { wrapper } = await mountWithQuery({ registro: kind });
      expect(buttons(wrapper)).toEqual(expected);
      expect(wrapper.get("[data-test='page-title']").text()).toBe(title);
    });

    it("valor desconhecido mostra os dois registros", async () => {
      const { wrapper } = await mountWithQuery({ registro: "snack" });
      expect(buttons(wrapper)).toEqual({ meal: 3, hydration: 3 });
      expect(wrapper.find("[data-test='caregiver-show-both']").exists()).toBe(false);
    });

    it("o link tira só o filtro e volta a mostrar os dois registros", async () => {
      const { wrapper, router } = await mountWithQuery({ registro: "hydration", origem: "painel" });
      const link = wrapper.get("[data-test='caregiver-show-both']");
      expect(link.text()).toBe("Mostrar os dois registros");
      expect(link.attributes("href")).toBe("/nutrition/caregiver?origem=painel");

      await link.trigger("click");
      await flushPromises();
      expect(router.currentRoute.value.query).toEqual({ origem: "painel" });
      expect(buttons(wrapper)).toEqual({ meal: 3, hydration: 3 });
    });

    it("trocar só a query atualiza título e botões sem carregar a lista de novo", async () => {
      const { wrapper, router } = await mountWithQuery({ registro: "hydration" });
      const calls = {
        residents: listResidents.mock.calls.length,
        prescriptions: listNutritionalPrescriptions.mock.calls.length,
        allergies: listAllergyNames.mock.calls.length,
      };

      await router.push({ name: "nutrition-intake-register", query: { registro: "meal" } });
      await flushPromises();
      expect(buttons(wrapper)).toEqual({ meal: 3, hydration: 0 });
      expect(wrapper.get("[data-test='page-title']").text()).toBe("Registrar refeição");

      expect(listResidents.mock.calls.length).toBe(calls.residents);
      expect(listNutritionalPrescriptions.mock.calls.length).toBe(calls.prescriptions);
      expect(listAllergyNames.mock.calls.length).toBe(calls.allergies);
      expect(getHydrationDailyTotal).not.toHaveBeenCalled();
    });

    it("mantém o total de hidratação já buscado no filtro de refeição", async () => {
      const { wrapper, router } = await mountWithQuery({ registro: "hydration" });
      await wrapper.find("[data-test='caregiver-card-register-hydration']").trigger("click");
      await flushPromises();
      expect(getHydrationDailyTotal).toHaveBeenCalledTimes(1);

      await router.push({ name: "nutrition-intake-register", query: { registro: "meal" } });
      await flushPromises();
      expect(wrapper.find("[data-test='caregiver-card-today-ml']").exists()).toBe(true);
      expect(getHydrationDailyTotal).toHaveBeenCalledTimes(1);
    });
  });
});
