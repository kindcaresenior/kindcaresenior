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

  it("translates discharged to Desligado with badge-muted", () => {
    const wrapper = mount(ResidentStatusBadge, {
      props: { status: "discharged" },
    });
    expect(wrapper.text()).toContain("Desligado");
    expect(wrapper.classes()).toContain("badge-muted");
  });
});
