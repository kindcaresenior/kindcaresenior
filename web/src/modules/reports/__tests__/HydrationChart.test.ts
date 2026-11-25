import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import HydrationChart from "../components/charts/HydrationChart.vue";
import type { HydrationSeries, ResidentEvolutionPeriod } from "../api";

const period: ResidentEvolutionPeriod = {
  from: "2026-11-01",
  to: "2026-11-03",
  timezone: "America/Sao_Paulo",
  days: 3,
};

const hydration: HydrationSeries = {
  target_ml: 1500,
  days_met: 1,
  days: [
    { date: "2026-11-01", total_ml: 1600, logs: 3 },
    { date: "2026-11-02", total_ml: null, logs: 0 },
    { date: "2026-11-03", total_ml: 300, logs: 2 },
  ],
};

function mountChart(props: Record<string, unknown> = {}) {
  return mount(HydrationChart, { props: { hydration, period, ...props } });
}

describe("HydrationChart", () => {
  it("desenha uma barra por dia com lançamento e a meta tracejada", () => {
    const wrapper = mountChart();
    const svg = wrapper.get("[data-test='chart-hydration-svg']");

    expect(svg.attributes("role")).toBe("img");
    expect(svg.attributes("aria-label")).toBe(
      "Hidratação diária de 01/11/2026 a 03/11/2026, meta de 1.500 ml",
    );
    expect(wrapper.findAll("line").some((line) => line.attributes("stroke-dasharray") === "4 3")).toBe(true);
    expect(wrapper.get("[data-test='chart-hydration-footer']").text()).toBe("Meta atingida em 1 de 3 dias");
  });

  it("dia sem lançamento vira marcador, nunca barra de altura zero", () => {
    const wrapper = mountChart();
    const rects = wrapper.findAll("rect");
    const heights = rects.map((rect) => Number(rect.attributes("height")));

    // 2 dias com lançamento viram barra; o dia sem registro vira um círculo vazado.
    expect(rects).toHaveLength(2);
    expect(wrapper.findAll("[data-test='chart-hydration-no-log']")).toHaveLength(1);
    expect(wrapper.get("[data-test='chart-hydration-no-log']").element.tagName).toBe("circle");
    // Volume baixo (300 ml) continua barra de verdade, diferente de "sem registro".
    expect(heights.filter((height) => height > 10)).toHaveLength(2);
    expect(heights.every((height) => height > 0)).toBe(true);
  });

  it("separa 'sem registro' de volume baixo na tabela acessível", () => {
    const table = mountChart().get("[data-test='chart-data-table']");

    expect(table.text()).toContain("01/11/2026");
    expect(table.text()).toContain("1.600");
    expect(table.text()).toContain("Sem registro");
    expect(table.text()).toContain("300");
  });

  it("sem meta na prescrição some a linha e o rodapé muda", () => {
    const wrapper = mountChart({
      hydration: { ...hydration, target_ml: null, days_met: null },
    });

    expect(wrapper.findAll("line").some((line) => line.attributes("stroke-dasharray"))).toBe(false);
    expect(wrapper.get("[data-test='chart-hydration-footer']").text()).toBe(
      "Sem meta de hidratação na prescrição nutricional",
    );
    expect(wrapper.get("[data-test='chart-hydration-svg']").attributes("aria-label")).toBe(
      "Hidratação diária de 01/11/2026 a 03/11/2026",
    );
    expect(wrapper.text()).not.toContain("Meta 1.500 ml");
  });

  it("série sem nenhum lançamento no período: sem SVG, só a mensagem", () => {
    const wrapper = mountChart({
      hydration: {
        target_ml: 1500,
        days_met: 0,
        days: [
          { date: "2026-11-01", total_ml: null, logs: 0 },
          { date: "2026-11-02", total_ml: null, logs: 0 },
        ],
      },
    });

    expect(wrapper.find("svg").exists()).toBe(false);
    expect(wrapper.get("[data-test='chart-hydration-empty']").text()).toBe(
      "Sem registros de hidratação no período",
    );
    expect(wrapper.find("[data-test='chart-data-table']").exists()).toBe(false);
  });
});
