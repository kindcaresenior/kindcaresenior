import { describe, expect, it, vi } from "vitest";
import { mount } from "@vue/test-utils";
import MedicationScheduleCard from "../MedicationScheduleCard.vue";
import type { MedicationSchedule } from "../../../api";

// Local-time ISO strings (no "Z"): the shift is computed from the browser's clock.
function schedule(
  id: number,
  localTime: string,
  status: string,
  resident = `Resident ${id}`,
): MedicationSchedule {
  return {
    id,
    prescription_id: 1,
    resident_id: id,
    medication_id: 1,
    dose_quantity: 1,
    scheduled_at: `2026-11-21T${localTime}:00`,
    administrable_at: "2000-01-01T00:00:00Z",
    status,
    administered_at: null,
    administered_by: null,
    notes: null,
    created_at: "",
    updated_at: "",
    resident: { id, name: resident },
    medication: { id: 1, name: "Dipirona" },
  } as unknown as MedicationSchedule;
}

const schedules = [
  schedule(1, "08:00", "pending"),
  schedule(2, "14:00", "late"),
  schedule(3, "21:00", "administered"),
  schedule(4, "22:00", "cancelled"),
];

function mountCard(canConfirm = true) {
  return mount(MedicationScheduleCard, {
    props: { schedules, canConfirm },
    global: { stubs: { RouterLink: true } },
  });
}

describe("MedicationScheduleCard", () => {
  it("opens on 'Todos' and lists doses from every shift", () => {
    const wrapper = mountCard();
    expect(wrapper.find("[data-test='shift-all']").text()).toBe("Todos");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(4);
    expect(wrapper.find("[data-test='schedules-empty']").exists()).toBe(false);
  });

  it("filters by shift and returns to all", async () => {
    const wrapper = mountCard();
    await wrapper.find("[data-test='shift-tarde']").trigger("click");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(1);
    await wrapper.find("[data-test='shift-noite']").trigger("click");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(2);
    await wrapper.find("[data-test='shift-all']").trigger("click");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(4);
  });

  it("keeps the search working inside 'Todos' and inside a shift", async () => {
    const wrapper = mountCard();
    await wrapper.find("[data-test='agenda-search']").setValue("resident 2");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(1);
    await wrapper.find("[data-test='shift-manha']").trigger("click");
    expect(wrapper.findAll("[data-test='schedule-item']")).toHaveLength(0);
    expect(wrapper.find("[data-test='schedules-empty']").exists()).toBe(true);
  });

  it("shows the confirm button for pending and late only", () => {
    const wrapper = mountCard();
    expect(wrapper.find("[data-test='btn-confirm-schedule-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-confirm-schedule-2']").exists()).toBe(true);
    expect(wrapper.find("[data-test='btn-confirm-schedule-3']").exists()).toBe(false);
    expect(wrapper.find("[data-test='btn-confirm-schedule-4']").exists()).toBe(false);
  });

  it("hides the confirm button when the role cannot confirm", () => {
    const wrapper = mountCard(false);
    expect(wrapper.find("[data-test^='btn-confirm-schedule-']").exists()).toBe(false);
  });

  it("emits confirm for a late dose", async () => {
    const wrapper = mountCard();
    await wrapper.find("[data-test='btn-confirm-schedule-2']").trigger("click");
    expect(wrapper.emitted("confirm")?.[0]?.[0]).toMatchObject({ id: 2 });
  });

  it("separates the medication name from the prescription dosage", () => {
    const dose = {
      ...schedules[0]!,
      prescription: { id: 1, dosage: "2 comprimidos", route: "oral" },
    } as unknown as MedicationSchedule;
    const wrapper = mount(MedicationScheduleCard, {
      props: { schedules: [dose], canConfirm: true },
      global: { stubs: { RouterLink: true } },
    });

    const dosage = wrapper
      .findAll("span")
      .filter((span) => span.text() === "2 comprimidos");
    // desktop table and mobile list both render the dosage with a left gap
    expect(dosage.length).toBeGreaterThanOrEqual(2);
    expect(dosage.every((span) => span.classes().includes("ml-1"))).toBe(true);
  });

  describe("administration window", () => {
    const mountDose = (administrable_at?: string) => {
      const dose = { ...schedules[0]!, administrable_at } as MedicationSchedule;
      return mount(MedicationScheduleCard, {
        props: { schedules: [dose], canConfirm: true },
        global: { stubs: { RouterLink: true } },
      });
    };

    it("only disables the button, with no message, before the window opens", () => {
      const wrapper = mountDose("2999-01-01T00:00:00Z");
      const buttons = wrapper.findAll("[data-test='btn-confirm-schedule-1']");
      expect(buttons).toHaveLength(2);
      expect(buttons.every((b) => b.attributes("disabled") !== undefined)).toBe(true);
      expect(wrapper.text()).not.toContain("janela de aplicação");
    });

    it("does not block the button when administrable_at is missing", () => {
      const wrapper = mountDose(undefined);
      const buttons = wrapper.findAll("[data-test='btn-confirm-schedule-1']");
      expect(buttons.every((b) => b.attributes("disabled") === undefined)).toBe(true);
    });

    it("enables confirmation exactly when the window opens, without polling", async () => {
      vi.useFakeTimers();
      try {
        vi.setSystemTime(new Date("2026-11-22T10:00:00Z"));
        const wrapper = mountDose("2026-11-22T10:05:00Z");
        const button = () => wrapper.get("[data-test='btn-confirm-schedule-1']");
        expect(button().attributes("disabled")).toBeDefined();
        expect(vi.getTimerCount()).toBe(1);

        await vi.advanceTimersByTimeAsync(4 * 60 * 1000);
        expect(button().attributes("disabled")).toBeDefined();

        await vi.advanceTimersByTimeAsync(60 * 1000 + 300);
        expect(button().attributes("disabled")).toBeUndefined();
        expect(vi.getTimerCount()).toBe(0);
        wrapper.unmount();
      } finally {
        vi.useRealTimers();
      }
    });

    it("re-reads the clock when the tab becomes visible again", async () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      try {
        vi.setSystemTime(new Date("2026-11-22T10:00:00Z"));
        const wrapper = mountDose("2026-11-22T10:05:00Z");
        const button = () => wrapper.get("[data-test='btn-confirm-schedule-1']");
        expect(button().attributes("disabled")).toBeDefined();

        // Background tab: the timer never fired, but time moved on.
        vi.setSystemTime(new Date("2026-11-22T10:10:00Z"));
        document.dispatchEvent(new Event("visibilitychange"));
        await wrapper.vm.$nextTick();
        expect(button().attributes("disabled")).toBeUndefined();
        wrapper.unmount();
      } finally {
        vi.useRealTimers();
      }
    });
  });
});
