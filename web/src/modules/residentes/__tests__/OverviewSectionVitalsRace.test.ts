// Screen-level test: late `/vital-signs/latest` responses from a previous
// resident must never reach the card (real store, mocked API).
import { beforeEach, describe, expect, it, vi } from "vitest";
import { flushPromises, mount } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { ref } from "vue";

const getLatest = vi.fn();
vi.mock("@/modules/vital-signs/api", () => ({
  getLatestVitalSigns: (...args: unknown[]) => getLatest(...args),
}));

vi.mock("@/modules/health-records", () => ({
  useHealthRecordsStore: () => ({
    records: ref([]),
    loading: ref(false),
    error: ref(null),
    loadAll: vi.fn().mockResolvedValue(undefined),
  }),
}));
vi.mock("@/modules/allergies", () => ({
  useResidentAllergies: () => ({ allergies: ref([]), loading: ref(false), error: ref(null) }),
}));
vi.mock("../store", () => ({ useResidentsStore: () => ({ currentResident: null }) }));

import OverviewSection from "../views/sections/OverviewSection.vue";

const measurement = (heart_rate: number) => ({
  nursing_note_id: 1,
  measured_at: "2024-01-14T08:30:00",
  systolic_pressure: null,
  diastolic_pressure: null,
  heart_rate,
  temperature: null,
  oxygen_saturation: null,
  respiratory_rate: null,
  blood_glucose: null,
});

const deferred = <T>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

describe("OverviewSection vital signs: out-of-order responses", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    getLatest.mockReset();
  });

  it("shows the current resident's data when the previous resident's response arrives last", async () => {
    const first = deferred<ReturnType<typeof measurement>>();
    const second = deferred<ReturnType<typeof measurement>>();
    getLatest.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const a = mount(OverviewSection, { props: { residentId: 1 } });
    await flushPromises();
    expect(a.find("[data-test='overview-vitals-loading']").exists()).toBe(true);
    a.unmount();

    // The detail view remounts the section (`:key="residentId"`) when the resident changes.
    const b = mount(OverviewSection, { props: { residentId: 2 } });
    await flushPromises();
    second.resolve(measurement(80));
    await flushPromises();
    first.resolve(measurement(60));
    await flushPromises();

    expect(getLatest).toHaveBeenNthCalledWith(1, 1);
    expect(getLatest).toHaveBeenNthCalledWith(2, 2);
    expect(b.get("[data-test='vital-item-heart_rate']").text()).toContain("80");
    expect(b.text()).not.toContain("60 bpm");
  });

  it("keeps the loading state (not 'no records') while the current resident's response is pending", async () => {
    const first = deferred<ReturnType<typeof measurement>>();
    getLatest.mockReturnValueOnce(first.promise);
    const wrapper = mount(OverviewSection, { props: { residentId: 1 } });
    await flushPromises();
    expect(wrapper.text()).not.toContain("Nenhuma aferição");
    first.resolve(measurement(70));
    await flushPromises();
    expect(wrapper.find("[data-test='vital-item-heart_rate']").exists()).toBe(true);
  });

  it("a failed request shows the failure with retry, then recovers", async () => {
    getLatest.mockRejectedValueOnce(new Error("boom")).mockResolvedValueOnce(null);
    const wrapper = mount(OverviewSection, { props: { residentId: 1 } });
    await flushPromises();
    expect(wrapper.find("[data-test='overview-vitals-error']").exists()).toBe(true);
    expect(wrapper.text()).not.toContain("Nenhuma aferição");
    await wrapper.get("[data-test='overview-vitals-retry']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='overview-vitals-empty']").exists()).toBe(true);
  });
});
