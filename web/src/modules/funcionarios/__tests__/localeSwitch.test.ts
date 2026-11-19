import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

const listEmployees = vi.fn();

vi.mock("@/modules/wings/api", () => ({
  listWings: vi.fn().mockResolvedValue([]),
  createWing: vi.fn(),
}));

vi.mock("@/modules/funcionarios/api", () => ({
  listEmployees: (...args: unknown[]) => listEmployees(...args),
  fetchEmployee: vi.fn(),
  createEmployee: vi.fn(),
  updateEmployee: vi.fn(),
  deleteEmployee: vi.fn(),
  listEmployeePositions: vi.fn().mockResolvedValue([]),
}));

import EmployeeListView from "../views/EmployeeListView.vue";

const employees = [
  {
    id: 1,
    user_id: null,
    name: "Ana Souza",
    email: "ana@test.com",
    cpf: "52998224725",
    status: "active",
    phone: null,
    birth_date: "1990-01-01",
    admission_date: null,
    position: { id: 1, name: "Enfermeiro" },
    wing: null,
    photo_url: null,
    registry: null,
    access: null,
  },
  {
    id: 2,
    user_id: null,
    name: "Bruno Lima",
    email: "bruno@test.com",
    cpf: "52998224725",
    status: "inactive",
    phone: null,
    birth_date: "1991-01-01",
    admission_date: null,
    position: { id: 2, name: "Cuidador" },
    wing: null,
    photo_url: null,
    registry: null,
    access: null,
  },
];

// Critério da TASK-605: trocar o idioma no seletor do topbar tem que repintar a
// tela SEM remontar o componente. Monta uma vez, troca o locale e confere que o
// MESMO nó de DOM passou a renderizar o texto em inglês.
describe("troca de idioma sem remount (módulo funcionarios)", () => {
  // A store de auth precisa ser populada na MESMA instância de pinia que a view
  // vai usar, senão o `usePermission()` enxerga um usuário vazio.
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    setTestLocale(DEFAULT_LOCALE);
    listEmployees.mockReset();
    listEmployees.mockResolvedValue({ data: employees });
    setUser({
      id: 1,
      name: "Admin",
      email: "admin@test.com",
      facility_id: 1,
      status: "active",
      roles: ["admin"],
    });
  });

  it("repinta a listagem de PT-BR para EN sem remontar", async () => {
    const wrapper = mount(EmployeeListView, { global: { plugins: [pinia] } });
    await flushPromises();

    const rootBefore = wrapper.element;

    expect(wrapper.text()).toContain("Funcionários");
    expect(wrapper.text()).toContain("Novo Funcionário");
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.text()).toContain("Inativo");
    // Nome de cargo vem da API e NÃO é traduzido.
    expect(wrapper.text()).toContain("Enfermeiro");

    setTestLocale("en");
    await nextTick();

    // O mesmo elemento continua na tela: o que reagiu foi a tradução, não o mount.
    expect(wrapper.element.isSameNode(rootBefore)).toBe(true);
    expect(wrapper.text()).toContain("Employees");
    expect(wrapper.text()).toContain("New employee");
    expect(wrapper.text()).toContain("Active");
    expect(wrapper.text()).toContain("Inactive");
    expect(wrapper.text()).toContain("Enfermeiro");
    expect(wrapper.text()).not.toContain("Novo Funcionário");
  });

  it("traduz o rótulo de status a partir do enum vindo da API", async () => {
    listEmployees.mockResolvedValue({
      data: [{ ...employees[0], status: "suspended" as unknown as "active" }],
    });

    const wrapper = mount(EmployeeListView, { global: { plugins: [pinia] } });
    await flushPromises();

    // Enum fora do catálogo não pode virar chave quebrada: mostra o valor cru.
    expect(wrapper.text()).toContain("suspended");
    expect(wrapper.text()).not.toContain("employees.status.suspended");
  });
});