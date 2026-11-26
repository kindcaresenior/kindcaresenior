import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";
import type { HealthRecord } from "@/modules/health-records";
import type { VitalSigns } from "@/modules/vital-signs";
import type { Allergy } from "@/modules/allergies";

const mockRecords = ref<HealthRecord[]>([]);
const mockRecordsLoading = ref(false);
const mockRecordsError = ref<string | null>(null);
const mockLoadHealth = vi.fn().mockResolvedValue(undefined);

const mockVitalLatest = ref<VitalSigns | null>(null);
const mockVitalStatus = ref<"idle" | "loading" | "error" | "ready">("ready");
const mockVitalResidentId = ref<number | null>(1);
const mockLoadVitals = vi.fn().mockResolvedValue(undefined);
const mockNotesStoreAccess = vi.fn();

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

vi.mock("@/modules/vital-signs", () => ({
  useVitalSignsStore: () => ({
    latest: mockVitalLatest,
    status: mockVitalStatus,
    residentId: mockVitalResidentId,
    load: mockLoadVitals,
  }),
}));

// The overview card must never read the evolutions store.
vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => {
    mockNotesStoreAccess();
    return {
      notes: ref([{ id: 1, note: "[SINAIS_VITAIS]\nPA: 120/80\n[/SINAIS_VITAIS]\nTexto" }]),
      loading: ref(false),
      error: ref(null),
      loadAll: vi.fn(),
    };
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
    mockVitalLatest.value = null;
    mockVitalStatus.value = "ready";
    mockVitalResidentId.value = 1;
    mockNotesStoreAccess.mockClear();
    mockAllergies.value = [];
    mockAllergiesLoading.value = false;
    mockAllergiesError.value = null;
    mockCurrentResident.value = null;
    mockLoadHealth.mockClear();
    mockLoadVitals.mockClear();
  });

  const mountSection = (residentId = 1) =>
    mount(OverviewSection, { props: { residentId } });

  it("loads health records and the latest vital signs on mount, not the evolutions", async () => {
    mountSection(2);
    await flushPromises();
    expect(mockLoadHealth).toHaveBeenCalledWith(2);
    expect(mockLoadVitals).toHaveBeenCalledWith(2);
    expect(mockNotesStoreAccess).not.toHaveBeenCalled();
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
        category: "other",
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
        category: "other",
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

  describe("vital signs card (decision table)", () => {
    const latest = (patch: Partial<VitalSigns> = {}): VitalSigns => ({
      nursing_note_id: 7,
      measured_at: "2024-01-14T08:30:00",
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 72,
      temperature: 36.5,
      oxygen_saturation: 98,
      respiratory_rate: 16,
      blood_glucose: 95,
      recorded_by: { id: 1, name: "Ana" },
      ...patch,
    });

    it("loading: shows the skeleton, no message about missing records", async () => {
      mockVitalStatus.value = "loading";
      const wrapper = mountSection();
      await flushPromises();
      expect(wrapper.find("[data-test='overview-vitals-loading']").exists()).toBe(true);
      expect(wrapper.text()).not.toContain("Nenhuma aferição");
      expect(wrapper.find("[data-test='overview-vitals-error']").exists()).toBe(false);
    });

    it("idle (not requested yet) is treated as loading, never as empty", async () => {
      mockVitalStatus.value = "idle";
      const wrapper = mountSection();
      await flushPromises();
      expect(wrapper.find("[data-test='overview-vitals-loading']").exists()).toBe(true);
      expect(wrapper.text()).not.toContain("Nenhuma aferição");
    });

    it("data of another resident is treated as loading", async () => {
      mockVitalResidentId.value = 99;
      mockVitalLatest.value = latest();
      const wrapper = mountSection(1);
      await flushPromises();
      expect(wrapper.find("[data-test='overview-vitals-loading']").exists()).toBe(true);
      expect(wrapper.text()).not.toContain("120/80");
    });

    it("error: shows the failure with retry and never claims there are no records", async () => {
      mockVitalStatus.value = "error";
      const wrapper = mountSection(1);
      await flushPromises();
      expect(wrapper.get("[data-test='overview-vitals-error']").text()).toContain(
        "Não foi possível carregar os sinais vitais.",
      );
      expect(wrapper.text()).not.toContain("Nenhuma aferição");
      mockLoadVitals.mockClear();
      await wrapper.get("[data-test='overview-vitals-retry']").trigger("click");
      expect(mockLoadVitals).toHaveBeenCalledWith(1);
    });

    it("object: shows the structured measurement with the time and units", async () => {
      mockVitalLatest.value = latest();
      const wrapper = mountSection();
      await flushPromises();
      const text = wrapper.text();
      expect(text).toContain("Pressão arterial");
      expect(text).toContain("120/80");
      expect(text).toContain("mmHg");
      expect(text).toContain("72");
      expect(text).toContain("36,5");
      expect(text).toContain("Frequência respiratória");
      expect(text).toContain("Glicemia");
      expect(text).toContain("mg/dL");
      expect(wrapper.get("[data-test='overview-vitals-time']").text()).toContain("Aferido em 14/01/2024 às 08:30");
    });

    it("object: shows only the present signs", async () => {
      mockVitalLatest.value = latest({
        systolic_pressure: null,
        diastolic_pressure: null,
        temperature: null,
        oxygen_saturation: null,
        respiratory_rate: null,
        blood_glucose: null,
      });
      const wrapper = mountSection();
      await flushPromises();
      expect(wrapper.find("[data-test='vital-item-heart_rate']").exists()).toBe(true);
      expect(wrapper.find("[data-test='vital-item-blood_pressure']").exists()).toBe(false);
      expect(wrapper.find("[data-test='vital-item-blood_glucose']").exists()).toBe(false);
    });

    it("null: says there is no structured measurement, with a fixed hint and a link to the evolutions", async () => {
      mockVitalLatest.value = null;
      const wrapper = mountSection();
      await flushPromises();
      const empty = wrapper.get("[data-test='overview-vitals-empty']");
      expect(empty.text()).toContain("Nenhuma aferição de sinais vitais registrada");
      expect(empty.text()).toContain("Registros antigos em texto podem estar nas evoluções.");
      await wrapper.get("[data-test='overview-vitals-notes-link']").trigger("click");
      expect(wrapper.emitted("go-notes")).toHaveLength(1);
    });

    it("null with legacy text in the loaded evolutions: still no fallback to the evolutions", async () => {
      mockVitalLatest.value = null;
      const wrapper = mountSection();
      await flushPromises();
      expect(wrapper.text()).toContain("Nenhuma aferição de sinais vitais registrada");
      expect(wrapper.text()).not.toContain("120/80");
      expect(mockNotesStoreAccess).not.toHaveBeenCalled();
    });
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
});
