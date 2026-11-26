import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { enableAutoUnmount, flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { setTestLocale } from "@/test/i18n";
import type { DailyOverview, DailyOverviewItem } from "../api";

const mockOverview = vi.fn();
const mockCreate = vi.fn();
enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

vi.mock("../api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../api")>()),
  getDailyOverview: (...args: unknown[]) => mockOverview(...args),
  createNursingNote: (...args: unknown[]) => mockCreate(...args),
}));

import DailyEvolutionView from "../views/DailyEvolutionView.vue";

const item = (
  id: number,
  name: string,
  status: "pending" | "completed",
  patch: Partial<DailyOverviewItem["resident"]> = {},
): DailyOverviewItem => ({
  resident: {
    id,
    name,
    birth_date: "1939-03-02T00:00:00+00:00",
    room: `30${id}-A`,
    wing: { id: 1, name: "Ala Sul" },
    care_status: "stable",
    photo_url: null,
    ...patch,
  },
  status,
  notes_today: status === "completed" ? 1 : 0,
  last_recorded_at: status === "completed" ? "2026-11-23T15:30:00+00:00" : null,
  last_author: status === "completed" ? { id: 9, name: "Enf. Clara" } : null,
});

const overview = (items: DailyOverviewItem[]): DailyOverview => {
  const completed = items.filter((i) => i.status === "completed").length;
  return {
    data: items,
    meta: { date: "2026-11-23", facility_name: "Casa Aurora", total: items.length, completed, pending: items.length - completed },
  };
};

const BASE = [
  item(1, "Ana Pereira", "pending"),
  item(2, "José Ângelo", "pending", { room: "210-B" }),
  item(3, "Carla Dias", "completed"),
  item(4, "Maria Lima", "completed"),
];

const mountView = async () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({ id: 1, name: "Ana", email: "a@t.com", facility_id: 1, status: "active", roles: ["nurse"] });
  const wrapper = mount(DailyEvolutionView, {
    attachTo: document.body,
    global: { plugins: [pinia], stubs: { teleport: true } },
  });
  await flushPromises();
  return wrapper;
};
type Wrapper = Awaited<ReturnType<typeof mountView>>;

const names = (w: Wrapper) => w.findAll("[data-test='card-name']").map((n) => n.text());
const openFirstPending = async (w: Wrapper) => {
  await w.get("[data-test='btn-register']").trigger("click");
  await flushPromises();
};
const save = async (w: Wrapper) => {
  await w.get("[data-test='quick-form']").trigger("submit");
  await flushPromises();
};

beforeEach(() => {
  document.body.innerHTML = "";
  document.body.style.overflow = "";
  mockOverview.mockReset().mockResolvedValue(overview(BASE));
  mockCreate.mockReset().mockResolvedValue({});
});

