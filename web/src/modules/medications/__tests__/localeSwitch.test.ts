import { describe, expect, it, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
import { nextTick } from "vue";
import { setTestLocale } from "../../../test/i18n";
import { DEFAULT_LOCALE } from "../../../i18n";
import MedicationScheduleCard from "../views/components/MedicationScheduleCard.vue";
import type { MedicationSchedule } from "../api";

// Critério da TASK-604: trocar o idioma no seletor do topbar tem que repintar a
// tela SEM remontar o componente. Este teste monta uma vez, troca o locale e
// confere que o MESMO nó de DOM passou a renderizar o texto em inglês — o
// `value` cru do status (`pending`) continua vindo da API, só o rótulo muda.
const schedules: MedicationSchedule[] = [
  {
    id: 1,
    prescription_id: 10,
    resident_id: 20,
    medication_id: 30, dose_quantity: null,
    scheduled_at: "2026-03-04T08:30:00",
    status: "pending",
    administered_at: null,
    administered_by: null,
    notes: null,
    created_at: "2026-03-01T12:00:00",
    updated_at: "2026-03-01T12:00:00",
    resident: { id: 20, name: "Dona Maria da Silva", room: "104" },
    medication: { id: 30, name: "Losartana 50mg" } as never,
  },
];

const mountCard = () =>
  mount(MedicationScheduleCard, {
    props: { schedules, canConfirm: true },
  });

describe("troca de idioma sem remount (módulo medications)", () => {
  beforeEach(() => {
    setTestLocale(DEFAULT_LOCALE);
  });

  it("repinta o card de PT-BR para EN sem remontar o componente", async () => {
    const wrapper = mountCard();
    const rootBefore = wrapper.element;

    expect(wrapper.text()).toContain("Agendamentos do dia");
    expect(wrapper.text()).toContain("Manhã");
    expect(wrapper.text()).toContain("Residente");
    expect(wrapper.text()).toContain("Medicamento");
    expect(wrapper.text()).toContain("Ações");
    expect(wrapper.text()).toContain("Dona Maria da Silva");
    expect(wrapper.text()).toContain("Losartana 50mg");
    expect(wrapper.text()).toContain("Pendente");
    expect(wrapper.text()).toContain("08:30");

    setTestLocale("en");
    await nextTick();

    // O mesmo elemento continua na tela: o que reagiu foi a tradução, não o mount.
    expect(wrapper.element.isSameNode(rootBefore)).toBe(true);
    expect(wrapper.text()).toContain("Day's schedules");
    expect(wrapper.text()).toContain("Morning");
    expect(wrapper.text()).toContain("Resident");
    expect(wrapper.text()).toContain("Medication");
    expect(wrapper.text()).toContain("Actions");
    // Dado vindo da API não é traduzido: o nome do residente é o mesmo.
    expect(wrapper.text()).toContain("Dona Maria da Silva");
    // O `value` cru do status (pending) nunca vaza para a tela.
    expect(wrapper.text()).toContain("Pending");
    expect(wrapper.text()).not.toContain("pending");
    expect(wrapper.text()).not.toContain("Agendamentos do dia");
    expect(wrapper.text()).not.toContain("Pendente");
  });

  it("troca o rótulo do status sem reescrever o value cru da API", async () => {
    const wrapper = mountCard();

    expect(wrapper.get("[data-test=\"schedule-item\"]").text()).toContain("Pendente");

    setTestLocale("en");
    await nextTick();

    expect(wrapper.get("[data-test=\"schedule-item\"]").text()).toContain("Pending");
  });
});