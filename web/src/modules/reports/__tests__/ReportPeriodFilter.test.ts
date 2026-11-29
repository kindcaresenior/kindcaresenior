import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import ReportPeriodFilter from "../components/ReportPeriodFilter.vue";

async function fill(from: string, to: string, maxRangeDays?: number) {
  const wrapper = mount(ReportPeriodFilter, { props: { from: "2026-11-01", to: "2026-11-28", ...(maxRangeDays ? { maxRangeDays } : {}) } });
  await wrapper.get("[data-test='period-from']").setValue(from);
  await wrapper.get("[data-test='period-to']").setValue(to);
  return wrapper;
}

describe("ReportPeriodFilter range validation", () => {
  it("blocks a start date after the end date", async () => {
    const wrapper = await fill("2199-11-26", "2026-11-28");

    expect(wrapper.get("[data-test='period-error']").text()).toBe(
      "A data inicial precisa ser igual ou anterior à data final.",
    );
    expect(wrapper.get("[data-test='period-apply']").attributes("disabled")).toBeDefined();
    expect(wrapper.get("[data-test='period-from']").attributes("aria-invalid")).toBe("true");
    await wrapper.get("[data-test='period-apply']").trigger("click");
    expect(wrapper.emitted("apply")).toBeUndefined();
  });

  it("follows the stock movements API: at most 366 dates", async () => {
    const wrapper = await fill("2199-11-22", "2200-11-22", 365);

    expect(wrapper.find("[data-test='period-error']").exists()).toBe(false);
    expect(wrapper.get("[data-test='period-to']").attributes("max")).toBe("2200-11-22");
    await wrapper.get("[data-test='period-apply']").trigger("click");
    expect(wrapper.emitted("apply")).toEqual([[{ from: "2199-11-22", to: "2200-11-22" }]]);

    await wrapper.get("[data-test='period-to']").setValue("2200-11-23");
    expect(wrapper.get("[data-test='period-error']").text()).toBe("Para essa data inicial, a data final pode ir até 22/11/2200.");
    await wrapper.get("[data-test='period-apply']").trigger("click");
    expect(wrapper.emitted("apply")).toHaveLength(1);
  });

  it("counts a February 29 in the limit, as the API does", async () => {
    const movements = await fill("2027-03-01", "2028-03-01", 365);
    expect(movements.get("[data-test='period-to']").attributes("max")).toBe("2028-02-29");
    expect(movements.find("[data-test='period-error']").exists()).toBe(true);

    // DateRangeRequest (default) accepts a difference of 366 days.
    const others = await fill("2027-03-01", "2028-03-01");
    expect(others.get("[data-test='period-to']").attributes("max")).toBe("2028-03-01");
    expect(others.find("[data-test='period-error']").exists()).toBe(false);
  });

  it("follows the resident evolution API: at most 90 dates", async () => {
    const wrapper = await fill("2026-09-01", "2026-11-29", 89);
    expect(wrapper.find("[data-test='period-error']").exists()).toBe(false);
    await wrapper.get("[data-test='period-to']").setValue("2026-11-30");
    expect(wrapper.get("[data-test='period-error']").text()).toContain("29/11/2026");
  });

  it("enables Aplicar only for new, valid dates", async () => {
    const wrapper = mount(ReportPeriodFilter, { props: { from: "2026-11-01", to: "2026-11-28" } });
    const button = () => wrapper.get("[data-test='period-apply']");
    expect(button().attributes("disabled")).toBeDefined();

    await wrapper.get("[data-test='period-from']").setValue("2026-11-10");
    expect(button().attributes("disabled")).toBeUndefined();
    await button().trigger("click");
    expect(wrapper.emitted("apply")).toEqual([[{ from: "2026-11-10", to: "2026-11-28" }]]);

    // Once the screen applies them, the button is off again.
    await wrapper.setProps({ from: "2026-11-10", to: "2026-11-28" });
    expect(button().attributes("disabled")).toBeDefined();

    // Back to the applied dates: nothing to apply.
    await wrapper.get("[data-test='period-from']").setValue("2026-11-05");
    await wrapper.get("[data-test='period-from']").setValue("2026-11-10");
    expect(button().attributes("disabled")).toBeDefined();
  });

  it("limits the date pickers to the valid range", async () => {
    const wrapper = await fill("2026-11-01", "2026-11-28");

    expect(wrapper.get("[data-test='period-from']").attributes("max")).toBe("2026-11-28");
    expect(wrapper.get("[data-test='period-to']").attributes("min")).toBe("2026-11-01");
    expect(wrapper.get("[data-test='period-to']").attributes("max")).toBe("2027-11-02");
  });
});
