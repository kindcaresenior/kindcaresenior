// TASK-721: structured vital signs in the evolution form and list.
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { nextTick, ref } from "vue";
import { setUser } from "@/shared/stores/auth";

const mockCreate = vi.fn();
const mockUpdate = vi.fn();
const mockRemove = vi.fn();
const mockLoadAll = vi.fn().mockResolvedValue(undefined);
const mockClearError = vi.fn();
const mockRefreshVitals = vi.fn().mockResolvedValue(undefined);
const mockError = ref<string | null>(null);

type Note = {
  id: number;
  resident_id: number;
  author_id: number;
  note: string;
  shift: string;
  recorded_at: string;
  created_at: string;
  updated_at: string;
  vital_signs?: Record<string, number | string | null> | null;
  vital_signs_status?: "recorded" | "removed" | "none";
};
const mockNotes = ref<Note[]>([]);

vi.mock("@/modules/nursing-notes", () => ({
  useNursingNotesStore: () => ({
    residentId: 1,
    notes: mockNotes,
    loading: ref(false),
    loadingMore: ref(false),
    error: mockError,
    page: ref(1),
    lastPage: ref(1),
    total: ref(0),
    loadAll: mockLoadAll,
    loadMore: vi.fn(),
    clearError: mockClearError,
    create: mockCreate,
    update: mockUpdate,
    remove: mockRemove,
  }),
}));

vi.mock("@/modules/vital-signs", () => ({
  useVitalSignsStore: () => ({ refresh: mockRefreshVitals }),
}));

import NursingNotesSection from "../views/sections/NursingNotesSection.vue";

const BLOCK = "[SINAIS_VITAIS]\nPA: 120/80\nFC: 72 bpm\n[/SINAIS_VITAIS]";
const TAGS = "[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]lucid[/CONSCIENCIA]\n";

const makeNote = (patch: Partial<Note> = {}): Note => ({
  id: 10,
  resident_id: 1,
  author_id: 1,
  note: "Texto livre",
  shift: "morning",
  recorded_at: "2026-06-10T12:00:00Z",
  created_at: "",
  updated_at: "",
  vital_signs: null,
  vital_signs_status: "none",
  ...patch,
});

const structuredVitals = {
  systolic_pressure: 130,
  diastolic_pressure: 85,
  heart_rate: 70,
  temperature: 36.5,
  oxygen_saturation: 97,
  respiratory_rate: 18,
  blood_glucose: 100,
  measured_at: "2026-06-10T12:00:00Z",
};

