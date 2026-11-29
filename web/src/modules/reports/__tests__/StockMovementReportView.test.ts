import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createMemoryHistory, createRouter } from "vue-router";
import StockMovementReportView from "../views/StockMovementReportView.vue";
import type { StockMovementReport, StockMovementRow } from "../api";

const mocks = vi.hoisted(() => ({ get: vi.fn(), download: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get: mocks.get } }));
vi.mock("../api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api")>(),
  downloadReportCsv: mocks.download,
}));

function movement(overrides: Partial<StockMovementRow> = {}): StockMovementRow {
  return {
    id: 1,
    created_at: "2026-12-05T12:00:00Z",
    type: "entry",
    medication: { id: 7, name: "Dipirona", dosage: "500 mg" },
    quantity_before: "138.00",
    quantity_change: "50.00",
    quantity_after: "188.00",
    requested_quantity: null,
    stock_unit: "tablet",
    previous_stock_unit: null,
    lot_number: "LT-456",
    expiration_date: "2027-06-30",
    storage_location: { id: 3, name: "Armário Geral" },
    medication_schedule_id: null,
    resident_name: null,
    user: { id: 4, name: "Ana" },
    ...overrides,
  };
}

function report(overrides: Partial<StockMovementReport> = {}): StockMovementReport {
  return {
    period: { from: "2026-12-01", to: "2026-12-15", timezone: "America/Sao_Paulo" },
    history_started_at: "2026-11-30T23:10:00-03:00",
    summary: { entries: [], deductions: [] },
    rows: [movement()],
    pagination: { current_page: 1, last_page: 1, per_page: 25, total: 1 },
    ...overrides,
  };
}

let reportResponse: (url: string) => StockMovementReport;
let optionsResponse: (url: string) => Array<{ id: number; name: string; dosage: string | null }>;

const reportCalls = () =>
  mocks.get.mock.calls.map(([url]) => String(url)).filter((url) => !url.includes("/medications"));
const optionCalls = () =>
  mocks.get.mock.calls.map(([url]) => String(url)).filter((url) => url.includes("/stock-movements/medications"));
const queryOf = (url: string) => new URLSearchParams(url.split("?")[1] ?? "");

async function render(path = "/reports/stock-movements") {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: "/reports", name: "reports", component: { template: "<div />" } },
      { path: "/reports/stock-movements", name: "reports-stock-movements", component: StockMovementReportView },
    ],
  });
  await router.push(path);
  await router.isReady();
  const wrapper = mount(StockMovementReportView, { global: { plugins: [router] } });
  await flushPromises();
  return { wrapper, router };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date(2026, 11, 15, 12, 0, 0));
  reportResponse = () => report();
  optionsResponse = () => [];
  mocks.download.mockReset().mockResolvedValue(undefined);
  mocks.get.mockReset().mockImplementation((url: string) =>
    Promise.resolve({ data: { data: url.includes("/stock-movements/medications") ? optionsResponse(url) : reportResponse(url) } }),
  );
});

afterEach(() => {
  vi.useRealTimers();
});

