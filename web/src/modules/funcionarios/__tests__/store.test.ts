import { describe, expect, it, beforeEach, vi } from "vitest";
import { setActivePinia, createPinia } from "pinia";
import { useEmployeeStore } from "@/modules/funcionarios";

const listEmployees = vi.fn();
const fetchEmployee = vi.fn();
const createEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const deleteEmployeeFn = vi.fn();

vi.mock("@/modules/funcionarios/api", () => ({
  listEmployees: (...args: unknown[]) => listEmployees(...args),
  fetchEmployee: (...args: unknown[]) => fetchEmployee(...args),
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  deleteEmployee: (...args: unknown[]) => deleteEmployeeFn(...args),
}));

vi.mock("@/shared/http", () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const sampleEmployee: import("@/modules/funcionarios/types").Employee = {
  id: 1,
  user_id: null,
  name: "João Silva",
  email: "joao@test.com",
  cpf: "52998224725",
  status: "active",
  phone: null,
  birth_date: "1990-01-01",
  admission_date: null,
  position: { id: 1, name: "Cuidador" },
  registry: "CBO 5162-10",
  wing: null,
  access: null,
  facility_id: 1,
  photo_url: null,
};

describe("useEmployeeStore", () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.clearAllMocks();
  });

  it("loadAll populates employees and pagination", async () => {
    listEmployees.mockResolvedValue({
      data: [sampleEmployee],
      total: 1,
      per_page: 20,
      last_page: 1,
      current_page: 1,
    });

    const store = useEmployeeStore();
    await store.loadAll(1);

    expect(listEmployees).toHaveBeenCalledWith(1, null, {});
    expect(store.employees).toHaveLength(1);
    expect(store.employees[0].name).toBe("João Silva");
    expect(store.pagination.total).toBe(1);
    expect(store.loading).toBe(false);
    expect(store.error).toBeNull();
  });

  it("loadAll sends the facility chosen by the admin", async () => {
    listEmployees.mockResolvedValue({ data: [], total: 0, per_page: 20, last_page: 1, current_page: 1 });

    const store = useEmployeeStore();
    store.facilityId = 7;
    await store.loadAll();

    expect(listEmployees).toHaveBeenCalledWith(1, 7, {});
  });

  it("loadAll sends the page and filters to the API", async () => {
    listEmployees.mockResolvedValue({ data: [], total: 0, per_page: 20, last_page: 1, current_page: 2 });

    const store = useEmployeeStore();
    await store.loadAll(2, { search: "Maria", status: "active", positionId: 3 });

    expect(listEmployees).toHaveBeenCalledWith(2, null, { search: "Maria", status: "active", positionId: 3 });
    expect(store.pagination.page).toBe(2);
  });

  it("loadAll keeps only the latest response when an older one arrives last", async () => {
    let resolveFirst!: (value: unknown) => void;
    listEmployees
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce({ data: [{ ...sampleEmployee, id: 2, name: "Unidade B" }], total: 1, per_page: 20, last_page: 1, current_page: 1 });

    const store = useEmployeeStore();
    store.facilityId = 1;
    const first = store.loadAll();
    store.facilityId = 2;
    await store.loadAll();
    resolveFirst({ data: [sampleEmployee], total: 1, per_page: 20, last_page: 1, current_page: 1 });
    await first;

    expect(store.employees.map((employee) => employee.name)).toEqual(["Unidade B"]);
    expect(store.loading).toBe(false);
  });

  it("loadAll keeps all employees regardless of position", async () => {
    listEmployees.mockResolvedValue({
      data: [
        sampleEmployee,
        { ...sampleEmployee, id: 2, name: "Maria", position: { id: 2, name: "Enfermeiro" } },
        { ...sampleEmployee, id: 3, name: "Admin", position: { id: 3, name: "Médico" }, access: { id: 9, email: "admin@test.com", role: "admin" } },
        { ...sampleEmployee, id: 4, name: "Sem cargo", position: null },
      ],
      total: 4,
      per_page: 20,
      last_page: 1,
      current_page: 1,
    });

    const store = useEmployeeStore();
    await store.loadAll(1);

    expect(store.employees).toHaveLength(4);
    expect(store.employees.map((e) => e.position?.name ?? null)).toEqual([
      "Cuidador",
      "Enfermeiro",
      "Médico",
      null,
    ]);
  });

  it("loadAll sets error on API failure", async () => {
    listEmployees.mockRejectedValue(new Error("network error"));

    const store = useEmployeeStore();
    await store.loadAll(1);

    expect(store.error).toBeTruthy();
    expect(store.loading).toBe(false);
    expect(store.employees).toHaveLength(0);
  });

  it("loadAll sets loading state correctly", async () => {
    listEmployees.mockImplementation(async () => {
      return { data: [], total: 0, per_page: 20, last_page: 1, current_page: 1 };
    });

    const store = useEmployeeStore();
    expect(store.loading).toBe(false);
    await store.loadAll(1);
    expect(store.loading).toBe(false);
  });

  it("fetchOne loads a single employee", async () => {
    fetchEmployee.mockResolvedValue({
      ...sampleEmployee,
      name: "Maria Santos",
      position: { id: 1, name: "Cuidador" },
    });

    const store = useEmployeeStore();
    const result = await store.fetchOne(1);

    expect(fetchEmployee).toHaveBeenCalledWith(1);
    expect(result.name).toBe("Maria Santos");
    expect(store.currentEmployee?.name).toBe("Maria Santos");
    expect(store.currentEmployee?.position?.name).toBe("Cuidador");
  });

  it("fetchOne sets error on failure", async () => {
    fetchEmployee.mockRejectedValue(new Error("not found"));

    const store = useEmployeeStore();
    await expect(store.fetchOne(999)).rejects.toThrow();
    expect(store.error).toBeTruthy();
    expect(store.loading).toBe(false);
  });

  it("create adds employee to the list", async () => {
    const created = { ...sampleEmployee, id: 2, name: "Pedro Costa" };
    createEmployeeFn.mockResolvedValue(created);

    const store = useEmployeeStore();
    await store.create({
      name: "Pedro Costa",
      email: "pedro@test.com",
      cpf: "52998224725",
      position_id: 1,
    });

    expect(createEmployeeFn).toHaveBeenCalled();
    expect(store.employees).toHaveLength(1);
    expect(store.employees[0].name).toBe("Pedro Costa");
  });

  it("create sets error on failure", async () => {
    createEmployeeFn.mockRejectedValue(new Error("validation error"));

    const store = useEmployeeStore();
    await expect(
      store.create({ name: "X", email: "x@x.com", cpf: "52998224725", position_id: 1 }),
    ).rejects.toThrow();
    expect(store.error).toBeTruthy();
    expect(store.loading).toBe(false);
  });

  it("update replaces the employee in the list", async () => {
    const updated = { ...sampleEmployee, name: "João Atualizado" };
    updateEmployeeFn.mockResolvedValue(updated);

    const store = useEmployeeStore();
    store.employees = [{ ...sampleEmployee }];
    await store.update(1, { name: "João Atualizado" });

    expect(updateEmployeeFn).toHaveBeenCalledWith(1, { name: "João Atualizado" });
    expect(store.employees[0].name).toBe("João Atualizado");
  });

  it("remove deletes the employee from the list", async () => {
    deleteEmployeeFn.mockResolvedValue(undefined);

    const store = useEmployeeStore();
    store.employees = [
      { ...sampleEmployee },
      { ...sampleEmployee, id: 2, name: "Maria" },
    ];
    await store.remove(1);

    expect(deleteEmployeeFn).toHaveBeenCalledWith(1);
    expect(store.employees).toHaveLength(1);
    expect(store.employees[0].name).toBe("Maria");
  });

  it("clearCurrent resets the current employee", () => {
    const store = useEmployeeStore();
    store.currentEmployee = { ...sampleEmployee };

    store.clearCurrent();

    expect(store.currentEmployee).toBeNull();
  });
});