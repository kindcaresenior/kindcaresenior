import { describe, expect, it, vi, beforeEach } from "vitest";
import { nextTick } from "vue";
import { mount, flushPromises } from "@vue/test-utils";
import { createPinia, setActivePinia } from "pinia";

const push = vi.fn();
const fetchHistory = vi.fn();

vi.mock("vue-router", () => ({
  useRouter: () => ({ push }),
}));

vi.mock("@/modules/home/api", () => ({
  fetchDashboardHistory: (...args: unknown[]) => fetchHistory(...args),
  toLocalDate: (date: Date) => {
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${date.getFullYear()}-${month}-${day}`;
  },
}));

import HistoryView from "@/modules/home/views/HistoryView.vue";

function pageResponse(items: Array<{ id: number } & Record<string, unknown>>, page: number, lastPage = 3) {
  return {
    data: items,
    meta: { current_page: page, total: 25, per_page: 10, last_page: lastPage },
  };
}

const baseItem = (id: number) => ({
  id,
  action: "create",
  model_type: "App\\Models\\NursingNote",
  user: { id: 1, name: "Maria Silva", role: "nurse" },
  resident: { id: 2, name: "João Pereira" },
  created_at: "2026-09-25T14:32:00.000000Z",
});

describe("HistoryView", () => {
  let pinia: ReturnType<typeof createPinia>;

  beforeEach(() => {
    pinia = createPinia();
    setActivePinia(pinia);
    vi.clearAllMocks();
  });

  it("renderiza o histórico agrupado por dia", async () => {
    fetchHistory.mockResolvedValue(pageResponse([baseItem(1)], 1));

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(fetchHistory).toHaveBeenCalledWith(1, 10);
    expect(wrapper.text()).toContain("Registro de Evolução");
    expect(wrapper.text()).toContain("João Pereira");
    expect(wrapper.text()).toContain("Maria Silva");
    expect(wrapper.text()).toContain("Enfermeiro");
    expect(wrapper.findAll(".activity-item").length).toBeGreaterThan(0);
  });

  it("agrupa itens do mesmo dia sob o mesmo cabeçalho de data", async () => {
    fetchHistory.mockResolvedValue(
      pageResponse([baseItem(2), { ...baseItem(1), id: 1 }], 1),
    );

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    const headings = wrapper.findAll("[data-test=history-group]");
    expect(headings).toHaveLength(1);
  });

  it("exibe a categoria do card conforme o tipo de registro", async () => {
    fetchHistory.mockResolvedValue(
      pageResponse(
        [
          baseItem(1),
          {
            ...baseItem(2),
            model_type: "App\\Models\\Resident",
            action: "update",
          },
          {
            ...baseItem(3),
            model_type: "App\\Models\\Medication",
          },
        ],
        1,
      ),
    );

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.text()).toContain("Evolução Clínica");
    expect(wrapper.text()).toContain("Cadastro / Dados");
    expect(wrapper.text()).toContain("Medicamentos");
  });

  it("chips de filtro aplicam o filtro selecionado", async () => {
    fetchHistory.mockResolvedValue(pageResponse([baseItem(1)], 1));

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.find("[data-test=history-filter-all]").exists()).toBe(true);
    expect(wrapper.text()).toContain("Evoluções");
    expect(wrapper.text()).toContain("Atualizações");
    expect(wrapper.text()).toContain("Medicamentos");
    expect(fetchHistory).toHaveBeenCalledWith(1, 10);

    await wrapper.find("[data-test=history-filter-evolutions]").trigger("click");
    await flushPromises();

    expect(fetchHistory).toHaveBeenLastCalledWith(1, 10, {
      modelType: ["App\\Models\\NursingNote"],
    });

    await wrapper.find("[data-test=history-filter-updates]").trigger("click");
    await flushPromises();

    expect(fetchHistory).toHaveBeenLastCalledWith(1, 10, { action: "update" });

    await wrapper.find("[data-test=history-filter-access]").trigger("click");
    await flushPromises();

    expect(fetchHistory).toHaveBeenLastCalledWith(1, 10, { action: "view" });
    expect(wrapper.text()).toContain("Acessos");
  });

  it("mostra 'Sistema' como autor quando o registro não tem usuário", async () => {
    fetchHistory.mockResolvedValue(
      pageResponse([{ ...baseItem(1), user: null, action: "update", model_type: "App\\Models\\MedicationSchedule" }], 1),
    );

    const wrapper = mount(HistoryView, { global: { plugins: [pinia] } });
    await flushPromises();

    expect(wrapper.find("[data-test=activity-system]").text()).toContain("Sistema");
    expect(wrapper.text()).not.toContain("Maria Silva");
  });

  it("exibe estado de carregamento e depois os itens", async () => {
    let resolve!: (value: unknown) => void;
    fetchHistory.mockImplementation(
      () => new Promise((res) => (resolve = res)),
    );

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await nextTick();

    expect(wrapper.find("[data-test=history-loading]").exists()).toBe(true);

    resolve(pageResponse([baseItem(1)], 1));
    await flushPromises();

    expect(wrapper.find("[data-test=history-loading]").exists()).toBe(false);
    expect(wrapper.findAll(".activity-item")).toHaveLength(1);
  });

  it("exibe erro com retry quando o carregamento falha", async () => {
    fetchHistory.mockRejectedValueOnce(new Error("falha de rede"));
    fetchHistory.mockResolvedValue(pageResponse([baseItem(1)], 1));

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.find("[data-test=history-error]").exists()).toBe(true);
    expect(wrapper.text()).toContain("Tentar novamente");

    await wrapper.find("[data-test=history-error] button").trigger("click");
    await flushPromises();

    expect(wrapper.find("[data-test=history-error]").exists()).toBe(false);
    expect(wrapper.findAll(".activity-item")).toHaveLength(1);
    expect(fetchHistory).toHaveBeenCalledTimes(2);
  });

  it("exibe estado vazio quando não há atividades", async () => {
    fetchHistory.mockResolvedValue(pageResponse([], 1));

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    expect(wrapper.find("[data-test=history-empty]").exists()).toBe(true);
  });

  it("paginação substitui o conteúdo ao avançar e voltar (sem duplicar)", async () => {
    fetchHistory.mockImplementation((page: number) =>
      Promise.resolve(
        page === 1
          ? pageResponse([baseItem(1), baseItem(2), baseItem(3)], 1)
          : pageResponse([baseItem(4), baseItem(5), baseItem(6)], 2),
      ),
    );

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();
    expect(wrapper.findAll(".activity-item")).toHaveLength(3);

    await wrapper.find("[data-test=history-next-page]").trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".activity-item")).toHaveLength(3);
    expect(wrapper.text()).toContain("Página 2 de 3");

    await wrapper.find("[data-test=history-prev-page]").trigger("click");
    await flushPromises();
    expect(wrapper.findAll(".activity-item")).toHaveLength(3);
    expect(wrapper.text()).toContain("Página 1 de 3");
    expect(fetchHistory).toHaveBeenCalledTimes(3);
  });

  it("traduz o model_type desconhecido em vez de mostrar o nome da classe", async () => {
    fetchHistory.mockResolvedValue(
      pageResponse(
        [
          {
            ...baseItem(1),
            model_type: "App\\Models\\StorageLocation",
          } as ReturnType<typeof baseItem>,
        ],
        1,
      ),
    );

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    // "Registro de Local de armazenamento" (action create) — nunca
    // "App\\Models\\StorageLocation" cru vindo do fallback de utils.ts
    expect(wrapper.text()).toContain("Local de armazenamento");
    expect(wrapper.text()).not.toContain("App\\Models\\StorageLocation");
  });

  it("botão voltar navega para o dashboard", async () => {
    fetchHistory.mockResolvedValue(pageResponse([baseItem(1)], 1));

    const wrapper = mount(HistoryView, {
      global: { plugins: [pinia] },
    });
    await flushPromises();

    // Its own accessible name, different from the pagination button (TASK-763).
    const back = wrapper.get("[data-test='history-back']");
    expect(back.attributes("aria-label")).toBe("Voltar para a página inicial");
    expect(wrapper.findAll("button[aria-label='Voltar para a página inicial']")).toHaveLength(1);
    await back.trigger("click");
    expect(push).toHaveBeenCalledWith({ name: "dashboard" });
  });
});
