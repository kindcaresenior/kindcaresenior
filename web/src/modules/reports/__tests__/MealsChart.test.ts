import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import MealsChart from "../components/charts/MealsChart.vue";
import type { MealsSeries, ResidentEvolutionPeriod } from "../api";

const period: ResidentEvolutionPeriod = {
  from: "2026-11-01",
  to: "2026-11-03",
  timezone: "America/Sao_Paulo",
  days: 3,
};

const meals: MealsSeries = {
  refusals: 4,
  refusal_meal_types: ["lunch", "dinner"],
  days: [
    { date: "2026-11-01", acceptance_percent: 92, logs: 4, refusals: 0 },
    { date: "2026-11-02", acceptance_percent: null, logs: 0, refusals: 0 },
    { date: "2026-11-03", acceptance_percent: 55, logs: 4, refusals: 4 },
  ],
};

function mountChart(props: Record<string, unknown> = {}) {
  return mount(MealsChart, { props: { meals, period, ...props } });
}

describe("MealsChart", () => {
  it("destaca em alerta os dias com recusa e lista as refeições no rodapé", () => {
    const wrapper = mountChart();
    const svg = wrapper.get("[data-test='chart-meals-svg']");

    expect(svg.attributes("role")).toBe("img");
    expect(svg.attributes("aria-label")).toBe(
      "Aceitação das refeições de 01/11/2026 a 03/11/2026 · 4 recusas no período",
    );

    const bars = wrapper.findAll("rect").filter((rect) => rect.classes().includes("chart-bar-rise"));
    expect(bars).toHaveLength(2);
    expect(bars.filter((bar) => bar.classes().includes("fill-secondary"))).toHaveLength(1);

    const footer = wrapper.get("[data-test='chart-meals-footer']");
    expect(footer.text()).toBe("4 recusas no período · almoço e jantar");
    expect(footer.classes()).toContain("bg-error-container/40");
    expect(footer.get("p").classes()).toContain("text-error");
  });

  it("dia sem lançamento vira marcador, nunca barra de altura zero", () => {
    const wrapper = mountChart();
    const rects = wrapper.findAll("rect");
    const heights = rects.map((rect) => Number(rect.attributes("height")));

    expect(rects).toHaveLength(2);
    expect(wrapper.findAll("[data-test='chart-meals-no-log']")).toHaveLength(1);
    expect(wrapper.get("[data-test='chart-meals-no-log']").element.tagName).toBe("circle");
    // Dia sem registro fica marcado como "sem registro" na tabela acessível.
    expect(wrapper.get("[data-test='chart-data-table']").text()).toContain("Sem registro");
    expect(wrapper.get("[data-test='chart-data-table']").text()).toContain("92");
    expect(heights.filter((height) => height > 10)).toHaveLength(2);
    expect(heights.every((height) => height > 0)).toBe(true);
  });

  it("distingue aceitação de 0% com recusa do dia sem registro", () => {
    const wrapper = mountChart({
      meals: {
        ...meals,
        days: meals.days.map((day) => day.refusals > 0 ? { ...day, acceptance_percent: 0 } : day),
      },
    });
    const zero = wrapper.get("[data-test='chart-logged-zero']");
    expect(zero.classes()).toContain("fill-secondary");
    expect(Number(zero.attributes("height"))).toBeGreaterThan(0);
    expect(wrapper.findAll("[data-test='chart-meals-no-log']")).toHaveLength(1);
    const cells = wrapper.get("[data-test='chart-data-table']").findAll("td");
    expect(cells.map((cell) => cell.text())).toContain("0");
  });

  it("sem recusa no período o rodapé fica neutro", () => {
    const wrapper = mountChart({
      meals: {
        refusals: 0,
        refusal_meal_types: [],
        days: [
          { date: "2026-11-01", acceptance_percent: 92, logs: 4, refusals: 0 },
          { date: "2026-11-02", acceptance_percent: 88, logs: 4, refusals: 0 },
        ],
      },
    });

    const footer = wrapper.get("[data-test='chart-meals-footer']");
    expect(footer.text()).toBe("Nenhuma recusa no período");
    expect(footer.classes()).toContain("bg-surface-container-low");
    expect(footer.get("p").classes()).toContain("text-on-surface");
    expect(
      wrapper.findAll("rect").filter((rect) => rect.classes().includes("fill-secondary")),
    ).toHaveLength(0);
    expect(wrapper.get("[data-test='chart-meals-svg']").attributes("aria-label")).not.toContain("recusa");
  });

  it("série sem nenhum lançamento no período: sem SVG, só a mensagem", () => {
    const wrapper = mountChart({
      meals: {
        refusals: 0,
        refusal_meal_types: [],
        days: [
          { date: "2026-11-01", acceptance_percent: null, logs: 0, refusals: 0 },
          { date: "2026-11-02", acceptance_percent: null, logs: 0, refusals: 0 },
        ],
      },
    });

    expect(wrapper.find("svg").exists()).toBe(false);
    expect(wrapper.get("[data-test='chart-meals-empty']").text()).toBe("Sem registros de refeição no período");
    expect(wrapper.find("[data-test='chart-data-table']").exists()).toBe(false);
  });
});
