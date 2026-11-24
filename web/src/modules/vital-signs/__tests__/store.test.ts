import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const getLatest = vi.fn();
vi.mock("../api", () => ({ getLatestVitalSigns: (...args: unknown[]) => getLatest(...args) }));

import { useVitalSignsStore } from "../store";

const sample = (heart_rate: number) => ({
  nursing_note_id: 1,
  measured_at: "2026-06-10T10:00:00Z",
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
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe("useVitalSignsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    getLatest.mockReset();
  });

  it("starts idle, loads, and exposes the latest measurement", async () => {
    const store = useVitalSignsStore();
    expect(store.status).toBe("idle");
    getLatest.mockResolvedValue(sample(72));
    const pending = store.load(5);
    expect(store.status).toBe("loading");
    expect(store.residentId).toBe(5);
    await pending;
    expect(store.status).toBe("ready");
    expect(store.latest?.heart_rate).toBe(72);
  });

  it("keeps 'loaded with no measurement' (null) distinct from loading and error", async () => {
    const store = useVitalSignsStore();
    getLatest.mockResolvedValue(null);
    await store.load(5);
    expect(store.status).toBe("ready");
    expect(store.latest).toBeNull();
  });

  it("goes to error (never to an empty ready) when the request fails", async () => {
    const store = useVitalSignsStore();
    getLatest.mockRejectedValue(new Error("boom"));
    await store.load(5);
    expect(store.status).toBe("error");
    expect(store.error).toBeTruthy();
    expect(store.latest).toBeNull();
  });

  it("discards a late response from the previous resident", async () => {
    const store = useVitalSignsStore();
    const first = deferred<ReturnType<typeof sample>>();
    const second = deferred<ReturnType<typeof sample>>();
    getLatest.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);

    const loadA = store.load(1);
    const loadB = store.load(2);
    second.resolve(sample(80));
    await loadB;
    first.resolve(sample(60));
    await loadA;

    expect(store.residentId).toBe(2);
    expect(store.latest?.heart_rate).toBe(80);
    expect(store.status).toBe("ready");
  });

  it("discards a late error from the previous resident", async () => {
    const store = useVitalSignsStore();
    const first = deferred<ReturnType<typeof sample>>();
    getLatest.mockReturnValueOnce(first.promise).mockResolvedValueOnce(sample(80));
    const loadA = store.load(1);
    await store.load(2);
    first.reject(new Error("late"));
    await loadA;
    expect(store.status).toBe("ready");
    expect(store.error).toBeNull();
  });

  it("discards an older read of the same resident", async () => {
    const store = useVitalSignsStore();
    const older = deferred<ReturnType<typeof sample>>();
    getLatest.mockReturnValueOnce(older.promise).mockResolvedValueOnce(sample(90));
    const first = store.load(1);
    await store.load(1);
    older.resolve(sample(10));
    await first;
    expect(store.latest?.heart_rate).toBe(90);
  });

  it("setResident clears the previous resident's data", async () => {
    const store = useVitalSignsStore();
    getLatest.mockResolvedValue(sample(72));
    await store.load(1);
    store.setResident(2);
    expect(store.latest).toBeNull();
    expect(store.status).toBe("idle");
  });

  it("refresh reloads only after a first read", async () => {
    const store = useVitalSignsStore();
    store.setResident(1);
    await store.refresh();
    expect(getLatest).not.toHaveBeenCalled();

    getLatest.mockResolvedValue(sample(72));
    await store.load(1);
    getLatest.mockResolvedValue(sample(75));
    await store.refresh();
    expect(getLatest).toHaveBeenCalledTimes(2);
    expect(store.latest?.heart_rate).toBe(75);
  });
});
