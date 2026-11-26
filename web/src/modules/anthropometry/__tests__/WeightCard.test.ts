import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import WeightCard from "../components/WeightCard.vue";
import type { HistoryMeasurement, LatestMeasurement, Measurement } from "../api";

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get, post } }));

const timezone = "America/Sao_Paulo";
const endpoint = "/residents/1/anthropometric-measurements";
const current: Measurement = {
  id: 5,
  measured_at: "2026-11-21T01:30:00Z",
  weight_kg: 57.5,
  height_cm: 162,
  bmi: 21.9,
  is_estimated: true,
  notes: null,
  status: "valid",
  recorded_by: { id: 1, name: "Ana Souza" },
  created_at: "2026-11-21T01:30:00Z",
};
const latest: LatestMeasurement = {
  current,
  previous: { ...current, id: 4, measured_at: "2026-10-22T01:00:00Z", weight_kg: 58.1 },
  change: { weight_kg: -0.6, percent: -1 },
};
const response = (data: LatestMeasurement | null, zone = timezone) => ({
  data: { data, meta: { timezone: zone } },
});

const historyItem = (measurement: Measurement): HistoryMeasurement => ({
  ...measurement,
  invalidated_at: null,
  invalidated_by: null,
  invalidation_reason: null,
  replaces: null,
  replaced_by: null,
});
const marked = {
  ...historyItem({ ...current, id: 7, status: "entered_in_error", weight_kg: 75 }),
  invalidated_at: "2026-11-21T15:00:00Z",
  invalidated_by: current.recorded_by,
  invalidation_reason: "Peso digitado errado",
  replaced_by: { id: 8, measured_at: "2026-11-21T01:30:00Z", weight_kg: 57.5 },
};
const correction = {
  ...historyItem({ ...current, id: 8 }),
  replaces: { id: 7, measured_at: marked.measured_at, weight_kg: marked.weight_kg },
};
const historyResponse = (data: HistoryMeasurement[], page = 1, lastPage = 1) => ({
  data: { data, meta: { timezone, current_page: page, last_page: lastPage } },
});

function mountCard(roles = ["caregiver"]) {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({ id: 1, name: "Ana", email: "ana@example.test", facility_id: 1, status: "active", roles });
  return mount(WeightCard, { props: { residentId: 1 }, global: { plugins: [pinia] } });
}

async function openHistory(card: ReturnType<typeof mountCard>) {
  await card.get("[data-test='weight-history-open']").trigger("click");
  await flushPromises();
  return card.get("[role='dialog']");
}

