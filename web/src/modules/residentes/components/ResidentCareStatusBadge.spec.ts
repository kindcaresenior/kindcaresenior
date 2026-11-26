import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ResidentCareStatusBadge from "./ResidentCareStatusBadge.vue";
import type { ResidentCareStatus } from "../domain";

describe("ResidentCareStatusBadge", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const makeCareStatus = (value: ResidentCareStatus["value"], cssClass: string): ResidentCareStatus => ({
    value,
    labelKey: `residents.careStatus.${value}`,
    cssClass,
  });

  it.each([
    ["stable", "Estável", "badge-success"],
    ["under_observation", "Observação", "badge-warning"],
    ["special_care", "Cuidados Especiais", "badge-danger"],
  ] as const)("translates %s to %s with %s", (value, label, badge) => {
    const wrapper = mount(ResidentCareStatusBadge, {
      props: { status: makeCareStatus(value, `badge ${badge}`) },
    });
    expect(wrapper.text()).toContain(label);
    expect(wrapper.classes()).toContain(badge);
  });
});