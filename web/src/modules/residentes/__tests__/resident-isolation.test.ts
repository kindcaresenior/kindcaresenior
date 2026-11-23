import { beforeEach, describe, expect, it, vi } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const api = vi.hoisted(() => ({
  getResident: vi.fn(),
  listAllergies: vi.fn(),
  addAllergy: vi.fn(),
  listHealthRecords: vi.fn(),
  listNursingNotes: vi.fn(),
  createNursingNote: vi.fn(),
  listPrescriptions: vi.fn(),
  listMedicationSchedules: vi.fn(),
  listMedications: vi.fn(),
  updateMedicationSchedule: vi.fn(),
}));
vi.mock("@/modules/residentes/api", () => ({ ...api }));
vi.mock("@/modules/allergies/api", () => ({ ...api }));
vi.mock("@/modules/health-records/api", () => ({ ...api }));
vi.mock("@/modules/nursing-notes/api", () => ({ ...api }));
vi.mock("@/modules/prescriptions/api", () => ({ ...api }));
vi.mock("@/modules/residentes/mappers/resident.mapper", () => ({
  fromApiResident: (value: unknown) => value,
}));
import { useResidentsStore } from "../store";
import { useAllergiesStore } from "@/modules/allergies/store";
import { useHealthRecordsStore } from "@/modules/health-records/store";
import { useNursingNotesStore } from "@/modules/nursing-notes/store";
import { usePrescriptionsStore } from "@/modules/prescriptions/store";

function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}
const page = (items: unknown[], currentPage = 1, lastPage = 1) => ({
  items,
  meta: { currentPage, lastPage, total: items.length },
});

