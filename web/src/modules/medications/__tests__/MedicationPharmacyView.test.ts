import { describe, expect, it, vi, beforeEach, afterEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const listStockAlerts = vi.fn();
const updateMedication = vi.fn();

vi.mock("../api", () => ({
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  listStockAlerts: (...args: unknown[]) => listStockAlerts(...args),
  updateMedication: (...args: unknown[]) => updateMedication(...args),
  listSchedules: vi.fn(),
  confirmSchedule: vi.fn(),
  cancelSchedule: vi.fn(),
}));

import MedicationPharmacyView from "../views/MedicationPharmacyView.vue";

const medication = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  facility_id: 1,
  name: "Losartana Potássica 50mg",
  active_ingredient: "Losartana potássica",
  form: "oral",
  stock_quantity: 320,
  stock_unit: "tablet",
  minimum_stock_threshold: 100,
  storage_conditions: "ambient",
  prescription_type: "standard",
  status: "active",
  created_at: "",
  updated_at: "",
  deleted_at: null,
  ...overrides,
});

const catalogMedications = [
  medication(),
  medication({
    id: 2,
    name: "Insulina Glargina 100 UI/ml",
    active_ingredient: "Insulina glargina",
    form: "injectable",
    stock_quantity: 12,
    stock_unit: "ampoule",
    minimum_stock_threshold: 15,
    storage_conditions: "refrigerated",
    prescription_type: "standard",
  }),
  medication({
    id: 3,
    name: "Clonazepam 2.5mg/ml",
    active_ingredient: "Clonazepam",
    form: "oral",
    stock_quantity: 18,
    stock_unit: "drops",
    minimum_stock_threshold: 8,
    storage_conditions: "controlled",
    prescription_type: "psychotropic",
  }),
  medication({
    id: 4,
    name: "Ciprofloxacino 500mg",
    active_ingredient: "Ciprofloxacino",
    form: "oral",
    stock_quantity: 0,
    stock_unit: "tablet",
    minimum_stock_threshold: 20,
    storage_conditions: "ambient",
    prescription_type: "standard",
  }),
  medication({
    id: 5,
    name: "Omeprazol 20mg",
    active_ingredient: "Omeprazol",
    form: "oral",
    stock_quantity: 190,
    stock_unit: "tablet",
    minimum_stock_threshold: 80,
    storage_conditions: "ambient",
    prescription_type: "standard",
    status: "discontinued",
  }),
];

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/medicamentos/farmacia",
        name: "medications-pharmacy",
        component: MedicationPharmacyView,
      },
      {
        path: "/medicamentos/novo",
        name: "medication-new",
        component: { template: "<div />" },
      },
      {
        path: "/medicamentos/:id/editar",
        name: "medication-edit",
        component: { template: "<div />" },
      },
      {
        path: "/medicamentos/entrada-estoque",
        name: "medications-stock-entry",
        component: { template: "<div>entrada-estoque</div>" },
      },
    ],
  });
}

async function mountWithUser(userRoles: string[]) {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "User",
    email: "user@test.com",
    facility_id: 1,
    status: "active",
    roles: userRoles,
  });

  const router = buildRouter();
  const wrapper = mount(MedicationPharmacyView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/medicamentos/farmacia");
  await router.isReady();
  await flushPromises();
  return { wrapper, pinia, router };
}

