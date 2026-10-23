import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";

import ReportTable, { type ReportColumn } from "../components/ReportTable.vue";

/**
 * Em telas pequenas a tabela vira lista de cartões (padrão das outras listas do
 * app): 8–12 colunas não cabem em 360–390px sem esconder quase tudo atrás de
 * rolagem horizontal.
 */
const columns: ReportColumn[] = [
  { key: "name", label: "Medicamento" },
  { key: "stock_quantity", label: "Estoque", align: "right" },
  { key: "lot_number", label: "Lote" },
];

const rows = [
  { medication_id: 1, name: "Losartana", stock_quantity: 5, lot_number: "L1" },
  { medication_id: 2, name: "Dipirona", stock_quantity: 0, lot_number: null },
];

function mountTable(props: Record<string, unknown> = {}) {
  return mount(ReportTable, {
    props: {
      columns,
      rows,
      rowKey: (row: Record<string, unknown>) => row.medication_id as number,
      emptyMessage: "Nenhum item",
      fallback: "Não informado",
      ...props,
    },
  });
}

describe("ReportTable", () => {
  it("renderiza a tabela só em telas md+ e os cartões em mobile", () => {
    const wrapper = mountTable();

    const tableWrapper = wrapper.find("[data-test='report-table']").element.parentElement;
    expect(tableWrapper?.className).toContain("hidden");
    expect(tableWrapper?.className).toContain("md:block");

    const cards = wrapper.find("[data-test='report-cards']");
    expect(cards.exists()).toBe(true);
    expect(cards.classes()).toContain("md:hidden");
  });

  it("usa a primeira coluna como título e lista as demais em rótulo/valor", () => {
    const wrapper = mountTable();
    const cards = wrapper.findAll("[data-test='report-card']");

    expect(cards).toHaveLength(2);
    expect(cards[0].find("h3").text()).toBe("Losartana");

    const terms = cards[0].findAll("dt").map((dt) => dt.text());
    const values = cards[0].findAll("dd").map((dd) => dd.text());

    expect(terms).toEqual(["Estoque", "Lote"]);
    expect(values).toEqual(["5", "L1"]);
  });

  it("mostra o fallback do catálogo em cartões com valor nulo", () => {
    const wrapper = mountTable();
    const cards = wrapper.findAll("[data-test='report-card']");

    expect(cards[1].findAll("dd").map((dd) => dd.text())).toContain("Não informado");
  });

  it("aplica os slots `cell-<key>` também nos cartões", () => {
    const wrapper = mount(ReportTable, {
      props: {
        columns,
        rows,
        rowKey: (row: Record<string, unknown>) => row.medication_id as number,
        emptyMessage: "Nenhum item",
      },
      slots: {
        "cell-stock_quantity":
          "<span class='formatted'>{{ Number(value) + 1 }} un.</span>",
      },
    });

    const cards = wrapper.findAll("[data-test='report-card']");
    expect(cards[0].find("dd .formatted").text()).toBe("6 un.");
  });

  it("mantém os estados vazio e de carregamento fora dos cartões", () => {
    const empty = mountTable({ rows: [] });
    expect(empty.find("[data-test='report-cards']").exists()).toBe(false);
    expect(empty.find("[data-test='report-empty']").text()).toContain("Nenhum item");

    const loading = mountTable({ rows: [], loading: true });
    expect(loading.find("[data-test='report-table-loading']").exists()).toBe(true);
    expect(loading.find("[data-test='report-empty']").exists()).toBe(false);
  });
});
