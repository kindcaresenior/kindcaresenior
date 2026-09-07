import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { setUser } from "@/shared/stores/auth";

const listResidents = vi.fn();
const push = vi.fn();
const hasRoute = vi.fn(() => false);

vi.mock("@/modules/residentes/api", () => ({
  listResidents: (...args: unknown[]) => listResidents(...args),
  createResident: vi.fn(),
  updateResident: vi.fn(),
  getResident: vi.fn(),
  deleteResident: vi.fn(),
}));

vi.mock("vue-router", () => ({
  useRouter: () => ({ push, hasRoute }),
  useRoute: () => ({ params: {} }),
}));

import HomeView from "@/modules/home/views/Home.vue";

const authedUser = {
  id: 1,
  name: "Maria Silva",
  email: "maria@test.com",
  facility_id: 1,
  status: "active",
  roles: ["nurse"],
};

describe("Dashboard (HomeView)", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
    hasRoute.mockReturnValue(false);
    setUser(authedUser);
  });

  it("exibe saudação com o primeiro nome do usuário autenticado", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    expect(wrapper.text()).toContain("Olá, Maria");
  });

  it("exibe a contagem real de residentes ativos a partir da API", async () => {
    listResidents.mockResolvedValue({
      data: [],
      total: 12,
      per_page: 20,
      last_page: 1,
    });

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(listResidents).toHaveBeenCalledWith(1, { status: "active" });
    expect(wrapper.find("[data-test=active-count]").text()).toContain("12");
  });

  it("exibe '—' quando a chamada da API de contagem falha", async () => {
    listResidents.mockRejectedValue(new Error("falha de rede"));

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.find("[data-test=active-count]").text()).toContain("—");
  });

  it("renderiza os valores mock dos cards de atenção e medicamento", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    expect(wrapper.find("[data-test=attention-count]").text()).toBe("5");
    expect(wrapper.find("[data-test=medication-count]").text()).toBe("3");
  });

  it("renderiza a lista de atividade recente com 3 itens", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    expect(wrapper.findAll("[data-test=activity-card] .activity-item")).toHaveLength(3);
  });

  it("botão Novo Registro navega para o cadastro de residente", async () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    await wrapper.find("[data-test=new-record-btn]").trigger("click");
    expect(push).toHaveBeenCalledWith({ name: "resident-new" });
  });

  it("link de medicamentos não navega enquanto a rota não existir", async () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    await wrapper.find("[data-test=medication-link]").trigger("click");
    expect(push).not.toHaveBeenCalled();
  });
});
