import { describe, expect, it } from "vitest";
import { mount } from "@vue/test-utils";
import RoleSelector from "../components/RoleSelector.vue";

describe("RoleSelector", () => {
  it("shows the title, label and description of each given role", () => {
    const wrapper = mount(RoleSelector, { props: { roles: ["nutritionist", "kitchen"], modelValue: "" } });

    expect(wrapper.find("legend").text()).toBe("Perfil de acesso");
    expect(wrapper.findAll("[data-test='role-option']").map((input) => input.attributes("value"))).toEqual([
      "nutritionist",
      "kitchen",
    ]);
    expect(wrapper.text()).toContain("Nutricionista");
    expect(wrapper.text()).toContain("Acesso à avaliação nutricional, refeições e hidratação.");
    expect(wrapper.text()).toContain("Cozinha");
    expect(wrapper.text()).toContain("Acesso à produção e às informações da cozinha.");
  });

  it("checks the current role", () => {
    const wrapper = mount(RoleSelector, { props: { roles: ["nurse", "caregiver"], modelValue: "caregiver" } });

    const checked = wrapper
      .findAll<HTMLInputElement>("[data-test='role-option']")
      .filter((input) => input.element.checked)
      .map((input) => input.attributes("value"));
    expect(checked).toEqual(["caregiver"]);
  });

  it("emits the chosen role", async () => {
    const wrapper = mount(RoleSelector, { props: { roles: ["nurse", "caregiver"], modelValue: "nurse" } });

    await wrapper.find("[data-test='role-option'][value='caregiver']").trigger("change");

    expect(wrapper.emitted("update:modelValue")).toEqual([["caregiver"]]);
  });
});