describe("WeightCard", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValue(response(latest));
  });

  afterEach(() => vi.useRealTimers());

  it("shows the server values and dates in the system timezone", async () => {
    const card = mountCard();
    expect(card.find("[data-test='weight-loading']").exists()).toBe(true);
    await flushPromises();

    expect(get).toHaveBeenCalledWith(`${endpoint}/latest`);
    expect(card.text()).toContain("57,5 kg");
    expect(card.text()).toContain("Estimado");
    expect(card.text()).toContain("IMC 21,9 · 162 cm");
    expect(card.text()).toContain("Medido em 20/11/2026 por Ana Souza");
    expect(card.get("[data-test='weight-change']").text()).toMatch(/[-−]0,6 kg desde 21\/10/);
  });

  it("shows no change when there is no previous measurement", async () => {
    get.mockResolvedValue(response({ current: { ...current, is_estimated: false }, previous: null, change: null }));
    const card = mountCard();
    await flushPromises();

    expect(card.text()).toContain("57,5 kg");
    expect(card.text()).not.toContain("Estimado");
    expect(card.find("[data-test='weight-change']").exists()).toBe(false);
  });

  it("uses the timezone even without a previous weighing and allows the first registration", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-21T01:30:00Z"));
    get.mockResolvedValue(response(null));

    const card = mountCard();
    await flushPromises();
    expect(card.text()).toContain("Nenhum peso registrado");
    await card.get("[data-test='weight-register']").trigger("click");

    expect(card.get<HTMLInputElement>("[data-test='weight-date']").element.value).toBe("2026-11-20T22:30");
    // The API accepts up to five minutes ahead, in the system time zone.
    expect(card.get("[data-test='weight-date']").attributes("max")).toBe("2026-11-20T22:35");
    vi.setSystemTime(new Date("2026-11-21T01:50:00Z"));
    await card.get("[data-test='weight-date']").trigger("focus");
    expect(card.get("[data-test='weight-date']").attributes("max")).toBe("2026-11-20T22:55");
    expect(card.get<HTMLInputElement>("[data-test='weight-height']").element.value).toBe("");
    await card.get("[data-test='weight-value']").setValue("60");
    await card.get("[data-test='weight-height']").setValue("162");
    expect(card.find("[data-test='weight-warning']").exists()).toBe(false);
  });

  it.each([
    { roles: ["admin"], visible: true },
    { roles: ["nurse"], visible: true },
    { roles: ["head_nurse", "nurse"], visible: true },
    { roles: ["caregiver"], visible: true },
    { roles: ["doctor"], visible: false },
    { roles: ["familiar"], visible: false },
  ])("shows the register action for $roles according to the policy", async ({ roles, visible }) => {
    const card = mountCard(roles);
    await flushPromises();
    expect(card.find("[data-test='weight-register']").exists()).toBe(visible);
  });

  it("retries a failed read before enabling the form", async () => {
    get.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(response(null));
    const card = mountCard();
    await flushPromises();
    expect(card.get("[role='alert']").text()).toContain("Não foi possível carregar o peso");
    expect(card.get("[data-test='weight-register']").attributes("aria-disabled")).toBe("true");
    await card.get("[data-test='weight-register']").trigger("click");
    expect(card.find("form").exists()).toBe(false);

    await card.get("[role='alert'] + button").trigger("click");
    await flushPromises();
    expect(card.get("[data-test='weight-register']").attributes("aria-disabled")).toBe("false");
    expect(card.text()).toContain("Nenhum peso registrado");
  });

  it("prefills height, requires confirmation for a large difference and refreshes after saving", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-21T01:30:00Z"));
    const starting = { ...current, weight_kg: 60 };
    get.mockResolvedValueOnce(response({ ...latest, current: starting }));
    get.mockResolvedValueOnce(response({
      current: { ...current, weight_kg: 78.1, bmi: 29.8 },
      previous: starting,
      change: { weight_kg: 18.1, percent: 30.2 },
    }));
    post.mockResolvedValue({ data: { data: {} } });
    const card = mountCard();
    await flushPromises();
    await card.get("[data-test='weight-register']").trigger("click");

    expect(card.get<HTMLInputElement>("[data-test='weight-height']").element.value).toBe("162");
    const weight = card.get("[data-test='weight-value']");
    await weight.setValue("66");
    expect(card.find("[data-test='weight-warning']").exists()).toBe(false);
    await weight.setValue("78");
    expect(card.get("[data-test='weight-preview']").text()).toContain("29,7");
    expect(card.get("[data-test='weight-warning']").text()).toContain("Diferença de 18,0 kg em relação ao último registro (20/11)");
    await card.get("form").trigger("submit");
    expect(post).not.toHaveBeenCalled();

    await card.get("[data-test='weight-confirm']").setValue(true);
    await weight.setValue("78.1");
    expect(card.get<HTMLInputElement>("[data-test='weight-confirm']").element.checked).toBe(false);
    await card.get("[data-test='weight-confirm']").setValue(true);
    await card.get("[data-test='weight-estimated-input']").setValue(true);
    await card.get("[data-test='weight-notes']").setValue("  Com roupa  ");
    await card.get("form").trigger("submit");
    await flushPromises();

    expect(post).toHaveBeenCalledOnce();
    expect(post).toHaveBeenCalledWith(endpoint, {
      weight_kg: 78.1, height_cm: 162, is_estimated: true, notes: "Com roupa", measured_at: "2026-11-20T22:30",
    });
    expect(get).toHaveBeenCalledTimes(2);
    expect(card.find("form").exists()).toBe(false);
    expect(card.get("[data-test='weight-current']").text()).toBe("78,1 kg");
    expect(card.text()).toContain("IMC 29,8");
  });

  it("shows a localized 422 and preserves the open form and values", async () => {
    post.mockRejectedValue({ response: {
      status: 422,
      data: { errors: { measured_at: ["The measurement time cannot be more than five minutes in the future."] } },
    } });
    const card = mountCard();
    await flushPromises();
    await card.get("[data-test='weight-register']").trigger("click");
    await card.get("[data-test='weight-value']").setValue("58");
    await card.get("form").trigger("submit");
    await flushPromises();

    expect(card.get("[data-test='weight-save-error']").text()).toBe("A data e hora da pesagem não podem estar mais de cinco minutos no futuro.");
    expect(card.get<HTMLInputElement>("[data-test='weight-value']").element.value).toBe("58");
    expect(get).toHaveBeenCalledOnce();
  });

  it("discards a previous resident's response", async () => {
    let resolveFirst!: (result: ReturnType<typeof response>) => void;
    get.mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }));
    get.mockResolvedValueOnce(response(null));
    const card = mountCard();
    await card.setProps({ residentId: 2 });
    await flushPromises();

    resolveFirst(response(latest));
    await flushPromises();
    expect(card.text()).toContain("Nenhum peso registrado");
    expect(card.text()).not.toContain("57,5 kg");
  });

  it("shows one decimal place for a whole weight", async () => {
    get.mockResolvedValue(response({ ...latest, current: { ...current, weight_kg: 57, bmi: 22 } }));
    const card = mountCard();
    await flushPromises();
    expect(card.get("[data-test='weight-current']").text()).toBe("57,0 kg");
    expect(card.text()).toContain("IMC 22,0 · 162 cm");
  });

  it("keeps the card on screen while it refreshes after saving", async () => {
    const card = mountCard();
    await flushPromises();
    let resolve!: (value: unknown) => void;
    get.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    post.mockResolvedValue({});
    await card.get("[data-test='weight-register']").trigger("click");
    await card.get("[data-test='weight-value']").setValue("57.4");
    await card.get("form").trigger("submit");
    await flushPromises();
    expect(card.find("[data-test='weight-loading']").exists()).toBe(false);
    expect(card.get("[data-test='weight-current']").text()).toBe("57,5 kg");
    resolve(response({ ...latest, current: { ...current, weight_kg: 57.4 } }));
    await flushPromises();
    expect(card.get("[data-test='weight-current']").text()).toBe("57,4 kg");
  });
});

