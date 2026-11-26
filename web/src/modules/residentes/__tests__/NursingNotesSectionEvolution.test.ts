// TASK-719: assessment tags (category, consciousness, general condition) in the notes tab.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";
import { setUser } from "@/shared/stores/auth";

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockNotes = ref<Record<string, unknown>[]>([]);

vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => ({
    residentId: 1,
    notes: mockNotes,
    loading: ref(false),
    loadingMore: ref(false),
    error: ref(null),
    page: ref(1),
    lastPage: ref(1),
    total: ref(0),
    loadAll: vi.fn().mockResolvedValue(undefined),
    loadMore: vi.fn(),
    clearError: vi.fn(),
    create: mockCreate,
    update: mockUpdate,
    remove: vi.fn(),
  }),
}));
vi.mock("@/modules/vital-signs", () => ({
  useVitalSignsStore: () => ({ refresh: vi.fn().mockResolvedValue(undefined) }),
}));

import NursingNotesSection from "../views/sections/NursingNotesSection.vue";

const BLOCK = "[SINAIS_VITAIS]\nPA: 120/80\n[/SINAIS_VITAIS]";

const makeNote = (patch: Record<string, unknown> = {}) => ({
  id: 10,
  resident_id: 1,
  author_id: 1,
  note: "Texto livre antigo",
  shift: "morning",
  recorded_at: "2026-06-10T12:00:00Z",
  created_at: "",
  updated_at: "",
  vital_signs: null,
  vital_signs_status: "none",
  ...patch,
});

const mountSection = async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({ id: 1, name: "Ana", email: "a@t.com", facility_id: 1, status: "active", roles: ["admin"] });
  const wrapper = mount(NursingNotesSection, {
    props: { residentId: 1 },
    attachTo: document.body,
    global: { plugins: [pinia], stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
};
type Wrapper = Awaited<ReturnType<typeof mountSection>>;

const submit = async (w: Wrapper) => {
  await w.get("[data-test='note-form']").trigger("submit");
  await flushPromises();
};
const openEdit = async (w: Wrapper) => {
  await w.get("[data-test='btn-edit-note']").trigger("click");
  await flushPromises();
};
const chip = (w: Wrapper, name: string) => w.get(`[data-test='chip-${name}']`);

beforeEach(() => {
  document.body.innerHTML = "";
  mockCreate.mockReset().mockResolvedValue({});
  mockUpdate.mockReset().mockResolvedValue({});
  mockNotes.value = [];
});

describe("note tags in the notes tab", () => {
  it("editing an old free text note and saving without touching anything does not add [CONSCIENCIA]lucid", async () => {
    mockNotes.value = [makeNote()];
    const w = await mountSection();
    await openEdit(w);
    expect(chip(w, "consciousness-lucid").attributes("aria-pressed")).toBe("false");
    await submit(w);
    expect(mockUpdate.mock.calls[0][2].note).toBe("Texto livre antigo");
  });

  it("an old note without the category tag only gets it when the selector changes", async () => {
    mockNotes.value = [makeNote()];
    const w = await mountSection();
    await openEdit(w);
    expect((w.get("#note-category").element as HTMLSelectElement).value).toBe("routine");
    await w.get("#note-category").setValue("other");
    await submit(w);
    expect(mockUpdate.mock.calls[0][2].note).toBe("[CATEGORIA]other[/CATEGORIA]\nTexto livre antigo");
  });

  it("creating without choosing consciousness does not write the tag", async () => {
    const w = await mountSection();
    await w.get("[data-test='btn-add-nursing-note']").trigger("click");
    await flushPromises();
    expect(chip(w, "consciousness-lucid").attributes("aria-pressed")).toBe("false");
    expect(chip(w, "general-good").attributes("aria-pressed")).toBe("false");
    await w.get("#note-text").setValue("Texto");
    await submit(w);
    expect(mockCreate.mock.calls[0][1].note).toBe("[CATEGORIA]routine[/CATEGORIA]\nTexto");
  });

  it("chips toggle off when tapped again", async () => {
    const w = await mountSection();
    await w.get("[data-test='btn-add-nursing-note']").trigger("click");
    await flushPromises();
    await chip(w, "general-compromised").trigger("click");
    expect(chip(w, "general-compromised").attributes("aria-pressed")).toBe("true");
    await chip(w, "general-compromised").trigger("click");
    expect(chip(w, "general-compromised").attributes("aria-pressed")).toBe("false");
  });

  it("a note created by the quick form opens with every field and keeps them on save", async () => {
    const note =
      "[CATEGORIA]post_medication[/CATEGORIA]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\n[ESTADO_GERAL]regular[/ESTADO_GERAL]\nDieta bem tolerada.";
    const vitals = {
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 70,
      temperature: 36.5,
      oxygen_saturation: 97,
      respiratory_rate: 18,
      blood_glucose: 100,
      measured_at: "2026-06-10T12:00:00Z",
    };
    mockNotes.value = [makeNote({ note, vital_signs: vitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    expect(w.get("[data-test='note-general-condition']").text()).toBe("Regular");

    await openEdit(w);
    expect(chip(w, "general-regular").attributes("aria-pressed")).toBe("true");
    expect(chip(w, "consciousness-drowsy").attributes("aria-pressed")).toBe("true");
    expect((w.get("#note-category").element as HTMLSelectElement).value).toBe("post_medication");
    expect((w.get("[data-test='vital-respiratory_rate']").element as HTMLInputElement).value).toBe("18");
    expect((w.get("[data-test='vital-blood_glucose']").element as HTMLInputElement).value).toBe("100");

    await submit(w);
    const payload = mockUpdate.mock.calls[0][2];
    expect(payload.note).toBe(note);
    // Unchanged measurement: the key is omitted, so the API keeps the row (and its author).
    expect(payload).not.toHaveProperty("vital_signs");

    await openEdit(w);
    await w.get("[data-test='vital-respiratory_rate']").setValue("20");
    await submit(w);
    expect(mockUpdate.mock.calls[1][2].vital_signs).toMatchObject({ respiratory_rate: 20, blood_glucose: 100 });
  });

  it("changing only the general condition changes only that tag and keeps the legacy block", async () => {
    const note = `[CATEGORIA]routine[/CATEGORIA]\n[ESTADO_GERAL]good[/ESTADO_GERAL]\n${BLOCK}\nTexto`;
    mockNotes.value = [makeNote({ note })];
    const w = await mountSection();
    await openEdit(w);
    await chip(w, "general-compromised").trigger("click");
    await submit(w);
    expect(mockUpdate.mock.calls[0][2].note).toBe(note.replace("good", "compromised"));
  });
});

describe("date filter (ISSUE-012)", () => {
  it("has no custom calendar icon next to the native date input", async () => {
    const w = await mountSection();
    const container = w.get("[data-test='date-filter']").element.parentElement!;
    const icons = Array.from(container.querySelectorAll(".material-symbols-outlined")).map((e) => e.textContent?.trim());
    expect(icons).not.toContain("calendar_month");
    expect(icons).not.toContain("calendar_today");
    expect(w.find("[data-test='btn-prev-day']").exists()).toBe(true);
    expect(w.find("[data-test='date-filter']").exists()).toBe(true);
  });
});
