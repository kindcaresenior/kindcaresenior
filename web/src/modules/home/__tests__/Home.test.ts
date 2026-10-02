import { describe, expect, it, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";
import { reactive } from "vue";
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

const dashboardStore = reactive({
  attention: 0 as number | null,
  attentionLoading: false,
  attentionError: null as string | null,
  alertCount: 0 as number | null,
  alertLoading: false,
  alertError: null as string | null,
  activity: [] as Array<Record<string, unknown>>,
  activityLoading: false,
  activityError: null as string | null,
  loadAttention: vi.fn(),
  loadAlerts: vi.fn(),
  loadActivity: vi.fn(),
});

vi.mock("@/modules/home/store", () => ({
  useDashboardStore: () => dashboardStore,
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
    Object.assign(dashboardStore, {
      attention: 0,
      attentionLoading: false,
      attentionError: null,
      alertCount: 0,
      alertLoading: false,
      alertError: null,
      activity: [],
      activityLoading: false,
      activityError: null,
    });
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

  it("exibe a contagem de atenção e alertas a partir do store do dashboard", () => {
    dashboardStore.attention = 7;
    dashboardStore.alertCount = 2;

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=attention-count]").text()).toContain("7");
    expect(wrapper.find("[data-test=medication-count]").text()).toContain("2");
  });

  it("exibe '—' quando a carga de atenção falha", () => {
    dashboardStore.attention = null;
    dashboardStore.attentionError = "Erro ao carregar atenção do dia";

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=attention-count]").text()).toContain("—");
  });

  it("renderiza a lista de atividade recente a partir do store", () => {
    dashboardStore.activity = [
      {
        id: 1,
        action: "create",
        model_type: "App\\Models\\NursingNote",
        user: { id: 1, name: "Maria Silva" },
        resident: { id: 2, name: "João Pereira" },
        created_at: "2026-09-25T14:32:00.000000Z",
      },
      {
        id: 2,
        action: "update",
        model_type: "App\\Models\\HealthRecord",
        user: { id: 3, name: "Paula Costa" },
        resident: null,
        created_at: "2026-09-25T09:00:00.000000Z",
      },
    ];

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.findAll("[data-test=activity-card] .activity-item")).toHaveLength(2);
    expect(wrapper.text()).toContain("Registro de Evolução");
    expect(wrapper.text()).toContain("Atualização de Histórico de saúde");
    expect(wrapper.text()).toContain("João Pereira");
    expect(wrapper.text()).toContain("Maria Silva");
  });

  it("exibe mensagem de erro quando o feed de atividade falha", () => {
    dashboardStore.activity = [];
    dashboardStore.activityError = "Erro ao carregar atividade recente";

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=activity-error]").exists()).toBe(true);
    expect(wrapper.text()).toContain("Erro ao carregar atividade recente");
  });

  it("exibe estado vazio quando não há atividade recente", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=activity-empty]").exists()).toBe(true);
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

  it("botão de histórico navega para o histórico completo", async () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    await wrapper.find("[data-test=history-btn]").trigger("click");
    expect(push).toHaveBeenCalledWith({ name: "dashboard-history" });
  });

  it("exibe a data formatada no locale ativo", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    const label = wrapper.text();
    // Formato: "sexta-feira, 2 de outubro de 2026" (weekday lowercase no pt-BR)
    expect(label).toMatch(/[a-zà-úç]+-[a-zà-úç]+, \d+ de [a-zà-úç]+ de \d{4}/);
  });
});
