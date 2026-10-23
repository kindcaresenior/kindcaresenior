import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const updateMedication = vi.fn();

vi.mock("../api", () => ({
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  listStockAlerts: vi.fn(),
  updateMedication: (...args: unknown[]) => updateMedication(...args),
  listSchedules: vi.fn(),
  confirmSchedule: vi.fn(),
  cancelSchedule: vi.fn(),
}));

import StockEntryView from "../views/StockEntryView.vue";

const medications = [
  {
    id: 1,
    facility_id: 1,
    name: "Losartana Potássica 50mg",
    active_ingredient: "Losartana potássica",
    form: "oral",
    dosage: "50mg",
    stock_quantity: 320,
    stock_unit: "tablet",
    minimum_stock_threshold: 100,
    storage_conditions: "ambient",
    lot_number: null,
    expiration_date: null,
    prescription_type: "standard",
    instructions: null,
    status: "active",
    created_at: null,
    updated_at: null,
    deleted_at: null,
  },
  {
    id: 2,
    facility_id: 1,
    name: "Insulina Glargina 100 UI/ml",
    active_ingredient: "Insulina glargina",
    form: "injectable",
    dosage: "Caneta Refil 3ml",
    stock_quantity: 12,
    stock_unit: "ampoule",
    minimum_stock_threshold: 15,
    storage_conditions: "refrigerated",
    lot_number: null,
    expiration_date: null,
    prescription_type: "standard",
    instructions: null,
    status: "active",
    created_at: null,
    updated_at: null,
    deleted_at: null,
  },
];

