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

vi.mock("../mappers/resident.mapper", () => ({
  fromApiResident: vi.fn((apiResident) => ({
    ...apiResident,
    age: 25,
    getDaysSinceAdmission: () => 100,
    getFullStatusKey: () => `residents.status.${apiResident.status}`,
    getCareStatusKey: () => "residents.careStatus.stable",
    getInitials: () => "JS",
    isActive: () => apiResident.status === "active",
    status: {
      value: apiResident.status,
      labelKey: `residents.status.${apiResident.status}`,
      cssClass: "badge badge-success",
    },
    care_status: {
      value: apiResident.care_status,
      labelKey: "residents.careStatus.stable",
      cssClass: "badge badge-success",
    },
  })),
  toApiPayload: vi.fn((model) => ({
    name: model.name,
    birth_date: model.birth_date,
    cpf: model.cpf,
    admission_date: model.admission_date,
    room: model.room,
    status: model.status.value,
    care_status: model.care_status.value,
    emergency_contact_name: model.emergency_contact_name,
    emergency_contact_phone: model.emergency_contact_phone,
    discharge_date: model.discharge_date,
  })),
}));

import { useResidentsStore } from "../store";

const sampleApiResident = {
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
      data: [sampleApiResident],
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

  it("ignores an older response that arrives after the latest search", async () => {
    let resolveOld!: (value: unknown) => void;
    listResidents.mockImplementationOnce(() => new Promise((resolve) => { resolveOld = resolve; }));
    listResidents.mockResolvedValueOnce({ data: [{ ...sampleApiResident, id: 2 }], total: 1, per_page: 20, last_page: 1, current_page: 1 });
    const store = useResidentsStore();
    const oldRequest = store.loadAll(2);
    await store.loadAll(1, "Maria");
    resolveOld({ data: [sampleApiResident], total: 21, per_page: 20, last_page: 2, current_page: 2 });
    await oldRequest;
    expect(store.residents[0].id).toBe(2);
    expect(store.pagination.page).toBe(1);
    expect(store.loading).toBe(false);
  });

  it("reloads the last valid page when concurrent deletions empty the requested page", async () => {
    listResidents.mockResolvedValueOnce({ data: [], total: 19, per_page: 20, last_page: 1, current_page: 2 });
    listResidents.mockResolvedValueOnce({ data: [sampleApiResident], total: 19, per_page: 20, last_page: 1, current_page: 1 });
    const store = useResidentsStore();
    await store.loadAll(2, "João", { status: "active" });
    expect(listResidents).toHaveBeenLastCalledWith(1, { search: "João", status: "active" });
    expect(store.pagination.page).toBe(1);
    expect(store.residents).toHaveLength(1);
  });

  it("create adds the resident to the list", async () => {
    const createdApiResident = { ...sampleApiResident, id: 2, name: "Maria" };
    createResident.mockResolvedValue(createdApiResident);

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
      data: [sampleApiResident],
      total: 1,
      per_page: 20,
      last_page: 1,
    });
    const updatedApiResident = { ...sampleApiResident, name: "João Atualizado" };
    updateResident.mockResolvedValue(updatedApiResident);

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
      data: [sampleApiResident],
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
    getResident.mockResolvedValue(sampleApiResident);

    const store = useResidentsStore();
    const resident = await store.loadOne(1);

    expect(getResident).toHaveBeenCalledWith(1);
    expect(resident?.id).toBe(1);
    expect(store.currentResident?.id).toBe(1);
  });

  it("fetchActiveCount populates activeCount from total (status=active)", async () => {
    listResidents.mockResolvedValue({
      data: [sampleApiResident],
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