describe("Weight history", () => {
  beforeEach(() => {
    get.mockReset();
    post.mockReset();
    get.mockResolvedValueOnce(response(latest));
    post.mockResolvedValue({ data: {} });
  });

  afterEach(() => vi.useRealTimers());

  it("renders history metadata and cross-page links while paginating with marked records included", async () => {
    get.mockResolvedValueOnce(historyResponse([correction, historyItem(current)], 1, 2))
      .mockResolvedValueOnce(historyResponse([marked], 2, 2));
    const modal = await openHistory(mountCard());

    const correctedRow = modal.get("[data-test='weight-history-8']");
    expect(correctedRow.text()).toContain("57,5 kg");
    expect(correctedRow.text()).toContain("Estimado");
    expect(correctedRow.text()).toContain("IMC 21,9 · 162 cm");
    expect(correctedRow.text()).toContain("20/11/2026, 22:30");
    expect(correctedRow.text()).toContain("Registrado por Ana Souza");
    expect(correctedRow.text()).toContain("Corrige o registro de 20/11 (75,0 kg)");
    expect(modal.find("[data-test='weight-history-7']").exists()).toBe(false);
    expect(modal.text()).toContain("Página 1 de 2");
    expect(get).toHaveBeenNthCalledWith(2, endpoint, { params: { include_invalid: true, page: 1 } });

    await modal.get("[data-test='weight-history-next']").trigger("click");
    await flushPromises();
    expect(get).toHaveBeenNthCalledWith(3, endpoint, { params: { include_invalid: true, page: 2 } });
    expect(modal.text()).toContain("Página 2 de 2");
    const markedRow = modal.get("[data-test='weight-history-7']");
    expect(markedRow.find(".line-through").exists()).toBe(true);
    expect(markedRow.text()).toContain("Marcado como erro por Ana Souza em 21/11: Peso digitado errado");
    expect(markedRow.text()).toContain("Corrigido pelo registro de 20/11");
    expect(modal.find("[data-test='weight-history-8']").exists()).toBe(false);
  });

  it.each([
    { roles: ["admin"], allowed: true },
    { roles: ["nurse"], allowed: true },
    { roles: ["head_nurse", "nurse"], allowed: true },
    { roles: ["caregiver"], allowed: false },
  ])("only allows $roles to act on valid measurements according to the policy", async ({ roles, allowed }) => {
    get.mockResolvedValueOnce(historyResponse([historyItem(current), marked]));
    const modal = await openHistory(mountCard(roles));

    for (const action of ["weight-invalidate", "weight-correct"]) {
      expect(modal.get("[data-test='weight-history-5']").find(`[data-test='${action}']`).exists()).toBe(allowed);
      expect(modal.get("[data-test='weight-history-7']").find(`[data-test='${action}']`).exists()).toBe(false);
    }
  });

  it("requires a trimmed reason, invalidates with one request and refreshes both views", async () => {
    get.mockResolvedValueOnce(historyResponse([historyItem(current)]));
    get.mockResolvedValueOnce(response({ current: latest.previous!, previous: null, change: null }));
    get.mockResolvedValueOnce(historyResponse([{
      ...marked, id: current.id, weight_kg: current.weight_kg, invalidation_reason: "Valor duplicado",
    }]));
    const card = mountCard(["nurse"]);
    const modal = await openHistory(card);

    await modal.get("[data-test='weight-invalidate']").trigger("click");
    expect(modal.text()).toContain("O registro não será apagado. Ele deixa de contar no peso atual e nos relatórios.");
    expect(modal.find("[data-test='weight-value']").exists()).toBe(false);
    const form = modal.get("form");
    const reason = form.get("[data-test='weight-reason']");
    await reason.setValue("  Erro ");
    await form.trigger("submit");
    expect(form.get("[role='alert']").text()).toContain("Informe um motivo de 5 a 255 caracteres.");
    expect(post).not.toHaveBeenCalled();

    await reason.setValue("  Valor duplicado  ");
    await form.trigger("submit");
    await flushPromises();
    expect(post).toHaveBeenCalledExactlyOnceWith(`${endpoint}/5/invalidate`, { reason: "Valor duplicado" });
    expect(card.get("[data-test='weight-current']").text()).toBe("58,1 kg");
    expect(modal.text()).toContain("Valor duplicado");
    expect(modal.find("[data-test='weight-invalidate']").exists()).toBe(false);
  });

  it("prefills and submits a single correction while preserving an unchanged measurement instant", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-23T12:00:00Z"));
    const previous = historyItem({ ...current, measured_at: "2026-11-21T01:30:53Z", notes: "Com roupa" });
    get.mockResolvedValueOnce(historyResponse([previous]));
    get.mockResolvedValueOnce(response(latest));
    get.mockResolvedValueOnce(historyResponse([correction]));

    const modal = await openHistory(mountCard(["nurse"]));
    await modal.get("[data-test='weight-correct']").trigger("click");
    expect(modal.get<HTMLInputElement>("[data-test='weight-date']").element.value).toBe("2026-11-20T22:30");
    expect(modal.get<HTMLInputElement>("[data-test='weight-value']").element.value).toBe("57.5");
    expect(modal.get<HTMLInputElement>("[data-test='weight-height']").element.value).toBe("162");
    expect(modal.get<HTMLInputElement>("[data-test='weight-estimated-input']").element.checked).toBe(true);
    expect(modal.get<HTMLTextAreaElement>("[data-test='weight-notes']").element.value).toBe("Com roupa");
    await modal.get("[data-test='weight-value']").setValue("58");
    await modal.get("[data-test='weight-reason']").setValue("Corrigir pesagem");
    await modal.get("form").trigger("submit");
    await flushPromises();

    expect(post).toHaveBeenCalledExactlyOnceWith(`${endpoint}/5/invalidate`, {
      reason: "Corrigir pesagem",
      replacement: { measured_at: previous.measured_at, weight_kg: 58, height_cm: 162, is_estimated: true, notes: "Com roupa" },
    });
    expect(modal.text()).toContain("Corrige o registro");
    expect(modal.find("form").exists()).toBe(false);
  });

  it("compares a correction of the current record with the previous weighing, not with the wrong value", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-23T12:00:00Z"));
    const wrong = { ...current, weight_kg: 75 };
    const previous = { ...current, id: 4, measured_at: "2026-10-22T01:00:00Z", weight_kg: 57.5 };
    get.mockReset();
    get.mockImplementation((url: string) =>
      Promise.resolve(
        url.endsWith("/latest")
          ? response({ current: wrong, previous, change: { weight_kg: 17.5, percent: 30.4 } })
          : historyResponse([historyItem(wrong), historyItem(previous)]),
      ),
    );

    const modal = await openHistory(mountCard(["nurse"]));
    await modal.get("[data-test='weight-history-5']").get("[data-test='weight-correct']").trigger("click");
    await modal.get("[data-test='weight-value']").setValue("57.4");
    expect(modal.find("[data-test='weight-warning']").exists()).toBe(false);

    await modal.get("[data-test='weight-value']").setValue("75.2");
    expect(modal.get("[data-test='weight-warning']").text()).toContain("Diferença de 17,7 kg em relação ao último registro (21/10)");
  });

  it("localizes a nested validation error without closing the correction form", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-23T12:00:00Z"));
    get.mockResolvedValueOnce(historyResponse([historyItem(current)]));
    post.mockRejectedValue({ response: { status: 422, data: {
      errors: { "replacement.weight_kg": ["The replacement.weight kg field must be between 20 and 250."] },
    } } });

    const modal = await openHistory(mountCard(["nurse"]));
    await modal.get("[data-test='weight-correct']").trigger("click");
    await modal.get("[data-test='weight-reason']").setValue("Corrigir pesagem");
    await modal.get("form").trigger("submit");
    await flushPromises();

    expect(modal.get("[data-test='weight-save-error']").text()).toBe("O campo Peso deve estar entre 20 e 250.");
    expect(modal.get<HTMLTextAreaElement>("[data-test='weight-reason']").element.value).toBe("Corrigir pesagem");
    expect(get).toHaveBeenCalledTimes(2);
  });
});
