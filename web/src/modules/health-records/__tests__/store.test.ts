import { describe, expect, it, vi, beforeEach } from "vitest";
import { createPinia, setActivePinia } from "pinia";

const listHealthRecords = vi.fn();
const createHealthRecord = vi.fn();
const updateHealthRecord = vi.fn();
const deleteHealthRecord = vi.fn();

vi.mock("../api", () => ({
  listHealthRecords: (...args: unknown[]) => listHealthRecords(...args),
  createHealthRecord: (...args: unknown[]) => createHealthRecord(...args),
  updateHealthRecord: (...args: unknown[]) => updateHealthRecord(...args),
  deleteHealthRecord: (...args: unknown[]) => deleteHealthRecord(...args),
}));

import { useHealthRecordsStore } from "../store";

describe("useHealthRecordsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    listHealthRecords.mockReset();
    createHealthRecord.mockReset();
    updateHealthRecord.mockReset();
    deleteHealthRecord.mockReset();
  });

  it("loadAll populates records from API", async () => {
    const store = useHealthRecordsStore();
    listHealthRecords.mockResolvedValue([
      {
        id: 1,
        resident_id: 1,
        author_id: 1,
        condition: "Hipertensão",
        description: "Controlada com medicação",
        diagnosed_at: "2023-01-15",
        status: "active",
        created_at: "2023-01-15T10:00:00Z",
        updated_at: "2023-01-15T10:00:00Z",
      },
    ]);

    await store.loadAll(1);
    expect(store.records).toHaveLength(1);
    expect(store.records[0].condition).toBe("Hipertensão");
    expect(store.loading).toBe(false);
  });

  it("create unshifts new record", async () => {
    const store = useHealthRecordsStore();
    createHealthRecord.mockResolvedValue({
      id: 2,
      resident_id: 1,
      author_id: 1,
      condition: "Diabetes",
      description: null,
      diagnosed_at: "2023-06-01",
      status: "active",
      created_at: "2023-06-01T10:00:00Z",
      updated_at: "2023-06-01T10:00:00Z",
    });

    await store.create(1, { condition: "Diabetes", description: null, diagnosed_at: "2023-06-01", status: "active" });
    expect(store.records).toHaveLength(1);
    expect(store.records[0].condition).toBe("Diabetes");
  });

  it("update replaces record in state", async () => {
    const store = useHealthRecordsStore();
    store.setResident(1);
    store.records = [
      { id: 1, resident_id: 1, author_id: 1, category: "diagnosis", condition: "Hipertensão", description: "Antiga", diagnosed_at: "2023-01-15", status: "active", created_at: "", updated_at: "" },
    ];
    updateHealthRecord.mockResolvedValue({
      id: 1,
      resident_id: 1,
      author_id: 1,
      condition: "Hipertensão",
      description: "Atualizada",
      diagnosed_at: "2023-01-15",
      status: "resolved",
      created_at: "2023-01-15T10:00:00Z",
      updated_at: "2023-06-15T10:00:00Z",
    });

    await store.update(1, 1, { condition: "Hipertensão", description: "Atualizada", diagnosed_at: "2023-01-15", status: "resolved" });
    expect(store.records[0].description).toBe("Atualizada");
    expect(store.records[0].status).toBe("resolved");
  });

  it("remove filters out the record", async () => {
    const store = useHealthRecordsStore();
    store.setResident(1);
    store.records = [
      { id: 1, resident_id: 1, author_id: 1, category: "diagnosis", condition: "Hipertensão", description: "Controlada", diagnosed_at: "2023-01-15", status: "active", created_at: "", updated_at: "" },
    ];
    deleteHealthRecord.mockResolvedValue(undefined);

    await store.remove(1, 1);
    expect(store.records).toHaveLength(0);
  });
});