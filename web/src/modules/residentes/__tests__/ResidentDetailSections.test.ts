import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { nextTick, ref } from "vue";
import { setUser } from "@/shared/stores/auth";

const mockClearError = vi.fn(() => {
  mockAllergiesError.value = null;
  mockNotesError.value = null;
  mockHealthError.value = null;
});
const mockLoadAll = vi.fn().mockResolvedValue(undefined);
const mockLoadMore = vi.fn().mockResolvedValue(undefined);
const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockRemove = vi.fn();
const mockAddAllergy = vi.fn();
const mockCatalog = vi.fn();
vi.mock("@/modules/allergies/api", () => ({ listAllergyCatalog: (...args: unknown[]) => mockCatalog(...args) }));
const mockConfirmSchedule = vi.fn();
const mockRegisterSosDose = vi.fn();

const mockAllergies = ref<{ id: number; name: string; severity: string; notes: string | null; identified_at: string | null }[]>([]);
const mockAllergiesError = ref<string | null>(null);
const mockAllergiesLoading = ref(false);
const mockNotes = ref<{ id: number; resident_id: number; author_id: number; author?: { id: number; name: string } | null; note: string; shift: string; recorded_at: string; created_at: string; updated_at: string }[]>([]);
const mockNotesError = ref<string | null>(null);
const mockNotesLoading = ref(false);
const mockLoadingMore = ref(false);
const mockPage = ref(1);
const mockLastPage = ref(1);
const mockHealthRecords = ref<{ category?: string; id: number; resident_id: number; author_id: number; condition: string; description: string | null; diagnosed_at: string | null; status: string; created_at: string; updated_at: string }[]>([]);
const mockHealthError = ref<string | null>(null);
const mockHealthLoading = ref(false);
const mockPrescriptions = ref<never[]>([]);
const mockSchedules = ref<{ id: number; prescription_id: number; resident_id: number; medication_id: number; scheduled_at: string; administrable_at?: string | null; status: string; administered_at: string | null; administered_by: number | null; notes: string | null; created_at: string; updated_at: string }[]>([]);
const mockMedications = ref<never[]>([]);
const mockPendingAdministrationIds = ref<number[]>([]);
const mockPendingSosIds = ref<number[]>([]);
let mockPrescriptionResidentId = 1;

vi.mock("@/modules/allergies", () => ({
  useAllergiesStore: () => ({
    allergies: mockAllergies,
    loading: mockAllergiesLoading,
    error: mockAllergiesError,
    loadAll: mockLoadAll,
    clearError: mockClearError,
    add: mockAddAllergy,
    remove: vi.fn(),
  }),
}));

vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => ({
    residentId: 1,
    notes: mockNotes,
    loading: mockNotesLoading,
    loadingMore: mockLoadingMore,
    error: mockNotesError,
    page: mockPage,
    lastPage: mockLastPage,
    total: ref(0),
    loadAll: mockLoadAll,
    loadMore: mockLoadMore,
    clearError: mockClearError,
    create: mockCreate,
    update: mockUpdate,
    remove: mockRemove,
  }),
}));

vi.mock("@/modules/health-records", () => ({
  useHealthRecordsStore: () => ({
    records: mockHealthRecords,
    loading: mockHealthLoading,
    error: mockHealthError,
    loadAll: mockLoadAll,
    clearError: mockClearError,
    create: mockCreate,
    update: vi.fn(),
    remove: vi.fn(),
  }),
}));

vi.mock("@/modules/prescriptions", () => ({
  usePrescriptionsStore: () => ({
    residentId: mockPrescriptionResidentId,
    prescriptions: mockPrescriptions,
    schedules: mockSchedules,
    medicationsCatalog: mockMedications,
    pendingAdministrationIds: mockPendingAdministrationIds,
    pendingSosIds: mockPendingSosIds,
    loading: false,
    error: null,
    loadAll: mockLoadAll,
    confirmSchedule: mockConfirmSchedule,
    suspendPrescription: vi.fn(),
    registerSosDose: mockRegisterSosDose,
  }),
}));

import AllergiesSection from "../views/sections/AllergiesSection.vue";
import NursingNotesSection from "../views/sections/NursingNotesSection.vue";
import HealthRecordsSection from "../views/sections/HealthRecordsSection.vue";
import ResidentMedicationsSection from "../views/sections/ResidentMedicationsSection.vue";