const mountSection = async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({ id: 1, name: "Ana Costa", email: "a@t.com", facility_id: 1, status: "active", roles: ["admin"] });
  const wrapper = mount(NursingNotesSection, {
    props: { residentId: 1 },
    attachTo: document.body,
    global: { plugins: [pinia], stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
};

type Wrapper = Awaited<ReturnType<typeof mountSection>>;
const input = (w: Wrapper, field: string) => w.get(`[data-test='vital-${field}']`);
const fill = async (w: Wrapper, values: Record<string, string>) => {
  for (const [field, value] of Object.entries(values)) await input(w, field).setValue(value);
};
const submit = async (w: Wrapper) => {
  await w.get("[data-test='note-form']").trigger("submit");
  await flushPromises();
};
const openCreate = async (w: Wrapper) => {
  await w.get("[data-test='btn-add-nursing-note']").trigger("click");
  await flushPromises();
};
const openEdit = async (w: Wrapper) => {
  await w.get("[data-test='btn-edit-note']").trigger("click");
  await flushPromises();
};
const sent = (mock: ReturnType<typeof vi.fn>) => mock.mock.calls[0][mock === mockUpdate ? 2 : 1];

beforeEach(() => {
  document.body.innerHTML = "";
  for (const m of [mockCreate, mockUpdate, mockRemove, mockLoadAll, mockClearError, mockRefreshVitals]) m.mockReset();
  mockLoadAll.mockResolvedValue(undefined);
  mockRefreshVitals.mockResolvedValue(undefined);
  mockCreate.mockResolvedValue({});
  mockUpdate.mockResolvedValue({});
  mockError.value = null;
  mockNotes.value = [];
});

describe("creating a note", () => {
  it("sends vital_signs as an object and never writes the [SINAIS_VITAIS] block into the text", async () => {
    const w = await mountSection();
    await openCreate(w);
    await w.get("#note-text").setValue("Paciente estável");
    // TASK-719: consciousness no longer defaults to "lucid"; it is written only when chosen.
    await w.get("[data-test='chip-consciousness-lucid']").trigger("click");
    await fill(w, {
      systolic_pressure: "120",
      diastolic_pressure: "80",
      heart_rate: "72",
      temperature: "36,5",
      oxygen_saturation: "98",
      respiratory_rate: "16",
      blood_glucose: "95",
    });
    await submit(w);

    const payload = sent(mockCreate);
    expect(payload.vital_signs).toEqual({
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 72,
      temperature: 36.5,
      oxygen_saturation: 98,
      respiratory_rate: 16,
      blood_glucose: 95,
    });
    expect(payload.note).toBe(`${TAGS}Paciente estável`);
    expect(payload.note).not.toContain("SINAIS_VITAIS");
    expect(mockRefreshVitals).toHaveBeenCalledTimes(1);
  });

  it("omits vital_signs when no sign was filled", async () => {
    const w = await mountSection();
    await openCreate(w);
    await w.get("#note-text").setValue("Sem aferição");
    await submit(w);
    expect(sent(mockCreate)).not.toHaveProperty("vital_signs");
  });

  it("offers respiratory rate and blood glucose, with numeric input modes", async () => {
    const w = await mountSection();
    await openCreate(w);
    expect(w.find("[data-test='vital-respiratory_rate']").exists()).toBe(true);
    expect(w.find("[data-test='vital-blood_glucose']").exists()).toBe(true);
    expect(input(w, "temperature").attributes("inputmode")).toBe("decimal");
    expect(input(w, "heart_rate").attributes("inputmode")).toBe("numeric");
  });

  it("blocks the submit when diastolic is not lower than systolic and focuses the field", async () => {
    const w = await mountSection();
    await openCreate(w);
    await fill(w, { systolic_pressure: "80", diastolic_pressure: "90" });
    await submit(w);
    await nextTick();

    expect(mockCreate).not.toHaveBeenCalled();
    const field = input(w, "diastolic_pressure");
    expect(field.attributes("aria-invalid")).toBe("true");
    const errorId = field.attributes("aria-describedby")!;
    expect(w.get(`#${errorId}`).text()).toBe("A diastólica deve ser menor que a sistólica.");
    expect(document.activeElement).toBe(field.element);
  });

  it("blocks out-of-range values with a translated message and focuses the first invalid field", async () => {
    const w = await mountSection();
    await openCreate(w);
    await fill(w, { heart_rate: "300", blood_glucose: "5" });
    await submit(w);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(w.get("[data-test='vital-error-heart_rate']").text()).toBe("O valor deve estar entre 20 e 250.");
    expect(document.activeElement).toBe(input(w, "heart_rate").element);
  });

  it("clears the field error when the user edits it", async () => {
    const w = await mountSection();
    await openCreate(w);
    await fill(w, { heart_rate: "300" });
    await submit(w);
    expect(w.find("[data-test='vital-error-heart_rate']").exists()).toBe(true);
    await input(w, "heart_rate").setValue("72");
    expect(w.find("[data-test='vital-error-heart_rate']").exists()).toBe(false);
  });

  it("shows a 422 on vital_signs.heart_rate under the right input, translated, keeping what was typed", async () => {
    mockCreate.mockRejectedValue({
      response: {
        status: 422,
        data: {
          errors: { "vital_signs.heart_rate": ["The vital signs.heart rate field must be between 20 and 250."] },
        },
      },
    });
    const w = await mountSection();
    await openCreate(w);
    await w.get("#note-text").setValue("Texto");
    await fill(w, { heart_rate: "72", temperature: "36,5" });
    await submit(w);

    expect(w.get("[data-test='vital-error-heart_rate']").text()).toBe(
      "O campo Frequência cardíaca deve estar entre 20 e 250.",
    );
    expect(w.get("[data-test='vital-error-heart_rate']").text()).not.toContain("vital signs");
    expect((input(w, "heart_rate").element as HTMLInputElement).value).toBe("72");
    expect((input(w, "temperature").element as HTMLInputElement).value).toBe("36,5");
    expect((w.get("#note-text").element as HTMLTextAreaElement).value).toBe("Texto");
    expect(w.find("[data-test='note-form']").exists()).toBe(true);
    // The generic banner would just repeat the same message.
    expect(mockClearError).toHaveBeenCalled();
    expect(mockRefreshVitals).not.toHaveBeenCalled();
  });
});

describe("editing a note", () => {
  it("recorded: fills from vital_signs and sends the complete object", async () => {
    mockNotes.value = [makeNote({ vital_signs: structuredVitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    await openEdit(w);
    expect((input(w, "systolic_pressure").element as HTMLInputElement).value).toBe("130");
    expect((input(w, "blood_glucose").element as HTMLInputElement).value).toBe("100");

    await input(w, "heart_rate").setValue("75");
    await submit(w);
    const { measured_at: _ignored, ...expected } = structuredVitals;
    void _ignored;
    expect(sent(mockUpdate).vital_signs).toEqual({ ...expected, heart_rate: 75 });
  });

  it("recorded: clearing every sign sends vital_signs: null", async () => {
    mockNotes.value = [makeNote({ vital_signs: structuredVitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    await openEdit(w);
    for (const field of Object.keys(structuredVitals).filter((k) => k !== "measured_at")) {
      await input(w, field).setValue("");
    }
    await submit(w);
    expect(sent(mockUpdate)).toHaveProperty("vital_signs", null);
  });

  it("recorded: saving without changes keeps the note text byte for byte and omits unchanged vital_signs", async () => {
    const original = `${TAGS}${BLOCK}\nTexto livre`;
    mockNotes.value = [makeNote({ note: original, vital_signs: structuredVitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    await openEdit(w);
    expect((w.get("#note-text").element as HTMLTextAreaElement).value).toBe("Texto livre");
    await submit(w);
    expect(sent(mockUpdate).note).toBe(original);
    expect(sent(mockUpdate)).not.toHaveProperty("vital_signs");
  });

  it("recorded: editing only the description does not resend the measurement (keeps its author)", async () => {
    mockNotes.value = [makeNote({ vital_signs: structuredVitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    await openEdit(w);
    await w.get("#note-text").setValue("Descrição corrigida");
    await submit(w);
    expect(sent(mockUpdate).note).toContain("Descrição corrigida");
    expect(sent(mockUpdate)).not.toHaveProperty("vital_signs");
  });

  it("none + convertible legacy block: pre-fills with the warning; saving unchanged sends the identical note AND vital_signs", async () => {
    const original = `${TAGS}${BLOCK}\nTexto livre`;
    mockNotes.value = [makeNote({ note: original })];
    const w = await mountSection();
    await openEdit(w);

    expect(w.get("[data-test='legacy-prefilled']").text()).toContain("Preenchido a partir do registro em texto");
    expect((input(w, "systolic_pressure").element as HTMLInputElement).value).toBe("120");
    expect((input(w, "diastolic_pressure").element as HTMLInputElement).value).toBe("80");
    expect((input(w, "heart_rate").element as HTMLInputElement).value).toBe("72");
    expect((w.get("#note-text").element as HTMLTextAreaElement).value).toBe("Texto livre");

    await submit(w);
    const payload = sent(mockUpdate);
    expect(payload.note).toBe(original);
    expect(payload.vital_signs).toMatchObject({ systolic_pressure: 120, diastolic_pressure: 80, heart_rate: 72 });
    expect(payload.vital_signs.temperature).toBeNull();
  });

  it("none + non-convertible legacy block (12x8): fills nothing, warns, and saving unchanged sends the same note and no vital_signs", async () => {
    const block = "[SINAIS_VITAIS]\nPA: 12x8\nFC: 72\n[/SINAIS_VITAIS]";
    const original = `${TAGS}${block}\nTexto livre`;
    mockNotes.value = [makeNote({ note: original })];
    const w = await mountSection();
    await openEdit(w);

    expect(w.find("[data-test='legacy-prefilled']").exists()).toBe(false);
    expect(w.get("[data-test='legacy-not-converted']").text()).toContain("PA 12x8");
    // All or nothing: the valid FC is not pre-filled either.
    expect((input(w, "heart_rate").element as HTMLInputElement).value).toBe("");
    expect((input(w, "systolic_pressure").element as HTMLInputElement).value).toBe("");

    await submit(w);
    expect(sent(mockUpdate).note).toBe(original);
    expect(sent(mockUpdate)).not.toHaveProperty("vital_signs");
  });

  it("none + non-convertible block: typing the correct measurement converts the note and leaves the text alone", async () => {
    const block = "[SINAIS_VITAIS]\nPA: 12x8\n[/SINAIS_VITAIS]";
    const original = `${TAGS}${block}\nTexto livre`;
    mockNotes.value = [makeNote({ note: original })];
    const w = await mountSection();
    await openEdit(w);
    await fill(w, { systolic_pressure: "120", diastolic_pressure: "80" });
    await submit(w);
    expect(sent(mockUpdate).note).toBe(original);
    expect(sent(mockUpdate).vital_signs).toMatchObject({ systolic_pressure: 120, diastolic_pressure: 80 });
  });

  it("none + legacy block: clearing every pre-filled field omits vital_signs (no artificial removal)", async () => {
    mockNotes.value = [makeNote({ note: `${TAGS}${BLOCK}\nTexto livre` })];
    const w = await mountSection();
    await openEdit(w);
    for (const field of ["systolic_pressure", "diastolic_pressure", "heart_rate"]) {
      await input(w, field).setValue("");
    }
    await submit(w);
    expect(sent(mockUpdate)).not.toHaveProperty("vital_signs");
  });

  it("removed + legacy block: opens empty, never reuses the block, saving unchanged sends no vital_signs", async () => {
    const original = `${TAGS}${BLOCK}\nTexto livre`;
    mockNotes.value = [makeNote({ note: original, vital_signs_status: "removed" })];
    const w = await mountSection();
    await openEdit(w);
    expect(w.find("[data-test='legacy-prefilled']").exists()).toBe(false);
    expect(w.find("[data-test='legacy-not-converted']").exists()).toBe(false);
    expect((input(w, "heart_rate").element as HTMLInputElement).value).toBe("");
    await submit(w);
    expect(sent(mockUpdate).note).toBe(original);
    expect(sent(mockUpdate)).not.toHaveProperty("vital_signs");
  });

  it("changing the text keeps the legacy block exactly as it was (including CRLF) and never sends an empty note", async () => {
    const crlf = "[SINAIS_VITAIS]\r\nPA: 120/80\r\n[/SINAIS_VITAIS]";
    mockNotes.value = [makeNote({ note: `${TAGS}${crlf}\nTexto livre` })];
    const w = await mountSection();
    await openEdit(w);
    await w.get("#note-text").setValue("Texto novo");
    await submit(w);
    expect(sent(mockUpdate).note).toBe(`${TAGS}${crlf}\nTexto novo`);
  });

  it.each([
    ["with conversion (fields kept)", false],
    ["without conversion (fields cleared)", true],
  ])("a note that is only the legacy block never goes out as an empty note, %s", async (_label, clear) => {
    mockNotes.value = [makeNote({ note: BLOCK })];
    const w = await mountSection();
    await openEdit(w);
    expect(w.get("#note-text").attributes("required")).toBeUndefined();
    expect((w.get("#note-text").element as HTMLTextAreaElement).value).toBe("");
    if (clear) {
      for (const field of ["systolic_pressure", "diastolic_pressure", "heart_rate"]) {
        await input(w, field).setValue("");
      }
    }
    await submit(w);
    expect(sent(mockUpdate).note).toBe(BLOCK);
    expect(sent(mockUpdate).note).not.toBe("");

    // Even when the user touches the category, the block is still in the text.
    mockUpdate.mockClear();
    await openEdit(w);
    await w.get("#note-category").setValue("other");
    await submit(w);
    expect(sent(mockUpdate).note).toContain(BLOCK);
  });

  it("keeps the date filter reload and refreshes the vital signs card after saving", async () => {
    mockNotes.value = [makeNote()];
    const w = await mountSection();
    await w.get("[data-test='date-filter']").setValue("2026-06-10");
    mockLoadAll.mockClear();
    await openEdit(w);
    await submit(w);
    expect(mockLoadAll).toHaveBeenCalledWith(1, "2026-06-10");
    expect(mockRefreshVitals).toHaveBeenCalledTimes(1);
  });

  it("refreshes the card after removing a note", async () => {
    mockNotes.value = [makeNote()];
    mockRemove.mockResolvedValue(undefined);
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      const w = await mountSection();
      await w.get("[data-test='btn-remove-note']").trigger("click");
      await flushPromises();
      expect(mockRefreshVitals).toHaveBeenCalledTimes(1);
    } finally {
      confirm.mockRestore();
    }
  });
});

describe("list and detail (display table)", () => {
  const listItems = (w: Wrapper) => w.findAll("[data-purpose='vital-signs-group'] [data-test^='vital-item-']");

  it("recorded: the list shows vital_signs with FR and glucose, even with a legacy block in the text", async () => {
    mockNotes.value = [
      makeNote({ note: `${TAGS}${BLOCK}\nTexto`, vital_signs: structuredVitals, vital_signs_status: "recorded" }),
    ];
    const w = await mountSection();
    const text = w.get("[data-test='nursing-note-item']").text();
    expect(text).toContain("PA: 130/85 mmHg");
    expect(text).toContain("FR: 18 rpm");
    expect(text).toContain("Glicemia: 100 mg/dL");
    expect(text).toContain("Temp: 36,5 °C");
    expect(text).not.toContain("120/80");
    expect(w.find("[data-test='note-vitals-legacy-label']").exists()).toBe(false);
  });

  it("removed + block: no signs in the list; the detail shows the block only as original text history", async () => {
    mockNotes.value = [makeNote({ note: `${TAGS}${BLOCK}\nTexto`, vital_signs_status: "removed" })];
    const w = await mountSection();
    expect(listItems(w)).toHaveLength(0);

    await w.get("[data-test='btn-view-note']").trigger("click");
    await flushPromises();
    expect(w.get("[data-test='vitals-history-label']").text()).toBe("Registro original em texto");
    expect(w.get("[data-test='vitals-box']").text()).toContain("120/80");
    expect(w.find("[data-test='legacy-prefilled']").exists()).toBe(false);
  });

  it("removed without block: no signs and no vitals box in the detail", async () => {
    mockNotes.value = [makeNote({ vital_signs_status: "removed" })];
    const w = await mountSection();
    expect(listItems(w)).toHaveLength(0);
    await w.get("[data-test='btn-view-note']").trigger("click");
    await flushPromises();
    expect(w.find("[data-test='vitals-box']").exists()).toBe(false);
  });

  it("none + block: the legacy block, labeled as a text record, in the list and in the detail", async () => {
    mockNotes.value = [makeNote({ note: `${TAGS}${BLOCK}\nTexto` })];
    const w = await mountSection();
    expect(w.get("[data-test='note-vitals-legacy-label']").text()).toBe("registro em texto");
    expect(w.get("[data-test='nursing-note-item']").text()).toContain("PA: 120/80");
    await w.get("[data-test='btn-view-note']").trigger("click");
    await flushPromises();
    expect(w.get("[data-test='vitals-box']").text()).toContain("registro em texto");
    expect(w.get("[data-test='vitals-box']").text()).toContain("72 bpm");
  });

  it("none without block: no signs", async () => {
    mockNotes.value = [makeNote()];
    const w = await mountSection();
    expect(listItems(w)).toHaveLength(0);
    expect(w.find("[data-test='note-vitals-legacy-label']").exists()).toBe(false);
  });

  it("the displayed text still hides the legacy block", async () => {
    mockNotes.value = [makeNote({ note: `${TAGS}${BLOCK}\nTexto livre` })];
    const w = await mountSection();
    expect(w.get("[data-test='nursing-note-item']").text()).not.toContain("SINAIS_VITAIS");
    expect(w.get("[data-test='nursing-note-item']").text()).toContain("Texto livre");
  });
});

describe("notes without a description (registered from the daily panel)", () => {
  it("a vital-signs-only note opens with an empty, optional description and can fix a sign", async () => {
    const original = "[CATEGORIA]routine[/CATEGORIA]";
    mockNotes.value = [makeNote({ note: original, vital_signs: structuredVitals, vital_signs_status: "recorded" })];
    const w = await mountSection();
    await openEdit(w);
    const textarea = w.get("#note-text");
    expect((textarea.element as HTMLTextAreaElement).value).toBe("");
    expect(textarea.attributes("required")).toBeUndefined();
    expect(w.get("[data-test='btn-save-note']").attributes("disabled")).toBeUndefined();
    expect(w.find("[data-test='note-empty-hint']").exists()).toBe(false);

    await input(w, "heart_rate").setValue("75");
    await submit(w);
    expect(sent(mockUpdate).note).toBe(original);
    expect(sent(mockUpdate).vital_signs).toMatchObject({ heart_rate: 75 });
  });

  it("an assessment-only note can be saved without a description", async () => {
    const original = "[CATEGORIA]routine[/CATEGORIA]\n[ESTADO_GERAL]good[/ESTADO_GERAL]";
    mockNotes.value = [makeNote({ note: original })];
    const w = await mountSection();
    await openEdit(w);
    expect(w.get("[data-test='btn-save-note']").attributes("disabled")).toBeUndefined();
    await submit(w);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
    expect(sent(mockUpdate).note).toBe(original);
  });

  it("an empty new note cannot be saved and shows the hint", async () => {
    const w = await mountSection();
    await openCreate(w);
    expect(w.get("[data-test='btn-save-note']").attributes("disabled")).toBeDefined();
    expect(w.find("[data-test='note-empty-hint']").exists()).toBe(true);
    await submit(w);
    expect(mockCreate).not.toHaveBeenCalled();

    await input(w, "heart_rate").setValue("72");
    expect(w.get("[data-test='btn-save-note']").attributes("disabled")).toBeUndefined();
    expect(w.find("[data-test='note-empty-hint']").exists()).toBe(false);
  });
});
