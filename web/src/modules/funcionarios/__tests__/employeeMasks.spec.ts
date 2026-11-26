import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const createEmployeeFn = vi.fn();
const updateEmployeeFn = vi.fn();
const fetchEmployeeFn = vi.fn();
const listEmployeePositionsFn = vi.fn();
const listWingsFn = vi.fn();

vi.mock("@/modules/wings/api", () => ({
  listWings: (...args: unknown[]) => listWingsFn(...args),
  createWing: vi.fn(),
}));

vi.mock("@/modules/funcionarios/api", () => ({
  createEmployee: (...args: unknown[]) => createEmployeeFn(...args),
  updateEmployee: (...args: unknown[]) => updateEmployeeFn(...args),
  fetchEmployee: (...args: unknown[]) => fetchEmployeeFn(...args),
  listEmployees: vi.fn().mockResolvedValue({ data: [] }),
  deleteEmployee: vi.fn(),
  updateEmployeePhoto: vi.fn(),
  deleteEmployeePhoto: vi.fn(),
  listEmployeePositions: (...args: unknown[]) => listEmployeePositionsFn(...args),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push: vi.fn() }),
  useRoute: () => ({ params: {} }),
}));

import EmployeeFormView from "../views/EmployeeFormView.vue";

// Critério da TASK-605: as máscaras manuais (`maskCpf`, `maskPhone` + os
// computed `cpfModel`/`phoneModel`) foram trocadas pela diretiva `v-mask` via
// `AppTextField`. O input exibe a máscara, o model continua com dígitos crus e o
// CPF ganhou `maxlength` para travar o tamanho formatado.
const mountForm = () => {
  const pinia = createPinia();
  setActivePinia(pinia);
  setUser({
    id: 1,
    name: "Admin",
    email: "admin@test.com",
    facility_id: 1,
    status: "active",
    roles: ["admin"],
  });

  return mount(EmployeeFormView, { global: { plugins: [pinia] } });
};

const input = (wrapper: ReturnType<typeof mountForm>, selector: string) =>
  wrapper.find(selector).element as HTMLInputElement;

describe("máscaras do formulário de funcionário (v-mask)", () => {
  beforeEach(() => {
    createEmployeeFn.mockReset();
    updateEmployeeFn.mockReset();
    fetchEmployeeFn.mockReset();
    listEmployeePositionsFn.mockReset();
    listWingsFn.mockReset();
    listEmployeePositionsFn.mockResolvedValue([
      { id: 1, name: "Enfermeiro", active: true },
    ]);
    listWingsFn.mockResolvedValue([]);
    createEmployeeFn.mockResolvedValue({ id: 1, name: "Ana Souza" });
  });

  it("formata o CPF e limita o tamanho formatado", async () => {
    const wrapper = mountForm();
    await flushPromises();

    const cpf = input(wrapper, "[data-test='input-cpf']");
    expect(cpf.getAttribute("maxlength")).toBe("14");

    await wrapper.find("[data-test='input-cpf']").setValue("12345678900");
    expect(cpf.value).toBe("123.456.789-00");
  });

  it("formata um celular de 11 dígitos", async () => {
    const wrapper = mountForm();
    await flushPromises();

    const phone = input(wrapper, "[data-test='input-phone']");
    expect(phone.getAttribute("maxlength")).toBe("15");

    await wrapper.find("[data-test='input-phone']").setValue("11987654321");
    expect(phone.value).toBe("(11) 98765-4321");
  });

  it("formata um telefone fixo de 10 dígitos", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-phone']").setValue("1133334444");

    expect(input(wrapper, "[data-test='input-phone']").value).toBe("(11) 3333-4444");
  });

  it("mantém o payload com dígitos crus", async () => {
    const wrapper = mountForm();
    await flushPromises();

    await wrapper.find("[data-test='input-name']").setValue("Ana Souza");
    await wrapper.find("[data-test='input-email']").setValue("ana@test.com");
    await wrapper.find("[data-test='input-cpf']").setValue("52998224725");
    await wrapper.find("[data-test='input-phone']").setValue("11987654321");
    await wrapper.find("[data-test='input-position']").setValue("1");
    await wrapper.find("[data-test='input-birth-date']").setValue("1990-01-01");
    await wrapper.find("form").trigger("submit");
    await flushPromises();

    expect(createEmployeeFn).toHaveBeenCalledWith(
      expect.objectContaining({ cpf: "52998224725", phone: "11987654321" }),
    );
  });

  it("traduz os rótulos do formulário", async () => {
    const wrapper = mountForm();
    await flushPromises();

    expect(wrapper.text()).toContain("Novo Funcionário");
    expect(wrapper.text()).toContain("Telefone / WhatsApp");
    expect(wrapper.text()).toContain("Ativo (Regular)");
  });
});