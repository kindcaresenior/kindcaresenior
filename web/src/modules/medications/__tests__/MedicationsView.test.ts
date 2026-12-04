import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { setUser } from "../../../shared/stores/auth";

const listSchedules = vi.fn();
const confirmSchedule = vi.fn();
const cancelSchedule = vi.fn();
const listMedications = vi.fn();
const listStorageLocations = vi.fn();
const listStockAlerts = vi.fn();

vi.mock("../api", () => ({
  listSchedules: (...args: unknown[]) => listSchedules(...args),
  confirmSchedule: (...args: unknown[]) => confirmSchedule(...args),
  cancelSchedule: (...args: unknown[]) => cancelSchedule(...args),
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
  administrable_at: "2024-01-15T11:00:00Z",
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
    global: { plugins: [pinia, router], stubs: { teleport: true } },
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
    cancelSchedule.mockReset();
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
    expect(wrapper.find("h4").text()).toContain("Próximas Horas");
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

  it("'Ver Agendamentos' shows today's pending doses and scrolls to the list", async () => {
    listSchedules.mockResolvedValue([schedule()]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;

    const { wrapper } = await mountWithUser(["nurse"]);
    listSchedules.mockClear();

    await wrapper.find("[data-test='view-schedules-btn']").trigger("click");
    await flushPromises();

    const today = new Date();
    const localToday = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    expect(listSchedules).toHaveBeenCalledWith({ date: localToday });
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(1);
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("'Baixo Estoque' ignores discontinued medications", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([
      { ...medication, id: 1, stock_quantity: 0, minimum_stock_threshold: 20, status: "discontinued" },
    ]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.text()).not.toContain("abaixo do estoque mínimo");
    expect(wrapper.find("[data-test='next-hours-alerts']").exists()).toBe(false);
  });

  it("'Baixo Estoque' counts an active medication below the minimum", async () => {
    listSchedules.mockResolvedValue([]);
    listMedications.mockResolvedValue([
      { ...medication, id: 1, stock_quantity: 5, minimum_stock_threshold: 20, status: "active" },
    ]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    expect(wrapper.text()).toContain("abaixo do estoque mínimo");
  });

  it("the 'Atrasadas' filter lists only late doses and keeps the totals of the whole day", async () => {
    listSchedules.mockResolvedValue([
      schedule({ id: 10, status: "late" }),
      schedule({ id: 11, status: "late", resident: { ...resident, name: "Ana" } }),
      schedule({ id: 12, status: "pending" }),
      schedule({ id: 13, status: "administered", administered_at: "2024-01-15T11:05:00Z", administered_by: 1 }),
    ]);
    listMedications.mockResolvedValue([medication]);
    listStockAlerts.mockResolvedValue([]);

    const { wrapper } = await mountWithUser(["nurse"]);

    const labels = wrapper.findAll("button").map((b) => b.text());
    expect(labels).toEqual(expect.arrayContaining(["Todas", "Pendentes", "Atrasadas", "Administradas"]));
    const totals = () => ({
      pending: wrapper.find("[data-test='stat-pending']").text(),
      administered: wrapper.find("[data-test='stat-administered']").text(),
      late: wrapper.find("[data-test='stat-late']").text(),
    });
    const before = totals();

    listSchedules.mockClear();
    await wrapper.findAll("button").find((b) => b.text() === "Atrasadas")!.trigger("click");
    await flushPromises();

    expect(listSchedules).not.toHaveBeenCalled();
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(2);
    expect(totals()).toEqual(before);
    expect(totals().late).toContain("2");
  });

  describe("actions menu and dose cancellation", () => {
    const setup = async (roles: string[], list = [schedule()]) => {
      listSchedules.mockResolvedValue(list);
      listMedications.mockResolvedValue([medication]);
      listStockAlerts.mockResolvedValue([]);
      return mountWithUser(roles);
    };

    const openCancelModal = async (wrapper: Awaited<ReturnType<typeof setup>>["wrapper"]) => {
      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      await wrapper.find("[data-test='menu-cancel-dose']").trigger("click");
    };

    it("opens the menu with the resident link and the cancel action", async () => {
      const { wrapper } = await setup(["nurse"]);
      expect(wrapper.find("[data-test='schedule-menu']").exists()).toBe(false);

      await wrapper.find("[data-test='btn-more-10']").trigger("click");

      expect(wrapper.find("[data-test='schedule-menu']").attributes("role")).toBe("menu");
      expect(wrapper.find("[data-test='menu-view-resident']").exists()).toBe(true);
      expect(wrapper.find("[data-test='menu-cancel-dose']").exists()).toBe(true);
    });

    it("closes the menu with Escape and on backdrop click", async () => {
      const { wrapper } = await setup(["nurse"]);
      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      await wrapper.find("[data-test='schedule-menu']").trigger("keydown", { key: "Escape" });
      expect(wrapper.find("[data-test='schedule-menu']").exists()).toBe(false);

      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      await wrapper.find("[data-test='schedule-menu-backdrop']").trigger("click");
      expect(wrapper.find("[data-test='schedule-menu']").exists()).toBe(false);
    });

    it("navigates to the resident profile", async () => {
      const { wrapper, router } = await setup(["nurse"]);
      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      await wrapper.find("[data-test='menu-view-resident']").trigger("click");
      await flushPromises();
      expect(router.currentRoute.value.name).toBe("resident-detail");
      expect(router.currentRoute.value.params.id).toBe("1");
    });

    it("hides cancel for administered and cancelled doses", async () => {
      const { wrapper } = await setup(["nurse"], [
        schedule({ id: 10, status: "administered" }),
      ]);
      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      expect(wrapper.find("[data-test='menu-view-resident']").exists()).toBe(true);
      expect(wrapper.find("[data-test='menu-cancel-dose']").exists()).toBe(false);
    });

    it("offers cancel for a late dose", async () => {
      const { wrapper } = await setup(["caregiver"], [schedule({ status: "late" })]);
      await wrapper.find("[data-test='btn-more-10']").trigger("click");
      expect(wrapper.find("[data-test='menu-cancel-dose']").exists()).toBe(true);
    });

    it("requires a reason before cancelling", async () => {
      const { wrapper } = await setup(["nurse"]);
      await openCancelModal(wrapper);

      await wrapper.find("[data-test='cancel-reason']").setValue("   ");
      await wrapper.find("[data-test='cancel-submit']").trigger("click");

      expect(wrapper.find("[data-test='cancel-reason-error']").exists()).toBe(true);
      expect(cancelSchedule).not.toHaveBeenCalled();
    });

    it("cancels the dose with the trimmed reason and updates the list", async () => {
      const { wrapper } = await setup(["nurse"]);
      cancelSchedule.mockResolvedValue(
        schedule({ status: "cancelled", notes: "Em jejum" }),
      );
      await openCancelModal(wrapper);

      await wrapper.find("[data-test='cancel-reason']").setValue("  Em jejum  ");
      await wrapper.find("[data-test='cancel-submit']").trigger("click");
      await flushPromises();

      expect(cancelSchedule).toHaveBeenCalledWith(10, "Em jejum");
      expect(wrapper.find("[data-test='cancel-form']").exists()).toBe(false);
      expect(wrapper.find("[data-test='btn-confirm-schedule-10']").exists()).toBe(false);
      expect(wrapper.text()).toContain("Cancelado");
    });

    it("keeps the modal open with the reason when the API refuses", async () => {
      const { wrapper } = await setup(["nurse"]);
      cancelSchedule.mockRejectedValue({
        response: { status: 500, data: { message: "Server error" } },
      });
      await openCancelModal(wrapper);

      await wrapper.find("[data-test='cancel-reason']").setValue("Em jejum");
      await wrapper.find("[data-test='cancel-submit']").trigger("click");
      await flushPromises();

      expect(wrapper.find("[data-test='cancel-form']").exists()).toBe(true);
      expect(
        (wrapper.find("[data-test='cancel-reason']").element as HTMLTextAreaElement).value,
      ).toBe("Em jejum");
      expect(wrapper.find("[data-test='cancel-error']").exists()).toBe(true);
    });

    it("closes the modal without calling the API on Voltar", async () => {
      const { wrapper } = await setup(["nurse"]);
      await openCancelModal(wrapper);
      await wrapper.find("[data-test='cancel-back']").trigger("click");
      expect(wrapper.find("[data-test='cancel-form']").exists()).toBe(false);
      expect(cancelSchedule).not.toHaveBeenCalled();
    });
  });

  it("caregiver opens the page without an error or a storage locations request (TASK-761)", async () => {
    listSchedules.mockResolvedValue([]);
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
    listSchedules.mockResolvedValue([]);
    listStockAlerts.mockResolvedValue([]);
    listMedications.mockRejectedValue({
      response: { status: 403, data: { message: "This action is unauthorized." } },
    });

    const { wrapper } = await mountWithUser(["caregiver"]);

    expect(wrapper.text()).toContain("Você não tem permissão");
  });
});
