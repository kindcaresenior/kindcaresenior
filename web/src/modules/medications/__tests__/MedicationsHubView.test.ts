import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listSchedules = vi.fn();
const listMedications = vi.fn();
const listStockAlerts = vi.fn();
const updateMedication = vi.fn();

vi.mock("../api", () => ({
  listSchedules: (...args: unknown[]) => listSchedules(...args),
  confirmSchedule: vi.fn(),
  cancelSchedule: vi.fn(),
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStockAlerts: (...args: unknown[]) => listStockAlerts(...args),
  updateMedication: (...args: unknown[]) => updateMedication(...args),
}));

import MedicationsHubView from "../views/MedicationsHubView.vue";

const resident = { id: 1, name: "Maria Oliveira", room: "102", bed: null };

const medication = {
  id: 1,
  facility_id: 1,
  name: "Dipirona",
  active_ingredient: "Metamizol",
  form: "oral",
  dosage: "1g",
  stock_quantity: 60,
  stock_unit: "tablet",
  minimum_stock_threshold: 10,
  storage_conditions: "ambient",
  lot_number: null,
  expiration_date: null,
  prescription_type: null,
  instructions: null,
  status: "active",
  created_at: "",
  updated_at: "",
  deleted_at: null,
};

const lowStockMedication = {
  ...medication,
  id: 2,
  name: "Insulina",
  stock_quantity: 4,
  minimum_stock_threshold: 10,
  storage_conditions: "refrigerated",
  prescription_type: "special_control",
};

const outStockMedication = {
  ...medication,
  id: 3,
  name: "Ciprofloxacino",
  stock_quantity: 0,
  minimum_stock_threshold: 10,
};

const schedule = (overrides: Record<string, unknown> = {}) => ({
  id: 10,
  prescription_id: 1,
  resident_id: 1,
  medication_id: 1,
  scheduled_at: "2026-09-07T15:00:00Z",
  status: "pending",
  administered_at: null,
  administered_by: null,
  notes: null,
  created_at: "",
  updated_at: "",
  resident,
  medication,
  prescription: { id: 1, dosage: "1g", route: "oral" },
  ...overrides,
});

const createTestRouter = () => {
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      {
        path: "/medicamentos",
        name: "medications-hub",
        component: { template: "<div>hub</div>" },
      },
      {
        path: "/medicamentos/agenda",
        name: "medications-schedule",
        component: { template: "<div>agenda</div>" },
      },
      {
        path: "/medicamentos/farmacia",
        name: "medications-pharmacy",
        component: { template: "<div>farmacia</div>" },
      },
      {
        path: "/medicamentos/agendamento/novo",
        name: "medication-schedule-new",
        component: { template: "<div>novo-agendamento</div>" },
      },
    ],
  });
};