describe("MedicationPharmacyView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listMedications.mockReset();
    listStockAlerts.mockReset();
    listStorageLocations.mockReset();

    // Default mock — individual tests override as needed
    listStorageLocations.mockResolvedValue([]);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("renderiza o cabeçalho com título, badge de Farmácia Central e subtítulo", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='page-title']").text()).toContain(
      "Catálogo de Medicamentos",
    );
    expect(wrapper.find("[data-test='pharmacy-badge']").text()).toContain(
      "Farmácia Central",
    );
    expect(wrapper.find("[data-test='page-subtitle']").text()).toContain(
      "Gestão de medicamentos",
    );
  });

  it("carrega o catálogo e mostra KPIs fiel aos dados (regular, baixo, crítico)", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(listMedications).toHaveBeenCalled();
    // 5 cadastrados, 4 ativos (5º descontinuado)
    expect(wrapper.find("[data-test='kpi-total']").text()).toContain("4");
    expect(wrapper.find("[data-test='kpi-regular']").text()).toContain("2");
    expect(wrapper.find("[data-test='kpi-low']").text()).toContain("1");
    expect(wrapper.find("[data-test='kpi-critical']").text()).toContain("1");
  });

  it("lista medicamentos ativos na tabela desktop e oculta descontinuados por padrão", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-table']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-4']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-5']").exists()).toBe(false);
  });

  it("exibe a sigla UPD para medicamentos com unidade ftu", async () => {
    listMedications.mockResolvedValue([
      medication({
        id: 9,
        name: "Sulfadiazina de Prata 1% Creme",
        active_ingredient: "Sulfadiazina de Prata",
        form: "topical",
        stock_quantity: 20,
        stock_unit: "ftu",
        minimum_stock_threshold: 5,
      }),
    ]);

    const { wrapper } = await mountWithUser(["nurse"]);

    const row = wrapper.find("[data-test='med-row-9']");
    expect(row.exists()).toBe(true);
    // Critério de aceite: a tabela exibe a sigla UPD.
    expect(row.text()).toContain("UPD");
    // Não vaza a chave de catálogo nem o valor cru "ftu".
    expect(row.text()).not.toContain("ftuShort");
  });

  it("exibe descontinuados ao desmarcar 'Somente ativos'", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='filter-only-active']").setValue(false);
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-5']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-5']").text()).toContain("Descontinuado");
    expect(wrapper.find("[data-test='med-row-5']").text()).not.toContain("Inativo");
  });

  it("filtra por busca com debounce (nome comercial)", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    vi.useFakeTimers();
    await wrapper.find("[data-test='search-input']").setValue("clonazepam");
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    vi.useRealTimers();

    expect(wrapper.find("[data-test='med-row-3']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(false);
  });

  describe("paginação", () => {
    const many = Array.from({ length: 45 }, (_, i) =>
      medication({ id: 100 + i, name: `Medicamento ${String(i + 1).padStart(2, "0")}`, active_ingredient: i === 44 ? "Raro" : "Comum" }),
    );
    const paginated = async (params?: { page?: number }) => {
      const page = params?.page ?? 1;
      return many.slice((page - 1) * 20, page * 20);
    };
    const rows = (wrapper: ReturnType<typeof mount>) => wrapper.findAll("[data-test^='med-row-']");

    it("mostra 20 por página, resumo e navega entre as 3 páginas", async () => {
      listMedications.mockImplementation(paginated);
      const { wrapper } = await mountWithUser(["nurse"]);

      expect(rows(wrapper)).toHaveLength(20);
      expect(wrapper.find("[data-test='pagination-summary']").text()).toBe("Mostrando 1–20 de 45");
      expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 1 de 3");
      expect((wrapper.find("[data-test='pagination-prev']").element as HTMLButtonElement).disabled).toBe(true);

      await wrapper.find("[data-test='pagination-next']").trigger("click");
      expect(rows(wrapper)).toHaveLength(20);
      expect(wrapper.find("[data-test='med-row-120']").exists()).toBe(true);
      expect(wrapper.find("[data-test='med-row-100']").exists()).toBe(false);

      await wrapper.find("[data-test='pagination-next']").trigger("click");
      expect(rows(wrapper)).toHaveLength(5);
      expect(wrapper.find("[data-test='med-row-144']").exists()).toBe(true);
      expect(wrapper.find("[data-test='pagination-summary']").text()).toBe("Mostrando 41–45 de 45");
      expect((wrapper.find("[data-test='pagination-next']").element as HTMLButtonElement).disabled).toBe(true);

      await wrapper.find("[data-test='pagination-prev']").trigger("click");
      expect(wrapper.find("[data-test='pagination-page']").text()).toBe("Página 2 de 3");
    });

    it("volta para a página 1 e ajusta o total ao filtrar", async () => {
      listMedications.mockImplementation(paginated);
      const { wrapper } = await mountWithUser(["nurse"]);
      await wrapper.find("[data-test='pagination-next']").trigger("click");
      await wrapper.find("[data-test='pagination-next']").trigger("click");

      vi.useFakeTimers();
      await wrapper.find("[data-test='search-input']").setValue("raro");
      await vi.advanceTimersByTimeAsync(300);
      await flushPromises();
      vi.useRealTimers();

      expect(rows(wrapper)).toHaveLength(1);
      expect(wrapper.find("[data-test='med-row-144']").exists()).toBe(true);
      expect(wrapper.find("[data-test='pharmacy-pagination']").exists()).toBe(false);
    });

    it("não mostra paginação quando cabe em uma página", async () => {
      listMedications.mockResolvedValue(catalogMedications);
      const { wrapper } = await mountWithUser(["nurse"]);

      expect(wrapper.find("[data-test='pharmacy-pagination']").exists()).toBe(false);
    });
  });

  it("filtra por busca (princípio ativo / DCB)", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    vi.useFakeTimers();
    await wrapper.find("[data-test='search-input']").setValue("ciprofloxacino");
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    vi.useRealTimers();

    expect(wrapper.find("[data-test='med-row-4']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-2']").exists()).toBe(false);
  });

  it("filtra por forma farmacêutica", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='filter-form']").setValue("injectable");
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-2']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(false);
  });

  it("filtra por status de estoque 'Baixo Estoque'", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='filter-stock-status']").setValue("low");
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-2']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(false);
    expect(wrapper.find("[data-test='med-row-4']").exists()).toBe(false);
  });

  it("chip 'Termolábeis' filtra por storage_conditions refrigerated", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='quick-filter-thermolabile']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-2']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-3']").exists()).toBe(false);
  });

  it("chip 'Controlados' filtra por prescription_type controlado", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='quick-filter-controlled']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-3']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(false);
  });

  it("chip 'Em Falta / Repor' filtra baixo estoque e críticos", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='quick-filter-restock']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='med-row-2']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-4']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-row-1']").exists()).toBe(false);
  });

  it("renderiza os cards mobile ao lado da tabela desktop", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='medication-cards']").exists()).toBe(true);
    expect(wrapper.find("[data-test='med-card-1']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Falta Crítica");
  });

  it("mostra estado vazio quando o filtro não retorna resultados", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    vi.useFakeTimers();
    await wrapper.find("[data-test='search-input']").setValue("xyz-inexistente");
    await vi.advanceTimersByTimeAsync(300);
    await flushPromises();
    vi.useRealTimers();

    expect(wrapper.find("[data-test='pharmacy-empty']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Nenhum medicamento encontrado");
  });

  it("mostra estado vazio quando não há medicamentos cadastrados", async () => {
    listMedications.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-empty']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Nenhum medicamento cadastrado");
  });

  it("mostra skeleton de carregamento enquanto a API não responde", async () => {
    listMedications.mockImplementation(() => new Promise(() => {}));

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-loading']").exists()).toBe(true);
  });

  it("admin e nurse veem os botões de ação; caregiver não vê", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["admin"]);
    expect(wrapper.find("[data-test='btn-stock-in']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-new-medication']").exists()).toBe(true);

    const caregiver = await mountWithUser(["caregiver"]);
    expect(
      caregiver.wrapper.find("[data-test='btn-stock-in']").exists(),
    ).toBe(false);
    expect(
      caregiver.wrapper.find("[data-test='btn-new-medication']").exists(),
    ).toBe(false);
  });

  it("navega para /medicamentos/novo ao clicar em 'Cadastrar Medicamento'", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-new-medication']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medication-new");
  });

  it("links de edição apontam para /medicamentos/:id/editar", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    const editLink = wrapper.find("[data-test='med-edit-1']");
    expect(editLink.exists()).toBe(true);
    expect(editLink.attributes("href")).toContain("/medicamentos/1/editar");
  });

  it.each([
    ["admin", true],
    ["nurse", true],
    ["caregiver", false],
  ])("%s sees the edit buttons: %s (TASK-762)", async (role, visible) => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser([role]);

    expect(wrapper.find("[data-test='med-card-1']").exists()).toBe(true);
    for (const target of ["med-edit-1", "med-card-edit-1", "column-actions"]) {
      expect(wrapper.find(`[data-test='${target}']`).exists(), target).toBe(visible);
    }
  });

  it("writes the stock of a mobile card with its punctuation (TASK-762)", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.get("[data-test='med-card-1']").text()).toMatch(/Disponível: \d\S* \S+ \(Mín: \d\S* \S+\)/);
  });

  it("navega para a página de entrada de estoque ao clicar em 'Entrada de Estoque'", async () => {
    listMedications.mockResolvedValue(catalogMedications);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    const link = wrapper.find("[data-test='btn-stock-in']");
    expect(link.attributes("href")).toBe("/medicamentos/entrada-estoque");
    await link.trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("medications-stock-entry");
  });

  it("caregiver opens the page without an error or a storage locations request (TASK-761)", async () => {
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);
    listStorageLocations.mockRejectedValue({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(listStorageLocations).not.toHaveBeenCalled();
    expect(wrapper.text()).not.toContain("Você não tem permissão");
  });

  it("still shows a real failure of the medication list (TASK-761)", async () => {
    listStockAlerts.mockResolvedValue([]);
    listMedications.mockRejectedValue({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(wrapper.text()).toContain("Você não tem permissão");
  });
});
