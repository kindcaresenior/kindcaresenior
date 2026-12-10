import { describe, expect, it, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "../../../shared/stores/auth";
import { setTestLocale } from "../../../test/i18n";
import { DEFAULT_LOCALE } from "../../../i18n";
import ResidentCard from "../components/ResidentCard.vue";

// Critério da TASK-603: trocar o idioma no seletor do topbar tem que repintar a
// tela SEM remontar o componente. Este teste monta uma vez, troca o locale e
// confere que o MESMO nó de DOM passou a renderizar o texto em inglês.
const resident = {
  id: 7,
  name: "Dona Maria da Silva",
  age: 82,
  birth_date: "1944-03-01",
  cpf: null,
  admission_date: "2021-03-01",
  discharge_date: null,
  discharged_at: null,
  room: "104",
  status: {
    value: "active" as const,
    labelKey: "residents.status.active",
    cssClass: "badge badge-success",
  },
  care_status: {
    value: "stable" as const,
    labelKey: "residents.careStatus.stable",
    cssClass: "badge badge-success",
  },
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
  getDaysSinceAdmission: () => 100,
  getFullStatusKey: () => "residents.status.active",
  getCareStatusKey: () => "residents.careStatus.stable",
  wing: null,
  getInitials: () => "DS",
  isActive: () => true,
};

const mountCard = (overrides: Partial<typeof resident> = {}) =>
  mount(ResidentCard, {
    props: { resident: { ...resident, ...overrides } },
    global: {
      plugins: [createPinia()],
      stubs: {
        RouterLink: {
          props: ["to"],
          template: "<a href=\"#\"><slot /></a>",
        },
      },
    },
  });

describe("troca de idioma sem remount (módulo residentes)", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    setTestLocale(DEFAULT_LOCALE);
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  it("repinta o card do PT-BR para o EN sem remontar o componente", async () => {
    const wrapper = mountCard();
    const rootBefore = wrapper.element;

    expect(wrapper.text()).toContain("82 anos");
    expect(wrapper.text()).toContain("Qto 104");
    expect(wrapper.text()).toContain("Ficha");
    expect(wrapper.text()).toContain("Ativo");
    // 01/03/2021 em PT-BR
    expect(wrapper.text()).toContain("01/03/2021");

    setTestLocale("en");
    await nextTick();

    // O mesmo elemento continua na tela: o que reagiu foi a tradução, não o mount.
    expect(wrapper.element.isSameNode(rootBefore)).toBe(true);
    expect(wrapper.text()).toContain("82 years old");
    expect(wrapper.text()).toContain("Room 104");
    expect(wrapper.text()).toContain("Record");
    expect(wrapper.text()).toContain("Active");
    // Mesma data, formato do idioma ativo: 03/01/2021 em EN.
    expect(wrapper.text()).toContain("03/01/2021");
    expect(wrapper.text()).not.toContain("82 anos");
  });

  it("pluraliza a idade de verdade: 1 ano em PT-BR e 1 year old em EN", async () => {
    const wrapper = mountCard({ age: 1 });

    expect(wrapper.text()).toContain("1 ano");
    expect(wrapper.text()).not.toContain("1 anos");

    setTestLocale("en");
    await nextTick();

    expect(wrapper.text()).toContain("1 year old");
  });
});