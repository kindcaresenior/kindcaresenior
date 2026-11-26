import { describe, it, expect } from "vitest";
import { mount } from "@vue/test-utils";
import ResidentDetailHeader from "./ResidentDetailHeader.vue";
import type { ResidentStatus } from "../domain";

describe("ResidentDetailHeader", () => {
  const defaultResident = {
    id: 1,
    name: "Dona Maria da Silva",
    age: 82,
    gender: "Feminino",
    photoUrl: "/avatar.png",
    room: "104",
    admissionDate: "12/03/2021",
    status: {
      value: "active" as const,
      labelKey: "residents.status.active",
      cssClass: "badge badge-success",
    } satisfies ResidentStatus,
    statusLabel: "Ativo",
    careStatus: "stable",
    careStatusLabel: "Estável",
    allergies: ["Penicilina", "Dipirona"],
  };

  it("renders resident basic info, room, admission and badges correctly", () => {
    const wrapper = mount(ResidentDetailHeader, {
      props: {
        resident: defaultResident,
      },
    });

    expect(wrapper.text()).toContain("Dona Maria da Silva");
    expect(wrapper.text()).toContain("82 anos");
    expect(wrapper.text()).toContain("Feminino");
    expect(wrapper.text()).toContain("Quarto 104");
    expect(wrapper.text()).toContain("12/03/2021");
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.text()).toContain("Estável");
    expect(wrapper.text()).toContain("Alergias: Penicilina, Dipirona");
  });

  it("shows the wing only when the resident has one", () => {
    const withWing = mount(ResidentDetailHeader, { props: { resident: { ...defaultResident, wing: "Ala A" } } });
    const withoutWing = mount(ResidentDetailHeader, { props: { resident: defaultResident } });

    expect(withWing.get("[data-test='resident-wing']").text()).toBe("Ala Ala A");
    expect(withoutWing.find("[data-test='resident-wing']").exists()).toBe(false);
  });

  it("emits edit event when clicking the edit button", async () => {
    const wrapper = mount(ResidentDetailHeader, {
      props: {
        resident: defaultResident,
      },
    });

    const editButton = wrapper.find("button");
    expect(editButton.exists()).toBe(true);
    await editButton.trigger("click");

    expect(wrapper.emitted("edit")).toBeTruthy();
    expect(wrapper.emitted("edit")?.length).toBe(1);
  });

  it("hides edit button when showEditButton is false", () => {
    const wrapper = mount(ResidentDetailHeader, {
      props: {
        resident: defaultResident,
        showEditButton: false,
      },
    });

    expect(wrapper.find("button").exists()).toBe(false);
  });

  it("renders navigation slot if provided", () => {
    const wrapper = mount(ResidentDetailHeader, {
      props: {
        resident: defaultResident,
      },
      slots: {
        navigation: "<nav data-test=\"nav-tabs\">Abas</nav>",
      },
    });

    expect(wrapper.find("[data-test=\"nav-tabs\"]").exists()).toBe(true);
    expect(wrapper.text()).toContain("Abas");
  });

  it("does not display allergies section if empty", () => {
    const wrapper = mount(ResidentDetailHeader, {
      props: {
        resident: {
          ...defaultResident,
          allergies: [],
        },
      },
    });

    expect(wrapper.text()).not.toContain("Alergias:");
  });

  it("shows loading and errors instead of an unverified allergy list", async () => {
    const wrapper = mount(ResidentDetailHeader, { props: { resident: defaultResident, allergyLoading: true } });
    expect(wrapper.get("[data-test=allergy-header-loading]").text()).toContain("Verificando alergias");
    expect(wrapper.text()).not.toContain("Alergias: Penicilina");
    await wrapper.setProps({ allergyLoading: false, allergyError: true });
    expect(wrapper.get("[data-test=allergy-header-error]").text()).toContain("Não foi possível verificar as alergias");
    expect(wrapper.text()).not.toContain("Alergias: Penicilina");
  });

});
