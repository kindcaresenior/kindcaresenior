import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount, flushPromises, type VueWrapper } from "@vue/test-utils";
import { createPinia, setActivePinia, type Pinia } from "pinia";
import { createRouter, createMemoryHistory } from "vue-router";
import { setUser, useAuthStore } from "@/shared/stores/auth";

const getNutritionDashboard = vi.fn();

vi.mock("../api", () => ({
  getNutritionDashboard: (...args: unknown[]) => getNutritionDashboard(...args),
}));

import SeniorNutriDashboardView from "../views/SeniorNutriDashboardView.vue";
import { DASHBOARD_REQUEST_TIMEOUT_MS } from "../store";

const payload = (meals: number, name = "Maria Oliveira") => ({
  kpis: {
    total_active_residents: 12,
    prescriptions_active_count: 4,
    meals_served_today: meals,
    average_acceptance_percentage: 50,
  },
  alerts: {
    low_intake: [
      { resident_id: 1, resident_name: name, room: "101", qualifying_records: 3 },
    ],
    hydration_risk: [],
    incidents: [],
  },
});

interface Deferred {
  resolve: (v: unknown) => void;
  reject: (e: unknown) => void;
  signal?: AbortSignal;
}

// Cada chamada devolve uma promise controlada pelo teste.
const pending: Deferred[] = [];
const deferredCall = (options?: { signal?: AbortSignal }) =>
  new Promise((resolve, reject) => {
    pending.push({ resolve, reject, signal: options?.signal });
  });
const last = () => pending[pending.length - 1];

let visibility: "visible" | "hidden" = "visible";
const setVisibility = (v: "visible" | "hidden") => {
  visibility = v;
  document.dispatchEvent(new Event("visibilitychange"));
};

const user = (id = 1, facility = 1) => ({
  id,
  name: "User",
  email: "u@test.com",
  facility_id: facility,
  status: "active",
  roles: ["nutritionist"],
});

const router = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/", component: { template: "<div />" } }],
  });

let wrappers: VueWrapper[] = [];
const mountView = async (pinia: Pinia = createPinia()) => {
  setActivePinia(pinia);
  // The route only opens with a session; keep one unless the test set its own.
  if (!useAuthStore().user) setUser(user());
  const wrapper = mount(SeniorNutriDashboardView, {
    global: { plugins: [pinia, router()] },
  });
  wrappers.push(wrapper);
  await flushPromises();
  return { wrapper, pinia };
};

const advance = async (ms: number) => {
  await vi.advanceTimersByTimeAsync(ms);
  await flushPromises();
};

const resolveLast = async (value: unknown) => {
  last().resolve(value);
  await flushPromises();
};

const loaded = async (meals = 18, pinia: Pinia = createPinia()) => {
  setActivePinia(pinia);
  setUser(user());
  const ctx = await mountView(pinia);
  await resolveLast(payload(meals));
  return ctx;
};

const KPI = "[data-test='kpi-meals-served']";
const SKELETON = "[data-test='dashboard-loading']";
const BANNER = "[data-test='dashboard-error']";
const NOTICE = "[data-test='dashboard-refresh-error']";
const UPDATED = "[data-test='dashboard-updated-at']";
const REFRESH = "[data-test='dashboard-refresh']";

