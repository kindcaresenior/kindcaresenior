import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import ResidentEvolutionReportView from "../views/ResidentEvolutionReportView.vue";

const mocks = vi.hoisted(() => ({ get: vi.fn(), residents: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get: mocks.get } }));
vi.mock("@/modules/residentes/api", () => ({ listResidents: mocks.residents }));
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

const isCharts = (url: string) => url === "/reports/resident-evolution/charts";

async function render(query = "") {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: "/", component: ResidentEvolutionReportView }] });
  await router.push(`/${query}`);
  await router.isReady();
  const wrapper = mount(ResidentEvolutionReportView, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}
beforeEach(() => {
  mocks.get.mockReset().mockImplementation((url: string) =>
    Promise.resolve(isCharts(url) ? chartsResponse() : response()),
  );
  mocks.residents.mockReset().mockResolvedValue({ data: [{ id: 1, name: "Ana" }, { id: 2, name: "Maria" }], last_page: 1 });
});
describe("resident evolution", () => {
  it("shows the empty selection without requesting the report", async () => {
    const { wrapper } = await render();
    expect(wrapper.text()).toContain("Escolha um residente");
    expect(mocks.get).not.toHaveBeenCalled();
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
      Promise.resolve(isCharts(url) ? chartsResponse() : minimal),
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

  it("opens the chosen resident through the URL", async () => {
    const { wrapper, router } = await render();
    await wrapper.get("[data-test='resident-select']").setValue("2");
    await flushPromises();
    expect(router.currentRoute.value.query.resident_id).toBe("2");
    expect(mocks.get).toHaveBeenCalledWith("/reports/resident-evolution/overview", { params: { resident_id: 2, from: undefined, to: undefined } });
    expect(mocks.get).toHaveBeenCalledWith("/reports/resident-evolution/charts", { params: { resident_id: 2, from: undefined, to: undefined } });
  });
  it("hides old data and discards a late response after changing residents", async () => {
    let resolve!: (value: ReturnType<typeof response>) => void;
    let firstOverview = true;
    mocks.get.mockImplementation((url: string) => {
      if (isCharts(url)) return Promise.resolve(chartsResponse());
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
      if (isCharts(url)) return Promise.resolve(chartsResponse());
      if (failed) {
        failed = false;
        return Promise.reject(new Error());
      }
      return Promise.resolve(empty);
    });
    const { wrapper } = await render("?resident_id=1");
    expect(wrapper.get("[role='alert']").text()).toContain("Não foi possível");
    const chartsBeforeRetry = wrapper.get("[data-test='resident-evolution-charts']").element;
    await wrapper.get("[role='alert'] button").trigger("click");
    await flushPromises();
    expect(wrapper.text()).toContain("Sem aferições no período");
    expect(wrapper.text()).toContain("Nenhum peso registrado");
    expect(wrapper.get("[data-test='resident-evolution-charts']").element).toBe(chartsBeforeRetry);
    expect(mocks.get.mock.calls.filter(([url]) => isCharts(url))).toHaveLength(1);
    expect(mocks.get.mock.calls.at(-1)?.[1]).toEqual({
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
      return Promise.resolve(response());
    });
    const { wrapper } = await render("?resident_id=1");
    expect(wrapper.get("[data-test='resident-identification']").text()).toContain("Ana");
    expect(wrapper.find("[data-test='resident-evolution-charts']").exists()).toBe(false);
    expect(wrapper.get("[data-test='charts-error']").text()).toContain("Não foi possível");

    await wrapper.get("[data-test='charts-error'] button").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='resident-evolution-charts']").exists()).toBe(true);
    // Só o `/charts` foi refeito: o resumo já tinha dado certo.
    expect(mocks.get).toHaveBeenCalledTimes(3);
  });
});
