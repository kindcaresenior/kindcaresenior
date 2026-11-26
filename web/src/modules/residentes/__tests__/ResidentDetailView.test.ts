import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { ref } from "vue";
import { setUser } from "../../../shared/stores/auth";
import type { Allergy } from "@/modules/allergies";
import type { HealthRecord } from "@/modules/health-records";
import type { NursingNote } from "@/modules/nursing-notes";
import type { Prescription, Medication, MedicationSchedule } from "@/modules/prescriptions";

const mockAllergies = ref<Allergy[]>([]);
const mockAllergiesError = ref<string | null>(null);
const mockHealthRecords = ref<HealthRecord[]>([]);
const mockHealthRecordsError = ref<string | null>(null);
const mockNursingNotes = ref<NursingNote[]>([]);
const mockPrescriptions = ref<Prescription[]>([]);
const mockSchedules = ref<MedicationSchedule[]>([]);
const mockMedications = ref<Medication[]>([]);

const mockCurrentResident = {
  id: 1,
  name: "João Silva",
  birth_date: "1950-01-01",
  admission_date: "2020-01-01",
  cpf: null,
  discharge_date: null,
  room: "101",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
  status: {
    value: "active" as const,
    labelKey: "residents.status.active",
    cssClass: "badge badge-success",
  },
  care_status: {
    value: "stable" as const,
    labelKey: "residents.careStatus.stable",
    cssClass: "badge badge-success",
  },
  age: 25,
  getDaysSinceAdmission: () => 100,
  getFullStatusKey: () => "residents.status.active",
  getCareStatusKey: () => "residents.careStatus.stable",
  getInitials: () => "JS",
  isActive: () => true,
};