describe("panel", () => {
  it("loads with a single call and shows the counters and the percentage", async () => {
    const w = await mountView();
    expect(mockOverview).toHaveBeenCalledTimes(1);
    expect(w.get("[data-test='counter-pending']").text()).toBe("2");
    expect(w.get("[data-test='counter-completed']").text()).toBe("2");
    expect(w.get("[data-test='counter-total']").text()).toBe("4");
    expect(w.get("[data-test='counter-progress']").text()).toBe("50% finalizado");
    expect(w.get("[data-test='daily-facility']").text()).toContain("Casa Aurora");
  });

  it("does not divide by zero when there are no residents, and shows the empty state", async () => {
    mockOverview.mockResolvedValue(overview([]));
    const w = await mountView();
    expect(w.get("[data-test='counter-progress']").text()).toBe("0% finalizado");
    expect(w.find("[data-test='daily-empty']").exists()).toBe(true);
  });

  it("keeps the API order and highlights pending cards", async () => {
    const w = await mountView();
    expect(names(w)).toEqual(["Ana Pereira", "José Ângelo", "Carla Dias", "Maria Lima"]);
    const cards = w.findAll("[data-test='daily-card']");
    expect(cards[0].attributes("data-status")).toBe("pending");
    expect(cards[0].find("[data-test='card-status-pending']").text()).toBe("Pendente");
    expect(cards[0].get("[data-test='btn-register']").text()).toContain("Registrar evolução");
    expect(cards[2].get("[data-test='card-recorded']").text()).toMatch(/^Evoluído às \d{2}:\d{2} por Enf\. Clara$/);
    expect(cards[2].get("[data-test='btn-complement']").text()).toContain("Complementar observação");
  });

  it("filters by status chips with counts", async () => {
    const w = await mountView();
    expect(w.get("[data-test='filter-pending']").text()).toBe("Pendentes (2)");
    await w.get("[data-test='filter-completed']").trigger("click");
    expect(names(w)).toEqual(["Carla Dias", "Maria Lima"]);
    await w.get("[data-test='filter-all']").trigger("click");
    expect(names(w)).toHaveLength(4);
  });

  it("searches by name or room ignoring accents and case", async () => {
    const w = await mountView();
    await w.get("[data-test='daily-search']").setValue("jose angelo");
    expect(names(w)).toEqual(["José ÂNGELO".replace("ÂNGELO", "Ângelo")]);
    await w.get("[data-test='daily-search']").setValue("210-b");
    expect(names(w)).toEqual(["José Ângelo"]);
    await w.get("[data-test='daily-search']").setValue("zzz");
    expect(w.find("[data-test='daily-no-results']").exists()).toBe(true);
  });

  it("shows a positive message when everything is done", async () => {
    mockOverview.mockResolvedValue(overview([item(1, "Ana", "completed")]));
    const w = await mountView();
    expect(w.find("[data-test='daily-all-done']").exists()).toBe(true);
  });

  it("shows the error with a retry button that reloads", async () => {
    mockOverview.mockRejectedValueOnce({ response: { status: 500, data: {} } });
    const w = await mountView();
    expect(w.find("[data-test='daily-error']").exists()).toBe(true);
    await w.get("[data-test='daily-retry']").trigger("click");
    await flushPromises();
    expect(mockOverview).toHaveBeenCalledTimes(2);
    expect(w.find("[data-test='daily-error']").exists()).toBe(false);
    expect(names(w)).toHaveLength(4);
  });

  it("discards a late reload response that arrives after a newer one", async () => {
    let resolveFirst!: (value: DailyOverview) => void;
    mockOverview
      .mockReturnValueOnce(new Promise<DailyOverview>((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce(overview([item(7, "Resposta Nova", "pending")]));
    const pinia = createPinia();
    setActivePinia(pinia);
    const w = mount(DailyEvolutionView, { attachTo: document.body, global: { plugins: [pinia], stubs: { teleport: true } } });
    await flushPromises();
    // A second reload starts while the first is still in flight (e.g. after saving).
    (w.vm as unknown as { $: { setupState: { reload: () => Promise<void> } } }).$.setupState.reload();
    await flushPromises();
    expect(names(w)).toEqual(["Resposta Nova"]);

    resolveFirst(overview([item(8, "Resposta Velha", "pending")]));
    await flushPromises();
    expect(names(w)).toEqual(["Resposta Nova"]);
  });

  it("updates the date, counters and cards at the system day boundary", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout", "clearTimeout"] });
    vi.setSystemTime(new Date("2026-11-24T02:59:59Z"));
    const today = overview([item(1, "Ana", "completed")]);
    const tomorrow = overview([item(1, "Ana", "pending")]);
    mockOverview
      .mockResolvedValueOnce({ ...today, meta: { ...today.meta, next_day_at: "2026-11-24T03:00:00Z" } })
      .mockResolvedValueOnce({ ...tomorrow, meta: { ...tomorrow.meta, date: "2026-11-24", next_day_at: "2026-11-25T03:00:00Z" } });
    const w = await mountView();
    expect(w.get("[data-test='daily-date']").text()).toContain("23 de novembro");

    await vi.advanceTimersByTimeAsync(1_000);

    expect(mockOverview).toHaveBeenCalledTimes(2);
    expect(w.get("[data-test='daily-date']").text()).toContain("24 de novembro");
    expect(w.get("[data-test='counter-pending']").text()).toBe("1");
    expect(w.get("[data-test='daily-card']").attributes("data-status")).toBe("pending");
  });

  it("refreshes records from another session without resetting search and filter", async () => {
    mockOverview.mockResolvedValueOnce(overview(BASE)).mockResolvedValueOnce(overview([
      item(1, "Ana Pereira", "completed"), BASE[1], BASE[2], BASE[3],
    ]));
    const w = await mountView();
    const query = w.get<HTMLInputElement>("[data-test='daily-search']");
    await query.setValue("Ana");
    await w.get("[data-test='filter-completed']").trigger("click");
    expect(names(w)).toEqual([]);

    await w.get("[data-test='daily-refresh']").trigger("click");
    await flushPromises();

    expect(query.element.value).toBe("Ana");
    expect(w.get("[data-test='filter-completed']").attributes("aria-pressed")).toBe("true");
    expect(names(w)).toEqual(["Ana Pereira"]);
  });
});

describe("quick form", () => {
  it("opens as an accessible dialog with the resident header, focuses the first field and locks the scroll", async () => {
    const w = await mountView();
    await openFirstPending(w);
    const dialog = w.get("[role='dialog']");
    expect(dialog.attributes("aria-modal")).toBe("true");
    expect(w.get("[data-test='sheet-resident']").text()).toBe("Ana Pereira");
    expect(document.activeElement).toBe(w.get("[data-test='vital-systolic_pressure']").element);
    expect(document.body.style.overflow).toBe("hidden");
  });

  it("keeps Save disabled with a hint until there is text or a structured field; the category does not count", async () => {
    const w = await mountView();
    await openFirstPending(w);
    // Queried again each time: the teleport stub may re-create the element.
    const saveButton = () => w.get("[data-test='quick-save']");
    expect(saveButton().attributes("disabled")).toBeDefined();
    expect(w.get("[data-test='quick-empty-hint']").text()).toContain("Preencha");

    await w.get("[data-test='quick-category']").setValue("complaint");
    expect(saveButton().attributes("disabled")).toBeDefined();

    await w.get("[data-test='chip-consciousness-lucid']").trigger("click");
    expect(saveButton().attributes("disabled")).toBeUndefined();
    await w.get("[data-test='chip-consciousness-lucid']").trigger("click");
    expect(saveButton().attributes("disabled")).toBeDefined();
  });

  it("sends structured vital_signs and never the [SINAIS_VITAIS] block", async () => {
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='vital-systolic_pressure']").setValue("120");
    await w.get("[data-test='vital-diastolic_pressure']").setValue("80");
    await w.get("[data-test='vital-heart_rate']").setValue("72");
    await w.get("[data-test='vital-respiratory_rate']").setValue("16");
    await w.get("[data-test='vital-blood_glucose']").setValue("95");
    await w.get("[data-test='chip-general-good']").trigger("click");
    await w.get("[data-test='chip-consciousness-drowsy']").trigger("click");
    await w.get("[data-test='phrase-diet']").trigger("click");
    await w.get("[data-test='phrase-sleep']").trigger("click");
    await save(w);

    expect(mockCreate).toHaveBeenCalledTimes(1);
    const [residentId, payload] = mockCreate.mock.calls[0];
    expect(residentId).toBe(1);
    expect(payload.vital_signs).toMatchObject({
      systolic_pressure: 120,
      diastolic_pressure: 80,
      heart_rate: 72,
      respiratory_rate: 16,
      blood_glucose: 95,
      temperature: null,
    });
    expect(payload.note).toBe(
      "[CATEGORIA]routine[/CATEGORIA]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\n[ESTADO_GERAL]good[/ESTADO_GERAL]\nDieta bem tolerada. Sono preservado.",
    );
    expect(payload.note).not.toContain("SINAIS_VITAIS");
    expect(["morning", "afternoon", "night"]).toContain(payload.shift);
    expect(new Date(payload.recorded_at).toISOString()).toBe(payload.recorded_at);
  });

  it("with only vital signs the note is just the category tag (never empty)", async () => {
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='vital-heart_rate']").setValue("70");
    await save(w);
    expect(mockCreate.mock.calls[0][1].note).toBe("[CATEGORIA]routine[/CATEGORIA]\n");
    expect(mockCreate.mock.calls[0][1].note.trim()).not.toBe("");
  });

  it("blocks an out of range value before calling the API", async () => {
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='vital-heart_rate']").setValue("300");
    await save(w);
    expect(mockCreate).not.toHaveBeenCalled();
    expect(w.get("[data-test='vital-error-heart_rate']").text()).toBe("O valor deve estar entre 20 e 250.");
  });

  it("after saving, shows a toast, closes, reloads and the card becomes completed without a page reload", async () => {
    mockOverview
      .mockResolvedValueOnce(overview(BASE))
      .mockResolvedValueOnce(
        overview([item(1, "Ana Pereira", "completed"), BASE[1], BASE[2], BASE[3]]),
      );
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Tudo bem");
    await save(w);

    expect(w.find("[data-test='quick-sheet']").exists()).toBe(false);
    expect(mockOverview).toHaveBeenCalledTimes(2);
    expect(w.get("[data-test='counter-pending']").text()).toBe("1");
    expect(w.get("[data-test='counter-completed']").text()).toBe("3");
    const card = w.findAll("[data-test='daily-card']").find((c) => c.text().includes("Ana Pereira"))!;
    expect(card.attributes("data-status")).toBe("completed");
    expect(document.body.style.overflow).toBe("");
  });

  it("protects a saved resident when refresh fails and retries only the overview", async () => {
    mockOverview
      .mockResolvedValueOnce(overview(BASE))
      .mockRejectedValueOnce(new Error("Offline"))
      .mockResolvedValueOnce(overview([item(1, "Ana Pereira", "completed"), BASE[1], BASE[2], BASE[3]]));
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Tudo bem");
    await save(w);

    expect(w.get("[data-test='btn-saved']").attributes("disabled")).toBeDefined();
    expect(w.findAll("[data-test='btn-register']")).toHaveLength(1);
    await w.get("[data-test='daily-reload-error'] button").trigger("click");
    await flushPromises();

    expect(mockCreate).toHaveBeenCalledTimes(1);
    expect(mockOverview).toHaveBeenCalledTimes(3);
    expect(w.find("[data-test='daily-reload-error']").exists()).toBe(false);
    expect(w.findAll("[data-test='btn-complement']")).toHaveLength(3);
  });

  it("keeps focus on the active filter when the last pending card disappears", async () => {
    mockOverview
      .mockResolvedValueOnce(overview([item(1, "Ana", "pending")]))
      .mockResolvedValueOnce(overview([item(1, "Ana", "completed")]));
    const w = await mountView();
    const pendingFilter = w.get("[data-test='filter-pending']");
    await pendingFilter.trigger("click");
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Tudo bem");
    await save(w);

    expect(w.find("[data-test='daily-card']").exists()).toBe(false);
    expect(document.activeElement).toBe(pendingFilter.element);
  });

  it("disables fields and quick actions during submission and restores input on failure", async () => {
    let rejectSave!: (reason: Error) => void;
    mockCreate.mockImplementationOnce(() => new Promise((_, reject) => (rejectSave = reject)));
    const w = await mountView();
    await openFirstPending(w);
    const text = w.get<HTMLTextAreaElement>("[data-test='quick-text']");
    await text.setValue("Texto enviado");
    await w.get("[data-test='quick-form']").trigger("submit");

    const controls = () => w.get("[data-test='quick-sheet']").findAll("input, select, textarea, button");
    expect(controls().filter((control) => !control.element.matches(":disabled"))).toHaveLength(0);
    rejectSave(new Error("Offline"));
    await flushPromises();

    expect(w.get<HTMLTextAreaElement>("[data-test='quick-text']").element.value).toBe("Texto enviado");
    expect(controls().filter((control) => control.element.matches(":disabled"))).toHaveLength(0);
  });

  it("shows localized vital sign examples without prefilling or submitting them", async () => {
    const w = await mountView();
    await openFirstPending(w);
    const inputs = w.get("[data-test='vital-signs-fields']").findAll<HTMLInputElement>("input");
    expect(inputs).toHaveLength(7);
    expect(inputs.every((input) => input.attributes("placeholder") && input.element.value === "")).toBe(true);
    const temperature = () => w.get("[data-test='vital-temperature']").attributes("placeholder");
    expect(temperature()).toBe("36,5");
    setTestLocale("en");
    await flushPromises();
    expect(temperature()).toBe("36.5");

    await w.get("[data-test='quick-text']").setValue("Observation");
    await save(w);
    expect(mockCreate.mock.calls[0][1]).not.toHaveProperty("vital_signs");
  });

  it("a save error keeps the form and what was typed, with the translated message", async () => {
    mockCreate.mockRejectedValue({
      response: { status: 422, data: { message: "The given data was invalid.", errors: { note: ["The note field is required."] } } },
    });
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Texto digitado");
    await w.get("[data-test='vital-heart_rate']").setValue("72");
    await save(w);

    expect(w.find("[data-test='quick-sheet']").exists()).toBe(true);
    expect((w.get("[data-test='quick-text']").element as HTMLTextAreaElement).value).toBe("Texto digitado");
    expect((w.get("[data-test='vital-heart_rate']").element as HTMLInputElement).value).toBe("72");
    const message = w.get("[data-test='quick-error']").text();
    expect(message.length).toBeGreaterThan(0);
    expect(message).not.toContain("The note field");
  });

  it("a 403 shows the translated message and keeps the form", async () => {
    mockCreate.mockRejectedValue({ response: { status: 403, data: { message: "This action is unauthorized." } } });
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Texto");
    await save(w);
    expect(w.find("[data-test='quick-sheet']").exists()).toBe(true);
    expect(w.get("[data-test='quick-error']").text()).not.toContain("unauthorized");
  });

  it("Complementar observação opens a form for a new note", async () => {
    const w = await mountView();
    await w.get("[data-test='btn-complement']").trigger("click");
    await flushPromises();
    expect(w.get("[data-test='sheet-resident']").text()).toBe("Carla Dias");
    await w.get("[data-test='quick-text']").setValue("Complemento");
    await save(w);
    expect(mockCreate.mock.calls[0][0]).toBe(3);
  });

  it("closing with typed content asks for confirmation; Esc closes an empty form and returns the focus", async () => {
    const confirm = vi.spyOn(window, "confirm");
    const w = await mountView();
    const trigger = w.get("[data-test='btn-register']");
    await trigger.trigger("click");
    await flushPromises();

    await w.get("[data-test='quick-text']").setValue("Algo");
    confirm.mockReturnValueOnce(false);
    await w.get("[data-test='quick-cancel']").trigger("click");
    expect(w.find("[data-test='quick-sheet']").exists()).toBe(true);
    expect(confirm).toHaveBeenCalledWith("Descartar o que foi digitado?");

    await w.get("[data-test='quick-text']").setValue("");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    await flushPromises();
    expect(w.find("[data-test='quick-sheet']").exists()).toBe(false);
    expect(document.activeElement).toBe(trigger.element);
    confirm.mockRestore();
  });

  it("the form is new at each opening and does not reuse text from another resident", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const w = await mountView();
    await openFirstPending(w);
    await w.get("[data-test='quick-text']").setValue("Texto do primeiro");
    await w.get("[data-test='quick-cancel']").trigger("click");
    await flushPromises();

    await w.findAll("[data-test='btn-register']")[1].trigger("click");
    await flushPromises();
    expect(w.get("[data-test='sheet-resident']").text()).toBe("José Ângelo");
    expect((w.get("[data-test='quick-text']").element as HTMLTextAreaElement).value).toBe("");
    confirm.mockRestore();
  });
});
