import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import ResidentEvolutionReportView from "../views/ResidentEvolutionReportView.vue";

const mocks = vi.hoisted(() => ({ get: vi.fn(), residents: vi.fn(), download: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get: mocks.get } }));
vi.mock("@/modules/residentes/api", () => ({ listResidents: mocks.residents }));
vi.mock("../api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api")>(),
  downloadReportCsv: mocks.download,
}));
const response = (name = "Ana") => ({ data: { data: {
  period: { from: "2026-11-01", to: "2026-11-30", timezone: "America/Sao_Paulo" },
  resident: { id: 1, name, age: 80, birth_date: "1946-01-01", room: "1", wing: { name: "Ala A" }, care_status: "stable", photo_url: null, emergency_contact: { name: "João", phone: "123" }, diagnoses: [{ id: 1, condition: "Diabetes" }], allergies: [{ id: 1, name: "Látex", severity: "severe" }] },
  summary: { notes: { total: 3, per_day: 0.1 }, blood_pressure: { avg_systolic: 120, avg_diastolic: 80, peak: { systolic: 140, diastolic: 90, measured_at: "2026-11-02T01:00:00Z" } }, blood_glucose: { avg: 100, min: 80, max: 120 }, oxygen_saturation: { avg: 98, min: 96 }, weight: { current: { weight_kg: 60, bmi: 22, is_estimated: true, measured_at: "2026-11-02T01:00:00Z" }, change: { weight_kg: -1.2, percent: -2, days: 30 } } },
} } });

// `/charts` vem de outro endpoint, com período próprio de 3 dias.
const day = (index: number) => `2026-11-${String(index).padStart(2, "0")}`;
const chartsResponse = () => ({ data: { data: {
  period: { from: "2026-11-01", to: "2026-11-03", timezone: "America/Sao_Paulo", days: 3 },
  vital_signs: [
    { measured_at: "2026-11-01T13:00:00Z", systolic: 120, diastolic: 80, heart_rate: 72 },
    { measured_at: "2026-11-02T13:00:00Z", systolic: 145, diastolic: 95, heart_rate: 78 },
  ],
  weight: [
    { measured_at: "2026-11-01T13:00:00Z", weight_kg: 60, is_estimated: false },
    { measured_at: "2026-11-03T13:00:00Z", weight_kg: 59.4, is_estimated: true },
  ],
  hydration: {
    target_ml: 1500,
    days_met: 2,
    days: [
      { date: day(1), total_ml: 1600, logs: 3 },
      { date: day(2), total_ml: null, logs: 0 },
      { date: day(3), total_ml: 900, logs: 2 },
    ],
  },
  meals: {
    refusals: 4,
    refusal_meal_types: ["lunch", "dinner"],
    days: [
      { date: day(1), acceptance_percent: 92, logs: 4, refusals: 0 },
      { date: day(2), acceptance_percent: null, logs: 0, refusals: 0 },
      { date: day(3), acceptance_percent: 55, logs: 4, refusals: 4 },
    ],
  },
} } });

const overviewUrl = "/reports/resident-evolution/overview";
const chartsUrl = "/reports/resident-evolution/charts";
const medicationUrl = "/reports/resident-evolution/medication";
const historyUrl = "/reports/nursing-evolutions";

const medicationResponse = (hasData = true) => ({
  data: { data: {
    period: chartsResponse().data.data.period,
    scheduled: {
      administered: hasData ? 186 : 0,
      cancelled: hasData ? 2 : 0,
      not_administered: hasData ? 4 : 0,
      cancellations: hasData ? [
        { scheduled_at: "2026-11-21T01:00:00Z", medication: "Losartana 50 mg", reason: "Residente recusou" },
        { scheduled_at: "2026-11-19T01:00:00Z", medication: "Captopril 25 mg", reason: null },
      ] : [],
    },
    as_needed: hasData ? [{ medication: "Dipirona 500 mg", times: 5 }, { medication: "Paracetamol", times: 1 }] : [],
  } },
});