describe("SeniorNutriDashboardView — atualização automática", () => {
  beforeEach(() => {
    vi.useFakeTimers({
      toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"],
    });
    vi.setSystemTime(new Date(2026, 9, 7, 12, 30, 0));
    pending.length = 0;
    getNutritionDashboard.mockReset();
    getNutritionDashboard.mockImplementation(deferredCall);
    visibility = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => visibility);
  });

  afterEach(() => {
    wrappers.forEach((w) => w.unmount());
    wrappers = [];
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("após 60s busca de novo mantendo KPIs e alertas, sem esqueleto, e atualiza ao concluir", async () => {
    const { wrapper } = await loaded(18);
    expect(wrapper.find(KPI).text()).toContain("18");

    await advance(59_999);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);

    // Resposta pendente: dados antigos continuam e o esqueleto não aparece.
    expect(wrapper.find(SKELETON).exists()).toBe(false);
    expect(wrapper.find(KPI).text()).toContain("18");
    expect(wrapper.find("[data-test='low-intake-block']").text()).toContain("Maria Oliveira");

    await resolveLast(payload(25, "Ana Souza"));
    expect(wrapper.find(SKELETON).exists()).toBe(false);
    expect(wrapper.find(KPI).text()).toContain("25");
    expect(wrapper.find("[data-test='low-intake-block']").text()).toContain("Ana Souza");
  });

  it("montado com a aba oculta só consulta ao voltar à aba", async () => {
    visibility = "hidden";
    setActivePinia(createPinia());
    setUser(user());
    await mountView();
    await advance(180_000);
    expect(getNutritionDashboard).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);

    setVisibility("visible");
    await flushPromises();
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
  });

  it("ocultar a aba impede novas consultas", async () => {
    await loaded();
    setVisibility("hidden");
    expect(vi.getTimerCount()).toBe(0);
    await advance(10 * 60_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
  });

  it("voltar antes de 60s espera o tempo restante; com 60s ou mais consulta na hora", async () => {
    await loaded();
    await advance(20_000);
    setVisibility("hidden");
    await advance(10_000);
    setVisibility("visible"); // 30s desde a última resposta
    await flushPromises();
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
    await advance(29_999);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
    await advance(1);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);

    await resolveLast(payload(19));
    setVisibility("hidden");
    await advance(90_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    setVisibility("visible");
    await flushPromises();
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
  });

  it("alternar a visibilidade repetidamente mantém um único temporizador", async () => {
    await loaded();
    for (let i = 0; i < 10; i++) {
      setVisibility("hidden");
      setVisibility("visible");
    }
    setVisibility("visible");
    expect(vi.getTimerCount()).toBe(1);

    await advance(60_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    await resolveLast(payload(20));
    expect(vi.getTimerCount()).toBe(1);
    await advance(60_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
  });

  it("com consulta pendente, retornos à aba não iniciam outra e as ações manuais ficam desabilitadas", async () => {
    const { wrapper } = await loaded();
    await advance(60_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);

    expect(wrapper.find(REFRESH).attributes("disabled")).toBeDefined();
    await wrapper.find(REFRESH).trigger("click");
    setVisibility("hidden");
    setVisibility("visible");
    await advance(5_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    expect(vi.getTimerCount()).toBeLessThanOrEqual(2); // 1 de contagem + 1 de timeout
  });

  it("na primeira carga pendente o 'Tentar novamente' fica desabilitado", async () => {
    getNutritionDashboard.mockRejectedValueOnce(new Error("down"));
    const { wrapper } = await mountView();
    expect(wrapper.find(BANNER).exists()).toBe(true);

    await wrapper.find("[data-test='dashboard-retry']").trigger("click");
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    expect(wrapper.find("[data-test='dashboard-retry']").attributes("disabled")).toBeDefined();
    await wrapper.find("[data-test='dashboard-retry']").trigger("click");
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
  });

  it("o timeout libera a próxima tentativa e trata a falha como erro de atualização", async () => {
    const { wrapper } = await loaded();
    await advance(60_000);
    const stale = last();
    expect(wrapper.find(REFRESH).attributes("disabled")).toBeDefined();

    await advance(DASHBOARD_REQUEST_TIMEOUT_MS);
    expect(stale.signal?.aborted).toBe(true);
    expect(wrapper.find(REFRESH).attributes("disabled")).toBeUndefined();
    expect(wrapper.find(NOTICE).exists()).toBe(true);
    expect(wrapper.find(KPI).text()).toContain("18");

    // Resposta tardia da tentativa expirada não altera nada.
    stale.resolve(payload(99));
    await flushPromises();
    expect(wrapper.find(KPI).text()).toContain("18");
    expect(wrapper.find(NOTICE).exists()).toBe(true);

    await wrapper.find(REFRESH).trigger("click");
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
  });

  it("o timeout na primeira carga mantém o banner e libera nova tentativa", async () => {
    const { wrapper } = await mountView();
    expect(wrapper.find(SKELETON).exists()).toBe(true);
    await advance(DASHBOARD_REQUEST_TIMEOUT_MS);
    expect(wrapper.find(BANNER).exists()).toBe(true);
    expect(wrapper.find("[data-test='dashboard-retry']").attributes("disabled")).toBeUndefined();
  });

  it("desmontar com consulta pendente cancela a busca e encerra temporizador e listener", async () => {
    const { wrapper } = await mountView();
    const first = last();
    expect(first.signal?.aborted).toBe(false);

    wrapper.unmount();
    expect(first.signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);

    await advance(10 * 60_000);
    setVisibility("hidden");
    setVisibility("visible");
    await flushPromises();
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
  });

  it("remontar com o mesmo Pinia faz carga limpa e ignora conclusão atrasada da montagem anterior", async () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    setUser(user());
    const first = await mountView(pinia);
    await resolveLast(payload(18));
    await advance(60_000);
    const oldCall = last();
    first.wrapper.unmount();

    // Outra sessão/unidade no mesmo Pinia.
    setUser(user(2, 2));
    const second = await mountView(pinia);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
    expect(second.wrapper.find(SKELETON).exists()).toBe(true);
    expect(second.wrapper.find(KPI).exists()).toBe(false);

    oldCall.resolve(payload(77));
    await flushPromises();
    expect(second.wrapper.find(KPI).exists()).toBe(false);
    expect(second.wrapper.find(SKELETON).exists()).toBe(true);
    expect(second.wrapper.find(UPDATED).exists()).toBe(false);

    oldCall.reject(new Error("late"));
    await flushPromises();
    expect(second.wrapper.find(BANNER).exists()).toBe(false);
    expect(second.wrapper.find(SKELETON).exists()).toBe(true);

    await resolveLast(payload(30));
    expect(second.wrapper.find(KPI).text()).toContain("30");
  });

  it("trocar de unidade com a tela aberta descarta dados e consulta anteriores e recarrega", async () => {
    const { wrapper } = await loaded(18);
    await advance(60_000);
    const oldCall = last();

    setUser(user(1, 2));
    await flushPromises();
    expect(oldCall.signal?.aborted).toBe(true);
    expect(wrapper.find(KPI).exists()).toBe(false);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);

    oldCall.resolve(payload(77));
    await flushPromises();
    expect(wrapper.find(KPI).exists()).toBe(false);

    await resolveLast(payload(31));
    expect(wrapper.find(KPI).text()).toContain("31");
  });

  it("sair da sessão com a tela aberta descarta os dados e não consulta de novo", async () => {
    const { wrapper } = await loaded(18);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);

    setUser(null);
    await flushPromises();
    expect(wrapper.find(KPI).exists()).toBe(false);
    await advance(120_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
  });

  it("depois do logout, voltar à aba não consulta nem rearma o temporizador", async () => {
    await loaded(18);
    setUser(null);
    await flushPromises();

    setVisibility("hidden");
    await advance(120_000);
    setVisibility("visible");
    await advance(120_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("resposta sem dados válidos na atualização preserva KPIs e horário e mostra o aviso", async () => {
    const { wrapper } = await loaded(18);
    const before = wrapper.find(UPDATED).text();

    await advance(60_000);
    await resolveLast({});
    expect(wrapper.find(KPI).text()).toContain("18");
    expect(wrapper.find(UPDATED).text()).toBe(before);
    expect(wrapper.find(NOTICE).exists()).toBe(true);
    expect(wrapper.find(REFRESH).attributes("disabled")).toBeUndefined();

    await wrapper.find(REFRESH).trigger("click");
    await resolveLast(payload(25));
    expect(wrapper.find(KPI).text()).toContain("25");
    expect(wrapper.find(NOTICE).exists()).toBe(false);
  });

  it("resposta sem dados válidos na primeira carga mostra o banner", async () => {
    const { wrapper } = await mountView();
    await resolveLast(undefined);
    expect(wrapper.find(BANNER).exists()).toBe(true);
    expect(wrapper.find(KPI).exists()).toBe(false);
  });

  it("ação manual com a aba já oculta não consulta", async () => {
    const { wrapper } = await loaded(18);
    // Hidden before the visibilitychange event is processed.
    visibility = "hidden";
    await wrapper.find(REFRESH).trigger("click");
    await flushPromises();
    expect(getNutritionDashboard).toHaveBeenCalledTimes(1);
  });

  it("falha na primeira carga mantém o banner e recupera na próxima atualização automática", async () => {
    const { wrapper } = await mountView();
    last().reject(new Error("down"));
    await flushPromises();
    expect(wrapper.find(BANNER).exists()).toBe(true);
    expect(wrapper.find(UPDATED).exists()).toBe(false);

    await advance(60_000);
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    // Banner permanece enquanto a nova tentativa está pendente.
    expect(wrapper.find(BANNER).exists()).toBe(true);
    await resolveLast(payload(18));
    expect(wrapper.find(BANNER).exists()).toBe(false);
    expect(wrapper.find(KPI).text()).toContain("18");
  });

  it("falha em segundo plano preserva dados e horário, mostra o aviso e o sucesso seguinte o remove", async () => {
    const { wrapper } = await loaded(18);
    const shownAt = wrapper.find(UPDATED).text();
    expect(shownAt).toContain("12:30");

    await advance(60_000);
    last().reject(new Error("down"));
    await flushPromises();

    expect(wrapper.find(KPI).text()).toContain("18");
    expect(wrapper.find("[data-test='low-intake-block']").text()).toContain("Maria Oliveira");
    expect(wrapper.find(UPDATED).text()).toBe(shownAt);
    expect(wrapper.find(BANNER).exists()).toBe(false);
    expect(wrapper.find(NOTICE).text()).toContain(
      "Não foi possível atualizar. Mostrando dados das 12:30.",
    );

    await wrapper.find("[data-test='dashboard-refresh-retry']").trigger("click");
    await resolveLast(payload(40));
    expect(wrapper.find(NOTICE).exists()).toBe(false);
    expect(wrapper.find(KPI).text()).toContain("40");
  });

  it("'Atualizar' reinicia a contagem a partir da tentativa manual", async () => {
    const { wrapper } = await loaded(18); // t = 0
    await advance(40_000);
    await wrapper.find(REFRESH).trigger("click"); // t = 40s
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    await resolveLast(payload(21));

    await advance(20_000); // t = 60s: horário antigo, sem disparo
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    await advance(39_999); // t = 99.999s
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    await advance(1); // t = 100s = 40s + 60s
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
  });

  it("'Tentar novamente' do aviso e do banner reinicia a contagem", async () => {
    const { wrapper } = await mountView(); // t = 0
    last().reject(new Error("down"));
    await flushPromises();

    await advance(30_000);
    await wrapper.find("[data-test='dashboard-retry']").trigger("click"); // t = 30s
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    last().reject(new Error("down"));
    await flushPromises();

    await advance(30_000); // t = 60s: sem disparo no horário antigo
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    await advance(30_000); // t = 90s = 30s + 60s
    expect(getNutritionDashboard).toHaveBeenCalledTimes(3);
  });

  it("o horário exibido é o da resposta bem-sucedida e não muda com tentativa pendente ou falha", async () => {
    vi.setSystemTime(new Date(2026, 9, 7, 12, 30, 50));
    const { wrapper } = await mountView(); // início da consulta 12:30:50
    await advance(10_000);
    await resolveLast(payload(18)); // resposta recebida às 12:31:00
    expect(wrapper.find(UPDATED).text()).toContain("12:31");
    expect(wrapper.find(UPDATED).text()).not.toContain("12:30");

    await advance(60_000); // 12:32:00 — tentativa pendente
    expect(getNutritionDashboard).toHaveBeenCalledTimes(2);
    expect(wrapper.find(UPDATED).text()).toContain("12:31");

    last().reject(new Error("down"));
    await flushPromises();
    expect(wrapper.find(UPDATED).text()).toContain("12:31");
    expect(wrapper.find(NOTICE).text()).toContain("12:31");

    await wrapper.find(REFRESH).trigger("click");
    await advance(5_000);
    await resolveLast(payload(22)); // aplicada às 12:32:05
    expect(wrapper.find(UPDATED).text()).toContain("12:32");
  });
});
