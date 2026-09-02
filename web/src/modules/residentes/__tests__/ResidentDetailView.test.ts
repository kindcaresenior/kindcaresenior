import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { createRouter, createWebHistory } from "vue-router";
import { ref } from "vue";
import { setUser } from "../../../shared/stores/auth";
import type { Allergy } from "../../allergies/api";
import type { HealthRecord } from "../../health-records/api";
import type { NursingNote } from "../../nursing-notes/api";

const mockAllergies = ref<Allergy[]>([]);
const mockAllergiesError = ref<string | null>(null);
const mockHealthRecords = ref<HealthRecord[]>([]);
const mockHealthRecordsError = ref<string | null>(null);
const mockNursingNotes = ref<NursingNote[]>([]);

vi.mock("../store", () => ({
  useResidentsStore: () => ({
    currentResident: { id: 1, name: "João Silva", room: "101", status: "active", birth_date: "1950-01-01", admission_date: "2020-01-01", cpf: null, discharge_date: null, emergency_contact_name: null, emergency_contact_phone: null },
    loading: false,
    error: null,
    loadOne: vi.fn().mockResolvedValue(undefined),
  }),
}));

vi.mock("../../allergies/store", () => ({
  useAllergiesStore: () => ({
    allergies: mockAllergies,
    loading: false,
    error: mockAllergiesError,
    loadAll: vi.fn().mockImplementation(async () => {
      // No-op: test sets mockAllergies.value directly
    }),
    add: vi.fn(),
    remove: vi.fn(),
  }),
}));

vi.mock("../../health-records/store", () => ({
  useHealthRecordsStore: () => ({
    records: mockHealthRecords,
    loading: false,
    error: mockHealthRecordsError,
    loadAll: vi.fn().mockImplementation(async () => {
      // No-op: test sets mockHealthRecords.value directly
    }),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  }),
}));

vi.mock("../../nursing-notes/store", () => ({
  useNursingNotesStore: () => ({
    notes: mockNursingNotes,
    loading: false,
    error: null,
    loadAll: vi.fn().mockImplementation(async () => {
      // No-op: test sets mockNursingNotes.value directly
    }),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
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
  });

  const mountWithRouter = (userRoles: string[]) => {
    setUser({
      id: 1,
      name: "User",
      email: "user@test.com",
      facility_id: 1,
      status: "active",
      roles: userRoles,
    });

    const router = createTestRouter();
    const pinia = createPinia();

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
      { id: 1, condition: "Hipertensão", status: "active", diagnosed_at: "2023-01-15", description: null, resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];

    await flushPromises();

    expect(wrapper.text()).toContain("Alergias");
    expect(wrapper.text()).toContain("Histórico de Saúde");
    expect(wrapper.text()).toContain("Evoluções de Enfermagem");
    expect(wrapper.text()).toContain("Dipirona");

    // Click health tab to render health section
    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.text()).toContain("Hipertensão");

    // Click notes tab to render notes section
    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.text()).toContain("Paciente estável");
  });

  it("hides add allergy button and health record form for caregiver", async () => {
    const { wrapper } = mountWithRouter(["caregiver"]);

    await flushPromises();

    // Clique na aba Alergias
    await wrapper.find("[data-test='tab-allergies']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-allergy']").exists()).toBe(false);

    // Clique na aba Histórico de Saúde
    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-health-record']").exists()).toBe(false);

    // Clique na aba Evoluções - deve ver o botão de adicionar
    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.find("[data-test='btn-add-nursing-note']").exists()).toBe(true);
  });

  it("shows edit/remove buttons for nursing note for admin/nurse but NOT for caregiver", async () => {
    // Admin user - should see edit/remove buttons
    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    let { wrapper } = mountWithRouter(["admin"]);

    await flushPromises();
    await wrapper.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper.find("[data-test='btn-edit-note']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-remove-note']").exists()).toBe(true);

    // Caregiver user - should NOT see edit/remove buttons
    mockNursingNotes.value = [
      { id: 1, note: "Paciente estável", shift: "morning", recorded_at: "2024-01-15T08:00:00Z", resident_id: 1, author_id: 1, created_at: "", updated_at: "" },
    ];
    const { wrapper: wrapper2 } = mountWithRouter(["caregiver"]);

    await flushPromises();
    await wrapper2.find("[data-test='tab-notes']").trigger("click");
    expect(wrapper2.find("[data-test='btn-edit-note']").exists()).toBe(false);
    expect(wrapper2.find("[data-test='btn-remove-note']").exists()).toBe(false);
    // But should still see the add button
    expect(wrapper2.find("[data-test='btn-add-nursing-note']").exists()).toBe(true);
  });

  it("each section handles loading/error independently", async () => {
    const { wrapper } = mountWithRouter(["admin"]);

    mockAllergies.value = [];
    mockHealthRecordsError.value = "Erro ao carregar saúde";
    mockNursingNotes.value = [];

    await flushPromises();

    // Alergias carregou sem erro
    await wrapper.find("[data-test='tab-allergies']").trigger("click");
    expect(wrapper.find("[data-test='section-allergies']").exists()).toBe(true);
    // Saúde mostra erro
    await wrapper.find("[data-test='tab-health']").trigger("click");
    expect(wrapper.find("[data-test='health-error']").exists()).toBe(true);
    // Notas carregou sem erro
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

  it("hides edit profile button on header for caregiver", async () => {
    const { wrapper } = mountWithRouter(["caregiver"]);
    await flushPromises();

    expect(wrapper.text()).toContain("João Silva");
    expect(wrapper.text()).not.toContain("Editar Perfil");
  });
});