describe("resident isolation", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
  });
  it("keeps the latest resident identity after an old response", async () => {
    const store = useResidentsStore();
    const first = deferred();
    api.getResident.mockReturnValueOnce(first.promise).mockResolvedValueOnce({ id: 2 });
    const old = store.loadOne(1);
    await store.loadOne(2);
    first.resolve({ id: 1 });
    await old;
    expect(store.currentResident?.id).toBe(2);
  });
  it("clears allergies on switch and ignores an old failure", async () => {
    const store = useAllergiesStore();
    const first = deferred();
    api.listAllergies
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce([{ id: 2, name: "B" }]);
    const old = store.loadAll(1);
    store.setResident(2);
    expect(store.allergies).toEqual([]);
    expect(store.loading).toBe(true);
    await store.loadAll(2);
    first.reject(new Error("old"));
    await old;
    expect(store.allergies.map((a) => a.name)).toEqual(["B"]);
    expect(store.error).toBeNull();
  });
  it("does not add a completed allergy write to the next resident", async () => {
    const store = useAllergiesStore();
    store.setResident(1);
    const write = deferred();
    api.addAllergy.mockReturnValue(write.promise);
    const pending = store.add(1, {} as never);
    store.setResident(2);
    write.resolve({ id: 1 });
    await pending;
    expect(store.allergies).toEqual([]);
    expect(store.residentId).toBe(2);
    expect(store.loading).toBe(true);
  });
  it("discards a previous resident health response", async () => {
    const store = useHealthRecordsStore();
    const first = deferred();
    api.listHealthRecords.mockReturnValueOnce(first.promise).mockResolvedValueOnce([{ id: 2 }]);
    const old = store.loadAll(1);
    await store.loadAll(2);
    first.resolve([{ id: 1 }]);
    await old;
    expect(store.records.map((record) => record.id)).toEqual([2]);
  });
  it("discards load-more and writes from the previous resident", async () => {
    const store = useNursingNotesStore();
    api.listNursingNotes.mockResolvedValueOnce(page([{ id: 1 }], 1, 2));
    await store.loadAll(1);
    const more = deferred();
    const write = deferred();
    api.listNursingNotes.mockReturnValueOnce(more.promise).mockResolvedValueOnce(page([{ id: 2 }]));
    api.createNursingNote.mockReturnValue(write.promise);
    const old = store.loadMore();
    const pending = store.create(1, {} as never);
    await store.loadAll(2);
    more.resolve(page([{ id: 3 }], 2, 2));
    write.resolve({ id: 4 });
    await old;
    await pending;
    expect(store.notes.map((note) => note.id)).toEqual([2]);
    expect(store.loadingMore).toBe(false);
  });
  it("discards old prescriptions and refuses a dose from another resident", async () => {
    const store = usePrescriptionsStore();
    const first = deferred();
    api.listPrescriptions
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce([{ id: 2, resident_id: 2 }]);
    api.listMedicationSchedules.mockResolvedValue([]);
    api.listMedications.mockResolvedValue([]);
    const old = store.loadAll(1);
    await store.loadAll(2);
    first.resolve([{ id: 1, resident_id: 1 }]);
    await old;
    expect(store.prescriptions.map((item) => item.id)).toEqual([2]);
    await store.confirmSchedule(123);
    expect(api.updateMedicationSchedule).not.toHaveBeenCalled();
  });
  it("clears a cancelled load-more indicator when reloading the same resident", async () => {
    const store = useNursingNotesStore();
    api.listNursingNotes.mockResolvedValueOnce(page([{ id: 1 }], 1, 2));
    await store.loadAll(1);
    const more = deferred();
    api.listNursingNotes.mockReturnValueOnce(more.promise).mockResolvedValueOnce(page([{ id: 2 }]));
    const old = store.loadMore();
    await store.loadAll(1);
    more.resolve(page([{ id: 3 }], 2, 2));
    await old;
    expect(store.loadingMore).toBe(false);
    expect(store.notes.map((note) => note.id)).toEqual([2]);
  });
  it("keeps a dose pending across resident switches until its request completes", async () => {
    const store = usePrescriptionsStore();
    const dose = { id: 10, resident_id: 1 } as never;
    store.setResident(1);
    store.schedules = [dose];
    const write = deferred();
    api.updateMedicationSchedule.mockReturnValue(write.promise);
    const pending = store.confirmSchedule(10);
    store.setResident(2);
    store.setResident(1);
    store.schedules = [dose];
    await store.confirmSchedule(10);
    expect(api.updateMedicationSchedule).toHaveBeenCalledTimes(1);
    expect(store.pendingAdministrationIds).toEqual([10]);
    write.resolve({ id: 10, resident_id: 1 });
    await pending;
    expect(store.pendingAdministrationIds).toEqual([]);
  });

  it("keeps the allergy read pending when a write fails first", async () => {
    const store = useAllergiesStore();
    const read = deferred();
    api.listAllergies.mockReturnValue(read.promise);
    api.addAllergy.mockRejectedValue(new Error("write failed"));
    const pending = store.loadAll(1);
    await expect(store.add(1, {} as never)).rejects.toThrow();
    expect(store.readLoading).toBe(true);
    expect(store.loadedResidentId).toBeNull();
    expect(store.readError).toBeNull();
    read.resolve([{ id: 1, name: "Known" }]);
    await pending;
    expect(store.readLoading).toBe(false);
    expect(store.loadedResidentId).toBe(1);
  });

  it("clears the identity loading state when clearCurrent cancels a read", async () => {
    const store = useResidentsStore();
    const read = deferred();
    api.getResident.mockReturnValue(read.promise);
    const pending = store.loadOne(1);
    store.clearCurrent();
    expect(store.loading).toBe(false);
    read.resolve({ id: 1 });
    await pending;
    expect(store.currentResident).toBeNull();
    expect(store.loading).toBe(false);
  });

  it("refreshes allergies when a write succeeds before the initial read finishes", async () => {
    const store = useAllergiesStore();
    const oldRead = deferred();
    api.listAllergies
      .mockReturnValueOnce(oldRead.promise)
      .mockResolvedValueOnce([{ id: 2, name: "New" }]);
    api.addAllergy.mockResolvedValue({ id: 2, name: "New" });
    const pending = store.loadAll(1);
    await store.add(1, {} as never);
    oldRead.resolve([{ id: 1, name: "Old" }]);
    await pending;
    await vi.waitFor(() => expect(store.loadedResidentId).toBe(1));
    expect(store.allergies.map((item) => item.name)).toEqual(["New"]);
  });
});