const createRouterWithMedRoutes = () =>
  createRouter({
    history: createWebHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      {
        path: "/medicamentos/agendamento/novo",
        name: "medication-schedule-new",
        component: { template: "<div />" },
      },
      {
        path: "/medicamentos/agendamento/:residentId/:id/editar",
        name: "medication-schedule-edit",
        component: { template: "<div />" },
      },
    ],
  });

const mountSection = async (
  component: typeof AllergiesSection,
  roles: string[] = ["admin"],
) => {
  const pinia = createPinia();
  setActivePinia(pinia);
  const router = createRouterWithMedRoutes();
  setUser({
    id: 1,
    name: "Ana Costa",
    email: "ana@test.com",
    facility_id: 1,
    status: "active",
    roles,
  });
  const wrapper = mount(component, {
    props: { residentId: 1 },
    global: { plugins: [pinia, router], stubs: { teleport: true } },
  });
  await router.push("/");
  await flushPromises();
  return { wrapper, router };
};

beforeEach(() => {
  mockClearError.mockClear();
  mockClearError.mockImplementation(() => {
    mockAllergiesError.value = null;
    mockNotesError.value = null;
    mockHealthError.value = null;
  });
  mockLoadAll.mockClear();
  mockLoadAll.mockResolvedValue(undefined);
  mockLoadMore.mockClear();
  mockLoadMore.mockResolvedValue(undefined);
  mockCreate.mockClear();
  mockAddAllergy.mockClear();
  mockAddAllergy.mockResolvedValue(undefined);
  mockCatalog.mockReset().mockResolvedValue([]);
  mockConfirmSchedule.mockClear();
  mockRegisterSosDose.mockClear();
  mockAllergies.value = [];
  mockAllergiesError.value = null;
  mockAllergiesLoading.value = false;
  mockNotes.value = [];
  mockNotesError.value = null;
  mockNotesLoading.value = false;
  mockLoadingMore.value = false;
  mockPage.value = 1;
  mockLastPage.value = 1;
  mockHealthRecords.value = [];
  mockHealthError.value = null;
  mockHealthLoading.value = false;
  mockPrescriptions.value = [];
  mockSchedules.value = [];
  mockMedications.value = [];
  mockPendingAdministrationIds.value = [];
  mockPendingSosIds.value = [];
});

describe("AllergiesSection", () => {
  it.each([
    [" pólen ", [{ id: 1, name: "Polen", category: null }], { allergy_id: 1 }],
    ["Leite", [{ id: 1, name: "Polen", category: null }], { name: "Leite" }],
    ["polen", [{ id: 1, name: "Polen", category: null }, { id: 2, name: "Pólen", category: null }], { name: "polen" }],
  ])("picks the catalog entry for %s only when there is a single match", async (name, items, expected) => {
    mockCatalog.mockResolvedValue(items);
    const { wrapper } = await mountSection(AllergiesSection);
    await wrapper.get("[data-test='btn-add-allergy']").trigger("click");
    await flushPromises();
    expect(wrapper.findAll("#allergy-catalog option")).toHaveLength(items.length);
    await wrapper.get("#allergy-name").setValue(name);
    await wrapper.get("[data-test='allergy-form']").trigger("submit");
    expect(mockAddAllergy).toHaveBeenCalledWith(1, expect.objectContaining(expected));
  });

  it("keeps free text usable when the catalog fails", async () => {
    mockCatalog.mockRejectedValue(new Error("unavailable"));
    const { wrapper } = await mountSection(AllergiesSection);
    await wrapper.get("[data-test='btn-add-allergy']").trigger("click");
    await flushPromises();
    await wrapper.get("#allergy-name").setValue("Leite");
    await wrapper.get("[data-test='allergy-form']").trigger("submit");
    expect(mockAddAllergy).toHaveBeenCalledWith(1, expect.objectContaining({ name: "Leite" }));
  });
  it("loads allergies on mount", async () => {
    await mountSection(AllergiesSection);
    expect(mockLoadAll).toHaveBeenCalledWith(1);
  });

  it("reopens a usable form after a submit error without reload", async () => {
    const { wrapper } = await mountSection(AllergiesSection);
    mockAllergiesError.value = "Erro ao adicionar alergia";
    await wrapper.vm.$nextTick();

    await wrapper.find("[data-test='btn-add-allergy']").trigger("click");

    expect(mockClearError).toHaveBeenCalled();
    expect(wrapper.find("[data-test='allergy-form']").exists()).toBe(true);
    expect(wrapper.find("[data-test='allergies-modal-error']").exists()).toBe(false);
  });

  it("shows write error inside the modal when add fails", async () => {
    const { wrapper } = await mountSection(AllergiesSection);
    await wrapper.find("[data-test='btn-add-allergy']").trigger("click");

    mockAddAllergy.mockRejectedValue(new Error("fail"));
    mockAllergiesError.value = "Erro ao adicionar alergia";
    await wrapper.find("[data-test='allergy-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='allergy-form']").exists()).toBe(true);
    const modalError = wrapper.find("[data-test='allergies-modal-error']");
    expect(modalError.exists()).toBe(true);
    expect(modalError.text()).toContain("Erro ao adicionar alergia");
  });
});

