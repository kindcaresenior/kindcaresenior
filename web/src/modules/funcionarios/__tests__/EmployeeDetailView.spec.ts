import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const fetchEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const createEmployeeFn = vi.fn();
const listEmployeesFn = vi.fn();
const deleteEmployeeFn = vi.fn();
const push = vi.fn();
const toastPush = vi.fn();

vi.mock("@/modules/funcionarios/api", () => ({
  fetchEmployee: (...args: unknown[]) => fetchEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  listEmployees: (...args: unknown[]) => listEmployeesFn(...args),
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

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
  useRoute: () => ({ params: routeParams }),
}));

vi.mock("@/shared/composables/useToast", () => ({
  useToast: () => ({ push: toastPush }),
}));

const routeParams: { id?: string } = {};

import EmployeeDetailView from "../views/EmployeeDetailView.vue";

const baseEmployee = {
  id: 7,
  name: "Carlos Silva",
  email: "carlos@test.com",
  role: "nurse",
  status: "active",
  phone: "(11) 98765-4321",
  birth_date: "1985-04-12",
  facility_id: 1,
  photo_url: null,
  created_at: "2024-01-15T10:00:00.000000Z",
  updated_at: "2024-06-01T09:30:00.000000Z",
};

describe("EmployeeDetailView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    routeParams.id = "7";
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  function mountPage(employee: unknown = baseEmployee) {
    fetchEmployeeFn.mockResolvedValue(employee);
    return mount(EmployeeDetailView, {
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
  }

  it("loads the employee via fetchOne and renders the fields", async () => {
    const wrapper = mountPage();
    await flushPromises();

    expect(fetchEmployeeFn).toHaveBeenCalledWith(7);
    expect(wrapper.text()).toContain("Carlos Silva");
    expect(wrapper.find("[data-test='employee-email']").text()).toBe("carlos@test.com");
    expect(wrapper.find("[data-test='employee-phone']").text()).toBe("(11) 98765-4321");
    expect(wrapper.find("[data-test='employee-birth-date']").text()).toContain("12/04/1985");
    expect(wrapper.text()).toContain("Enfermeiro");
    expect(wrapper.text()).toContain("Ativo");
  });

  it("renders role and status badges", async () => {
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.find("[data-test='role-badge']").exists()).toBe(true);
    expect(wrapper.find("[data-test='status-badge']").text()).toContain("Ativo");
  });

  it("renders avatar initials when there is no photo_url", async () => {
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain("CS");
    expect(wrapper.find("[data-test='employee-detail'] img").exists()).toBe(false);
  });

  it("renders avatar image when photo_url is provided", async () => {
    const wrapper = mountPage({ ...baseEmployee, photo_url: "https://example.com/photo.jpg" });
    await flushPromises();

    const img = wrapper.find("[data-test='employee-detail'] img");
    expect(img.exists()).toBe(true);
    expect(img.attributes("src")).toBe("https://example.com/photo.jpg");
  });

  it("renders created_at and updated_at dates", async () => {
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.find("[data-test='employee-created-at']").text()).toContain("15/01/2024");
    expect(wrapper.find("[data-test='employee-updated-at']").text()).toContain("01/06/2024");
  });

  it("edit button navigates to the edit route with the employee id", async () => {
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.find("[data-test='edit-employee']").trigger("click");
    await flushPromises();

    expect(push).toHaveBeenCalledWith({ name: "funcionarios-edit", params: { id: 7 } });
  });

  it("does not show the edit button for non-admin users", async () => {
    setUser({
      id: 2,
      name: "Nurse",
      email: "nurse@test.com",
      facility_id: 1,
      status: "active",
      roles: ["nurse"],
    });
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.find("[data-test='edit-employee']").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Ações Rápidas");
  });

  it("toggles an active employee to inactive via store.update", async () => {
    updateEmployeeFn.mockResolvedValue({ ...baseEmployee, status: "inactive" });
    const wrapper = mountPage();
    await flushPromises();

    expect(wrapper.text()).toContain("Desativar");
    await wrapper.find("[data-test='toggle-status-active']").trigger("click");
    await flushPromises();

    expect(updateEmployeeFn).toHaveBeenCalledWith(7, { status: "inactive" });
    expect(toastPush).toHaveBeenCalledWith("Funcionário desativado.", "success");
    expect(wrapper.find("[data-test='status-badge']").text()).toContain("Inativo");
    expect(wrapper.find("[data-test='toggle-status-inactive']").exists()).toBe(true);
    expect(wrapper.text()).toContain("Ativar");
  });

  it("toggles an inactive employee to active via store.update", async () => {
    updateEmployeeFn.mockResolvedValue({ ...baseEmployee, status: "active" });
    const wrapper = mountPage({ ...baseEmployee, status: "inactive" });
    await flushPromises();

    expect(wrapper.text()).toContain("Ativar");
    await wrapper.find("[data-test='toggle-status-inactive']").trigger("click");
    await flushPromises();

    expect(updateEmployeeFn).toHaveBeenCalledWith(7, { status: "active" });
    expect(toastPush).toHaveBeenCalledWith("Funcionário ativado.", "success");
    expect(wrapper.find("[data-test='status-badge']").text()).toContain("Ativo");
  });

  it("shows an error message and retry button when loading fails", async () => {
    fetchEmployeeFn.mockRejectedValue({ message: "Network error" });
    const wrapper = mount(EmployeeDetailView, {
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

    expect(wrapper.text()).toContain("Funcionário não encontrado.");
    expect(wrapper.find("[data-test='employee-name']").exists()).toBe(false);
    expect(wrapper.text()).toContain("Tentar novamente");
  });

  it("shows a toast error when the status toggle fails", async () => {
    updateEmployeeFn.mockRejectedValue({ response: { data: { message: "Falha na API" } } });
    const wrapper = mountPage();
    await flushPromises();

    await wrapper.find("[data-test='toggle-status-active']").trigger("click");
    await flushPromises();

    expect(toastPush).toHaveBeenCalledWith("Falha na API", "error");
    expect(wrapper.find("[data-test='status-badge']").text()).toContain("Ativo");
  });
});