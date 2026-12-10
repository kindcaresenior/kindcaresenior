import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const createEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const fetchEmployeeFn = vi.fn();
const listEmployeesFn = vi.fn();
const deleteEmployeeFn = vi.fn();
const updateEmployeePhotoFn = vi.fn();
const deleteEmployeePhotoFn = vi.fn();
const listEmployeePositionsFn = vi.fn();
const listWingsFn = vi.fn();
const createWingFn = vi.fn();
const push = vi.fn();
const toastPush = vi.fn();

vi.mock("@/modules/wings/api", () => ({
  listWings: (...args: unknown[]) => listWingsFn(...args),
  createWing: (...args: unknown[]) => createWingFn(...args),
}));

vi.mock("@/modules/funcionarios/api", () => ({
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  fetchEmployee: (...args: unknown[]) => fetchEmployeeFn(...args),
  listEmployees: (...args: unknown[]) => listEmployeesFn(...args),
  deleteEmployee: (...args: unknown[]) => deleteEmployeeFn(...args),
  updateEmployeePhoto: (...args: unknown[]) => updateEmployeePhotoFn(...args),
  deleteEmployeePhoto: (...args: unknown[]) => deleteEmployeePhotoFn(...args),
  listEmployeePositions: (...args: unknown[]) => listEmployeePositionsFn(...args),
}));