describe("NursingNotesSection", () => {
  it("groups records by the structured category, never by the text", async () => {
    const base = { resident_id: 1, author_id: 1, description: null, diagnosed_at: null, status: "active", created_at: "", updated_at: "" };
    mockHealthRecords.value = [
      { ...base, id: 1, category: "other", condition: "Sem cirurgia prévia" },
      { ...base, id: 2, category: "surgery_hospitalization", condition: "Colecistectomia" },
      { ...base, id: 3, category: "exam", condition: "Hemograma" },
      { ...base, id: 4, category: "diagnosis", condition: "Hipertensão" },
    ];
    const { wrapper } = await mountSection(HealthRecordsSection);
    const headings = wrapper.findAll("h3").map((h) => h.text());
    expect(headings.some((h) => h.startsWith("Diagnósticos (1)"))).toBe(true);
    expect(headings.some((h) => h.startsWith("Cirurgias e Internações (1)"))).toBe(true);
    expect(headings.some((h) => h.startsWith("Exames (1)"))).toBe(true);
    expect(headings.some((h) => h.startsWith("Outros registros (1)"))).toBe(true);
  });

  it("offers the four categories and sends the chosen one", async () => {
    mockCreate.mockResolvedValue({});
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-add-health-record']").trigger("click");
    await flushPromises();

    const select = wrapper.find("select");
    expect(select.findAll("option").map((o) => o.attributes("value"))).toEqual([
      "diagnosis",
      "surgery_hospitalization",
      "exam",
      "other",
    ]);
    await select.setValue("exam");
    await wrapper.find("#health-condition").setValue("Hemograma");
    await wrapper.find("[data-test='health-form']").trigger("submit");
    await flushPromises();

    expect(mockCreate).toHaveBeenCalledWith(1, expect.objectContaining({ category: "exam", condition: "Hemograma" }));
  });

  it("shows save error inside the modal and keeps it open", async () => {
    const { wrapper } = await mountSection(NursingNotesSection);
    await wrapper.find("[data-test='btn-add-nursing-note']").trigger("click");
    await wrapper.find("#note-text").setValue("Evolução do plantão");

    mockCreate.mockRejectedValue(new Error("fail"));
    mockNotesError.value = "Data da evolução não pode ser no futuro";
    await wrapper.find("[data-test='note-form']").trigger("submit");
    await flushPromises();

    expect(wrapper.find("[data-test='note-form']").exists()).toBe(true);
    const modalError = wrapper.find("[data-test='notes-modal-error']");
    expect(modalError.exists()).toBe(true);
    expect(modalError.text()).toContain("Data da evolução não pode ser no futuro");
    expect(mockCreate).toHaveBeenCalled();
  });

  it("save button is type=submit associated with the form", async () => {
    const { wrapper } = await mountSection(NursingNotesSection);
    await wrapper.find("[data-test='btn-add-nursing-note']").trigger("click");

    const save = wrapper.find("[data-test='btn-save-note']");
    expect(save.exists()).toBe(true);
    expect(save.attributes("type")).toBe("submit");
    expect(save.attributes("form")).toBe("note-form");
  });

  it("view mode disables fields and hides the save button", async () => {
    mockNotes.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        author: { id: 1, name: "Ana Costa" },
        note: "Paciente estável",
        shift: "morning",
        recorded_at: "2024-01-15T08:00:00Z",
        created_at: "",
        updated_at: "",
      },
    ];
    const { wrapper } = await mountSection(NursingNotesSection);
    await wrapper.find("[data-test='btn-view-note']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='btn-save-note']").exists()).toBe(false);
    expect(wrapper.find("[data-test='btn-edit-from-view']").exists()).toBe(true);
    const textarea = wrapper.find("#note-text");
    expect(textarea.attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("Visualizar Evolução");
  });

  it("shows load-more only when there are more pages", async () => {
    const { wrapper } = await mountSection(NursingNotesSection);
    mockPage.value = 1;
    mockLastPage.value = 2;
    await wrapper.vm.$nextTick();

    const loadMore = wrapper.find("[data-test='btn-load-more-notes']");
    expect(loadMore.exists()).toBe(true);
    await loadMore.trigger("click");
    expect(mockLoadMore).toHaveBeenCalled();

    mockPage.value = 2;
    await wrapper.vm.$nextTick();
    expect(wrapper.find("[data-test='btn-load-more-notes']").exists()).toBe(false);
  });

  it("uses author.name when present", async () => {
    mockNotes.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 9,
        author: { id: 9, name: "Maria Enfermeira" },
        note: "Nota com autor",
        shift: "morning",
        recorded_at: "2024-01-15T08:00:00Z",
        created_at: "",
        updated_at: "",
      },
    ];
    const { wrapper } = await mountSection(NursingNotesSection);
    expect(wrapper.text()).toContain("Maria Enfermeira");
  });

  it("reloads the selected day after removing an evolution", async () => {
    mockNotes.value = [{ id: 1, resident_id: 1, author_id: 1, note: "Nota", shift: "morning", recorded_at: "2026-06-10T12:00:00Z", created_at: "", updated_at: "" }];
    mockRemove.mockResolvedValueOnce(undefined);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      const { wrapper } = await mountSection(NursingNotesSection);
      await wrapper.get("[data-test=date-filter]").setValue("2026-06-10");
      mockLoadAll.mockClear();
      await wrapper.get("[data-test=btn-remove-note]").trigger("click");
      await flushPromises();
      expect(mockRemove).toHaveBeenCalledWith(1, 1);
      expect(mockLoadAll).toHaveBeenCalledWith(1, "2026-06-10");
      wrapper.unmount();
    } finally {
      confirm.mockRestore();
    }
  });

  it("requests the selected date from the server and clears the filter", async () => {
    const { wrapper } = await mountSection(NursingNotesSection);
    await wrapper.get("[data-test=date-filter]").setValue("2026-06-10");
    expect(mockLoadAll).toHaveBeenLastCalledWith(1, "2026-06-10");
    await wrapper.get("[data-test=btn-clear-filter]").trigger("click");
    expect(mockLoadAll).toHaveBeenLastCalledWith(1, undefined);
  });

});