describe("stock movement report", () => {
  it("loads the current month and keeps the filters in the URL", async () => {
    const { wrapper, router } = await render();

    // The first request only learns the report time zone (API default period).
    expect(queryOf(reportCalls()[0]).has("from")).toBe(false);
    const first = queryOf(reportCalls()[1]);
    expect(first.get("from")).toBe("2026-12-01");
    expect(first.get("to")).toBe("2026-12-15");
    expect(first.has("page")).toBe(false);
    expect(router.currentRoute.value.query).toMatchObject({ from: "2026-12-01", to: "2026-12-15" });

    await wrapper.get("[data-test='type-filter-entry']").trigger("change");
    await flushPromises();
    await wrapper.get("[data-test='type-filter-dose_deduction']").trigger("change");
    await flushPromises();

    expect(router.currentRoute.value.query["type[]"]).toEqual(["entry", "dose_deduction"]);
    expect(queryOf(reportCalls().at(-1)!).getAll("type[]")).toEqual(["entry", "dose_deduction"]);
  });

  it("goes back to page 1 when a filter changes and asks the API for the chosen page", async () => {
    reportResponse = () => report({ pagination: { current_page: 1, last_page: 3, per_page: 25, total: 60 } });
    const { wrapper, router } = await render();

    await wrapper.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query.page).toBe("2");
    expect(queryOf(reportCalls().at(-1)!).get("page")).toBe("2");

    await wrapper.get("[data-test='type-filter-entry']").trigger("change");
    await flushPromises();
    expect(router.currentRoute.value.query.page).toBeUndefined();
    expect(queryOf(reportCalls().at(-1)!).has("page")).toBe(false);
  });

  it("shows the history start and the empty state only from the filter results", async () => {
    reportResponse = () => report({ rows: [], pagination: { current_page: 1, last_page: 1, per_page: 25, total: 0 } });
    const { wrapper } = await render();

    expect(wrapper.get("[data-test='history-start']").text()).toContain("Histórico registrado a partir de 30/11/2026");
    expect(wrapper.get("[data-test='history-start']").text()).toContain("Movimentações anteriores a essa data não foram registradas.");
    expect(wrapper.find("[data-test='movement-empty']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Nenhuma movimentação no período e nos filtros escolhidos.");
  });

  it("shows the rows of a facility without an opening balance, and the no-history line", async () => {
    reportResponse = () => report({ history_started_at: "2026-12-02T10:00:00-03:00" });
    const first = await render();
    expect(first.wrapper.find("[data-test='movement-empty']").exists()).toBe(false);
    expect(first.wrapper.get("[data-test='movement-medication-1']").text()).toBe("Dipirona 500 mg");
    expect(first.wrapper.get("[data-test='history-start']").text()).toContain("02/12/2026");

    reportResponse = () => report({ history_started_at: null, rows: [], pagination: { current_page: 1, last_page: 1, per_page: 25, total: 0 } });
    const second = await render();
    expect(second.wrapper.get("[data-test='history-start']").text()).toContain(
      "Ainda não há movimentações de estoque registradas nesta instituição.",
    );
  });

  it("resolves a medication from the URL by id, even outside the search options", async () => {
    optionsResponse = (url) => (url.includes("ids") ? [{ id: 99, name: "Insulina NPH", dosage: "100 UI/ml" }] : []);
    const { wrapper } = await render("/reports/stock-movements?medication_id=99");

    expect(queryOf(optionCalls()[0]).getAll("ids[]")).toEqual(["99"]);
    expect((wrapper.get("[data-test='medication-picker'] input").element as HTMLInputElement).value).toBe("Insulina NPH 100 UI/ml");
    expect(queryOf(reportCalls().at(-1)!).get("medication_id")).toBe("99");
    expect(optionCalls()).toHaveLength(1);
  });

  it("drops an unresolved medication from the URL and loads without it", async () => {
    const { router } = await render("/reports/stock-movements?medication_id=55&from=2026-12-01&to=2026-12-10");

    expect(router.currentRoute.value.query.medication_id).toBeUndefined();
    expect(router.currentRoute.value.query.from).toBe("2026-12-01");
    expect(reportCalls()).toHaveLength(1);
    expect(queryOf(reportCalls()[0]).has("medication_id")).toBe(false);
  });

  it("searches medications in the history and filters by one that left the catalog", async () => {
    optionsResponse = () => [{ id: 12, name: "Captopril antigo", dosage: null }];
    const { wrapper, router } = await render();

    await wrapper.get("[data-test='medication-picker'] input[role='combobox']").setValue("Cap");
    await new Promise((done) => setTimeout(done, 300));
    await flushPromises();

    expect(queryOf(optionCalls()[0]).get("search")).toBe("Cap");
    const option = wrapper.get("[data-test='medication-option-12']");
    expect(option.text()).toBe("Captopril antigo");
    option.element.closest("li")!.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, cancelable: true }));
    await flushPromises();

    expect(router.currentRoute.value.query.medication_id).toBe("12");
    expect(queryOf(reportCalls().at(-1)!).get("medication_id")).toBe("12");
    expect(optionCalls()).toHaveLength(1);
  });

  it("formats signed quantities and identifies opening balances, unit changes and uncovered doses", async () => {
    reportResponse = () => report({
      rows: [
        movement({ id: 1, type: "opening_balance", quantity_before: "0.00", quantity_change: "40.00", quantity_after: "40.00", lot_number: null, expiration_date: null, storage_location: null, user: null }),
        movement({ id: 2, type: "unit_change", quantity_before: "40.00", quantity_change: "0.00", quantity_after: "40.00", stock_unit: "ml", previous_stock_unit: "tablet", lot_number: null, expiration_date: null, storage_location: null }),
        movement({ id: 3, type: "dose_deduction", quantity_before: "2.00", quantity_change: "-2.00", quantity_after: "0.00", requested_quantity: "3.00", lot_number: null, expiration_date: null, storage_location: null, medication_schedule_id: 8, resident_name: "Maria" }),
        movement({ id: 4, quantity_change: "1234.50" }),
      ],
      pagination: { current_page: 1, last_page: 1, per_page: 25, total: 4 },
    });
    const { wrapper } = await render();

    expect(wrapper.get("[data-test='movement-type-1']").text()).toBe("Saldo inicial");
    expect(wrapper.get("[data-test='movement-user-1']").text()).toBe("Sistema");
    expect(wrapper.get("[data-test='movement-details-2']").text()).toContain("Unidade: Comprimidos → Mililitros");
    expect(wrapper.get("[data-test='movement-change-3']").text()).toBe("-2 Comprimidos");
    expect(wrapper.get("[data-test='movement-details-3']").text()).toContain("Maria");
    expect(wrapper.get("[data-test='movement-details-3']").text()).toContain("Dose de 3 Comprimidos, descontado 2");
    expect(wrapper.get("[data-test='movement-change-4']").text()).toBe("+1.234,5 Comprimidos");
    expect(wrapper.get("[data-test='movement-details-4']").text()).toContain("Lote LT-456");
    expect(wrapper.get("[data-test='movement-details-4']").text()).toContain("validade 30/06/2027");
    expect(wrapper.get("[data-test='movement-details-4']").text()).toContain("Armário Geral");
  });

  it("shows the names recorded in the movement, not the current catalog", async () => {
    reportResponse = () => report({
      rows: [movement({
        medication: { id: 7, name: "Dipirona (nome antigo)", dosage: "500 mg" },
        storage_location: { id: 3, name: "Armário antigo" },
        user: { id: 4, name: "Ana Souza (antes)" },
      })],
    });
    const { wrapper } = await render();

    expect(wrapper.get("[data-test='movement-medication-1']").text()).toBe("Dipirona (nome antigo) 500 mg");
    expect(wrapper.get("[data-test='movement-details-1']").text()).toContain("Armário antigo");
    expect(wrapper.get("[data-test='movement-user-1']").text()).toBe("Ana Souza (antes)");
  });

  it("summarizes the whole filter by medication and unit", async () => {
    reportResponse = () => report({
      summary: {
        entries: [
          { medication_id: 7, medication_name: "Dipirona", medication_dosage: "500 mg", stock_unit: "tablet", total_quantity: "150.00", movements: 2 },
          { medication_id: 7, medication_name: "Dipirona", medication_dosage: "500 mg", stock_unit: "ml", total_quantity: "20.00", movements: 1 },
        ],
        deductions: [
          { medication_id: 7, medication_name: "Dipirona", medication_dosage: "500 mg", stock_unit: "tablet", deducted_quantity: "38.00", uncovered_quantity: "1.00", movements: 19 },
        ],
      },
    });
    const { wrapper } = await render();

    expect(wrapper.get("[data-test='entry-total-7-tablet']").text()).toContain("150 Comprimidos");
    expect(wrapper.get("[data-test='entry-total-7-tablet']").text()).toContain("2 movimentações");
    expect(wrapper.get("[data-test='entry-total-7-ml']").text()).toContain("20 Mililitros");
    expect(wrapper.get("[data-test='deduction-total-7-tablet']").text()).toContain("38 Comprimidos");
    expect(wrapper.get("[data-test='deduction-total-7-tablet']").text()).toContain("Não coberto: 1 Comprimidos");
    expect(wrapper.get("[data-test='movement-summary']").text()).toContain("não só esta página");
  });

  it("exports with the same filters, without the page", async () => {
    reportResponse = () => report({ pagination: { current_page: 2, last_page: 3, per_page: 25, total: 60 } });
    const { wrapper } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10&type[]=entry&page=2");

    await wrapper.get("[data-test='report-export']").trigger("click");
    await flushPromises();

    expect(mocks.download).toHaveBeenCalledWith("stock-movements", {
      from: "2026-12-01",
      to: "2026-12-10",
      medication_id: undefined,
      type: ["entry"],
    });
  });

  it("translates 403 and 422 errors", async () => {
    mocks.get.mockRejectedValueOnce({ response: { status: 403, data: { message: "This action is unauthorized." } } });
    const forbidden = await render();
    expect(forbidden.wrapper.get("[data-test='report-error']").text()).toContain("Você não tem permissão para realizar esta ação.");

    mocks.get.mockRejectedValueOnce({
      response: { status: 422, data: { message: "The date range cannot exceed 366 days.", errors: { to: ["The date range cannot exceed 366 days."] } } },
    });
    const invalid = await render("/reports/stock-movements?from=2025-01-01&to=2026-12-10");
    const text = invalid.wrapper.get("[data-test='report-error']").text();
    expect(text).toContain("O período do relatório pode ter no máximo 366 dias.");
    expect(text).not.toContain("cannot exceed");
  });

  it("computes the default month in the report time zone, not the browser's", async () => {
    // 02:30 UTC on December 1st is still November 30th in São Paulo.
    vi.setSystemTime(new Date("2026-12-01T02:30:00Z"));
    const { router } = await render();

    expect(router.currentRoute.value.query).toMatchObject({ from: "2026-11-01", to: "2026-11-30" });
    expect(queryOf(reportCalls().at(-1)!).get("from")).toBe("2026-11-01");
  });

  it("replaces an invalid calendar date from the URL and keeps a valid one", async () => {
    const { wrapper, router } = await render("/reports/stock-movements?from=2026-99-99&to=2026-12-10");

    expect(router.currentRoute.value.query).toMatchObject({ from: "2026-12-01", to: "2026-12-10" });
    expect((wrapper.get("[data-test='period-from']").element as HTMLInputElement).value).toBe("2026-12-01");
    expect(reportCalls().every((url) => !url.includes("2026-99-99"))).toBe(true);
    expect(wrapper.find("[data-test='report-error']").exists()).toBe(false);

    const leap = await render("/reports/stock-movements?from=2026-02-30&to=2026-03-10");
    expect(leap.router.currentRoute.value.query.from).toBe("2026-12-01");
  });

  it("moves a page past the end to the last page", async () => {
    reportResponse = (url) => {
      const page = Number(queryOf(url).get("page") ?? 1);
      return report({ rows: page > 3 ? [] : [movement()], pagination: { current_page: page, last_page: 3, per_page: 25, total: 60 } });
    };
    const { wrapper, router } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10&page=99");

    expect(router.currentRoute.value.query.page).toBe("3");
    expect(queryOf(reportCalls().at(-1)!).get("page")).toBe("3");
    expect(wrapper.find("[data-test='movement-empty']").exists()).toBe(false);
    expect(wrapper.get("[data-test='pagination-page']").text()).toContain("3");
  });

  it("hides the previous summary while other filters load, but keeps it while paging", async () => {
    reportResponse = () => report({
      summary: { entries: [{ medication_id: 7, medication_name: "Dipirona", medication_dosage: null, stock_unit: "tablet", total_quantity: "10.00", movements: 1 }], deductions: [] },
      pagination: { current_page: 1, last_page: 2, per_page: 25, total: 30 },
    });
    const { wrapper } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10");
    let resolve!: (value: unknown) => void;
    const pending = () => new Promise((done) => { resolve = done; });

    mocks.get.mockImplementationOnce(pending);
    await wrapper.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);
    resolve({ data: { data: reportResponse("") } });
    await flushPromises();

    mocks.get.mockImplementationOnce(pending);
    await wrapper.get("[data-test='type-filter-entry']").trigger("change");
    await flushPromises();
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(false);
    expect(wrapper.find("[data-test='report-loading']").exists()).toBe(true);
    resolve({ data: { data: reportResponse("") } });
    await flushPromises();
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);
  });

  it("hides the report and the export while edited dates are not applied", async () => {
    const { wrapper, router } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10");
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);

    await wrapper.get("[data-test='period-from']").setValue("2026-11-01");
    expect(wrapper.find("[data-test='pending-dates']").exists()).toBe(true);
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(false);
    expect(wrapper.find("[data-test='movement-list']").exists()).toBe(false);
    expect(wrapper.get("[data-test='report-export']").attributes("disabled")).toBeDefined();

    // Another filter keeps waiting for "Aplicar": nothing from the old period shows up.
    await wrapper.get("[data-test='type-filter-entry']").trigger("change");
    await flushPromises();
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(false);

    await wrapper.get("[data-test='period-apply']").trigger("click");
    await flushPromises();
    expect(router.currentRoute.value.query).toMatchObject({ from: "2026-11-01", to: "2026-12-10", "type[]": ["entry"] });
    expect(queryOf(reportCalls().at(-1)!).get("from")).toBe("2026-11-01");
    expect(wrapper.find("[data-test='pending-dates']").exists()).toBe(false);
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);
    expect(wrapper.get("[data-test='report-export']").attributes("disabled")).toBeUndefined();
  });

  it("shows the report again when the edited dates go back to the applied ones", async () => {
    const { wrapper } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10");
    const calls = reportCalls().length;

    await wrapper.get("[data-test='period-from']").setValue("2023-01-01");
    expect(wrapper.find("[data-test='pending-dates']").exists()).toBe(true);
    expect(wrapper.find("[data-test='period-error']").exists()).toBe(true);

    await wrapper.get("[data-test='period-from']").setValue("2026-12-01");
    expect(wrapper.find("[data-test='pending-dates']").exists()).toBe(false);
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);
    expect(reportCalls()).toHaveLength(calls);
  });

  it("refreshes the applied filters, keeping the page and the summary on screen", async () => {
    reportResponse = (url) => report({ pagination: { current_page: Number(queryOf(url).get("page") ?? 1), last_page: 3, per_page: 25, total: 60 } });
    const { wrapper, router } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10&type[]=entry&page=2");
    const before = reportCalls().length;
    let resolve!: (value: unknown) => void;
    mocks.get.mockImplementationOnce(() => new Promise((done) => { resolve = done; }));

    await wrapper.get("[data-test='report-refresh']").trigger("click");
    await flushPromises();
    expect(reportCalls()).toHaveLength(before + 1);
    const query = queryOf(reportCalls().at(-1)!);
    expect([query.get("from"), query.get("to"), query.get("page"), query.getAll("type[]")]).toEqual(["2026-12-01", "2026-12-10", "2", ["entry"]]);
    expect(wrapper.find("[data-test='movement-summary']").exists()).toBe(true);
    expect(wrapper.get("[data-test='report-refresh']").attributes("disabled")).toBeDefined();

    resolve({ data: { data: reportResponse("?page=2") } });
    await flushPromises();
    expect(router.currentRoute.value.query.page).toBe("2");
    expect(wrapper.get("[data-test='report-refresh']").attributes("disabled")).toBeUndefined();
  });

  it("does not refresh while edited dates are pending", async () => {
    const { wrapper } = await render("/reports/stock-movements?from=2026-12-01&to=2026-12-10");
    await wrapper.get("[data-test='period-from']").setValue("2026-11-01");

    expect(wrapper.get("[data-test='report-refresh']").attributes("disabled")).toBeDefined();
    expect(wrapper.get("[data-test='period-apply']").attributes("disabled")).toBeUndefined();
  });

  it("shows the controlled substances notice", async () => {
    const { wrapper } = await render();
    expect(wrapper.get("[data-test='controlled-notice']").text()).toContain("Portaria SVS/MS nº 344/1998");
  });
});
