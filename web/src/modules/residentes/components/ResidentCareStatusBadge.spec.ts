import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ResidentCareStatusBadge from "./ResidentCareStatusBadge.vue";

describe("ResidentCareStatusBadge", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it.each([
    ["stable", "Estável", "badge-success"],
    ["under_observation", "Observação", "badge-warning"],
    ["special_care", "Cuidados Especiais", "badge-danger"],
  ] as const)("translates %s to %s with %s", (status, label, badge) => {
    const wrapper = mount(ResidentCareStatusBadge, { props: { status } });
    expect(wrapper.text()).toContain(label);
    expect(wrapper.classes()).toContain(badge);
  });
});