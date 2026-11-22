import { describe, expect, it } from "vitest";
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
});
