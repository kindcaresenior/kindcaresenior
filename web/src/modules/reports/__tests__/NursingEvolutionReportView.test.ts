import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { RouterLinkStub, flushPromises, mount } from "@vue/test-utils";
import { createPinia } from "pinia";
import NursingEvolutionReportView from "../views/NursingEvolutionReportView.vue";

const mocks = vi.hoisted(() => ({ get: vi.fn(), residents: vi.fn(), download: vi.fn() }));
vi.mock("@/shared/http", () => ({ default: { get: mocks.get } }));
vi.mock("@/modules/residentes/api", () => ({ listResidents: mocks.residents }));
vi.mock("../api", async (importOriginal) => ({
  ...await importOriginal<typeof import("../api")>(),
  downloadReportCsv: mocks.download,
}));
const report = (page = 1) => ({
  data: {
    data: {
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
const mountView = () =>
  mount(NursingEvolutionReportView, {
    global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub } },
  });
const expandButton = (w: ReturnType<typeof mountView>) =>
  w.findAll("button").find((button) => button.attributes("aria-label") === "Ver evolução")!;
beforeEach(() => {
  mocks.get.mockReset().mockResolvedValue(report());
  mocks.residents.mockReset().mockResolvedValue({ data: [{ id: 1, name: "Ana" }], last_page: 1 });
  mocks.download.mockReset().mockResolvedValue(undefined);
});
describe("nursing evolution report", () => {
  it("uses the API period, formats its timezone, expands a note and paginates on the server", async () => {
    const w = mountView();
    await flushPromises();
    expect(mocks.get.mock.calls[0][1].params).toEqual({});
    expect((w.get("[data-test='period-to']").element as HTMLInputElement).value).toBe("2026-11-24");
    expect(w.text()).toContain("22:00");
    expect(w.get("[data-test='pagination-page']").text()).toContain("5");
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("Texto");
    expect(w.text()).toContain("Lúcido");
    mocks.get.mockResolvedValueOnce(report(2));
    await w.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    expect(mocks.get.mock.calls.at(-1)![1].params).toMatchObject({
      page: 2,
      from: "2026-10-26",
      to: "2026-11-24",
    });
    await w.get("[data-test='report-export']").trigger("click");
    await flushPromises();
    expect(mocks.download).toHaveBeenCalledWith("nursing-evolutions", {
      from: "2026-10-26",
      to: "2026-11-24",
    });
  });
  it("discards a stale result when filters change", async () => {
    const w = mountView();
    await flushPromises();
    let resolve!: (value: ReturnType<typeof report>) => void;
    mocks.get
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
    expect(mocks.get.mock.calls.at(-1)![1].params.shift).toBe("night");
    expect(w.get("[data-test='pagination-page']").text()).toContain("2");
  });
  it("loads more resident options and keeps the selection when filtering", async () => {
    mocks.residents
      .mockResolvedValueOnce({ data: [{ id: 1, name: "Ana" }], last_page: 2 })
      .mockResolvedValueOnce({ data: [{ id: 2, name: "Maria" }], last_page: 2 });
    const w = mountView();
    await flushPromises();
    await w
      .findAll("button")
      .find((button) => button.text() === "Carregar mais")!
      .trigger("click");
    await flushPromises();
    await w.get("[data-test='resident-filter']").setValue("2");
    await flushPromises();
    expect(mocks.residents).toHaveBeenCalledWith(2, { search: "" });
    expect(mocks.get.mock.calls.at(-1)![1].params).toMatchObject({ resident_id: 2, page: 1 });
  });
  it("shows legacy signs and hides removed signs", async () => {
    const response = report();
    response.data.data.rows[0].note = "[SINAIS_VITAIS]FC: 72 bpm[/SINAIS_VITAIS]";
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
    await flushPromises();
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("72 bpm");
    const removed = report();
    removed.data.data.rows[0].note = response.data.data.rows[0].note;
    removed.data.data.rows[0].vital_signs_status = "removed";
    mocks.get.mockResolvedValueOnce(removed);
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
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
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
      mocks.get.mockResolvedValueOnce(historic());
      await w.get("[data-test='period-apply']").trigger("click");
      await flushPromises();
    };
    const clickSevenDays = async (w: ReturnType<typeof mount>) => {
      await w.get("[data-test='period-quick-7']").trigger("click");
      await flushPromises();
      return mocks.get.mock.calls.at(-1)![1].params;
    };
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
      // 22:00 on the 24th in Sao Paulo, already the 25th in UTC.
      vi.setSystemTime(new Date("2026-11-25T01:00:00Z"));
    });
    afterEach(() => vi.useRealTimers());

    it("count back from today in the system time zone after a historical filter", async () => {
      const w = mountView();
      await flushPromises();
      await applyHistoricRange(w);
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-18", to: "2026-11-24" });
    });

    it("do not anchor on a historical range when the first load failed", async () => {
      mocks.get.mockRejectedValueOnce(new Error("offline"));
      const w = mountView();
      await flushPromises();
      await applyHistoricRange(w);
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-18", to: "2026-11-24" });
    });

    it("move on to the new day on a screen left open past midnight", async () => {
      const w = mountView();
      await flushPromises();
      vi.setSystemTime(new Date("2026-11-25T03:30:00Z")); // 00:30 on the 25th in Sao Paulo
      expect(await clickSevenDays(w)).toMatchObject({ from: "2026-11-19", to: "2026-11-25" });
    });
  });
  it("hides previous totals when a filter request fails", async () => {
    const w = mountView();
    await flushPromises();
    expect(w.text()).toContain("123");
    mocks.get.mockRejectedValueOnce(new Error("offline"));
    await w.get("[data-test='shift-filter']").setValue("night");
    await flushPromises();
    expect(w.text()).not.toContain("123");
    expect(w.find("[role='alert']").exists()).toBe(true);
  });
  it("keeps the totals on screen while the next page loads", async () => {
    const w = mountView();
    await flushPromises();
    let resolve!: (value: unknown) => void;
    mocks.get.mockReturnValueOnce(new Promise((done) => (resolve = done)));
    await w.get("[data-test='next-page']").trigger("click");
    expect(w.text()).toContain("123");
    resolve(report(2));
    await flushPromises();
    expect(w.text()).toContain("123");
  });
  it("labels an unknown assessment tag instead of breaking the table", async () => {
    const response = report();
    response.data.data.rows[0].note = "[CONSCIENCIA]sonolento[/CONSCIENCIA]\nTexto";
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
    await flushPromises();
    await expandButton(w)
      .trigger("click");
    expect(w.text()).toContain("Texto");
    expect(w.text()).not.toContain("undefined");
  });
  it("gives the retry button an explicit button type", async () => {
    mocks.get.mockRejectedValueOnce(new Error("offline"));
    const w = mountView();
    await flushPromises();
    const retry = w.findAll("button").find((button) => button.text() === "Tentar novamente")!;
    expect(retry.attributes("type")).toBe("button");
  });
  it("links to the daily evolution panel and to the resident record", async () => {
    const w = mountView();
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
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
    await flushPromises();
    expect(w.get("[data-test='vitals-summary']").text()).toBe("PA 120/80 mmHg · FC 72 bpm · SpO2 98 %");
    await expandButton(w).trigger("click");
    expect(w.find("[data-test='vitals-summary']").exists()).toBe(false);
  });
  it("colours assessment chips by the recorded value", async () => {
    const response = report();
    response.data.data.rows[0].note =
      "[ESTADO_GERAL]compromised[/ESTADO_GERAL]\n[CONSCIENCIA]drowsy[/CONSCIENCIA]\nTexto";
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
    await flushPromises();
    await expandButton(w).trigger("click");
    const chip = (label: string) => w.findAll("span").find((item) => item.text().endsWith(label))!;
    expect(chip("Comprometido").classes()).toContain("bg-error-container");
    expect(chip("Sonolento / Calmo").classes()).toContain("bg-tertiary-fixed");
  });
  it("shows the filtered total above the list and the range below it", async () => {
    const w = mountView();
    await flushPromises();
    expect(w.get("[data-test='evolution-count']").text()).toContain("Filtrado (123)");
    expect(w.get("[data-test='pagination-info']").text()).toBe("Mostrando 1 a 25 de 123 registros");
  });
  it("collapses the custom dates on phones behind the period button", async () => {
    const w = mountView();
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
    const w = mountView();
    await flushPromises();
    let resolve!: (value: unknown) => void;
    mocks.get.mockReturnValueOnce(new Promise((done) => (resolve = done)));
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
    mocks.get.mockRejectedValueOnce(new Error("offline"));
    const w = mountView();
    await flushPromises();
    const quick = w.get("[data-test='period-quick-7']");
    expect(quick.attributes("disabled")).toBeDefined();
    mocks.get.mockResolvedValueOnce(report());
    await w.findAll("button").find((button) => button.text() === "Tentar novamente")!.trigger("click");
    await flushPromises();
    expect(w.get("[data-test='period-quick-7']").attributes("disabled")).toBeUndefined();
  });
  it("labels the date, shift and author of each record for assistive technology", async () => {
    const w = mountView();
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
    mocks.get.mockResolvedValueOnce(response);
    const w = mountView();
    await flushPromises();
    await expandButton(w).trigger("click");
    const history = w.get("[data-test='vitals-history']").text();
    expect(history).toContain("FC: 72 bpm");
    expect(history).toContain("Dor: 3/10");
    expect(history).toContain("PA: 13x8");
    expect(history).not.toContain("SINAIS_VITAIS");
  });
});
