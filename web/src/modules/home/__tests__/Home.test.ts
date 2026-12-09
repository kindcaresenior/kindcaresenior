import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";
import { mount } from "@vue/test-utils";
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

const residentsStore = reactive({
  activeCount: 12 as number | null,
  activeCountLoading: false,
  activeCountError: null as string | null,
  fetchActiveCount: vi.fn(),
});

vi.mock("@/modules/residentes/store", () => ({
  useResidentsStore: () => residentsStore,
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
  summary: null as Record<string, number | string> | null,
  summaryLoading: false,
  summaryError: null as string | null,
  loadSummary: vi.fn(),
  loadActivity: vi.fn(),
});

vi.mock("@/modules/home/store", () => ({
  useDashboardStore: () => dashboardStore,
}));

// Só as rotas que a tela consulta por `canAccess`, com os papéis de `router/index.ts`.
const getRoutes = () => [
  { name: "daily-evolution", meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] } },
  { name: "medications-schedule", meta: { requiresAuth: true, roles: ["admin", "nurse", "caregiver"] } },
  { name: "nutrition-intake-register", meta: { requiresAuth: true, roles: ["admin", "nutritionist", "nurse", "caregiver"] } },
  { name: "resident-new", meta: { requiresAuth: true, roles: ["admin", "nurse"] } },
];

