import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ShiftBlockRow from "../components/ShiftBlockRow.vue";
import type { EditableBlock } from "../types";

function block(overrides: Partial<EditableBlock> = {}): EditableBlock {
  return {
    key: "k1",
    id: null,
    week_index: 0,
    day_of_week: 1,
    start_time: "07:00",
    end_time: "15:00",
    block_type: "work",
    is_active: true,
    notes: "",
    ...overrides,
  };
}

function mountRow(props: { block?: EditableBlock; errors?: string[]; muted?: boolean } = {}) {
  return mount(ShiftBlockRow, {
    props: { block: props.block ?? block(), errors: props.errors ?? [], muted: props.muted ?? false },
  });
}

describe("ShiftBlockRow", () => {
  it("mostra o tipo, os horários e a observação", () => {
    const wrapper = mountRow({ block: block({ block_type: "break", start_time: "12:00", end_time: "13:00", notes: "Almoço" }) });

    expect((wrapper.find("[data-test='block-type']").element as HTMLSelectElement).value).toBe("break");
    expect((wrapper.find("[data-test='block-start']").element as HTMLInputElement).value).toBe("12:00");
    expect((wrapper.find("[data-test='block-end']").element as HTMLInputElement).value).toBe("13:00");
    expect((wrapper.find("[data-test='block-notes']").element as HTMLInputElement).value).toBe("Almoço");
  });

  it("os rótulos dos campos estão ligados aos campos (acessibilidade)", () => {
    const wrapper = mountRow();
    const start = wrapper.find("[data-test='block-start']");

    expect(wrapper.find(`label[for='${start.attributes("id")}']`).text()).toBe("Entrada");
  });

  it("emite a alteração a cada tecla e normaliza ao sair do campo", async () => {
    const wrapper = mountRow();
    const start = wrapper.find("[data-test='block-start']");

    await start.setValue("730");
    expect(wrapper.emitted("update")?.[0]).toEqual([{ start_time: "730" }]);

    await wrapper.setProps({ block: block({ start_time: "730" }) });
    await start.trigger("blur");

    expect(wrapper.emitted("update")?.[1]).toEqual([{ start_time: "07:30" }]);
    expect(wrapper.emitted("settle")).toHaveLength(1);
  });

  it("não emite normalização quando o horário já está certo", async () => {
    const wrapper = mountRow();

    await wrapper.find("[data-test='block-end']").trigger("blur");

    expect(wrapper.emitted("update")).toBeUndefined();
    expect(wrapper.emitted("settle")).toHaveLength(1);
  });

  it("troca o tipo e pede para reordenar", async () => {
    const wrapper = mountRow();

    await wrapper.find("[data-test='block-type']").setValue("on_call");

    expect(wrapper.emitted("update")?.[0]).toEqual([{ block_type: "on_call" }]);
    expect(wrapper.emitted("settle")).toHaveLength(1);
  });

  it("remove a faixa", async () => {
    const wrapper = mountRow();

    await wrapper.find("[data-test='remove-block']").trigger("click");

    expect(wrapper.emitted("remove")).toHaveLength(1);
  });

  it("avisa quando a faixa termina no dia seguinte", () => {
    expect(mountRow({ block: block({ start_time: "19:00", end_time: "07:00" }) }).find("[data-test='overnight']").exists()).toBe(true);
    expect(mountRow().find("[data-test='overnight']").exists()).toBe(false);
  });

  it("exibe os erros recebidos", () => {
    const wrapper = mountRow({ errors: ["Este horário se sobrepõe a outra faixa."] });

    expect(wrapper.find("[data-test='block-errors']").text()).toContain("sobrepõe");
  });
});