describe("HealthRecordsSection", () => {
  it("renders the condition icon on the card", async () => {
    mockHealthRecords.value = [{ id: 1, resident_id: 1, author_id: 1, category: "diagnosis", condition: "AVC", description: null, diagnosed_at: null, status: "active", created_at: "", updated_at: "" }];
    const { wrapper } = await mountSection(HealthRecordsSection);
    expect(wrapper.get("[data-test='condition-icon']").text()).toBe("neurology");
  });

  it("shows the add button label without a second plus sign", async () => {
    const { wrapper } = await mountSection(HealthRecordsSection);
    const button = wrapper.get("[data-test='btn-add-health-record']");

    expect(button.get(".material-symbols-outlined").text()).toBe("add");
    expect(button.text().replace("add", "").trim()).toBe("Adicionar registro");
  });

  it("only offers backend-valid status options", async () => {
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-add-health-record']").trigger("click");
    await flushPromises();

    const options = wrapper.findAll("#health-status option");
    const values = options.map((o) => o.attributes("value"));
    expect(values).toEqual(["active", "in_monitoring", "resolved"]);
    expect(values).not.toContain("controlled");
    expect(values).not.toContain("chronic");
  });

  it("diagnosed_at input is type=date", async () => {
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-add-health-record']").trigger("click");
    await flushPromises();

    expect(wrapper.find("#health-diagnosed").attributes("type")).toBe("date");
  });

  it("diagnosed_at field shows only the native calendar indicator (ISSUE-012)", async () => {
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-add-health-record']").trigger("click");
    await flushPromises();

    const container = wrapper.find("#health-diagnosed").element.parentElement!;
    const icons = Array.from(container.querySelectorAll(".material-symbols-outlined")).map((e) => e.textContent?.trim());
    expect(icons).not.toContain("calendar_today");
    expect(icons).not.toContain("calendar_month");
  });

  it("normalizes ISO diagnosed_at and extracts Profissional line on edit", async () => {
    mockHealthRecords.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        condition: "Hipertensão",
        description: "Em uso de losartana\nProfissional: Dr. Roberto",
        diagnosed_at: "2023-01-15T00:00:00.000000Z",
        status: "active",
        created_at: "",
        updated_at: "",
      },
    ];
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-edit-health-record']").trigger("click");
    await flushPromises();

    expect((wrapper.find("#health-diagnosed").element as HTMLInputElement).value).toBe("2023-01-15");
    expect((wrapper.find("#health-doctor").element as HTMLInputElement).value).toBe("Dr. Roberto");
    expect((wrapper.find("#health-description").element as HTMLTextAreaElement).value).toBe(
      "Em uso de losartana",
    );
  });

  it("shows save error inside the modal and keeps it open", async () => {
    const { wrapper } = await mountSection(HealthRecordsSection);
    await wrapper.find("[data-test='btn-add-health-record']").trigger("click");
    await flushPromises();

    mockHealthError.value = "The diagnosed at field must be a date before or equal to today.";
    await wrapper.vm.$nextTick();

    expect(wrapper.find("[data-test='health-form']").exists()).toBe(true);
    const modalError = wrapper.find("[data-test='health-modal-error']");
    expect(modalError.exists()).toBe(true);
    expect(modalError.text()).toContain("diagnosed at");
  });
});