const historyResponse = (page = 1, shift = "morning") => ({
  data: { data: {
    period: response().data.data.period,
    summary: { total_notes: 29, residents_with_notes: 1 },
    pagination: { current_page: page, last_page: 2, per_page: 25, total: 29 },
    rows: [
      {
        id: 1 + page * 3,
        recorded_at: "2026-11-21T01:00:00Z",
        shift,
        note: "[ESTADO_GERAL]compromised[/ESTADO_GERAL]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\nRevisou os cuidados.",
        vital_signs_status: "recorded",
        vital_signs: { systolic_pressure: 120, diastolic_pressure: 80, heart_rate: 72, oxygen_saturation: 98 },
      },
      {
        id: 2 + page * 3,
        recorded_at: "2026-11-19T11:00:00Z",
        shift,
        note: "[SINAIS_VITAIS]FC: 71 bpm[/SINAIS_VITAIS]\nEvolução antiga.",
        vital_signs_status: "none",
      },
      {
        id: 3 + page * 3,
        recorded_at: "2026-11-18T11:00:00Z",
        shift,
        note: "[SINAIS_VITAIS]FC: 70 bpm\nDor: 3/10[/SINAIS_VITAIS]\nRetificou o registro.",
        vital_signs_status: "removed",
      },
    ].map((row) => ({ ...row, resident: { id: 1, name: "Ana" }, author: { id: 7, name: "Carla" } })),
  } },
});

function defaultResponse(url: string, config?: { params: { page?: number; shift?: string } }) {
  if (url === chartsUrl) return chartsResponse();
  if (url === medicationUrl) return medicationResponse();
  if (url === historyUrl) return historyResponse(config?.params.page, config?.params.shift);
  return response();
}

const isCharts = (url: string) => url === chartsUrl;

async function render(query = "") {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: ResidentEvolutionReportView }] });
  await router.push(`/${query}`);
  await router.isReady();
  const wrapper = mount(ResidentEvolutionReportView, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}
