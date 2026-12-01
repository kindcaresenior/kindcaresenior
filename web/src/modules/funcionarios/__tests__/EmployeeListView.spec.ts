import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const listEmployees = vi.fn();
const fetchEmployee = vi.fn();
const createEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const deleteEmployeeFn = vi.fn();
const listEmployeePositions = vi.fn();

vi.mock("@/modules/funcionarios/api", () => ({
  listEmployees: (...args: unknown[]) => listEmployees(...args),
  fetchEmployee: (...args: unknown[]) => fetchEmployee(...args),
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  deleteEmployee: (...args: unknown[]) => deleteEmployeeFn(...args),
  listEmployeePositions: (...args: unknown[]) => listEmployeePositions(...args),
}));

vi.mock("@/shared/http", () => ({
  default: {
    get: vi.fn().mockResolvedValue({ data: {} }),
    post: vi.fn().mockResolvedValue({ data: {} }),
    put: vi.fn().mockResolvedValue({ data: {} }),
    delete: vi.fn().mockResolvedValue(undefined),
  },
}));

vi.mock("@/modules/facilities/api", () => ({
  fetchFacilities: () => Promise.resolve([
    { id: 1, name: "Unidade Centro" },
    { id: 2, name: "Unidade Norte" },
  ]),
}));

import EmployeeListView from "../views/EmployeeListView.vue";
import { setUser } from "@/shared/stores/auth";