function buildRouter() {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      {
        path: "/medicamentos/entrada-estoque",
        name: "medications-stock-entry",
        component: StockEntryView,
      },
      {
        path: "/medicamentos",
        name: "medications-hub",
        component: { template: "<div>hub</div>" },
      },
      {
        path: "/medicamentos/farmacia",
        name: "medications-pharmacy",
        component: { template: "<div>farmacia</div>" },
      },
      {
        path: "/medicamentos/locais-armazenamento",
        name: "storage-locations",
        component: { template: "<div>storage</div>" },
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
  const wrapper = mount(StockEntryView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/medicamentos/entrada-estoque");
  await router.isReady();
  await flushPromises();
  return { wrapper, pinia, router };
}

async function selectMedication(
  wrapper: ReturnType<typeof mount>,
  query: string,
) {
  const input = wrapper.find("[data-test='field-medication'] input");
  await input.setValue(query);
  const options = wrapper.findAll(
    "[data-test='field-medication'] li[role='option']",
  );
  const target = options.find((o) => o.text().includes(query));
  expect(target?.exists()).toBe(true);
  await target!.trigger("mousedown");
}

async function fillValid(wrapper: ReturnType<typeof mount>) {
  await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
  await wrapper.find("[data-test='field-batch']").setValue("LT-2024-88A");
  await wrapper.find("[data-test='field-quantity']").setValue(150);
  await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
  await wrapper.find("[data-test='field-location']").setValue("2");
}

describe("StockEntryView", () => {
  const storageLocations = [
    { id: 1, facility_id: 1, name: "Armário A1", code: "cabinet_a1", description: null, icon: "shelves", is_active: true, created_at: null, updated_at: null, deleted_at: null },
    { id: 2, facility_id: 1, name: "Geladeira 01", code: "fridge_01", description: null, icon: "kitchen", is_active: true, created_at: null, updated_at: null, deleted_at: null },
  ];

  beforeEach(() => {
    setActivePinia(createPinia());
    listMedications.mockReset();
    listStorageLocations.mockReset();
    updateMedication.mockReset();
  });

  it("renderiza título, subtítulo, breadcrumb e todos os 9 campos", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='page-title']").text()).toContain(
      "Registrar Entrada de Estoque",
    );
    expect(wrapper.find("[data-test='page-subtitle']").text()).toContain(
      "novos lotes recebidos",
    );
    expect(wrapper.find("[data-test='btn-back']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Entrada de Estoque");

    for (const field of [
      "field-medication",
      "field-batch",
      "field-quantity",
      "field-manufactured",
      "field-expiration",
      "field-supplier",
      "field-invoice",
      "field-location",
      "field-notes",
    ]) {
      expect(wrapper.find(`[data-test='${field}']`).exists()).toBe(true);
    }
    expect(wrapper.find("[data-test='btn-cancel-stock']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-confirm-stock']").exists()).toBe(true);
  });

  it("exibe ícones move_to_inbox, shelves e check_circle do layout", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.text()).toContain("move_to_inbox");
    expect(wrapper.text()).toContain("shelves");
    expect(wrapper.text()).toContain("check_circle");
  });

  it("filtra o catálogo ao digitar e exibe o ícone do fármaco na opção", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper
      .find("[data-test='field-medication'] input")
      .setValue("insulina");
    const options = wrapper.findAll(
      "[data-test='field-medication'] li[role='option']",
    );
    expect(options.length).toBe(1);
    expect(options[0].text()).toContain("Insulina Glargina 100 UI/ml");
    expect(options[0].text()).toContain("vaccines");
    expect(wrapper.text()).not.toContain("Losartana Potássica 50mg");
  });

  it("bloqueia submit inválido e mostra erros dos obrigatórios", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    expect(updateMedication).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Selecione o medicamento");
  });

  it("registra a entrada somando ao estoque e navega para a farmácia", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    updateMedication.mockResolvedValue({
      ...medications[1],
      stock_quantity: 162,
    });

    const { wrapper, router } = await mountWithUser(["nurse"]);

    await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
    await wrapper.find("[data-test='field-batch']").setValue("LT-2024-88A");
    await wrapper.find("[data-test='field-quantity']").setValue(150);
    await wrapper.find("[data-test='field-manufactured']").setValue("2024-01-10");
    await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
    await wrapper.find("[data-test='field-supplier']").setValue("EMS");
    await wrapper.find("[data-test='field-invoice']").setValue("NF-e 004.892");
    await wrapper.find("[data-test='field-location']").setValue("2");
    await wrapper.find("[data-test='field-notes']").setValue("Lacres intactos");

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();

    expect(updateMedication).toHaveBeenCalledWith(
      2,
      expect.objectContaining({
        stock_quantity: 162,
        lot_number: "LT-2024-88A",
        expiration_date: "2026-12-31",
        storage_location_id: 2,
      }),
    );
    // Após sucesso, navega para a farmácia
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("medications-pharmacy");
  });

  it("rejeita validade anterior à fabricação", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
    await wrapper.find("[data-test='field-batch']").setValue("LT-2024-88A");
    await wrapper.find("[data-test='field-quantity']").setValue(150);
    await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
    await wrapper.find("[data-test='field-location']").setValue("2");
    await wrapper
      .find("[data-test='field-manufactured']")
      .setValue("2026-12-31");
    await wrapper.find("[data-test='field-expiration']").setValue("2024-01-01");

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");

    expect(updateMedication).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("posterior à fabricação");
  });

  it("botão Cancelar navega de volta para a farmácia", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-cancel-stock']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications-pharmacy");
  });

  it("botão de volta (breadcrumb) navega para o hub de medicamentos", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-back']").trigger("click");
    await flushPromises();

    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("formulário permanece visível durante carregamento de medicamentos", async () => {
    listMedications.mockImplementation(() => new Promise(() => {}));

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='stock-entry-page']").exists()).toBe(true);
    expect(wrapper.find("[data-test='stock-entry-form']").exists()).toBe(true);
  });

  it("mostra aviso quando não há locais de armazenamento ativos", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='no-storage-locations']").exists()).toBe(true);
    expect(wrapper.find("[data-test='field-location']").exists()).toBe(false);
  });

  it("carrega locais de armazenamento na montagem do componente", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    await mountWithUser(["nurse"]);

    expect(listStorageLocations).toHaveBeenCalledTimes(1);
  });
});
