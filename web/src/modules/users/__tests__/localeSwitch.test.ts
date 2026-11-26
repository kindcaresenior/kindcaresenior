import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { nextTick } from "vue";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";
import { setTestLocale } from "@/test/i18n";
import { DEFAULT_LOCALE } from "@/i18n";

const fetchUsers = vi.fn();

vi.mock("../api", () => ({
  fetchUsers: (...args: unknown[]) => fetchUsers(...args),
  updateUser: vi.fn(),
  createUser: vi.fn(),
  fetchUser: vi.fn(),
}));

import UserListView from "../views/UserListView.vue";

const users = [
  {
    id: 1,
    name: "Maria Souza",
    email: "maria@test.com",
    facility_id: 1,
    status: "active",
    roles: ["admin"],
  },
  {
    id: 2,
    name: "João Ramos",
    email: "joao@test.com",
    facility_id: 1,
    status: "inactive",
    roles: ["nurse"],
  },
];

// Critério da TASK-605: trocar o idioma no seletor do topbar tem que repintar a
// tela SEM remontar o componente. Monta uma vez, troca o locale e confere que o
// MESMO nó de DOM passou a renderizar o texto em inglês.
describe("troca de idioma sem remount (módulo users)", () => {
  // A store de auth precisa ser populada na MESMA instância de pinia que a view
  // vai usar, senão o `usePermission()` enxerga um usuário vazio.
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    setTestLocale(DEFAULT_LOCALE);
    fetchUsers.mockReset();
    fetchUsers.mockResolvedValue(users);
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
    const wrapper = mount(UserListView, { global: { plugins: [pinia] } });
    await flushPromises();

    const rootBefore = wrapper.element;

    expect(wrapper.text()).toContain("Usuários");
    expect(wrapper.text()).toContain("Novo usuário");
    expect(wrapper.text()).toContain("Ativo");
    expect(wrapper.text()).toContain("Administrador");
    expect(wrapper.text()).toContain("de 2 usuários");

    setTestLocale("en");
    await nextTick();

    // O mesmo elemento continua na tela: o que reagiu foi a tradução, não o mount.
    expect(wrapper.element.isSameNode(rootBefore)).toBe(true);
    expect(wrapper.text()).toContain("Users");
    expect(wrapper.text()).toContain("New user");
    expect(wrapper.text()).toContain("Active");
    expect(wrapper.text()).toContain("Administrator");
    expect(wrapper.text()).toContain("of 2 users");
    expect(wrapper.text()).not.toContain("Novo usuário");
  });

  it("traduz o rótulo de status a partir do enum vindo da API", async () => {
    fetchUsers.mockResolvedValue([
      { ...users[0], status: "suspended" as unknown as "active" },
    ]);

    const wrapper = mount(UserListView, { global: { plugins: [pinia] } });
    await flushPromises();

    // Enum fora do catálogo não pode virar chave quebrada: mostra o valor cru.
    expect(wrapper.text()).toContain("suspended");
    expect(wrapper.text()).not.toContain("users.status.suspended");
  });
});