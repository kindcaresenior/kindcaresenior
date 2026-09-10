import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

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
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue(undefined),
  },
}));

import EmployeeListView from "../views/EmployeeListView.vue";
import { setUser } from "@/shared/stores/auth";

const makeEmployees = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    name: `Funcionário ${i + 1}`,
    email: `func${i + 1}@test.com`,
    role: i % 2 === 0 ? "nurse" : "caregiver",
    status: i % 3 === 0 ? "inactive" : "active",
    phone: null,
    birth_date: "1990-01-01",
    facility_id: 1,
    photo_url: null,
  }));

describe("EmployeeListView", () => {
  beforeEach(() => {
    listEmployees.mockReset();
    fetchEmployee.mockReset();
    createEmployeeFn.mockReset();
    updateEmployeeFn.mockReset();
    deleteEmployeeFn.mockReset();
  });

  async function mountPage(employees: unknown[] = makeEmployees(10)) {
    const pinia = createPinia();
    setActivePinia(pinia);
    listEmployees.mockResolvedValue({
      data: employees,
      total: employees.length,
      per_page: 20,
      last_page: 1,
      current_page: 1,
    });
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
    const wrapper = mount(EmployeeListView, {
      global: {
        plugins: [pinia],
        stubs: {
          RouterLink: {
            template: "<a><slot /></a>",
            props: ["to"],
          },
        },
      },
    });
    await flushPromises();
    return wrapper;
  }

  it("loads and lists employees from the store", async () => {
    const wrapper = await mountPage();
    expect(listEmployees).toHaveBeenCalledTimes(1);
    expect(wrapper.find("[data-test='employee-table']").exists()).toBe(true);
    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(8);
    expect(wrapper.find("[data-test='pagination-info']").text()).toContain("de 10 funcionários");
  });

  it("renders the page header and new-employee button", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Funcionários");
    expect(wrapper.text()).toContain("Gerencie a equipe da instituição.");
    expect(wrapper.find("[data-test='new-employee']").exists()).toBe(true);
  });

  it("renders role and status badges", async () => {
    const wrapper = await mountPage();
    const firstRow = wrapper.find("[data-test='employee-row']");
    expect(firstRow.text()).toContain("Enfermeiro");
    expect(firstRow.text()).toContain("Inativo");
  });

  it("renders avatar initials when no photo_url", async () => {
    const wrapper = await mountPage([
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
    ]);
    const firstRow = wrapper.find("[data-test='employee-row']");
    expect(firstRow.text()).toContain("CS");
  });

  it("renders avatar image when photo_url is provided", async () => {
    const wrapper = await mountPage([
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: "https://example.com/photo.jpg" },
    ]);
    const img = wrapper.find("[data-test='employee-row'] img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/photo.jpg");
  });

  it("filters employees via the search input (client-side, debounced)", async () => {
    const employees = [
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
      { id: 2, name: "Ana Paula", email: "ana@test.com", role: "caregiver", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
      { id: 3, name: "Beto Lima", email: "beto@test.com", role: "nurse", status: "inactive", phone: null, birth_date: "", facility_id: 1, photo_url: null },
    ];
    const wrapper = await mountPage(employees);

    await wrapper.find("[data-test='search-input']").setValue("Carlos");
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();

    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(1);
    expect(wrapper.text()).toContain("Carlos Silva");
  });

  it("filters employees by role", async () => {
    const employees = [
      { id: 1, name: "Enfermeiro 1", email: "e1@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
      { id: 2, name: "Cuidador 1", email: "c1@test.com", role: "caregiver", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
      { id: 3, name: "Enfermeiro 2", email: "e2@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
    ];
    const wrapper = await mountPage(employees);

    await wrapper.find("[data-test='filter-btn']").trigger("click");
    await wrapper.find("[data-test='filter-role']").setValue("nurse");
    await flushPromises();

    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(2);
  });

  it("shows detail and edit action buttons", async () => {
    const wrapper = await mountPage([
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
    ]);
    expect(wrapper.find("[data-test='detail-employee-1']").exists()).toBe(true);
    expect(wrapper.find("[data-test='edit-employee-1']").exists()).toBe(true);
  });

  it("disables the previous button on the first page", async () => {
    const wrapper = await mountPage();
    const prev = wrapper.find("[data-test='prev-page']");
    expect((prev.element as HTMLButtonElement).disabled).toBe(true);
  });

  it("does not render table for non-admin users", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    listEmployees.mockResolvedValue({ data: [], total: 0, per_page: 20, last_page: 1, current_page: 1 });
    setUser({
      id: 2,
      name: "Nurse",
      email: "nurse@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const wrapper = mount(EmployeeListView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.find("[data-test='employee-table']").exists()).toBe(false);
    expect(wrapper.text()).toContain("Sem permissão");
  });

  it("clears filters via empty state button", async () => {
    const employees = [
      { id: 1, name: "Carlos Silva", email: "carlos@test.com", role: "nurse", status: "active", phone: null, birth_date: "", facility_id: 1, photo_url: null },
    ];
    const wrapper = await mountPage(employees);

    await wrapper.find("[data-test='search-input']").setValue("nonexistent");
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();

    expect(wrapper.find("[data-test='clear-filters-empty']").exists()).toBe(true);
    await wrapper.find("[data-test='clear-filters-empty']").trigger("click");
    await flushPromises();

    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(1);
  });
});