const mountWithUser = async (userRoles: string[]) => {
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

  const router = createTestRouter();
  const wrapper = mount(MedicationsHubView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/medicamentos");
  await router.isReady();
  await flushPromises();
  return { wrapper, pinia, router };
};

describe("MedicationsHubView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listSchedules.mockReset();
    listMedications.mockReset();
    listStockAlerts.mockReset();
  });

  it("renderiza header com badge, título e subtítulo", async () => {
    listSchedules.mockResolvedValue([schedule()]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='module-badge']").text()).toContain(
      "Módulo Clínico & Farmacêutico",
    );
    expect(wrapper.find("[data-test='page-title']").text()).toBe("Medicamentos");
    expect(wrapper.find("[data-test='page-subtitle']").text()).toContain(
      "Central de controle de aprazamentos",
    );
  });

  it("admin e nurse veem os botões de ação rápida", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    for (const role of ["admin", "nurse"]) {
      const { wrapper } = await mountWithUser([role]);
      expect(wrapper.find("[data-test='btn-stock-in']").exists()).toBe(true);
      expect(wrapper.find("[data-test='btn-new-schedule']").exists()).toBe(true);
    }
  });

  it("caregiver não vê os botões de ação rápida", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(wrapper.find("[data-test='btn-stock-in']").exists()).toBe(false);
    expect(wrapper.find("[data-test='btn-new-schedule']").exists()).toBe(false);
  });

  it("pilar de agenda reflete doses pendentes, realizadas e atrasadas", async () => {
    const now = "2026-09-07T15:00:00Z";
    listSchedules.mockResolvedValue([
      schedule({ id: 1, status: "pending", scheduled_at: now }),
      schedule({
        id: 2,
        status: "administered",
        scheduled_at: now,
        medication_id: 1,
      }),
      schedule({ id: 3, status: "late", scheduled_at: now }),
    ]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='agenda-pending-badge']").text()).toContain(
      "1 Pendentes Hoje",
    );
    expect(wrapper.find("[data-test='metric-realizados']").text()).toContain(
      "1 doses",
    );
    expect(wrapper.find("[data-test='metric-pendentes']").text()).toContain(
      "1 doses",
    );
    expect(wrapper.find("[data-test='metric-atrasados']").text()).toContain(
      "1 alertas",
    );
  });

  it("exibe próximo aprazamento com horário e contagem de residentes", async () => {
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    listSchedules.mockResolvedValue([
      schedule({ id: 1, scheduled_at: future }),
      schedule({ id: 2, scheduled_at: future }),
    ]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    const next = wrapper.find("[data-test='next-appointment']");
    expect(next.exists()).toBe(true);
    expect(wrapper.find("[data-test='next-peak-time']").text()).toMatch(
      /^\d{2}:\d{2}$/,
    );
    expect(
      wrapper.find("[data-test='next-peak-count']").text(),
    ).toContain("2 residentes aguardando medicação");
  });

  it("mostra estado vazio quando não há aprazamentos pendentes", async () => {
    listSchedules.mockResolvedValue([schedule({ status: "administered" })]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='next-appointment']").exists()).toBe(false);
    expect(wrapper.find("[data-test='next-appointment-empty']").exists()).toBe(
      true,
    );
  });

  it("pilar de farmácia reflete total, regular, reposição e zerados", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([
      medication,
      lowStockMedication,
      outStockMedication,
    ]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-active-badge']").text()).toContain(
      "3 Fármacos Ativos",
    );
    expect(wrapper.find("[data-test='metric-regular']").text()).toContain(
      "1 itens",
    );
    expect(wrapper.find("[data-test='metric-reposicao']").text()).toContain(
      "1 alertas",
    );
    expect(wrapper.find("[data-test='metric-zerados']").text()).toContain(
      "1 críticos",
    );
  });

  it("mostra alerta crítico quando há medicamento zerado", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication, outStockMedication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    const alert = wrapper.find("[data-test='pharmacy-critical']");
    expect(alert.exists()).toBe(true);
    expect(
      wrapper.find("[data-test='pharmacy-critical-title']").text(),
    ).toBe("Crítico");
    expect(alert.text()).toContain("Ciprofloxacino");
  });

  it("não mostra alerta de farmácia quando o estoque está saudável", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-critical']").exists()).toBe(false);
  });

  it("linha do tempo lista últimas checagens com status", async () => {
    listSchedules.mockResolvedValue([
      schedule({
        id: 1,
        status: "administered",
        scheduled_at: "2026-09-07T14:00:00Z",
      }),
      schedule({ id: 2, status: "late", scheduled_at: "2026-09-07T13:00:00Z" }),
    ]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    const items = wrapper.findAll("[data-test^='timeline-item-']");
    expect(items.length).toBe(2);
    expect(wrapper.find("[data-test='timeline']").text()).toContain(
      "Maria Oliveira",
    );
    expect(wrapper.find("[data-test='timeline']").text()).toContain("Checado");
    expect(wrapper.find("[data-test='timeline']").text()).toContain("Atrasado");
  });

  it("mostra estado vazio na linha do tempo sem checagens", async () => {
    listSchedules.mockResolvedValue([
      schedule({ status: "pending", scheduled_at: "2026-09-07T20:00:00Z" }),
    ]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='timeline-empty']").exists()).toBe(true);
    expect(wrapper.find("[data-test='timeline-item-0']").exists()).toBe(false);
  });

  it("conformidade sanitária conta controlados e termolábeis", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication, lowStockMedication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(
      wrapper.find("[data-test='conformity-controlled']").text(),
    ).toContain("1 fármacos controlados");
    expect(
      wrapper.find("[data-test='conformity-thermolabile']").text(),
    ).toContain("1 fármacos refrigerados");
  });

  it("respeita o status descontinuado excluindo do catálogo ativo", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([
      medication,
      { ...medication, id: 4, name: "Retirado", status: "discontinued" },
    ]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='pharmacy-active-badge']").text()).toContain(
      "1 Fármacos Ativos",
    );
  });

  it("botões dos pilares navegam para agenda e farmácia", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper, router } = await mountWithUser(["nurse"]);

    const agendaLink = wrapper.find("[data-test='btn-open-agenda']");
    expect(agendaLink.attributes("href")).toBe("/medicamentos/agenda");

    const pharmacyLink = wrapper.find("[data-test='btn-open-pharmacy']");
    expect(pharmacyLink.attributes("href")).toBe("/medicamentos/farmacia");

    expect(wrapper.find("[data-test='timeline-link']").exists()).toBe(true);
    expect(router.currentRoute.value.name).toBe("medications-hub");
  });

  it("verifica erro de carregamento exibido quando a API falha", async () => {
    listSchedules.mockRejectedValue(new Error("falha"));
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='hub-error']").exists()).toBe(true);
  });

  it("abre o modal ao clicar em 'Entrada de Estoque'", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='stock-entry-modal']").exists()).toBe(false);
    await wrapper.find("[data-test='btn-stock-in']").trigger("click");
    expect(wrapper.find("[data-test='stock-entry-modal']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Registrar Entrada de Estoque");
  });

  it("registra a entrada somando ao estoque e recarregando o catálogo", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);
    updateMedication.mockResolvedValue({ ...medication, stock_quantity: 210 });

    const { wrapper } = await mountWithUser(["nurse"]);

    await wrapper.find("[data-test='btn-stock-in']").trigger("click");
    await wrapper
      .find("[data-test='field-medication'] input")
      .setValue("Dipirona");
    const option = wrapper
      .findAll("[data-test='field-medication'] li[role='option']")
      .find((o) => o.text().includes("Dipirona"));
    await option!.trigger("mousedown");
    await wrapper.find("[data-test='field-batch']").setValue("LT-2024-88A");
    await wrapper.find("[data-test='field-quantity']").setValue(150);
    await wrapper.find("[data-test='field-expiration']").setValue("2026-12-31");
    await wrapper.find("[data-test='field-location']").setValue("cabinet_a1");
    await wrapper.find("[data-test='btn-confirm-stock']").trigger("click");
    await flushPromises();

    expect(updateMedication).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ stock_quantity: 210, lot_number: "LT-2024-88A" }),
    );
    expect(listMedications).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[data-test='stock-entry-modal']").exists()).toBe(false);
  });
});