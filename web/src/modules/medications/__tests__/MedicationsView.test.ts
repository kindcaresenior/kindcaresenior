import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listSchedules = vi.fn();
const confirmSchedule = vi.fn();
const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const listStockAlerts = vi.fn();

vi.mock("../api", () => ({
  listSchedules: (...args: unknown[]) => listSchedules(...args),
  confirmSchedule: (...args: unknown[]) => confirmSchedule(...args),
  cancelSchedule: vi.fn(),
  listMedications: (...args: unknown[]) => listMedications(...args),
  listStorageLocations: (...args: unknown[]) => listStorageLocations(...args),
  listStockAlerts: (...args: unknown[]) => listStockAlerts(...args),
}));

import MedicationsView from "../views/MedicationsView.vue";

const resident = { id: 1, name: "João Silva", room: "101", bed: null };

const medication = {
  id: 1,
  facility_id: 1,
  name: "Losartana",
  active_ingredient: "Losartana potássica",
  form: "tablet",
  stock_quantity: 100,
  stock_unit: "unidade",
  minimum_stock_threshold: 10,
  status: "active",
  created_at: "",
  updated_at: "",
  deleted_at: null,
};

// 11:00Z == 08:00 America/Sao_Paulo (turno Manhã)
const schedule = (overrides: Record<string, unknown> = {}) => ({
  id: 10,
  prescription_id: 1,
  resident_id: 1,
  medication_id: 1,
  scheduled_at: "2024-01-15T11:00:00Z",
  status: "pending",
  administered_at: null,
  administered_by: null,
  notes: null,
  created_at: "",
  updated_at: "",
  resident,
  medication,
  prescription: { id: 1, dosage: "50mg", route: "oral" },
  ...overrides,
});

const createTestRouter = () => {
  return createRouter({
    history: createWebHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      {
        path: "/medicamentos",
        name: "medications-hub",
        component: { template: "<div />" },
      },
      {
        path: "/residentes/:id",
        name: "resident-detail",
        component: { template: "<div />" },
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
  const wrapper = mount(MedicationsView, {
    global: { plugins: [pinia, router] },
  });
  await router.push("/medicamentos");
  await router.isReady();
  await flushPromises();
  return { wrapper, pinia, router };
};

describe("MedicationsView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listSchedules.mockReset();
    confirmSchedule.mockReset();
    listMedications.mockReset();
    listStorageLocations.mockReset();
    listStockAlerts.mockReset();
    listStorageLocations.mockResolvedValue([]);
  });

  it("renders page header with title and subtitle", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='page-title']").text()).toContain(
      "Gestão de Medicamentos",
    );
    expect(wrapper.text()).toContain("Gestão de agendamento e medicamentos");
  });

  it("loads schedules and renders the daily agenda for the selected date", async () => {
    listSchedules.mockResolvedValue([schedule()]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(listSchedules).toHaveBeenCalled();
    // Renderiza horário, residente e medicamento da dose no turno padrão (Manhã)
    expect(wrapper.text()).toContain("João Silva");
    expect(wrapper.text()).toContain("Losartana");
    expect(wrapper.text()).toContain("50mg");
  });

  it("renders empty state when there are no schedules for the date", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["admin"]);

    expect(wrapper.find("[data-test='schedules-empty']").exists()).toBe(true);
  });

  it("caregiver can confirm a pending dose on the agenda", async () => {
    listSchedules.mockResolvedValue([schedule()]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);
    confirmSchedule.mockResolvedValue(
      schedule({
        status: "administered",
        administered_at: "2024-01-15T11:05:00Z",
        administered_by: 1,
      }),
    );

    const { wrapper } = await mountWithUser(["caregiver"]);

    const confirmBtn = wrapper.find("[data-test='btn-confirm-schedule-10']");
    expect(confirmBtn.exists()).toBe(true);

    await confirmBtn.trigger("click");
    await flushPromises();

    expect(confirmSchedule).toHaveBeenCalledWith(10);
  });

  it("renders the mobile schedule list item alongside the desktop table", async () => {
    listSchedules.mockResolvedValue([schedule()]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(
      wrapper.find("[data-test='schedule-item-mobile']").exists(),
    ).toBe(true);
    expect(wrapper.text()).toContain("João Silva");
  });

  it("caregiver does NOT see the create medication button", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(
      wrapper.find("[data-test='btn-create-medication']").exists(),
    ).toBe(false);
  });

  it("admin and nurse see the create medication button", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["admin"]);

    expect(
      wrapper.find("[data-test='btn-create-medication']").exists(),
    ).toBe(true);
  });

  it("shows low stock alert in the Próximas Horas panel", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([
      { ...medication, id: 1, stock_quantity: 4, minimum_stock_threshold: 10 },
    ]);
    listStockAlerts.mockResolvedValue([
      {
        id: 1,
        medication_id: 1,
        facility_id: 1,
        triggered_at: "2024-01-15T08:00:00Z",
        resolved_at: null,
        status: "active",
        stock_at_trigger: 4,
        created_at: "",
        updated_at: "",
      },
    ]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='low-stock-alert-item']").exists()).toBe(
      true,
    );
  });

  it("shows the 'Tudo em dia' empty state when there are no alerts", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.find("[data-test='tudo-em-dia']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Tudo em dia");
    expect(wrapper.text()).toContain(
      "Não há alertas ou picos de administração previstos para as próximas horas.",
    );
    expect(wrapper.find("[data-test='next-hours-alerts']").exists()).toBe(
      false,
    );
  });

  it("renders the three metric cards (Pendentes, Realizados, Atrasados)", async () => {
    listSchedules.mockResolvedValue([
      schedule(),
      schedule({
        id: 11,
        status: "administered",
        administered_at: "2024-01-15T11:05:00Z",
        administered_by: 1,
      }),
      schedule({ id: 12, status: "late" }),
    ]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["admin"]);

    expect(wrapper.find("[data-test='stat-pending']").exists()).toBe(true);
    expect(wrapper.find("[data-test='stat-administered']").exists()).toBe(true);
    expect(wrapper.find("[data-test='stat-late']").exists()).toBe(true);
  });
});
