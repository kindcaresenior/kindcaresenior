import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";
import type { HealthRecord } from "@/modules/health-records";
import type { NursingNote } from "@/modules/nursing-notes";
import type { Allergy } from "@/modules/allergies";

const mockRecords = ref<HealthRecord[]>([]);
const mockRecordsLoading = ref(false);
const mockRecordsError = ref<string | null>(null);
const mockLoadHealth = vi.fn().mockResolvedValue(undefined);

const mockNotes = ref<NursingNote[]>([]);
const mockNotesLoading = ref(false);
const mockNotesError = ref<string | null>(null);
const mockLoadNotes = vi.fn().mockResolvedValue(undefined);

const mockAllergies = ref<Allergy[]>([]);
const mockAllergiesLoading = ref(false);
const mockAllergiesError = ref<string | null>(null);

const mockCurrentResident = ref<{
  id: number;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
} | null>(null);

vi.mock("@/modules/health-records", () => ({
  useHealthRecordsStore: () => ({
    records: mockRecords,
    loading: mockRecordsLoading,
    error: mockRecordsError,
    loadAll: mockLoadHealth,
  }),
}));

vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => ({
    notes: mockNotes,
    loading: mockNotesLoading,
    error: mockNotesError,
    loadAll: mockLoadNotes,
  }),
  parseVitalSignsFromNote: (noteText: string) => {
    const match = noteText.match(/\[SINAIS_VITAIS\]([\s\S]*?)\[\/SINAIS_VITAIS\]/);
    if (!match) return [];
    const content = match[1];
    const signs: { key: string; label: string; unit: string; value: string }[] = [];
    const pa = content.match(/PA:\s*(.+)/);
    const fc = content.match(/FC:\s*(.+)/);
    const temp = content.match(/Temp:\s*(.+)/);
    const spo2 = content.match(/SpO2:\s*(.+)/);
    if (pa) signs.push({ key: "pa", label: "Pressão Arterial", unit: "mmHg", value: pa[1].trim() });
    if (fc) signs.push({ key: "fc", label: "Frequência Cardíaca", unit: "bpm", value: fc[1].trim() });
    if (temp) signs.push({ key: "temp", label: "Temperatura", unit: "°C", value: temp[1].trim() });
    if (spo2) signs.push({ key: "spo2", label: "Saturação O2", unit: "%", value: spo2[1].trim() });
    return signs;
  },
}));

vi.mock("@/modules/allergies", () => ({
  useResidentAllergies: () => ({
    allergies: mockAllergies,
    loading: mockAllergiesLoading,
    error: mockAllergiesError,
  }),
}));

vi.mock("../store", () => ({
  useResidentsStore: () => ({
    get currentResident() {
      return mockCurrentResident.value;
    },
  }),
}));

import OverviewSection from "../views/sections/OverviewSection.vue";

