import { describe, it, expect, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import ResidentEmptyState from "./ResidentEmptyState.vue";
import { setUser } from "@/shared/stores/auth";

const mountComponent = () => mount(ResidentEmptyState);

describe("ResidentEmptyState", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
  });

  it("renders the title and description", () => {
    const wrapper = mountComponent();
    expect(wrapper.text()).toContain("Nenhum residente cadastrado");
    expect(wrapper.text()).toContain(
      "Comece adicionando seu primeiro residente"
    );
  });

  it("emits the add event when the CTA button is clicked", async () => {
    setUser({
      id: 1,
      name: "Admin",
      email: "a@a.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    const wrapper = mountComponent();
    const button = wrapper.find("button");
    expect(button.exists()).toBe(true);
    await button.trigger("click");
    expect(wrapper.emitted("add")).toHaveLength(1);
  });

  it("hides the CTA button for caregiver role", () => {
    setUser({
      id: 2,
      name: "Care",
      email: "c@c.com",
      facility_id: 1,
      status: "active",
      roles: ["caregiver"],
    });
    const wrapper = mountComponent();
    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("shows a clear action for filtered results without offering creation", async () => {
    const wrapper = mount(ResidentEmptyState, { props: { filtered: true } });
    expect(wrapper.text()).toContain("Nenhum residente encontrado");
    expect(wrapper.text()).not.toContain("Adicionar Primeiro Residente");
    await wrapper.get("button").trigger("click");
    expect(wrapper.emitted("clear")).toHaveLength(1);
  });

});
