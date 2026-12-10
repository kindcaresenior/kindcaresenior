import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouterLinkStub, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import { createMemoryHistory, createRouter, type Router } from "vue-router";
import NursingEvolutionReportView from "../views/NursingEvolutionReportView.vue";

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  report: vi.fn(),
  facilities: vi.fn(),
  residents: vi.fn(),
  download: vi.fn(),
}));
vi.mock("@/shared/http", () => ({ default: { get: mocks.get } }));
vi.mock("../api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api")>(),
  downloadReportCsv: mocks.download,
}));
const own = { id: 1, name: "Casa Sol", closed: false, closed_at: null, is_own: true };
const closed = { id: 7, name: "Casa Lua", closed: true, closed_at: "2026-11-01T12:00:00-03:00", is_own: false };
const report = (page = 1, facility: { id: number; name: string; closed: boolean } = own) => ({
  data: {
    data: {
      facility: { id: facility.id, name: facility.name, closed: facility.closed },
      period: { from: "2026-10-26", to: "2026-11-24", timezone: "America/Sao_Paulo" },
      summary: { total_notes: 123, residents_with_notes: 2 },
      pagination: { current_page: page, last_page: 5, per_page: 25, total: 123 },
      rows: [
        {
          id: page,
          resident: { id: 1, name: "Ana" },
          author: null,
          recorded_at: "2026-11-25T01:00:00Z",
          shift: "morning",
          note: "[CONSCIENCIA]lucid[/CONSCIENCIA]\nTexto",
          vital_signs_status: "none",
        },
      ],
    },
  },
});
const residentOptions = (items: Array<{ id: number; name: string }>) => ({ data: { data: items } });
let router: Router;
const mountView = async (query: Record<string, string> = {}) => {
  router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/reports/nursing-evolutions", name: "reports-nursing-evolutions", component: { template: "<div />" } }],
  });
  await router.push({ path: "/reports/nursing-evolutions", query });
  await router.isReady();
  return mount(NursingEvolutionReportView, {
    global: { plugins: [createPinia(), router], stubs: { RouterLink: RouterLinkStub } },
  });
};
// The resident search waits 250 ms after the last key.
const searchSettles = async () => {
  await new Promise((done) => setTimeout(done, 300));
  await flushPromises();
};
const expandButton = (w: Awaited<ReturnType<typeof mountView>>) =>
  w.findAll("button").find((button) => button.attributes("aria-label") === "Ver evolução")!;