const makeEmployees = (count: number) =>
  Array.from({ length: count }, (_, i) => ({
    id: i + 1,
    user_id: null,
    name: `Funcionário ${i + 1}`,
    email: `func${i + 1}@test.com`,
    cpf: "52998224725",
    status: i % 3 === 0 ? "inactive" : "active",
    phone: null,
    birth_date: "1990-01-01",
    admission_date: null,
    position: i % 2 === 0 ? { id: 1, name: "Enfermeiro", code: "nurse" } : { id: 2, name: "Cuidador", code: "caregiver" },
    registry: null,
    wing: { id: 1, name: "Ala A", type: "wing", floor: "Térreo", status: "active" },
    access: null,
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
    listEmployeePositions.mockReset();
    listEmployeePositions.mockResolvedValue([
      { id: 2, name: "Enfermeiro", description: null, status: "active" },
      { id: 1, name: "Cuidador", description: null, status: "inactive" },
    ]);
  });

  async function mountPage(employees: unknown[] = makeEmployees(10), facilityId: number | null = 1) {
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
      facility_id: facilityId,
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
    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(10);
    expect(wrapper.find("[data-test='pagination-info']").text()).toContain("de 10 funcionários");
  });

  it("lists employees of the facility the admin picks, starting with their own", async () => {
    const wrapper = await mountPage();
    expect(listEmployees).toHaveBeenCalledWith(1, 1, expect.anything());

    const select = wrapper.get("[data-test='facility-select']");
    expect((select.element as HTMLSelectElement).value).toBe("1");
    await select.setValue("2");
    await flushPromises();

    expect(listEmployees).toHaveBeenLastCalledWith(1, 2, expect.anything());
  });

  it("reloads on the first choice of an admin without a facility", async () => {
    const wrapper = await mountPage(makeEmployees(2), null);
    expect(listEmployees).toHaveBeenCalledTimes(1);

    await wrapper.get("[data-test='facility-select']").setValue("2");
    await flushPromises();

    expect(listEmployees).toHaveBeenCalledTimes(2);
    expect(listEmployees).toHaveBeenLastCalledWith(1, 2, expect.anything());
  });

  it("renders the page header and new-employee button", async () => {
    const wrapper = await mountPage();
    expect(wrapper.text()).toContain("Funcionários");
    expect(wrapper.text()).toContain("Gerencie a equipe da instituição.");
    expect(wrapper.find("[data-test='new-employee']").exists()).toBe(true);
  });

  it("renders position and status badges", async () => {
    const wrapper = await mountPage();
    const firstRow = wrapper.find("[data-test='employee-row']");
    expect(firstRow.text()).toContain("Enfermeiro");
    expect(firstRow.text()).toContain("Inativo");
  });

  it("colors the position badge by code, not by name", async () => {
    const [first] = makeEmployees(1);
    const wrapper = await mountPage([
      { ...first, id: 1, position: { id: 1, name: "Enfermeiro(a)", code: "nurse" } },
      { ...first, id: 2, position: { id: 2, name: "Enfermeiro", code: null } },
    ]);
    const rows = wrapper.findAll("[data-test='employee-row']");
    expect(rows[0]!.get("[data-test='position-badge']").classes()).toContain("badge-success");
    expect(rows[1]!.get("[data-test='position-badge']").classes()).toContain("badge-muted");
  });

  it("renders avatar initials when no photo_url", async () => {
    const wrapper = await mountPage([
      { ...makeEmployees(1)[0], id: 1, name: "Carlos Silva" },
    ]);
    const firstRow = wrapper.find("[data-test='employee-row']");
    expect(firstRow.text()).toContain("CS");
  });

  it("renders avatar image when photo_url is provided", async () => {
    const wrapper = await mountPage([
      {
        ...makeEmployees(1)[0],
        id: 1,
        name: "Carlos Silva",
        photo_url: "https://example.com/photo.jpg",
      },
    ]);
    const img = wrapper.find("[data-test='employee-row'] img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/photo.jpg");
  });

  const lastFilters = () => listEmployees.mock.calls.at(-1)?.[2];
  const typeSearch = async (wrapper: Awaited<ReturnType<typeof mountPage>>, value: string) => {
    await wrapper.find("[data-test='search-input']").setValue(value);
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();
  };

  it("sends the search to the API after the debounce", async () => {
    const wrapper = await mountPage();

    await wrapper.find("[data-test='search-input']").setValue("Carl");
    await wrapper.find("[data-test='search-input']").setValue("Carlos");
    expect(listEmployees).toHaveBeenCalledTimes(1);
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();

    expect(listEmployees).toHaveBeenCalledTimes(2);
    expect(listEmployees).toHaveBeenLastCalledWith(1, 1, expect.objectContaining({ search: "Carlos" }));
  });

  it("filters by status and by the position id from the catalog", async () => {
    const wrapper = await mountPage();
    await wrapper.find("[data-test='filter-btn']").trigger("click");

    const options = wrapper.findAll("[data-test='filter-position'] option").map((option) => option.text());
    expect(options).toEqual(["Todos", "Cuidador", "Enfermeiro"]);
    expect(listEmployeePositions).toHaveBeenCalledWith(false);

    await wrapper.find("[data-test='filter-position']").setValue("2");
    await flushPromises();
    expect(lastFilters()).toEqual({ search: "", status: "", positionId: 2 });

    await wrapper.find("[data-test='filter-status']").setValue("inactive");
    await flushPromises();
    expect(lastFilters()).toEqual({ search: "", status: "inactive", positionId: 2 });
  });

  it("pages through the API and shows the total of the response", async () => {
    const wrapper = await mountPage(makeEmployees(20));
    listEmployees.mockResolvedValue({ data: makeEmployees(5), total: 25, per_page: 20, last_page: 2, current_page: 2 });
    listEmployees.mockResolvedValueOnce({ data: makeEmployees(20), total: 25, per_page: 20, last_page: 2, current_page: 1 });
    await typeSearch(wrapper, "Func");
    expect(wrapper.get("[data-test='pagination-info']").text()).toContain("1 a 20 de 25 funcionários");

    await wrapper.get("[data-test='next-page']").trigger("click");
    await flushPromises();

    expect(listEmployees).toHaveBeenLastCalledWith(2, 1, expect.objectContaining({ search: "Func" }));
    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(5);
    expect(wrapper.get("[data-test='pagination-info']").text()).toContain("21 a 25 de 25 funcionários");
    expect((wrapper.get("[data-test='next-page']").element as HTMLButtonElement).disabled).toBe(true);
  });

  it("goes back to the first page when the search or a filter changes", async () => {
    const wrapper = await mountPage();
    listEmployees.mockResolvedValue({ data: makeEmployees(5), total: 25, per_page: 20, last_page: 2, current_page: 2 });
    await wrapper.get("[data-test='next-page']").trigger("click");
    await flushPromises();

    await typeSearch(wrapper, "Ana");
    expect(listEmployees.mock.calls.at(-1)?.[0]).toBe(1);

    await wrapper.get("[data-test='next-page']").trigger("click");
    await flushPromises();
    await wrapper.find("[data-test='filter-btn']").trigger("click");
    await wrapper.find("[data-test='filter-status']").setValue("active");
    await flushPromises();
    expect(listEmployees.mock.calls.at(-1)?.[0]).toBe(1);
  });

  it("shows the latest search when an older response arrives last", async () => {
    const wrapper = await mountPage();
    let resolveFirst!: (value: unknown) => void;
    listEmployees
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce({
        data: [{ ...makeEmployees(1)[0], id: 2, name: "Bruna Costa" }],
        total: 1, per_page: 20, last_page: 1, current_page: 1,
      });

    await typeSearch(wrapper, "Ana");
    await typeSearch(wrapper, "Bruna");
    resolveFirst({
      data: [{ ...makeEmployees(1)[0], id: 1, name: "Ana Souza" }],
      total: 1, per_page: 20, last_page: 1, current_page: 1,
    });
    await flushPromises();

    expect(wrapper.findAll("[data-test='employee-row']").map((row) => row.text()).join(" ")).toContain("Bruna Costa");
    expect(wrapper.text()).not.toContain("Ana Souza");
  });

  it("shows detail and edit action buttons", async () => {
    const wrapper = await mountPage([{ ...makeEmployees(1)[0], id: 1, name: "Carlos Silva" }]);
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

  it("clears the search and filters from the empty state", async () => {
    const wrapper = await mountPage();
    listEmployees.mockResolvedValueOnce({ data: [], total: 0, per_page: 20, last_page: 1, current_page: 1 });
    await typeSearch(wrapper, "nonexistent");

    expect(wrapper.find("[data-test='clear-filters-empty']").exists()).toBe(true);
    await wrapper.find("[data-test='clear-filters-empty']").trigger("click");
    await new Promise((resolve) => setTimeout(resolve, 350));
    await flushPromises();

    expect(listEmployees).toHaveBeenCalledTimes(3);
    expect(lastFilters()).toEqual({ search: "", status: "", positionId: null });
    expect(wrapper.findAll("[data-test='employee-row']").length).toBe(10);
  });
});