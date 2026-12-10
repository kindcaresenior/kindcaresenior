import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const createStockEntry = vi.fn();

vi.mock("../api", () => ({
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  listStockAlerts: vi.fn(),
  createStockEntry: (...args: unknown[]) => createStockEntry(...args),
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

describe("StockEntryView", () => {
  const storageLocations = [
    { id: 1, facility_id: 1, name: "Armário A1", code: "cabinet_a1", description: null, icon: "shelves", is_active: true, created_at: null, updated_at: null, deleted_at: null },
    { id: 2, facility_id: 1, name: "Geladeira 01", code: "fridge_01", description: null, icon: "kitchen", is_active: true, created_at: null, updated_at: null, deleted_at: null },
  ];

  beforeEach(() => {
    setActivePinia(createPinia());
    listMedications.mockReset();
    listStorageLocations.mockReset();
    createStockEntry.mockReset();
  });

  it("expiration date has no custom calendar icon (ISSUE-012)", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    const container = wrapper.get("#stock-expiration").element.parentElement!;
    const icons = Array.from(container.querySelectorAll(".material-symbols-outlined")).map((e) => e.textContent?.trim());
    expect(icons).not.toContain("calendar_month");
    expect(icons).not.toContain("calendar_today");
  });

  it("renderiza título, subtítulo, breadcrumb e os cinco campos na ordem esperada", async () => {
    listMedications.mockResolvedValue(medications);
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
    expect(wrapper.get("nav").attributes("aria-label")).toBe("Trilha de navegação");

    expect(wrapper.findAll("form [data-test^='field-']").map((field) => field.attributes("data-test"))).toEqual([
      "field-medication",
      "field-quantity",
      "field-batch",
      "field-expiration",
      "field-location",
    ]);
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

  it("mostra a unidade do medicamento escolhido na quantidade e a troca com ele", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    const { wrapper } = await mountWithUser(["nurse"]);

    // No medication chosen: no unit (TASK-766).
    expect(wrapper.find("[data-test='quantity-unit']").exists()).toBe(false);
    expect(wrapper.get("[data-test='field-quantity']").attributes("aria-describedby")).toBeUndefined();
    await selectMedication(wrapper, "Losartana Potássica 50mg");
    expect(wrapper.get("[data-test='quantity-unit']").text()).toBe("Comprimidos");
    // Screen readers hear the unit when the field gets focus.
    const describedBy = wrapper.get("[data-test='field-quantity']").attributes("aria-describedby");
    expect(wrapper.get(`#${describedBy}`).text()).toBe("Comprimidos");
    await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
    expect(wrapper.get("[data-test='quantity-unit']").text()).toBe("Ampolas");
  });

  it("bloqueia submit inválido e mostra erros dos obrigatórios", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    expect(createStockEntry).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("Selecione o medicamento");
  });

  async function fillEntry(wrapper: ReturnType<typeof mount>, extra: Record<string, string | number> = {}) {
    await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
    await wrapper.find("[data-test='field-batch']").setValue(extra.batch ?? "LT-2024-88A");
    await wrapper.find("[data-test='field-quantity']").setValue(extra.quantity ?? 150);
    await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
    await wrapper.find("[data-test='field-location']").setValue("2");
  }

  const apiError = (status: number, data: Record<string, unknown>) => ({ response: { status, data } });

  it("registra a entrada por delta sem somar saldo no cliente e navega para a farmácia", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    createStockEntry.mockResolvedValue({ ...medications[1], stock_quantity: 162 });
    const { toasts } = (await import("@/shared/composables/useToast")).useToast();
    toasts.value = [];

    const { wrapper, router } = await mountWithUser(["nurse"]);
    await fillEntry(wrapper, { batch: "  LT-2024-88A  " });
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();

    expect(createStockEntry).toHaveBeenCalledTimes(1);
    expect(toasts.value.some((x) => x.type === "success")).toBe(true);
    expect(createStockEntry).toHaveBeenCalledWith(2, {
      quantity: 150,
      expected_stock_unit: "ampoule",
      lot_number: "LT-2024-88A",
      expiration_date: "2026-12-31",
      storage_location_id: 2,
    });
    const payload = createStockEntry.mock.calls[0][1] as Record<string, unknown>;
    for (const key of ["stock_quantity", "supplier", "invoice", "notes", "manufactured_at"]) {
      expect(payload).not.toHaveProperty(key);
    }
    // success reloads the catalog (mount + after the entry)
    expect(listMedications.mock.calls.length).toBeGreaterThanOrEqual(2);
    await flushPromises();
    expect(router.currentRoute.value.name).toBe("medications-pharmacy");
  });

  it("omite os campos indisponíveis e seus avisos", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    for (const field of ["field-manufactured", "field-supplier", "field-invoice", "field-notes", "field-unavailable-hint"]) {
      expect(wrapper.find(`[data-test='${field}']`).exists()).toBe(false);
    }
    expect(wrapper.text()).not.toContain("Ainda não é possível registrar este campo.");
  });

  it("não dispara duas requisições com clique duplo", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    createStockEntry.mockImplementation(() => new Promise(() => {}));

    const { wrapper } = await mountWithUser(["nurse"]);
    await fillEntry(wrapper);
    const button = wrapper.find("[data-test='btn-confirm-stock']");
    await button.trigger("click");
    await button.trigger("click");
    await flushPromises();

    expect(createStockEntry).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["medicamento descontinuado", 422, { errors: { medication: ["Stock cannot be added to a discontinued medication."] } }, "descontinuado"],
    ["quantidade inválida", 422, { errors: { quantity: ["The quantity field must be at least 0.01."] } }, ""],
    ["local inválido", 422, { errors: { storage_location_id: ["The selected storage location id is invalid."] } }, ""],
    ["sem permissão", 403, { message: "This action is unauthorized." }, ""],
  ])("mostra erro traduzido para %s", async (_name, status, data, expected) => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    createStockEntry.mockRejectedValue(apiError(status, data));
    const { toasts } = (await import("@/shared/composables/useToast")).useToast();
    toasts.value = [];

    const { wrapper } = await mountWithUser(["nurse"]);
    await fillEntry(wrapper);
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();

    const message = toasts.value.find((t) => t.type === "error")?.message ?? "";
    expect(message).not.toBe("");
    expect(message).not.toMatch(/Stock cannot|The quantity|unauthorized|selected storage/);
    if (expected === "descontinuado") expect(message).toContain("descontinuado");
  });

  it("409 de unidade: recarrega, limpa a quantidade e exige revisão sem reenviar", async () => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    createStockEntry.mockRejectedValueOnce(
      apiError(409, { message: "The stock unit changed. Reload the medication and review the quantity." }),
    );

    const { toasts } = (await import("@/shared/composables/useToast")).useToast();
    toasts.value = [];
    const { wrapper } = await mountWithUser(["nurse"]);
    await fillEntry(wrapper);
    // the unit changed on the server meanwhile
    listMedications.mockResolvedValue([medications[0], { ...medications[1], stock_unit: "ml" }]);
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();

    expect(createStockEntry).toHaveBeenCalledTimes(1);
    expect(toasts.value.some((x) => x.type === "error" && x.message.includes("unidade de estoque mudou"))).toBe(true);
    expect((wrapper.find("[data-test='field-quantity']").element as HTMLInputElement).value).toBe("");
    expect(wrapper.find("[data-test='stock-entry-unit-review']").exists()).toBe(true);

    createStockEntry.mockResolvedValue({ ...medications[1], stock_unit: "ml" });
    await wrapper.find("[data-test='field-quantity']").setValue(5);
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();
    expect(createStockEntry).toHaveBeenLastCalledWith(2, expect.objectContaining({ expected_stock_unit: "ml", quantity: 5 }));
  });

  it("oferece todos os medicamentos ativos quando o catálogo tem mais de 20, em 3 páginas", async () => {
    const many = Array.from({ length: 55 }, (_, i) => ({
      ...medications[0], id: 100 + i, name: `Medicamento ${String(i + 1).padStart(2, "0")} teste`,
    }));
    listMedications.mockImplementation(async (params?: { page?: number }) => {
      const page = params?.page ?? 1;
      return many.slice((page - 1) * 20, page * 20);
    });
    listStorageLocations.mockResolvedValue(storageLocations);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(listMedications).toHaveBeenCalledWith({ page: 3 });
    await wrapper.find("[data-test='field-medication'] input").setValue("Medicamento 55");
    const options = wrapper.findAll("[data-test='field-medication'] li[role='option']");
    expect(options.length).toBe(1);
    expect(options[0].text()).toContain("Medicamento 55 teste");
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

  it.each([
    ["medications", listMedications],
    ["storage locations", listStorageLocations],
  ])("shows the error when the %s fail to load (TASK-761)", async (_, failing) => {
    listMedications.mockResolvedValue(medications);
    listStorageLocations.mockResolvedValue(storageLocations);
    failing.mockRejectedValue({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.get("[data-test='stock-entry-error']").text()).toContain("Você não tem permissão");
  });
});