beforeEach(() => {
  mocks.get.mockReset().mockImplementation((url: string, config?: unknown) => {
    if (url === "/reports/nursing-evolutions/facilities") return mocks.facilities(url, config);
    if (url === "/reports/nursing-evolutions/residents") return mocks.residents(url, config);
    return mocks.report(url, config);
  });
  mocks.report.mockReset().mockResolvedValue(report());
  mocks.facilities.mockReset().mockResolvedValue({ data: { data: [own] } });
  mocks.residents.mockReset().mockResolvedValue(residentOptions([{ id: 1, name: "Ana" }]));
  mocks.download.mockReset().mockResolvedValue(undefined);
});
describe("nursing evolution report", () => {
  it("uses the API period, formats its timezone, expands a note and paginates on the server", async () => {
    const w = await mountView();
    await flushPromises();
    expect(mocks.report.mock.calls[0][1].params).toEqual({ facility_id: 1 });
    expect((w.get("[data-test='period-to']").element as HTMLInputElement).value).toBe("2026-11-24");
    expect(w.text()).toContain("22:00");
    expect(w.get("[data-test='pagination-page']").text()).toContain("5");
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("Texto");
    expect(w.text()).toContain("Lúcido");
    mocks.report.mockResolvedValueOnce(report(2));
    await w.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    expect(mocks.report.mock.calls.at(-1)![1].params).toMatchObject({
      page: 2,
      from: "2026-10-26",
      to: "2026-11-24",
    });
    await w.get("[data-test='report-export']").trigger("click");
    await flushPromises();
    expect(mocks.download).toHaveBeenCalledWith("nursing-evolutions", {
      facility_id: 1,
      from: "2026-10-26",
      to: "2026-11-24",
    });
  });
  it("discards a stale result when filters change", async () => {
    const w = await mountView();
    await flushPromises();
    let resolve!: (value: ReturnType<typeof report>) => void;
    mocks.report
      .mockReturnValueOnce(
        new Promise((done) => {
          resolve = done;
        })
      )
      .mockResolvedValueOnce(report(2));
    await w.get("[data-test='shift-filter']").setValue("morning");
    await w.get("[data-test='shift-filter']").setValue("night");
    await flushPromises();
    resolve(report());
    await flushPromises();
    expect(mocks.report.mock.calls.at(-1)![1].params.shift).toBe("night");
    expect(w.get("[data-test='pagination-page']").text()).toContain("2");
  });
  it("searches residents of the selected facility and keeps the selection when filtering", async () => {
    mocks.residents
      .mockResolvedValueOnce(residentOptions([{ id: 1, name: "Ana" }, { id: 2, name: "Maria" }]))
      .mockResolvedValueOnce(residentOptions([{ id: 3, name: "Marta" }]));
    const w = await mountView();
    await flushPromises();
    expect(mocks.residents.mock.calls[0][1].params).toEqual({ facility_id: 1 });
    await w.get("[data-test='resident-filter']").setValue("2");
    await flushPromises();
    expect(mocks.report.mock.calls.at(-1)![1].params).toMatchObject({ facility_id: 1, resident_id: 2, page: 1 });
    await w.get("[data-test='resident-search']").setValue("Mar");
    await searchSettles();
    expect(mocks.residents.mock.calls.at(-1)![1].params).toEqual({ facility_id: 1, search: "Mar" });
    const options = w.findAll("[data-test='resident-filter'] option").map((option) => option.text());
    expect(options).toEqual(["Todos", "Maria", "Marta"]);
  });
  it("shows legacy signs and hides removed signs", async () => {
    const response = report();
    response.data.data.rows[0].note = "[SINAIS_VITAIS]FC: 72 bpm[/SINAIS_VITAIS]";
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("72 bpm");
    const removed = report();
    removed.data.data.rows[0].note = response.data.data.rows[0].note;
    removed.data.data.rows[0].vital_signs_status = "removed";
    mocks.report.mockResolvedValueOnce(removed);
    // "Aplicar" only works with new dates: move the start to the end date.
    const end = (w.get("[data-test='period-to']").element as HTMLInputElement).value;
    await w.get("[data-test='period-from']").setValue(end);
    await w.get("[data-test='period-apply']").trigger("click");
    await flushPromises();
    await expandButton(w)
      .trigger("click");
    // The removed measurement is not an active sign nor part of the summary,
    // but stays readable as history, as on the resident record.
    expect(w.find("[data-test='vitals-summary']").exists()).toBe(false);
    const history = w.get("[data-test='vitals-history']");
    expect(history.text()).toContain("Registro original em texto");
    expect(history.text()).toContain("72 bpm");
    expect(w.text().split("72 bpm")).toHaveLength(2);
  });
  it("renders structured blood pressure as one item without grouping", async () => {
    const response = report();
    Object.assign(response.data.data.rows[0], {
      vital_signs_status: "recorded",
      vital_signs: { systolic_pressure: 120, diastolic_pressure: 80, blood_glucose: 1200 },
    });
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    const button = expandButton(w);
    expect(button.attributes("aria-controls")).toBeUndefined();
    await button.trigger("click");
    expect(button.attributes("aria-controls")).toBeTruthy();
    const pressure = w.findAll("dl > div").find((item) => item.text().includes("Pressão arterial"))!;
    expect(pressure.findAll("dd span").map((item) => item.text())).toEqual(["120/80", "mmHg"]);
    expect(w.text()).toContain("1200");
    expect(w.text()).not.toContain("PA sistólica");
  });
  describe("quick periods", () => {
    const historic = () => {
      const response = report();
      response.data.data.period.from = "2026-09-01";
      response.data.data.period.to = "2026-09-30";
      return response;
    };
    const applyHistoricRange = async (w: ReturnType<typeof mount>) => {
      await w.get("[data-test='period-from']").setValue("2026-09-01");
      await w.get("[data-test='period-to']").setValue("2026-09-30");
      mocks.report.mockResolvedValueOnce(historic());
      await w.get("[data-test='period-apply']").trigger("click");
      await flushPromises();
    };
    const clickSevenDays = async (w: ReturnType<typeof mount>) => {
      await w.get("[data-test='period-quick-7']").trigger("click");
      await flushPromises();
      return mocks.report.mock.calls.at(-1)![1].params;
    };
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      // 22:00 on the 24th in Sao Paulo, already the 25th in UTC.
      vi.setSystemTime(new Date("2026-11-25T01:00:00Z"));
    });
    afterEach(() => vi.useRealTimers());

    it("count back from today in the system time zone after a historical filter", async () => {
      const w = await mountView();
      await flushPromises();
      await applyHistoricRange(w);
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-18", to: "2026-11-24" });
    });

    it("do not anchor on a historical range when the first load failed", async () => {
      mocks.report.mockRejectedValueOnce(new Error("offline"));
      const w = await mountView();
      await flushPromises();
      await applyHistoricRange(w);
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-18", to: "2026-11-24" });
    });

    it("move on to the new day on a screen left open past midnight", async () => {
      const w = await mountView();
      await flushPromises();
      vi.setSystemTime(new Date("2026-11-25T03:30:00Z")); // 00:30 on the 25th in Sao Paulo
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-19", to: "2026-11-25" });
    });
  });
  it("hides previous totals when a filter request fails", async () => {
    const w = await mountView();
    await flushPromises();
    expect(w.text()).toContain("123");
    mocks.report.mockRejectedValueOnce(new Error("offline"));
    await w.get("[data-test='shift-filter']").setValue("night");
    await flushPromises();
    expect(w.text()).not.toContain("123");
    expect(w.find("[role='alert']").exists()).toBe(true);
  });
  it("keeps the totals on screen while the next page loads", async () => {
    const w = await mountView();
    await flushPromises();
    let resolve!: (value: unknown) => void;
    mocks.report.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    await w.get("[data-test='next-page']").trigger("click");
    expect(w.text()).toContain("123");
    resolve(report(2));
    await flushPromises();
    expect(w.text()).toContain("123");
  });
  it("labels an unknown assessment tag instead of breaking the table", async () => {
    const response = report();
    response.data.data.rows[0].note = "[CONSCIENCIA]sonolento[/CONSCIENCIA]\nTexto";
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("Texto");
    expect(w.text()).not.toContain("undefined");
  });
  it("gives the retry button an explicit button type", async () => {
    mocks.report.mockRejectedValueOnce(new Error("offline"));
    const w = await mountView();
    await flushPromises();
    const retry = w.findAll("button").find((button) => button.text() === "Tentar novamente")!;
    expect(retry.attributes("type")).toBe("button");
  });
  it("links to the daily evolution panel and to the resident record", async () => {
    const w = await mountView();
    await flushPromises();
    const links = () => w.findAllComponents(RouterLinkStub).map((link) => link.props("to"));
    expect(links()).toContainEqual({ name: "daily-evolution" });
    await expandButton(w).trigger("click");
    expect(links()).toContainEqual({ name: "resident-detail", params: { id: 1 } });
  });
  it("summarises the main vital signs on a collapsed record and hides the summary when open", async () => {
    const response = report();
    Object.assign(response.data.data.rows[0], {
      vital_signs_status: "recorded",
      vital_signs: { systolic_pressure: 120, diastolic_pressure: 80, heart_rate: 72, oxygen_saturation: 98, temperature: 36.5 },
    });
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    expect(w.get("[data-test='vitals-summary']").text()).toBe("PA 120/80 mmHg · FC 72 bpm · SpO2 98 %");
    await expandButton(w).trigger("click");
    expect(w.find("[data-test='vitals-summary']").exists()).toBe(false);
  });
  it("colours assessment chips by the recorded value", async () => {
    const response = report();
    response.data.data.rows[0].note =
      "[ESTADO_GERAL]compromised[/ESTADO_GERAL]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\nTexto";
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    await expandButton(w).trigger("click");
    const chip = (label: string) => w.findAll("span").find((item) => item.text().endsWith(label))!;
    expect(chip("Comprometido").classes()).toContain("bg-error-container");
    expect(chip("Sonolento / Calmo").classes()).toContain("bg-tertiary-fixed");
  });
  it("shows the filtered total above the list and the range below it", async () => {
    const w = await mountView();
    await flushPromises();
    expect(w.get("[data-test='evolution-count']").text()).toContain("Filtrado (123)");
    expect(w.get("[data-test='pagination-info']").text()).toBe("Mostrando 1 a 25 de 123 registros");
  });
  it("collapses the custom dates on phones behind the period button", async () => {
    const w = await mountView();
    await flushPromises();
    const toggle = w.get("[data-test='period-toggle']");
    expect(toggle.text()).toContain("Período: 26/10 a 24/11");
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(w.get("[data-test='period-from']").element.closest("label")!.className).toContain("hidden md:flex");
    expect(w.get("[data-test='period-apply']").classes()).not.toContain("inline-flex");
    await toggle.trigger("click");
    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(w.get("[data-test='period-from']").element.closest("label")!.className).not.toContain("hidden");
  });
  it("hides the previous totals and records while other filters load", async () => {
    const w = await mountView();
    await flushPromises();
    let resolve!: (value: unknown) => void;
    mocks.report.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    await w.get("[data-test='shift-filter']").setValue("night");
    expect(w.get("[data-test='evolution-kpis']").attributes("aria-busy")).toBe("true");
    expect(w.get("[data-test='evolution-kpis']").text()).not.toContain("123");
    expect(w.find("[data-test='report-card']").exists()).toBe(false);
    expect(w.find("[data-test='evolution-count']").exists()).toBe(false);
    expect(w.find("[data-test='pagination-info']").exists()).toBe(false);
    expect(w.text()).toContain("Carregando relatório...");
    resolve(report());
    await flushPromises();
    expect(w.get("[data-test='evolution-kpis']").text()).toContain("123");
    expect(w.find("[data-test='report-card']").exists()).toBe(true);
  });
  it("keeps the quick periods off until the system time zone is known", async () => {
    mocks.report.mockRejectedValueOnce(new Error("offline"));
    const w = await mountView();
    await flushPromises();
    const quick = w.get("[data-test='period-quick-7']");
    expect(quick.attributes("disabled")).toBeDefined();
    mocks.report.mockResolvedValueOnce(report());
    await w.findAll("button").find((button) => button.text() === "Tentar novamente")!.trigger("click");
    await flushPromises();
    expect(w.get("[data-test='period-quick-7']").attributes("disabled")).toBeUndefined();
  });
  it("labels the date, shift and author of each record for assistive technology", async () => {
    const w = await mountView();
    await flushPromises();
    const card = w.get("[data-test='report-card']");
    const labelledBy = card.attributes("aria-labelledby")!;
    expect(w.get(`#${labelledBy}`).text()).toBe("Ana");
    const terms = card.findAll("dl dt").map((item) => item.text());
    expect(terms).toEqual(["Data e hora", "Turno", "Autor"]);
    expect(card.findAll("dl dt").every((item) => item.classes().includes("sr-only"))).toBe(true);
    expect(card.findAll("dl dd").map((item) => item.text())).toEqual([
      expect.stringContaining("22:00"),
      expect.stringContaining("Manhã"),
      expect.stringContaining("Autor indisponível"),
    ]);
  });
  it("shows every removed legacy block as written, including unrecognised lines", async () => {
    const response = report();
    Object.assign(response.data.data.rows[0], {
      note: "[SINAIS_VITAIS]FC: 72 bpm\nDor: 3/10[/SINAIS_VITAIS]\nTexto\n[SINAIS_VITAIS]PA: 13x8[/SINAIS_VITAIS]",
      vital_signs_status: "removed",
    });
    mocks.report.mockResolvedValueOnce(response);
    const w = await mountView();
    await flushPromises();
    await expandButton(w).trigger("click");
    const history = w.get("[data-test='vitals-history']").text();
    expect(history).toContain("FC: 72 bpm");
    expect(history).toContain("Dor: 3/10");
    expect(history).toContain("PA: 13x8");
    expect(history).not.toContain("SINAIS_VITAIS");
  });
  describe("facility selection", () => {
    const deferred = <T>() => {
      let resolve!: (value: T) => void;
      const promise = new Promise<T>((done) => (resolve = done));
      return { promise, resolve };
    };
    const selectFacility = async (w: Awaited<ReturnType<typeof mountView>>, id: number) => {
      await w.get("[data-test='facility-filter']").setValue(String(id));
      await flushPromises();
    };
    const links = (w: Awaited<ReturnType<typeof mountView>>) =>
      w.findAllComponents(RouterLinkStub).map((link) => link.props("to"));

    it("hides the selector when the only option is the own facility and names it with the period", async () => {
      const w = await mountView();
      await flushPromises();
      expect(w.find("[data-test='facility-filter']").exists()).toBe(false);
      const scope = w.get("[data-test='report-scope']").text();
      expect(scope).toContain("Casa Sol");
      expect(scope).toContain("Período: 26/10/2026 a 24/11/2026");
      expect(w.find("[data-test='facility-closed']").exists()).toBe(false);
    });

    it("shows the selector with more than one facility, starts on the own one and labels only closed ones", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const w = await mountView();
      await flushPromises();
      const select = w.get("[data-test='facility-filter']");
      expect((select.element as HTMLSelectElement).value).toBe("1");
      const options = select.findAll("option").slice(1).map((option) => option.text());
      expect(options).toEqual(["Casa Sol", "Casa Lua (Fechada)"]);
      expect(mocks.report.mock.calls[0][1].params).toMatchObject({ facility_id: 1 });
    });

    it("asks a user without a facility to choose before querying anything", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [closed] } });
      const w = await mountView();
      await flushPromises();
      expect(w.find("[data-test='facility-filter']").exists()).toBe(true);
      expect((w.get("[data-test='facility-filter']").element as HTMLSelectElement).value).toBe("");
      expect(w.get("[data-test='choose-facility']").text()).toBe(
        "Escolha uma instituição para consultar as evoluções."
      );
      expect(mocks.report).not.toHaveBeenCalled();
      expect(mocks.residents).not.toHaveBeenCalled();
      expect(w.get("[data-test='report-export']").attributes("disabled")).toBeDefined();
      expect(w.get("[data-test='resident-search']").attributes("disabled")).toBeDefined();
      expect(links(w)).not.toContainEqual({ name: "daily-evolution" });
      // A filter changed before the choice waits for it.
      await w.get("[data-test='shift-filter']").setValue("night");
      await flushPromises();
      expect(mocks.report).not.toHaveBeenCalled();
      mocks.report.mockResolvedValueOnce(report(1, closed));
      await selectFacility(w, 7);
      expect(mocks.report.mock.calls[0][1].params).toMatchObject({ facility_id: 7, shift: "night" });
      expect(w.find("[data-test='choose-facility']").exists()).toBe(false);
    });

    it("shows the selector empty for a user without a facility and without options", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [] } });
      const w = await mountView();
      await flushPromises();
      expect(w.get("[data-test='facility-filter']").findAll("option")).toHaveLength(1);
      expect(w.find("[data-test='choose-facility']").exists()).toBe(true);
      expect(mocks.report).not.toHaveBeenCalled();
    });

    it("clears the resident, goes back to page 1 and keeps the choice in the address", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const w = await mountView();
      await flushPromises();
      await w.get("[data-test='resident-filter']").setValue("1");
      await flushPromises();
      mocks.report.mockResolvedValueOnce(report(2));
      await w.get("[data-test='next-page']").trigger("click");
      await flushPromises();
      mocks.report.mockResolvedValueOnce(report(1, closed));
      mocks.residents.mockResolvedValueOnce(residentOptions([{ id: 9, name: "Rosa" }]));
      await selectFacility(w, 7);
      const params = mocks.report.mock.calls.at(-1)![1].params;
      expect(params).toMatchObject({ facility_id: 7 });
      expect(params.resident_id).toBeUndefined();
      expect(params.page).toBeUndefined();
      expect((w.get("[data-test='resident-filter']").element as HTMLSelectElement).value).toBe("");
      expect(w.findAll("[data-test='resident-filter'] option").map((option) => option.text())).toEqual([
        "Todos",
        "Rosa",
      ]);
      expect(mocks.residents.mock.calls.at(-1)![1].params).toEqual({ facility_id: 7 });
      expect(router.currentRoute.value.query.facility_id).toBe("7");
    });

    it("discards late answers of the previous facility", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const lateReport = deferred<ReturnType<typeof report>>();
      const lateResidents = deferred<ReturnType<typeof residentOptions>>();
      mocks.report.mockReturnValueOnce(lateReport.promise);
      mocks.residents.mockReturnValueOnce(lateResidents.promise);
      const w = await mountView();
      await flushPromises();
      mocks.report.mockResolvedValueOnce(report(1, closed));
      mocks.residents.mockResolvedValueOnce(residentOptions([{ id: 9, name: "Rosa" }]));
      await selectFacility(w, 7);
      const old = report();
      old.data.data.summary.total_notes = 999;
      lateReport.resolve(old);
      lateResidents.resolve(residentOptions([{ id: 1, name: "Ana" }]));
      await flushPromises();
      expect(w.get("[data-test='report-scope']").text()).toContain("Casa Lua");
      expect(w.text()).not.toContain("999");
      expect(w.findAll("[data-test='resident-filter'] option").map((option) => option.text())).toEqual([
        "Todos",
        "Rosa",
      ]);
    });

    it("hides the previous facility's report while the new one loads", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const w = await mountView();
      await flushPromises();
      expect(w.text()).toContain("123");
      const pending = deferred<ReturnType<typeof report>>();
      mocks.report.mockReturnValueOnce(pending.promise);
      await selectFacility(w, 7);
      expect(w.find("[data-test='report-card']").exists()).toBe(false);
      expect(w.find("[data-test='report-scope']").exists()).toBe(false);
      expect(w.find("[data-test='evolution-kpis']").exists()).toBe(false);
      expect(w.get("[data-test='report-export']").attributes("disabled")).toBeDefined();
      pending.resolve(report(1, closed));
      await flushPromises();
      expect(w.find("[data-test='report-card']").exists()).toBe(true);
    });

    it("exports and searches with the selected facility, without the write action or the record link", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const w = await mountView();
      await flushPromises();
      await expandButton(w).trigger("click");
      expect(links(w)).toContainEqual({ name: "daily-evolution" });
      expect(links(w)).toContainEqual({ name: "resident-detail", params: { id: 1 } });
      mocks.report.mockResolvedValueOnce(report(1, closed));
      await selectFacility(w, 7);
      expect(w.get("[data-test='facility-closed']").text()).toBe("Fechada");
      await expandButton(w).trigger("click");
      expect(w.find("[data-test='new-evolution']").exists()).toBe(false);
      expect(links(w)).toEqual([]);
      await w.get("[data-test='resident-search']").setValue("Ro");
      await searchSettles();
      expect(mocks.residents.mock.calls.at(-1)![1].params).toEqual({ facility_id: 7, search: "Ro" });
      await w.get("[data-test='report-export']").trigger("click");
      await flushPromises();
      expect(mocks.download).toHaveBeenCalledWith("nursing-evolutions", {
        facility_id: 7,
        from: "2026-10-26",
        to: "2026-11-24",
      });
    });

    it("restores the facility from the address and drops one that is not an option", async () => {
      mocks.facilities.mockResolvedValue({ data: { data: [own, closed] } });
      let w = await mountView({ facility_id: "7" });
      await flushPromises();
      expect((w.get("[data-test='facility-filter']").element as HTMLSelectElement).value).toBe("7");
      expect(mocks.report.mock.calls.at(-1)![1].params).toMatchObject({ facility_id: 7 });
      w.unmount();
      w = await mountView({ facility_id: "99" });
      await flushPromises();
      expect((w.get("[data-test='facility-filter']").element as HTMLSelectElement).value).toBe("1");
      expect(mocks.report.mock.calls.at(-1)![1].params).toMatchObject({ facility_id: 1 });
      expect(router.currentRoute.value.query.facility_id).toBeUndefined();
    });

    it("shows the translated access message on a 403", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const w = await mountView();
      await flushPromises();
      mocks.report.mockRejectedValueOnce({
        response: { status: 403, data: { message: "This action is unauthorized." } },
      });
      await selectFacility(w, 7);
      expect(w.get("[role='alert']").text()).toContain("Você não tem permissão para realizar esta ação.");
      expect(w.text()).not.toContain("unauthorized");
    });

    it("turns a 422 on facility_id into the choice prompt", async () => {
      mocks.report.mockRejectedValueOnce({
        response: {
          status: 422,
          data: { message: "The facility id field is required.", errors: { facility_id: ["The facility id field is required."] } },
        },
      });
      const w = await mountView();
      await flushPromises();
      expect(w.find("[data-test='choose-facility']").exists()).toBe(true);
      expect(w.find("[role='alert']").exists()).toBe(false);
      expect(w.text()).not.toContain("required");
      // The only option is the own facility, yet the prompt offers a way out.
      expect(w.find("[data-test='facility-filter']").exists()).toBe(true);
      await selectFacility(w, 1);
      expect(mocks.report.mock.calls.at(-1)![1].params).toMatchObject({ facility_id: 1 });
      expect(w.find("[data-test='choose-facility']").exists()).toBe(false);
    });

    it("drops the export error of the previous facility", async () => {
      mocks.facilities.mockResolvedValueOnce({ data: { data: [own, closed] } });
      const pendingExport = deferred<void>();
      mocks.download.mockReturnValueOnce(pendingExport.promise.then(() => {
        throw { response: { status: 403, data: { message: "This action is unauthorized." } } };
      }));
      const w = await mountView();
      await flushPromises();
      await w.get("[data-test='report-export']").trigger("click");
      mocks.report.mockResolvedValueOnce(report(1, closed));
      await selectFacility(w, 7);
      pendingExport.resolve();
      await flushPromises();
      expect(w.get("[data-test='report-scope']").text()).toContain("Casa Lua");
      expect(w.find("[role='alert']").exists()).toBe(false);
    });

    it("keeps a closed own facility read only", async () => {
      const closedOwn = { ...own, closed: true, closed_at: "2026-11-01T12:00:00-03:00" };
      mocks.facilities.mockResolvedValueOnce({ data: { data: [closedOwn] } });
      mocks.report.mockResolvedValueOnce(report(1, closedOwn));
      const w = await mountView();
      await flushPromises();
      await expandButton(w).trigger("click");
      expect(w.find("[data-test='new-evolution']").exists()).toBe(false);
      expect(links(w)).toEqual([]);
    });
  });
});
