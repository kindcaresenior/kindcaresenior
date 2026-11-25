import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import VitalSignsChart from "../components/charts/VitalSignsChart.vue";
import type { ResidentEvolutionPeriod, VitalSignPoint } from "../api";

const period: ResidentEvolutionPeriod = {
  from: "2026-11-01",
  to: "2026-11-03",
  timezone: "America/Sao_Paulo",
  days: 3,
};

const points: VitalSignPoint[] = [
  { measured_at: "2026-11-01T13:00:00Z", systolic: 120, diastolic: 80, heart_rate: 72 },
  { measured_at: "2026-11-02T13:00:00Z", systolic: 145, diastolic: 95, heart_rate: 78 },
];

const peak = { systolic: 145, diastolic: 95, measured_at: "2026-11-02T13:00:00Z" };

function mountChart(props: Record<string, unknown> = {}) {
  return mount(VitalSignsChart, { props: { points, period, ...props } });
}

describe("VitalSignsChart", () => {
  it("desenha as três séries, o pico e a tabela acessível", () => {
    const wrapper = mountChart({ peak });
    const svg = wrapper.get("[data-test='chart-vital-signs-svg']");

    expect(svg.attributes("role")).toBe("img");
    // Data no fuso do relatório, no formato do idioma ativo.
    expect(svg.attributes("aria-label")).toContain("Pressão arterial de 01/11/2026 a 03/11/2026");
    expect(svg.attributes("aria-label")).toContain("pico 145/95 mmHg em 02/11/2026");
    expect(wrapper.findAll("polyline")).toHaveLength(3);
    expect(wrapper.findAll("circle").some((circle) => circle.classes().includes("fill-secondary"))).toBe(true);

    expect(wrapper.get("[data-test='chart-vital-signs-peak']").text()).toBe(
      "Pico 145/95 mmHg em 02/11/2026",
    );

    const table = wrapper.get("[data-test='chart-data-table']");
    expect(table.text()).toContain("02/11/2026");
    expect(table.text()).toContain("145");
    expect(table.text()).toContain("78");
  });

  it("série vazia: não desenha SVG nenhum", () => {
    const wrapper = mountChart({ points: [] });

    expect(wrapper.find("svg").exists()).toBe(false);
    expect(wrapper.get("[data-test='chart-vital-signs-empty']").text()).toBe("Sem aferições no período");
    expect(wrapper.find("[data-test='chart-data-table']").exists()).toBe(false);
  });

  it("ponto isolado: o ponto com o rótulo e nenhuma linha", () => {
    const wrapper = mountChart({
      points: [{ measured_at: "2026-11-01T13:00:00Z", systolic: 120, diastolic: 80, heart_rate: 72 }],
      peak: null,
    });

    expect(wrapper.findAll("polyline")).toHaveLength(0);
    const texts = wrapper.findAll("svg text").map((node) => node.text());
    expect(texts).toContain("120/80 mmHg");
    expect(texts).toContain("72 bpm");
  });

  it("pico fora do período não vira marcador nem entra no aria-label", () => {
    const wrapper = mountChart({
      peak: { systolic: 190, diastolic: 100, measured_at: "2026-12-25T13:00:00Z" },
    });

    expect(wrapper.find("[data-test='chart-vital-signs-peak']").exists()).toBe(false);
    expect(wrapper.get("[data-test='chart-vital-signs-svg']").attributes("aria-label")).not.toContain("pico");
    expect(wrapper.findAll("circle").some((circle) => circle.classes().includes("fill-secondary"))).toBe(false);
  });

  it("mostra 'sem registro' na tabela quando um sinal vem nulo", () => {
    const wrapper = mountChart({
      points: [
        { measured_at: "2026-11-01T13:00:00Z", systolic: 120, diastolic: 80, heart_rate: null },
        { measured_at: "2026-11-02T13:00:00Z", systolic: 130, diastolic: 85, heart_rate: 70 },
      ],
      peak: null,
    });

    const table = wrapper.get("[data-test='chart-data-table']").text();
    expect(table).toContain("—");
    expect(table).toContain("70");
  });
});
