import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const createEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const fetchEmployeeFn = vi.fn();
const listEmployeesFn = vi.fn();
const deleteEmployeeFn = vi.fn();
const push = vi.fn();
const toastPush = vi.fn();

vi.mock("@/modules/funcionarios/api", () => ({
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  fetchEmployee: (...args: unknown[]) => fetchEmployeeFn(...args),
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

import EmployeeFormView from "../views/EmployeeFormView.vue";

const adminUser = {
  id: 1,
  name: "Admin",
  email: "admin@test.com",
  facility_id: 1,
  status: "active",
  roles: ["admin"],
};

describe("EmployeeFormView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    routeParams.id = undefined;
    setUser(adminUser);
  });

  function mountForm() {
    return mount(EmployeeFormView, {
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

  /* ---------- Create mode ---------- */

  it("calls create with the expected payload and redirects on success", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();

    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-password']").setValue("secret123");
    await wrapper.find("[data-test='input-role']").setValue("nurse");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Maria Silva",
        email: "maria@test.com",
        password: "secret123",
        role: "nurse",
        status: "active",
      }),
    );
    expect(toastPush).toHaveBeenCalledWith(
      "Funcionário cadastrado com sucesso.",
      "success",
    );
    expect(push).toHaveBeenCalledWith({ name: "funcionarios-list" });
  });

  it("does not include password in the payload when editing", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({
      id: 5,
      name: "Carlos",
      email: "carlos@test.com",
      role: "caregiver",
      status: "active",
      phone: null,
      birth_date: "1985-01-01T00:00:00.000000Z",
      facility_id: 1,
      photo_url: null,
    });
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(updateEmployeeFn).toHaveBeenCalledWith(
      5,
      expect.objectContaining({ name: "Carlos" }),
    );
    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).not.toHaveProperty("password");
  });

  /* ---------- Validation ---------- */

  it("shows client-side validation errors when submitting empty form", async () => {
    const wrapper = mountForm();

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Nome é obrigatório.");
    expect(wrapper.text()).toContain("Email é obrigatório.");
    expect(wrapper.text()).toContain("Senha é obrigatória.");
    expect(createEmployeeFn).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows email format validation error", async () => {
    const wrapper = mountForm();

    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("invalid-email");
    await wrapper.find("[data-test='input-password']").setValue("pass123");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Email inválido.");
    expect(createEmployeeFn).not.toHaveBeenCalled();
  });

  /* ---------- Edit mode ---------- */

  it("loads employee data into the form when editing", async () => {
    routeParams.id = "3";
    fetchEmployeeFn.mockResolvedValue({
      id: 3,
      name: "Ana Paula",
      email: "ana@test.com",
      role: "caregiver",
      status: "active",
      phone: "(11) 99999-9999",
      birth_date: "1990-05-15T00:00:00.000000Z",
      facility_id: 1,
      photo_url: "https://example.com/ana.jpg",
    });

    const wrapper = mountForm();
    await flushPromises();

    expect(fetchEmployeeFn).toHaveBeenCalledWith(3);
    expect((wrapper.find("[data-test='input-name']").element as HTMLInputElement).value).toBe("Ana Paula");
    expect((wrapper.find("[data-test='input-email']").element as HTMLInputElement).value).toBe("ana@test.com");
    expect((wrapper.find("[data-test='input-role']").element as HTMLSelectElement).value).toBe("caregiver");
    expect((wrapper.find("[data-test='input-phone']").element as HTMLInputElement).value).toBe("(11) 99999-9999");
    expect((wrapper.find("[data-test='input-birth-date']").element as HTMLInputElement).value).toBe("1990-05-15");
    expect((wrapper.find("[data-test='input-photo-url']").element as HTMLInputElement).value).toBe("https://example.com/ana.jpg");
  });

  it("does not show the password field in edit mode", async () => {
    routeParams.id = "3";
    fetchEmployeeFn.mockResolvedValue({
      id: 3,
      name: "Ana",
      email: "ana@test.com",
      role: "nurse",
      status: "active",
      phone: null,
      birth_date: null,
      facility_id: 1,
      photo_url: null,
    });

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='input-password']").exists()).toBe(false);
  });

  it("shows the password field in create mode", async () => {
    const wrapper = mountForm();
    expect(wrapper.find("[data-test='input-password']").exists()).toBe(true);
  });

  /* ---------- API validation errors ---------- */

  it("shows API field-level validation errors", async () => {
    createEmployeeFn.mockRejectedValue({
      response: {
        data: {
          message: "Validation failed",
          errors: { email: ["The email has already been taken."] },
        },
      },
    });

    const wrapper = mountForm();

    await wrapper.find("[data-test='input-name']").setValue("Test User");
    await wrapper.find("[data-test='input-email']").setValue("taken@test.com");
    await wrapper.find("[data-test='input-password']").setValue("pass123");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("The email has already been taken.");
    expect(push).not.toHaveBeenCalled();
    expect(wrapper.find("form").exists()).toBe(true);
  });

  /* ---------- Cancel ---------- */

  it("navigates to the list when cancel is clicked", async () => {
    const wrapper = mountForm();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(push).toHaveBeenCalledWith({ name: "funcionarios-list" });
  });

  /* ---------- Heading ---------- */

  it("shows 'Novo Funcionário' heading in create mode", async () => {
    const wrapper = mountForm();
    expect(wrapper.text()).toContain("Novo Funcionário");
  });

  it("shows 'Editar Funcionário' heading in edit mode", async () => {
    routeParams.id = "3";
    fetchEmployeeFn.mockResolvedValue({
      id: 3,
      name: "Ana",
      email: "ana@test.com",
      role: "nurse",
      status: "active",
      phone: null,
      birth_date: null,
      facility_id: 1,
      photo_url: null,
    });

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Editar Funcionário");
  });
});