vi.mock("vue-router", () => ({
  useRouter: () => ({ push, hasRoute, getRoutes }),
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
      summary: null,
      summaryLoading: false,
      summaryError: null,
    });
    Object.assign(residentsStore, {
      activeCount: null,
      activeCountLoading: false,
      activeCountError: null,
    });
  });

  // TASK-736: só os papéis da DashboardPolicy recebem os dados; os outros veem a própria área.
  const RouterLinkStub = { props: ["to"], template: "<a :data-to='to.name'><slot /></a>" };
  const mountHome = () => mount(HomeView, { global: { plugins: [pinia], stubs: { RouterLink: RouterLinkStub } } });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("links the Terms of Use in the footer", () => {
    const terms = mountHome().get("[data-test='dashboard-terms']");
    expect(terms.text()).toBe("Termos de Uso");
    expect(terms.attributes("data-to")).toBe("terms");
  });

  it("links the Privacy Policy in the footer", () => {
    const privacy = mountHome().get("[data-test='dashboard-privacy']");
    expect(privacy.text()).toBe("Privacidade");
    expect(privacy.attributes("data-to")).toBe("privacy");
  });

  const repositoryUrl = "https://github.com/example/kalea";
  const sourceUrl = `${repositoryUrl}/tree/v1.0.0`;
  it.each([
    [repositoryUrl, sourceUrl, sourceUrl],
    [repositoryUrl, "   ", repositoryUrl],
    ["", sourceUrl, sourceUrl],
    ["", "", undefined],
  ])("uses the expected source link with repository %j and source %j", (repository, source, expected) => {
    vi.stubEnv("VITE_REPOSITORY_URL", repository);
    vi.stubEnv("VITE_SOURCE_CODE_URL", source);
    const links = mountHome().findAll("footer a")
      .filter((link) => link.text() === "Código-fonte (AGPL-3.0)");
    expect(links.map((link) => link.attributes("href"))).toEqual(expected ? [expected] : []);
  });

  it.each([
    [["doctor"], "emergency", "emergency-contacts", "Contatos de emergência"],
    [["kitchen"], "kitchen", "nutrition-kitchen-map", "Cozinha do dia"],
    [["nutritionist"], "nutrition", "nutrition-dashboard", "Nutrição"],
    [["familiar"], "none", "settings", "Seu acesso"],
    [["nutritionist", "kitchen"], "nutrition", "nutrition-dashboard", "Nutrição"],
  ])("%j vê o cartão da área %s, sem pedir dados que a API recusa", (roles, area, routeName, title) => {
    setUser({ ...authedUser, roles });
    const wrapper = mountHome();

    const card = wrapper.get("[data-test='area-card']");
    expect(card.attributes("data-area")).toBe(area);
    expect(card.text()).toContain(title);
    expect(wrapper.get("[data-test='area-link']").attributes("data-to")).toBe(routeName);
    for (const test of ["active-card", "attention-card", "medication-card", "summary-section", "activity-card", "new-record-btn"]) {
      expect(wrapper.find(`[data-test='${test}']`).exists()).toBe(false);
    }
    expect(wrapper.text()).not.toContain("Indisponível");
    expect(residentsStore.fetchActiveCount).not.toHaveBeenCalled();
    expect(dashboardStore.loadAttention).not.toHaveBeenCalled();
    expect(dashboardStore.loadAlerts).not.toHaveBeenCalled();
    expect(dashboardStore.loadSummary).not.toHaveBeenCalled();
    expect(dashboardStore.loadActivity).not.toHaveBeenCalled();
  });

  // TASK-779: o menu "Acesso rápido" substitui o botão "Refeição e hidratação" (TASK-737).
  it.each([[["admin"]], [["nurse"]], [["caregiver"]], [["nutritionist"]]])("%j vê o menu de acesso rápido", (roles) => {
    setUser({ ...authedUser, roles });
    const wrapper = mountHome();
    expect(wrapper.find("[data-test='quick-access-button']").exists()).toBe(true);
    expect(wrapper.find("[data-test='intake-shortcut']").exists()).toBe(false);
  });

  it.each([[["kitchen"]], [["familiar"]], [["doctor"]]])("%j não vê o menu de acesso rápido", (roles) => {
    setUser({ ...authedUser, roles });
    expect(mountHome().find("[data-test='quick-access']").exists()).toBe(false);
  });

  it.each([[["admin"]], [["head_nurse", "nurse"]], [["nurse"]], [["caregiver"]], [["kitchen", "nurse"]]])(
    "%j vê o dashboard completo e carrega os dados",
    (roles) => {
      setUser({ ...authedUser, roles });
      const wrapper = mountHome();

      expect(wrapper.find("[data-test='area-card']").exists()).toBe(false);
      expect(wrapper.find("[data-test='active-card']").exists()).toBe(true);
      // "Novo Registro" opens the resident form: only admin and nurse (TASK-763).
      expect(wrapper.find("[data-test='new-record-btn']").exists()).toBe(!roles.includes("caregiver"));
      expect(residentsStore.fetchActiveCount).toHaveBeenCalled();
      expect(dashboardStore.loadAttention).toHaveBeenCalled();
      expect(dashboardStore.loadAlerts).toHaveBeenCalled();
      expect(dashboardStore.loadSummary).toHaveBeenCalled();
      expect(dashboardStore.loadActivity).toHaveBeenCalled();
    },
  );

  it("exibe saudação com o primeiro nome do usuário autenticado", () => {
    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });
    expect(wrapper.text()).toContain("Olá, Maria");
  });

  it("exibe a contagem real de residentes ativos a partir do store", () => {
    residentsStore.activeCount = 12;

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=active-count]").text()).toContain("12");
  });

  it("exibe '—' e o aviso de indisponibilidade quando a contagem de residentes falha", async () => {
    residentsStore.activeCount = null;
    residentsStore.activeCountError = "Erro ao carregar residentes ativos";

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=active-count]").text()).toContain("—");
    expect(wrapper.text()).toContain("Indisponível");
    expect(wrapper.find("[data-test=active-retry]").exists()).toBe(true);

    residentsStore.fetchActiveCount.mockClear();
    await wrapper.find("[data-test=active-retry]").trigger("click");
    expect(residentsStore.fetchActiveCount).toHaveBeenCalled();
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

  it("mostra o aviso de indisponível e o botão de tentar novamente quando a atenção falha", async () => {
    dashboardStore.attention = null;
    dashboardStore.attentionError = "Erro ao carregar atenção do dia";

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.text()).toContain("Indisponível");
    const retry = wrapper.find("[data-test=attention-retry]");
    expect(retry.exists()).toBe(true);

    dashboardStore.loadAttention.mockClear();
    await retry.trigger("click");
    expect(dashboardStore.loadAttention).toHaveBeenCalled();
  });

  it("mostra o aviso de indisponível e o botão de tentar novamente quando os alertas falham", async () => {
    dashboardStore.alertCount = null;
    dashboardStore.alertError = "Erro ao carregar alertas de medicamento";

    const wrapper = mount(HomeView, {
      global: { plugins: [pinia] },
    });

    expect(wrapper.find("[data-test=medication-count]").text()).toContain("—");
    const retry = wrapper.find("[data-test=medication-retry]");
    expect(retry.exists()).toBe(true);

    dashboardStore.loadAlerts.mockClear();
    await retry.trigger("click");
    expect(dashboardStore.loadAlerts).toHaveBeenCalled();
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

  it("mostra 'Sistema' como autor das atividades sem usuário", () => {
    dashboardStore.activity = [
      {
        id: 7,
        action: "update",
        model_type: "App\\Models\\MedicationSchedule",
        user: null,
        resident: { id: 2, name: "João Pereira" },
        created_at: "2026-09-25T14:32:00.000000Z",
      },
    ];

    const wrapper = mount(HomeView, { global: { plugins: [pinia] } });

    expect(wrapper.find("[data-test=activity-system]").text()).toContain("Sistema");
  });

  it("rotula a alteração de configurações do sistema em vez de mostrar o nome da classe", () => {
    dashboardStore.activity = [
      {
        id: 8,
        action: "update",
        model_type: "App\\Models\\SystemSetting",
        user: { id: 1, name: "Administrador", role: "admin" },
        resident: null,
        created_at: "2026-09-25T14:32:00.000000Z",
      },
    ];

    const wrapper = mount(HomeView, { global: { plugins: [pinia] } });

    expect(wrapper.text()).toContain("Atualização de Configuração do sistema");
    expect(wrapper.text()).not.toContain("App\\Models");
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

  describe("resumo do dia", () => {
    const summary = {
      date: "2026-11-23",
      pending_doses: 5,
      late_doses: 3,
      administered_doses: 2,
      low_stock_medications: 1,
      birthdays_today: 4,
    };

    it("carrega o resumo ao abrir e mostra um número por card", () => {
      dashboardStore.summary = summary;

      const wrapper = mount(HomeView, { global: { plugins: [pinia] } });

      expect(dashboardStore.loadSummary).toHaveBeenCalled();
      expect(wrapper.find("[data-test=late-doses-count]").text()).toBe("3");
      expect(wrapper.find("[data-test=pending-doses-count]").text()).toBe("5");
      expect(wrapper.find("[data-test=low-stock-count]").text()).toBe("1");
      expect(wrapper.find("[data-test=birthdays-count]").text()).toBe("4");
    });

    it("explica o que cada card conta", () => {
      dashboardStore.summary = summary;

      const text = mount(HomeView, { global: { plugins: [pinia] } }).text();

      expect(text).toContain("Doses atrasadas");
      expect(text).toContain("Doses pendentes");
      expect(text).toContain("Estoque baixo");
      expect(text).toContain("Aniversariantes de hoje");
      // Os cards antigos agora dizem a composição, não só "Pendências".
      expect(text).toContain("Aniversários de hoje + doses atrasadas");
      expect(text).toContain("Alertas de estoque ativos");
    });

    it("mostra '—' e tentar novamente quando o resumo falha", async () => {
      dashboardStore.summaryError = "Erro ao carregar o resumo do dia";

      const wrapper = mount(HomeView, { global: { plugins: [pinia] } });

      expect(wrapper.find("[data-test=late-doses-count]").text()).toBe("—");
      expect(wrapper.findAll("[data-test$=-retry]").length).toBeGreaterThanOrEqual(4);

      dashboardStore.loadSummary.mockClear();
      await wrapper.find("[data-test=late-doses-retry]").trigger("click");
      expect(dashboardStore.loadSummary).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["late-doses", "medications-schedule"],
      ["pending-doses", "medications-schedule"],
      ["low-stock", "medications-pharmacy"],
    ])("o card %s abre %s", async (card, route) => {
      dashboardStore.summary = summary;
      hasRoute.mockReturnValue(true);

      const wrapper = mount(HomeView, { global: { plugins: [pinia] } });
      await wrapper.find(`[data-test=${card}-link]`).trigger("click");

      expect(push).toHaveBeenCalledWith({ name: route });
    });

    it("abre os aniversariantes dos próximos sete dias", async () => {
      dashboardStore.summary = summary;
      hasRoute.mockReturnValue(true);
      const wrapper = mount(HomeView, { global: { plugins: [pinia] } });
      await wrapper.find("[data-test=birthdays-link]").trigger("click");
      expect(push).toHaveBeenCalledWith({ name: "resident-list", query: { birthday_period: "week" } });
    });

    it("não navega para rota que não existe", async () => {
      dashboardStore.summary = summary;
      hasRoute.mockReturnValue(false);

      const wrapper = mount(HomeView, { global: { plugins: [pinia] } });
      await wrapper.find("[data-test=late-doses-link]").trigger("click");

      expect(push).not.toHaveBeenCalled();
    });

    it("não mostra o resumo nem o carrega para o médico (só contatos)", () => {
      setUser({ ...authedUser, roles: ["doctor"] });

      const wrapper = mount(HomeView, { global: { plugins: [pinia], stubs: { RouterLink: true } } });

      expect(wrapper.find("[data-test=summary-section]").exists()).toBe(false);
      expect(dashboardStore.loadSummary).not.toHaveBeenCalled();
    });
  });

  it.each([
    ["2026-10-02T15:00:00", /sexta-feira, 2 de outubro de 2026/],
    ["2026-10-03T15:00:00", /sábado, 3 de outubro de 2026/],
    ["2026-10-04T15:00:00", /domingo, 4 de outubro de 2026/],
  ])("exibe a data formatada no locale ativo (%s)", (date, expected) => {
    // Fixed clock: the weekday name (with or without "-feira") must not depend on today.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(date));
    try {
      const wrapper = mount(HomeView, {
        global: { plugins: [pinia] },
      });
      expect(wrapper.text()).toMatch(expected);
    } finally {
      vi.useRealTimers();
    }
  });
});