describe("OverviewSection", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    mockRecords.value = [];
    mockRecordsLoading.value = false;
    mockRecordsError.value = null;
    mockNotes.value = [];
    mockNotesLoading.value = false;
    mockNotesError.value = null;
    mockAllergies.value = [];
    mockAllergiesLoading.value = false;
    mockAllergiesError.value = null;
    mockCurrentResident.value = null;
    mockLoadHealth.mockClear();
    mockLoadNotes.mockClear();
  });

  const mountSection = (residentId = 1) =>
    mount(OverviewSection, { props: { residentId } });

  it("loads health records and nursing notes on mount", async () => {
    mountSection(2);
    await flushPromises();
    expect(mockLoadHealth).toHaveBeenCalledWith(2);
    expect(mockLoadNotes).toHaveBeenCalledWith(2);
  });

  it("renders diagnoses from the health records store", async () => {
    mockRecords.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        category: "diagnosis",
        condition: "Pressão alta",
        description: null,
        diagnosed_at: null,
        status: "in_monitoring",
        created_at: "",
        updated_at: "",
      },
      {
        id: 2,
        resident_id: 1,
        author_id: 1,
        condition: "Catarata",
        description: null,
        diagnosed_at: null,
        status: "resolved",
        created_at: "",
        updated_at: "",
      },
    ];

    const wrapper = mountSection();
    await flushPromises();

    expect(wrapper.text()).toContain("Pressão alta");
    expect(wrapper.text()).toContain("Em acompanhamento");
    expect(wrapper.text()).not.toContain("Catarata");
    // Plural real: 1 diagnóstico ativo é "1 Ativo" (antes era "1 Ativos",
    // porque o rótulo era texto fixo sem pluralização).
    expect(wrapper.text()).toContain("1 Ativo");
  });

  it("does not show exams or surgeries as diagnoses and flags uncategorized records", async () => {
    const base = { resident_id: 1, author_id: 1, description: null, diagnosed_at: null, status: "active", created_at: "", updated_at: "" };
    mockRecords.value = [
      { ...base, id: 1, category: "exam", condition: "Hemograma" },
      { ...base, id: 2, category: "surgery_hospitalization", condition: "Colecistectomia" },
      { ...base, id: 3, category: "other", condition: "Registro antigo" },
      { ...base, id: 4, category: "diagnosis", condition: "Hipertensão" },
    ];
    const wrapper = mountSection();
    await flushPromises();

    expect(wrapper.text()).toContain("Hipertensão");
    expect(wrapper.text()).not.toContain("Hemograma");
    expect(wrapper.text()).not.toContain("Colecistectomia");
    expect(wrapper.text()).not.toContain("Registro antigo");
    expect(wrapper.text()).toContain("1 Ativo");
    expect(wrapper.get("[data-test='overview-other-records']").text()).toContain(
      "1 outro registro ativo no histórico de saúde",
    );
  });

  it("shows empty state when there are no diagnoses", async () => {
    mockRecords.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        condition: "Catarata",
        description: null,
        diagnosed_at: null,
        status: "resolved",
        created_at: "",
        updated_at: "",
      },
    ];
    const wrapper = mountSection();
    await flushPromises();
    expect(wrapper.text()).toContain("Nenhum diagnóstico registrado.");
    expect(wrapper.text()).toContain("0 Ativos");
  });

  it("shows health error banner", async () => {
    mockRecordsError.value = "Erro ao carregar histórico de saúde";
    const wrapper = mountSection();
    await flushPromises();
    expect(wrapper.find("[data-test='overview-health-error']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Erro ao carregar histórico de saúde");
  });

  it("renders latest vitals from nursing notes", async () => {
    mockNotes.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        note: "Sem sinais vitais.",
        shift: "morning",
        recorded_at: "2024-01-15T08:00:00Z",
        created_at: "",
        updated_at: "",
      },
      {
        id: 2,
        resident_id: 1,
        author_id: 1,
        note: "[SINAIS_VITAIS]\nPA: 120/80\nFC: 72\nTemp: 36.5\nSpO2: 98\n[/SINAIS_VITAIS]\nOK",
        shift: "morning",
        recorded_at: "2024-01-14T08:00:00Z",
        created_at: "",
        updated_at: "",
      },
    ];

    const wrapper = mountSection();
    await flushPromises();

    expect(wrapper.text()).toContain("Pressão Arterial");
    expect(wrapper.text()).toContain("120/80");
    expect(wrapper.text()).toContain("72");
    expect(wrapper.text()).toContain("36.5");
    expect(wrapper.text()).toContain("98");
    expect(wrapper.text()).toContain("Aferido em");
  });

  it("shows empty vitals state when no note has vitals", async () => {
    mockNotes.value = [
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        note: "Paciente estável.",
        shift: "morning",
        recorded_at: "2024-01-15T08:00:00Z",
        created_at: "",
        updated_at: "",
      },
    ];
    const wrapper = mountSection();
    await flushPromises();
    expect(wrapper.text()).toContain("Nenhum sinal vital registrado nas evoluções.");
  });

  it("renders allergies from the allergies store", async () => {
    mockAllergies.value = [
      { id: 1, name: "Dipirona", category: "medication", severity: "mild", notes: null, identified_at: null },
    ];
    const wrapper = mountSection();
    await flushPromises();
    expect(wrapper.text()).toContain("Dipirona");
  });

  it("renders emergency contact from current resident", async () => {
    mockCurrentResident.value = {
      id: 1,
      emergency_contact_name: "Rock Balboa",
      emergency_contact_phone: "11987453652",
    };
    const wrapper = mountSection(1);
    await flushPromises();

    expect(wrapper.text()).toContain("Rock Balboa");
    expect(wrapper.text()).toContain("11987453652");
    const link = wrapper.find("[data-test='contact-tel']");
    expect(link.exists()).toBe(true);
    expect(link.attributes("href")).toBe("tel:11987453652");
    expect(link.attributes("aria-label")).toBe("Ligar para Rock Balboa");
    const wa = wrapper.find("[data-test='contact-whatsapp']");
    expect(wa.exists()).toBe(true);
    expect(wa.attributes("href")).toBe("https://wa.me/5511987453652");
    expect(wa.attributes("aria-label")).toBe(
      "Conversar no WhatsApp com Rock Balboa",
    );
  });

  it("keeps existing country code in whatsapp link", async () => {
    mockCurrentResident.value = {
      id: 1,
      emergency_contact_name: "Maria",
      emergency_contact_phone: "+5511987654321",
    };
    const wrapper = mountSection(1);
    await flushPromises();
    expect(wrapper.find("[data-test='contact-whatsapp']").attributes("href")).toBe(
      "https://wa.me/5511987654321",
    );
  });

  it("strips trunk zero before country code in whatsapp link", async () => {
    mockCurrentResident.value = {
      id: 1,
      emergency_contact_name: "Maria",
      emergency_contact_phone: "(011) 98765-4321",
    };
    const wrapper = mountSection(1);
    await flushPromises();
    expect(wrapper.find("[data-test='contact-whatsapp']").attributes("href")).toBe(
      "https://wa.me/5511987654321",
    );
  });

  it("does not show contact when resident mismatch or missing", async () => {
    mockCurrentResident.value = {
      id: 99,
      emergency_contact_name: "Outro",
      emergency_contact_phone: "11111111111",
    };
    const wrapper = mountSection(1);
    await flushPromises();
    expect(wrapper.text()).toContain("Nenhum contato de emergência cadastrado.");
    expect(wrapper.text()).not.toContain("Outro");
  });

  it("shows notes error banner", async () => {
    mockNotesError.value = "Erro ao carregar evoluções";
    const wrapper = mountSection();
    await flushPromises();
    expect(wrapper.find("[data-test='overview-notes-error']").exists()).toBe(true);
  });
});
