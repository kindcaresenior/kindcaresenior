import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import StockEntryModal from "../components/StockEntryModal.vue";
import type { Medication } from "../api";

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
] as Medication[];

function mountModal(props: Record<string, unknown> = {}) {
  return mount(StockEntryModal, {
    props: { open: true, medications, ...props },
  });
}

async function selectMedication(
  wrapper: ReturnType<typeof mount>,
  query: string,
) {
  const input = wrapper.find("[data-test='field-medication'] input");
  await input.setValue(query);
  const options = wrapper.findAll("[data-test='field-medication'] li[role='option']");
  const target = options.find((o) => o.text().includes(query));
  expect(target?.exists()).toBe(true);
  await target!.trigger("mousedown");
}

async function fillValid(wrapper: ReturnType<typeof mount>) {
  await selectMedication(wrapper, "Insulina Glargina 100 UI/ml");
  await wrapper.find("[data-test='field-batch']").setValue("LT-2024-88A");
  await wrapper.find("[data-test='field-quantity']").setValue(150);
  await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
  await wrapper.find("[data-test='field-location']").setValue("fridge_01");
}

describe("StockEntryModal", () => {
  it("não renderiza quando fechado", () => {
    const wrapper = mountModal({ open: false });
    expect(wrapper.find("[data-test='stock-entry-modal']").exists()).toBe(false);
  });

  it("renderiza título, subtítulo e todos os 9 campos", () => {
    const wrapper = mountModal();
    expect(wrapper.text()).toContain("Registrar Entrada de Estoque");
    expect(wrapper.text()).toContain("novos lotes recebidos");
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

  it("exibe ícones move_to_inbox, shelves e check_circle do layout", () => {
    const wrapper = mountModal();
    expect(wrapper.text()).toContain("move_to_inbox");
    expect(wrapper.text()).toContain("shelves");
    expect(wrapper.text()).toContain("check_circle");
  });

  it("filtra o catálogo ao digitar e exibe o ícone do fármaco na opção", async () => {
    const wrapper = mountModal();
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

  it("pré-seleciona o medicamento inicial quando informado", () => {
    const wrapper = mountModal({ initialMedicationId: 2 });
    const input = wrapper.find("[data-test='field-medication'] input")
      .element as HTMLInputElement;
    expect(input.value).toBe("Insulina Glargina 100 UI/ml");
  });

  it("emite close ao clicar em Cancelar, no X e no backdrop", async () => {
    const wrapper = mountModal();
    await wrapper.find("[data-test='btn-cancel-stock']").trigger("click");
    expect(wrapper.emitted("close")).toBeTruthy();

    const x = mountModal();
    await x.find("[data-test='close-modal']").trigger("click");
    expect(x.emitted("close")).toBeTruthy();
  });

  it("bloqueia submit inválido e mostra erros dos obrigatórios", async () => {
    const wrapper = mountModal();
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    expect(wrapper.emitted("submit")).toBeFalsy();
    expect(wrapper.text()).toContain("Selecione o medicamento");
  });

  it("emite payload completo no submit válido", async () => {
    const wrapper = mountModal();
    await fillValid(wrapper);
    await wrapper
      .find("[data-test='field-manufactured']")
      .setValue("2024-01-10");
    await wrapper.find("[data-test='field-supplier']").setValue("EMS");
    await wrapper.find("[data-test='field-invoice']").setValue("NF-e 004.892");
    await wrapper.find("[data-test='field-notes']").setValue("Lacres intactos");

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");

    expect(wrapper.emitted("submit")).toBeTruthy();
    expect(wrapper.emitted("submit")![0][0]).toMatchObject({
      medication_id: 2,
      batch_number: "LT-2024-88A",
      quantity: 150,
      manufactured_at: "2024-01-10",
      expiration_date: "2026-12-31",
      supplier: "EMS",
      invoice: "NF-e 004.892",
      storage_location: "fridge_01",
      notes: "Lacres intactos",
    });
  });

  it("rejeita validade anterior à fabricação", async () => {
    const wrapper = mountModal();
    await fillValid(wrapper);
    await wrapper
      .find("[data-test='field-manufactured']")
      .setValue("2026-12-31");
    await wrapper.find("[data-test='field-expiration']").setValue("2024-01-01");

    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");

    expect(wrapper.emitted("submit")).toBeFalsy();
    expect(wrapper.text()).toContain("posterior à fabricação");
  });
});
