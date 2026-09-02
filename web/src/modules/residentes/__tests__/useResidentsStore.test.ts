import { describe, expect, it, vi, beforeEach } from "vitest";
import { setActivePinia, createPinia } from "pinia";

const listResidents = vi.fn();
const createResident = vi.fn();
const updateResident = vi.fn();
const getResident = vi.fn();
const deleteResident = vi.fn();

vi.mock("../api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
  createResident: (...args: unknown[]) => createResident(...args),
  updateResident: (...args: unknown[]) => updateResident(...args),
  getResident: (...args: unknown[]) => getResident(...args),
  deleteResident: (...args: unknown[]) => deleteResident(...args),
}));

import { useResidentsStore } from "../store";

const sampleResident = {
  id: 1,
  name: "João Silva",
  birth_date: "2000-01-01",
  cpf: null,
  admission_date: "2020-01-01",
  discharge_date: null,
  room: "101",
  status: "active",
  care_status: "stable",
  photo_url: null,
  emergency_contact_name: null,
  emergency_contact_phone: null,
};

describe("useResidentsStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("loadAll populates residents and pagination", async () => {
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });

    const store = useResidentsStore();
    await store.loadAll(1);

    expect(listResidents).toHaveBeenCalledWith(1, { search: undefined });
    expect(store.residents).toHaveLength(1);
    expect(store.residents[0].name).toBe("João Silva");
    expect(store.pagination.total).toBe(1);
    expect(store.loading).toBe(false);
  });

  it("create adds the resident to the list", async () => {
    createResident.mockResolvedValue({ ...sampleResident, id: 2, name: "Maria" });

    const store = useResidentsStore();
    await store.create({
      name: "Maria",
      birth_date: "1990-05-05",
      cpf: null,
      admission_date: "2021-01-01",
      discharge_date: null,
      room: null,
      status: "active",
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });

    expect(createResident).toHaveBeenCalled();
    expect(store.residents).toHaveLength(1);
    expect(store.residents[0].name).toBe("Maria");
  });

  it("update replaces the resident in the list", async () => {
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });
    updateResident.mockResolvedValue({ ...sampleResident, name: "João Atualizado" });

    const store = useResidentsStore();
    await store.loadAll();
    await store.update(1, {
      name: "João Atualizado",
      birth_date: "2000-01-01",
      cpf: null,
      admission_date: "2020-01-01",
      discharge_date: null,
      room: null,
      status: "active",
      emergency_contact_name: null,
      emergency_contact_phone: null,
    });

    expect(updateResident).toHaveBeenCalledWith(1, expect.objectContaining({ name: "João Atualizado" }));
    expect(store.residents[0].name).toBe("João Atualizado");
  });

  it("remove deletes the resident from the list", async () => {
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });
    deleteResident.mockResolvedValue(undefined);

    const store = useResidentsStore();
    await store.loadAll();
    await store.remove(1);

    expect(deleteResident).toHaveBeenCalledWith(1);
    expect(store.residents).toHaveLength(0);
  });

  it("loadOne sets currentResident", async () => {
    getResident.mockResolvedValue(sampleResident);

    const store = useResidentsStore();
    const resident = await store.loadOne(1);

    expect(getResident).toHaveBeenCalledWith(1);
    expect(resident?.id).toBe(1);
    expect(store.currentResident?.id).toBe(1);
  });

  it("fetchActiveCount populates activeCount from total (status=active)", async () => {
    listResidents.mockResolvedValue({
      data: [sampleResident],
      total: 9,
      per_page: 20,
      last_page: 1,
    });

    const store = useResidentsStore();
    await store.fetchActiveCount();

    expect(listResidents).toHaveBeenCalledWith(1, { status: "active" });
    expect(store.activeCount).toBe(9);
    expect(store.activeCountLoading).toBe(false);
    expect(store.activeCountError).toBeNull();
  });

  it("fetchActiveCount handles API failure", async () => {
    listResidents.mockRejectedValue(new Error("boom"));

    const store = useResidentsStore();
    await store.fetchActiveCount();

    expect(store.activeCount).toBeNull();
    expect(store.activeCountError).toBeTruthy();
    expect(store.activeCountLoading).toBe(false);
  });
});