describe("ResidentMedicationsSection", () => {
  it("navigates to medication-schedule-new from Novo Agendamento", async () => {
    const { wrapper, router } = await mountSection(ResidentMedicationsSection);
    const push = vi.spyOn(router, "push");
    await wrapper.find("[data-test='btn-add-prescription']").trigger("click");
    expect(push).toHaveBeenCalledWith({
      name: "medication-schedule-new",
      query: { resident: "1" },
    });
  });

  it("navigates to medication-schedule-edit from Editar Agendamento", async () => {
    mockPrescriptions.value = [
      {
        id: 7,
        resident_id: 1,
        medication_id: 1,
        author_id: 1,
        prescribing_doctor: null,
        dosage: "50mg",
        route: "oral",
        frequency_type: "fixed",
        interval_hours: 12,
        first_dose_time: "08:00",
        frequency_times: ["08:00", "20:00"],
        start_date: "2024-01-01",
        end_date: null,
        instructions: null,
        status: "active",
        created_at: "",
        updated_at: "",
        deleted_at: null,
      },
    ] as never[];
    const { wrapper, router } = await mountSection(ResidentMedicationsSection);
    await wrapper.find("[data-test='btn-medication-menu-7']").trigger("click");
    const push = vi.spyOn(router, "push");

    const editButtons = wrapper.findAll("button").filter((b) => b.text().includes("Editar Agendamento"));
    expect(editButtons.length).toBeGreaterThan(0);
    await editButtons[0].trigger("click");

    expect(push).toHaveBeenCalledWith({
      name: "medication-schedule-edit",
      params: { residentId: 1, id: 7 },
    });
  });

  it("blocks both confirmation actions before the window and enables them when it opens", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime(new Date("2026-11-22T10:00:00Z"));
      mockPrescriptions.value = [{ id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "fixed", status: "active", end_date: null }] as never[];
      mockSchedules.value = [{ id: 50, prescription_id: 3, resident_id: 1, medication_id: 1, scheduled_at: "2026-11-22T10:30:00Z", administrable_at: "2026-11-22T10:10:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
      const { wrapper } = await mountSection(ResidentMedicationsSection);
      expect((wrapper.get("[data-test=btn-confirm-administration]").element as HTMLButtonElement).disabled).toBe(true);
      await wrapper.get("[data-test=btn-medication-menu-3]").trigger("click");
      const menu = wrapper.get("[data-test=medication-actions-menu]");
      const confirm = menu.findAll("button").find((button) => button.text().includes("Confirmar Administração"))!;
      expect((confirm.element as HTMLButtonElement).disabled).toBe(true);
      expect(mockConfirmSchedule).not.toHaveBeenCalled();
      vi.setSystemTime(new Date("2026-11-22T10:10:01Z"));
      document.dispatchEvent(new Event("visibilitychange"));
      await nextTick();
      expect((wrapper.get("[data-test=btn-confirm-administration]").element as HTMLButtonElement).disabled).toBe(false);
      expect((confirm.element as HTMLButtonElement).disabled).toBe(false);
      wrapper.unmount();
    } finally {
      vi.useRealTimers();
    }
  });

  it("opens the dose window with one timer and leaves SOS unaffected", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-11-22T10:00:00Z"));
      mockPrescriptions.value = [
        { id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "fixed", status: "active", end_date: null },
        { id: 4, resident_id: 1, medication_id: 1, dosage: "SOS", route: "oral", frequency_type: "sos", status: "active", end_date: null },
      ] as never[];
      mockSchedules.value = [{ id: 50, prescription_id: 3, resident_id: 1, medication_id: 1, scheduled_at: "2026-11-22T10:30:00Z", administrable_at: "2026-11-22T10:05:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
      await nextTick();
      const pinia = createPinia();
      setActivePinia(pinia);
      setUser({ id: 1, name: "Ana", email: "ana@test.com", facility_id: 1, status: "active", roles: ["nurse"] });
      const timer = vi.spyOn(window, "setTimeout");
      const wrapper = mount(ResidentMedicationsSection, { props: { residentId: 1 }, global: { plugins: [pinia, createRouterWithMedRoutes()], stubs: { teleport: true } } });
      expect((wrapper.get("[data-test=btn-confirm-administration]").element as HTMLButtonElement).disabled).toBe(true);
      expect(timer.mock.calls.filter((call) => call[1] === 300250)).toHaveLength(1);
      await wrapper.get("[data-test=btn-medication-menu-4]").trigger("click");
      const sos = wrapper.get("[data-test=medication-actions-menu]").findAll("button").find((button) => button.text().includes("Confirmar Administração"))!;
      expect((sos.element as HTMLButtonElement).disabled).toBe(false);
      await sos.trigger("click");
      expect(mockRegisterSosDose).toHaveBeenCalledWith(1, 4);
      await vi.advanceTimersByTimeAsync(5 * 60 * 1000 + 250);
      expect((wrapper.get("[data-test=btn-confirm-administration]").element as HTMLButtonElement).disabled).toBe(false);
      expect(timer.mock.calls.filter((call) => call[1] === 300250)).toHaveLength(1);
      wrapper.unmount();
      timer.mockRestore();
    } finally {
      vi.useRealTimers();
    }
  });

  it("allows the API to decide when the opening time is missing", async () => {
    mockPrescriptions.value = [{ id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "fixed", status: "active", end_date: null }] as never[];
    mockSchedules.value = [{ id: 50, prescription_id: 3, resident_id: 1, medication_id: 1, scheduled_at: "2999-01-01T08:00:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect((wrapper.get("[data-test=btn-confirm-administration]").element as HTMLButtonElement).disabled).toBe(false);
    wrapper.unmount();
  });

  it("shows SOS frequency and the actual suspended status independently", async () => {
    mockPrescriptions.value = [{ id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "sos", status: "suspended", end_date: null }] as never[];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect(wrapper.text()).toContain("Quando necessário (SOS)");
    expect(wrapper.text()).toContain("Suspenso");
    expect(wrapper.text()).not.toContain("Condicional");
    wrapper.unmount();
  });

  it("confirms a late dose from the prescription menu", async () => {
    mockPrescriptions.value = [
      {
        id: 3,
        resident_id: 1,
        medication_id: 1,
        author_id: 1,
        prescribing_doctor: null,
        dosage: "50mg",
        route: "oral",
        frequency_type: "fixed",
        interval_hours: 12,
        first_dose_time: "08:00",
        frequency_times: ["08:00"],
        start_date: "2024-01-01",
        end_date: null,
        instructions: null,
        status: "active",
        created_at: "",
        updated_at: "",
        deleted_at: null,
      },
    ] as never[];
    mockSchedules.value = [
      {
        id: 50,
        prescription_id: 3,
        resident_id: 1,
        medication_id: 1,
        scheduled_at: "2024-01-15T08:00:00Z",
        status: "late",
        administered_at: null,
        administered_by: null,
        notes: null,
        created_at: "",
        updated_at: "",
      },
    ];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    await wrapper.find("[data-test='btn-medication-menu-3']").trigger("click");
    const confirmButtons = wrapper
      .findAll("button")
      .filter((b) => b.text().includes("Confirmar Administração"));
    await confirmButtons[0].trigger("click");
    await flushPromises();

    expect(mockConfirmSchedule).toHaveBeenCalledWith(50);
  });

  it("desabilita somente a administração da dose pendente", async () => {
    mockPrescriptions.value = [{ id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "fixed", status: "active", end_date: null }] as never[];
    mockSchedules.value = [{ id: 50, prescription_id: 3, resident_id: 1, medication_id: 1, scheduled_at: "2024-01-15T08:00:00Z", status: "late", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    mockPendingAdministrationIds.value = [50];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect((wrapper.get("[data-test='btn-confirm-administration']").element as HTMLButtonElement).disabled).toBe(true);
    await wrapper.get("[data-test='btn-medication-menu-3']").trigger("click");
    const buttons = wrapper.findAll("button").filter((button) => button.text().includes("Confirmar Administração"));
    expect(buttons.length).toBeGreaterThan(1);
    expect(buttons.every((button) => (button.element as HTMLButtonElement).disabled)).toBe(true);
    mockPendingAdministrationIds.value = [99];
    await nextTick();
    expect((wrapper.get("[data-test='btn-confirm-administration']").element as HTMLButtonElement).disabled).toBe(false);
  });

  it("desabilita o registro SOS pela prescrição pendente", async () => {
    mockPrescriptions.value = [{ id: 3, resident_id: 1, medication_id: 1, dosage: "50mg", route: "oral", frequency_type: "sos", status: "active", end_date: null }] as never[];
    mockPendingSosIds.value = [3];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    await wrapper.get("[data-test='btn-medication-menu-3']").trigger("click");
    const buttons = wrapper.findAll("button").filter((button) => button.text().includes("Confirmar Administração"));
    expect(buttons.length).toBeGreaterThan(0);
    expect(buttons.every((button) => (button.element as HTMLButtonElement).disabled)).toBe(true);
    mockPendingSosIds.value = [99];
    await nextTick();
    expect(buttons.some((button) => !(button.element as HTMLButtonElement).disabled)).toBe(true);
  });

  it("shows empty schedules message when there are no doses today", async () => {
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect(wrapper.text()).toContain("Nenhuma dose agendada para hoje.");
    expect(wrapper.text()).not.toContain("Todas as doses de hoje foram administradas");
  });

  it("shows all-administered message when schedules exist but none pending", async () => {
    mockSchedules.value = [
      {
        id: 10,
        prescription_id: 1,
        resident_id: 1,
        medication_id: 1,
        scheduled_at: "2024-01-15T08:00:00Z",
        status: "administered",
        administered_at: "2024-01-15T08:05:00Z",
        administered_by: 1,
        notes: null,
        created_at: "",
        updated_at: "",
      },
    ];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect(wrapper.text()).toContain("Todas as doses de hoje foram administradas");
    expect(wrapper.text()).not.toContain("Nenhuma dose agendada para hoje.");
  });

  const samplePrescription = (id: number) =>
    ({
      id,
      resident_id: 1,
      medication_id: 1,
      author_id: 1,
      prescribing_doctor: null,
      dosage: "50mg",
      route: "oral",
      frequency_type: "fixed",
      interval_hours: 12,
      first_dose_time: "08:00",
      frequency_times: ["08:00", "20:00"],
      start_date: "2024-01-01",
      end_date: null,
      instructions: null,
      status: "active",
      created_at: "",
      updated_at: "",
      deleted_at: null,
    }) as never;

  const mockButtonRect = (
    el: Element,
    rect: {
      top: number;
      bottom: number;
      left: number;
      right: number;
    },
  ) => {
    vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
      ...rect,
      width: rect.right - rect.left,
      height: rect.bottom - rect.top,
      x: rect.left,
      y: rect.top,
      toJSON: () => ({}),
    } as DOMRect);
  };

  const parseMenuStyle = (styleAttr: string | undefined) => {
    const top = Number(/top:\s*(-?\d+(?:\.\d+)?)px/.exec(styleAttr ?? "")?.[1]);
    const left = Number(/left:\s*(-?\d+(?:\.\d+)?)px/.exec(styleAttr ?? "")?.[1]);
    return { top, left };
  };

  it("opens the action menu above the button when there is no space below", async () => {
    mockPrescriptions.value = [samplePrescription(11)];
    Object.defineProperty(window, "innerHeight", {
      value: 500,
      configurable: true,
    });
    Object.defineProperty(window, "innerWidth", {
      value: 1024,
      configurable: true,
    });

    const { wrapper } = await mountSection(ResidentMedicationsSection);
    const btn = wrapper.find("[data-test='btn-medication-menu-11']");
    mockButtonRect(btn.element, { top: 440, bottom: 472, left: 900, right: 932 });

    await btn.trigger("click");
    await nextTick();

    const menu = wrapper.find("[data-test='medication-actions-menu']");
    expect(menu.exists()).toBe(true);
    const { top, left } = parseMenuStyle(menu.attributes("style"));

    expect(top).toBeGreaterThanOrEqual(12);
    expect(top + 220).toBeLessThanOrEqual(500);
    expect(top).toBeLessThan(440);
    expect(left).toBeGreaterThanOrEqual(12);
    expect(left + 224).toBeLessThanOrEqual(1024 - 12 + 1);
  });

  it("keeps the action menu inside the viewport near the left edge", async () => {
    mockPrescriptions.value = [samplePrescription(12)];
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(window, "innerWidth", {
      value: 400,
      configurable: true,
    });

    const { wrapper } = await mountSection(ResidentMedicationsSection);
    const btn = wrapper.find("[data-test='btn-medication-menu-12']");
    mockButtonRect(btn.element, { top: 100, bottom: 132, left: 0, right: 32 });

    await btn.trigger("click");
    await nextTick();

    const menu = wrapper.find("[data-test='medication-actions-menu']");
    const { top, left } = parseMenuStyle(menu.attributes("style"));

    expect(left).toBeGreaterThanOrEqual(12);
    expect(left + 224).toBeLessThanOrEqual(400 - 12 + 1);
    expect(top).toBeGreaterThanOrEqual(12);
    expect(top + 220).toBeLessThanOrEqual(800 - 12 + 1);
  });

  it("keeps the action menu inside the viewport near the right edge", async () => {
    mockPrescriptions.value = [samplePrescription(13)];
    Object.defineProperty(window, "innerHeight", {
      value: 800,
      configurable: true,
    });
    Object.defineProperty(window, "innerWidth", {
      value: 800,
      configurable: true,
    });

    const { wrapper } = await mountSection(ResidentMedicationsSection);
    const btn = wrapper.find("[data-test='btn-medication-menu-13']");
    mockButtonRect(btn.element, { top: 100, bottom: 132, left: 768, right: 800 });

    await btn.trigger("click");
    await nextTick();

    const menu = wrapper.find("[data-test='medication-actions-menu']");
    const { left } = parseMenuStyle(menu.attributes("style"));

    expect(left).toBeGreaterThanOrEqual(12);
    expect(left + 224).toBeLessThanOrEqual(800 - 12 + 1);
    expect(left).toBeLessThanOrEqual(800 - 224 - 12);
  });

  it("does not offer administration when medication data belongs to another resident", async () => {
    mockPrescriptionResidentId = 2;
    mockSchedules.value = [{ id: 50, prescription_id: 3, resident_id: 1, medication_id: 1, scheduled_at: "2024-01-15T08:00:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" }];
    const { wrapper } = await mountSection(ResidentMedicationsSection);
    expect(wrapper.find("[data-test=btn-confirm-administration]").exists()).toBe(false);
    expect(mockConfirmSchedule).not.toHaveBeenCalled();
  });

});