vi.mock("../store", () => ({
  useResidentsStore: () => ({
    currentResident: ref(mockCurrentResident),
    loading: false,
    error: null,
    setResident: vi.fn(),
    loadOne: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("@/modules/allergies", () => ({
  useAllergiesStore: () => ({
    setResident: vi.fn(),
    allergies: mockAllergies,
    loading: false,
    error: mockAllergiesError,
    loadAll: vi.fn().mockImplementation(async () => {}),
    clearError: vi.fn(),
    add: vi.fn(),
    remove: vi.fn(),
  }),
  useResidentAllergies: () => ({
    loadedResidentId: ref(1),
    readLoading: ref(false),
    readError: mockAllergiesError,
    allergies: mockAllergies,
    loading: false,
    error: mockAllergiesError,
  }),
}));

vi.mock("@/modules/health-records", () => ({
  useHealthRecordsStore: () => ({
    setResident: vi.fn(),
    records: mockHealthRecords,
    loading: false,
    error: mockHealthRecordsError,
    loadAll: vi.fn().mockImplementation(async () => {}),
    clearError: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  }),
}));

// OverviewSection uses health-records + nursing-notes; keep loadAll spies available

vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => ({
    setResident: vi.fn(),
    notes: mockNursingNotes,
    loading: false,
    loadingMore: false,
    error: null,
    page: 1,
    lastPage: 1,
    loadAll: vi.fn().mockImplementation(async () => {}),
    loadMore: vi.fn().mockImplementation(async () => {}),
    clearError: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  }),
}));

const mockVitalLatest = ref<unknown>(null);
vi.mock("@/modules/vital-signs", () => ({
  useVitalSignsStore: () => ({
    setResident: vi.fn(),
    load: vi.fn().mockImplementation(async () => {}),
    refresh: vi.fn().mockImplementation(async () => {}),
    latest: mockVitalLatest,
    status: ref("ready"),
    residentId: ref(1),
  }),
}));

vi.mock("@/modules/prescriptions", () => ({
  usePrescriptionsStore: () => ({
    setResident: vi.fn(),
    residentId: 1,
    prescriptions: mockPrescriptions,
    schedules: mockSchedules,
    medicationsCatalog: mockMedications,
    pendingAdministrationIds: ref<number[]>([]),
    pendingSosIds: ref<number[]>([]),
    loading: false,
    error: null,
    loadAll: vi.fn().mockImplementation(async () => {}),
    confirmSchedule: vi.fn(),
    suspendPrescription: vi.fn(),
    registerSosDose: vi.fn(),
  }),
}));

import ResidentDetailView from "../views/ResidentDetailView.vue";

const createTestRouter = () => {
  return createRouter({
    history: createWebHistory(),
    routes: [
      { path: "/", name: "root", component: { template: "<div />" } },
      { path: "/residentes/:id", name: "resident-detail", component: { template: "<div />" } },
    ],
  });
};

describe("ResidentDetailView", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockAllergies.value = [];
    mockAllergiesError.value = null;
    mockHealthRecords.value = [];
    mockHealthRecordsError.value = null;
    mockNursingNotes.value = [];
    mockPrescriptions.value = [];
    mockSchedules.value = [];
    mockMedications.value = [];
  });

  const mountWithRouter = (userRoles: string[]) => {
    const router = createTestRouter();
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

    const wrapper = mount(ResidentDetailView, {
      global: {
        plugins: [pinia, router],
      },
    });
    router.push("/residentes/1");
    return { wrapper, pinia, router };
  };

  it("renders the three sections from mocked stores", async () => {
    const { wrapper } = mountWithRouter(["admin"]);

    mockAllergies.value = [
      { id: 1, name: "Dipirona", category: "medication", severity: "mild", notes: null, identified_at: null },
    ];
    mockHealthRecords.value = [
      { id: 1, category: "diagnosis", condition: "Hipertensão", status: "active", diagnosed_at: "2023-01-15", description: null, resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];

    await flushPromises();

    expect(wrapper.text()).toContain("Alergias");
    expect(wrapper.text()).toContain("Histórico de Saúde");
    expect(wrapper.text()).toContain("Evoluções de Enfermagem");
    expect(wrapper.text()).toContain("Dipirona");

    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.text()).toContain("Hipertensão");

    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.text()).toContain("Paciente estável");
  });

  it("hides add allergy button and health record form for caregiver", async () => {
    const { wrapper } = mountWithRouter(["caregiver"]);

    await flushPromises();

    await wrapper.find("[data-test='tab-allergies']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-allergy']").exists()).toBe(false);

    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-health-record']").exists()).toBe(false);

    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-nursing-note']").exists()).toBe(true);
  });

  it("shows edit/remove buttons for nursing note for admin/nurse but NOT for caregiver", async () => {
    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    let { wrapper } = mountWithRouter(["admin"]);

    await flushPromises();
    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.find("[data-test='btn-edit-note']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-remove-note']").exists()).toBe(true);

    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    const { wrapper: wrapper2 } = mountWithRouter(["caregiver"]);

    await flushPromises();
    await wrapper2.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper2.find("[data-test='btn-edit-note']").exists()).toBe(false);
    expect(wrapper2.find("[data-test='btn-remove-note']").exists()).toBe(false);
    expect(wrapper2.find("[data-test='btn-add-nursing-note']").exists()).toBe(true);
  });

  it("the overview card's link to the evolutions opens the notes tab", async () => {
    mockVitalLatest.value = null;
    const { wrapper } = mountWithRouter(["admin"]);
    await flushPromises();

    await wrapper.find("[data-test='overview-vitals-notes-link']").trigger("click");
    expect(wrapper.find("[data-test='section-notes']").exists()).toBe(true);
    expect(wrapper.find("[data-test='section-overview']").exists()).toBe(false);
  });

  it("each section handles loading/error independently", async () => {
    const { wrapper } = mountWithRouter(["admin"]);

    mockAllergies.value = [];
    mockHealthRecordsError.value = "Erro ao carregar saúde";
    mockNursingNotes.value = [];

    await flushPromises();

    await wrapper.find("[data-test='tab-allergies']").trigger("click");
    expect(wrapper.find("[data-test='section-allergies']").exists()).toBe(true);
    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.find("[data-test='health-error']").exists()).toBe(true);
    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.find("[data-test='section-notes']").exists()).toBe(true);
  });

  it("renders ResidentDetailHeader with resident info and edit button for admin", async () => {
    const { wrapper } = mountWithRouter(["admin"]);
    await flushPromises();

    expect(wrapper.text()).toContain("João Silva");
    expect(wrapper.find("[data-test='resident-room']").text()).toContain("Quarto 101");
    expect(wrapper.find("[data-test='resident-status']").text()).toContain("Ativo");
    expect(wrapper.text()).toContain("Editar Perfil");
  });

  it.each(["admin", "nurse", "caregiver"])("links %s to the resident evolution report", async (role) => {
    const { wrapper } = mountWithRouter([role]);
    await flushPromises();

    expect(wrapper.get("[data-test='resident-evolution-link']").attributes("href")).toMatch(/^\/reports\/resident-evolution\?resident_id=\d+$/);
  });

  it.each(["familiar", "nutritionist"])("hides the resident evolution link for %s", async (role) => {
    const { wrapper } = mountWithRouter([role]);
    await flushPromises();

    expect(wrapper.find("[data-test='resident-evolution-link']").exists()).toBe(false);
  });

  it("hides edit profile button on header for caregiver", async () => {
    const { wrapper } = mountWithRouter(["caregiver"]);
    await flushPromises();

    expect(wrapper.text()).toContain("João Silva");
    expect(wrapper.text()).not.toContain("Editar Perfil");
  });

  it("shows medications section in table with medication names", async () => {
    const { wrapper } = mountWithRouter(["admin"]);

    mockMedications.value = [
      { id: 1, facility_id: 1, name: "Losartana", active_ingredient: null, form: "tablet", stock_quantity: 100, stock_unit: "unidade", minimum_stock_threshold: 10, status: "active", created_at: "", updated_at: "", deleted_at: null },
    ];
    mockPrescriptions.value = [
      { id: 1, resident_id: 1, medication_id: 1, dose_quantity: null, author_id: 1, prescribing_doctor: null, dosage: "50mg", route: "oral", frequency_type: "fixed", interval_hours: 12, first_dose_time: "08:00", frequency_times: ["08:00", "20:00"], start_date: "2024-01-01", end_date: null, instructions: "Após refeição", status: "active", created_at: "", updated_at: "", deleted_at: null },
    ];

    await flushPromises();
    await wrapper.find("[data-test='tab-medications']").trigger("click");

    expect(wrapper.find("[data-test='section-medications']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Gestão de Medicamentos");
    expect(wrapper.text()).toContain("Losartana");
    expect(wrapper.text()).toContain("50mg");
  });

  it("hides Novo Agendamento and suspend for caregiver but keeps confirm administration", async () => {
    const { wrapper } = mountWithRouter(["caregiver"]);

    mockMedications.value = [
      { id: 1, facility_id: 1, name: "Losartana", active_ingredient: null, form: "tablet", stock_quantity: 100, stock_unit: "unidade", minimum_stock_threshold: 10, status: "active", created_at: "", updated_at: "", deleted_at: null },
    ];
    mockPrescriptions.value = [
      { id: 1, resident_id: 1, medication_id: 1, dose_quantity: null, author_id: 1, prescribing_doctor: null, dosage: "50mg", route: "oral", frequency_type: "fixed", interval_hours: 12, first_dose_time: "08:00", frequency_times: ["08:00", "20:00"], start_date: "2024-01-01", end_date: null, instructions: null, status: "active", created_at: "", updated_at: "", deleted_at: null },
    ];
    mockSchedules.value = [
      { id: 10, prescription_id: 1, resident_id: 1, medication_id: 1, dose_quantity: null, scheduled_at: "2024-01-15T14:00:00Z", status: "pending", administered_at: null, administered_by: null, notes: null, created_at: "", updated_at: "" },
    ];

    await flushPromises();
    await wrapper.find("[data-test='tab-medications']").trigger("click");

    expect(wrapper.find("[data-test='btn-confirm-administration']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-add-prescription']").exists()).toBe(false);

    await wrapper.find("[data-test='btn-medication-menu-1']").trigger("click");
    expect(wrapper.find("[data-test='medication-actions-menu']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-suspend-prescription-1']").exists()).toBe(false);
  });
});
