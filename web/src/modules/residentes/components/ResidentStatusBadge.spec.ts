import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ResidentStatusBadge from "./ResidentStatusBadge.vue";
import type { ResidentStatus } from "../domain";

describe("ResidentStatusBadge", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  const makeStatus = (value: ResidentStatus["value"], label: string, cssClass: string): ResidentStatus => ({
    value,
    label,
    cssClass,
  });

  it("translates active to Ativo with badge-success", () => {
    const wrapper = mount(ResidentStatusBadge, {
      props: { status: makeStatus("active", "Ativo", "badge badge-success") },
    });
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.classes()).toContain("badge-success");
  });

  it("translates discharged to Alta with badge-muted", () => {
    const wrapper = mount(ResidentStatusBadge, {
      props: { status: makeStatus("discharged", "Alta", "badge badge-muted") },
    });
    expect(wrapper.text()).toContain("Alta");
    expect(wrapper.classes()).toContain("badge-muted");
  });

  it.each([
    ["leave", "Ausente", "badge-muted"],
    ["hospitalized", "Hospitalizado", "badge-warning"],
    ["pre_admission", "Pré-admissão", "badge-muted"],
    ["transferred", "Transferido", "badge-warning"],
    ["deceased", "Óbito", "badge-danger"],
  ] as const)("translates %s to %s with %s", (value, label, badge) => {
    const wrapper = mount(ResidentStatusBadge, {
      props: { status: makeStatus(value, label, `badge ${badge}`) },
    });
    expect(wrapper.text()).toContain(label);
    expect(wrapper.classes()).toContain(badge);
  });
});