vi.mock("@/modules/facilities/api", () => ({
  fetchFacilities: () => Promise.resolve([
    { id: 1, name: "Unidade Centro" },
    { id: 2, name: "Unidade Norte" },
  ]),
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

const positions = [
  { id: 1, name: "Cuidador", description: null, status: "active" },
  { id: 2, name: "Enfermeiro", description: null, status: "active" },
];

const wings = [
  { id: 1, name: "Ala A", description: null, floor: "Térreo", type: "wing", status: "active" },
  { id: 2, name: "Posto Central", description: null, floor: null, type: "care_station", status: "active" },
];

const employeeWithData = {
  id: 5,
  user_id: 20,
  name: "Carlos",
  email: "carlos@test.com",
  cpf: "52998224725",
  status: "active",
  phone: "(11) 99999-9999",
  birth_date: "1985-01-01T00:00:00.000000Z",
  admission_date: "2024-03-01",
  position: { id: 1, name: "Cuidador" },
  registry: "CBO 5162-10",
  wing: { id: 1, name: "Ala A", type: "wing", floor: "Térreo", status: "active" },
  access: { id: 20, email: "carlos@test.com", role: "caregiver", status: "active" },
  facility_id: 1,
  photo_url: "https://example.com/carlos.jpg",
};

const employeeWithoutAccess = {
  id: 6,
  user_id: null,
  name: "Sem Acesso",
  email: "sem.acesso@test.com",
  cpf: "52998224725",
  status: "active",
  phone: null,
  birth_date: "1980-05-22T00:00:00.000000Z",
  admission_date: "2023-01-10",
  position: { id: 1, name: "Cuidador" },
  registry: null,
  wing: null,
  access: null,
  facility_id: 1,
  photo_url: null,
};

const employeeWithDisabledAccess = {
  ...employeeWithData,
  user_id: 21,
  access: { id: 21, email: "carlos@test.com", role: "caregiver", status: "inactive" },
};

describe("EmployeeFormView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    routeParams.id = undefined;
    setUser(adminUser);
    listEmployeePositionsFn.mockResolvedValue(positions);
    listWingsFn.mockResolvedValue(wings);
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

  it("loads position and wing catalogs on mount", async () => {
    const wrapper = mountForm();
    await flushPromises();

    expect(listEmployeePositionsFn).toHaveBeenCalledWith(true);
    expect(listWingsFn).toHaveBeenCalled();
    const wingOptions = wrapper.findAll("[data-test='input-wing'] option");
    expect(wingOptions).toHaveLength(3);
  });

  it("calls create with the expected payload when access is enabled", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("2");
    await wrapper.find("[data-test='input-status']").setValue("active");
    await wrapper.find("[data-test='input-registry']").setValue("CBO 2235");
    await wrapper.find("[data-test='input-wing']").setValue("1");

    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.get("input[type='radio'][value='nurse']").setValue(true);
    await wrapper.find("[data-test='input-password']").setValue("secret123");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalledWith(
      expect.objectContaining({
        name: "Maria Silva",
        email: "maria@test.com",
        cpf: "52998224725",
        position_id: 2,
        status: "active",
        registry: "CBO 2235",
        wing_id: 1,
        birth_date: "1988-08-15",
        access_enabled: true,
        role: "nurse",
        password: "secret123",
      }),
    );
    expect(toastPush).toHaveBeenCalledWith("Funcionário cadastrado com sucesso.", "success");
    expect(push).toHaveBeenCalledWith({ name: "funcionarios-list" });
  });

  async function fillNewEmployee(wrapper: ReturnType<typeof mountForm>) {
    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
  }

  it("sends the e-mail invitation instead of a password", async () => {
    setUser({ ...adminUser, features: { invitations: true } });
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });
    const wrapper = mountForm();
    await flushPromises();
    await fillNewEmployee(wrapper);
    await wrapper.find("[data-test='input-password']").setValue("secret123");

    await wrapper.find("[data-test='input-send-invitation']").setValue(true);

    expect(wrapper.find("[data-test='password-block']").exists()).toBe(false);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    const payload = createEmployeeFn.mock.calls[0][0];
    expect(payload.send_invitation).toBe(true);
    expect(payload).not.toHaveProperty("password");
  });

  it("disables the invitation while the installation has it off", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await fillNewEmployee(wrapper);

    expect(wrapper.find("[data-test='input-send-invitation']").attributes("disabled")).toBeDefined();
    expect(wrapper.text()).toContain("O convite por e-mail não está ativo nesta instalação.");
  });

  it("says no invitation is sent when linking an existing user", async () => {
    setUser({ ...adminUser, features: { invitations: true } });
    createEmployeeFn.mockRejectedValueOnce({
      response: { status: 409, data: { user: { id: 5, name: "Maria", roles: ["nurse"] } } },
    });
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });
    const wrapper = mountForm();
    await flushPromises();
    await fillNewEmployee(wrapper);
    await wrapper.find("[data-test='input-send-invitation']").setValue(true);
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(document.body.textContent + wrapper.text()).toContain("Nenhum convite será enviado");
    const confirm = wrapper.find("[data-test='btn-confirm-link']").exists()
      ? wrapper.find("[data-test='btn-confirm-link']").element
      : document.querySelector("[data-test='btn-confirm-link']")!;
    (confirm as HTMLButtonElement).click();
    await flushPromises();

    expect(createEmployeeFn.mock.calls[1][0]).not.toHaveProperty("send_invitation");
  });

  it("calls create without access fields when access is not enabled", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = createEmployeeFn.mock.calls[0][0];
    expect(payload).not.toHaveProperty("access_enabled");
    expect(payload).not.toHaveProperty("password");
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("wing_id");
  });

  it("masks the CPF input to the 000.000.000-00 format", async () => {
    const wrapper = mountForm();
    await flushPromises();

    const cpfInput = wrapper.find("[data-test='input-cpf']");
    await cpfInput.setValue("12345678901");
    expect((cpfInput.element as HTMLInputElement).value).toBe("123.456.789-01");
  });

  it("uploads the pending photo after creating the employee", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");

    const file = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    Object.defineProperty(wrapper.find("#photoFileInput").element, "files", {
      value: [file],
    });
    await wrapper.find("#photoFileInput").trigger("change");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(updateEmployeePhotoFn).toHaveBeenCalledWith(10, file);
    expect(push).toHaveBeenCalledWith({ name: "funcionarios-list" });
  });

  /* ---------- Wing modal ---------- */

  it("creates a wing from the modal and selects it automatically", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });
    createWingFn.mockResolvedValue({
      id: 7,
      name: "Ala D",
      description: null,
      floor: "1º Andar",
      type: "wing",
      status: "active",
    });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-new-wing']").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test='modal-wing']").exists()).toBe(true);

    await wrapper.find("[data-test='input-wing-name']").setValue("Ala D");
    await wrapper.find("[data-test='input-wing-floor']").setValue("1º Andar");
    await wrapper.find("[data-test='input-wing-type']").setValue("wing");
    await wrapper.find("[data-test='btn-save-wing']").trigger("click");
    await flushPromises();

    expect(createWingFn).toHaveBeenCalledWith({
      name: "Ala D",
      description: null,
      floor: "1º Andar",
      type: "wing",
      facility_id: 1,
    });
    expect(toastPush).toHaveBeenCalledWith("Ala cadastrada com sucesso.", "success");
    expect(wrapper.find("[data-test='modal-wing']").exists()).toBe(false);
  });

  /* ---------- Edit mode ---------- */

  it("lets the admin pick the facility, starting with their own", async () => {
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();
    await flushPromises();

    const select = wrapper.get("[data-test='facility-select']");
    expect((select.element as HTMLSelectElement).value).toBe("1");
    await select.setValue("2");

    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn.mock.calls[0][0]).toHaveProperty("facility_id", 2);
  });

  it("loads the employee facility when editing", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, facility_id: 2 });
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    expect((wrapper.get("[data-test='facility-select']").element as HTMLSelectElement).value).toBe("2");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).toHaveProperty("facility_id", 2);
  });

  it("reloads the wings of the chosen facility and clears the wing", async () => {
    const northWings = [{ id: 9, name: "Ala Norte", description: null, floor: null, type: "wing", status: "active" }];
    listWingsFn.mockImplementation((facilityId?: number | null) => Promise.resolve(facilityId === 2 ? northWings : wings));
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-wing']").setValue("1");
    await wrapper.get("[data-test='facility-select']").setValue("2");
    await flushPromises();

    expect(listWingsFn).toHaveBeenLastCalledWith(2);
    expect((wrapper.find("[data-test='input-wing']").element as HTMLSelectElement).value).toBe("");
    expect(wrapper.findAll("[data-test='input-wing'] option").map((o) => o.text())).toContain("Ala Norte");
    expect(wrapper.find("[data-test='btn-new-wing']").exists()).toBe(true);
  });

  it("puts the new wing button below the field on mobile and beside it from sm", async () => {
    const wrapper = mountForm();
    await flushPromises();

    const row = wrapper.get("[data-test='wing-field-row']");
    expect(row.classes()).toEqual(expect.arrayContaining(["flex-col", "items-start", "sm:flex-row", "sm:items-center"]));
    expect(row.find("[data-test='btn-new-wing']").exists()).toBe(true);

    await row.get("[data-test='btn-new-wing']").trigger("click");
    await flushPromises();
    expect(wrapper.find("[data-test='modal-wing']").exists()).toBe(true);
  });

  it("shows the short catalog title and the form facility in the wing modal", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("[data-test='facility-select']").setValue("2");
    await flushPromises();

    await wrapper.get("[data-test='btn-new-wing']").trigger("click");
    await flushPromises();

    expect(wrapper.text()).toContain("Nova ala ou posto");
    const modalFacility = wrapper.get("[data-test='modal-wing'] [data-test='facility-select']");
    expect((modalFacility.element as HTMLSelectElement).value).toBe("2");
    expect(modalFacility.attributes("disabled")).toBeDefined();
    expect(wrapper.get("[data-test='modal-wing'] label[for='wing_name']").text()).toContain("Nome");
  });

  it("creates the wing in the facility of the form and selects it", async () => {
    listWingsFn.mockImplementation((facilityId?: number | null) => Promise.resolve(facilityId === 2 ? [] : wings));
    createWingFn.mockResolvedValue({ id: 12, name: "Ala Norte", description: null, floor: null, type: "wing", status: "active" });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.get("[data-test='facility-select']").setValue("2");
    await flushPromises();

    await wrapper.get("[data-test='btn-new-wing']").trigger("click");
    await wrapper.get("[data-test='input-wing-name']").setValue("Ala Norte");
    await wrapper.get("[data-test='btn-save-wing']").trigger("click");
    await flushPromises();

    expect(createWingFn).toHaveBeenCalledWith(expect.objectContaining({ name: "Ala Norte", facility_id: 2 }));
    expect((wrapper.get("[data-test='input-wing']").element as HTMLSelectElement).value).toBe("12");
  });

  it("asks an admin without a facility to choose one before creating a wing", async () => {
    setUser({ ...adminUser, facility_id: null });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='btn-new-wing']").trigger("click");
    await wrapper.get("[data-test='input-wing-name']").setValue("Ala Sem Unidade");
    await flushPromises();

    expect(wrapper.get("[data-test='wing-facility-hint']").text()).toBe(
      "Selecione a unidade no formulário antes de criar a ala.",
    );
    expect(wrapper.get("[data-test='btn-save-wing']").attributes("disabled")).toBeDefined();
    await wrapper.get("[data-test='btn-save-wing']").trigger("click");
    await flushPromises();
    expect(createWingFn).not.toHaveBeenCalled();
  });

  it("loads the wings of the employee facility when editing", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, facility_id: 2, wing: { id: 9, name: "Ala Norte", type: "wing", floor: null, status: "active" } });
    listWingsFn.mockImplementation((facilityId?: number | null) =>
      Promise.resolve(facilityId === 2 ? [{ id: 9, name: "Ala Norte", description: null, floor: null, type: "wing", status: "active" }] : wings),
    );
    const wrapper = mountForm();
    await flushPromises();

    expect(listWingsFn).toHaveBeenLastCalledWith(2);
    expect((wrapper.find("[data-test='input-wing']").element as HTMLSelectElement).value).toBe("9");
  });

  it("creates a wing without facility_id for a nurse", async () => {
    setUser({ ...adminUser, roles: ["nurse"] });
    createWingFn.mockResolvedValue({ id: 13, name: "Ala E", description: null, floor: null, type: "wing", status: "active" });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='btn-new-wing']").trigger("click");
    await wrapper.get("[data-test='input-wing-name']").setValue("Ala E");
    await wrapper.get("[data-test='btn-save-wing']").trigger("click");
    await flushPromises();

    expect(createWingFn.mock.calls[0][0]).not.toHaveProperty("facility_id");
  });

  it("hides the facility field from a nurse and does not send it", async () => {
    setUser({ ...adminUser, roles: ["nurse"] });
    createEmployeeFn.mockResolvedValue({ id: 10, name: "Maria" });

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='facility-select']").exists()).toBe(false);
    await wrapper.find("[data-test='input-name']").setValue("Maria Silva");
    await wrapper.find("[data-test='input-email']").setValue("maria@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn.mock.calls[0][0]).not.toHaveProperty("facility_id");
  });

  it("loads employee data into the form when editing", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    expect(fetchEmployeeFn).toHaveBeenCalledWith(5);
    expect((wrapper.find("[data-test='input-name']").element as HTMLInputElement).value).toBe("Carlos");
    expect((wrapper.find("[data-test='input-cpf']").element as HTMLInputElement).value).toBe("529.982.247-25");
    expect((wrapper.find("[data-test='input-position']").element as HTMLSelectElement).value).toBe("1");
    expect((wrapper.find("[data-test='input-wing']").element as HTMLSelectElement).value).toBe("1");
    expect((wrapper.find("[data-test='input-access-enabled']").element as HTMLInputElement).checked).toBe(true);
    expect((wrapper.get("input[type='radio'][value='caregiver']").element as HTMLInputElement).checked).toBe(true);
    expect(wrapper.find("img").attributes("src")).toBe("https://example.com/carlos.jpg");
  });

  it("preserves the nutritionist role when saving an employee", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, access: { ...employeeWithData.access, role: "nutritionist" } });
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();
    expect((wrapper.get("input[type='radio'][value='nutritionist']").element as HTMLInputElement).checked).toBe(true);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).toHaveProperty("access_enabled", true);
    expect(updateEmployeeFn.mock.calls[0][1]).not.toHaveProperty("role");
  });

  it("keeps a linked user without a role when the profile is not touched", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, access: { ...employeeWithData.access, role: null } });
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();

    const checked = wrapper
      .findAll<HTMLInputElement>("[data-test='role-option']")
      .filter((input) => input.element.checked);
    expect(wrapper.findAll("[data-test='role-option']")).toHaveLength(6);
    expect(checked).toHaveLength(0);

    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).toHaveProperty("access_enabled", true);
    expect(updateEmployeeFn.mock.calls[0][1]).not.toHaveProperty("role");
  });

  it("sends the role picked for a linked user without a role", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, access: { ...employeeWithData.access, role: null } });
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='role-option'][value='nutritionist']").trigger("change");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).toHaveProperty("role", "nutritionist");
  });

  it("sends the new role when the admin changes the role of a linked user", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.get("[data-test='role-option'][value='kitchen']").trigger("change");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).toHaveProperty("role", "kitchen");
  });

  it("shows the role read-only while access is disabled and saves only the deactivation", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithDisabledAccess);
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='role-option']").exists()).toBe(false);
    expect(wrapper.get("[data-test='access-role-readonly']").text()).toContain("Cuidador");

    await wrapper.find("form").trigger("submit");
    await flushPromises();
    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("access_enabled", false);
    expect(payload).not.toHaveProperty("role");
  });

  it("sends the new role together with access when access is turned back on", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithDisabledAccess);
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.get("[data-test='role-option'][value='nurse']").trigger("change");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("access_enabled", true);
    expect(payload).toHaveProperty("role", "nurse");
  });

  it("shows an unsupported role without submitting a replacement", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, access: { ...employeeWithData.access, role: "admin" } });
    updateEmployeeFn.mockResolvedValue({ id: 5 });
    const wrapper = mountForm();
    await flushPromises();
    expect(wrapper.text()).toContain("Administrador");
    expect(wrapper.find("input[type='radio'][value='caregiver']").exists()).toBe(false);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(updateEmployeeFn.mock.calls[0][1]).not.toHaveProperty("role");
  });

  it("updates without sending a password when the field is left empty", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);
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
    expect(payload).toHaveProperty("access_enabled", true);
    expect(payload).not.toHaveProperty("role");
  });

  it("does not show a password field when editing a linked user", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='input-password']").exists()).toBe(false);
    expect(wrapper.text()).toContain("Senha definida");
    expect(wrapper.text()).toContain("A senha atual não é exibida por segurança.");
    expect(wrapper.find("[data-test='btn-reset-password']").exists()).toBe(true);
  });

  it("shows the creation block when editing an employee without a linked user", async () => {
    routeParams.id = "6";
    fetchEmployeeFn.mockResolvedValue(employeeWithoutAccess);
    updateEmployeeFn.mockResolvedValue({ id: 6 });

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Acesso ao Sistema");
    expect(wrapper.text()).toContain("Opcional. Crie uma conta para permitir que este funcionário acesse o sistema.");
    expect(wrapper.find("[data-test='input-access-enabled']").exists()).toBe(true);

    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.get("input[type='radio'][value='nurse']").setValue(true);
    await wrapper.find("[data-test='input-password']").setValue("primeiro-acesso-123");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("access_enabled", true);
    expect(payload).toHaveProperty("role", "nurse");
    expect(payload).toHaveProperty("password", "primeiro-acesso-123");
  });

  it("refuses a short access password before calling the API", async () => {
    routeParams.id = "6";
    fetchEmployeeFn.mockResolvedValue(employeeWithoutAccess);

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.get("input[type='radio'][value='nurse']").setValue(true);
    await wrapper.find("[data-test='input-password']").setValue("curta");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(updateEmployeeFn).not.toHaveBeenCalled();
    expect(wrapper.text()).toContain("A senha deve ter pelo menos 8 caracteres.");
  });

  it("submits without access fields when editing an employee without a linked user", async () => {
    routeParams.id = "6";
    fetchEmployeeFn.mockResolvedValue(employeeWithoutAccess);
    updateEmployeeFn.mockResolvedValue({ id: 6 });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).not.toHaveProperty("access_enabled");
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("password");
  });

  it("shows management mode (Ativo) for a linked active user", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Vínculo de Acesso ao Sistema");
    expect(wrapper.text()).toContain("Usuário vinculado a este funcionário.");
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.text()).not.toContain("Criar acesso");
    expect(wrapper.text()).not.toContain("Enviar e-mail com instruções de primeiro acesso");
  });

  it("sends access_enabled false when the toggle is turned off", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-access-enabled']").setValue(false);

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("access_enabled", false);
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("password");
  });

  it("shows the disabled state and reactivates without a new password", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithDisabledAccess);
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Desabilitado");
    expect(wrapper.text()).toContain(
      "Este usuário está vinculado ao funcionário, mas o acesso está desabilitado.",
    );
    expect((wrapper.find("[data-test='input-access-enabled']").element as HTMLInputElement).checked).toBe(false);
    expect((wrapper.find("[data-test='input-access-login']").element as HTMLInputElement).value).toBe(
      "carlos@test.com",
    );

    await wrapper.find("[data-test='input-access-enabled']").setValue(true);

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("access_enabled", true);
    expect(payload).not.toHaveProperty("role");
    expect(payload).not.toHaveProperty("password");
  });

  it("hides the reset password action when access is disabled", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithDisabledAccess);

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.find("[data-test='btn-reset-password']").exists()).toBe(false);
    expect(wrapper.text()).not.toContain("Redefinir senha");
  });

  it("sends the new password through the reset flow and applies it on save", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    await wrapper.find("[data-test='input-new-password']").setValue("nova-senha-123");
    await wrapper.find("[data-test='input-new-password-confirmation']").setValue("nova-senha-123");
    await wrapper.find("[data-test='btn-apply-reset-password']").trigger("click");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("password", "nova-senha-123");
    expect(payload).toHaveProperty("access_enabled", true);
  });

  it.each([
    ["another person", 20, "Ao salvar, esta pessoa será desconectada de todos os dispositivos."],
    ["the own account", adminUser.id, "Ao salvar, suas outras sessões serão encerradas."],
  ])("warns that the sessions end until the new password of %s is saved or dropped", async (_case, userId, text) => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue({ ...employeeWithData, user_id: userId });
    const wrapper = mountForm();
    await flushPromises();
    const notice = "[data-test='password-sessions-notice']";

    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    expect(wrapper.find(notice).exists()).toBe(false);
    await wrapper.find("[data-test='input-new-password']").setValue("nova-senha-123");
    expect(wrapper.get(`${notice} span:last-child`).text()).toBe(text);

    await wrapper.find("[data-test='input-new-password-confirmation']").setValue("nova-senha-123");
    await wrapper.find("[data-test='btn-apply-reset-password']").trigger("click");
    expect(wrapper.find("[data-test='input-new-password']").exists()).toBe(false);
    expect(wrapper.get(`${notice} span:last-child`).text()).toBe(text);

    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    expect(wrapper.find(notice).exists()).toBe(false);
  });

  it("does not warn about sessions when creating the access", async () => {
    routeParams.id = "6";
    fetchEmployeeFn.mockResolvedValue(employeeWithoutAccess);
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.find("[data-test='input-password']").setValue("nova-senha-123");

    expect(wrapper.find("[data-test='password-sessions-notice']").exists()).toBe(false);
  });

  it("rejects password reset when passwords do not match", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    await wrapper.find("[data-test='input-new-password']").setValue("nova-senha-123");
    await wrapper.find("[data-test='input-new-password-confirmation']").setValue("diferente");
    await wrapper.find("[data-test='btn-apply-reset-password']").trigger("click");

    expect(wrapper.text()).toContain("As senhas não coincidem.");
  });

  it("rejects password reset with a short password", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-reset-password']").trigger("click");
    await wrapper.find("[data-test='input-new-password']").setValue("curta");
    await wrapper.find("[data-test='input-new-password-confirmation']").setValue("curta");
    await wrapper.find("[data-test='btn-apply-reset-password']").trigger("click");

    expect(wrapper.text()).toContain("A nova senha deve ter no mínimo 8 caracteres.");
  });

  /* ---------- Validation ---------- */

  it("shows client-side validation errors when submitting empty form", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("Nome é obrigatório.");
    expect(wrapper.text()).toContain("E-mail é obrigatório.");
    expect(wrapper.text()).toContain("CPF é obrigatório.");
    expect(wrapper.text()).toContain("Data de nascimento é obrigatória.");
    expect(wrapper.text()).toContain("Cargo é obrigatório.");
    expect(createEmployeeFn).not.toHaveBeenCalled();
    expect(push).not.toHaveBeenCalled();
  });

  it("shows email format validation error", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("invalid-email");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("E-mail inválido.");
    expect(createEmployeeFn).not.toHaveBeenCalled();
  });

  it("rejects an invalid CPF", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("test@test.com");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("[data-test='input-cpf']").setValue("11111111111");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(wrapper.text()).toContain("CPF inválido.");
    expect(createEmployeeFn).not.toHaveBeenCalled();
  });

  it("shows the password error returned by the API for a new account", async () => {
    createEmployeeFn.mockRejectedValue({ response: { status: 422, data: { errors: { password: ["The password field is required."] } } } });
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("test@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalled();
    expect((wrapper.find("[data-test='input-name']").element as HTMLInputElement).value).toBe("Test");
    expect(wrapper.text()).toContain("obrigat");
  });

  it("confirms linking an existing user without submitting a password", async () => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 409, data: { user: { id: 21, name: "Maria", roles: ["caregiver"] } } } });
    createEmployeeFn.mockResolvedValueOnce({ id: 12, name: "Test" });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("test@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    expect(wrapper.text()).toContain("Deseja vincular ao usuário Maria");
    const continueButton = wrapper.findAll("button").find((button) => button.text() === "Continuar");
    expect(continueButton).toBeDefined();
    await continueButton!.trigger("click");
    await flushPromises();
    expect(createEmployeeFn).toHaveBeenLastCalledWith(expect.objectContaining({ link_user_id: 21 }));
    expect(createEmployeeFn.mock.calls[1][0]).not.toHaveProperty("password");
  });

  it("keeps the form when a link is cancelled and requires a role when access was off", async () => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 409, data: { user: { id: 21, name: "Maria", roles: ["nurse"] } } } });
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("test@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("form").trigger("submit");
    await flushPromises();
    const continueButton = wrapper.findAll("button").find((button) => button.text() === "Continuar");
    expect(continueButton?.attributes("disabled")).toBeDefined();
    await wrapper.find("#link-role").setValue("caregiver");
    expect(wrapper.text()).toContain("O papel muda de Enfermeiro para Cuidador");
    const cancelButton = wrapper.findAll("button").find((button) => button.text() === "Cancelar" && button.element.closest("[role=dialog]"));
    await cancelButton!.trigger("click");
    expect(createEmployeeFn).toHaveBeenCalledTimes(1);
    expect((wrapper.find("[data-test='input-name']").element as HTMLInputElement).value).toBe("Test");
  });

  async function submitNewEmployee(wrapper: ReturnType<typeof mountForm>, accessEnabled: boolean) {
    await wrapper.find("[data-test='input-name']").setValue("Test");
    await wrapper.find("[data-test='input-email']").setValue("test@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");
    if (accessEnabled) await wrapper.find("[data-test='input-access-enabled']").setValue(true);
    await wrapper.find("form").trigger("submit");
    await flushPromises();
  }

  it("does not warn about a role change when the role stays the same", async () => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 409, data: { user: { id: 21, name: "Maria", roles: ["nurse"] } } } });
    const wrapper = mountForm();
    await flushPromises();
    await submitNewEmployee(wrapper, false);

    const linkRoles = wrapper.findAll("#link-role option").map((option) => option.attributes("value"));
    expect(linkRoles).toEqual(["", "nurse", "head_nurse", "caregiver", "nutritionist", "kitchen", "doctor"]);
    await wrapper.find("#link-role").setValue("nurse");
    expect(wrapper.text()).toContain("Deseja vincular ao usuário Maria (Enfermeiro)?");
    expect(wrapper.text()).not.toContain("O papel muda de");
  });

  it.each([
    ["You cannot link your own user. Ask another administrator.", "Você não pode vincular o seu próprio usuário. Peça a outro administrador."],
    ["This email belongs to a user from another facility.", "Este e-mail é de um usuário de outra unidade."],
    ["This email is already linked to another employee.", "Este e-mail já está vinculado a outro funcionário."],
    ["This email belongs to a deleted user.", "Este e-mail é de um usuário excluído."],
  ])("shows the link error %s in the email field", async (message, translated) => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 422, data: { errors: { email: [message] } } } });
    const wrapper = mountForm();
    await flushPromises();
    await submitNewEmployee(wrapper, false);

    expect(wrapper.text()).toContain(translated);
    expect(wrapper.find("[role=dialog]").exists()).toBe(false);
  });

  it("closes the link modal and shows the field error when the confirmation fails", async () => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 409, data: { user: { id: 21, name: "Maria", roles: ["caregiver"] } } } });
    createEmployeeFn.mockRejectedValueOnce({
      response: { status: 422, data: { errors: { status: ["An inactive employee cannot be linked to an active user."] } } },
    });
    const wrapper = mountForm();
    await flushPromises();
    await submitNewEmployee(wrapper, false);

    await wrapper.find("#link-role").setValue("caregiver");
    await wrapper.find("[data-test='btn-confirm-link']").trigger("click");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[role=dialog]").exists()).toBe(false);
    expect(wrapper.text()).toContain("Uma ficha inativa não pode ser vinculada a um usuário ativo.");
  });

  it("offers the employee access roles when creating access", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);

    expect(wrapper.findAll("[data-test='role-option']").map((input) => input.attributes("value"))).toEqual([
      "nurse",
      "head_nurse",
      "caregiver",
      "nutritionist",
      "kitchen",
      "doctor",
    ]);
  });

  it("guides the user to fill the email when the login is still empty", async () => {
    const wrapper = mountForm();
    await flushPromises();
    await wrapper.find("[data-test='input-access-enabled']").setValue(true);

    const login = wrapper.find<HTMLInputElement>("[data-test='suggested-login']");
    expect(login.element.value).toBe("");
    expect(login.attributes("placeholder")).toBe("Preencha o e-mail acima");
  });

  it("offers the employee access roles in the link modal", async () => {
    createEmployeeFn.mockRejectedValueOnce({ response: { status: 409, data: { user: { id: 21, name: "Maria", roles: ["nurse"] } } } });
    const wrapper = mountForm();
    await flushPromises();
    await submitNewEmployee(wrapper, false);

    const values = wrapper.findAll("#link-role option").map((option) => option.attributes("value"));
    expect(values).toEqual(["", "nurse", "head_nurse", "caregiver", "nutritionist", "kitchen", "doctor"]);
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
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Test User");
    await wrapper.find("[data-test='input-email']").setValue("taken@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    // A mensagem chega em inglês (API English-only) e é traduzida pelo frontend.
    expect(wrapper.text()).toContain("Já existe outro cadastro com este E-mail.");
    expect(wrapper.text()).not.toContain("already been taken");
    expect(push).not.toHaveBeenCalled();
    expect(wrapper.find("form").exists()).toBe(true);
  });

  it("traduz o erro 422 de CPF (regex do Laravel)", async () => {
    // Regressão da TASK-600: exibia "The cpf format is invalid." cru.
    createEmployeeFn.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { cpf: ["The cpf format is invalid."] },
        },
      },
    });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Test User");
    await wrapper.find("[data-test='input-email']").setValue("novo@test.com");
    // CPF válido para a validação client-side, para chegar na chamada da API.
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-birth-date']").setValue("1988-08-15");
    await wrapper.find("[data-test='input-position']").setValue("1");

    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalled();
    expect(wrapper.text()).toContain("O campo CPF tem formato inválido.");
    expect(wrapper.text()).not.toContain("format is invalid");
  });

  /* ---------- Cancel / navigation ---------- */

  it("navigates to the list when cancel is clicked", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-cancel']").trigger("click");
    await flushPromises();

    expect(push).toHaveBeenCalledWith({ name: "funcionarios-list" });
  });

  it("deactivates the employee from the footer action", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);
    updateEmployeeFn.mockResolvedValue({ id: 5 });

    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='btn-deactivate']").trigger("click");
    await flushPromises();

    const payload = updateEmployeeFn.mock.calls[0][1];
    expect(payload).toHaveProperty("status", "inactive");
    expect(toastPush).toHaveBeenCalledWith("Funcionário atualizado com sucesso.", "success");
  });

  /* ---------- Headings ---------- */

  it("shows 'Novo Funcionário' heading in create mode", async () => {
    const wrapper = mountForm();
    await flushPromises();
    expect(wrapper.text()).toContain("Novo Funcionário");
  });

  it("shows 'Editar Funcionário' heading in edit mode", async () => {
    routeParams.id = "5";
    fetchEmployeeFn.mockResolvedValue(employeeWithData);

    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Editar Funcionário");
  });
});
