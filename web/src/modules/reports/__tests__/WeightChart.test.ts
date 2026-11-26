import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import WeightChart from "../components/charts/WeightChart.vue";
import type { ResidentEvolutionPeriod, WeightPoint } from "../api";

const period: ResidentEvolutionPeriod = {
  from: "2026-11-01",
  to: "2026-11-03",
  timezone: "America/Sao_Paulo",
  days: 3,
};

const points: WeightPoint[] = [
  { measured_at: "2026-11-01T13:00:00Z", weight_kg: 60, is_estimated: false },
  { measured_at: "2026-11-02T13:00:00Z", weight_kg: 59.4, is_estimated: true },
  { measured_at: "2026-11-03T13:00:00Z", weight_kg: 58.8, is_estimated: false },
];

function mountChart(props: Record<string, unknown> = {}) {
  return mount(WeightChart, { props: { points, period, ...props } });
}

describe("WeightChart", () => {
  it("liga os pontos e distingue pesagem de estimativa", () => {
    const wrapper = mountChart();
    const svg = wrapper.get("[data-test='chart-weight-svg']");

    expect(svg.attributes("role")).toBe("img");
    expect(svg.attributes("aria-label")).toBe("Peso corporal de 01/11/2026 a 03/11/2026");
    expect(wrapper.findAll("polyline")).toHaveLength(1);

    const circles = wrapper.findAll("circle");
    expect(circles).toHaveLength(3);
    expect(circles[0].classes()).toContain("fill-primary");
    expect(circles[1].classes()).toContain("fill-surface");
    expect(circles[1].classes()).toContain("stroke-primary");

    const table = wrapper.get("[data-test='chart-data-table']");
    expect(table.text()).toContain("60,0 kg");
    expect(table.text()).toContain("Estimado");
    expect(table.text()).toContain("Balança");
  });

  it("ajusta o eixo Y aos valores em vez de começar em zero", () => {
    const ticks = mountChart()
      .findAll("svg text")
      .map((node) => node.text());

    expect(ticks).toContain("60 kg");
    expect(ticks).not.toContain("0 kg");
  });

  it("série vazia: não desenha SVG nenhum", () => {
    const wrapper = mountChart({ points: [] });

    expect(wrapper.find("svg").exists()).toBe(false);
    expect(wrapper.get("[data-test='chart-weight-empty']").text()).toBe("Nenhum peso registrado no período");
    expect(wrapper.find("[data-test='chart-data-table']").exists()).toBe(false);
  });

  it("pesagem isolada: ponto com rótulo e sem linha", () => {
    const wrapper = mountChart({
      points: [{ measured_at: "2026-11-02T13:00:00Z", weight_kg: 57.5, is_estimated: false }],
    });

    expect(wrapper.findAll("polyline")).toHaveLength(0);
    expect(wrapper.findAll("circle")).toHaveLength(1);
    const labels = wrapper.findAll("svg text");
    expect(labels.map((node) => node.text())).toContain("57,5 kg");
    expect(labels.some((node) => node.attributes("font-weight") === "600")).toBe(true);
  });

  it("acima de seis pesagens os rótulos saem, mas a tabela continua completa", () => {
    const many: WeightPoint[] = Array.from({ length: 8 }, (_, index) => ({
      measured_at: `2026-11-0${(index % 3) + 1}T13:00:00Z`,
      weight_kg: 60 - index * 0.1,
      is_estimated: false,
    }));
    const wrapper = mountChart({ points: many });

    expect(wrapper.findAll("polyline")).toHaveLength(1);
    expect(wrapper.get("[data-test='chart-data-table']").findAll("tbody tr")).toHaveLength(8);
    // Sem rótulo por ponto (só os rótulos do eixo Y, que têm "kg").
    expect(wrapper.findAll("svg text").some((node) => node.attributes("font-weight") === "600")).toBe(false);
  });
});
