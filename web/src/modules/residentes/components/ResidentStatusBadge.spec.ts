import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ResidentStatusBadge from "./ResidentStatusBadge.vue";

describe("ResidentStatusBadge", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("translates active to Ativo with badge-success", () => {
    const wrapper = mount(ResidentStatusBadge, { props: { status: "active" } });
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.classes()).toContain("badge-success");
  });

  it("translates discharged to Alta with badge-muted", () => {
    const wrapper = mount(ResidentStatusBadge, {
      props: { status: "discharged" },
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
  ] as const)("translates %s to %s with %s", (status, label, badge) => {
    const wrapper = mount(ResidentStatusBadge, { props: { status } });
    expect(wrapper.text()).toContain(label);
    expect(wrapper.classes()).toContain(badge);
  });
});