beforeEach(() => {
  mocks.download.mockReset().mockResolvedValue(undefined);
  mocks.get.mockReset().mockImplementation((url, config) => Promise.resolve(defaultResponse(url, config)));
  mocks.residents.mockReset().mockResolvedValue({ data: [{ id: 1, name: "Ana" }, { id: 2, name: "Maria" }], last_page: 1 });
});
describe("resident evolution", () => {
  it("shows the empty selection without requesting the report", async () => {
    const { wrapper } = await render();
    expect(wrapper.text()).toContain("Escolha um residente");
    expect(mocks.get).not.toHaveBeenCalled();
    expect(wrapper.get("[data-test='report-export']").attributes("disabled")).toBeDefined();
  });
  it("exports the resident and the effective API period, preventing duplicate downloads", async () => {
    let finish!: () => void;
    mocks.download.mockReturnValueOnce(new Promise<void>((resolve) => { finish = resolve; }));
    const { wrapper } = await render("?resident_id=1");
    const button = wrapper.get("[data-test='report-export']");
    expect(button.attributes("disabled")).toBeUndefined();
    await button.trigger("click");
    expect(mocks.download).toHaveBeenCalledWith("resident-evolution", {
      resident_id: 1, from: "2026-11-01", to: "2026-11-30",
    });
    expect(button.attributes("disabled")).toBeDefined();
    finish();
    await flushPromises();
    expect(button.attributes("disabled")).toBeUndefined();
  });

  it("shows a localized error and allows retry when the CSV fails", async () => {
    mocks.download.mockRejectedValueOnce(new Error("offline"));
    const { wrapper } = await render("?resident_id=1");
    const button = wrapper.get("[data-test='report-export']");
    await button.trigger("click");
    await flushPromises();
    expect(wrapper.get("[role='alert']").text()).toMatch(/exportar/i);
    expect(button.attributes("disabled")).toBeUndefined();
  });

  it("renders resident details and indicators", async () => {
    const { wrapper } = await render("?resident_id=1");
    expect(wrapper.text()).toContain("Ana");
    expect(wrapper.text()).toContain("Diabetes");
    expect(wrapper.text()).toContain("Látex · Grave");
    expect(wrapper.get("a[href='tel:123']").text()).toBe("123");
    expect(wrapper.text()).toContain("120/80 mmHg");
    expect(wrapper.text()).toContain("80 anos");
    expect(wrapper.text()).toContain("Quarto 1");
    expect(wrapper.get("[data-test='resident-care-status']").text()).toBe("Estável");
    expect(wrapper.get("[data-test='summary-notes']").text()).toContain("Média de 0,1 por dia");
    expect(wrapper.get("[data-test='summary-pressure']").text()).toContain("Pico 140/90 mmHg em 01/11/2026");
    expect(wrapper.get("[data-test='summary-glucose']").text()).toContain("Mínima 80 · máxima 120");
    expect(wrapper.get("[data-test='summary-oxygen']").text()).toContain("Mínima 96%");
    expect(wrapper.get("[data-test='summary-weight']").text()).toContain("60,0 kg");
    expect(wrapper.get("[data-test='summary-weight']").text()).toContain("IMC 22,0 · 01/11/2026");
    expect(wrapper.get("[data-test='summary-weight-estimated']").text()).toBe("Estimado");
    expect(wrapper.get("[data-test='summary-weight-change']").text()).toBe("-1,2 kg (-2,0%) em 30 dias");
  });

  it("highlights only severe allergies and hides missing optional fields", async () => {
    const minimal = response();
    Object.assign(minimal.data.data.resident, {
      age: null, birth_date: null, room: null, wing: null, care_status: null, emergency_contact: null, diagnoses: [],
      allergies: [{ id: 1, name: "Látex", severity: "severe" }, { id: 2, name: "Dipirona", severity: "mild" }, { id: 3, name: "Pólen", severity: null }, { id: 4, name: "Iodo", severity: "unknown" }],
    });
    minimal.data.data.summary.weight.current!.is_estimated = false;
    minimal.data.data.summary.weight.change = null as never;
    mocks.get.mockImplementation((url: string) =>
      Promise.resolve(url === overviewUrl ? minimal : defaultResponse(url)),
    );
    const { wrapper } = await render("?resident_id=1");
    const identification = wrapper.get("[data-test='resident-identification']");
    expect(identification.text()).not.toContain("anos");
    expect(identification.text()).not.toContain("Quarto");
    expect(identification.find("[data-test='resident-care-status']").exists()).toBe(false);
    expect(identification.find("[data-test='resident-contact']").exists()).toBe(false);
    expect(identification.find("[data-test='resident-diagnoses']").exists()).toBe(false);
    expect(wrapper.get("[data-test='resident-allergy-1']").classes()).toContain("bg-error-container");
    expect(wrapper.get("[data-test='resident-allergy-2']").text()).toBe("Dipirona · Leve");
    expect(wrapper.get("[data-test='resident-allergy-2']").classes()).not.toContain("bg-error-container");
    expect(wrapper.get("[data-test='resident-allergy-3']").text()).toBe("Pólen");
    expect(wrapper.get("[data-test='resident-allergy-4']").text()).toBe("Iodo");
    expect(wrapper.find("[data-test='summary-weight-estimated']").exists()).toBe(false);
    expect(wrapper.find("[data-test='summary-weight-change']").exists()).toBe(false);
  });

  it("searches residents by name, shows them as cards and opens the chosen one through the URL", async () => {
    const { wrapper, router } = await render();
    expect(wrapper.find("select").exists()).toBe(false);
    const input = wrapper.get("[data-test='resident-picker'] input[role='combobox']");
    await input.setValue("Ma");
    await new Promise((done) => setTimeout(done, 300));
    await flushPromises();
    expect(mocks.residents).toHaveBeenCalledWith(1, { search: "Ma" });
    expect(wrapper.get("[data-test='resident-option-2']").text()).toContain("Maria");
    await wrapper.get("[data-test='resident-option-2']").element.closest("li")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    await flushPromises();
    expect(router.currentRoute.value.query.resident_id).toBe("2");
    expect(mocks.get).toHaveBeenCalledWith("/reports/resident-evolution/overview", { params: { resident_id: 2, from: undefined, to: undefined } });
    expect(mocks.get).toHaveBeenCalledWith("/reports/resident-evolution/charts", { params: { resident_id: 2, from: undefined, to: undefined } });
  });
  it("fills the search field with the resident opened from the URL", async () => {
    const { wrapper } = await render("?resident_id=1");
    expect((wrapper.get("[data-test='resident-picker'] input").element as HTMLInputElement).value).toBe("Ana");
    expect(mocks.residents).not.toHaveBeenCalled();
  });

  it("hides old data and discards a late response after changing residents", async () => {
    let resolve!: (value: ReturnType<typeof response>) => void;
    let firstOverview = true;
    mocks.get.mockImplementation((url: string) => {
      if (url !== overviewUrl) return Promise.resolve(defaultResponse(url));
      if (firstOverview) {
        firstOverview = false;
        return new Promise(done => { resolve = done; });
      }
      return Promise.resolve(response("Maria"));
    });
    const { wrapper, router } = await render("?resident_id=1");
    expect(wrapper.text()).toContain("Carregando relatório");
    await router.push("/?resident_id=2");
    await flushPromises();
    resolve(response());
    await flushPromises();
    expect(wrapper.get("[data-test='resident-identification']").text()).toContain("Maria");
  });
  it("retries after an error and shows empty indicators", async () => {
    const empty = response();
    empty.data.data.summary.blood_pressure = null as never;
    empty.data.data.summary.blood_glucose = null as never;
    empty.data.data.summary.oxygen_saturation = null as never;
    empty.data.data.summary.weight.current = null as never;
    let failed = true;
    mocks.get.mockImplementation((url: string) => {
      if (url !== overviewUrl) return Promise.resolve(defaultResponse(url));
      if (failed) {
        failed = false;
        return Promise.reject(new Error());
      }
      return Promise.resolve(empty);
    });
    const { wrapper } = await render("?resident_id=1");
    expect(wrapper.get("[role='alert']").text()).toContain("Não foi possível");
    expect(wrapper.get("[data-test='report-export']").attributes("disabled")).toBeDefined();
    const chartsBeforeRetry = wrapper.get("[data-test='resident-evolution-charts']").element;
    await wrapper.get("[role='alert'] button").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Sem aferições no período");
    expect(wrapper.text()).toContain("Nenhum peso registrado");
    expect(wrapper.get("[data-test='resident-evolution-charts']").element).toBe(chartsBeforeRetry);
    expect(mocks.get.mock.calls.filter(([url]) => isCharts(url))).toHaveLength(1);
    expect(mocks.get.mock.calls.filter(([url]) => url === overviewUrl).at(-1)?.[1]).toEqual({
      params: { resident_id: 1, from: "2026-11-01", to: "2026-11-03" },
    });
  });

  it("draws the four charts from /charts, each with its own accessible table", async () => {
    const { wrapper } = await render("?resident_id=1");
    const grid = wrapper.get("[data-test='resident-evolution-charts']");
    // A bare <template> renders as a native, invisible element in the browser.
    expect(grid.element.closest("template")).toBeNull();
    expect(grid.findAll("article")).toHaveLength(4);
    for (const svg of grid.findAll("svg")) {
      expect(svg.attributes("role")).toBe("img");
      expect(svg.attributes("aria-label")).toBeTruthy();
    }
    // Dia sem lançamento vira marcador, nunca barra de altura zero.
    expect(grid.findAll("[data-test='chart-hydration-no-log']")).toHaveLength(1);
    expect(grid.findAll("[data-test='chart-meals-no-log']")).toHaveLength(1);
    expect(grid.findAll("[data-test='chart-data-table']")).toHaveLength(4);
    const hydrationTable = grid
      .get("[data-test='chart-hydration']")
      .get("[data-test='chart-data-table']")
      .text();
    expect(hydrationTable).toContain("Sem registro");
    expect(hydrationTable).toContain("1.600");
    expect(grid.get("[data-test='chart-hydration-footer']").text()).toBe("Meta atingida em 2 de 3 dias");
    expect(grid.get("[data-test='chart-meals-footer']").text()).toBe("4 recusas no período · almoço e jantar");
  });

  it("keeps each half when only one of the two requests fails", async () => {
    let failCharts = true;
    mocks.get.mockImplementation((url: string) => {
      if (isCharts(url)) {
        if (failCharts) {
          failCharts = false;
          return Promise.reject(new Error());
        }
        return Promise.resolve(chartsResponse());
      }
      return Promise.resolve(defaultResponse(url));
    });
    const { wrapper } = await render("?resident_id=1");
    expect(wrapper.get("[data-test='resident-identification']").text()).toContain("Ana");
    expect(wrapper.find("[data-test='resident-evolution-charts']").exists()).toBe(false);
    expect(wrapper.get("[data-test='charts-error']").text()).toContain("Não foi possível");

    await wrapper.get("[data-test='charts-error'] button").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='resident-evolution-charts']").exists()).toBe(true);
    // Só o `/charts` foi refeito: o resumo já tinha dado certo.
    expect(mocks.get.mock.calls.filter(([url]) => url === overviewUrl || url === chartsUrl)).toHaveLength(3);
  });
});

describe("resident evolution medication and history", () => {
  it("shows counts, local cancellation dates and reasons, and as-needed uses", async () => {
    const { wrapper } = await render("?resident_id=1");
    const section = wrapper.get("[data-test='resident-evolution-medication']");
    expect(section.get("[data-test='medication-administered'] strong").text()).toBe("186");
    expect(section.get("[data-test='medication-cancelled'] strong").text()).toBe("2");
    expect(section.get("[data-test='medication-not_administered'] strong").text()).toBe("4");
    expect(section.text()).toContain("horário vencido sem registro");
    expect(section.get("[data-test='medication-cancellations']").findAll("li").map((item) => item.text())).toEqual([
      "20/11 · Losartana 50 mg · Residente recusou",
      "18/11 · Captopril 25 mg · Motivo não informado",
    ]);
    expect(section.get("[data-test='medication-as-needed']").text()).toContain("5 vezes");
    expect(section.get("[data-test='medication-as-needed']").text()).toContain("1 vez");
    expect(mocks.get).toHaveBeenCalledWith(medicationUrl, {
      params: { resident_id: 1, from: "2026-11-01", to: "2026-11-30" },
    });
  });

  it("shows zero counts and no as-needed uses when medication data is empty", async () => {
    mocks.get.mockImplementation((url) => Promise.resolve(url === medicationUrl ? medicationResponse(false) : defaultResponse(url)));
    const { wrapper } = await render("?resident_id=1");
    const section = wrapper.get("[data-test='resident-evolution-medication']");
    expect(section.findAll("strong").map((item) => item.text())).toEqual(["0", "0", "0"]);
    expect(section.find("[data-test='medication-cancellations']").exists()).toBe(false);
    expect(section.text()).toContain("Nenhum uso no período");
  });

  it("paginates on the server, resets the page by shift and uses the period filter", async () => {
    const { wrapper } = await render("?resident_id=1");
    const history = wrapper.get("[data-test='resident-evolution-history']");
    const lastHistory = () => mocks.get.mock.calls.filter(([url]) => url === historyUrl).at(-1)?.[1].params;
    expect(lastHistory()).toEqual({ resident_id: 1, from: "2026-11-01", to: "2026-11-30", page: 1, shift: undefined });
    await history.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    expect(lastHistory().page).toBe(2);
    expect(history.get("[data-test='pagination-info']").text()).toBe("Mostrando 26 a 29 de 29 registros");
    const otherRequestsBeforeShift = mocks.get.mock.calls.filter(([url]) => url !== historyUrl);
    const night = history.get("[data-test='history-shift-night']");
    await night.trigger("click");
    await flushPromises();
    expect(night.attributes("aria-pressed")).toBe("true");
    expect(history.get("[data-test='history-shift-all']").attributes("aria-pressed")).toBe("false");
    expect(lastHistory()).toMatchObject({ shift: "night", page: 1 });
    expect(mocks.get.mock.calls.filter(([url]) => url !== historyUrl)).toEqual(otherRequestsBeforeShift);

    const selected = { from: "2026-11-02", to: "2026-11-09" };
    mocks.get.mockImplementation((url, config) => {
      const result = defaultResponse(url, config);
      Object.assign(result.data.data.period, selected);
      return Promise.resolve(result);
    });
    await wrapper.get("[data-test='period-from']").setValue(selected.from);
    await wrapper.get("[data-test='period-to']").setValue(selected.to);
    await wrapper.get("[data-test='period-apply']").trigger("click");
    await flushPromises();
    expect(lastHistory()).toEqual({ resident_id: 1, ...selected, shift: "night", page: 1 });
    expect(mocks.get).toHaveBeenLastCalledWith(historyUrl, { params: lastHistory() });
    expect(mocks.get).toHaveBeenCalledWith(medicationUrl, { params: { resident_id: 1, ...selected } });
  });

  it("expands structured, legacy and removed records without a resident column", async () => {
    const { wrapper } = await render("?resident_id=1");
    const history = wrapper.get("[data-test='resident-evolution-history']");
    const [structured, legacy, removed] = history.findAll("[data-test='report-card']");
    const toggle = (card: typeof structured) => card.get("button");
    expect(history.text()).not.toContain("Ana");
    expect(structured.get(`#${structured.attributes("aria-labelledby")}`).text()).toContain("20/11/2026");
    expect(structured.get("[data-test='vitals-summary']").text()).toBe("PA 120/80 mmHg · FC 72 bpm · SpO2 98 %");
    expect(toggle(structured).attributes("aria-expanded")).toBe("false");
    expect(toggle(structured).attributes("aria-controls")).toBeUndefined();
    await toggle(structured).trigger("click");
    expect(toggle(structured).attributes("aria-expanded")).toBe("true");
    const detail = structured.get(`#${toggle(structured).attributes("aria-controls")}`);
    expect(detail.text()).toContain("Revisou os cuidados.");
    expect(detail.text()).toContain("120/80");
    expect(detail.findAll(".bg-error-container").map((chip) => chip.text())).toEqual([expect.stringContaining("Comprometido")]);
    expect(detail.findAll(".bg-tertiary-fixed").map((chip) => chip.text())).toEqual([expect.stringContaining("Sonolento / Calmo")]);
    expect(structured.find("[data-test='vitals-summary']").exists()).toBe(false);

    expect(legacy.get("[data-test='vitals-summary']").text()).toBe("FC 71 bpm");
    await toggle(legacy).trigger("click");
    expect(toggle(structured).attributes("aria-expanded")).toBe("false");
    expect(legacy.text()).toContain("Evolução antiga.");
    expect(legacy.text()).toContain("71 bpm");
    expect(removed.find("[data-test='vitals-summary']").exists()).toBe(false);
    await toggle(removed).trigger("click");
    expect(removed.get("[data-test='vitals-history']").text()).toContain("Registro original em texto");
    expect(removed.get("[data-test='vitals-history']").text()).toContain("Dor: 3/10");
    expect(removed.text()).toContain("Retificou o registro.");
    expect(removed.text()).not.toContain("Sinais vitais registrados");
  });

  it("discards pending medication and history responses when changing residents", async () => {
    let resolveMedication!: (result: ReturnType<typeof medicationResponse>) => void;
    let resolveHistory!: (result: ReturnType<typeof historyResponse>) => void;
    mocks.get.mockImplementation((url, config) => {
      if (url === medicationUrl) {
        if (config.params.resident_id === 1) return new Promise((resolve) => { resolveMedication = resolve; });
        return Promise.resolve(medicationResponse(false));
      }
      if (url === historyUrl) {
        if (config.params.resident_id === 1) return new Promise((resolve) => { resolveHistory = resolve; });
        const empty = historyResponse();
        empty.data.data.rows = [];
        empty.data.data.pagination.total = 0;
        return Promise.resolve(empty);
      }
      return Promise.resolve(defaultResponse(url, config));
    });
    const { wrapper, router } = await render("?resident_id=1");
    await router.push("/?resident_id=2");
    await flushPromises();
    resolveMedication(medicationResponse());
    resolveHistory(historyResponse());
    await flushPromises();
    expect(wrapper.get("[data-test='resident-evolution-medication']").text()).toContain("Nenhum uso no período");
    expect(wrapper.find("[data-test='report-card']").exists()).toBe(false);
  });
});
